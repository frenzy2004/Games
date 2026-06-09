"use strict";

// Standalone mode-design constants. This file is intentionally not loaded by
// index.html yet; it exists as a stable integration target for a future mode
// runtime.

const TETRIS_MODE_SPEC_VERSION = "0.1.0";

const TETRIS_MODE_IDS = Object.freeze({
  MARATHON: "marathon",
  SPRINT_40L: "sprint-40l",
  ULTRA_2_MIN: "ultra-2min",
  ZEN: "zen",
  PUZZLE: "puzzle",
  BATTLE: "battle"
});

const TETRIS_MODE_HOOKS = Object.freeze([
  "setup",
  "onStart",
  "onTick",
  "getGravityMs",
  "onBeforeAction",
  "onSoftDrop",
  "onHardDrop",
  "onPieceLocked",
  "onLinesCleared",
  "onBeforeSpawn",
  "onAfterSpawn",
  "onTopOut",
  "onPause",
  "onResume",
  "getResult"
]);

const TETRIS_SHARED_SCORING = Object.freeze({
  softDropPerCell: 1,
  hardDropPerCell: 2,
  lineClearByCount: Object.freeze([0, 100, 300, 500, 800]),
  comboPerIndexPerLevel: 50,
  backToBackMultiplier: 0.5,
  puzzleLineClearByCount: Object.freeze([0, 10, 30, 50, 80])
});

const TETRIS_BATTLE_RULES = Object.freeze({
  attackByLineClear: Object.freeze([0, 0, 1, 2, 4]),
  backToBackTetrisBonus: 1,
  comboAttack(comboIndex) {
    if (comboIndex < 1) {
      return 0;
    }
    return Math.floor((comboIndex + 1) / 2);
  },
  incomingDelayLocks: 1,
  cancelIncomingFirst: true,
  garbageHolePolicy: "same-hole-per-batch"
});

