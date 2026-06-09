# Theme Lab

`theme-lab/` is a static-hostable theme authoring surface for the Tetris project. Open `theme-lab/index.html` directly or serve the folder from any static host.

## Included workflow

- Preset themes with full interface, board, and piece colors.
- Token editor for background, panel, text, accent, board, grid, ghost, warning, and danger colors.
- Tetromino palette editor with guideline, color-safe, arcade, soft, and signal palettes.
- Board skin presets plus cell gap, radius, border, glow, and grid opacity controls.
- Live preview board with hold/next panels and generated tetromino sample cells.
- Accessibility checks for text/UI contrast and piece contrast against the board well.
- CSS variable output for direct integration with a game UI.
- JSON import/export for moving themes between builds or storing community themes.

## Integration suggestion

Add a project-level link such as:

```html
<a href="./theme-lab/index.html">Theme Lab</a>
```

When the game UI is ready to consume themes, map the exported variables into the main stylesheet:

```css
:root {
  --tetris-bg: #0d1017;
  --tetris-surface: #171b26;
  --tetris-panel: #212633;
  --tetris-text: #f6f7fb;
  --tetris-board: #070a10;
  --piece-i: #39c6f4;
}
```

The lab intentionally has no runtime dependencies, build step, or root-file coupling.
