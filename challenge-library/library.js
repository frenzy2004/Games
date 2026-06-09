"use strict";

(() => {
  const COLS = 10;
  const ROWS = 20;
  const PIECES = Object.freeze(["I", "J", "L", "O", "S", "T", "Z"]);
  const CHALLENGE_KIND = "tetris.puzzle.challenge";
  const PACK_KIND = "tetris.challenge.pack";
  const BUNDLE_KIND = "tetris.challenge.bundle";
  const SCHEMA_VERSION = 1;
  const STORAGE_KEY = "tetris.challenge.library.imports.v1";
  const SHARE_HASH_KEY = "share";
  const SELECT_HASH_KEY = "challenge";

  const DIFFICULTIES = Object.freeze(["intro", "easy", "medium", "hard", "expert"]);
  const DIFFICULTY_LABELS = Object.freeze({
    intro: "Intro",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    expert: "Expert"
  });
  const DIFFICULTY_RANK = Object.freeze({
    intro: 0,
    easy: 1,
    medium: 2,
    hard: 3,
    expert: 4
  });
  const CATEGORY_LABELS = Object.freeze({
    "line-clear": "Line Clear",
    repair: "Repair",
    efficiency: "Efficiency",
    hold: "Hold",
    pressure: "Pressure",
    custom: "Custom"
  });

  const CHALLENGE_SCHEMA = Object.freeze({
    kind: CHALLENGE_KIND,
    schemaVersion: SCHEMA_VERSION,
    cols: COLS,
    rows: ROWS,
    required: [
      "id",
      "title",
      "difficulty",
      "board",
      "queue",
      "holdAllowed",
      "initialHold",
      "gravityMs",
      "timeLimitMs",
      "pieceLimit",
      "moveLimit",
      "objectives"
    ],
    boardCell: "null | I | J | L | O | S | T | Z",
    objectives: [
      "clearAllBlocks",
      "clearLinesAtLeast",
      "leaveBlocksAtMost",
      "usePiecesAtMost",
      "endWithNoHoles"
    ],
    libraryMetadata: [
      "category",
      "tags",
      "description",
      "solutionHint",
      "rating",
      "estimatedMinutes"
    ]
  });

  const els = {
    libraryStats: document.querySelector("#libraryStats"),
    searchInput: document.querySelector("#searchInput"),
    packFilter: document.querySelector("#packFilter"),
    sortSelect: document.querySelector("#sortSelect"),
    difficultyFilters: document.querySelector("#difficultyFilters"),
    categoryFilters: document.querySelector("#categoryFilters"),
    tagFilters: document.querySelector("#tagFilters"),
    onlyValid: document.querySelector("#onlyValid"),
    needsHold: document.querySelector("#needsHold"),
    timedOnly: document.querySelector("#timedOnly"),
    gravityOnly: document.querySelector("#gravityOnly"),
    resetFilters: document.querySelector("#resetFilters"),
    importJson: document.querySelector("#importJson"),
    importButton: document.querySelector("#importButton"),
    importStatus: document.querySelector("#importStatus"),
    clearImports: document.querySelector("#clearImports"),
    exportAll: document.querySelector("#exportAll"),
    exportFiltered: document.querySelector("#exportFiltered"),
    copyCurrentShare: document.querySelector("#copyCurrentShare"),
    collectionSummary: document.querySelector("#collectionSummary"),
    challengeList: document.querySelector("#challengeList"),
    detailTitle: document.querySelector("#detailTitle"),
    detailMeta: document.querySelector("#detailMeta"),
    detailBadge: document.querySelector("#detailBadge"),
    selectedBoard: document.querySelector("#selectedBoard"),
    detailDescription: document.querySelector("#detailDescription"),
    queuePreview: document.querySelector("#queuePreview"),
    objectiveList: document.querySelector("#objectiveList"),
    constraintList: document.querySelector("#constraintList"),
    challengeTags: document.querySelector("#challengeTags"),
    challengeHint: document.querySelector("#challengeHint"),
    validationList: document.querySelector("#validationList"),
    selectedJson: document.querySelector("#selectedJson"),
    shareUrl: document.querySelector("#shareUrl"),
    shareChallenge: document.querySelector("#shareChallenge"),
    downloadChallenge: document.querySelector("#downloadChallenge"),
    copyJson: document.querySelector("#copyJson"),
    openEditor: document.querySelector("#openEditor"),
    schemaJson: document.querySelector("#schemaJson"),
    libraryReport: document.querySelector("#libraryReport")
  };

  const filters = {
    search: "",
    packId: "all",
    difficulties: new Set(),
    categories: new Set(),
    tags: new Set(),
    onlyValid: false,
    needsHold: false,
    timedOnly: false,
    gravityOnly: false,
    sort: "recommended"
  };

  let importedChallenges = loadImportedChallenges();
  let selectedUid = "";
  let visibleEntries = [];

  const BASE_PACKS = createBasePacks();

  function createBasePacks() {
    return [
      createPack({
        id: "line-clear-fundamentals",
        title: "Line Clear Fundamentals",
        category: "line-clear",
        difficulty: "intro",
        author: "Challenge Library",
        description: "Starter boards focused on direct line clears and clean wells.",
        tags: ["starter", "wells", "line-clear"],
        challenges: [
          challenge({
            id: "intro-right-well-tetris",
            title: "Right Well Tetris",
            difficulty: "intro",
            category: "line-clear",
            tags: ["starter", "tetris", "well"],
            rating: 1,
            estimatedMinutes: 2,
            description: "Four nearly full rows leave a clean right-side well.",
            board: boardFromBottomRows([
              "JJLLSSTTO.",
              "LLJJZSTTO.",
              "JLLZSSOTO.",
              "JLZZSTTTO."
            ]),
            queue: ["I"],
            pieceLimit: 1,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "usePiecesAtMost", count: 1 },
              { type: "leaveBlocksAtMost", count: 0 }
            ],
            solutionHint: "Use the I piece vertically in the only open column."
          }),
          challenge({
            id: "intro-center-o-notch",
            title: "Center O Notch",
            difficulty: "intro",
            category: "line-clear",
            tags: ["starter", "o-piece", "double"],
            rating: 1,
            estimatedMinutes: 2,
            description: "A two-row center gap is sized exactly for the O piece.",
            board: boardFromBottomRows([
              "JJLL..SSTT",
              "ZZTT..LLJJ"
            ]),
            queue: ["O"],
            pieceLimit: 1,
            objectives: [
              { type: "clearLinesAtLeast", count: 2 },
              { type: "usePiecesAtMost", count: 1 }
            ],
            solutionHint: "The O piece completes both rows without needing hold."
          }),
          challenge({
            id: "intro-left-side-triple",
            title: "Left Side Triple",
            difficulty: "easy",
            category: "line-clear",
            tags: ["triple", "well", "setup"],
            rating: 2,
            estimatedMinutes: 3,
            description: "Three rows are primed, but the open lane is on the left.",
            board: boardFromBottomRows([
              ".TTSSLLJJO",
              ".TSSZZLLJO",
              ".TTSZZJJOO"
            ]),
            queue: ["I", "L"],
            pieceLimit: 2,
            objectives: [
              { type: "clearLinesAtLeast", count: 3 },
              { type: "usePiecesAtMost", count: 2 }
            ],
            solutionHint: "Treat the left edge as the well and keep the second piece unused if possible."
          }),
          challenge({
            id: "easy-staircase-bridge",
            title: "Staircase Bridge",
            difficulty: "easy",
            category: "line-clear",
            tags: ["staircase", "bridge", "finesse"],
            rating: 2,
            estimatedMinutes: 4,
            description: "A soft staircase can be leveled into a delayed line clear.",
            board: boardFromBottomRows([
              "..........",
              ".....OO...",
              "....JOO...",
              "...JJSS...",
              "..JJSSZZ..",
              ".LLLZZTT.."
            ]),
            queue: ["L", "T", "I"],
            pieceLimit: 3,
            objectives: [
              { type: "clearLinesAtLeast", count: 2 },
              { type: "leaveBlocksAtMost", count: 8 }
            ],
            solutionHint: "Build the slope flat before spending the I piece."
          })
        ]
      }),
      createPack({
        id: "garbage-repair-workshop",
        title: "Garbage Repair Workshop",
        category: "repair",
        difficulty: "medium",
        author: "Challenge Library",
        description: "Messy boards that reward digging, hole counting, and clean exits.",
        tags: ["repair", "holes", "garbage"],
        challenges: [
          challenge({
            id: "repair-column-dig-one",
            title: "Column Dig One",
            difficulty: "easy",
            category: "repair",
            tags: ["dig", "holes", "cleanup"],
            rating: 3,
            estimatedMinutes: 4,
            description: "One buried gap sits under a short garbage stack.",
            board: boardFromBottomRows([
              "..........",
              ".....T....",
              "SSLLJJTTZ.",
              "SSLLJ.TTZ.",
              "OOZ.JJLLS.",
              "OOZZJLLSS."
            ]),
            queue: ["I", "J", "T", "L"],
            pieceLimit: 4,
            objectives: [
              { type: "clearLinesAtLeast", count: 3 },
              { type: "leaveBlocksAtMost", count: 10 },
              { type: "endWithNoHoles" }
            ],
            solutionHint: "Open the exposed column first, then flatten before the final clear."
          }),
          challenge({
            id: "repair-two-hole-sweep",
            title: "Two Hole Sweep",
            difficulty: "medium",
            category: "repair",
            tags: ["holes", "sweep", "repair"],
            rating: 4,
            estimatedMinutes: 5,
            description: "Two separated holes ask for a route that does not create a third.",
            board: boardFromBottomRows([
              "....OO....",
              "TTSSOOJ...",
              "T.SSLLJJZ.",
              "TTZZL.JJZ.",
              "OOZZLLSSJ.",
              "OOLLTTS.J."
            ]),
            queue: ["S", "Z", "I", "T", "L"],
            pieceLimit: 5,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "leaveBlocksAtMost", count: 12 },
              { type: "endWithNoHoles" }
            ],
            solutionHint: "Avoid covering either visible gap until the matching piece is available."
          }),
          challenge({
            id: "repair-jagged-garbage",
            title: "Jagged Garbage",
            difficulty: "medium",
            category: "repair",
            tags: ["garbage", "parity", "cleanup"],
            rating: 5,
            estimatedMinutes: 6,
            description: "A jagged stack has several almost-lines but weak parity.",
            board: boardFromBottomRows([
              "...OO.....",
              "JJ.OOSS...",
              "JZZTTLSS..",
              "JJZ.TLLSS.",
              "OOZZTLLJJ.",
              "OOLLTTSJJ."
            ]),
            queue: ["T", "J", "O", "I", "S"],
            pieceLimit: 5,
            moveLimit: 18,
            objectives: [
              { type: "clearLinesAtLeast", count: 3 },
              { type: "leaveBlocksAtMost", count: 14 }
            ],
            solutionHint: "Spend the T piece to repair parity instead of chasing the first line."
          }),
          challenge({
            id: "repair-low-stack-reset",
            title: "Low Stack Reset",
            difficulty: "hard",
            category: "repair",
            tags: ["reset", "holes", "hard"],
            rating: 6,
            estimatedMinutes: 7,
            description: "A low but dirty stack must end with a clean surface.",
            board: boardFromBottomRows([
              "..........",
              "...SS.....",
              "..SSJJ....",
              "TTZZJJO...",
              "T.ZZLLOO..",
              "TTSSLLJJ..",
              "OOSS.TJJ.."
            ]),
            queue: ["T", "O", "L", "I", "J", "S"],
            pieceLimit: 6,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "leaveBlocksAtMost", count: 10 },
              { type: "endWithNoHoles" }
            ],
            solutionHint: "The reset comes from accepting an early single before the larger clear."
          })
        ]
      }),
      createPack({
        id: "efficiency-routes",
        title: "Efficiency Routes",
        category: "efficiency",
        difficulty: "medium",
        author: "Challenge Library",
        description: "Finite queues with strict piece and move budgets.",
        tags: ["efficiency", "piece-limit", "route"],
        challenges: [
          challenge({
            id: "efficiency-one-piece-route",
            title: "One Piece Route",
            difficulty: "easy",
            category: "efficiency",
            tags: ["one-piece", "exact", "line-clear"],
            rating: 2,
            estimatedMinutes: 3,
            description: "Only one piece is needed, and every extra action matters.",
            board: boardFromBottomRows([
              "SSLLTTJJ..",
              "SSLLTTJJ.."
            ]),
            queue: ["O", "I", "T"],
            pieceLimit: 1,
            moveLimit: 5,
            objectives: [
              { type: "clearLinesAtLeast", count: 2 },
              { type: "usePiecesAtMost", count: 1 }
            ],
            solutionHint: "Ignore the tempting queue depth; the first piece is enough."
          }),
          challenge({
            id: "efficiency-exact-five",
            title: "Exact Five",
            difficulty: "medium",
            category: "efficiency",
            tags: ["exact", "route", "queue"],
            rating: 4,
            estimatedMinutes: 5,
            description: "The queue has no spare pieces, so each placement must prepare the next.",
            board: boardFromBottomRows([
              "..........",
              "....TT....",
              "...TTOO...",
              "..JJOOZ...",
              ".JJLLZZ...",
              "SSLLTTJJ.."
            ]),
            queue: ["S", "L", "T", "I", "O"],
            pieceLimit: 5,
            moveLimit: 16,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "usePiecesAtMost", count: 5 },
              { type: "leaveBlocksAtMost", count: 8 }
            ],
            solutionHint: "Do not burn the I piece until the final lane is open."
          }),
          challenge({
            id: "efficiency-no-waste-combo",
            title: "No Waste Combo",
            difficulty: "hard",
            category: "efficiency",
            tags: ["combo", "piece-limit", "hard"],
            rating: 6,
            estimatedMinutes: 7,
            description: "A short combo route clears more lines than the board first suggests.",
            board: boardFromBottomRows([
              "..........",
              "..OO......",
              "..OOJJ....",
              ".SSJJLL...",
              "SSTTLLZZ..",
              "TTTTOOZZ..",
              "JJLLSSTT.."
            ]),
            queue: ["T", "Z", "S", "I", "L"],
            pieceLimit: 5,
            moveLimit: 14,
            objectives: [
              { type: "clearLinesAtLeast", count: 5 },
              { type: "leaveBlocksAtMost", count: 7 },
              { type: "usePiecesAtMost", count: 5 }
            ],
            solutionHint: "Plan for the second clear before placing the first piece."
          }),
          challenge({
            id: "efficiency-skim-or-dig",
            title: "Skim or Dig",
            difficulty: "expert",
            category: "efficiency",
            tags: ["skim", "route", "expert"],
            rating: 8,
            estimatedMinutes: 9,
            description: "A greedy skim solves one goal but misses the block budget.",
            board: boardFromBottomRows([
              "....I.....",
              "...III....",
              "..OOJJ....",
              ".SSOOJJ...",
              "SSLLTTZZ..",
              "J.LLTTZZ..",
              "JJSSOOL.T."
            ]),
            queue: ["J", "T", "S", "I", "O", "L"],
            pieceLimit: 6,
            moveLimit: 17,
            objectives: [
              { type: "clearLinesAtLeast", count: 5 },
              { type: "leaveBlocksAtMost", count: 6 },
              { type: "usePiecesAtMost", count: 6 }
            ],
            solutionHint: "The efficient route delays the obvious line clear by one piece."
          })
        ]
      }),
      createPack({
        id: "hold-timing-drills",
        title: "Hold Timing Drills",
        category: "hold",
        difficulty: "medium",
        author: "Challenge Library",
        description: "Boards where the hold rule is part of the puzzle.",
        tags: ["hold", "queue", "timing"],
        challenges: [
          challenge({
            id: "hold-bank-the-i",
            title: "Bank the I",
            difficulty: "easy",
            category: "hold",
            tags: ["hold", "i-piece", "well"],
            rating: 3,
            estimatedMinutes: 4,
            description: "The first piece is valuable later, not immediately.",
            board: boardFromBottomRows([
              "JJLLSSTTO.",
              "LLJJZSTTO.",
              "JLLZSSOTO.",
              "JLZZSTTTO."
            ]),
            queue: ["I", "O", "T"],
            holdAllowed: true,
            pieceLimit: 2,
            moveLimit: 8,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "usePiecesAtMost", count: 2 }
            ],
            solutionHint: "Hold the I if the surface needs a quick patch before the tetris."
          }),
          challenge({
            id: "hold-starting-t",
            title: "Starting T",
            difficulty: "medium",
            category: "hold",
            tags: ["initial-hold", "t-piece", "repair"],
            rating: 4,
            estimatedMinutes: 5,
            description: "A held T piece is available before the queue starts.",
            board: boardFromBottomRows([
              "...OO.....",
              "..JOO.....",
              ".JJSSZZ...",
              "LLLSSZZT..",
              "LLJJ.TTT.."
            ]),
            queue: ["S", "I", "L", "O"],
            holdAllowed: true,
            initialHold: "T",
            pieceLimit: 5,
            moveLimit: 15,
            objectives: [
              { type: "clearLinesAtLeast", count: 3 },
              { type: "leaveBlocksAtMost", count: 9 }
            ],
            solutionHint: "The starting hold fixes the notch that the queue cannot address cleanly."
          }),
          challenge({
            id: "hold-swap-window",
            title: "Swap Window",
            difficulty: "hard",
            category: "hold",
            tags: ["hold", "timing", "hard"],
            rating: 6,
            estimatedMinutes: 7,
            description: "The correct hold swap window is narrow because the surface changes fast.",
            board: boardFromBottomRows([
              "..........",
              "...JJ.....",
              "..SSJJ....",
              ".SSLLZZ...",
              "TTLLZZOO..",
              "T.JJOOSS..",
              "TTJJLLS..."
            ]),
            queue: ["Z", "T", "I", "O", "L", "S"],
            holdAllowed: true,
            pieceLimit: 6,
            moveLimit: 18,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "leaveBlocksAtMost", count: 8 },
              { type: "endWithNoHoles" }
            ],
            solutionHint: "Use hold after the surface is flat enough for the saved piece to matter."
          }),
          challenge({
            id: "hold-no-hold-decoy",
            title: "No Hold Decoy",
            difficulty: "expert",
            category: "hold",
            tags: ["hold", "decoy", "expert"],
            rating: 8,
            estimatedMinutes: 9,
            description: "Hold is enabled, but a swap can break the exact queue route.",
            board: boardFromBottomRows([
              "...OO.....",
              "..JOOZ....",
              ".JJLLZZ...",
              "SSLLTTJJ..",
              "SSOOT.JJ..",
              "LL.OOTTZ..",
              "LLSSJJTZ.."
            ]),
            queue: ["T", "J", "I", "S", "O", "L"],
            holdAllowed: true,
            initialHold: "Z",
            pieceLimit: 6,
            moveLimit: 16,
            objectives: [
              { type: "clearLinesAtLeast", count: 5 },
              { type: "leaveBlocksAtMost", count: 5 },
              { type: "usePiecesAtMost", count: 6 }
            ],
            solutionHint: "The held Z is a safety valve, not necessarily part of the best route."
          })
        ]
      }),
      createPack({
        id: "pressure-set",
        title: "Pressure Set",
        category: "pressure",
        difficulty: "hard",
        author: "Challenge Library",
        description: "Timed and gravity-enabled challenges for execution practice.",
        tags: ["pressure", "timed", "gravity"],
        challenges: [
          challenge({
            id: "pressure-twenty-second-dig",
            title: "Twenty Second Dig",
            difficulty: "medium",
            category: "pressure",
            tags: ["timed", "dig", "speed"],
            rating: 5,
            estimatedMinutes: 4,
            description: "A short timer makes the obvious repair route expensive.",
            board: boardFromBottomRows([
              "....OO....",
              "...JOO....",
              "SS.JJTT...",
              "SSLLTTZZ..",
              "JJLL.OZZ..",
              "JJSSOOL..."
            ]),
            queue: ["L", "T", "I", "O", "S"],
            pieceLimit: 5,
            moveLimit: 15,
            timeLimitMs: 20000,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "leaveBlocksAtMost", count: 9 }
            ],
            solutionHint: "Clear the access row first; the timer punishes cosmetic stacking."
          }),
          challenge({
            id: "pressure-low-gravity-clean",
            title: "Low Gravity Clean",
            difficulty: "hard",
            category: "pressure",
            tags: ["gravity", "cleanup", "execution"],
            rating: 6,
            estimatedMinutes: 6,
            description: "Fixed gravity applies pressure while leaving room for planning.",
            board: boardFromBottomRows([
              "..........",
              "..OO......",
              "..OOJJ....",
              ".SSJJLL...",
              "SSZZLLTT..",
              "OOZZJ.TT..",
              "OOLJJSS..."
            ]),
            queue: ["T", "I", "L", "S", "Z"],
            pieceLimit: 5,
            moveLimit: 16,
            gravityMs: 720,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "endWithNoHoles" }
            ],
            solutionHint: "Keep the middle flat enough that gravity does not force a panic tuck."
          }),
          challenge({
            id: "pressure-fast-tetris",
            title: "Fast Tetris",
            difficulty: "hard",
            category: "pressure",
            tags: ["timed", "tetris", "well"],
            rating: 7,
            estimatedMinutes: 5,
            description: "The board is simple, but the queue and timer reward fast execution.",
            board: boardFromBottomRows([
              ".TTSSLLJJO",
              ".TSSZZLLJO",
              ".TTSZZJJOO",
              ".LLSSTTJJO"
            ]),
            queue: ["I", "T", "O"],
            pieceLimit: 2,
            moveLimit: 7,
            timeLimitMs: 12000,
            gravityMs: 520,
            objectives: [
              { type: "clearLinesAtLeast", count: 4 },
              { type: "usePiecesAtMost", count: 2 }
            ],
            solutionHint: "The left well is already ready; spend no extra piece before the I."
          }),
          challenge({
            id: "pressure-expert-sprint-repair",
            title: "Expert Sprint Repair",
            difficulty: "expert",
            category: "pressure",
            tags: ["timed", "gravity", "expert"],
            rating: 9,
            estimatedMinutes: 8,
            description: "A dirty board, finite queue, timer, and gravity all matter.",
            board: boardFromBottomRows([
              "....OO....",
              "..J.OO....",
              ".JJSSZZ...",
              "LLSSZZTT..",
              "LLJJ.TTOO.",
              "SSJJLL.OO.",
              "SSZZLLTTJ."
            ]),
            queue: ["T", "I", "S", "L", "O", "J"],
            holdAllowed: true,
            initialHold: "Z",
            pieceLimit: 6,
            moveLimit: 16,
            timeLimitMs: 25000,
            gravityMs: 430,
            objectives: [
              { type: "clearLinesAtLeast", count: 5 },
              { type: "leaveBlocksAtMost", count: 6 },
              { type: "endWithNoHoles" }
            ],
            solutionHint: "Preserve the hold piece until the stack exposes the buried gap."
          })
        ]
      })
    ];
  }

  function createPack(pack) {
    return {
      kind: PACK_KIND,
      schemaVersion: SCHEMA_VERSION,
      id: pack.id,
      title: pack.title,
      category: pack.category,
      difficulty: pack.difficulty,
      author: pack.author || "Challenge Library",
      description: pack.description || "",
      tags: uniqueStrings(pack.tags || []),
      challenges: pack.challenges.map((item, index) => ({
        ...item,
        packId: pack.id,
        order: index + 1
      }))
    };
  }

  function challenge(options) {
    const queue = Array.isArray(options.queue) ? options.queue.slice() : [];
    return {
      kind: CHALLENGE_KIND,
      schemaVersion: SCHEMA_VERSION,
      id: options.id,
      title: options.title,
      author: options.author || "Challenge Library",
      difficulty: options.difficulty,
      category: options.category,
      tags: uniqueStrings(options.tags || []),
      description: options.description || "",
      solutionHint: options.solutionHint || "",
      rating: Number.isFinite(options.rating) ? options.rating : DIFFICULTY_RANK[options.difficulty] + 1,
      estimatedMinutes: Number.isFinite(options.estimatedMinutes) ? options.estimatedMinutes : null,
      cols: COLS,
      rows: ROWS,
      board: options.board || createBoard(),
      queue,
      holdAllowed: Boolean(options.holdAllowed),
      initialHold: options.initialHold || null,
      gravityMs: optionalNumber(options.gravityMs),
      timeLimitMs: optionalNumber(options.timeLimitMs),
      pieceLimit: optionalInteger(options.pieceLimit),
      moveLimit: optionalInteger(options.moveLimit),
      objectives: Array.isArray(options.objectives) ? options.objectives.map((objective) => ({ ...objective })) : []
    };
  }

  function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function boardFromBottomRows(patterns) {
    const board = createBoard();
    patterns.forEach((pattern, index) => {
      board[ROWS - patterns.length + index] = rowFromPattern(pattern);
    });
    return board;
  }

  function rowFromPattern(pattern) {
    return String(pattern)
      .slice(0, COLS)
      .padEnd(COLS, ".")
      .split("")
      .map((char) => (char === "." ? null : char));
  }

  function optionalNumber(value) {
    return Number.isFinite(value) ? value : null;
  }

  function optionalInteger(value) {
    return Number.isInteger(value) ? value : null;
  }

  function uniqueStrings(values) {
    return [...new Set(values.filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim()))];
  }

  function loadImportedChallenges() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  function saveImportedChallenges() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(importedChallenges));
    } catch {
      setImportStatus("Imported challenges could not be saved locally.", "warning");
    }
  }

  function getPacks() {
    if (importedChallenges.length === 0) {
      return BASE_PACKS;
    }

    return [
      ...BASE_PACKS,
      createPack({
        id: "custom-imports",
        title: "Imported Challenges",
        category: "custom",
        difficulty: "medium",
        author: "Local",
        description: "Locally imported challenge definitions.",
        tags: ["imported", "custom"],
        challenges: importedChallenges
      })
    ];
  }

  function getEntries() {
    return getPacks().flatMap((pack, packIndex) => {
      return pack.challenges.map((item, challengeIndex) => {
        const report = validateChallenge(item);
        return {
          uid: `${pack.id}::${item.id}`,
          pack,
          packIndex,
          challengeIndex,
          challenge: item,
          report,
          metrics: getChallengeMetrics(item)
        };
      });
    });
  }

  function getChallengeMetrics(item) {
    return {
      blocks: countBlocks(item.board),
      holes: countHoles(item.board),
      fullRows: countFullRows(item.board),
      queueLength: Array.isArray(item.queue) ? item.queue.length : 0,
      objectiveCount: Array.isArray(item.objectives) ? item.objectives.length : 0
    };
  }

  function validateLibrary(packs) {
    const errors = [];
    const warnings = [];
    const info = [];
    const packIds = new Set();
    const challengeIds = new Set();
    let challengeCount = 0;

    packs.forEach((pack) => {
      if (!pack || typeof pack !== "object") {
        errors.push("A pack is not an object.");
        return;
      }

      if (pack.kind !== PACK_KIND) {
        errors.push(`${pack.id || "unknown pack"} must use ${PACK_KIND}.`);
      }

      if (!isSlug(pack.id)) {
        errors.push(`${pack.id || "unknown pack"} has an invalid pack id.`);
      }

      if (packIds.has(pack.id)) {
        errors.push(`Duplicate pack id: ${pack.id}.`);
      }
      packIds.add(pack.id);

      if (!Array.isArray(pack.challenges) || pack.challenges.length === 0) {
        warnings.push(`${pack.title || pack.id} has no challenges.`);
        return;
      }

      pack.challenges.forEach((item) => {
        challengeCount += 1;
        const compoundId = `${pack.id}/${item.id}`;
        if (challengeIds.has(compoundId)) {
          errors.push(`Duplicate challenge id in pack: ${compoundId}.`);
        }
        challengeIds.add(compoundId);

        const report = validateChallenge(item);
        report.errors.forEach((message) => errors.push(`${item.id}: ${message}`));
      });
    });

    info.push(`${packs.length} packs loaded.`);
    info.push(`${challengeCount} challenge definitions loaded.`);
    if (importedChallenges.length > 0) {
      info.push(`${importedChallenges.length} imported challenges are stored locally.`);
    }
    if (errors.length === 0) {
      info.unshift("Library validation passed.");
    }

    return { errors, warnings, info };
  }

  function validateChallenge(item) {
    const errors = [];
    const warnings = [];
    const info = [];

    if (!item || typeof item !== "object") {
      return { errors: ["challenge must be an object."], warnings, info };
    }

    if (item.kind !== CHALLENGE_KIND) {
      errors.push(`kind must be ${CHALLENGE_KIND}.`);
    }

    if (item.schemaVersion !== SCHEMA_VERSION) {
      errors.push(`schemaVersion must be ${SCHEMA_VERSION}.`);
    }

    if (!isSlug(item.id)) {
      errors.push("id must be a lowercase slug.");
    }

    if (!nonEmptyString(item.title)) {
      errors.push("title is required.");
    }

    if (!DIFFICULTIES.includes(item.difficulty)) {
      errors.push("difficulty must be intro, easy, medium, hard, or expert.");
    }

    if (!Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, item.category)) {
      errors.push("category is unknown.");
    }

    if (!Array.isArray(item.tags)) {
      errors.push("tags must be an array.");
    } else if (!item.tags.every(nonEmptyString)) {
      errors.push("tags must contain non-empty strings.");
    }

    if (item.cols !== COLS || item.rows !== ROWS) {
      errors.push(`cols and rows must be ${COLS} x ${ROWS}.`);
    }

    validateBoard(item.board, errors);
    validateQueue(item, errors, warnings);
    validateConstraints(item, errors, warnings);
    validateObjectives(item.objectives, errors);

    const metrics = getChallengeMetrics(item);
    if (metrics.fullRows > 0) {
      warnings.push(`${metrics.fullRows} starting row${metrics.fullRows === 1 ? "" : "s"} are already full.`);
    }
    if (countTopRowsBlocks(item.board, 2) > 0) {
      warnings.push("Blocks in the top two rows can interfere with spawning.");
    }
    if (metrics.blocks === 0) {
      warnings.push("Board starts empty.");
    }
    if (metrics.holes > 0 && !hasObjective(item, "endWithNoHoles")) {
      warnings.push(`${metrics.holes} starting hole${metrics.holes === 1 ? "" : "s"} without a no-holes goal.`);
    }

    info.push(`${metrics.blocks} starting blocks.`);
    info.push(`${metrics.queueLength} queued pieces.`);
    info.push(`${metrics.objectiveCount} objectives.`);
    if (errors.length === 0 && warnings.length === 0) {
      info.unshift("Challenge definition is valid.");
    }

    return { errors, warnings, info };
  }

  function validateBoard(board, errors) {
    if (!Array.isArray(board) || board.length !== ROWS) {
      errors.push(`board must have ${ROWS} rows.`);
      return;
    }

    board.forEach((row, y) => {
      if (!Array.isArray(row) || row.length !== COLS) {
        errors.push(`board row ${y + 1} must have ${COLS} cells.`);
        return;
      }

      row.forEach((cell, x) => {
        if (cell !== null && !isPiece(cell)) {
          errors.push(`board cell ${x},${y} contains an unknown piece.`);
        }
      });
    });
  }

  function validateQueue(item, errors, warnings) {
    if (!Array.isArray(item.queue) || item.queue.length === 0) {
      errors.push("queue must include at least one piece.");
      return;
    }

    if (!item.queue.every(isPiece)) {
      errors.push("queue contains an unknown piece.");
    }

    if (item.pieceLimit !== null && item.pieceLimit > item.queue.length) {
      warnings.push("pieceLimit exceeds queue length.");
    }
  }

  function validateConstraints(item, errors, warnings) {
    if (typeof item.holdAllowed !== "boolean") {
      errors.push("holdAllowed must be boolean.");
    }

    if (!item.holdAllowed && item.initialHold !== null) {
      errors.push("initialHold requires holdAllowed.");
    }

    if (item.initialHold !== null && !isPiece(item.initialHold)) {
      errors.push("initialHold must be null or a piece type.");
    }

    validateOptionalNumber("gravityMs", item.gravityMs, 0, errors);
    validateOptionalNumber("timeLimitMs", item.timeLimitMs, 1, errors);
    validateOptionalInteger("pieceLimit", item.pieceLimit, 1, errors);
    validateOptionalInteger("moveLimit", item.moveLimit, 1, errors);

    if (item.moveLimit !== null && item.pieceLimit !== null && item.moveLimit < item.pieceLimit) {
      warnings.push("moveLimit is lower than pieceLimit.");
    }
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
      errors.push("objectives must include at least one goal.");
      return;
    }

    objectives.forEach((objective, index) => {
      if (!objective || typeof objective !== "object") {
        errors.push(`objective ${index + 1} must be an object.`);
        return;
      }

      if (!CHALLENGE_SCHEMA.objectives.includes(objective.type)) {
        errors.push(`objective ${index + 1} has an unknown type.`);
        return;
      }

      if (objective.type === "clearLinesAtLeast" || objective.type === "usePiecesAtMost") {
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

  function nonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function isSlug(value) {
    return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  }

  function isPiece(value) {
    return PIECES.includes(value);
  }

  function hasObjective(item, type) {
    return Array.isArray(item.objectives) && item.objectives.some((objective) => objective.type === type);
  }

  function countBlocks(board) {
    if (!Array.isArray(board)) {
      return 0;
    }

    return board.reduce((total, row) => total + (Array.isArray(row) ? row.filter(Boolean).length : 0), 0);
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

  function renderAll() {
    const packs = getPacks();
    const entries = getEntries();
    const libraryReport = validateLibrary(packs);

    renderPackFilter(packs);
    renderDynamicFilters(entries);
    visibleEntries = applyFilters(entries);

    if (!selectedUid || !visibleEntries.some((entry) => entry.uid === selectedUid)) {
      selectedUid = visibleEntries.length > 0 ? visibleEntries[0].uid : "";
    }

    renderStats(packs, entries, visibleEntries);
    renderChallengeList(visibleEntries);
    renderLibraryReport(libraryReport);
    renderImportStatus();

    renderSelected(entries);
  }

  function renderPackFilter(packs) {
    const previous = els.packFilter.value || filters.packId;
    const fragment = document.createDocumentFragment();
    fragment.append(option("all", "All packs"));
    packs.forEach((pack) => {
      fragment.append(option(pack.id, pack.title));
    });
    els.packFilter.replaceChildren(fragment);

    if (previous !== "all" && packs.some((pack) => pack.id === previous)) {
      els.packFilter.value = previous;
      filters.packId = previous;
    } else {
      els.packFilter.value = filters.packId === "all" ? "all" : "all";
      filters.packId = els.packFilter.value;
    }
  }

  function option(value, label) {
    const item = document.createElement("option");
    item.value = value;
    item.textContent = label;
    return item;
  }

  function renderDynamicFilters(entries) {
    const categories = [...new Set(entries.map((entry) => entry.challenge.category).filter(Boolean))];
    const tags = [...new Set(entries.flatMap((entry) => entry.challenge.tags || []))].sort((a, b) => a.localeCompare(b));

    renderDifficultyFilters();
    renderPillFilters(els.categoryFilters, categories, CATEGORY_LABELS, filters.categories, "category");
    renderPillFilters(els.tagFilters, tags, null, filters.tags, "tag");
  }

  function renderDifficultyFilters() {
    const fragment = document.createDocumentFragment();
    DIFFICULTIES.forEach((difficulty) => {
      const label = document.createElement("label");
      label.className = "check-row";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = difficulty;
      input.checked = filters.difficulties.has(difficulty);
      input.dataset.filterDifficulty = difficulty;
      const text = document.createElement("span");
      text.textContent = DIFFICULTY_LABELS[difficulty];
      label.append(input, text);
      fragment.append(label);
    });
    els.difficultyFilters.replaceChildren(fragment);
  }

  function renderPillFilters(container, values, labels, selected, type) {
    const fragment = document.createDocumentFragment();
    values.forEach((value) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `filter-pill${selected.has(value) ? " is-active" : ""}`;
      button.dataset.filterType = type;
      button.dataset.filterValue = value;
      button.textContent = labels ? labels[value] || value : value;
      fragment.append(button);
    });
    container.replaceChildren(fragment);
  }

  function applyFilters(entries) {
    const terms = filters.search
      .toLowerCase()
      .split(/\s+/)
      .map((term) => term.trim())
      .filter(Boolean);

    const filtered = entries.filter((entry) => {
      const item = entry.challenge;
      if (filters.packId !== "all" && entry.pack.id !== filters.packId) {
        return false;
      }
      if (filters.difficulties.size > 0 && !filters.difficulties.has(item.difficulty)) {
        return false;
      }
      if (filters.categories.size > 0 && !filters.categories.has(item.category)) {
        return false;
      }
      if (filters.tags.size > 0 && !item.tags.some((tag) => filters.tags.has(tag))) {
        return false;
      }
      if (filters.onlyValid && entry.report.errors.length > 0) {
        return false;
      }
      if (filters.needsHold && !item.holdAllowed) {
        return false;
      }
      if (filters.timedOnly && item.timeLimitMs === null) {
        return false;
      }
      if (filters.gravityOnly && item.gravityMs === null) {
        return false;
      }
      if (terms.length > 0 && !matchesTerms(entry, terms)) {
        return false;
      }
      return true;
    });

    return filtered.sort(compareEntries);
  }

  function matchesTerms(entry, terms) {
    const item = entry.challenge;
    const haystack = [
      item.id,
      item.title,
      item.description,
      item.solutionHint,
      item.difficulty,
      item.category,
      entry.pack.title,
      ...(item.tags || []),
      ...(item.objectives || []).map(summarizeObjective)
    ]
      .join(" ")
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  }

  function compareEntries(a, b) {
    if (filters.sort === "difficulty") {
      return DIFFICULTY_RANK[a.challenge.difficulty] - DIFFICULTY_RANK[b.challenge.difficulty]
        || a.challenge.rating - b.challenge.rating
        || a.challenge.title.localeCompare(b.challenge.title);
    }

    if (filters.sort === "title") {
      return a.challenge.title.localeCompare(b.challenge.title);
    }

    if (filters.sort === "blocks") {
      return b.metrics.blocks - a.metrics.blocks || a.challenge.title.localeCompare(b.challenge.title);
    }

    if (filters.sort === "queue") {
      return a.metrics.queueLength - b.metrics.queueLength || a.challenge.title.localeCompare(b.challenge.title);
    }

    return a.packIndex - b.packIndex || a.challengeIndex - b.challengeIndex;
  }

  function renderStats(packs, entries, filtered) {
    const validCount = entries.filter((entry) => entry.report.errors.length === 0).length;
    const importText = importedChallenges.length === 0 ? "0 imported" : `${importedChallenges.length} imported`;
    els.libraryStats.textContent = `${entries.length} challenges, ${packs.length} packs, ${validCount} valid, ${importText}`;
    els.collectionSummary.textContent = `${filtered.length} shown from ${entries.length} challenges`;
  }

  function renderChallengeList(entries) {
    if (entries.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No matching challenges";
      els.challengeList.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    entries.forEach((entry) => {
      const item = entry.challenge;
      const card = document.createElement("button");
      card.type = "button";
      card.className = `challenge-card${entry.uid === selectedUid ? " is-selected" : ""}`;
      card.dataset.uid = entry.uid;
      card.setAttribute("aria-pressed", entry.uid === selectedUid ? "true" : "false");

      const preview = document.createElement("div");
      preview.className = "board-preview small";
      preview.setAttribute("aria-hidden", "true");
      renderBoard(preview, item.board);

      const copy = document.createElement("div");
      copy.className = "card-copy";

      const title = document.createElement("div");
      title.className = "card-title";
      title.textContent = item.title;

      const meta = document.createElement("div");
      meta.className = "card-meta";
      meta.textContent = `${entry.pack.title} / ${CATEGORY_LABELS[item.category] || item.category}`;

      const stats = document.createElement("div");
      stats.className = "card-stats";
      stats.textContent = `${entry.metrics.blocks} blocks / ${entry.metrics.queueLength} pieces / ${entry.metrics.objectiveCount} goals`;

      const tagRow = document.createElement("div");
      tagRow.className = "card-tags";
      tagRow.append(createDifficultyPill(item.difficulty));
      item.tags.slice(0, 3).forEach((tag) => {
        const chip = document.createElement("span");
        chip.className = "mini-tag";
        chip.textContent = tag;
        tagRow.append(chip);
      });

      copy.append(title, meta, stats, tagRow);
      card.append(preview, copy);
      fragment.append(card);
    });

    els.challengeList.replaceChildren(fragment);
  }

  function renderSelected(entries) {
    const entry = entries.find((item) => item.uid === selectedUid);
    const hasSelection = Boolean(entry);

    els.shareChallenge.disabled = !hasSelection;
    els.downloadChallenge.disabled = !hasSelection;
    els.copyJson.disabled = !hasSelection;
    els.copyCurrentShare.disabled = !hasSelection;

    if (!hasSelection) {
      els.detailTitle.textContent = "Select a challenge";
      els.detailMeta.textContent = "No challenge selected";
      els.detailBadge.textContent = "Ready";
      els.detailBadge.className = "status-badge";
      els.detailDescription.textContent = "";
      els.challengeHint.textContent = "";
      els.selectedJson.value = "";
      els.shareUrl.value = "";
      els.openEditor.href = "../editor/index.html";
      els.openEditor.setAttribute("aria-disabled", "true");
      renderBoard(els.selectedBoard, createBoard());
      els.queuePreview.replaceChildren();
      els.objectiveList.replaceChildren();
      els.constraintList.replaceChildren();
      els.challengeTags.replaceChildren();
      els.validationList.replaceChildren();
      return;
    }

    const item = entry.challenge;
    const shareUrl = createShareUrl(item);
    els.detailTitle.textContent = item.title;
    els.detailMeta.textContent = `${entry.pack.title} / ${DIFFICULTY_LABELS[item.difficulty]} / ${CATEGORY_LABELS[item.category] || item.category}`;
    els.detailDescription.textContent = item.description;
    els.challengeHint.textContent = item.solutionHint || "No hint supplied.";
    els.selectedJson.value = JSON.stringify(item, null, 2);
    els.shareUrl.value = shareUrl;
    els.openEditor.href = `../editor/index.html#challenge=${encodeShare(item)}`;
    els.openEditor.removeAttribute("aria-disabled");

    renderStatusBadge(els.detailBadge, entry.report);
    renderBoard(els.selectedBoard, item.board);
    renderQueue(item);
    renderObjectives(item);
    renderConstraints(item, entry.metrics);
    renderTags(item);
    renderValidationList(els.validationList, entry.report);
  }

  function renderStatusBadge(badge, report) {
    badge.className = "status-badge";
    if (report.errors.length > 0) {
      badge.classList.add("has-errors");
      badge.textContent = `${report.errors.length} errors`;
      return;
    }
    if (report.warnings.length > 0) {
      badge.classList.add("has-warnings");
      badge.textContent = `${report.warnings.length} warnings`;
      return;
    }
    badge.classList.add("is-valid");
    badge.textContent = "Valid";
  }

  function renderBoard(container, board) {
    const fragment = document.createDocumentFragment();
    for (let y = 0; y < ROWS; y += 1) {
      const row = Array.isArray(board && board[y]) ? board[y] : [];
      for (let x = 0; x < COLS; x += 1) {
        const cell = document.createElement("span");
        cell.className = "board-cell";
        if (isPiece(row[x])) {
          cell.dataset.piece = row[x];
        }
        fragment.append(cell);
      }
    }
    container.replaceChildren(fragment);
  }

  function renderQueue(item) {
    const fragment = document.createDocumentFragment();
    item.queue.forEach((piece, index) => {
      const chip = document.createElement("span");
      chip.className = "piece-chip";
      chip.dataset.piece = piece;
      chip.textContent = piece;
      chip.title = `Queue ${index + 1}`;
      fragment.append(chip);
    });
    els.queuePreview.replaceChildren(fragment);
  }

  function renderObjectives(item) {
    const fragment = document.createDocumentFragment();
    item.objectives.forEach((objective) => {
      const li = document.createElement("li");
      li.textContent = summarizeObjective(objective);
      fragment.append(li);
    });
    els.objectiveList.replaceChildren(fragment);
  }

  function summarizeObjective(objective) {
    if (!objective || typeof objective !== "object") {
      return "Invalid objective";
    }

    if (objective.type === "clearAllBlocks") {
      return "Clear all starting blocks";
    }
    if (objective.type === "clearLinesAtLeast") {
      return `Clear at least ${objective.count} line${objective.count === 1 ? "" : "s"}`;
    }
    if (objective.type === "leaveBlocksAtMost") {
      return `Leave at most ${objective.count} block${objective.count === 1 ? "" : "s"}`;
    }
    if (objective.type === "usePiecesAtMost") {
      return `Use at most ${objective.count} piece${objective.count === 1 ? "" : "s"}`;
    }
    if (objective.type === "endWithNoHoles") {
      return "End with no holes";
    }

    return objective.type || "Unknown objective";
  }

  function renderConstraints(item, metrics) {
    const facts = [
      `${metrics.blocks} starting blocks`,
      `${metrics.holes} starting holes`,
      `${item.queue.length} queued pieces`,
      item.holdAllowed ? `Hold enabled${item.initialHold ? ` with ${item.initialHold} held` : ""}` : "Hold disabled",
      item.gravityMs === null ? "No automatic gravity" : `${item.gravityMs} ms gravity`,
      item.timeLimitMs === null ? "No timer" : `${Math.round(item.timeLimitMs / 1000)} second timer`,
      item.pieceLimit === null ? "No piece limit" : `${item.pieceLimit} piece limit`,
      item.moveLimit === null ? "No move limit" : `${item.moveLimit} move limit`
    ];

    const fragment = document.createDocumentFragment();
    facts.forEach((fact) => {
      const li = document.createElement("li");
      li.textContent = fact;
      fragment.append(li);
    });
    els.constraintList.replaceChildren(fragment);
  }

  function renderTags(item) {
    const fragment = document.createDocumentFragment();
    item.tags.forEach((tag) => {
      const chip = document.createElement("span");
      chip.className = "tag-chip";
      chip.textContent = tag;
      fragment.append(chip);
    });
    els.challengeTags.replaceChildren(fragment);
  }

  function createDifficultyPill(difficulty) {
    const pill = document.createElement("span");
    pill.className = `difficulty-pill difficulty-${difficulty}`;
    pill.textContent = DIFFICULTY_LABELS[difficulty] || difficulty;
    return pill;
  }

  function renderValidationList(container, report) {
    const messages = [
      ...report.errors.map((text) => ({ text, type: "error" })),
      ...report.warnings.map((text) => ({ text, type: "warning" })),
      ...report.info.map((text) => ({ text, type: "ok" }))
    ];
    const fragment = document.createDocumentFragment();
    messages.forEach((message) => {
      const item = document.createElement("li");
      item.className = message.type;
      item.textContent = message.text;
      fragment.append(item);
    });
    container.replaceChildren(fragment);
  }

  function renderLibraryReport(report) {
    els.schemaJson.textContent = JSON.stringify(CHALLENGE_SCHEMA, null, 2);
    renderValidationList(els.libraryReport, report);
  }

  function renderImportStatus() {
    if (importedChallenges.length === 0) {
      setImportStatus("No imported challenges", "");
      return;
    }
    setImportStatus(`${importedChallenges.length} imported challenges stored locally`, "ok");
  }

  function setImportStatus(message, type) {
    els.importStatus.textContent = message;
    els.importStatus.dataset.status = type || "";
  }

  function handleImport() {
    let parsed;
    try {
      parsed = JSON.parse(els.importJson.value);
    } catch (error) {
      setImportStatus(`Import failed: ${error.message}`, "error");
      return;
    }

    const candidates = extractChallengesFromPayload(parsed);
    if (candidates.length === 0) {
      setImportStatus("Import failed: no challenge definitions found.", "error");
      return;
    }

    const accepted = [];
    const rejected = [];
    candidates.forEach((candidate, index) => {
      const normalized = normalizeImportedChallenge(candidate, index);
      const report = validateChallenge(normalized);
      if (report.errors.length > 0) {
        rejected.push(`${normalized.id || `item-${index + 1}`}: ${report.errors[0]}`);
      } else {
        accepted.push(normalized);
      }
    });

    if (accepted.length === 0) {
      setImportStatus(`Import rejected: ${rejected[0] || "no valid challenges"}`, "error");
      return;
    }

    const existing = new Map(importedChallenges.map((item) => [item.id, item]));
    accepted.forEach((item) => existing.set(item.id, item));
    importedChallenges = [...existing.values()].sort((a, b) => a.title.localeCompare(b.title));
    saveImportedChallenges();
    selectedUid = `custom-imports::${accepted[0].id}`;
    els.importJson.value = "";
    renderAll();
    setImportStatus(`${accepted.length} imported, ${rejected.length} rejected`, rejected.length > 0 ? "warning" : "ok");
  }

  function extractChallengesFromPayload(payload) {
    if (!payload || typeof payload !== "object") {
      return [];
    }

    if (payload.kind === CHALLENGE_KIND) {
      return [payload];
    }

    if ((payload.kind === BUNDLE_KIND || payload.kind === PACK_KIND) && Array.isArray(payload.challenges)) {
      return payload.challenges;
    }

    if (Array.isArray(payload.packs)) {
      return payload.packs.flatMap((pack) => (Array.isArray(pack.challenges) ? pack.challenges : []));
    }

    if (Array.isArray(payload)) {
      return payload;
    }

    return [];
  }

  function normalizeImportedChallenge(raw, index) {
    const fallbackId = `imported-${Date.now()}-${index + 1}`;
    const id = isSlug(raw && raw.id) ? raw.id : slugify(raw && raw.title, fallbackId);
    const difficulty = DIFFICULTIES.includes(raw && raw.difficulty) ? raw.difficulty : "medium";
    const category = Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, raw && raw.category) ? raw.category : "custom";
    const board = normalizeBoard(raw && raw.board);
    const queue = Array.isArray(raw && raw.queue) ? raw.queue.filter(isPiece) : ["I"];

    return {
      kind: CHALLENGE_KIND,
      schemaVersion: SCHEMA_VERSION,
      id,
      title: nonEmptyString(raw && raw.title) ? raw.title.trim() : "Imported Challenge",
      author: nonEmptyString(raw && raw.author) ? raw.author.trim() : "Imported",
      difficulty,
      category,
      tags: uniqueStrings(Array.isArray(raw && raw.tags) ? raw.tags : ["imported"]),
      description: nonEmptyString(raw && raw.description) ? raw.description : "Imported challenge definition.",
      solutionHint: nonEmptyString(raw && raw.solutionHint) ? raw.solutionHint : "",
      rating: Number.isFinite(raw && raw.rating) ? raw.rating : DIFFICULTY_RANK[difficulty] + 1,
      estimatedMinutes: Number.isFinite(raw && raw.estimatedMinutes) ? raw.estimatedMinutes : null,
      cols: COLS,
      rows: ROWS,
      board,
      queue: queue.length > 0 ? queue : ["I"],
      holdAllowed: Boolean(raw && raw.holdAllowed),
      initialHold: Boolean(raw && raw.holdAllowed) && isPiece(raw && raw.initialHold) ? raw.initialHold : null,
      gravityMs: normalizeOptionalNumber(raw && raw.gravityMs, 0),
      timeLimitMs: normalizeOptionalNumber(raw && raw.timeLimitMs, 1),
      pieceLimit: normalizeOptionalInteger(raw && raw.pieceLimit, 1),
      moveLimit: normalizeOptionalInteger(raw && raw.moveLimit, 1),
      objectives: normalizeObjectives(raw && raw.objectives)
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

  function normalizeObjectives(rawObjectives) {
    if (!Array.isArray(rawObjectives)) {
      return [{ type: "clearLinesAtLeast", count: 1 }];
    }

    const objectives = rawObjectives.map((objective) => {
      if (!objective || typeof objective !== "object") {
        return null;
      }

      if (objective.type === "clearAllBlocks" || objective.type === "endWithNoHoles") {
        return { type: objective.type };
      }

      if (objective.type === "clearLinesAtLeast" || objective.type === "usePiecesAtMost") {
        return { type: objective.type, count: Math.max(1, Math.floor(Number(objective.count) || 1)) };
      }

      if (objective.type === "leaveBlocksAtMost") {
        return { type: objective.type, count: Math.max(0, Math.floor(Number(objective.count) || 0)) };
      }

      return null;
    }).filter(Boolean);

    return objectives.length > 0 ? objectives : [{ type: "clearLinesAtLeast", count: 1 }];
  }

  function normalizeOptionalNumber(value, min) {
    if (value === null || typeof value === "undefined" || value === "") {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= min ? parsed : null;
  }

  function normalizeOptionalInteger(value, min) {
    const parsed = normalizeOptionalNumber(value, min);
    return parsed === null ? null : Math.floor(parsed);
  }

  function slugify(value, fallback) {
    const slug = String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return slug || fallback;
  }

  function clearImportedChallenges() {
    importedChallenges = [];
    saveImportedChallenges();
    selectedUid = "";
    renderAll();
  }

  function exportEntries(entries, label) {
    if (entries.length === 0) {
      return;
    }

    const bundle = {
      kind: BUNDLE_KIND,
      schemaVersion: SCHEMA_VERSION,
      label,
      exportedAt: new Date().toISOString(),
      count: entries.length,
      challenges: entries.map((entry) => cloneChallenge(entry.challenge))
    };
    downloadJson(bundle, `${slugify(label, "tetris-challenges")}.json`);
  }

  function cloneChallenge(item) {
    return JSON.parse(JSON.stringify(item));
  }

  function downloadSelected() {
    const entry = getEntries().find((item) => item.uid === selectedUid);
    if (!entry) {
      return;
    }
    downloadJson(entry.challenge, `${entry.challenge.id}.json`);
  }

  function downloadJson(value, fileName) {
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function createShareUrl(item) {
    const base = window.location.href.replace(/#.*$/, "");
    return `${base}#${SHARE_HASH_KEY}=${encodeShare(item)}`;
  }

  function copySelectedShare() {
    const entry = getEntries().find((item) => item.uid === selectedUid);
    if (!entry) {
      return;
    }
    const shareUrl = createShareUrl(entry.challenge);
    els.shareUrl.value = shareUrl;
    copyText(shareUrl);
  }

  function copySelectedJson() {
    const entry = getEntries().find((item) => item.uid === selectedUid);
    if (!entry) {
      return;
    }
    copyText(JSON.stringify(entry.challenge, null, 2));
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

  function encodeShare(item) {
    const json = JSON.stringify(item);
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

  function loadFromHash() {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) {
      return;
    }

    const params = new URLSearchParams(hash);
    const encoded = params.get(SHARE_HASH_KEY);
    if (encoded) {
      try {
        const imported = normalizeImportedChallenge(decodeShare(encoded), 0);
        importedChallenges = importedChallenges.filter((item) => item.id !== imported.id);
        importedChallenges.push(imported);
        saveImportedChallenges();
        selectedUid = `custom-imports::${imported.id}`;
        return;
      } catch {
        setImportStatus("Share link could not be decoded.", "error");
      }
    }

    const selectedId = params.get(SELECT_HASH_KEY);
    if (selectedId) {
      const entry = getEntries().find((item) => item.challenge.id === selectedId);
      if (entry) {
        selectedUid = entry.uid;
      }
    }
  }

  function updateHashForSelection(entry) {
    if (!entry) {
      return;
    }
    const url = `${window.location.href.replace(/#.*$/, "")}#${SELECT_HASH_KEY}=${encodeURIComponent(entry.challenge.id)}`;
    history.replaceState(null, "", url);
  }

  function bindEvents() {
    els.searchInput.addEventListener("input", () => {
      filters.search = els.searchInput.value;
      renderAll();
    });

    els.packFilter.addEventListener("change", () => {
      filters.packId = els.packFilter.value;
      renderAll();
    });

    els.sortSelect.addEventListener("change", () => {
      filters.sort = els.sortSelect.value;
      renderAll();
    });

    els.difficultyFilters.addEventListener("change", (event) => {
      const input = event.target.closest("[data-filter-difficulty]");
      if (!input) {
        return;
      }
      toggleSet(filters.difficulties, input.value, input.checked);
      renderAll();
    });

    els.categoryFilters.addEventListener("click", handlePillClick);
    els.tagFilters.addEventListener("click", handlePillClick);

    els.onlyValid.addEventListener("change", () => {
      filters.onlyValid = els.onlyValid.checked;
      renderAll();
    });
    els.needsHold.addEventListener("change", () => {
      filters.needsHold = els.needsHold.checked;
      renderAll();
    });
    els.timedOnly.addEventListener("change", () => {
      filters.timedOnly = els.timedOnly.checked;
      renderAll();
    });
    els.gravityOnly.addEventListener("change", () => {
      filters.gravityOnly = els.gravityOnly.checked;
      renderAll();
    });

    els.resetFilters.addEventListener("click", resetFilters);
    els.importButton.addEventListener("click", handleImport);
    els.clearImports.addEventListener("click", clearImportedChallenges);
    els.exportAll.addEventListener("click", () => exportEntries(getEntries(), "tetris-challenge-library"));
    els.exportFiltered.addEventListener("click", () => exportEntries(visibleEntries, "tetris-filtered-challenges"));
    els.copyCurrentShare.addEventListener("click", copySelectedShare);
    els.shareChallenge.addEventListener("click", copySelectedShare);
    els.downloadChallenge.addEventListener("click", downloadSelected);
    els.copyJson.addEventListener("click", copySelectedJson);

    els.challengeList.addEventListener("click", (event) => {
      const card = event.target.closest("[data-uid]");
      if (!card) {
        return;
      }
      selectedUid = card.dataset.uid;
      const entry = getEntries().find((item) => item.uid === selectedUid);
      updateHashForSelection(entry);
      renderAll();
    });
  }

  function handlePillClick(event) {
    const button = event.target.closest("[data-filter-type]");
    if (!button) {
      return;
    }
    const set = button.dataset.filterType === "category" ? filters.categories : filters.tags;
    const value = button.dataset.filterValue;
    toggleSet(set, value, !set.has(value));
    renderAll();
  }

  function toggleSet(set, value, shouldAdd) {
    if (shouldAdd) {
      set.add(value);
    } else {
      set.delete(value);
    }
  }

  function resetFilters() {
    filters.search = "";
    filters.packId = "all";
    filters.difficulties.clear();
    filters.categories.clear();
    filters.tags.clear();
    filters.onlyValid = false;
    filters.needsHold = false;
    filters.timedOnly = false;
    filters.gravityOnly = false;
    filters.sort = "recommended";

    els.searchInput.value = "";
    els.packFilter.value = "all";
    els.sortSelect.value = "recommended";
    els.onlyValid.checked = false;
    els.needsHold.checked = false;
    els.timedOnly.checked = false;
    els.gravityOnly.checked = false;
    renderAll();
  }

  bindEvents();
  loadFromHash();
  renderAll();
})();
