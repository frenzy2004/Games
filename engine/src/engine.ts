import { clearFullLines, cloneBoard, createBoard, canPlace, isGrounded, lockPiece } from "./board";
import { DEFAULT_CONFIG } from "./constants";
import { createSpawnPiece, movePiece } from "./pieces";
import { SevenBag } from "./rng";
import { createScoreState, gravityIntervalForLevel, levelForLines, lineClearScore } from "./scoring";
import { attemptSrsRotation } from "./srs";
import type {
  ActivePiece,
  Board,
  EngineConfig,
  EngineEvent,
  EngineSnapshot,
  GameStatus,
  InputAction,
  InputFrame,
  PieceType,
  RequiredEngineConfig,
  ScoreReason,
  ScoreState,
  TimerState
} from "./types";

export class TetrisEngine {
  private config: RequiredEngineConfig;
  private board: Board;
  private active: ActivePiece | null;
  private holdPiece: PieceType | null;
  private holdUsed: boolean;
  private status: GameStatus;
  private score: ScoreState;
  private timers: TimerState;
  private bag: SevenBag;

  constructor(config: EngineConfig = {}) {
    this.config = normalizeConfig(config);
    this.board = createBoard(this.config.rows, this.config.cols);
    this.active = null;
    this.holdPiece = null;
    this.holdUsed = false;
    this.status = "idle";
    this.score = createScoreState();
    this.timers = createTimerState();
    this.bag = new SevenBag(this.config.seed);
  }

  static fromSnapshot(snapshot: EngineSnapshot): TetrisEngine {
    const engine = new TetrisEngine(snapshot.config);
    engine.loadSnapshot(snapshot);
    return engine;
  }

  start(seed = this.config.seed): EngineEvent[] {
    this.config = normalizeConfig({ ...this.config, seed });
    this.board = createBoard(this.config.rows, this.config.cols);
    this.active = null;
    this.holdPiece = null;
    this.holdUsed = false;
    this.status = "playing";
    this.score = createScoreState();
    this.timers = createTimerState();
    this.bag = new SevenBag(seed);

    const events: EngineEvent[] = [{ type: "gameStarted", seed }];
    this.spawnNext(events);
    return events;
  }

  pause(): EngineEvent[] {
    if (this.status !== "playing") {
      return [];
    }

    this.status = "paused";
    return [{ type: "paused" }];
  }

  resume(): EngineEvent[] {
    if (this.status !== "paused") {
      return [];
    }

    this.status = "playing";
    return [{ type: "resumed" }];
  }

  dispatch(action: InputAction): EngineEvent[] {
    return this.applyAction(action);
  }

  tick(deltaMs: number, input: InputFrame = {}): EngineEvent[] {
    const events: EngineEvent[] = [];

    for (const action of input.actions ?? []) {
      events.push(...this.applyAction(action));
    }

    if (!this.canAct()) {
      return events;
    }

    this.timers.elapsedMs += Math.max(0, deltaMs);
    this.timers.gravityAccumulatorMs += Math.max(0, deltaMs);

    const interval = input.softDropHeld
      ? this.config.softDropGravityMs
      : gravityIntervalForLevel(
          this.score.level,
          this.config.gravityBaseMs,
          this.config.gravityStepMs,
          this.config.gravityMinMs
        );

    while (this.canAct() && this.timers.gravityAccumulatorMs >= interval) {
      this.timers.gravityAccumulatorMs -= interval;
      const moved = this.stepDown(input.softDropHeld ? "softDrop" : "gravity", events);

      if (!moved) {
        break;
      }
    }

    this.advanceLockDelay(deltaMs, events);
    return events;
  }

  snapshot(): EngineSnapshot {
    return {
      version: 1,
      config: { ...this.config },
      board: cloneBoard(this.board),
      active: this.active ? { ...this.active } : null,
      hold: this.holdPiece,
      holdUsed: this.holdUsed,
      status: this.status,
      score: { ...this.score },
      timers: { ...this.timers },
      bag: this.bag.snapshot()
    };
  }

  loadSnapshot(snapshot: EngineSnapshot): void {
    this.config = normalizeConfig(snapshot.config);
    this.board = cloneBoard(snapshot.board);
    this.active = snapshot.active ? { ...snapshot.active } : null;
    this.holdPiece = snapshot.hold;
    this.holdUsed = snapshot.holdUsed;
    this.status = snapshot.status;
    this.score = { ...snapshot.score };
    this.timers = { ...snapshot.timers };
    this.bag = SevenBag.fromSnapshot(this.config.seed, snapshot.bag);
  }

