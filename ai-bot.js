(function attachTetrisBot(root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TetrisBot = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function createTetrisBot() {
  "use strict";

  const DEFAULT_COLS = 10;
  const DEFAULT_ROWS = 20;
  const EMPTY = null;

  const ACTIONS = Object.freeze({
    LEFT: "left",
    RIGHT: "right",
    ROTATE: "rotate",
    COUNTER_ROTATE: "counterRotate",
    SOFT_DROP: "softDrop",
    HARD_DROP: "hardDrop",
    HOLD: "hold"
  });

  const SHAPES = Object.freeze({
    I: Object.freeze([[1, 1, 1, 1]]),
    J: Object.freeze([
      [1, 0, 0],
      [1, 1, 1]
    ]),
    L: Object.freeze([
      [0, 0, 1],
      [1, 1, 1]
    ]),
    O: Object.freeze([
      [1, 1],
      [1, 1]
    ]),
    S: Object.freeze([
      [0, 1, 1],
      [1, 1, 0]
    ]),
    T: Object.freeze([
      [0, 1, 0],
      [1, 1, 1]
    ]),
    Z: Object.freeze([
      [1, 1, 0],
      [0, 1, 1]
    ])
  });

  const DEFAULT_WEIGHTS = Object.freeze({
    aggregateHeight: -0.47,
    completedLines: 0.88,
    holes: -0.82,
    coveredHoles: -0.34,
    bumpiness: -0.24,
    wells: -0.16,
    maxHeight: -0.18,
    rowTransitions: -0.035,
    columnTransitions: -0.025,
    landingHeight: -0.07,
    topOut: -5000
  });

  const DIFFICULTY_PRESETS = Object.freeze({
    trainee: Object.freeze({
      depth: 1,
      searchBreadth: 10,
      mistakeRate: 0.2,
      maxMistakeRank: 5,
      reactionFrames: 18,
      actionsPerTick: 1,
      lookaheadDiscount: 0.42,
      useHold: false,
      weights: Object.freeze({
        holes: -0.55,
        completedLines: 0.7,
        bumpiness: -0.14
      })
    }),
    casual: Object.freeze({
      depth: 1,
      searchBreadth: 24,
      mistakeRate: 0.07,
      maxMistakeRank: 3,
      reactionFrames: 10,
      actionsPerTick: 1,
      lookaheadDiscount: 0.52,
      useHold: true,
      weights: Object.freeze({})
    }),
    standard: Object.freeze({
      depth: 2,
      searchBreadth: 32,
      mistakeRate: 0.02,
      maxMistakeRank: 2,
      reactionFrames: 6,
      actionsPerTick: 2,
      lookaheadDiscount: 0.58,
      useHold: true,
      weights: Object.freeze({})
    }),
    expert: Object.freeze({
      depth: 2,
      searchBreadth: 48,
      mistakeRate: 0,
      maxMistakeRank: 1,
      reactionFrames: 2,
      actionsPerTick: 3,
      lookaheadDiscount: 0.64,
      useHold: true,
      weights: Object.freeze({
        holes: -0.92,
        coveredHoles: -0.42,
        wells: -0.12
      })
    }),
    marathon: Object.freeze({
      depth: 3,
      searchBreadth: 56,
      mistakeRate: 0,
      maxMistakeRank: 1,
      reactionFrames: 0,
      actionsPerTick: 4,
      lookaheadDiscount: 0.68,
      useHold: true,
      weights: Object.freeze({
        aggregateHeight: -0.52,
        holes: -1.02,
        coveredHoles: -0.48,
        maxHeight: -0.22
      })
    })
  });

  function createBoard(rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
    return Array.from({ length: rows }, () => Array(cols).fill(EMPTY));
  }

  function cloneMatrix(matrix) {
    return matrix.map((row) => row.slice());
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function mergeWeights(base, override) {
    return Object.assign({}, base, override || {});
  }

  function resolveConfig(options) {
    const incoming = options || {};
    const presetName = incoming.difficulty || incoming.preset || "standard";
    const preset = DIFFICULTY_PRESETS[presetName] || DIFFICULTY_PRESETS.standard;
    const weights = mergeWeights(DEFAULT_WEIGHTS, preset.weights);

    return Object.assign({}, preset, incoming, {
      cols: incoming.cols || DEFAULT_COLS,
      rows: incoming.rows || DEFAULT_ROWS,
      seed: incoming.seed == null ? 1 : incoming.seed,
      weights: mergeWeights(weights, incoming.weights),
      allowCounterClockwise: Boolean(incoming.allowCounterClockwise),
      requireReachable: Boolean(incoming.requireReachable),
      spawnY: incoming.spawnY == null ? -1 : incoming.spawnY
    });
  }

  function hashSeed(seed) {
    const text = String(seed == null ? 1 : seed);
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0 || 1;
  }

  function makeRng(seed) {
    let state = hashSeed(seed);
    return {
      next() {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 4294967296;
      },
      int(max) {
        if (max <= 0) {
          return 0;
        }
        return Math.floor(this.next() * max);
      },
      snapshot() {
        return state >>> 0;
      }
    };
  }

  function normalizeBoard(board, options) {
    const config = resolveConfig(options);
    const source = board || createBoard(config.rows, config.cols);
    const rows = config.rows || source.length || DEFAULT_ROWS;
    const cols = config.cols || (source[0] && source[0].length) || DEFAULT_COLS;

    return Array.from({ length: rows }, (_, y) => {
      const row = source[y] || [];
      return Array.from({ length: cols }, (_, x) => row[x] || EMPTY);
    });
  }

  function spawnXForMatrix(matrix, cols) {
    return Math.floor((cols - matrix[0].length) / 2);
  }

  function makePiece(type, options) {
    const config = resolveConfig(options);
    const matrix = cloneMatrix(SHAPES[type]);
    return {
      type,
      matrix,
      x: spawnXForMatrix(matrix, config.cols),
      y: config.spawnY
    };
  }

  function normalizePiece(piece, options) {
    if (!piece) {
      return null;
    }

    const config = resolveConfig(options);
    const type = typeof piece === "string" ? piece : piece.type;
    if (!type || !SHAPES[type]) {
      return null;
    }

    const matrix = piece.matrix ? cloneMatrix(piece.matrix) : cloneMatrix(SHAPES[type]);
    return {
      type,
      matrix,
      x: Number.isFinite(piece.x) ? piece.x : spawnXForMatrix(matrix, config.cols),
      y: Number.isFinite(piece.y) ? piece.y : config.spawnY
    };
  }

  function normalizeState(state, options) {
    const config = resolveConfig(options);
    return {
      board: normalizeBoard(state && state.board, config),
      current: normalizePiece(state && state.current, config),
      queue: Array.isArray(state && state.queue) ? state.queue.slice() : [],
      holdType: state && state.holdType ? state.holdType : null,
      holdLocked: Boolean(state && state.holdLocked),
      playing: state ? state.playing !== false : true,
      paused: Boolean(state && state.paused),
      gameOver: Boolean(state && state.gameOver)
    };
  }

  function matrixKey(matrix) {
    return matrix.map((row) => row.join("")).join("/");
  }

  function forEachCell(matrix, callback) {
    for (let y = 0; y < matrix.length; y += 1) {
      for (let x = 0; x < matrix[y].length; x += 1) {
        if (matrix[y][x]) {
          callback(x, y);
        }
      }
    }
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

  function listRotations(type, baseMatrix) {
    const rotations = [];
    const seen = new Set();
    let matrix = cloneMatrix(baseMatrix || SHAPES[type]);

    for (let rotation = 0; rotation < 4; rotation += 1) {
      const key = matrixKey(matrix);
      if (!seen.has(key)) {
        seen.add(key);
        rotations.push({
          rotation,
          matrix: cloneMatrix(matrix),
          key
        });
      }
      matrix = rotateMatrix(matrix, 1);
    }

    return rotations;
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

  function isValid(board, matrix, pieceX, pieceY, options) {
    const config = resolveConfig(options);
    let valid = true;

    forEachCell(matrix, (x, y) => {
      if (!valid) {
        return;
      }

      const boardX = pieceX + x;
      const boardY = pieceY + y;

      if (boardX < 0 || boardX >= config.cols || boardY >= config.rows) {
        valid = false;
        return;
      }

      if (boardY >= 0 && board[boardY][boardX]) {
        valid = false;
      }
    });

    return valid;
  }

  function findLandingY(board, matrix, x, startY, options) {
    const config = resolveConfig(options);
    let y = startY == null ? config.spawnY : startY;

    if (!isValid(board, matrix, x, y, config)) {
      y = -matrix.length;
      if (!isValid(board, matrix, x, y, config)) {
        return null;
      }
    }

    while (isValid(board, matrix, x, y + 1, config)) {
      y += 1;
    }

    return y;
  }

  function cellsFor(matrix, pieceX, pieceY) {
    const cells = [];
    forEachCell(matrix, (x, y) => {
      cells.push({ x: pieceX + x, y: pieceY + y });
    });
    return cells;
  }

  function placePiece(board, piece, options) {
    const config = resolveConfig(options);
    const nextBoard = cloneBoard(board);
    let topOut = false;
    const cells = cellsFor(piece.matrix, piece.x, piece.y);

    for (const cell of cells) {
      if (cell.y < 0) {
        topOut = true;
      } else if (cell.y < config.rows && cell.x >= 0 && cell.x < config.cols) {
        nextBoard[cell.y][cell.x] = piece.type || 1;
      }
    }

    let linesCleared = 0;
    for (let y = config.rows - 1; y >= 0; y -= 1) {
      if (nextBoard[y].every(Boolean)) {
        nextBoard.splice(y, 1);
        nextBoard.unshift(Array(config.cols).fill(EMPTY));
        linesCleared += 1;
        y += 1;
      }
    }

    return {
      board: nextBoard,
      cells,
      linesCleared,
      topOut
    };
  }

  function columnHeights(board, options) {
    const config = resolveConfig(options);
    const heights = Array(config.cols).fill(0);

    for (let x = 0; x < config.cols; x += 1) {
      for (let y = 0; y < config.rows; y += 1) {
        if (board[y][x]) {
          heights[x] = config.rows - y;
          break;
        }
      }
    }

    return heights;
  }

  function countHoles(board, heights, options) {
    const config = resolveConfig(options);
    let holes = 0;
    let coveredHoles = 0;

    for (let x = 0; x < config.cols; x += 1) {
      let seenBlock = false;
      let coverCount = 0;
      for (let y = 0; y < config.rows; y += 1) {
        if (board[y][x]) {
          seenBlock = true;
          coverCount += 1;
        } else if (seenBlock) {
          holes += 1;
          coveredHoles += coverCount;
        }
      }
    }

    return { holes, coveredHoles };
  }

  function countBumpiness(heights) {
    let bumpiness = 0;
    for (let x = 0; x < heights.length - 1; x += 1) {
      bumpiness += Math.abs(heights[x] - heights[x + 1]);
    }
    return bumpiness;
  }

  function countWells(board, heights, options) {
    const config = resolveConfig(options);
    let wells = 0;

    for (let x = 0; x < config.cols; x += 1) {
      const left = x === 0 ? config.rows : heights[x - 1];
      const right = x === config.cols - 1 ? config.rows : heights[x + 1];
      const minWall = Math.min(left, right);
      if (minWall > heights[x]) {
        wells += minWall - heights[x];
      }
    }

    return wells;
  }

  function countRowTransitions(board, options) {
    const config = resolveConfig(options);
    let transitions = 0;

    for (let y = 0; y < config.rows; y += 1) {
      let previousFilled = true;
      for (let x = 0; x < config.cols; x += 1) {
        const filled = Boolean(board[y][x]);
        if (filled !== previousFilled) {
          transitions += 1;
        }
        previousFilled = filled;
      }
      if (!previousFilled) {
        transitions += 1;
      }
    }

    return transitions;
  }

  function countColumnTransitions(board, options) {
    const config = resolveConfig(options);
    let transitions = 0;

    for (let x = 0; x < config.cols; x += 1) {
      let previousFilled = true;
      for (let y = 0; y < config.rows; y += 1) {
        const filled = Boolean(board[y][x]);
        if (filled !== previousFilled) {
          transitions += 1;
        }
        previousFilled = filled;
      }
      if (!previousFilled) {
        transitions += 1;
      }
    }

    return transitions;
  }

  function calculateMetrics(board, placement, options) {
    const config = resolveConfig(options);
    const heights = columnHeights(board, config);
    const holeCounts = countHoles(board, heights, config);
    const aggregateHeight = heights.reduce((sum, value) => sum + value, 0);
    const maxHeight = heights.reduce((max, value) => Math.max(max, value), 0);
    const landingHeight = placement && Number.isFinite(placement.y)
      ? config.rows - (placement.y + placement.matrix.length / 2)
      : 0;

    return {
      aggregateHeight,
      completedLines: placement && placement.linesCleared ? placement.linesCleared : 0,
      holes: holeCounts.holes,
      coveredHoles: holeCounts.coveredHoles,
      bumpiness: countBumpiness(heights),
      wells: countWells(board, heights, config),
      maxHeight,
      rowTransitions: countRowTransitions(board, config),
      columnTransitions: countColumnTransitions(board, config),
      landingHeight,
      topOut: placement && placement.topOut ? 1 : 0,
      heights
    };
  }

  function evaluateMetrics(metrics, options) {
    const config = resolveConfig(options);
    let score = 0;

    for (const key of Object.keys(config.weights)) {
      score += (metrics[key] || 0) * config.weights[key];
    }

    return score;
  }

  function evaluateBoard(board, placement, options) {
    const metrics = calculateMetrics(board, placement, options);
    return {
      score: evaluateMetrics(metrics, options),
      metrics
    };
  }

  function enumerateLegalMoves(stateOrBoard, pieceInput, options) {
    const config = resolveConfig(options);
    const board = Array.isArray(stateOrBoard)
      ? normalizeBoard(stateOrBoard, config)
      : normalizeState(stateOrBoard, config).board;
    const piece = normalizePiece(pieceInput || (stateOrBoard && stateOrBoard.current), config);

    if (!piece) {
      return [];
    }

    const moves = [];
    const rotations = listRotations(piece.type, SHAPES[piece.type]);

    for (const rotation of rotations) {
      const matrix = rotation.matrix;
      for (let x = -matrix[0].length; x <= config.cols; x += 1) {
        const y = findLandingY(board, matrix, x, piece.y, config);
        if (y == null) {
          continue;
        }

        const placed = placePiece(board, {
          type: piece.type,
          matrix,
          x,
          y
        }, config);
        const placement = {
          type: piece.type,
          matrix,
          x,
          y,
          rotation: rotation.rotation,
          linesCleared: placed.linesCleared,
          topOut: placed.topOut
        };
        const evaluated = evaluateBoard(placed.board, placement, config);
        const move = {
          type: piece.type,
          matrix,
          matrixKey: rotation.key,
          rotation: rotation.rotation,
          x,
          y,
          cells: placed.cells,
          board: placed.board,
          linesCleared: placed.linesCleared,
          topOut: placed.topOut,
          immediateScore: evaluated.score,
          totalScore: evaluated.score,
          metrics: evaluated.metrics
        };

        if (config.requireReachable) {
          const path = findActionPath(board, piece, move, config);
          if (!path) {
            continue;
          }
          move.path = path;
        }

        moves.push(move);
      }
    }

    return moves;
  }

  function compareMoves(a, b) {
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    if (b.linesCleared !== a.linesCleared) {
      return b.linesCleared - a.linesCleared;
    }
    if (a.metrics.holes !== b.metrics.holes) {
      return a.metrics.holes - b.metrics.holes;
    }
    if (a.metrics.aggregateHeight !== b.metrics.aggregateHeight) {
      return a.metrics.aggregateHeight - b.metrics.aggregateHeight;
    }
    if (a.rotation !== b.rotation) {
      return a.rotation - b.rotation;
    }
    return a.x - b.x;
  }

  function rankMovesForPiece(board, piece, queue, options, depth) {
    const config = resolveConfig(options);
    const moves = enumerateLegalMoves(board, piece, config);

    moves.sort((a, b) => {
      if (b.immediateScore !== a.immediateScore) {
        return b.immediateScore - a.immediateScore;
      }
      return compareMoves(a, b);
    });

    const breadth = Math.max(1, config.searchBreadth || moves.length);
    const candidates = moves.slice(0, breadth);

    if (depth > 1 && queue && queue.length > 0) {
      const nextPiece = makePiece(queue[0], config);
      for (const move of candidates) {
        const future = rankMovesForPiece(move.board, nextPiece, queue.slice(1), config, depth - 1);
        move.futureScore = future.length ? future[0].totalScore : 0;
        move.totalScore = move.immediateScore + move.futureScore * config.lookaheadDiscount;
      }
    }

    candidates.sort(compareMoves);
    return candidates;
  }

  function selectByDifficulty(candidates, config, rng) {
    if (!candidates.length) {
      return null;
    }

    if (!config.mistakeRate || candidates.length === 1) {
      return candidates[0];
    }

    if (rng.next() >= config.mistakeRate) {
      return candidates[0];
    }

    const maxRank = Math.min(candidates.length - 1, Math.max(1, config.maxMistakeRank || 1));
    return candidates[1 + rng.int(maxRank)];
  }

  function tryRotateOnBoard(board, piece, direction, options) {
    const config = resolveConfig(options);
    if (piece.type === "O") {
      return {
        type: piece.type,
        matrix: cloneMatrix(piece.matrix),
        x: piece.x,
        y: piece.y
      };
    }

    const rotated = rotateMatrix(piece.matrix, direction);
    for (const kick of rotationKicks(piece.type)) {
      const x = piece.x + kick[0];
      const y = piece.y + kick[1];
      if (isValid(board, rotated, x, y, config)) {
        return {
          type: piece.type,
          matrix: rotated,
          x,
          y
        };
      }
    }

    return null;
  }

  function stateKey(piece) {
    return `${piece.x},${piece.y},${matrixKey(piece.matrix)}`;
  }

  function sameTarget(piece, target, board, options) {
    const config = resolveConfig(options);
    return piece.x === target.x &&
      matrixKey(piece.matrix) === target.matrixKey &&
      findLandingY(board, piece.matrix, piece.x, piece.y, config) === target.y;
  }

  function findActionPath(boardInput, pieceInput, target, options) {
    const config = resolveConfig(options);
    const board = normalizeBoard(boardInput, config);
    const piece = normalizePiece(pieceInput, config);
    if (!piece || !target) {
      return null;
    }

    if (!isValid(board, piece.matrix, piece.x, piece.y, config)) {
      return null;
    }

    const queue = [{ piece, actions: [] }];
    const visited = new Set([stateKey(piece)]);
    const actions = [
      {
        name: ACTIONS.LEFT,
        apply(current) {
          const next = Object.assign({}, current, { x: current.x - 1 });
          return isValid(board, next.matrix, next.x, next.y, config) ? next : null;
        }
      },
      {
        name: ACTIONS.RIGHT,
        apply(current) {
          const next = Object.assign({}, current, { x: current.x + 1 });
          return isValid(board, next.matrix, next.x, next.y, config) ? next : null;
        }
      },
      {
        name: ACTIONS.ROTATE,
        apply(current) {
          return tryRotateOnBoard(board, current, 1, config);
        }
      },
      {
        name: ACTIONS.SOFT_DROP,
        apply(current) {
          const next = Object.assign({}, current, { y: current.y + 1 });
          return isValid(board, next.matrix, next.x, next.y, config) ? next : null;
        }
      }
    ];

    if (config.allowCounterClockwise) {
      actions.splice(3, 0, {
        name: ACTIONS.COUNTER_ROTATE,
        apply(current) {
          return tryRotateOnBoard(board, current, -1, config);
        }
      });
    }

    while (queue.length > 0) {
      const node = queue.shift();
      if (sameTarget(node.piece, target, board, config)) {
        return node.actions;
      }

      for (const action of actions) {
        const next = action.apply(node.piece);
        if (!next) {
          continue;
        }

        const key = stateKey(next);
        if (visited.has(key)) {
          continue;
        }

        visited.add(key);
        queue.push({
          piece: next,
          actions: node.actions.concat(action.name)
        });
      }
    }

    return null;
  }

  function rotationIndexForMatrix(type, matrix) {
    const key = matrixKey(matrix);
    const rotations = listRotations(type, SHAPES[type]);
    const found = rotations.find((rotation) => rotation.key === key);
    return found ? found.rotation : 0;
  }

  function simpleCommandSequence(pieceInput, target, options) {
    const config = resolveConfig(options);
    const piece = normalizePiece(pieceInput, config);
    if (!piece || !target) {
      return [];
    }

    const commands = [];
    const currentRotation = rotationIndexForMatrix(piece.type, piece.matrix);
    const turnCount = (target.rotation - currentRotation + 4) % 4;
    for (let index = 0; index < turnCount; index += 1) {
      commands.push(ACTIONS.ROTATE);
    }

    const deltaX = target.x - piece.x;
    const horizontal = deltaX < 0 ? ACTIONS.LEFT : ACTIONS.RIGHT;
    for (let index = 0; index < Math.abs(deltaX); index += 1) {
      commands.push(horizontal);
    }

    return commands;
  }

  function commandSequenceForMove(board, startPiece, move, options) {
    const config = resolveConfig(options);
    const path = move.path || findActionPath(board, startPiece, move, config);
    const commands = path ? path.slice() : simpleCommandSequence(startPiece, move, config);

    if (!config.omitHardDrop) {
      commands.push(ACTIONS.HARD_DROP);
    }

    return commands;
  }

  function annotateCandidate(candidate, details) {
    return Object.assign({}, candidate, details, {
      ghost: buildGhostPlan(candidate)
    });
  }

  function chooseMove(stateInput, options) {
    const config = resolveConfig(options);
    const rng = options && options.rng ? options.rng : makeRng(config.seed);
    const state = normalizeState(stateInput || {}, config);

    if (!state.current || state.paused || state.gameOver || !state.playing) {
      return {
        move: null,
        candidates: [],
        commands: [],
        reason: "inactive"
      };
    }

    const candidates = rankMovesForPiece(
      state.board,
      state.current,
      state.queue,
      config,
      Math.max(1, config.depth || 1)
    ).map((move) => annotateCandidate(move, {
      usedHold: false,
      startPiece: normalizePiece(state.current, config),
      queueAfterMove: state.queue.slice()
    }));

    if (config.useHold && !state.holdLocked) {
      const holdStart = resolveHoldStartPiece(state, config);
      if (holdStart) {
        const holdMoves = rankMovesForPiece(
          state.board,
          holdStart.piece,
          holdStart.queue,
          config,
          Math.max(1, config.depth || 1)
        ).map((move) => annotateCandidate(move, {
          usedHold: true,
          startPiece: holdStart.piece,
          queueAfterMove: holdStart.queue.slice(),
          holdTypeAfterMove: state.current.type
        }));
        candidates.push(...holdMoves);
      }
    }

    candidates.sort(compareMoves);
    const selected = selectByDifficulty(candidates, config, rng);

    if (!selected) {
      return {
        move: null,
        candidates: [],
        commands: [],
        reason: "no-legal-moves"
      };
    }

    const commands = commandSequenceForMove(state.board, selected.startPiece, selected, config);
    if (selected.usedHold) {
      commands.unshift(ACTIONS.HOLD);
    }

    return {
      move: selected,
      ghost: selected.ghost,
      candidates,
      commands,
      score: selected.totalScore,
      seedState: rng.snapshot()
    };
  }

  function resolveHoldStartPiece(state, options) {
    const config = resolveConfig(options);
    if (state.holdType && SHAPES[state.holdType]) {
      return {
        piece: makePiece(state.holdType, config),
        queue: state.queue.slice()
      };
    }

    if (state.queue.length > 0 && SHAPES[state.queue[0]]) {
      return {
        piece: makePiece(state.queue[0], config),
        queue: state.queue.slice(1)
      };
    }

    return null;
  }

  function buildGhostPlan(move) {
    if (!move) {
      return null;
    }

    return {
      type: move.type,
      x: move.x,
      y: move.y,
      rotation: move.rotation,
      matrix: cloneMatrix(move.matrix),
      cells: move.cells.map((cell) => ({ x: cell.x, y: cell.y })),
      linesCleared: move.linesCleared,
      metrics: Object.assign({}, move.metrics),
      score: move.totalScore
    };
  }

  function projectGhost(boardInput, pieceInput, options) {
    const config = resolveConfig(options);
    const board = normalizeBoard(boardInput, config);
    const piece = normalizePiece(pieceInput, config);

    if (!piece) {
      return null;
    }

    const y = findLandingY(board, piece.matrix, piece.x, piece.y, config);
    if (y == null) {
      return null;
    }

    return {
      type: piece.type,
      x: piece.x,
      y,
      matrix: cloneMatrix(piece.matrix),
      cells: cellsFor(piece.matrix, piece.x, y)
    };
  }

  function boardFingerprint(board) {
    return board.map((row) => row.map((cell) => cell || ".").join("")).join("|");
  }

  function pieceFingerprint(piece) {
    if (!piece) {
      return "none";
    }

    return `${piece.type}:${piece.x}:${piece.y}:${matrixKey(piece.matrix)}`;
  }

  function stateFingerprint(stateInput, options) {
    const state = normalizeState(stateInput, options);
    return [
      boardFingerprint(state.board),
      pieceFingerprint(state.current),
      state.queue.slice(0, 5).join(""),
      state.holdType || ".",
      state.holdLocked ? "1" : "0",
      state.playing ? "1" : "0",
      state.paused ? "1" : "0",
      state.gameOver ? "1" : "0"
    ].join("#");
  }

  function createController(options) {
    const settings = Object.assign({}, options || {});
    let config = resolveConfig(settings);
    let rng = makeRng(config.seed);
    let commandQueue = [];
    let lastFingerprint = "";
    let currentPlan = null;
    let waitFrames = 0;
    let timer = null;

    function replan(state) {
      currentPlan = chooseMove(state, Object.assign({}, config, { rng }));
      commandQueue = currentPlan.commands ? currentPlan.commands.slice() : [];
      lastFingerprint = stateFingerprint(state, config);
      waitFrames = Math.max(0, config.reactionFrames || 0);

      if (typeof settings.onPlan === "function") {
        settings.onPlan(currentPlan);
      }

      return currentPlan;
    }

    function dispatch(action) {
      if (typeof settings.dispatch === "function") {
        settings.dispatch(action, currentPlan);
      }
      if (typeof settings.onAction === "function") {
        settings.onAction(action, currentPlan);
      }
    }

    function tick() {
      if (typeof settings.getState !== "function") {
        return null;
      }

      const state = settings.getState();
      if (!state || state.paused || state.gameOver || state.playing === false) {
        return currentPlan;
      }

      const fingerprint = stateFingerprint(state, config);
      if (!currentPlan || fingerprint !== lastFingerprint || commandQueue.length === 0) {
        replan(state);
      }

      if (waitFrames > 0) {
        waitFrames -= 1;
        return currentPlan;
      }

      const actionCount = Math.max(1, config.actionsPerTick || 1);
      for (let index = 0; index < actionCount && commandQueue.length > 0; index += 1) {
        dispatch(commandQueue.shift());
      }

      return currentPlan;
    }

    function start(intervalMs) {
      if (timer || typeof setInterval !== "function") {
        return;
      }
      timer = setInterval(tick, intervalMs || settings.intervalMs || 50);
    }

    function stop() {
      if (timer && typeof clearInterval === "function") {
        clearInterval(timer);
      }
      timer = null;
      commandQueue = [];
    }

    function configure(nextOptions) {
      config = resolveConfig(Object.assign({}, config, nextOptions || {}));
      rng = makeRng(config.seed);
      commandQueue = [];
      lastFingerprint = "";
      currentPlan = null;
    }

    return {
      tick,
      start,
      stop,
      configure,
      getPlan() {
        return currentPlan;
      },
      getPendingCommands() {
        return commandQueue.slice();
      }
    };
  }

  function createVersusHooks(options) {
    const config = resolveConfig(options);
    const rng = makeRng(config.seed);
    const sourceId = options && options.sourceId ? options.sourceId : "bot";
    const listeners = Object.create(null);
    const garbageTable = options && options.garbageTable
      ? options.garbageTable
      : { 1: 0, 2: 1, 3: 2, 4: 4 };

    function emit(name, payload) {
      const handlers = listeners[name] || [];
      handlers.forEach((handler) => handler(payload));
    }

    function createGarbage(linesCleared, targetId) {
      const amount = garbageTable[linesCleared] || 0;
      if (amount <= 0) {
        return null;
      }

      return {
        sourceId,
        targetId: targetId || "player",
        amount,
        holeColumn: rng.int(config.cols),
        seedState: rng.snapshot()
      };
    }

    return {
      on(name, handler) {
        if (!listeners[name]) {
          listeners[name] = [];
        }
        listeners[name].push(handler);
        return function unsubscribe() {
          listeners[name] = listeners[name].filter((item) => item !== handler);
        };
      },
      createGarbage,
      reportLock(plan, linesCleared, targetId) {
        const payload = {
          sourceId,
          plan,
          linesCleared: linesCleared || 0
        };
        emit("lock", payload);

        const garbage = createGarbage(linesCleared || 0, targetId);
        if (garbage) {
          emit("garbage", garbage);
        }

        return garbage;
      },
      emit
    };
  }

  return Object.freeze({
    ACTIONS,
    SHAPES,
    DIFFICULTY_PRESETS,
    createBoard,
    cloneMatrix,
    cloneBoard,
    makePiece,
    makeRng,
    normalizeBoard,
    normalizePiece,
    normalizeState,
    rotateMatrix,
    rotationKicks,
    isValid,
    findLandingY,
    enumerateLegalMoves,
    calculateMetrics,
    evaluateBoard,
    chooseMove,
    projectGhost,
    findActionPath,
    createController,
    createVersusHooks
  });
});
