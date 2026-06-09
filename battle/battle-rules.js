"use strict";

// Standalone battle/multiplayer scaffold. This file is not loaded by
// index.html yet; keep it pure so local battle, network battle, and tests can
// share one rules contract.

const BATTLE_RULESET_VERSION = "0.1.0";
const BATTLE_ROOM_VERSION = "battle-room-v1";
const BATTLE_COLS = 10;
const BATTLE_ROWS = 20;
const BATTLE_EMPTY = null;
const BATTLE_GARBAGE_CELL = "G";

const BATTLE_STATUS = Object.freeze({
  LOBBY: "lobby",
  COUNTDOWN: "countdown",
  PLAYING: "playing",
  RESOLVING: "resolving",
  FINISHED: "finished"
});

const BATTLE_MESSAGE_TYPES = Object.freeze({
  INPUT: "input",
  LOCK: "lock",
  ATTACK: "attack",
  GARBAGE_APPLIED: "garbageApplied",
  SNAPSHOT: "snapshot",
  HEARTBEAT: "heartbeat",
  RESULT: "result"
});

const DEFAULT_ATTACK_TABLE = Object.freeze({
  lineClear: Object.freeze([0, 0, 1, 2, 4]),
  backToBackTetrisBonus: 1,
  perfectClearBonus: 6,
  comboAttack(comboIndex) {
    if (comboIndex < 1) {
      return 0;
    }
    return Math.floor((comboIndex + 1) / 2);
  }
});

const DEFAULT_BATTLE_RULES = Object.freeze({
  version: BATTLE_RULESET_VERSION,
  cols: BATTLE_COLS,
  rows: BATTLE_ROWS,
  gravityMs: 700,
  attackTable: DEFAULT_ATTACK_TABLE,
  incomingDelayLocks: 1,
  cancelIncomingFirst: true,
  garbageHolePolicy: "same-hole-per-packet",
  garbageCell: BATTLE_GARBAGE_CELL,
  maxPlayers: 2,
  snapshotEveryTicks: 120
});

function createEmptyBoard(rows = BATTLE_ROWS, cols = BATTLE_COLS) {
  return Array.from({ length: rows }, () => Array(cols).fill(BATTLE_EMPTY));
}

function cloneBoard(board) {
  return board.map((row) => row.slice());
}

function createBattlePlayerState(options = {}) {
  const playerId = options.playerId || "player";

  return {
    playerId,
    displayName: options.displayName || playerId,
    role: options.role || "player",
    connected: options.connected !== false,
    alive: options.alive !== false,
    seed: options.seed || 1,
    board: options.board ? cloneBoard(options.board) : createEmptyBoard(),
    boardHash: options.boardHash || null,
    stats: {
      attackSent: 0,
      garbageCanceled: 0,
      garbageReceived: 0,
      garbageApplied: 0,
      linesCleared: 0,
      piecesLocked: 0,
      kos: 0
    },
    garbage: {
      incomingQueue: [],
      lastHoleColumn: null
    },
    sync: {
      lastInputSeq: 0,
      lastAckSeq: 0,
      lastSnapshotTick: 0
    }
  };
}

function createBattleRoomState(options = {}) {
  const playerIds = options.playerIds || ["p1", "p2"];
  const players = {};

  playerIds.forEach((playerId, index) => {
    players[playerId] = createBattlePlayerState({
      playerId,
      displayName: index === 0 ? "Player 1" : "Player 2",
      seed: (options.seed || 1) + index
    });
  });

  return {
    version: BATTLE_ROOM_VERSION,
    roomId: options.roomId || "local-battle",
    rulesetVersion: DEFAULT_BATTLE_RULES.version,
    status: playerIds.length >= 2 ? BATTLE_STATUS.COUNTDOWN : BATTLE_STATUS.LOBBY,
    seed: options.seed || 1,
    tick: options.tick || 0,
    createdAtMs: options.createdAtMs || 0,
    countdownEndsAtMs: null,
    hostPlayerId: options.hostPlayerId || playerIds[0] || null,
    winnerPlayerId: null,
    players,
    eventLog: [],
    result: null
  };
}

function getOpponentId(roomState, playerId) {
  return Object.keys(roomState.players).find((candidateId) => candidateId !== playerId) || null;
}

function computeAttack(clearEvent = {}, table = DEFAULT_ATTACK_TABLE) {
  const cleared = Math.max(0, Math.min(4, clearEvent.cleared || clearEvent.count || 0));
  const base = table.lineClear[cleared] || 0;
  const backToBack =
    cleared === 4 && clearEvent.backToBack ? table.backToBackTetrisBonus : 0;
  const combo = cleared > 0 ? table.comboAttack(clearEvent.comboIndex || 0) : 0;
  const perfectClear =
    cleared > 0 && clearEvent.perfectClear ? table.perfectClearBonus : 0;
  const total = base + backToBack + combo + perfectClear;

  return {
    total,
    base,
    backToBack,
    combo,
    perfectClear,
    cleared
  };
}

