# Tests, Tooling, and Deployment Growth Plan

This plan keeps the current static app (`index.html`, `styles.css`, `script.js`) deployable while the project grows into a typed, testable codebase. It assumes parallel work may add engine, replay, mode, persistence, AI, and shell modules, so each step should be opt-in and should avoid rewriting those files until their owners finish.

## Current Baseline

- Runtime is a static browser app loaded by `index.html`.
- Game state is still held in `script.js` globals.
- A TypeScript-ready engine proposal exists under `engine/src`.
- Replay helpers exist in `replay-system.js` and already expose CommonJS exports for Node-based tests.
- `.vercel/` exists locally, and `.gitignore` excludes it.
- There is no root `package.json` yet, so no tooling runs automatically.

## Target Toolchain

Use one root toolchain once the team is ready to activate it:

- Vite for local dev, static build output, and browser asset handling.
- TypeScript for the engine first, then the app adapter.
- Vitest for deterministic engine, replay, scoring, board, and mode tests.
- Playwright for UI smoke checks against the built app or Vite dev server.
- ESLint flat config plus Prettier for source hygiene.
- GitHub Actions for checks and optional Vercel CLI deployment gates.

The proposed files in `tools/` are templates only. They should be copied or moved into the repository root when activation starts.

## Phase 1: Activate Vite Without Changing Gameplay

Goal: keep the page visually and behaviorally identical while introducing a build step.

1. Add a root `package.json` based on `tools/proposed-package.json`.
2. Add `vite.config.ts` based on `tools/vite.config.proposed.ts`.
3. Keep `index.html` at the root for the first Vite milestone.
4. Keep `script.js` and `styles.css` as existing browser files initially.
5. Run `npm run dev` and verify the current game still loads.
6. Run `npm run build` and confirm `dist/` contains the static app.

After that, migrate source gradually:

- Move browser entry logic from `script.js` into `src/main.ts`.
- Keep rendering and DOM bindings as the adapter layer.
- Import `TetrisEngine` from `engine/src/index.ts`.
- Render from `engine.snapshot()` instead of global state.
- Leave canvas drawing functions local to the UI adapter.

## Phase 2: Unit Tests For The Engine

Start with tests that do not need a DOM:

- RNG: same seed produces the same 7-bag sequence; different seeds usually differ.
- Board: empty board creation, placement boundaries, hidden spawn rows, collision, lock, and full-line clearing.
- Rotation: SRS kicks for wall-adjacent pieces and no-op `O` rotation.
- Scoring: soft drop, hard drop, line clear values, level changes.
- Engine lifecycle: start, pause, resume, hold lockout, top-out, lock delay, preview queue, snapshot/load.

Use `tests/engine/engine.spec.proposed.ts` as the first conversion target. Rename it to `engine.test.ts` after Vitest is active.

## Phase 3: Replay Determinism Tests

Replay tests should prove that an input stream is reproducible, not just that replay JSON validates.

Test levels:

- Schema integrity: `validateReplay`, `exportReplay`, and `importReplay` reject tampering.
- PRNG determinism: `createPrng` and `shuffleWithRandom` produce stable values.
- Engine replay: start from a seed, apply timed inputs, record snapshot hashes, replay from the same seed, and compare final snapshots.
- Snapshot restore: restore from a mid-game `EngineSnapshot`, continue with the same remaining inputs, and compare with the original run.

Use `tests/replay/replay-determinism.spec.proposed.ts` as the starting point. The engine snapshot may need an adapter before final activation because `replay-system.js` expects legacy state field names and `TetrisEngine.snapshot()` has typed engine fields.

## Phase 4: UI Smoke Checks

Playwright should cover user-visible breakage only, not detailed game logic:

- Page loads without console errors.
- Main canvas, next canvas, hold canvas, and control buttons are visible.
- Start button changes status to playing.
- Keyboard input moves/rotates/drops without throwing.
- Pause/resume works.
- Touch-control buttons dispatch actions.
- Desktop and mobile viewport layouts keep the board and controls usable.
- Canvas is nonblank after initial render.

Use `tools/playwright.config.proposed.ts` and `tests/ui/smoke.spec.proposed.ts` as the initial smoke suite. Run it against `npm run dev` locally and against a Vercel preview URL in CI.

## Phase 5: Lint And Format

Suggested rules:

- `tsc --noEmit` for type checking.
- ESLint flat config for TypeScript and browser globals.
- Prettier for formatting.
- No automatic code mods in CI. CI should report failures; local scripts should fix formatting.

Recommended scripts:

```json
{
  "dev": "vite",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "test:watch": "vitest",
  "test:ui": "playwright test",
  "lint": "eslint .",
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "check": "npm run lint && npm run format:check && npm run test && npm run build"
}
```

## CI Strategy

Use two stages:

1. Checks on every pull request:
   - install dependencies with `npm ci`
   - run lint, format check, unit tests, and build
   - run Playwright smoke tests against local preview
2. Deployment after checks:
   - if Vercel Git integration is enabled, let Vercel create previews and production deployments automatically
   - if custom CI deployment is required, use Vercel CLI with `vercel build` and `vercel deploy --prebuilt`

The safest default is GitHub checks plus Vercel Git integration. Add CLI deployment only when the team needs test-gated promotion from CI.

## Vercel Flow

Current static deployment can stay as-is. After Vite activation:

- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci`
- Development command: `npm run dev`

For CLI deployments in CI, set these secrets:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

Use `tools/github-actions-vercel.proposed.yml` as a template if the team chooses CLI deployment. Pin the Vercel CLI version instead of installing `vercel@latest`.

Recommended production flow:

1. Push branch.
2. CI runs checks.
3. Vercel creates preview.
4. Playwright smoke runs against either local preview or the Vercel preview URL.
5. Merge to main after checks pass.
6. Vercel deploys production from main, or CI promotes a tested preview if the team adopts explicit promotion.

## Integration With Parallel Work

- Engine: tests should import the TypeScript engine directly before the browser UI uses it.
- Replay: determinism tests should compare engine snapshots through a small adapter instead of changing replay helpers.
- Modes: add mode tests after the mode layer exposes pure hooks and terminal result payloads.
- Persistence: test storage codecs with fake storage before browser integration.
- AI bot: keep AI decision tests seeded and side-effect free.
- UI shell: smoke tests should target stable element IDs that both current and proposed shells preserve.

## Activation Checklist

- Copy `tools/proposed-package.json` to `package.json`.
- Copy `tools/vite.config.proposed.ts` to `vite.config.ts`.
- Copy `tools/playwright.config.proposed.ts` to `playwright.config.ts`.
- Copy `tools/eslint.config.proposed.js` to `eslint.config.js`.
- Copy `tools/prettier.config.proposed.json` to `.prettierrc.json`.
- Rename proposed tests from `*.proposed.ts` to active `*.test.ts` or `*.spec.ts` names.
- Run `npm install`.
- Run `npm run check`.
- Configure Vercel build settings for `dist`.
- Add CI workflow only after scripts work locally.
