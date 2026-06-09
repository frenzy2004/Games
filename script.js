"use strict";

const COLS = 10;
const ROWS = 20;
const CELL = 32;
const MINI = 28;
const EMPTY = null;

const COLORS = {
  I: ["#31c7d5", "#75edf5", "#117f8c"],
  J: ["#5078f2", "#8aa6ff", "#2440a8"],
  L: ["#f2994a", "#ffc173", "#a35416"],
  O: ["#f7d44a", "#ffea83", "#a98010"],
  S: ["#4ecb71", "#87ed9b", "#1d7d3b"],
  T: ["#a46cf5", "#c9a4ff", "#6337a8"],
  Z: ["#f05d5e", "#ff9290", "#a51f28"]
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  J: [
    [1, 0, 0],
    [1, 1, 1]
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1]
  ],
  O: [
    [1, 1],
    [1, 1]
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0]
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1]
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1]
  ]
};

const scoreEl = document.querySelector("#score");
const linesEl = document.querySelector("#lines");
const levelEl = document.querySelector("#level");
const statusEl = document.querySelector("#status");
const boardCanvas = document.querySelector("#board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.querySelector("#next");
const nextCtx = nextCanvas.getContext("2d");
const holdCanvas = document.querySelector("#hold");
const holdCtx = holdCanvas.getContext("2d");

let board = [];
let queue = [];
let current = null;
let holdType = null;
let holdLocked = false;
let score = 0;
let lines = 0;
let level = 1;
let playing = false;
let paused = false;
let gameOver = false;
let muted = false;
let dropCounter = 0;
let lastTime = 0;
let audioContext = null;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

function cloneMatrix(matrix) {
  return matrix.map((row) => row.slice());
}

function shuffle(values) {
  const result = values.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function fillQueue() {
  while (queue.length < 7) {
    queue.push(...shuffle(Object.keys(SHAPES)));
  }
}

function nextType() {
  fillQueue();
  return queue.shift();
}

function makePiece(type) {
  const matrix = cloneMatrix(SHAPES[type]);
  return {
    type,
    matrix,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: -1
  };
}

function resetGame(options = {}) {
  board = createBoard();
  queue = [];
  current = makePiece(nextType());
  holdType = null;
  holdLocked = false;
  score = 0;
  lines = 0;
  level = 1;
  playing = true;
  paused = false;
  gameOver = false;
  dropCounter = 0;
  lastTime = 0;
  setStatus("Playing");
  updateHud();
  draw();
  if (options.focus !== false) {
    focusBoard();
  }
}

function startGame() {
  unlockAudio();
  if (!playing || gameOver) {
    resetGame();
    return;
  }
  paused = false;
  setStatus("Playing");
  focusBoard();
  draw();
}

function focusBoard() {
  boardCanvas.focus({ preventScroll: true });
}

function setStatus(text) {
  statusEl.textContent = text;
}

function updateHud() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines.toLocaleString();
  levelEl.textContent = level.toLocaleString();
  document.querySelector("#pause").textContent = paused ? "Resume" : "Pause";
  document.querySelector("#sound").textContent = muted ? "Muted" : "Sound";
  document.querySelector("#sound").setAttribute("aria-pressed", String(!muted));
}

function dropInterval() {
  return Math.max(90, 840 - (level - 1) * 64);
}

function forEachCell(matrix, callback) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        callback(x, y);
      }
    });
  });
}

function isValid(matrix, pieceX, pieceY) {
  let valid = true;
  forEachCell(matrix, (x, y) => {
    const boardX = pieceX + x;
    const boardY = pieceY + y;
    if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
      valid = false;
      return;
    }
    if (boardY >= 0 && board[boardY][boardX]) {
      valid = false;
    }
  });
  return valid;
}

function rotateMatrix(matrix, direction) {
  const height = matrix.length;
  const width = matrix[0].length;
  const rotated = Array.from({ length: width }, () => Array(height).fill(0));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (direction > 0) {
        rotated[x][height - 1 - y] = matrix[y][x];
      } else {
        rotated[width - 1 - x][y] = matrix[y][x];
      }
    }
  }

  return rotated;
}

function rotationKicks(type) {
  if (type === "I") {
    return [
      [0, 0],
      [-2, 0],
      [2, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-2, -1],
      [2, -1]
    ];
  }

  return [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [-1, -1],
    [1, -1],
    [0, 1]
  ];
}

function rotateCurrent(direction) {
  if (!canAct() || current.type === "O") {
    return;
  }

  const rotated = rotateMatrix(current.matrix, direction);
  const kicks = rotationKicks(current.type);
  for (const [dx, dy] of kicks) {
    if (isValid(rotated, current.x + dx, current.y + dy)) {
      current.matrix = rotated;
      current.x += dx;
      current.y += dy;
      playTone(390, 0.035);
      draw();
      return;
    }
  }
}

