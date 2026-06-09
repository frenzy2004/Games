# Analytics Dashboard

Static module: `analytics/index.html`

The dashboard is a standalone HTML/CSS/JS analytics view for the browser Tetris project. It can be opened directly from disk or served from any static host. It reads the existing `TetrisPersistence` browser store when `../persistence.js` is available, and it can import persistence exports, replay exports, or prior analytics exports as JSON.

## Integration Link

Add a navigation link from an existing page when root-file ownership allows it:

```html
<a href="analytics/">Analytics</a>
```

No build step is required.

## Data Sources

- Sample data is enabled by default and can be toggled in the dashboard.
- Browser data comes from `TetrisPersistence.loadStore()`.
- Imports are cached in `localStorage` under `tetris.analytics.imports.v1`.
- Exported analytics JSON uses `kind: "tetris.analytics.export"`.

## Supported Import Shapes

Persistence export:

```json
{
  "kind": "tetris.persistence.export",
  "store": {
    "kind": "tetris.persistence.store",
    "profiles": {}
  }
}
```

Replay export:

```json
{
  "schema": "tetris-replay",
  "version": 1,
  "frameMs": 16.6666666667,
  "durationFrames": 18000,
  "metadata": {
    "matchId": "match.example",
    "profileId": "profile.default",
    "profileName": "Player 1",
    "mode": "Marathon",
    "pieceCounts": { "I": 10, "J": 10, "L": 10, "O": 10, "S": 10, "T": 10, "Z": 10 },
    "pieceSequence": ["T", "I", "O"]
  },
  "inputs": [],
  "snapshots": []
}
```

Match records can include `score`, `lines`, `level`, `durationMs`, `piecesPlaced`, `lineClearCounts`, and `metadata.pieceCounts`. Replay imports without matching match history are converted into derived match rows from final snapshots or `result`.

## Charts

- Profile metrics: games, best score, average score, lines per minute, lines per piece, tetris rate.
- Score history: selectable trend metric over filtered matches.
- Line efficiency: match-level lines per piece with average marker.
- Piece distribution: aggregate piece counts from matches and replay metadata.
- Replay analysis: score/line timeline, input phase heatmap, action totals, droughts, and snapshot counts.
- Consistency: score-band histogram with a consistency score.

## Verification

Run:

```powershell
node --check analytics/analytics.js
```
