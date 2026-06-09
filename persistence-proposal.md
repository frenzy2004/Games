# Persistence Proposal

This app can stay browser-only. `persistence.js` provides a standalone `window.TetrisPersistence`
API backed by `localStorage`, with a small in-memory fallback for browsers that block storage.
It does not currently modify `index.html`, `script.js`, or `styles.css`.

## Data Model

Storage key: `tetris.persistence.store.v1`

```js
{
  kind: "tetris.persistence.store",
  schemaVersion: 1,
  createdAt: "2026-06-09T00:00:00.000Z",
  updatedAt: "2026-06-09T00:00:00.000Z",
  activeProfileId: "profile.default",
  profiles: {
    "profile.default": {
      id: "profile.default",
      displayName: "Player 1",
      createdAt: "...",
      updatedAt: "...",
      settings: {
        soundEnabled: true,
        ghostPiece: true,
        touchControls: true,
        boardSkin: "classic",
        reducedMotion: false,
        keyBindings: {
          left: "ArrowLeft",
          right: "ArrowRight",
          softDrop: "ArrowDown",
          rotateClockwise: "ArrowUp",
          hardDrop: "Space",
          hold: "KeyC",
          pause: "KeyP",
          start: "Enter"
        }
      },
      stats: {
        gamesPlayed: 0,
        totalScore: 0,
        bestScore: 0,
        bestLines: 0,
        totalLines: 0,
        maxLevel: 1,
        totalDurationMs: 0,
        longestDurationMs: 0,
        totalPiecesPlaced: 0,
        totalTetrises: 0,
        lastPlayedAt: null
      },
      highScores: [],
      matchHistory: [],
      achievements: {}
    }
  }
}
```

High scores are bounded to the top 10 per profile. Match history is bounded to the latest
100 matches per profile so `localStorage` remains appropriate.

## Public API

Load and profile management:

```js
TetrisPersistence.loadStore();
TetrisPersistence.listProfiles();
TetrisPersistence.getActiveProfile();
TetrisPersistence.createProfile("Ada");
TetrisPersistence.setActiveProfile(profileId);
TetrisPersistence.renameProfile(profileId, "New Name");
TetrisPersistence.deleteProfile(profileId);
```

Settings:

```js
TetrisPersistence.getSettings();
TetrisPersistence.updateSettings({ soundEnabled: false });
TetrisPersistence.updateSettings({ keyBindings: { hardDrop: "Space" } });
```

Match data:

```js
TetrisPersistence.recordMatch({
  startedAt: matchStartedAt,
  endedAt: new Date().toISOString(),
  durationMs,
  score,
  lines,
  level,
  piecesPlaced,
  usedHold,
  lineClearCounts: {
    single: 0,
    double: 0,
    triple: 0,
    tetris: 0
  }
});

TetrisPersistence.getHighScores(10);
TetrisPersistence.getMatchHistory(20);
TetrisPersistence.getAchievements();
```

Import/export:

```js
const json = TetrisPersistence.exportData();
TetrisPersistence.importData(json, { mode: "replace" });
TetrisPersistence.importData(json, { mode: "merge" });
```

`recordMatch()` returns `{ profile, match, unlocked }`, where `unlocked` contains newly
earned achievement definitions.

## Migration Plan

`persistence.js` uses `schemaVersion` and a `migrateStore()` entry point. Version 1 is the
initial schema. The scaffold already handles a legacy version 0 shape with optional flat
`settings` and `highScores` fields by moving them into the default profile.

For future versions:

1. Add a migration branch for the old schema before `normalizeStore()`.
2. Convert old records into the new shape without dropping profile IDs.
3. Keep import/export payloads wrapped with `kind: "tetris.persistence.export"` so exported
   files can be distinguished from raw store objects.

If stored JSON is unreadable, the module saves a backup under
`tetris.persistence.store.v1.unreadable.<timestamp>` and starts from a clean default store.

## Integration Approach

Keep the existing game logic as the source of truth while a match is running. Persistence
should only read initial settings, save settings changes, and receive a final match summary.

1. Include the scaffold before the game script:

```html
<script src="persistence.js"></script>
<script src="script.js"></script>
```

2. During startup in `script.js`, load active profile settings:

```js
const persistence = window.TetrisPersistence;
const activeSettings = persistence.getSettings();
muted = !activeSettings.soundEnabled;
```

3. In `toggleSound()`, persist the new setting:

```js
muted = !muted;
persistence.updateSettings({ soundEnabled: !muted });
updateHud();
```

4. Track match metrics in local variables:

```js
let matchStartedAt = null;
let piecesPlaced = 0;
let usedHold = false;
let lineClearCounts = { single: 0, double: 0, triple: 0, tetris: 0 };
```

Reset these in `resetGame()`. Set `matchStartedAt = new Date().toISOString()`.
Increment `piecesPlaced` in `lockCurrent()`. Set `usedHold = true` in `holdCurrent()`.
After `clearLines()`, increment the relevant line count:

```js
if (cleared === 1) lineClearCounts.single += 1;
if (cleared === 2) lineClearCounts.double += 1;
if (cleared === 3) lineClearCounts.triple += 1;
if (cleared === 4) lineClearCounts.tetris += 1;
```

5. At the end of `endGame()`, record the match once:

```js
if (matchStartedAt) {
  const endedAt = new Date().toISOString();
  const result = persistence.recordMatch({
    startedAt: matchStartedAt,
    endedAt,
    durationMs: Date.parse(endedAt) - Date.parse(matchStartedAt),
    score,
    lines,
    level,
    piecesPlaced,
    usedHold,
    lineClearCounts
  });

  // Optional: display result.unlocked in an achievements/toast UI.
  matchStartedAt = null;
}
```

6. Profile, high-score, history, achievement, import, and export UI can be added later
without changing the persistence contract.

## Achievement Set

The scaffold includes these profile achievements:

- `first_match`: finish one match.
- `score_1000`: reach 1,000 points.
- `score_10000`: reach 10,000 points.
- `level_5`: reach level 5.
- `first_tetris`: clear four lines at once.
- `hold_used`: use hold during a match.
- `marathon_50`: clear 50 lines in one match.
- `century_lines`: clear 100 total lines.
- `endurance_5m`: play one match for at least five minutes.

## UI Hooks To Add Later

- Profile selector with create, rename, delete, and switch actions.
- Settings panel for sound, ghost piece, touch controls, reduced motion, and key bindings.
- High-score table sourced from `getHighScores(10)`.
- Match-history list sourced from `getMatchHistory(20)`.
- Achievement panel sourced from `getAchievements()`.
- Export button that downloads `TetrisPersistence.exportData()`.
- Import file picker that reads JSON and calls `TetrisPersistence.importData(json, { mode: "merge" })`.