  getPreview(count = this.config.visiblePreviewCount): PieceType[] {
    return this.bag.preview(count);
  }

  private applyAction(action: InputAction): EngineEvent[] {
    if (!this.canAct()) {
      return [];
    }

    const events: EngineEvent[] = [];

    switch (action) {
      case "moveLeft":
        this.tryMove(-1, 0, "input", events);
        break;
      case "moveRight":
        this.tryMove(1, 0, "input", events);
        break;
      case "rotateCW":
        this.tryRotate("cw", events);
        break;
      case "rotateCCW":
        this.tryRotate("ccw", events);
        break;
      case "softDrop":
        this.stepDown("softDrop", events);
        break;
      case "hardDrop":
        this.hardDrop(events);
        break;
      case "hold":
        this.hold(events);
        break;
    }

    this.advanceGroundedState();
    return events;
  }

  private tryMove(dx: number, dy: number, source: "input" | "gravity" | "softDrop" | "hardDrop", events: EngineEvent[]): boolean {
    const active = this.active;

    if (!active) {
      return false;
    }

    const candidate = movePiece(active, dx, dy);

    if (!canPlace(this.board, candidate)) {
      return false;
    }

    this.active = candidate;
    events.push({ type: "pieceMoved", piece: { ...candidate }, dx, dy, source });

    if (source === "input") {
      this.resetLockDelayIfGrounded(events);
    }

    return true;
  }

  private tryRotate(direction: "cw" | "ccw", events: EngineEvent[]): void {
    const active = this.active;

    if (!active) {
      return;
    }

    const attempt = attemptSrsRotation(this.board, active, direction);

    if (!attempt) {
      return;
    }

    this.active = attempt.piece;
    events.push({
      type: "pieceRotated",
      piece: { ...attempt.piece },
      direction,
      kick: { ...attempt.kick }
    });
    this.resetLockDelayIfGrounded(events);
  }

  private stepDown(source: "gravity" | "softDrop", events: EngineEvent[]): boolean {
    const moved = this.tryMove(0, 1, source, events);

    if (moved && source === "softDrop") {
      this.score.softDropCells += 1;
      this.addScore(1, "softDrop", events);
    }

    return moved;
  }

  private hardDrop(events: EngineEvent[]): void {
    const active = this.active;

    if (!active) {
      return;
    }

    let distance = 0;
    let candidate = active;

    while (canPlace(this.board, movePiece(candidate, 0, 1))) {
      candidate = movePiece(candidate, 0, 1);
      distance += 1;
    }

    this.active = candidate;
    this.score.hardDropCells += distance;
    events.push({ type: "pieceMoved", piece: { ...candidate }, dx: 0, dy: distance, source: "hardDrop" });
    this.addScore(distance * 2, "hardDrop", events);
    this.lockActive(events);
  }

  private hold(events: EngineEvent[]): void {
    const active = this.active;

    if (!active || this.holdUsed) {
      return;
    }

    const outgoing = active.type;
    const swapped = this.holdPiece !== null;
    const incoming = this.holdPiece ?? this.bag.next();
    this.bag.ensureQueue(this.config.visiblePreviewCount);
    this.holdPiece = outgoing;
    this.active = createSpawnPiece(incoming, this.config.cols);
    this.holdUsed = true;
    this.resetLockState();

    events.push({
      type: "holdChanged",
      hold: this.holdPiece,
      active: this.active ? { ...this.active } : null,
      swapped
    });

    if (this.active && !canPlace(this.board, this.active)) {
      this.finishGame("blockedSpawn", events);
    }
  }

  private lockActive(events: EngineEvent[]): void {
    const active = this.active;

    if (!active) {
      return;
    }

    const lockedPiece = { ...active };
    const locked = lockPiece(this.board, active);
    this.board = locked.board;
    this.active = null;
    this.score.piecesLocked += 1;
    events.push({ type: "pieceLocked", piece: lockedPiece });

    if (locked.toppedOut) {
      this.finishGame("topOut", events);
      return;
    }

    const cleared = clearFullLines(this.board);
    this.board = cleared.board;
    this.applyLineClear(cleared.rows, events);
    this.spawnNext(events);
  }

  private applyLineClear(rows: number[], events: EngineEvent[]): void {
    const count = rows.length;

    if (count === 0) {
      this.score.combo = -1;
      return;
    }

    const previousLevel = this.score.level;
    this.score.lines += count;
    this.score.combo += 1;
    this.score.backToBack = count === 4 ? true : false;
    this.score.level = levelForLines(this.score.lines, this.config.linesPerLevel);

    events.push({ type: "linesCleared", count, rows: rows.slice() });
    this.addScore(lineClearScore(count, previousLevel), "lineClear", events);

    if (this.score.level !== previousLevel) {
      events.push({ type: "levelChanged", previous: previousLevel, current: this.score.level });
    }
  }

