# Game Mode Layer Proposal

This document defines a mode layer for the current static Tetris app without
requiring changes to `index.html`, `styles.css`, or `script.js` yet. The current
engine already owns board state, piece spawning, hold, gravity, scoring, pause,
and game-over flow. A mode layer should sit between the input/update loop and
those state mutations so Marathon, Sprint, Ultra, Zen, Puzzle, and Battle can
share the same core engine.

## Current Engine Assumptions

- Board size is 10 x 20.
- Pieces use a 7-bag queue, with one visible next piece and one hold slot.
- Current score deltas are `+1` per manual soft-drop cell, `+2` per hard-drop
  cell, and `[0, 100, 300, 500, 800][cleared] * level` for line clears.
- Level is `Math.floor(lines / 10) + 1`.
- Gravity is derived from `dropInterval()`.
- Top-out currently calls `endGame()` directly.
- `clearLines()` currently returns only a count. Mode integration should expand
  the clear event to include cleared row indexes and line-clear metadata.

## Lifecycle

Every mode should move through the same status model:

```text
unselected -> ready -> running -> paused -> running -> resolving -> finished
```

`finished` carries a terminal result:

- `won`: objective completed.
- `lost`: top-out or challenge failure.
- `ended`: timer expired or player exited where there is no win/loss result.

Lifecycle details:

1. `selectMode(modeId, params)` builds mode config and default mode state.
2. `resetGame({ modeId })` creates a fresh engine context, then calls
   `mode.setup(ctx)` before the first piece is spawned.
3. `startGame()` calls `mode.onStart(ctx)` and starts the mode clock.
4. `update(time)` calls `mode.onTick(ctx, deltaMs)` only while running.
5. Input calls `mode.onBeforeAction(ctx, action)` before engine mutation. The
   mode may veto actions such as hold in a puzzle.
6. Locking a piece calls `mode.onPieceLocked(ctx, lockEvent)`.
7. Clearing lines calls `mode.onLinesCleared(ctx, clearEvent)` before stats are
   committed, so the mode can produce score, objective, and attack deltas.
8. Spawning calls `mode.onBeforeSpawn(ctx)` and `mode.onAfterSpawn(ctx)`.
9. Top-out calls `mode.onTopOut(ctx)`. The mode returns `lost` or `recover`.
10. Pause/resume calls `mode.onPause(ctx)` and `mode.onResume(ctx)` so timers do
    not count paused time.
11. `mode.getResult(ctx)` returns the final score/time/objective payload for the
    result screen or persistence.

## Engine Context

The mode layer should receive a narrow context object rather than direct global
access. The current globals can be wrapped during integration.

```js
const ctx = {
  board,
  current,
  queue,
  holdType,
  stats: {
    score,
    lines,
    level,
    piecesLocked,
    comboIndex,
    backToBack,
    elapsedMs,
    remainingMs
  },
  modeState,
  random,
  engine: {
    setBoard(nextBoard),
    setQueue(nextQueue),
    addScore(delta, reason),
    addLines(delta),
    setLevel(level),
    setGravityMs(ms),
    spawnPiece(type),
    applyGarbage(rows),
    finish(result)
  }
};
```

## Hook Contract

| Hook | Called From | Expected Return |
| --- | --- | --- |
| `setup(ctx)` | `resetGame` before first spawn | Optional board, queue, stats, timer overrides |
| `onStart(ctx)` | `startGame` | Optional status label and countdown config |
| `onTick(ctx, deltaMs)` | `update` | Timer deltas or terminal result |
| `getGravityMs(ctx)` | `dropInterval` | Gravity interval override |
| `onBeforeAction(ctx, action)` | Input handlers | `{ allowed: boolean }` |
| `onSoftDrop(ctx, cells)` | Manual soft drop | Score delta |
| `onHardDrop(ctx, cells)` | Hard drop | Score delta |
| `onPieceLocked(ctx, event)` | `lockCurrent` after merge | Objective and piece-count deltas |
| `onLinesCleared(ctx, event)` | `lockCurrent` after clear detection | Score, level, attack, objective deltas |
| `onBeforeSpawn(ctx)` | Before `makePiece(nextType())` | Incoming garbage, queue, or terminal result |
| `onAfterSpawn(ctx)` | After spawn validity check | Optional terminal result |
| `onTopOut(ctx, reason)` | Any current `endGame` path | `lost`, `recover`, or `ignore` |
| `onPause(ctx)` | `togglePause` | Timer pause bookkeeping |
| `onResume(ctx)` | `togglePause` | Timer resume bookkeeping |
| `getResult(ctx)` | Finish screen | Stable result payload |

