# Core Tetris Engine Proposal

This directory is intentionally isolated from the current static app. It defines a TypeScript-ready, renderer-agnostic game engine that can replace the stateful logic in `script.js` through a thin adapter later.

## Scope

- Board model: 10x20 visible board by default, nullable cells, hidden spawn rows allowed through negative piece `y`.
- Piece model: typed tetromino ids, rotation state, top-left piece box, absolute cell expansion helpers.
- Randomizer: deterministic Mulberry32 PRNG feeding a 7-bag queue.
- Rotation: SRS quarter-turn kicks for `I` and `J/L/S/T/Z`; `O` rotation is a no-op.
- Collision: bounds and stack collision checks tolerate hidden spawn cells above row 0.
- Lock delay: configurable delay and reset cap, reset by successful left/right movement or rotation while grounded.
- Input ticks: `tick(deltaMs, inputFrame)` processes ordered actions plus held soft drop.
- Scoring events: soft drop, hard drop, line clear, level change, lock, hold, spawn, and game-over events.
- Deterministic snapshots: `snapshot()` includes config, board, active piece, hold state, timers, score, queue, and RNG state.

## File Map

- `src/types.ts`: public types, snapshots, input actions, event contracts.
- `src/constants.ts`: default config, piece ids, SRS cell coordinates.
- `src/board.ts`: board creation, placement checks, locking, line clears.
- `src/pieces.ts`: spawn, movement, rotation-state helpers.
- `src/rng.ts`: seedable PRNG and 7-bag queue.
- `src/srs.ts`: SRS wall-kick tables and rotation attempts.
- `src/scoring.ts`: score and level helpers.
- `src/engine.ts`: `TetrisEngine` state machine.
- `src/index.ts`: public exports.

## Integration Approach

1. Add a build step or browser-friendly TypeScript transpilation path for `engine/src/index.ts`.
2. Replace the mutable globals in `script.js` (`board`, `queue`, `current`, `holdType`, `score`, `lines`, `level`, `playing`, `paused`, `gameOver`, `dropCounter`) with one `TetrisEngine` instance.
3. Map UI events to engine inputs:
   - Left/right buttons and arrow keys call `dispatch("moveLeft")` / `dispatch("moveRight")`.
   - Rotation calls `dispatch("rotateCW")` or `dispatch("rotateCCW")`.
   - Soft drop tap calls `dispatch("softDrop")`; held control passes `{ softDropHeld: true }` into `tick`.
   - Hard drop calls `dispatch("hardDrop")`.
   - Hold calls `dispatch("hold")`.
4. In `requestAnimationFrame`, call `engine.tick(deltaMs, heldInputFrame)`, then render from `engine.snapshot()`.
5. Render `snapshot.board`, `snapshot.active`, `snapshot.hold`, and `engine.getPreview()` using the existing canvas drawing functions.
6. Drive HUD and sounds from returned `EngineEvent[]` rather than deriving side effects from rendering.

## Determinism Contract

For replays or tests, record:

- initial seed,
- every input frame with exact `deltaMs`,
- every serialized `EngineSnapshot` checkpoint if mid-game restore is needed.

Restoring with `TetrisEngine.fromSnapshot(snapshot)` and replaying the same input frames should produce the same board, active piece, queue, score, lock timers, and events.
