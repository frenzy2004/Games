# Challenge Library

## Scope

Worker 5 owns the standalone challenge library under `challenge-library/`.
It is static-hostable and does not modify the root game shell.

## Files

- `challenge-library/index.html` - browser entry point.
- `challenge-library/styles.css` - responsive library, filter, card, and board
  styling.
- `challenge-library/library.js` - curated packs, generated board definitions,
  schema validation, filters, import/export, local imports, and share links.

## Challenge Contract

The library keeps each playable challenge compatible with the editor proposal's
`tetris.puzzle.challenge` object:

```json
{
  "kind": "tetris.puzzle.challenge",
  "schemaVersion": 1,
  "id": "intro-right-well-tetris",
  "title": "Right Well Tetris",
  "difficulty": "intro",
  "cols": 10,
  "rows": 20,
  "board": [["20 rows of 10 null-or-piece cells"]],
  "queue": ["I"],
  "holdAllowed": false,
  "initialHold": null,
  "gravityMs": null,
  "timeLimitMs": null,
  "pieceLimit": 1,
  "moveLimit": null,
  "objectives": [
    { "type": "clearLinesAtLeast", "count": 4 },
    { "type": "usePiecesAtMost", "count": 1 }
  ]
}
```

The library adds optional metadata that the editor and future runtime can ignore
safely:

- `category`
- `tags`
- `description`
- `solutionHint`
- `rating`
- `estimatedMinutes`

## Curated Packs

The current static data generates 20 sample challenges across five packs:

- `line-clear-fundamentals`
- `garbage-repair-workshop`
- `efficiency-routes`
- `hold-timing-drills`
- `pressure-set`

Boards are produced from compact bottom-row string patterns inside
`library.js`, then expanded into full 10 x 20 matrices for export and sharing.

## Validation

The built-in validator checks:

- challenge kind and schema version,
- slug IDs and required titles,
- difficulty and category values,
- board dimensions and cell symbols,
- finite queue contents,
- hold and initial-hold consistency,
- gravity, timer, piece, and move limits,
- objective shape and counts,
- common warnings for full starting rows, top-row blocks, empty boards, and
  hole-heavy boards without a no-holes goal.

Validation is structural only. It does not prove solvability.

## Import, Export, and Sharing

The library accepts a single `tetris.puzzle.challenge`, a
`tetris.challenge.pack`, a `tetris.challenge.bundle`, an array of challenges, or
an object with `packs`. Valid imports are stored in `localStorage` under
`tetris.challenge.library.imports.v1`.

Exports use:

```json
{
  "kind": "tetris.challenge.bundle",
  "schemaVersion": 1,
  "label": "tetris-filtered-challenges",
  "exportedAt": "ISO timestamp",
  "count": 1,
  "challenges": []
}
```

Share URLs use a base64url encoded challenge in the hash:

```text
challenge-library/index.html#share=...
```

Selection links use a compact challenge ID hash:

```text
challenge-library/index.html#challenge=intro-right-well-tetris
```

## Integration Suggestion

Add a read-only link from the future app shell to
`challenge-library/index.html`, then let Puzzle mode accept either a selected
library challenge object or an editor share hash. The existing editor already
understands `#challenge=...` with the same base64url challenge encoding, so the
library's `Open Editor` action can be used as the first integration bridge.