## Shared Scoring Deltas

Use these shared deltas unless a mode overrides them.

| Event | Delta |
| --- | ---: |
| Manual soft-drop cell | `+1` |
| Hard-drop cell | `+2` |
| Single line clear | `100 * level` |
| Double line clear | `300 * level` |
| Triple line clear | `500 * level` |
| Tetris | `800 * level` |
| Combo bonus | `50 * comboIndex * level` |
| Back-to-back Tetris bonus | `floor(lineClearScore * 0.5)` |

Combo indexing starts at `0` for the first consecutive clear, so the first clear
gets no combo bonus. Any lock with no clear resets the combo chain to `-1`.
Back-to-back is active only after consecutive Tetrises in the current engine.
T-spin and perfect-clear scoring can be added later once the engine tracks
rotation state and full-board emptiness.

## Mode Definitions

### Marathon

Purpose: standard score attack.

- Timer: elapsed time only.
- Win condition: none by default. Optional variant can end at 150 lines.
- Loss condition: self top-out.
- Leveling: every 10 cleared lines.
- Gravity: current `dropInterval()` formula is acceptable.
- Scoring: shared scoring deltas.
- Result payload: score, lines, level, elapsed time, pieces locked.
- Required hooks: `getGravityMs`, `onSoftDrop`, `onHardDrop`,
  `onLinesCleared`, `onTopOut`, `getResult`.

### Sprint 40L

Purpose: clear 40 lines as fast as possible.

- Timer: elapsed active time, milliseconds precision.
- Win condition: `totalLines >= 40`.
- Loss condition: self top-out before 40 lines.
- Leveling: fixed gravity by selected difficulty, not line-based level
  escalation. Default should feel like level 1 unless a faster variant is
  selected.
- Scoring: shared scoring may be tracked as secondary data, but ranking uses
  final time first.
- Overshoot: if a clear takes the player from 39 to 42 lines, finish
  immediately after that clear with 42 displayed and 40-line completion time.
- Result payload: final time, lines, score, pieces locked, key stats.
- Required hooks: `setup`, `onStart`, `onTick`, `getGravityMs`,
  `onLinesCleared`, `onTopOut`, `getResult`.

### Ultra 2-Min

Purpose: maximize score in a fixed two-minute run.

- Timer: countdown from `120000ms`.
- Finish condition: timer reaches zero; terminal result is `ended`, not `won`.
- Loss condition: self top-out before time expires.
- Leveling: either fixed level selected at start or normal 10-lines-per-level.
  MVP should use normal leveling to reuse existing behavior.
- Scoring: shared scoring deltas, with combo and back-to-back enabled.
- Lock at buzzer: if the timer expires during a lock/clear resolution, finish
  after that resolution so the final clear counts.
- Result payload: score, lines, level, elapsed time, pieces locked.
- Required hooks: `setup`, `onTick`, `onSoftDrop`, `onHardDrop`,
  `onLinesCleared`, `onTopOut`, `getResult`.

### Zen

Purpose: endless low-pressure play.

- Timer: optional elapsed time only.
- Win condition: none.
- Loss condition: none.
- Top-out behavior: recover instead of ending. Clear the board, preserve score
  or clear count, count a `recoveries` stat, and spawn a new piece.
