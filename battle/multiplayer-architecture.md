# Battle and Multiplayer Architecture

This proposal is intentionally isolated from `index.html`, `styles.css`, and
`script.js`. It expands the battle section from `docs/game-mode-layer.md` into
a concrete local two-board design and a future network shape that can still be
hosted by the current static app.

## Goals

- Support local battle with two independent boards on one page.
- Keep battle rules deterministic and pure where possible.
- Represent attacks as events, not direct remote board mutation.
- Queue incoming garbage so players can see pressure before it is applied.
- Define room state now so local, AI, and future online battle share one model.
- Leave secrets, provider credentials, and live backend code out of this repo
  until the networking provider is selected.

## Current Integration Points

The current game uses one set of globals for board, queue, current piece, hold,
score, level, and input handlers. Battle should not duplicate that logic in the
long term. It should wait for the mode layer to expose a reusable engine context:

```js
const battleBoardContext = {
  board,
  current,
  queue,
  holdType,
  stats,
  engine: {
    lockPiece,
    spawnPiece,
    applyGarbage,
    finish
  }
};
```

The safest first milestone is still a local-only battle shell that creates two
engine contexts and passes each context through the same `BattleRules` helpers.

## Local Two-Board Model

Local battle owns a room, not just two canvases:

```js
const localBattle = {
  room: RoomState,
  players: {
    p1: PlayerBattleState,
    p2: PlayerBattleState
  },
  boards: {
    p1: EngineContext,
    p2: EngineContext
  },
  inputRoutes: {
    p1: "keyboard-left",
    p2: "keyboard-right-or-ai"
  }
};
```

Each board needs its own board matrix, active piece, queue, hold slot, gravity
counter, lock delay, pause state, and render surface. Shared globals such as
`board`, `queue`, and `current` should become fields on an engine context before
Battle is wired into the visible app.

The local update loop can still use one `requestAnimationFrame` callback. On
each frame:

1. Calculate one active `deltaMs`.
2. Update board `p1` with the delta if `p1` is alive.
3. Update board `p2` with the same delta if `p2` is alive.
4. Resolve any lock events emitted by either board.
5. Convert clear events into attack events.
6. Cancel outgoing attack against the attacker's incoming queue.
7. Enqueue remaining garbage on the opponent.
8. Apply ready garbage to each board before that board's next spawn.
9. Render both boards from their own contexts.

This keeps the match deterministic enough for local play without forcing both
boards to lock pieces on the same frame.

## Attack Table

Use a small modern battle table for the first implementation:

| Clear event | Base attack |
| --- | ---: |
| No clear | 0 |
| Single | 0 |
| Double | 1 |
| Triple | 2 |
| Tetris | 4 |

Modifiers:

| Modifier | Attack |
| --- | ---: |
| Back-to-back Tetris | +1 |
| Combo index 0 | +0 |
| Combo index 1 | +1 |
| Combo index 2 | +1 |
| Combo index 3 | +2 |
| Combo index 4 | +2 |
| Perfect clear | +6 |

Combo attack is `floor((comboIndex + 1) / 2)` for `comboIndex >= 1`.
`comboIndex` starts at `0` on the first consecutive clear after a non-clear.

T-spins are deliberately omitted until the engine records last rotation, kick
usage, and occupied corners around the T piece. Add them as a ruleset extension,
not as a hard-coded special case in the line-clear path.

## Garbage Queue

Incoming garbage is represented as packets:

```js
const packet = {
  id: "g-42-p1",
  sourcePlayerId: "p1",
  targetPlayerId: "p2",
  rows: 4,
  holeColumn: 6,
  createdAtTick: 420,
  delayLocks: 1
};
```

Queue behavior:

- Outgoing attack cancels queued incoming garbage one-for-one before any rows
  are sent to the opponent.
- Incoming packets are FIFO.
- A newly received packet defaults to `delayLocks: 1`.
- After the target locks a piece, the packet ages to `delayLocks: 0`.
- Ready packets apply before that target's next spawn.
- A single packet uses one hole column for all rows in the packet.
- Consecutive packets should prefer a different hole column from the previous
  packet to avoid unreadable vertical wells.

Garbage application pushes rows up from the bottom. If a shifted-out top row
contains blocks, the board is topped out unless the active ruleset supports a
recovery mechanic.

## Room State

Room state should be serializable so it can be copied from local battle to
network battle:

```js
const roomState = {
  version: "battle-room-v1",
  roomId: "room_abc",
  rulesetVersion: "battle-rules-v1",
  status: "lobby | countdown | playing | resolving | finished",
  seed: 123456,
  tick: 0,
  hostPlayerId: "p1",
  winnerPlayerId: null,
  players: {
    p1: PlayerBattleState,
    p2: PlayerBattleState
  },
  eventLog: [],
  result: null
};
```

`PlayerBattleState`:

