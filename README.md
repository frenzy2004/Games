# blocks

A growing browser-based Blocks platform.

The deployed app includes the original playable canvas game plus expansion scaffolds for a typed engine, game modes, persistence, replays, AI, battle rules, a puzzle editor, UI shell prototype, and proposed tooling.

Production URL:

https://blocks-frenzy2004s-projects.vercel.app/

## Repo Shape

- `index.html`, `styles.css`, `script.js` - current playable game.
- `engine/` - TypeScript-ready deterministic core engine.
- `modes/` - mode definitions and lifecycle data.
- `editor/` - standalone puzzle and board editor.
- `battle/` - battle garbage and multiplayer rule scaffolds.
- `ui-shell-proposal/` - richer future app shell prototype.
- `tests/`, `tools/` - proposed test and deployment tooling.

## Public Modules

- `/academy/` - tutorial and training content.
- `/analytics/` - player performance dashboard.
- `/replay-viewer/` - replay inspection surface.
- `/challenge-library/` - challenge catalog.
- `/tournament/` - bracket and event prototype.
- `/theme-lab/` - visual theme controls.

## Project Notes

New modules should remain useful, static-hostable, and isolated unless they are deliberately integrated into the live app.