  private spawnNext(events: EngineEvent[]): void {
    const type = this.bag.next();
    this.bag.ensureQueue(this.config.visiblePreviewCount);
    this.active = createSpawnPiece(type, this.config.cols);
    this.holdUsed = false;
    this.resetLockState();

    events.push({
      type: "pieceSpawned",
      piece: { ...this.active },
      preview: this.bag.preview(this.config.visiblePreviewCount)
    });

    if (!canPlace(this.board, this.active)) {
      this.finishGame("blockedSpawn", events);
    }
  }

  private addScore(points: number, reason: ScoreReason, events: EngineEvent[]): void {
    if (points <= 0) {
      return;
    }

    const previous = this.score.score;
    this.score.score += points;
    events.push({
      type: "scoreChanged",
      previous,
      current: this.score.score,
      delta: points,
      reason
    });
  }

  private advanceLockDelay(deltaMs: number, events: EngineEvent[]): void {
    const active = this.active;

    if (!active) {
      return;
    }

    if (!isGrounded(this.board, active)) {
      this.resetLockState();
      return;
    }

    if (!this.timers.grounded) {
      this.timers.grounded = true;
      this.timers.lockDelayMs = 0;
      return;
    }

    this.timers.lockDelayMs += Math.max(0, deltaMs);

    if (this.timers.lockDelayMs >= this.config.lockDelayMs) {
      this.lockActive(events);
    }
  }

  private advanceGroundedState(): void {
    const active = this.active;

    if (!active) {
      return;
    }

    if (!isGrounded(this.board, active)) {
      this.resetLockState();
    } else if (!this.timers.grounded) {
      this.timers.grounded = true;
      this.timers.lockDelayMs = 0;
    }
  }

  private resetLockDelayIfGrounded(events: EngineEvent[]): void {
    const active = this.active;

    if (!active || !isGrounded(this.board, active)) {
      return;
    }

    if (this.timers.lockResetsUsed >= this.config.lockResetLimit) {
      return;
    }

    this.timers.lockDelayMs = 0;
    this.timers.grounded = true;
    this.timers.lockResetsUsed += 1;
    events.push({ type: "lockDelayReset", lockResetsUsed: this.timers.lockResetsUsed });
  }

  private resetLockState(): void {
    this.timers.lockDelayMs = 0;
    this.timers.grounded = false;
    this.timers.lockResetsUsed = 0;
  }

  private finishGame(reason: "topOut" | "blockedSpawn", events: EngineEvent[]): void {
    this.status = "gameOver";
    this.active = null;
    events.push({ type: "gameOver", reason });
  }

  private canAct(): boolean {
    return this.status === "playing" && this.active !== null;
  }
}

function normalizeConfig(config: EngineConfig): RequiredEngineConfig {
  return {
    ...DEFAULT_CONFIG,
    ...config,
    cols: Math.max(4, Math.floor(config.cols ?? DEFAULT_CONFIG.cols)),
    rows: Math.max(4, Math.floor(config.rows ?? DEFAULT_CONFIG.rows)),
    seed: Math.floor(config.seed ?? DEFAULT_CONFIG.seed),
    visiblePreviewCount: Math.max(0, Math.floor(config.visiblePreviewCount ?? DEFAULT_CONFIG.visiblePreviewCount)),
    gravityBaseMs: Math.max(1, config.gravityBaseMs ?? DEFAULT_CONFIG.gravityBaseMs),
    gravityStepMs: Math.max(0, config.gravityStepMs ?? DEFAULT_CONFIG.gravityStepMs),
    gravityMinMs: Math.max(1, config.gravityMinMs ?? DEFAULT_CONFIG.gravityMinMs),
    softDropGravityMs: Math.max(1, config.softDropGravityMs ?? DEFAULT_CONFIG.softDropGravityMs),
    lockDelayMs: Math.max(0, config.lockDelayMs ?? DEFAULT_CONFIG.lockDelayMs),
    lockResetLimit: Math.max(0, Math.floor(config.lockResetLimit ?? DEFAULT_CONFIG.lockResetLimit)),
    linesPerLevel: Math.max(1, Math.floor(config.linesPerLevel ?? DEFAULT_CONFIG.linesPerLevel))
  };
}

function createTimerState(): TimerState {
  return {
    elapsedMs: 0,
    gravityAccumulatorMs: 0,
    lockDelayMs: 0,
    grounded: false,
    lockResetsUsed: 0
  };
}