function moveCurrent(dx) {
  if (!canAct()) {
    return;
  }

  if (isValid(current.matrix, current.x + dx, current.y)) {
    current.x += dx;
    playTone(260, 0.025);
    draw();
  }
}

function softDrop(manual = true) {
  if (!canAct()) {
    return;
  }

  if (isValid(current.matrix, current.x, current.y + 1)) {
    current.y += 1;
    if (manual) {
      score += 1;
      updateHud();
    }
  } else {
    lockCurrent();
  }

  draw();
}

function hardDrop() {
  if (!canAct()) {
    return;
  }

  let distance = 0;
  while (isValid(current.matrix, current.x, current.y + 1)) {
    current.y += 1;
    distance += 1;
  }
  score += distance * 2;
  playTone(150, 0.07);
  lockCurrent();
  draw();
}

function holdCurrent() {
  if (!canAct() || holdLocked) {
    return;
  }

  const outgoingType = current.type;
  if (holdType) {
    current = makePiece(holdType);
  } else {
    current = makePiece(nextType());
  }
  holdType = outgoingType;
  holdLocked = true;
  playTone(520, 0.05);
  if (!isValid(current.matrix, current.x, current.y)) {
    endGame();
  }
  draw();
}

function lockCurrent() {
  let toppedOut = false;

  forEachCell(current.matrix, (x, y) => {
    const boardX = current.x + x;
    const boardY = current.y + y;
    if (boardY < 0) {
      toppedOut = true;
    } else {
      board[boardY][boardX] = current.type;
    }
  });

  if (toppedOut) {
    endGame();
    return;
  }

  const cleared = clearLines();
  if (cleared > 0) {
    const table = [0, 100, 300, 500, 800];
    score += table[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    playTone(cleared === 4 ? 760 : 610, cleared === 4 ? 0.13 : 0.08);
  } else {
    playTone(210, 0.035);
  }

  current = makePiece(nextType());
  holdLocked = false;
  if (!isValid(current.matrix, current.x, current.y)) {
    endGame();
  }

  updateHud();
}

function clearLines() {
  let cleared = 0;

  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(EMPTY));
      cleared += 1;
      y += 1;
    }
  }

  return cleared;
}

function endGame() {
  playing = false;
  paused = false;
  gameOver = true;
  setStatus("Game over");
  playTone(95, 0.18);
  updateHud();
}

function canAct() {
  return playing && !paused && !gameOver && current;
}

function togglePause() {
  if (!playing || gameOver) {
    return;
  }
  paused = !paused;
  setStatus(paused ? "Paused" : "Playing");
  focusBoard();
  updateHud();
  draw();
}

function toggleSound() {
  muted = !muted;
  updateHud();
}