function normalizeGarbagePacket(packet, rules = DEFAULT_BATTLE_RULES) {
  return {
    id: packet.id,
    sourcePlayerId: packet.sourcePlayerId,
    targetPlayerId: packet.targetPlayerId,
    rows: Math.max(0, packet.rows || 0),
    holeColumn: clampHole(packet.holeColumn, rules.cols),
    createdAtTick: packet.createdAtTick || 0,
    delayLocks:
      typeof packet.delayLocks === "number"
        ? Math.max(0, packet.delayLocks)
        : rules.incomingDelayLocks
  };
}

function clampHole(holeColumn, cols = BATTLE_COLS) {
  if (typeof holeColumn !== "number" || Number.isNaN(holeColumn)) {
    return 0;
  }
  return Math.max(0, Math.min(cols - 1, Math.floor(holeColumn)));
}

function enqueueGarbage(queue, packet, rules = DEFAULT_BATTLE_RULES) {
  const normalized = normalizeGarbagePacket(packet, rules);
  if (normalized.rows <= 0) {
    return queue.slice();
  }
  return queue.concat(normalized);
}

function cancelIncomingGarbage(queue, attackRows) {
  let remainingAttack = Math.max(0, attackRows || 0);
  let canceledRows = 0;
  const incomingQueue = [];

  queue.forEach((packet) => {
    if (remainingAttack <= 0) {
      incomingQueue.push(packet);
      return;
    }

    const canceledFromPacket = Math.min(packet.rows, remainingAttack);
    remainingAttack -= canceledFromPacket;
    canceledRows += canceledFromPacket;

    if (packet.rows > canceledFromPacket) {
      incomingQueue.push({
        ...packet,
        rows: packet.rows - canceledFromPacket
      });
    }
  });

  return {
    incomingQueue,
    canceledRows,
    outgoingRows: remainingAttack
  };
}

function ageIncomingGarbageAfterLock(queue) {
  return queue.map((packet) => ({
    ...packet,
    delayLocks: Math.max(0, packet.delayLocks - 1)
  }));
}

function takeReadyGarbage(queue, maxRows = Infinity) {
  let rowsRemaining = maxRows;
  const readyPackets = [];
  const incomingQueue = [];

  queue.forEach((packet) => {
    if (packet.delayLocks > 0 || rowsRemaining <= 0) {
      incomingQueue.push(packet);
      return;
    }

    const rowsToTake = Math.min(packet.rows, rowsRemaining);
    readyPackets.push({
      ...packet,
      rows: rowsToTake
    });
    rowsRemaining -= rowsToTake;

    if (packet.rows > rowsToTake) {
      incomingQueue.push({
        ...packet,
        rows: packet.rows - rowsToTake
      });
    }
  });

  return {
    readyPackets,
    incomingQueue
  };
}

function createGarbageRow(cols, holeColumn, cell = BATTLE_GARBAGE_CELL) {
  return Array.from({ length: cols }, (_, x) => (x === holeColumn ? BATTLE_EMPTY : cell));
}

function applyGarbageRows(board, packets, rules = DEFAULT_BATTLE_RULES) {
  const packetList = Array.isArray(packets) ? packets : [packets];
  const nextBoard = cloneBoard(board);
  let rowsApplied = 0;
  let toppedOut = false;

  packetList.forEach((packet) => {
    const normalized = normalizeGarbagePacket(packet, rules);
    for (let row = 0; row < normalized.rows; row += 1) {
      const shiftedOut = nextBoard.shift() || [];
      if (shiftedOut.some(Boolean)) {
        toppedOut = true;
      }
      nextBoard.push(createGarbageRow(rules.cols, normalized.holeColumn, rules.garbageCell));
      rowsApplied += 1;
    }
  });

  return {
    board: nextBoard,
    rowsApplied,
    toppedOut
  };
}

function makeMulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function selectGarbageHole(options = {}) {
  const cols = options.cols || BATTLE_COLS;
  const rng = options.rng || Math.random;
  const previousHole = options.previousHole;
  let hole = Math.floor(rng() * cols);

  if (cols > 1 && hole === previousHole) {
    hole = (hole + 1 + Math.floor(rng() * (cols - 1))) % cols;
  }

  return hole;
}

