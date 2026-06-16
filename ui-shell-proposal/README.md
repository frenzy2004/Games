# UI Shell Proposal

This folder is an isolated app-shell scaffold for the static Blocks project. It does not modify the current production files: `index.html`, `styles.css`, or `script.js`.

## Files

- `app-shell.html`: Standalone richer shell prototype. It preserves the current game IDs (`#board`, `#next`, `#hold`, `#score`, `#lines`, `#level`, `#status`, `#start`, `#pause`, `#restart`, `#sound`) so the existing game script can run inside the proposed layout.
- `app-shell.css`: Responsive shell styling, theme tokens, dialogs, panels, mobile controls, focus states, and reduced-motion support.
- `app-shell.js`: Shell-only behavior for menus, settings, mode selection, key remapping UI, local preference persistence, pause overlay sync, compact stats, theme switching, haptics, and best-score display.

## Proposed Features

- Top app bar with menu, mode tabs, start/pause/restart/sound/settings actions.
- Mode selection for Marathon, Sprint, Ultra, Zen, and Custom.
- Settings dialog with themes, ghost/grid/sound/haptics/reduced-motion toggles, DAS/ARR/soft-drop tuning.
- Controls dialog with keyboard remapping and reset.
- Stats panel with score, lines, level, combo, PPS, and best score slots.
- Hold and queue panel with the current `#hold` and `#next` canvases plus queue chips.
- DOM pause/ready/game-over overlay layered above the canvas.
- Fixed mobile controls with stable hit targets and safe-area padding.
- Accessibility scaffolding: skip link, semantic dialogs, aria-live status, focus-visible styles, contrast theme, reduced-motion preference.

## Integration Approach

1. Keep the current game IDs when migrating markup, because `script.js` queries those IDs directly.
2. Move the shell layout from `app-shell.html` into `index.html` only after other workers finish game logic changes.
3. Move app shell styles from `app-shell.css` into `styles.css`, preferably keeping the theme variables near `:root` and the shell/layout rules in a dedicated section.
4. Replace the prototype remap interception with a real game action API in `script.js`, for example:

   ```js
   const controls = loadControls();
   const actions = {
     left: () => moveCurrent(-1),
     right: () => moveCurrent(1),
     softDrop: () => softDrop(true),
     rotateCw: () => rotateCurrent(1),
     hardDrop,
     hold: holdCurrent,
     pause: togglePause,
     start: startGame
   };
   ```

5. Update `handleKeydown` to look up `controls[event.code]` instead of hardcoding key codes.
6. Expose a small state notification hook from `script.js` for shell overlays and stats instead of relying on DOM mutation, for example `emitGameState({ status, score, lines, level, paused, gameOver })`.
7. Wire settings that currently persist as shell preferences (`ghost`, `grid`, `das`, `arr`, `softDrop`) into the game loop once movement timing and rendering options are ready.

The prototype can be opened directly at `ui-shell-proposal/app-shell.html`.
