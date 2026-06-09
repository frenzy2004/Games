# Deterministic Replay System

Worker 5 owns the replay design and scaffold. The live game currently stays untouched; this file describes the exact integration points for `replay-system.js`.

## Goals

- Deterministic piece order from a recorded seed.
- Input stream keyed by logical frame, not wall-clock time.
- Periodic engine snapshots with validation hashes.
- Playback controls for play, pause, step, seek, speed, import, and export.
- Replay JSON that can be saved, loaded, and checked for accidental edits.

## Current Engine Constraints

The current `script.js` is close, but two behaviors prevent deterministic replay by themselves:

- `shuffle()` uses `Math.random()`, so the same input stream will not recreate the same queue.
- `update(time)` uses real `requestAnimationFrame` timestamps, so gravity depends on browser timing.

Replay integration should first split the engine into deterministic pieces:

1. Use a seeded random function for `shuffle()`.
2. Count a logical `frame` integer.
3. Advance simulation with a fixed `FRAME_MS`, ideally `TetrisReplay.DEFAULT_FRAME_MS`.
4. Route keyboard and touch controls through one `dispatchGameAction(action)` function.
5. Add `getReplaySnapshot()` and `restoreReplaySnapshot(snapshot)` around the existing globals.

## Replay JSON Shape

```json
{
  "schema": "tetris-replay",
  "version": 1,
  "createdAt": "2026-06-09T01:00:00.000Z",
  "endedAt": "2026-06-09T01:03:24.000Z",
  "appVersion": "static-tetris",
  "seed": "tetris-abc-123",
  "frameMs": 16.666666666666668,
  "durationFrames": 6120,
  "metadata": {
    "player": "local"
  },
  "inputs": [
    { "f": 8, "a": "start" },
    { "f": 21, "a": "left" },
    { "f": 24, "a": "rotateCW" },
    { "f": 31, "a": "hardDrop" }
  ],
  "snapshots": [
    {
      "f": 0,
      "h": "fnv1a32:00000000",
      "s": {
        "board": [],
        "current": null,
        "queue": [],
        "holdType": null,
        "holdLocked": false,
        "score": 0,
        "lines": 0,
        "level": 1,
        "playing": false,
        "paused": false,
        "gameOver": false,
        "dropCounter": 0
      }
    }
  ],
  "result": {
    "score": 12400,
    "lines": 42,
    "level": 5
  },
  "integrity": {
    "inputHash": "fnv1a32:...",
    "snapshotHash": "fnv1a32:...",
    "replayHash": "fnv1a32:..."
  }
}
```

`inputs` are intentionally small: `f` is the logical frame, `a` is an action name, and optional `p` can carry payload data if a later feature needs it. Multiple inputs may share a frame; order in the array is the order to apply them.

## Engine Snapshot Contract

Use `TetrisReplay.createTetrisSnapshot()` with a plain object exposing the existing engine globals:

```js
function getReplaySnapshot() {
  return TetrisReplay.createTetrisSnapshot({
    board,
    current,
    queue,
    holdType,
    holdLocked,
    score,
    lines,
    level,
    playing,
    paused,
    gameOver,
    dropCounter
  });
}
```

Record snapshots at frame `0`, every `300` frames by default, and the final frame. During playback, compare the current snapshot with the recorded hash:

```js
const check = playback.validateFrame(frame, getReplaySnapshot());
if (!check.ok) {
  console.error("Replay diverged", check);
  playback.pause();
}
```

Snapshots are useful for debugging and validation. Seeking should restore the nearest prior snapshot, reset seeded RNG and queue state from that snapshot, then fast-forward inputs to the requested frame.

## Seeded RNG Integration

Replace `Math.random()` inside the bag shuffle path with a replay-aware random function:

```js
let random = Math.random;

function setReplaySeed(seed) {
  random = TetrisReplay.createPrng(seed);
}

function shuffle(values) {
  return TetrisReplay.shuffleWithRandom(values, random);
}
```

When recording, create the seed once and store it in the replay:

```js
const recorder = new TetrisReplay.ReplayRecorder({
  seed: TetrisReplay.createSeed(),
  appVersion: "static-tetris"
});
setReplaySeed(recorder.seed);
recorder.start(getReplaySnapshot(), frame);
```

