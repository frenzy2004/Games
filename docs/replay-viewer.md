# Replay Viewer

`replay-viewer/` is a static-hostable inspector for replay JSON files created against `replay-system.js`.

## Files

- `replay-viewer/index.html` is the standalone viewer page.
- `replay-viewer/styles.css` contains the viewer layout and responsive UI styling.
- `replay-viewer/replay-viewer.js` imports and validates replay files through `window.TetrisReplay`.
- `replay-viewer/sample-replay.json` is a small valid replay with full snapshot bodies and integrity hashes.

## Capabilities

- Import a primary replay JSON file through file input or drag and drop.
- Import a comparison replay and enable side-by-side board comparison.
- Load the bundled sample replay.
- Scrub the logical frame timeline, play, pause, step, and change playback speed.
- Render the nearest recorded board snapshot with the current piece overlaid.
- Inspect frame inputs, current piece, queue, result data, and snapshot state JSON.
- Recompute replay integrity hashes and per-snapshot state hashes.
- Compare duration, seed, input hash, snapshot hash, frame inputs, snapshot frame, and board cell differences.

## Hosting

The viewer has no build step. Host the repository root or the `replay-viewer/` folder as static files. From the repository root, open:

```text
replay-viewer/index.html
```

The page references `../replay-system.js`, so if `replay-viewer/` is hosted by itself, copy or serve `replay-system.js` one directory above it or update that script path.

## Suggested Integration Link

Add a link from the game header or docs navigation:

```html
<a href="replay-viewer/">Replays</a>
```
