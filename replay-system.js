(function (global) {
  "use strict";

  const SCHEMA = "tetris-replay";
  const VERSION = 1;
  const DEFAULT_FRAME_MS = 1000 / 60;
  const DEFAULT_SNAPSHOT_INTERVAL = 300;

  const Actions = Object.freeze({
    START: "start",
    RESTART: "restart",
    PAUSE: "pause",
    LEFT: "left",
    RIGHT: "right",
    SOFT_DROP: "softDrop",
    ROTATE_CW: "rotateCW",
    ROTATE_CCW: "rotateCCW",
    HARD_DROP: "hardDrop",
    HOLD: "hold"
  });

  function assert(condition, message) {
    if (!condition) {
      throw new Error(`Replay: ${message}`);
    }
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function stableCopy(value) {
    if (Array.isArray(value)) {
      return value.map(stableCopy);
    }

    if (isObject(value)) {
      return Object.keys(value)
        .sort()
        .reduce((copy, key) => {
          const copied = stableCopy(value[key]);
          if (copied !== undefined) {
            copy[key] = copied;
          }
          return copy;
        }, {});
    }

    if (typeof value === "function" || typeof value === "symbol") {
      return undefined;
    }

    return value;
  }

  function stableStringify(value) {
    const text = JSON.stringify(stableCopy(value));
    return text === undefined ? "null" : text;
  }

  function deepClone(value) {
    const copied = stableCopy(value);
    return copied === undefined ? undefined : JSON.parse(JSON.stringify(copied));
  }

  function fnv1a32(text) {
    let hash = 0x811c9dc5;

    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }

    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function hashValue(value) {
    return `fnv1a32:${fnv1a32(stableStringify(value))}`;
  }

  function seedToUint32(seed) {
    if (Number.isFinite(seed)) {
      return seed >>> 0;
    }

    const text = String(seed || "tetris");
    const hashed = Number.parseInt(fnv1a32(text), 16) >>> 0;
    return hashed || 0x9e3779b9;
  }

  function createPrng(seed) {
    let state = seedToUint32(seed);

    return function random() {
      state += 0x6d2b79f5;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createSeed(prefix = "tetris") {
    const cryptoApi = global.crypto;
    const values = new Uint32Array(2);

    if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
      cryptoApi.getRandomValues(values);
    } else {
      values[0] = Date.now() >>> 0;
      values[1] = Math.floor(Math.random() * 0xffffffff) >>> 0;
    }

    return `${prefix}-${values[0].toString(36)}-${values[1].toString(36)}`;
  }

  function shuffleWithRandom(values, random) {
    const result = values.slice();

    for (let index = result.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }

    return result;
  }

  function normalizeFrame(frame) {
    assert(Number.isInteger(frame) && frame >= 0, "frame must be a non-negative integer");
    return frame;
  }

  function normalizeInput(input) {
    assert(isObject(input), "input entry must be an object");
    const normalized = {
      f: normalizeFrame(input.f),
      a: String(input.a || "")
    };

    assert(normalized.a.length > 0, "input action must be provided");

    if (Object.prototype.hasOwnProperty.call(input, "p")) {
      normalized.p = deepClone(input.p);
    }

    return normalized;
  }

  function makeSnapshot(frame, state, options = {}) {
    const snapshotState = deepClone(state);
    const hashSnapshot = options.hashSnapshot || hashValue;
    const snapshot = {
      f: normalizeFrame(frame),
      h: hashSnapshot(snapshotState)
    };

    if (options.includeState !== false) {
      snapshot.s = snapshotState;
    }

    return snapshot;
  }

  function createTetrisSnapshot(state) {
    assert(isObject(state), "state must be an object");

    return {
      board: state.board ? state.board.map((row) => row.slice()) : [],
      current: state.current
        ? {
            type: state.current.type,
            x: state.current.x,
            y: state.current.y,
            matrix: state.current.matrix.map((row) => row.slice())
          }
        : null,
      queue: state.queue ? state.queue.slice() : [],
      holdType: state.holdType || null,
      holdLocked: Boolean(state.holdLocked),
      score: state.score || 0,
      lines: state.lines || 0,
      level: state.level || 1,
      playing: Boolean(state.playing),
      paused: Boolean(state.paused),
      gameOver: Boolean(state.gameOver),
      dropCounter: state.dropCounter || 0
    };
  }

  function replayWithoutIntegrity(replay) {
    const copy = deepClone(replay);
    delete copy.integrity;
    return copy;
  }

  function computeIntegrity(replay) {
    return {
      inputHash: hashValue(replay.inputs || []),
      snapshotHash: hashValue(replay.snapshots || []),
      replayHash: hashValue(replayWithoutIntegrity(replay))
    };
  }

  function validateReplay(replay) {
    assert(isObject(replay), "replay must be an object");
    assert(replay.schema === SCHEMA, `schema must be ${SCHEMA}`);
    assert(replay.version === VERSION, `version must be ${VERSION}`);
    assert(typeof replay.seed === "string" && replay.seed.length > 0, "seed must be a string");
    assert(Number.isFinite(replay.frameMs) && replay.frameMs > 0, "frameMs must be positive");
    assert(Number.isInteger(replay.durationFrames) && replay.durationFrames >= 0, "durationFrames is invalid");
    assert(Array.isArray(replay.inputs), "inputs must be an array");
    assert(Array.isArray(replay.snapshots), "snapshots must be an array");

    let previousInputFrame = 0;
    replay.inputs.forEach((input, index) => {
      const normalized = normalizeInput(input);
      assert(normalized.f >= previousInputFrame, `input ${index} is out of order`);
      assert(normalized.f <= replay.durationFrames, `input ${index} exceeds replay duration`);
      previousInputFrame = normalized.f;
    });

    let previousSnapshotFrame = 0;
    replay.snapshots.forEach((snapshot, index) => {
      assert(isObject(snapshot), `snapshot ${index} must be an object`);
      normalizeFrame(snapshot.f);
      assert(typeof snapshot.h === "string" && snapshot.h.length > 0, `snapshot ${index} must have a hash`);
      assert(snapshot.f >= previousSnapshotFrame, `snapshot ${index} is out of order`);
      assert(snapshot.f <= replay.durationFrames, `snapshot ${index} exceeds replay duration`);
      previousSnapshotFrame = snapshot.f;
    });

    if (replay.integrity) {
      const expected = computeIntegrity(replay);
      assert(replay.integrity.inputHash === expected.inputHash, "input hash mismatch");
      assert(replay.integrity.snapshotHash === expected.snapshotHash, "snapshot hash mismatch");
      assert(replay.integrity.replayHash === expected.replayHash, "replay hash mismatch");
    }

    return true;
  }

  function importReplay(source) {
    const replay = typeof source === "string" ? JSON.parse(source) : deepClone(source);
    validateReplay(replay);
    return replay;
  }

  function exportReplay(replay, options = {}) {
    const normalized = importReplay(replay);
    const indentation = options.pretty === false ? 0 : 2;
    return JSON.stringify(normalized, null, indentation);
  }

  class ReplayRecorder {
    constructor(options = {}) {
      this.seed = String(options.seed || createSeed());
      this.appVersion = options.appVersion || "static-tetris";
      this.frameMs = options.frameMs ?? DEFAULT_FRAME_MS;
      this.snapshotInterval = options.snapshotInterval ?? DEFAULT_SNAPSHOT_INTERVAL;
      this.hashSnapshot = options.hashSnapshot || hashValue;
      this.metadata = deepClone(options.metadata || {});
      this.inputs = [];
      this.snapshots = [];
      this.status = "idle";
      this.startedAt = null;
      this.endedAt = null;
      this.durationFrames = 0;
      this.result = null;
    }

    start(initialState, frame = 0) {
      assert(this.status === "idle", "recorder has already started");
      this.status = "recording";
      this.startedAt = new Date().toISOString();
      this.durationFrames = normalizeFrame(frame);

      if (initialState !== undefined) {
        this.recordSnapshot(frame, initialState, { force: true });
      }

      return this;
    }

    recordInput(frame, action, payload) {
      assert(this.status === "recording", "recorder is not recording");
      const input = { f: frame, a: action };
      if (payload !== undefined) {
        input.p = payload;
      }
      const entry = normalizeInput(input);
      const previous = this.inputs[this.inputs.length - 1];
      assert(!previous || entry.f >= previous.f, "inputs must be recorded in frame order");
      this.inputs.push(entry);
      this.durationFrames = Math.max(this.durationFrames, entry.f);
      return entry;
    }

    markFrame(frame) {
      assert(this.status === "recording", "recorder is not recording");
      this.durationFrames = Math.max(this.durationFrames, normalizeFrame(frame));
      return this.durationFrames;
    }

    recordSnapshot(frame, state, options = {}) {
      assert(this.status === "recording", "recorder is not recording");
      const normalizedFrame = normalizeFrame(frame);
      this.durationFrames = Math.max(this.durationFrames, normalizedFrame);
      const shouldRecord =
        options.force === true ||
        this.snapshotInterval <= 0 ||
        normalizedFrame % this.snapshotInterval === 0;

      if (!shouldRecord) {
        return null;
      }

      const snapshot = makeSnapshot(normalizedFrame, state, {
        hashSnapshot: this.hashSnapshot,
        includeState: options.includeState
      });
      const existingIndex = this.snapshots.findIndex((item) => item.f === normalizedFrame);

      if (existingIndex >= 0) {
        this.snapshots[existingIndex] = snapshot;
      } else {
        this.snapshots.push(snapshot);
        this.snapshots.sort((left, right) => left.f - right.f);
      }

      return snapshot;
    }

    stop(finalState, result = {}, frame = this.durationFrames) {
      assert(this.status === "recording", "recorder is not recording");
      const finalFrame = normalizeFrame(frame);
      this.durationFrames = Math.max(this.durationFrames, finalFrame);

      if (finalState !== undefined) {
        this.recordSnapshot(finalFrame, finalState, { force: true });
      }

      this.status = "stopped";
      this.endedAt = new Date().toISOString();
      this.result = deepClone(result);
      return this.toJSON();
    }

    toJSON() {
      const replay = {
        schema: SCHEMA,
        version: VERSION,
        createdAt: this.startedAt,
        endedAt: this.endedAt,
        appVersion: this.appVersion,
        seed: this.seed,
        frameMs: this.frameMs,
        durationFrames: this.durationFrames,
        metadata: deepClone(this.metadata),
        inputs: deepClone(this.inputs),
        snapshots: deepClone(this.snapshots),
        result: deepClone(this.result)
      };

      replay.integrity = computeIntegrity(replay);
      return replay;
    }
  }

  class ReplayPlayback {
    constructor(replay, options = {}) {
      this.replay = importReplay(replay);
      this.hashSnapshot = options.hashSnapshot || hashValue;
      this.status = "idle";
      this.frame = 0;
      this.speed = 1;
      this.inputIndex = 0;
    }

    play() {
      if (this.status !== "ended") {
        this.status = "playing";
      }
      return this;
    }

    pause() {
      if (this.status === "playing") {
        this.status = "paused";
      }
      return this;
    }

    stop() {
      this.status = "idle";
      this.seek(0);
      return this;
    }

    step(frames = 1) {
      const nextFrame = Math.min(
        this.replay.durationFrames,
        this.frame + Math.max(1, Math.floor(frames))
      );
      this.seek(nextFrame);

      if (this.frame >= this.replay.durationFrames) {
        this.status = "ended";
      }

      return this.frame;
    }

    seek(frame) {
      this.frame = Math.min(this.replay.durationFrames, normalizeFrame(frame));
      this.inputIndex = this.replay.inputs.findIndex((input) => input.f >= this.frame);

      if (this.inputIndex < 0) {
        this.inputIndex = this.replay.inputs.length;
      }

      return this;
    }

    setSpeed(speed) {
      assert(Number.isFinite(speed) && speed > 0, "speed must be positive");
      this.speed = speed;
      return this;
    }

    inputsForFrame(frame = this.frame) {
      const normalizedFrame = normalizeFrame(frame);
      return this.replay.inputs.filter((input) => input.f === normalizedFrame).map(deepClone);
    }

    consumeInputsForFrame(frame = this.frame) {
      const normalizedFrame = normalizeFrame(frame);
      const inputs = [];

      while (
        this.inputIndex < this.replay.inputs.length &&
        this.replay.inputs[this.inputIndex].f <= normalizedFrame
      ) {
        const input = this.replay.inputs[this.inputIndex];
        if (input.f === normalizedFrame) {
          inputs.push(deepClone(input));
        }
        this.inputIndex += 1;
      }

      return inputs;
    }

    expectedSnapshot(frame = this.frame) {
      const normalizedFrame = normalizeFrame(frame);
      const snapshot = this.replay.snapshots.find((item) => item.f === normalizedFrame);
      return snapshot ? deepClone(snapshot) : null;
    }

    validateFrame(frame, state) {
      const expected = this.expectedSnapshot(frame);

      if (!expected) {
        return {
          ok: true,
          skipped: true,
          frame: normalizeFrame(frame)
        };
      }

      const actualHash = this.hashSnapshot(deepClone(state));

      return {
        ok: actualHash === expected.h,
        skipped: false,
        frame: expected.f,
        expectedHash: expected.h,
        actualHash
      };
    }

    export(options = {}) {
      return exportReplay(this.replay, options);
    }
  }

  const api = Object.freeze({
    SCHEMA,
    VERSION,
    DEFAULT_FRAME_MS,
    DEFAULT_SNAPSHOT_INTERVAL,
    Actions,
    ReplayRecorder,
    ReplayPlayback,
    computeIntegrity,
    createPrng,
    createSeed,
    createTetrisSnapshot,
    exportReplay,
    hashValue,
    importReplay,
    makeSnapshot,
    shuffleWithRandom,
    stableStringify,
    validateReplay
  });

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }

  global.TetrisReplay = api;
})(typeof window !== "undefined" ? window : globalThis);