function unlockAudio() {
  if (!audioContext) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) {
      audioContext = new AudioCtor();
    }
  }
  if (audioContext && audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playTone(frequency, duration) {
  if (muted || !audioContext) {
    return;
  }

  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "square";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function resizeCanvas(canvas, ctx, width, height) {
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  canvas.style.aspectRatio = `${width} / ${height}`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function prepareCanvases() {
  resizeCanvas(boardCanvas, boardCtx, COLS * CELL, ROWS * CELL);
  resizeCanvas(nextCanvas, nextCtx, MINI * 5, MINI * 5);
  resizeCanvas(holdCanvas, holdCtx, MINI * 5, MINI * 5);
}

function draw() {
  drawBoard();
  drawPreview(nextCtx, queue[0]);
  drawPreview(holdCtx, holdType);
}

function drawBoard() {
  boardCtx.clearRect(0, 0, COLS * CELL, ROWS * CELL);
  boardCtx.fillStyle = "#12151a";
  boardCtx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
  drawGrid();

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const type = board[y][x];
      if (type) {
        drawCell(boardCtx, x * CELL, y * CELL, CELL, type, 1);
      }
    }
  }

  if (current) {
    drawGhost();
    drawPiece(boardCtx, current.matrix, current.x, current.y, CELL, current.type, 1);
  }

  if (paused || gameOver || !playing) {
    drawOverlay(gameOver ? "Game over" : paused ? "Paused" : "Ready");
  }
}

function drawGrid() {
  boardCtx.strokeStyle = "rgba(255, 255, 255, 0.055)";
  boardCtx.lineWidth = 1;
  for (let x = 1; x < COLS; x += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(x * CELL + 0.5, 0);
    boardCtx.lineTo(x * CELL + 0.5, ROWS * CELL);
    boardCtx.stroke();
  }
  for (let y = 1; y < ROWS; y += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(0, y * CELL + 0.5);
    boardCtx.lineTo(COLS * CELL, y * CELL + 0.5);
    boardCtx.stroke();
  }
}

function drawGhost() {
  let ghostY = current.y;
  while (isValid(current.matrix, current.x, ghostY + 1)) {
    ghostY += 1;
  }
  drawPiece(boardCtx, current.matrix, current.x, ghostY, CELL, current.type, 0.24);
}

function drawPiece(ctx, matrix, pieceX, pieceY, size, type, alpha) {
  forEachCell(matrix, (x, y) => {
    const drawY = pieceY + y;
    if (drawY >= 0) {
      drawCell(ctx, (pieceX + x) * size, drawY * size, size, type, alpha);
    }
  });
}

function drawCell(ctx, x, y, size, type, alpha) {
  const [base, shine, shadow] = COLORS[type];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = base;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  ctx.fillStyle = shine;
  ctx.fillRect(x + 3, y + 3, size - 6, Math.max(3, size * 0.18));
  ctx.fillStyle = shadow;
  ctx.fillRect(x + 3, y + size - Math.max(5, size * 0.2), size - 6, Math.max(3, size * 0.16));
  ctx.strokeStyle = "rgba(0, 0, 0, 0.42)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
  ctx.restore();
}

function drawPreview(ctx, type) {
  const size = MINI * 5;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#20242a";
  ctx.fillRect(0, 0, size, size);

  if (!type) {
    return;
  }

  const matrix = SHAPES[type];
  const width = matrix[0].length * MINI;
  const height = matrix.length * MINI;
  const offsetX = (size - width) / 2;
  const offsetY = (size - height) / 2;

  forEachCell(matrix, (x, y) => {
    drawCell(ctx, offsetX + x * MINI, offsetY + y * MINI, MINI, type, 1);
  });
}

function drawOverlay(text) {
  boardCtx.save();
  boardCtx.fillStyle = "rgba(9, 10, 13, 0.72)";
  boardCtx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
  boardCtx.fillStyle = "#f4f0e8";
  boardCtx.font = "800 32px Inter, system-ui, sans-serif";
  boardCtx.textAlign = "center";
  boardCtx.textBaseline = "middle";
  boardCtx.fillText(text, (COLS * CELL) / 2, (ROWS * CELL) / 2);
  boardCtx.restore();
}

function update(time = 0) {
  if (playing && !paused && !gameOver) {
    const delta = time - lastTime;
    lastTime = time;
    dropCounter += delta;

    if (dropCounter > dropInterval()) {
      softDrop(false);
      dropCounter = 0;
    }
  } else {
    lastTime = time;
  }

  window.requestAnimationFrame(update);
}

function handleKeydown(event) {
  if (event.repeat && event.code !== "ArrowDown") {
    return;
  }

  const keys = new Set([
    "ArrowLeft",
    "ArrowRight",
    "ArrowDown",
    "ArrowUp",
    "Space",
    "KeyC",
    "KeyP",
    "Enter"
  ]);

  if (keys.has(event.code)) {
    event.preventDefault();
    unlockAudio();
  }

  switch (event.code) {
    case "ArrowLeft":
      moveCurrent(-1);
      break;
    case "ArrowRight":
      moveCurrent(1);
      break;
    case "ArrowDown":
      softDrop(true);
      dropCounter = 0;
      break;
    case "ArrowUp":
      rotateCurrent(1);
      break;
    case "Space":
      hardDrop();
      dropCounter = 0;
      break;
    case "KeyC":
      holdCurrent();
      break;
    case "KeyP":
      togglePause();
      break;
    case "Enter":
      startGame();
      break;
    default:
      break;
  }
}

function bindControls() {
  document.querySelector("#start").addEventListener("click", startGame);
  document.querySelector("#pause").addEventListener("click", togglePause);
  document.querySelector("#restart").addEventListener("click", resetGame);
  document.querySelector("#sound").addEventListener("click", toggleSound);
  document.addEventListener("keydown", handleKeydown);

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      unlockAudio();
      focusBoard();
      const action = button.dataset.action;
      if (action === "left") moveCurrent(-1);
      if (action === "right") moveCurrent(1);
      if (action === "rotate") rotateCurrent(1);
      if (action === "down") softDrop(true);
      if (action === "drop") hardDrop();
      if (action === "hold") holdCurrent();
    });
  });
}

prepareCanvases();
bindControls();
resetGame({ focus: false });
paused = false;
playing = false;
setStatus("Ready");
updateHud();
draw();
window.requestAnimationFrame(update);
