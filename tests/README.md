# Test Scaffold

These files are inert proposals. They should not run until the root Vite/Vitest/Playwright toolchain is activated.

## Layout

- `engine/`: pure TypeScript unit tests for `engine/src`.
- `replay/`: deterministic replay and snapshot-integrity tests.
- `ui/`: Playwright smoke tests for the browser app.

## Activation

1. Add the root tooling described in `../docs/testing-tooling-deployment-plan.md`.
2. Rename `*.proposed.ts` files to active test names:
   - `engine.spec.proposed.ts` -> `engine.test.ts`
   - `replay-determinism.spec.proposed.ts` -> `replay-determinism.test.ts`
   - `smoke.spec.proposed.ts` -> `smoke.spec.ts`
3. Keep tests small and deterministic. Prefer seeded inputs and exact snapshots over timing assumptions.

## First Coverage Targets

- Engine start, movement, hard drop, hold, lock, line clear, top-out.
- Seven-bag deterministic ordering and snapshot restore.
- Replay import/export integrity and replayed final-state equality.
- UI startup, controls, pause/resume, and canvas nonblank rendering.