```js
const player = {
  playerId: "p1",
  displayName: "Player 1",
  connected: true,
  alive: true,
  boardHash: "optional-debug-hash",
  stats: {
    attackSent: 0,
    garbageCanceled: 0,
    garbageReceived: 0,
    garbageApplied: 0,
    linesCleared: 0,
    piecesLocked: 0,
    kos: 0
  },
  garbage: {
    incomingQueue: [],
    lastHoleColumn: null
  },
  sync: {
    lastInputSeq: 0,
    lastAckSeq: 0,
    lastSnapshotTick: 0
  }
};
```

The visible board matrix can be included for local play and debug snapshots,
but future network traffic should prefer compact lock, attack, and snapshot
messages rather than streaming the full board every frame.

## Network Message Shape

Client to server or realtime room:

```js
const inputMessage = {
  type: "input",
  roomId: "room_abc",
  playerId: "p1",
  seq: 18,
  localTick: 212,
  action: "moveLeft | moveRight | rotateCw | softDrop | hardDrop | hold",
  atClientMs: 9876
};
```

Battle resolution message:

```js
const attackMessage = {
  type: "attack",
  roomId: "room_abc",
  sourcePlayerId: "p1",
  targetPlayerId: "p2",
  seq: 44,
  localTick: 820,
  clear: { count: 4, backToBack: true, comboIndex: 2 },
  attackRows: 6,
  canceledRows: 0,
  sentRows: 6,
  boardHashAfterLock: "optional-debug-hash"
};
```

Room snapshots should be periodic and small:

```js
const snapshotMessage = {
  type: "snapshot",
  roomId: "room_abc",
  tick: 900,
  players: {
    p1: { alive: true, stats: {}, garbageRowsQueued: 2, boardHash: "..." },
    p2: { alive: true, stats: {}, garbageRowsQueued: 0, boardHash: "..." }
  }
};
```

## Determinism and Latency

Recommended model for the first online version:

- The local client predicts its own inputs immediately.
- The opponent is rendered from received lock, attack, garbage, and snapshot
  messages.
- The room authority validates sequence numbers, room membership, ruleset, and
  rough timing.
- Full server-side board validation can be added later if cheating becomes a
  concern.

Determinism rules:

- Seed each player's 7-bag queue from room seed plus player id.
- Use integer ticks for match time and garbage events.
- Include `seq` on every input and lock event.
- Include a board hash after every lock for desync detection.
- Never use `Math.random()` during battle resolution after the room starts.
- Generate garbage holes from a deterministic per-room or per-target RNG stream.
- Keep ruleset version in every room and replay payload.

Latency policy:

- Local inputs apply immediately.
- Remote inputs are not required for frame-by-frame remote rendering in the MVP.
- Attack packets apply only on the target's next spawn window, which hides
  minor network jitter and gives a readable response window.
- If a message arrives late but before the target spawn window, apply normally.
- If a message arrives after the target has already spawned, queue it for the
  following spawn and mark it late for telemetry.
- If snapshots disagree with local prediction, prefer a soft resync between
  pieces instead of moving the active piece mid-drop.

## Vercel-Compatible Future Backend

The static app can remain static on Vercel. Add backend pieces only when online
play starts:

- `POST /api/rooms`: create a room, choose ruleset, seed the match, and return
  public room metadata plus a short-lived join token.
- `POST /api/rooms/:roomId/join`: validate room capacity and return realtime
  channel authorization.
- `POST /api/rooms/:roomId/result`: submit final room summary and optional
  replay reference.
- Optional `GET /api/rooms/:roomId`: return room status for invite links.

Vercel Functions are a good fit for HTTP room creation, join authorization,
match result submission, replay metadata, and anti-abuse checks. Do not use a
serverless function as the long-lived WebSocket room host. Vercel's WebSocket
guidance points to external realtime providers for this pattern, and function
limits still matter for request duration, payload size, and file descriptors.

Realtime provider options to evaluate later:

- Ably, Pusher, PubNub, or Supabase Realtime for channel fan-out.
- Convex or Firebase if room state should live inside the realtime data layer.
- PartyKit if the project wants a dedicated room process model.

Secret handling for that future work:

- Keep provider secrets in Vercel environment variables only.
- Expose only public client keys or short-lived channel tokens to browsers.
- Do not commit `.env`, tokens, signing secrets, or provider credentials.
- Keep local battle fully functional without any backend configuration.

References checked on June 9, 2026:

- Vercel WebSocket guidance:
  https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections
- Vercel Functions limits:
  https://vercel.com/docs/functions/limitations

## Integration Plan

1. Extract the current single-player globals into an `EngineContext` factory.
2. Keep Marathon wired to one context to prove behavior did not change.
3. Add `battle/battle-rules.js` as a browser-loaded standalone helper.
4. Add a local Battle screen with two board canvases and two HUD columns.
5. Route one keyboard profile to `p1` and a second profile or bot to `p2`.
6. Emit line-clear events from each engine context.
7. Feed clear events through `computeAttack`, `cancelIncomingGarbage`, and
   `enqueueGarbage`.
8. Apply ready garbage in `onBeforeSpawn`.
9. End the round when either player tops out and write a serializable result.
10. Add network room APIs and realtime provider authorization after local
    battle rules are stable.

