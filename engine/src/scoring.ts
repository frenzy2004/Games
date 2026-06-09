import type { ScoreState } from "./types";

const LINE_CLEAR_POINTS = [0, 100, 300, 500, 800] as const;

export function createScoreState(): ScoreState {
  return {
    score: 0,
    lines: 0,
    level: 1,
    combo: -1,
    backToBack: false,
    softDropCells: 0,
    hardDropCells: 0,
    piecesLocked: 0
  };
}

export function lineClearScore(cleared: number, level: number): number {
  return (LINE_CLEAR_POINTS[cleared] ?? 0) * level;
}

export function levelForLines(lines: number, linesPerLevel: number): number {
  return Math.floor(lines / linesPerLevel) + 1;
}

export function gravityIntervalForLevel(
  level: number,
  baseMs: number,
  stepMs: number,
  minMs: number
): number {
  return Math.max(minMs, baseMs - (level - 1) * stepMs);
}