function createGarbagePacket(options = {}, rules = DEFAULT_BATTLE_RULES) {
  return normalizeGarbagePacket(
    {
      id: options.id,
      sourcePlayerId: options.sourcePlayerId,
      targetPlayerId: options.targetPlayerId,
      rows: options.rows,
      holeColumn: options.holeColumn,
      createdAtTick: options.createdAtTick,
      delayLocks:
        typeof options.delayLocks === "number"
          ? options.delayLocks
          : rules.incomingDelayLocks
    },
    rules
  );
}

function resolveAttack(attackerState, defenderState, clearEvent, options = {}) {
  const rules = options.rules || DEFAULT_BATTLE_RULES;
  const attack = computeAttack(clearEvent, rules.attackTable);
  const cancelResult = cancelIncomingGarbage(
    attackerState.garbage.incomingQueue,
    attack.total
  );
  const attacker = clonePlayerState(attackerState);
  const defender = clonePlayerState(defenderState);

  attacker.garbage.incomingQueue = cancelResult.incomingQueue;
  attacker.stats.garbageCanceled += cancelResult.canceledRows;

  if (cancelResult.outgoingRows > 0) {
    const rng = options.rng || makeMulberry32((options.tick || 0) + attacker.seed);
    const holeColumn = selectGarbageHole({
      cols: rules.cols,
      previousHole: defender.garbage.lastHoleColumn,
      rng
    });
    const packet = createGarbagePacket(
      {
        id:
          options.packetId ||
          `g-${options.tick || 0}-${attacker.playerId}-${defender.playerId}`,
        sourcePlayerId: attacker.playerId,
        targetPlayerId: defender.playerId,
        rows: cancelResult.outgoingRows,
        holeColumn,
        createdAtTick: options.tick || 0
      },
      rules
    );

    defender.garbage.incomingQueue = enqueueGarbage(
      defender.garbage.incomingQueue,
      packet,
      rules
    );
    defender.garbage.lastHoleColumn = holeColumn;
    defender.stats.garbageReceived += packet.rows;
    attacker.stats.attackSent += packet.rows;
  }

  attacker.stats.linesCleared += attack.cleared;

  return {
    attacker,
    defender,
    attack,
    canceledRows: cancelResult.canceledRows,
    sentRows: cancelResult.outgoingRows
  };
}

function clonePlayerState(playerState) {
  return {
    ...playerState,
    board: cloneBoard(playerState.board),
    stats: { ...playerState.stats },
    garbage: {
      ...playerState.garbage,
      incomingQueue: playerState.garbage.incomingQueue.map((packet) => ({ ...packet }))
    },
    sync: { ...playerState.sync }
  };
}

function createInputMessage(options = {}) {
  return {
    type: BATTLE_MESSAGE_TYPES.INPUT,
    roomId: options.roomId,
    playerId: options.playerId,
    seq: options.seq || 0,
    localTick: options.localTick || 0,
    action: options.action,
    atClientMs: options.atClientMs || 0
  };
}

function createRoomSnapshot(roomState) {
  const players = {};

  Object.keys(roomState.players).forEach((playerId) => {
    const player = roomState.players[playerId];
    players[playerId] = {
      alive: player.alive,
      connected: player.connected,
      stats: { ...player.stats },
      garbageRowsQueued: player.garbage.incomingQueue.reduce(
        (total, packet) => total + packet.rows,
        0
      ),
      boardHash: player.boardHash
    };
  });

  return {
    type: BATTLE_MESSAGE_TYPES.SNAPSHOT,
    roomId: roomState.roomId,
    tick: roomState.tick,
    status: roomState.status,
    players
  };
}

const TETRIS_BATTLE = Object.freeze({
  BATTLE_RULESET_VERSION,
  BATTLE_ROOM_VERSION,
  BATTLE_STATUS,
  BATTLE_MESSAGE_TYPES,
  DEFAULT_ATTACK_TABLE,
  DEFAULT_BATTLE_RULES,
  createEmptyBoard,
  cloneBoard,
  createBattlePlayerState,
  createBattleRoomState,
  getOpponentId,
  computeAttack,
  enqueueGarbage,
  cancelIncomingGarbage,
  ageIncomingGarbageAfterLock,
  takeReadyGarbage,
  createGarbageRow,
  applyGarbageRows,
  makeMulberry32,
  selectGarbageHole,
  createGarbagePacket,
  resolveAttack,
  clonePlayerState,
  createInputMessage,
  createRoomSnapshot
});

if (typeof window !== "undefined") {
  window.TETRIS_BATTLE = TETRIS_BATTLE;
}

if (typeof module !== "undefined") {
  module.exports = TETRIS_BATTLE;
}

