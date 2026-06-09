# Puzzle Board Editor Proposal

## Scope

Worker 8 owns a standalone puzzle editor scaffold under `editor/`. It does not
modify the current `index.html`, `styles.css`, `script.js`, engine files, replay
files, persistence files, mode specs, or other worker-owned proposal folders.

The editor is intended to create Puzzle mode challenge definitions for the mode
layer described in `docs/game-mode-layer.md`.

## Challenge Schema

The editor exports this browser-only JSON shape:

```json
{
  "kind": "tetris.puzzle.challenge",
  "schemaVersion": 1,
  "id": "clear-the-well-001",
  "title": "Clear the Well",
  "author": null,
  "difficulty": "intro",
  "cols": 10,
  "rows": 20,
  "board": [["20 rows of 10 null-or-piece cells"]],
  "queue": ["I", "T", "L", "J"],
  "holdAllowed": false,
  "initialHold": null,
  "gravityMs": null,
  "timeLimitMs": null,
  "pieceLimit": 4,
  "moveLimit": null,
  "objectives": [
    { "type": "clearAllBlocks" },
    { "type": "clearLinesAtLeast", "count": 4 },
    { "type": "usePiecesAtMost", "count": 4 }
  ]
}
```

Fields map directly to the existing Puzzle mode proposal:

- `board`: 10 x 20 matrix of `null | I | J | L | O | S | T | Z`.
- `queue`: finite deterministic piece queue. `queue[0]` is the opening piece.
- `holdAllowed`: enables the runtime hold action.
- `initialHold`: optional starting hold piece when `holdAllowed` is true.
- `gravityMs`: `null` means planning/no automatic gravity; number means fixed
  gravity interval.
- `timeLimitMs`, `pieceLimit`, `moveLimit`: optional loss conditions.
- `objectives`: all listed goals must be complete to win.

Supported objective types:

- `clearAllBlocks`
- `clearLinesAtLeast`
- `leaveBlocksAtMost`
- `usePiecesAtMost`
- `endWithNoHoles`

## Editor Features

- Paint or erase individual board cells with the seven tetromino colors.
- Drag-paint across the 10 x 20 grid.
- Right-click a cell to erase it.
- Choose the deterministic queue and reorder or remove queued pieces.
- Toggle hold and choose an optional initial hold piece.
- Configure gravity, time, piece, and move limits.
- Compose puzzle goals from the supported objective set.
- Validate schema shape, board dimensions, piece symbols, goal counts, queue
  length, hold consistency, and common warnings such as top-row blocks.
- Save valid levels to `localStorage`.
- Import/export JSON from the textarea.
- Download a challenge JSON file.
- Create share URLs with a base64url encoded challenge in the hash:
  `editor/index.html#challenge=...`.

## Runtime Integration Approach

The first runtime integration should be read-only from the editor contract:

1. Add an optional link from the main UI shell to `editor/index.html`.
2. Teach Puzzle mode setup to accept a `tetris.puzzle.challenge` object.
3. In Puzzle setup, replace the default empty board with `challenge.board`.
4. Replace the 7-bag source with a finite queue adapter seeded from
   `challenge.queue`.
5. Initialize hold from `challenge.initialHold` only when
   `challenge.holdAllowed` is true.
6. Have `onBeforeAction` reject hold when `holdAllowed` is false.
7. Use `challenge.gravityMs` in `getGravityMs`; treat `null` as no automatic
   gravity until the player soft or hard drops.
8. Track pieces used, moves used, elapsed time, lines cleared, remaining blocks,
   and holes in Puzzle mode state.
9. Evaluate all `objectives` after each lock and line clear. Finish with `won`
   only when every objective passes.
10. Evaluate loss conditions after each action, tick, lock, and spawn:
    top-out, blocked spawn, queue exhausted, piece limit exhausted, move limit
    exhausted, and timer expired.
11. Persist completed puzzle results through the existing persistence proposal
    as a mode-specific match summary.

## Validation Boundary

The editor validates challenge definitions, not solvability. Solvability should
be handled later by a dedicated analyzer or replay-backed proof. A future pass
can add:

- a "test play" bridge that opens the current challenge in Puzzle mode,
- replay attachment as an author proof,
- generated solution stats for rating,
- challenge tags and search metadata,
- import/export bundles for level packs.
