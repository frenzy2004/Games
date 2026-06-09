import { describe, expect, it } from "vitest";
import { TetrisEngine } from "../../engine/src";

describe("TetrisEngine deterministic core", () => {
  it("starts from a seed with a stable preview queue", () => {
    const left = new TetrisEngine({ seed: 1234 });
    const right = new TetrisEngine({ seed: 1234 });

    left.start();
    right.start();

    expect(left.getPreview(7)).toEqual(right.getPreview(7));
    expect(left.snapshot()).toEqual(right.snapshot());
  });

  it("scores hard drops deterministically", () => {
    const engine = new TetrisEngine({ seed: 7 });
    engine.start();

    const before = engine.snapshot().score.score;
    const events = engine.dispatch("hardDrop");
    const after = engine.snapshot().score.score;

    expect(events.some((event) => event.type === "pieceLocked")).toBe(true);
    expect(after).toBeGreaterThan(before);
  });

  it("restores from a snapshot and continues with the same outcome", () => {
    const original = new TetrisEngine({ seed: 99 });
    original.start();
    original.dispatch("moveLeft");
    original.tick(120);

    const restored = TetrisEngine.fromSnapshot(original.snapshot());

    const actions = ["rotateCW", "hardDrop", "hold"] as const;
    for (const action of actions) {
      original.dispatch(action);
      restored.dispatch(action);
    }

    expect(restored.snapshot()).toEqual(original.snapshot());
  });
});

