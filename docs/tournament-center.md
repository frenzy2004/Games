# Tournament Center

The tournament center is a static mini-app at `tournament/index.html`. It can be opened directly from disk or served by any static host.

## Features

- Seeded single-elimination bracket generation with automatic bye advancement.
- Round robin schedule generation using the circle method.
- Match cards with direct score entry, result clearing, and bracket advancement.
- League standings with points, record, score differential, and seed tie-breaks.
- Editable player profiles for seed, rating, region, play plan, and notes.
- Local browser persistence plus JSON refresh, copy, download, and import.

## Suggested Integration

Add a link from the root game header to `tournament/` when the main navigation is ready for another module.
