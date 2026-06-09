# Training Academy Module

The academy module lives under `academy/` and is static-hostable. Open
`academy/index.html` directly or serve the repository root with any static file
server and visit `/academy/`.

## Files

- `academy/index.html` defines the academy shell, tabs, progress strip, drill
  workspace, finesse trainer, keyboard practice, and result ledger.
- `academy/academy.css` contains the responsive dashboard layout, board cells,
  piece colors, drill controls, tables, and progress visuals.
- `academy/academy.js` owns lesson data, drill engines, finesse prompts,
  keyboard prompts, local progress persistence, scoring, badges, and exports.

## Training Coverage

The module includes five lessons:

- Control Map
- Stack Foundation
- Downstack Reading
- Finesse Core
- Pressure Routine

It also includes four scored practice surfaces:

- Downstack Scanner: timed lane recognition against generated garbage boards.
- Clean Well Builder: timed well recognition against generated stack patterns.
- Finesse Burst: generated placement sequences scored by exactness and wasted
  inputs.
- Pressure Pace: a two-minute live-practice counter for clean locks, mistakes,
  Tetrises, and useful burns.

The standalone Finesse Trainer generates random piece, rotation, and target
column prompts. It compares player inputs against a compact sequence model:
rotate first, travel from spawn column four, hard drop last.

Keyboard Practice runs action prompts for movement, rotations, hold, soft drop,
and hard drop. It tracks hits, misses, response times, streaks, and per-action
accuracy.

## Progress Model

Progress is stored in `localStorage` under
`tetris.academy.progress.v1`. The model records:

- XP and academy level progress.
- Completed lesson timestamps.
- Drill, lesson, finesse, and keyboard result rows.
- Finesse attempts, perfect count, best time, and streak.
- Keyboard aggregate attempts, hits, misses, best time, streak, and per-action
  stats.

Each lesson completion awards fixed XP. Drills award XP from their configured
value multiplied by run quality. Finesse attempts award small XP per placement,
with a higher award for exact sequences.

## Export Format

The academy exports results from the top action bar:

- JSON: full progress payload with an `exportedAt` timestamp.
- CSV: flat result rows with `id`, `completedAt`, `type`, `drillId`, `title`,
  `durationMs`, `attempts`, `correct`, `mistakes`, `accuracy`, `points`, and
  `awardedXp`.

## Integration Link

No root files were changed for this module. A later integration pass can expose
it from the main game header with:

```html
<a href="academy/">Academy</a>
```
