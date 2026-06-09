import { describe, expect, it } from "vitest";
import { TetrisEngine } from "../../engine/src";
import "../../replay-system.js";

const {
  ReplayPlayback,
  ReplayRecorder,
  exportReplay,
  hashValue,
  importReplay,
  validateReplay
} = (globalThis as typeof globalThis & { TetrisReplay: Record<string, any> }).TetrisReplay;

type TimedInput = {
  frame: number;
  deltaMs: number;
  actions: Array<"moveLeft" | "moveRight" | "rotateCW" | "hardDrop" | "hold">;
};

function runScenario(seed: number, inputs: TimedInput[]) {
  const engine = new TetrisEngine({ seed });
  const recorder = new ReplayRecorder({
    seed: String(seed),
    hashSnapshot: hashValue,
    snapshotInterval: 1
  });

  engine.start(seed);
  recorder.start(engine.snapshot(), 0);

  for (const input of inputs) {
    for (const action of input.actions) {
      recorder.recordInput(input.frame, action);
      engine.dispatch(action);
    }
    engine.tick(input.deltaMs);
    recorder.recordSnapshot(input.frame, engine.snapshot(), { force: true });
  }

  const finalFrame = inputs.length > 0 ? inputs[inputs.length - 1].frame : 0;
  return recorder.stop(engine.snapshot(), { status: engine.snapshot().status }, finalFrame);
}

describe("replay determinism", () => {
  it("round-trips replay JSON with integrity intact", () => {
    const replay = runScenario(42, [
      { frame: 1, deltaMs: 16, actions: ["moveLeft"] },
      { frame: 2, deltaMs: 16, actions: ["rotateCW"] },
      { frame: 3, deltaMs: 16, actions: ["hardDrop"] }
    ]);

    const exported = exportReplay(replay);
    const imported = importReplay(exported);

    expect(validateReplay(imported)).toBe(true);
    expect(imported.integrity).toEqual(replay.integrity);
  });

  it("validates recorded snapshots during playback", () => {
    const replay = runScenario(123, [
      { frame: 1, deltaMs: 16, actions: ["moveRight"] },
      { frame: 2, deltaMs: 16, actions: ["hardDrop"] }
    ]);
    const playback = new ReplayPlayback(replay, { hashSnapshot: hashValue });

    for (const snapshot of replay.snapshots) {
      expect(playback.validateFrame(snapshot.f, snapshot.s).ok).toBe(true);
    }
  });
});