const TETRIS_MODE_DEFINITIONS = Object.freeze({
  [TETRIS_MODE_IDS.MARATHON]: Object.freeze({
    id: TETRIS_MODE_IDS.MARATHON,
    label: "Marathon",
    objective: "Play for score until top-out.",
    timer: Object.freeze({ type: "elapsed" }),
    win: Object.freeze({ type: "none" }),
    loss: Object.freeze([{ type: "topOut" }]),
    gravity: Object.freeze({
      type: "level",
      startMs: 840,
      stepMs: 64,
      minMs: 90,
      linesPerLevel: 10
    }),
    scoring: Object.freeze({
      profile: "standard",
      drops: true,
      lineClears: true,
      combos: true,
      backToBack: true,
      rankBy: "score"
    }),
    requiredHooks: Object.freeze([
      "getGravityMs",
      "onSoftDrop",
      "onHardDrop",
      "onLinesCleared",
      "onTopOut",
      "getResult"
    ])
  }),

  [TETRIS_MODE_IDS.SPRINT_40L]: Object.freeze({
    id: TETRIS_MODE_IDS.SPRINT_40L,
    label: "Sprint 40L",
    objective: "Clear 40 lines as fast as possible.",
    timer: Object.freeze({ type: "elapsed", precision: "ms" }),
    win: Object.freeze({ type: "linesAtLeast", count: 40 }),
    loss: Object.freeze([{ type: "topOut" }]),
    gravity: Object.freeze({
      type: "fixed",
      defaultMs: 840,
      selectable: true
    }),
    scoring: Object.freeze({
      profile: "standard-secondary",
      drops: true,
      lineClears: true,
      combos: false,
      backToBack: false,
      rankBy: "time"
    }),
    requiredHooks: Object.freeze([
      "setup",
      "onStart",
      "onTick",
      "getGravityMs",
      "onLinesCleared",
      "onTopOut",
      "getResult"
    ])
  }),

  [TETRIS_MODE_IDS.ULTRA_2_MIN]: Object.freeze({
    id: TETRIS_MODE_IDS.ULTRA_2_MIN,
    label: "Ultra 2-Min",
    objective: "Score as many points as possible in two minutes.",
    timer: Object.freeze({ type: "countdown", limitMs: 120000 }),
    win: Object.freeze({ type: "timerExpired", result: "ended" }),
    loss: Object.freeze([{ type: "topOut" }]),
    gravity: Object.freeze({
      type: "level",
      startMs: 840,
      stepMs: 64,
      minMs: 90,
      linesPerLevel: 10
    }),
    scoring: Object.freeze({
      profile: "standard",
      drops: true,
      lineClears: true,
      combos: true,
      backToBack: true,
      rankBy: "score"
    }),
    requiredHooks: Object.freeze([
      "setup",
      "onTick",
      "onSoftDrop",
      "onHardDrop",
      "onLinesCleared",
      "onTopOut",
      "getResult"
    ])
  }),

  [TETRIS_MODE_IDS.ZEN]: Object.freeze({
    id: TETRIS_MODE_IDS.ZEN,
    label: "Zen",
    objective: "Play endlessly without failure pressure.",
    timer: Object.freeze({ type: "elapsed", optional: true }),
    win: Object.freeze({ type: "none" }),
    loss: Object.freeze([]),
    topOut: Object.freeze({ behavior: "recover", preserveStats: true }),
    gravity: Object.freeze({
      type: "fixed",
      defaultMs: 900,
      selectable: true
    }),
    scoring: Object.freeze({
      profile: "informational",
      drops: false,
      lineClears: false,
      combos: false,
      backToBack: false,
      rankBy: "none"
    }),
    requiredHooks: Object.freeze([
      "setup",
      "getGravityMs",
      "onTopOut",
      "onLinesCleared",
      "getResult"
    ])
  }),

  [TETRIS_MODE_IDS.PUZZLE]: Object.freeze({
    id: TETRIS_MODE_IDS.PUZZLE,
    label: "Puzzle",
    objective: "Complete a finite challenge objective.",
    timer: Object.freeze({ type: "challenge-defined" }),
    win: Object.freeze({ type: "challengeObjectivesComplete" }),
    loss: Object.freeze([
      { type: "topOut" },
      { type: "queueExhausted" },
      { type: "pieceLimitExhausted" },
      { type: "moveLimitExhausted" },
      { type: "timerExpired" }
    ]),
    gravity: Object.freeze({ type: "challenge-defined" }),
    challengeSchema: Object.freeze({
      board: "Array<Array<null | pieceType>>",
      queue: "Array<pieceType>",
      holdAllowed: "boolean",
      gravityMs: "number | null",
      timeLimitMs: "number | null",
      pieceLimit: "number | null",
      objectives: "Array<objective>"
    }),
    scoring: Object.freeze({
      profile: "puzzle-rating",
      objectiveComplete: 1000,
      unusedPiece: 100,
      remainingSecond: 10,
      drops: false,
      lineClears: "puzzleLineClearByCount",
      rankBy: "rating"
    }),
    requiredHooks: Object.freeze([
      "setup",
      "onBeforeAction",
      "getGravityMs",
      "onTick",
      "onPieceLocked",
      "onLinesCleared",
      "onBeforeSpawn",
      "onTopOut",
      "getResult"
    ])
  }),

  [TETRIS_MODE_IDS.BATTLE]: Object.freeze({
    id: TETRIS_MODE_IDS.BATTLE,
    label: "Battle",
    objective: "Top out the opponent before they top out you.",
    timer: Object.freeze({ type: "elapsed", optionalLimitMs: null }),
    win: Object.freeze([
      { type: "opponentTopOut" },
      { type: "targetKosReached" }
    ]),
    loss: Object.freeze([{ type: "topOut" }]),
    gravity: Object.freeze({
      type: "fixed",
      defaultMs: 700,
      selectable: true
    }),
    scoring: Object.freeze({
      profile: "battle-stats",
      rankBy: "kos",
      trackScoreAsSecondary: true
    }),
    garbage: TETRIS_BATTLE_RULES,
    requiredHooks: Object.freeze([
      "setup",
      "onLinesCleared",
      "onBeforeSpawn",
      "onTopOut",
      "onTick",
      "getResult"
    ])
  })
});

const TETRIS_MODE_SPECS = Object.freeze({
  version: TETRIS_MODE_SPEC_VERSION,
  ids: TETRIS_MODE_IDS,
  hooks: TETRIS_MODE_HOOKS,
  scoring: TETRIS_SHARED_SCORING,
  battleRules: TETRIS_BATTLE_RULES,
  definitions: TETRIS_MODE_DEFINITIONS
});

if (typeof window !== "undefined") {
  window.TETRIS_MODE_SPECS = TETRIS_MODE_SPECS;
}
