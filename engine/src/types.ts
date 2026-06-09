export type PieceType = "I" | "J" | "L" | "O" | "S" | "T" | "Z";
export type BoardCell = PieceType | null;
export type Board = BoardCell[][];
export type RotationState = 0 | 1 | 2 | 3;
export type RotationDirection = "cw" | "ccw";
export type GameStatus = "idle" | "playing" | "paused" | "gameOver";

export interface Point {
  x: number;
  y: number;
}

export interface ActivePiece {
  type: PieceType;
  x: number;
  y: number;
  rotation: RotationState;
}

export interface RequiredEngineConfig {
  cols: number;
  rows: number;
  seed: number;
  visiblePreviewCount: number;
  gravityBaseMs: number;
  gravityStepMs: number;
  gravityMinMs: number;
  softDropGravityMs: number;
  lockDelayMs: number;
  lockResetLimit: number;
  linesPerLevel: number;
}

export type EngineConfig = Partial<RequiredEngineConfig>;

export interface ScoreState {
  score: number;
  lines: number;
  level: number;
  combo: number;
  backToBack: boolean;
  softDropCells: number;
  hardDropCells: number;
  piecesLocked: number;
}

export interface TimerState {
  elapsedMs: number;
  gravityAccumulatorMs: number;
  lockDelayMs: number;
  grounded: boolean;
  lockResetsUsed: number;
}

export interface BagSnapshot {
  queue: PieceType[];
  rngState: number;
}

export interface EngineSnapshot {
  version: 1;
  config: RequiredEngineConfig;
  board: Board;
  active: ActivePiece | null;
  hold: PieceType | null;
  holdUsed: boolean;
  status: GameStatus;
  score: ScoreState;
  timers: TimerState;
  bag: BagSnapshot;
}

export type InputAction =
  | "moveLeft"
  | "moveRight"
  | "rotateCW"
  | "rotateCCW"
  | "softDrop"
  | "hardDrop"
  | "hold";

export interface InputFrame {
  actions?: readonly InputAction[];
  softDropHeld?: boolean;
}

export type ScoreReason = "lineClear" | "softDrop" | "hardDrop";

export type EngineEvent =
  | { type: "gameStarted"; seed: number }
  | { type: "paused" }
  | { type: "resumed" }
  | { type: "pieceSpawned"; piece: ActivePiece; preview: PieceType[] }
  | { type: "pieceMoved"; piece: ActivePiece; dx: number; dy: number; source: "input" | "gravity" | "softDrop" | "hardDrop" }
  | { type: "pieceRotated"; piece: ActivePiece; direction: RotationDirection; kick: Point }
  | { type: "pieceLocked"; piece: ActivePiece }
  | { type: "holdChanged"; hold: PieceType; active: ActivePiece | null; swapped: boolean }
  | { type: "linesCleared"; count: number; rows: number[] }
  | { type: "scoreChanged"; previous: number; current: number; delta: number; reason: ScoreReason }
  | { type: "levelChanged"; previous: number; current: number }
  | { type: "lockDelayReset"; lockResetsUsed: number }
  | { type: "gameOver"; reason: "topOut" | "blockedSpawn" };