When playing back, import the replay and seed the engine before reset:

```js
const playback = new TetrisReplay.ReplayPlayback(importedReplay);
setReplaySeed(playback.replay.seed);
resetGame({ focus: false });
```

## Fixed Frame Loop

The frame loop should separate simulation from rendering:

```js
let frame = 0;

function stepFrame() {
  if (playback?.status === "playing") {
    for (const input of playback.consumeInputsForFrame(frame)) {
      dispatchGameAction(input.a);
    }
  }

  tickGravity(TetrisReplay.DEFAULT_FRAME_MS);
  recorder?.recordSnapshot(frame, getReplaySnapshot());
  playback?.validateFrame(frame, getReplaySnapshot());
  frame += 1;
}
```

`tickGravity(frameMs)` should contain the current drop-counter logic from `update(time)`. Rendering can still use `requestAnimationFrame`, but simulation should only consume `FRAME_MS` increments.

## Input Routing

Normalize keyboard and touch handling through one action dispatcher. Recording should happen after an input is accepted and before it mutates game state, so playback sees the same action at the same frame.

```js
function dispatchGameAction(action) {
  if (recorder?.status === "recording") {
    recorder.recordInput(frame, action);
  }

  if (action === TetrisReplay.Actions.LEFT) moveCurrent(-1);
  if (action === TetrisReplay.Actions.RIGHT) moveCurrent(1);
  if (action === TetrisReplay.Actions.SOFT_DROP) {
    softDrop(true);
    dropCounter = 0;
  }
  if (action === TetrisReplay.Actions.ROTATE_CW) rotateCurrent(1);
  if (action === TetrisReplay.Actions.HARD_DROP) {
    hardDrop();
    dropCounter = 0;
  }
  if (action === TetrisReplay.Actions.HOLD) holdCurrent();
  if (action === TetrisReplay.Actions.PAUSE) togglePause();
  if (action === TetrisReplay.Actions.START) startGame();
  if (action === TetrisReplay.Actions.RESTART) resetGame();
}
```

Suggested key map:

- `ArrowLeft`: `left`
- `ArrowRight`: `right`
- `ArrowDown`: `softDrop`
- `ArrowUp`: `rotateCW`
- `Space`: `hardDrop`
- `KeyC`: `hold`
- `KeyP`: `pause`
- `Enter`: `start`

## Playback Controls

The scaffold exposes control state on `ReplayPlayback`:

```js
playback.play();
playback.pause();
playback.step();
playback.seek(1200);
playback.setSpeed(2);
playback.stop();
```

UI controls can be added later without changing the replay format:

- Record: create `ReplayRecorder`, seed engine, start with frame `0` snapshot.
- Stop: call `recorder.stop(getReplaySnapshot(), { score, lines, level }, frame)`.
- Export: `TetrisReplay.exportReplay(replay)` and download as JSON.
- Import: read JSON, `TetrisReplay.importReplay(json)`, create `ReplayPlayback`.
- Play/Pause: call `playback.play()` or `playback.pause()`.
- Step: call `playback.step(1)` and run one deterministic frame.
- Seek: restore nearest snapshot and fast-forward.
- Speed: consume `1`, `2`, or `4` simulation frames per render frame.

## Validation Strategy

- On import, `TetrisReplay.importReplay()` checks schema, order, and integrity hashes.
- During playback, compare snapshot hashes at recorded snapshot frames.
- On divergence, pause playback and show expected vs actual hashes plus the frame number.
- For development, keep full snapshot bodies in JSON. If files get too large later, store full snapshots every 1800 frames and hash-only snapshots every 300 frames.

## Integration Order

1. Add `<script src="replay-system.js"></script>` before `script.js`.
2. Add seeded RNG plumbing and replace `Math.random()` in `shuffle()`.
3. Refactor input handling into `dispatchGameAction(action)`.
4. Refactor `update(time)` into deterministic `stepFrame()` plus render scheduling.
5. Add `getReplaySnapshot()` and snapshot validation.
6. Add replay UI buttons and file import/export once the deterministic core passes validation.