- Leveling: player-selected or very slow automatic progression.
- Gravity: gentle fixed interval by default, for example `900ms`.
- Scoring: disabled by default or informational only. Recommended MVP is
  `0` for drop and line-clear score deltas while still tracking lines.
- Result payload: lines, recoveries, elapsed time, selected speed.
- Required hooks: `setup`, `getGravityMs`, `onTopOut`, `onLinesCleared`,
  `getResult`.

### Puzzle Challenges

Purpose: finite handcrafted or generated objectives.

Challenge schema:

```js
const challenge = {
  id: "clear-the-well-001",
  title: "Clear the Well",
  board: "20 rows of 10 cells, null or piece type",
  queue: ["I", "T", "L", "J"],
  holdAllowed: false,
  gravityMs: null,
  timeLimitMs: null,
  pieceLimit: 4,
  objectives: [
    { type: "clearAllBlocks" },
    { type: "clearLinesAtLeast", count: 4 }
  ]
};
```

- Timer: none unless the challenge supplies `timeLimitMs`.
- Win condition: all challenge objectives return true after a lock/clear.
- Loss conditions: self top-out, queue exhausted before objectives complete,
  piece limit exhausted, move limit exhausted, or timer expired.
- Leveling: fixed by challenge; usually no level progression.
- Gravity: challenge-defined. `null` can mean no automatic gravity until player
  drops, useful for puzzle planning.
- Scoring: puzzle rating, not farmable Tetris score. Recommended deltas:
  `+1000` objective completion, `+100` unused piece, `+10` per remaining second,
  and small clear bonuses `[0, 10, 30, 50, 80]`. Drop score should be `0`.
- Required hooks: `setup`, `onBeforeAction`, `getGravityMs`, `onTick`,
  `onPieceLocked`, `onLinesCleared`, `onBeforeSpawn`, `onTopOut`, `getResult`.

### Battle

Purpose: send garbage and survive against another player or AI.

- Timer: elapsed time, with optional round time limit.
- Win condition: opponent tops out or target KO count is reached.
- Loss condition: self top-out.
- Leveling: fixed gravity per ruleset to avoid runaway level differences.
- Scoring: primary stats are attack sent, garbage received, KOs, and survival
  time. Normal score can be tracked but should not decide the match.
- Attack table:
  - Single: `0`
  - Double: `1`
  - Triple: `2`
  - Tetris: `4`
  - Back-to-back Tetris: `+1`
  - Combo: `floor((comboIndex + 1) / 2)` for comboIndex `>= 1`
- Incoming garbage: outgoing attack cancels queued incoming garbage one-for-one
  before sending the remainder to the opponent.
- Garbage timing: incoming garbage is queued and applied before the next spawn
  after one local piece lock. This gives the player a visible response window.
- Garbage holes: one hole per garbage row. Keep the same hole within a garbage
  batch; choose a new hole for the next batch.
- Required hooks: `setup`, `onLinesCleared`, `onBeforeSpawn`, `onTopOut`,
  `onTick`, `getResult`.

## Integration Approach

1. Add a mode selector UI that writes `selectedModeId`, but keep Marathon as the
   default so existing behavior is unchanged.
2. Move global score/line/level mutation behind small helpers:
   `addScore(delta, reason)`, `addLines(delta)`, and `setLevel(nextLevel)`.
3. Replace direct score additions in `softDrop`, `hardDrop`, and `lockCurrent`
   with mode hook calls.
4. Expand `clearLines()` to return `{ count, rows }` instead of only `count`.
5. Add mode-aware top-out handling before calling `endGame()`.
6. Add a timer service that advances only while `playing && !paused`.
7. Add queue injection support so Puzzle can supply deterministic pieces.
8. Add garbage queue support for Battle before integrating multiplayer or AI.
9. Keep mode definitions data-driven, with imperative hooks only for behaviors
   that cannot be expressed as config.

The safest first integration milestone is Marathon through the mode layer with
no visible behavior changes. Sprint and Ultra can follow once timers are in
place. Zen only needs top-out recovery. Puzzle and Battle require the broader
queue and garbage hooks.
