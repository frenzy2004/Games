"use strict";

(() => {
  const COLS = 10;
  const ROWS = 20;
  const PIECES = ["I", "J", "L", "O", "S", "T", "Z"];
  const STORAGE_KEY = "tetris.puzzle.editor.levels.v1";
  const SHARE_HASH_KEY = "challenge";

  const els = {
    form: document.querySelector("#editorForm"),
    boardGrid: document.querySelector("#boardGrid"),
    boardMetrics: document.querySelector("#boardMetrics"),
    validationBadge: document.querySelector("#validationBadge"),
    validationList: document.querySelector("#validationList"),
    definitionJson: document.querySelector("#definitionJson"),
    shareUrl: document.querySelector("#shareUrl"),
    challengeId: document.querySelector("#challengeId"),
    challengeTitle: document.querySelector("#challengeTitle"),
    challengeAuthor: document.querySelector("#challengeAuthor"),
    difficulty: document.querySelector("#difficulty"),
    holdAllowed: document.querySelector("#holdAllowed"),
    initialHold: document.querySelector("#initialHold"),
    pieceLimit: document.querySelector("#pieceLimit"),
    moveLimit: document.querySelector("#moveLimit"),
    gravityMs: document.querySelector("#gravityMs"),
    timeLimitSec: document.querySelector("#timeLimitSec"),
    queueList: document.querySelector("#queueList"),
    savedLevels: document.querySelector("#savedLevels"),
    goalClearAll: document.querySelector("#goalClearAll"),
    goalLines: document.querySelector("#goalLines"),
    goalLinesCount: document.querySelector("#goalLinesCount"),
    goalBlocks: document.querySelector("#goalBlocks"),
    goalBlocksCount: document.querySelector("#goalBlocksCount"),
    goalPieces: document.querySelector("#goalPieces"),
    goalPiecesCount: document.querySelector("#goalPiecesCount"),
    goalNoHoles: document.querySelector("#goalNoHoles")
  };

  let paintPiece = "I";
  let isPainting = false;
  let state = createSampleChallenge();

  function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function createSampleBoard() {
    const board = createBoard();
    const rows = [
      [null, null, null, null, null, null, null, null, null, null],
      ["L", "J", "J", "S", "T", "O", "O", "Z", "S", null],
      ["L", "L", "J", "S", "S", "T", "O", "Z", "Z", null],
      ["I", "I", "I", "L", "T", "T", "J", "J", "Z", null]
    ];

    rows.forEach((row, index) => {
      board[ROWS - rows.length + index] = row.slice();
    });

    return board;
  }

  function createSampleChallenge() {
    return {
      id: "clear-the-well-001",
      title: "Clear the Well",
      author: "",
      difficulty: "intro",
      board: createSampleBoard(),
      queue: ["I", "T", "L", "J"],
      holdAllowed: false,
      initialHold: null,
      gravityMs: null,
      timeLimitMs: null,
      pieceLimit: 4,
      moveLimit: null,
      objectives: [
        { type: "clearAllBlocks" },
        { type: "clearLinesAtLeast", count: 4 },
        { type: "usePiecesAtMost", count: 4 }
      ]
    };
  }

  function normalizeChallenge(raw) {
    const fallback = createSampleChallenge();
    const board = normalizeBoard(raw && raw.board);
    const queue = Array.isArray(raw && raw.queue)
      ? raw.queue.filter(isPiece)
      : fallback.queue.slice();
    const objectives = Array.isArray(raw && raw.objectives)
      ? raw.objectives.map(normalizeObjective).filter(Boolean)
      : fallback.objectives.slice();

    return {
      id: stringOr(raw && raw.id, fallback.id),
      title: stringOr(raw && raw.title, fallback.title),
      author: stringOr(raw && raw.author, ""),
      difficulty: ["intro", "easy", "medium", "hard", "expert"].includes(raw && raw.difficulty)
        ? raw.difficulty
        : fallback.difficulty,
      board,
      queue,
      holdAllowed: Boolean(raw && raw.holdAllowed),
      initialHold: isPiece(raw && raw.initialHold) ? raw.initialHold : null,
      gravityMs: optionalNumber(raw && raw.gravityMs, 0),
      timeLimitMs: optionalNumber(raw && raw.timeLimitMs, 1),
      pieceLimit: optionalInteger(raw && raw.pieceLimit, 1),
      moveLimit: optionalInteger(raw && raw.moveLimit, 1),
      objectives
    };
  }

  function normalizeBoard(rawBoard) {
    const board = createBoard();

    if (!Array.isArray(rawBoard)) {
      return board;
    }

    for (let y = 0; y < ROWS; y += 1) {
      const row = Array.isArray(rawBoard[y]) ? rawBoard[y] : [];
      for (let x = 0; x < COLS; x += 1) {
        board[y][x] = isPiece(row[x]) ? row[x] : null;
      }
    }

    return board;
  }

  function normalizeObjective(objective) {
    if (!objective || typeof objective !== "object") {
      return null;
    }

    if (objective.type === "clearAllBlocks" || objective.type === "endWithNoHoles") {
      return { type: objective.type };
    }

    if (objective.type === "clearLinesAtLeast") {
      return { type: objective.type, count: Math.max(1, Math.floor(Number(objective.count) || 1)) };
    }

    if (objective.type === "leaveBlocksAtMost") {
      return { type: objective.type, count: Math.max(0, Math.floor(Number(objective.count) || 0)) };
    }

    if (objective.type === "usePiecesAtMost") {
      return { type: objective.type, count: Math.max(1, Math.floor(Number(objective.count) || 1)) };
    }

    return null;
  }

  function stringOr(value, fallback) {
    return typeof value === "string" ? value : fallback;
  }

  function optionalNumber(value, min) {
    if (value === null || value === "" || typeof value === "undefined") {
      return null;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= min ? parsed : null;
  }

  function optionalInteger(value, min) {
    const parsed = optionalNumber(value, min);
    return parsed === null ? null : Math.floor(parsed);
  }

  function isPiece(value) {
    return PIECES.includes(value);
  }

  function renderAll(options = {}) {
    if (options.writeFields) {
      writeStateToFields();
    }

    renderBoard();
    renderQueue();
    renderSavedLevels();
    refreshDefinition();
  }

  function writeStateToFields() {
    els.challengeId.value = state.id;
    els.challengeTitle.value = state.title;
    els.challengeAuthor.value = state.author;
    els.difficulty.value = state.difficulty;
    els.holdAllowed.checked = state.holdAllowed;
    els.initialHold.value = state.initialHold || "";
    els.initialHold.disabled = !state.holdAllowed;
    els.pieceLimit.value = state.pieceLimit === null ? "" : String(state.pieceLimit);
    els.moveLimit.value = state.moveLimit === null ? "" : String(state.moveLimit);
    els.gravityMs.value = state.gravityMs === null ? "" : String(state.gravityMs);
    els.timeLimitSec.value = state.timeLimitMs === null ? "" : String(Math.floor(state.timeLimitMs / 1000));

    const objectives = state.objectives;
    els.goalClearAll.checked = objectives.some((goal) => goal.type === "clearAllBlocks");
    writeNumberGoal("clearLinesAtLeast", els.goalLines, els.goalLinesCount, 4);
    writeNumberGoal("leaveBlocksAtMost", els.goalBlocks, els.goalBlocksCount, 0);
    writeNumberGoal("usePiecesAtMost", els.goalPieces, els.goalPiecesCount, state.pieceLimit || state.queue.length || 1);
    els.goalNoHoles.checked = objectives.some((goal) => goal.type === "endWithNoHoles");
  }

  function writeNumberGoal(type, checkbox, input, fallback) {
    const objective = state.objectives.find((goal) => goal.type === type);
    checkbox.checked = Boolean(objective);
    input.value = objective ? String(objective.count) : String(fallback);
  }

  function syncStateFromFields() {
    state.id = els.challengeId.value.trim();
    state.title = els.challengeTitle.value.trim();
    state.author = els.challengeAuthor.value.trim();
    state.difficulty = els.difficulty.value;
    state.holdAllowed = els.holdAllowed.checked;
    state.initialHold = state.holdAllowed && isPiece(els.initialHold.value) ? els.initialHold.value : null;
    state.pieceLimit = optionalInteger(els.pieceLimit.value, 1);
    state.moveLimit = optionalInteger(els.moveLimit.value, 1);
    state.gravityMs = optionalNumber(els.gravityMs.value, 0);
    state.timeLimitMs = optionalInteger(els.timeLimitSec.value, 1);
    state.timeLimitMs = state.timeLimitMs === null ? null : state.timeLimitMs * 1000;
    state.objectives = readObjectives();
    els.initialHold.disabled = !state.holdAllowed;
  }

  function readObjectives() {
    const objectives = [];

    if (els.goalClearAll.checked) {
      objectives.push({ type: "clearAllBlocks" });
    }

    if (els.goalLines.checked) {
      objectives.push({
        type: "clearLinesAtLeast",
        count: Math.max(1, Math.floor(Number(els.goalLinesCount.value) || 1))
      });
    }

    if (els.goalBlocks.checked) {
      objectives.push({
        type: "leaveBlocksAtMost",
        count: Math.max(0, Math.floor(Number(els.goalBlocksCount.value) || 0))
      });
    }

    if (els.goalPieces.checked) {
      objectives.push({
        type: "usePiecesAtMost",
        count: Math.max(1, Math.floor(Number(els.goalPiecesCount.value) || 1))
      });
    }

    if (els.goalNoHoles.checked) {
      objectives.push({ type: "endWithNoHoles" });
    }

    return objectives;
  }

  function renderBoard() {
    const fragment = document.createDocumentFragment();

    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const piece = state.board[y][x];
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cell";
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-label", `Row ${y + 1}, column ${x + 1}, ${piece || "empty"}`);
        if (piece) {
          cell.dataset.piece = piece;
        }
        fragment.append(cell);
      }
    }

    els.boardGrid.replaceChildren(fragment);
    const blocks = countBlocks(state.board);
    const holes = countHoles(state.board);
    const fullRows = countFullRows(state.board);
    els.boardMetrics.textContent = `${blocks} blocks, ${holes} holes, ${fullRows} full rows`;
  }

  function renderQueue() {
    const fragment = document.createDocumentFragment();

    state.queue.forEach((piece, index) => {
      const item = document.createElement("li");
      item.dataset.queueIndex = String(index);
      item.innerHTML = `
        <span class="queue-piece ${piece}">${piece}</span>
        <span class="queue-index">#${index + 1}</span>
        <button type="button" data-queue-action="up" aria-label="Move ${piece} up">^</button>
        <button type="button" data-queue-action="down" aria-label="Move ${piece} down">v</button>
        <button type="button" data-queue-action="remove" aria-label="Remove ${piece}">x</button>
      `;
      fragment.append(item);
    });

    els.queueList.replaceChildren(fragment);
  }

  function refreshDefinition() {
    syncStateFromFields();
    const challenge = buildChallenge();
    const report = validateChallenge(challenge);
    els.definitionJson.value = JSON.stringify(challenge, null, 2);
    renderValidation(report);
  }

  function buildChallenge() {
    return {
      kind: "tetris.puzzle.challenge",
      schemaVersion: 1,
      id: state.id,
      title: state.title,
      author: state.author || null,
      difficulty: state.difficulty,
      cols: COLS,
      rows: ROWS,
      board: state.board.map((row) => row.slice()),
      queue: state.queue.slice(),
      holdAllowed: state.holdAllowed,
      initialHold: state.holdAllowed ? state.initialHold : null,
      gravityMs: state.gravityMs,
      timeLimitMs: state.timeLimitMs,
      pieceLimit: state.pieceLimit,
      moveLimit: state.moveLimit,
      objectives: state.objectives.map((objective) => ({ ...objective }))
    };
  }

  function validateChallenge(challenge) {
    const errors = [];
    const warnings = [];
    const info = [];
    const board = Array.isArray(challenge && challenge.board) ? challenge.board : [];

    if (!challenge || typeof challenge !== "object") {
      errors.push("challenge must be an object.");
      return { errors, warnings, info };
    }

    if (challenge.kind !== "tetris.puzzle.challenge") {
      errors.push("kind must be tetris.puzzle.challenge.");
    }

    if (challenge.schemaVersion !== 1) {
      errors.push("schemaVersion must be 1.");
    }

    if (challenge.cols !== COLS || challenge.rows !== ROWS) {
      errors.push(`cols and rows must be ${COLS} x ${ROWS}.`);
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(challenge.id)) {
      errors.push("id must be a lowercase slug.");
    }

    if (!challenge.title) {
      errors.push("title is required.");
    }

    validateBoardShape(board, errors);
    const invalidCells = collectInvalidCells(board);
    if (invalidCells.length > 0) {
      errors.push(`board contains invalid cells at ${invalidCells.slice(0, 4).join(", ")}.`);
    }

    if (!Array.isArray(challenge.queue) || challenge.queue.length === 0) {
      errors.push("queue must include at least one piece.");
    } else if (!challenge.queue.every(isPiece)) {
      errors.push("queue contains an unknown piece.");
    }

    if (!challenge.holdAllowed && challenge.initialHold !== null) {
      errors.push("initialHold requires holdAllowed.");
    }

    if (challenge.initialHold !== null && !isPiece(challenge.initialHold)) {
      errors.push("initialHold must be null or a piece type.");
    }

    validateOptionalNumber("gravityMs", challenge.gravityMs, 0, errors);
    validateOptionalNumber("timeLimitMs", challenge.timeLimitMs, 1, errors);
    validateOptionalInteger("pieceLimit", challenge.pieceLimit, 1, errors);
    validateOptionalInteger("moveLimit", challenge.moveLimit, 1, errors);
    validateObjectives(challenge.objectives, errors);

    const blocks = countBlocks(board);
    const fullRows = countFullRows(board);
    const topBlocks = countTopRowsBlocks(board, 2);

    if (fullRows > 0) {
      warnings.push(`${fullRows} initial row${fullRows === 1 ? "" : "s"} are already full.`);
    }

    if (topBlocks > 0) {
      warnings.push("Blocks in the top two rows can block opening spawns.");
    }

    if (challenge.pieceLimit !== null && challenge.queue.length > 0 && challenge.pieceLimit > challenge.queue.length) {
      warnings.push("pieceLimit exceeds the finite queue length.");
    }

    if (challenge.moveLimit !== null && challenge.pieceLimit !== null && challenge.moveLimit < challenge.pieceLimit) {
      warnings.push("moveLimit is lower than pieceLimit.");
    }

    if (blocks === 0 && hasObjective(challenge, "clearAllBlocks")) {
      warnings.push("clearAllBlocks starts complete on an empty board.");
    }

    if (blocks > 0 && challenge.queue.length === 0) {
      errors.push("non-empty boards need a finite piece queue.");
    }

    info.push(`${blocks} starting blocks.`);
    info.push(`${challenge.queue.length} queued pieces.`);
    info.push(`${challenge.objectives.length} puzzle goals.`);

    if (errors.length === 0 && warnings.length === 0) {
      info.unshift("Challenge definition is valid.");
    }

    return { errors, warnings, info };
  }

  function validateBoardShape(board, errors) {
    if (!Array.isArray(board) || board.length !== ROWS) {
      errors.push(`board must have ${ROWS} rows.`);
      return;
    }

    board.forEach((row, y) => {
      if (!Array.isArray(row) || row.length !== COLS) {
        errors.push(`board row ${y + 1} must have ${COLS} cells.`);
      }
    });
  }

  function collectInvalidCells(board) {
    if (!Array.isArray(board)) {
      return [];
    }

    const invalid = [];
    board.forEach((row, y) => {
      if (!Array.isArray(row)) {
        return;
      }

      row.forEach((cell, x) => {
        if (cell !== null && !isPiece(cell)) {
          invalid.push(`${x},${y}`);
        }
      });
    });

    return invalid;
  }

  function validateOptionalNumber(name, value, min, errors) {
    if (value === null) {
      return;
    }

    if (!Number.isFinite(value) || value < min) {
      errors.push(`${name} must be null or at least ${min}.`);
    }
  }

  function validateOptionalInteger(name, value, min, errors) {
    validateOptionalNumber(name, value, min, errors);

    if (value !== null && !Number.isInteger(value)) {
      errors.push(`${name} must be an integer.`);
    }
  }

  function validateObjectives(objectives, errors) {
    if (!Array.isArray(objectives) || objectives.length === 0) {
      errors.push("objectives must include at least one puzzle goal.");
      return;
    }

    objectives.forEach((objective, index) => {
      if (!objective || typeof objective !== "object") {
        errors.push(`objective ${index + 1} must be an object.`);
        return;
      }

      if (!["clearAllBlocks", "clearLinesAtLeast", "leaveBlocksAtMost", "usePiecesAtMost", "endWithNoHoles"].includes(objective.type)) {
        errors.push(`objective ${index + 1} has an unknown type.`);
        return;
      }

      if (["clearLinesAtLeast", "usePiecesAtMost"].includes(objective.type)) {
        validateRequiredInteger(`objective ${index + 1} count`, objective.count, 1, errors);
      }

      if (objective.type === "leaveBlocksAtMost") {
        validateRequiredInteger(`objective ${index + 1} count`, objective.count, 0, errors);
      }
    });
  }

  function validateRequiredInteger(name, value, min, errors) {
    if (!Number.isInteger(value) || value < min) {
      errors.push(`${name} must be at least ${min}.`);
    }
  }

  function renderValidation(report) {
    const fragment = document.createDocumentFragment();
    const messages = [
      ...report.errors.map((text) => ({ text, type: "error" })),
      ...report.warnings.map((text) => ({ text, type: "warning" })),
      ...report.info.map((text) => ({ text, type: "ok" }))
    ];

    messages.forEach((message) => {
      const item = document.createElement("li");
      item.className = message.type;
      item.textContent = message.text;
      fragment.append(item);
    });

    els.validationList.replaceChildren(fragment);
    els.validationBadge.classList.toggle("has-errors", report.errors.length > 0);
    els.validationBadge.classList.toggle("has-warnings", report.errors.length === 0 && report.warnings.length > 0);
    els.validationBadge.textContent = report.errors.length > 0
      ? `${report.errors.length} errors`
      : report.warnings.length > 0
        ? `${report.warnings.length} warnings`
        : "Valid";
  }

  function countBlocks(board) {
    if (!Array.isArray(board)) {
      return 0;
    }

    return board.reduce((total, row) => {
      return total + (Array.isArray(row) ? row.filter(Boolean).length : 0);
    }, 0);
  }

  function countFullRows(board) {
    if (!Array.isArray(board)) {
      return 0;
    }

    return board.filter((row) => Array.isArray(row) && row.length === COLS && row.every(Boolean)).length;
  }

  function countTopRowsBlocks(board, rowCount) {
    if (!Array.isArray(board)) {
      return 0;
    }

    return board.slice(0, rowCount).reduce((total, row) => {
      return total + (Array.isArray(row) ? row.filter(Boolean).length : 0);
    }, 0);
  }

  function countHoles(board) {
    if (!Array.isArray(board)) {
      return 0;
    }

    let holes = 0;

    for (let x = 0; x < COLS; x += 1) {
      let seenBlock = false;
      for (let y = 0; y < ROWS; y += 1) {
        const row = Array.isArray(board[y]) ? board[y] : [];
        if (row[x]) {
          seenBlock = true;
        } else if (seenBlock) {
          holes += 1;
        }
      }
    }

    return holes;
  }

  function hasObjective(challenge, type) {
    return Array.isArray(challenge.objectives) && challenge.objectives.some((objective) => objective.type === type);
  }

  function paintCell(cell) {
    const x = Number(cell.dataset.x);
    const y = Number(cell.dataset.y);

    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      return;
    }

    state.board[y][x] = paintPiece || null;
    renderBoard();
    refreshDefinition();
  }

  function getCellFromEvent(event) {
    const target = event.target.closest(".cell");
    return target && els.boardGrid.contains(target) ? target : null;
  }

  function setPaintPiece(piece) {
    paintPiece = isPiece(piece) ? piece : "";
    document.querySelectorAll("[data-paint]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.paint === paintPiece);
    });
  }

  function addQueuePiece(piece) {
    if (!isPiece(piece)) {
      return;
    }

    state.queue.push(piece);
    if (state.pieceLimit === null) {
      state.pieceLimit = state.queue.length;
      els.pieceLimit.value = String(state.pieceLimit);
    }
    renderQueue();
    refreshDefinition();
  }

  function handleQueueAction(index, action) {
    if (action === "remove") {
      state.queue.splice(index, 1);
    }

    if (action === "up" && index > 0) {
      [state.queue[index - 1], state.queue[index]] = [state.queue[index], state.queue[index - 1]];
    }

    if (action === "down" && index < state.queue.length - 1) {
      [state.queue[index + 1], state.queue[index]] = [state.queue[index], state.queue[index + 1]];
    }

    renderQueue();
    refreshDefinition();
  }

  function clearBoard() {
    state.board = createBoard();
    renderBoard();
    refreshDefinition();
  }

  function fillBottom() {
    const pattern = ["J", "L", "S", "T", "O", "Z", "J", "L", "S", null];
    state.board[ROWS - 1] = pattern.slice();
    state.board[ROWS - 2] = pattern.slice().reverse();
    renderBoard();
    refreshDefinition();
  }

  function mirrorBoard() {
    state.board = state.board.map((row) => row.slice().reverse());
    renderBoard();
    refreshDefinition();
  }

  function trimFloating() {
    for (let y = ROWS - 2; y >= 0; y -= 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (state.board[y][x] && !state.board[y + 1][x]) {
          state.board[y][x] = null;
        }
      }
    }

    renderBoard();
    refreshDefinition();
  }

  function loadSavedRecords() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveSavedRecords(records) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }

  function renderSavedLevels() {
    const records = loadSavedRecords();
    const fragment = document.createDocumentFragment();

    records.forEach((record) => {
      const option = document.createElement("option");
      option.value = record.id;
      option.textContent = `${record.title || record.id} (${record.id})`;
      fragment.append(option);
    });

    els.savedLevels.replaceChildren(fragment);
  }

  function saveCurrentLevel() {
    refreshDefinition();
    const challenge = buildChallenge();
    const report = validateChallenge(challenge);

    if (report.errors.length > 0) {
      renderValidation(report);
      return;
    }

    const records = loadSavedRecords().filter((record) => record.id !== challenge.id);
    records.push({
      id: challenge.id,
      title: challenge.title,
      savedAt: new Date().toISOString(),
      challenge
    });
    records.sort((a, b) => a.title.localeCompare(b.title));
    saveSavedRecords(records);
    renderSavedLevels();
    els.savedLevels.value = challenge.id;
  }

  function loadSelectedLevel() {
    const id = els.savedLevels.value;
    const record = loadSavedRecords().find((item) => item.id === id);

    if (!record) {
      return;
    }

    state = normalizeChallenge(record.challenge);
    renderAll({ writeFields: true });
  }

  function deleteSelectedLevel() {
    const id = els.savedLevels.value;

    if (!id) {
      return;
    }

    const records = loadSavedRecords().filter((record) => record.id !== id);
    saveSavedRecords(records);
    renderSavedLevels();
  }

  function importFromTextarea() {
    try {
      const parsed = JSON.parse(els.definitionJson.value);
      const report = validateChallenge(parsed);

      if (report.errors.length > 0) {
        renderValidation(report);
        return;
      }

      state = normalizeChallenge(parsed);
      renderAll({ writeFields: true });
    } catch (error) {
      renderValidation({
        errors: [`JSON import failed: ${error.message}`],
        warnings: [],
        info: []
      });
    }
  }

  function copyJson() {
    copyText(els.definitionJson.value);
  }

  function createShareUrl() {
    refreshDefinition();
    const challenge = buildChallenge();
    const report = validateChallenge(challenge);

    if (report.errors.length > 0) {
      renderValidation(report);
      return;
    }

    const encoded = encodeShare(challenge);
    const base = window.location.href.replace(/#.*$/, "");
    const url = `${base}#${SHARE_HASH_KEY}=${encoded}`;
    els.shareUrl.value = url;
    copyText(url);
  }

  function loadFromHash() {
    const hash = window.location.hash.replace(/^#/, "");
    const params = new URLSearchParams(hash);
    const encoded = params.get(SHARE_HASH_KEY);

    if (!encoded) {
      return false;
    }

    try {
      state = normalizeChallenge(decodeShare(encoded));
      return true;
    } catch {
      return false;
    }
  }

  function encodeShare(challenge) {
    const json = JSON.stringify(challenge);
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function decodeShare(encoded) {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
      return;
    }

    fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }

  function downloadJson() {
    refreshDefinition();
    const challenge = buildChallenge();
    const fileName = `${challenge.id || "tetris-puzzle"}.json`;
    const blob = new Blob([JSON.stringify(challenge, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    document.querySelectorAll("[data-paint]").forEach((button) => {
      button.addEventListener("click", () => setPaintPiece(button.dataset.paint));
    });

    document.querySelectorAll("[data-add-piece]").forEach((button) => {
      button.addEventListener("click", () => addQueuePiece(button.dataset.addPiece));
    });

    els.boardGrid.addEventListener("pointerdown", (event) => {
      const cell = getCellFromEvent(event);

      if (!cell) {
        return;
      }

      event.preventDefault();
      isPainting = true;
      paintCell(cell);
    });

    els.boardGrid.addEventListener("pointerover", (event) => {
      if (!isPainting) {
        return;
      }

      const cell = getCellFromEvent(event);
      if (cell) {
        paintCell(cell);
      }
    });

    els.boardGrid.addEventListener("contextmenu", (event) => {
      const cell = getCellFromEvent(event);

      if (!cell) {
        return;
      }

      event.preventDefault();
      const previous = paintPiece;
      paintPiece = "";
      paintCell(cell);
      paintPiece = previous;
    });

    window.addEventListener("pointerup", () => {
      isPainting = false;
    });

    els.form.addEventListener("input", refreshDefinition);
    els.form.addEventListener("change", refreshDefinition);

    els.queueList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-queue-action]");
      const item = event.target.closest("[data-queue-index]");

      if (!button || !item) {
        return;
      }

      handleQueueAction(Number(item.dataset.queueIndex), button.dataset.queueAction);
    });

    document.querySelector("#clearBoard").addEventListener("click", clearBoard);
    document.querySelector("#fillBottom").addEventListener("click", fillBottom);
    document.querySelector("#mirrorBoard").addEventListener("click", mirrorBoard);
    document.querySelector("#trimFloating").addEventListener("click", trimFloating);
    document.querySelector("#clearQueue").addEventListener("click", () => {
      state.queue = [];
      renderQueue();
      refreshDefinition();
    });
    document.querySelector("#validateNow").addEventListener("click", refreshDefinition);
    document.querySelector("#saveLevel").addEventListener("click", saveCurrentLevel);
    document.querySelector("#loadSaved").addEventListener("click", loadSelectedLevel);
    document.querySelector("#deleteSaved").addEventListener("click", deleteSelectedLevel);
    document.querySelector("#importJson").addEventListener("click", importFromTextarea);
    document.querySelector("#loadSample").addEventListener("click", () => {
      state = createSampleChallenge();
      renderAll({ writeFields: true });
    });
    document.querySelector("#copyJson").addEventListener("click", copyJson);
    document.querySelector("#shareLevel").addEventListener("click", createShareUrl);
    document.querySelector("#downloadJson").addEventListener("click", downloadJson);
  }

  bindEvents();
  loadFromHash();
  renderAll({ writeFields: true });
})();
