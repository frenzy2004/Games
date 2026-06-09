# Local Tetris Bot Proposal

Worker 6 owns the standalone AI scaffold in `ai-bot.js`. It is dependency-free, browser-friendly, deterministic by seed, and does not require edits to the shared `index.html`, `styles.css`, or `script.js` until another worker is ready to integrate it.

## What The Bot Provides

- Board evaluator: scores aggregate height, completed lines, holes, covered holes, bumpiness, wells, max height, row/column transitions, landing height, and top-out risk.
- Move search: enumerates every rotation and landing column, simulates line clears, then optionally searches queued next pieces by configurable depth and breadth.
- Difficulty knobs: `trainee`, `casual`, `standard`, `expert`, and `marathon` presets adjust lookahead, breadth, hold usage, reaction delay, action speed, and deterministic mistake rate.
- Ghost planning: `chooseMove()` returns `ghost.cells` for the selected landing, plus metrics and score for debug overlays.
- Bot-vs-player hooks: `createController()` emits planned actions through a dispatch callback, and `createVersusHooks()` emits deterministic lock/garbage packets.

## Public API

The module attaches to `window.TetrisBot` in the browser and also supports CommonJS smoke tests.

```html
<script src="ai-bot.js"></script>
```

```js
const plan = TetrisBot.chooseMove({
  board,
  current,
  queue,
  holdType,
  holdLocked,
  playing,
  paused,
  gameOver
}, {
  difficulty: "standard",
  seed: "match-001"
});

console.log(plan.commands); // ["left", "rotate", "hardDrop"]
console.log(plan.ghost.cells); // [{ x, y }, ...]
```

## Minimal Integration Contract

The current `script.js` keeps `board`, `current`, `queue`, and hold state in top-level `let` variables. A later integration can expose a small adapter without changing the AI file:

```js
window.tetrisRuntime = {
  getState() {
    return {
      board,
      current,
      queue,
      holdType,
      holdLocked,
      playing,
      paused,
      gameOver
    };
  },
  dispatchBotAction(action) {
    if (action === "left") moveCurrent(-1);
    if (action === "right") moveCurrent(1);
    if (action === "rotate") rotateCurrent(1);
    if (action === "softDrop") softDrop(true);
    if (action === "hardDrop") hardDrop();
    if (action === "hold") holdCurrent();
  }
};
```

Then create the controller:

```js
const bot = TetrisBot.createController({
  difficulty: "standard",
  seed: "local-bot",
  getState: () => window.tetrisRuntime.getState(),
  dispatch: (action) => window.tetrisRuntime.dispatchBotAction(action),
  onPlan: (plan) => {
    window.latestBotGhost = plan.ghost;
  }
});

bot.start(50);
```

## Ghost Overlay Approach

`plan.ghost.cells` is already in board coordinates, so the existing `drawGhost()` can stay player-focused. A future bot overlay can draw the bot plan after the normal board render:

```js
function drawBotGhost(plan) {
  if (!plan || !plan.ghost) return;
  plan.ghost.cells.forEach((cell) => {
    if (cell.y >= 0) {
      drawCell(boardCtx, cell.x * CELL, cell.y * CELL, CELL, plan.ghost.type, 0.16);
    }
  });
}
```

## Versus Hooks

For bot-vs-player mode, keep the action controller separate from garbage events:

```js
const versus = TetrisBot.createVersusHooks({
  sourceId: "bot",
  seed: "match-001"
});

versus.on("garbage", (packet) => {
  // packet = { sourceId, targetId, amount, holeColumn, seedState }
  enqueueGarbageForPlayer(packet);
});
```

When the bot locks a piece, call `versus.reportLock(plan, linesCleared, "player")`. The default garbage table sends 0/1/2/4 lines for single/double/triple/tetris clears and chooses the garbage hole from the seeded RNG.

## Determinism Notes

- The bot does not call `Math.random()`.
- All difficulty mistakes and garbage hole selection use `makeRng(seed)`.
- Tie breakers are stable: score, lines cleared, holes, aggregate height, rotation, then x column.
- With the same board, active piece, queue, hold state, preset, and seed, the bot returns the same move and command list.
