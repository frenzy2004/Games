(function () {
  "use strict";

  var STORAGE_KEY = "tetris.academy.progress.v1";
  var BOARD_WIDTH = 10;
  var BOARD_HEIGHT = 20;
  var LEVEL_XP = 500;

  var PIECES = {
    I: {
      color: "I",
      rotations: [
        [[0, 1], [1, 1], [2, 1], [3, 1]],
        [[2, 0], [2, 1], [2, 2], [2, 3]],
        [[0, 2], [1, 2], [2, 2], [3, 2]],
        [[1, 0], [1, 1], [1, 2], [1, 3]]
      ]
    },
    O: {
      color: "O",
      rotations: [
        [[1, 0], [2, 0], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [2, 1]]
      ]
    },
    T: {
      color: "T",
      rotations: [
        [[1, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [1, 2]],
        [[1, 0], [0, 1], [1, 1], [1, 2]]
      ]
    },
    S: {
      color: "S",
      rotations: [
        [[1, 0], [2, 0], [0, 1], [1, 1]],
        [[1, 0], [1, 1], [2, 1], [2, 2]],
        [[1, 1], [2, 1], [0, 2], [1, 2]],
        [[0, 0], [0, 1], [1, 1], [1, 2]]
      ]
    },
    Z: {
      color: "Z",
      rotations: [
        [[0, 0], [1, 0], [1, 1], [2, 1]],
        [[2, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [1, 2], [2, 2]],
        [[1, 0], [0, 1], [1, 1], [0, 2]]
      ]
    },
    J: {
      color: "J",
      rotations: [
        [[0, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [2, 2]],
        [[1, 0], [1, 1], [0, 2], [1, 2]]
      ]
    },
    L: {
      color: "L",
      rotations: [
        [[2, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [1, 2], [2, 2]],
        [[0, 1], [1, 1], [2, 1], [0, 2]],
        [[0, 0], [1, 0], [1, 1], [1, 2]]
      ]
    }
  };

  var ACTION_KEYS = {
    ArrowLeft: "Left",
    ArrowRight: "Right",
    ArrowDown: "Soft Drop",
    ArrowUp: "Rotate CW",
    KeyX: "Rotate CW",
    KeyZ: "Rotate CCW",
    Space: "Hard Drop",
    ShiftLeft: "Hold",
    ShiftRight: "Hold",
    KeyC: "Hold",
    Enter: "Submit"
  };

  var KEYBOARD_ACTIONS = [
    { id: "left", label: "Move Left", keys: ["ArrowLeft"], display: ["Left Arrow"] },
    { id: "right", label: "Move Right", keys: ["ArrowRight"], display: ["Right Arrow"] },
    { id: "soft", label: "Soft Drop", keys: ["ArrowDown"], display: ["Down Arrow"] },
    { id: "cw", label: "Rotate CW", keys: ["ArrowUp", "KeyX"], display: ["Up Arrow", "X"] },
    { id: "ccw", label: "Rotate CCW", keys: ["KeyZ"], display: ["Z"] },
    { id: "drop", label: "Hard Drop", keys: ["Space"], display: ["Space"] },
    { id: "hold", label: "Hold", keys: ["ShiftLeft", "ShiftRight", "KeyC"], display: ["Shift", "C"] }
  ];

  var LESSONS = [
    {
      id: "control-map",
      title: "Control Map",
      duration: "8 min",
      xp: 90,
      tags: ["Inputs", "DAS", "Hold"],
      goal: "Build a stable action map before speed work.",
      focus: "The academy treats clean input as the first skill because every later drill measures wasted motion.",
      boardType: "spawn",
      checkpoints: [
        "Separate rotate, hold, movement, soft drop, and hard drop into distinct finger roles.",
        "Use one deliberate tap for one-column corrections instead of repeated emergency taps.",
        "Confirm that hold and hard drop never share a finger conflict during fast placements."
      ],
      drillId: "keyboard-map"
    },
    {
      id: "stack-foundation",
      title: "Stack Foundation",
      duration: "12 min",
      xp: 110,
      tags: ["Flat Stack", "Well", "Skim"],
      goal: "Keep the surface playable while preserving a scoring well.",
      focus: "A strong stack has shallow height changes, accessible notches, and a well that stays open under bad queues.",
      boardType: "well",
      checkpoints: [
        "Prefer placements that reduce cliffs higher than two cells.",
        "Burn single lines before the stack blocks horizontal movement.",
        "Keep the well visible even when no I piece is in the next queue."
      ],
      drillId: "clean-well-builder"
    },
    {
      id: "downstack-reading",
      title: "Downstack Reading",
      duration: "14 min",
      xp: 120,
      tags: ["Garbage", "Holes", "Route"],
      goal: "Find the shortest route from surface to garbage holes.",
      focus: "Downstack speed comes from choosing lanes that expose more than one hole, not from clearing the first available line.",
      boardType: "garbage",
      checkpoints: [
        "Scan bottom-up for connected empty cells before picking a burn.",
        "Avoid covering a clean vertical lane unless it creates an immediate multi-line clear.",
        "When two lanes look equal, choose the one with lower surface risk."
      ],
      drillId: "downstack-scanner"
    },
    {
      id: "finesse-core",
      title: "Finesse Core",
      duration: "15 min",
      xp: 130,
      tags: ["Minimal Inputs", "Rotations", "Placement"],
      goal: "Reduce every placement to rotate, travel, and drop.",
      focus: "The trainer uses a compact modern guideline model: rotate first, travel from spawn column, then hard drop.",
      boardType: "finesse",
      checkpoints: [
        "Pick clockwise or counterclockwise rotation by input count, not habit.",
        "Travel with the fewest horizontal taps from spawn column four.",
        "Treat hard drop as the final confirmation, not a panic input."
      ],
      drillId: "finesse-burst"
    },
    {
      id: "pressure-routine",
      title: "Pressure Routine",
      duration: "10 min",
      xp: 100,
      tags: ["Pace", "Errors", "Recovery"],
      goal: "Convert mistakes into measured recovery instead of reset spirals.",
      focus: "Pressure sets record clean locks, mistakes, Tetrises, and burns so review is about decisions, not memory.",
      boardType: "pressure",
      checkpoints: [
        "Count a clean lock only when it improves surface quality or preserves a plan.",
        "Mark mistakes immediately so the final score reflects decision cost.",
        "Review whether burns lowered danger or only delayed the same problem."
      ],
      drillId: "pressure-pace"
    }
  ];

  var DRILLS = [
    {
      id: "downstack-scanner",
      title: "Downstack Scanner",
      type: "scanner",
      durationMs: 90000,
      xp: 75,
      target: "18 lane reads at 75% accuracy",
      summary: "Read messy garbage and choose the best column to open first.",
      metrics: ["lane accuracy", "adjacent reads", "average response"]
    },
    {
      id: "clean-well-builder",
      title: "Clean Well Builder",
      type: "well",
      durationMs: 90000,
      xp: 70,
      target: "20 well reads with fewer than 5 misses",
      summary: "Identify the column that should stay open for Tetris pressure.",
      metrics: ["well recognition", "miss count", "response speed"]
    },
    {
      id: "finesse-burst",
      title: "Finesse Burst",
      type: "sequence",
      rounds: 18,
      xp: 85,
      target: "18 placements with 80% exact sequences",
      summary: "Execute generated placement sequences with minimal inputs.",
      metrics: ["exact sequences", "wasted inputs", "placement time"]
    },
    {
      id: "pressure-pace",
      title: "Pressure Pace",
      type: "counter",
      durationMs: 120000,
      xp: 65,
      target: "Two-minute set with a 4:1 clean-to-mistake ratio",
      summary: "Score a live practice set by clean locks, mistakes, burns, and Tetrises.",
      metrics: ["clean locks", "mistakes", "burn quality"]
    }
  ];

  var dom = {};
  var progress = loadProgress();
  var state = {
    tab: "lessons",
    selectedLessonId: LESSONS[0].id,
    activeDrillId: DRILLS[0].id,
    activeRun: null,
    tickTimer: null,
    finesse: null,
    keyboard: {
      active: false,
      prompt: null,
      startedAt: 0,
      hits: 0,
      misses: 0,
      timings: [],
      streak: 0,
      log: []
    }
  };

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    cacheDom();
    bindEvents();
    state.finesse = createFinesseChallenge();
    renderAll();
  }

  function cacheDom() {
    dom.tabs = Array.prototype.slice.call(document.querySelectorAll("[data-tab]"));
    dom.panels = Array.prototype.slice.call(document.querySelectorAll("[data-panel]"));
    dom.level = document.getElementById("academy-level");
    dom.xpLabel = document.getElementById("xp-label");
    dom.xpFill = document.getElementById("xp-fill");
    dom.lessonCount = document.getElementById("lesson-count");
    dom.drillCount = document.getElementById("drill-count");
    dom.accuracyRate = document.getElementById("accuracy-rate");
    dom.lessonList = document.getElementById("lesson-list");
    dom.lessonDetail = document.getElementById("lesson-detail");
    dom.drillList = document.getElementById("drill-list");
    dom.drillWorkspace = document.getElementById("drill-workspace");
    dom.finesseTitle = document.getElementById("finesse-title");
    dom.finessePiece = document.getElementById("finesse-piece");
    dom.finesseBoard = document.getElementById("finesse-board");
    dom.finessePrompt = document.getElementById("finesse-prompt");
    dom.finesseInput = document.getElementById("finesse-input");
    dom.finesseResult = document.getElementById("finesse-result");
    dom.finesseAttempts = document.getElementById("finesse-attempts");
    dom.finessePerfect = document.getElementById("finesse-perfect");
    dom.finesseBest = document.getElementById("finesse-best");
    dom.finesseStreak = document.getElementById("finesse-streak");
    dom.keyboardTarget = document.getElementById("keyboard-target");
    dom.keyboardKeys = document.getElementById("keyboard-keys");
    dom.keyboardFeedback = document.getElementById("keyboard-feedback");
    dom.keyboardLog = document.getElementById("keyboard-log");
    dom.keyboardHits = document.getElementById("keyboard-hits");
    dom.keyboardMisses = document.getElementById("keyboard-misses");
    dom.keyboardAverage = document.getElementById("keyboard-average");
    dom.keyboardStreak = document.getElementById("keyboard-streak");
    dom.actionMap = document.getElementById("action-map");
    dom.resultsTable = document.getElementById("results-table");
    dom.resultTotal = document.getElementById("result-total");
    dom.badgeList = document.getElementById("badge-list");
    dom.recentResults = document.getElementById("recent-results");
  }

  function bindEvents() {
    dom.tabs.forEach(function (button) {
      button.addEventListener("click", function () {
        setTab(button.getAttribute("data-tab"));
      });
    });

    dom.lessonList.addEventListener("click", function (event) {
      var card = event.target.closest("[data-lesson-id]");
      if (!card) {
        return;
      }
      state.selectedLessonId = card.getAttribute("data-lesson-id");
      renderLessons();
    });

    dom.lessonDetail.addEventListener("click", function (event) {
      var action = event.target.closest("[data-action]");
      if (!action) {
        return;
      }
      var type = action.getAttribute("data-action");
      if (type === "complete-lesson") {
        completeSelectedLesson();
      }
      if (type === "open-drill") {
        openLessonDrill(action.getAttribute("data-drill-id"));
      }
    });

    dom.drillList.addEventListener("click", function (event) {
      var card = event.target.closest("[data-drill-id]");
      if (!card) {
        return;
      }
      state.activeDrillId = card.getAttribute("data-drill-id");
      renderDrills();
    });

    dom.drillWorkspace.addEventListener("click", function (event) {
      var action = event.target.closest("[data-drill-action]");
      var lane = event.target.closest("[data-lane]");
      if (action) {
        handleDrillAction(action.getAttribute("data-drill-action"));
      }
      if (lane) {
        handleLaneAnswer(Number(lane.getAttribute("data-lane")));
      }
    });

    document.addEventListener("click", function (event) {
      var action = event.target.closest("[data-finesse-action]");
      if (!action) {
        return;
      }
      handleFinesseAction(action.getAttribute("data-finesse-action"));
    });

    document.getElementById("keyboard-start").addEventListener("click", startKeyboardPractice);
    document.getElementById("keyboard-stop").addEventListener("click", function () {
      stopKeyboardPractice(true);
    });
    document.getElementById("export-json").addEventListener("click", exportJson);
    document.getElementById("export-csv").addEventListener("click", exportCsv);
    document.getElementById("copy-summary").addEventListener("click", copySummary);
    document.getElementById("reset-progress").addEventListener("click", resetProgress);

    window.addEventListener("keydown", handleGlobalKeydown);
  }

  function defaultProgress() {
    return {
      version: 1,
      xp: 0,
      completedLessons: {},
      drillResults: [],
      finesse: {
        attempts: 0,
        perfect: 0,
        bestMs: null,
        streak: 0
      },
      keyboard: {
        attempts: 0,
        hits: 0,
        misses: 0,
        bestMs: null,
        streak: 0,
        actionStats: {}
      },
      lastSession: new Date().toISOString()
    };
  }

  function loadProgress() {
    var base = defaultProgress();
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return base;
      }
      var parsed = JSON.parse(raw);
      parsed.completedLessons = parsed.completedLessons || {};
      parsed.drillResults = Array.isArray(parsed.drillResults) ? parsed.drillResults : [];
      parsed.finesse = Object.assign({}, base.finesse, parsed.finesse || {});
      parsed.keyboard = Object.assign({}, base.keyboard, parsed.keyboard || {});
      parsed.keyboard.actionStats = parsed.keyboard.actionStats || {};
      return Object.assign({}, base, parsed);
    } catch (error) {
      console.warn("Unable to load academy progress", error);
      return base;
    }
  }

  function saveProgress() {
    progress.lastSession = new Date().toISOString();
    progress.drillResults = progress.drillResults.slice(-300);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }

  function renderAll() {
    renderTabs();
    renderProgress();
    renderLessons();
    renderDrills();
    renderFinesse();
    renderKeyboard();
    renderResults();
  }

  function setTab(tab) {
    state.tab = tab;
    renderTabs();
    if (tab === "drills") {
      renderDrills();
    }
    if (tab === "finesse") {
      renderFinesse();
    }
    if (tab === "keyboard") {
      renderKeyboard();
    }
    if (tab === "results") {
      renderResults();
    }
  }

  function renderTabs() {
    dom.tabs.forEach(function (button) {
      var selected = button.getAttribute("data-tab") === state.tab;
      button.setAttribute("aria-selected", String(selected));
    });
    dom.panels.forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-panel") !== state.tab;
    });
  }

  function renderProgress() {
    var level = Math.floor(progress.xp / LEVEL_XP) + 1;
    var levelXp = progress.xp % LEVEL_XP;
    var completed = Object.keys(progress.completedLessons).length;
    var resultStats = aggregateAccuracy(progress.drillResults);

    dom.level.textContent = String(level);
    dom.xpLabel.textContent = levelXp + " / " + LEVEL_XP + " XP";
    dom.xpFill.style.width = Math.round((levelXp / LEVEL_XP) * 100) + "%";
    dom.lessonCount.textContent = completed + " / " + LESSONS.length;
    dom.drillCount.textContent = String(progress.drillResults.length);
    dom.accuracyRate.textContent = resultStats.attempts ? Math.round(resultStats.accuracy * 100) + "%" : "--";
  }

  function renderLessons() {
    dom.lessonList.innerHTML = LESSONS.map(function (lesson) {
      var done = Boolean(progress.completedLessons[lesson.id]);
      var selected = lesson.id === state.selectedLessonId;
      return [
        '<button class="select-card" type="button" data-lesson-id="' + escapeHtml(lesson.id) + '" aria-selected="' + selected + '">',
        "<strong>" + escapeHtml(lesson.title) + "</strong>",
        '<span class="meta-row">',
        '<span class="pill ' + (done ? "done" : "") + '">' + (done ? "Completed" : lesson.duration) + "</span>",
        '<span class="pill warn">' + lesson.xp + " XP</span>",
        "</span>",
        '<span class="meta-row">' + lesson.tags.map(tagPill).join("") + "</span>",
        "</button>"
      ].join("");
    }).join("");

    var lesson = findLesson(state.selectedLessonId);
    var completedAt = progress.completedLessons[lesson.id];
    dom.lessonDetail.innerHTML = [
      '<div class="trainer-header">',
      "<div>",
      '<span class="panel-label">Lesson</span>',
      "<h3>" + escapeHtml(lesson.title) + "</h3>",
      "</div>",
      '<div class="button-row">',
      '<button type="button" data-action="open-drill" data-drill-id="' + escapeHtml(lesson.drillId) + '">' + drillButtonLabel(lesson.drillId) + "</button>",
      '<button type="button" data-action="complete-lesson" ' + (completedAt ? "disabled" : "") + ">" + (completedAt ? "Completed" : "Complete") + "</button>",
      "</div>",
      "</div>",
      '<div class="lesson-body">',
      '<div class="copy-stack">',
      '<p><strong>Goal:</strong> ' + escapeHtml(lesson.goal) + "</p>",
      "<p>" + escapeHtml(lesson.focus) + "</p>",
      '<ul class="check-list">' + lesson.checkpoints.map(function (item) {
        return "<li>" + escapeHtml(item) + "</li>";
      }).join("") + "</ul>",
      '<div class="meta-row">' + lesson.tags.map(tagPill).join("") + '<span class="pill warn">' + lesson.xp + " XP</span></div>",
      "</div>",
      "<div>",
      '<span class="panel-label">Pattern</span>',
      '<div id="lesson-board" class="training-board compact-board" aria-label="Lesson pattern preview"></div>',
      "</div>",
      "</div>"
    ].join("");

    renderBoard(document.getElementById("lesson-board"), createLessonBoard(lesson.boardType), {});
  }

  function renderDrills() {
    dom.drillList.innerHTML = DRILLS.map(function (drill) {
      var selected = drill.id === state.activeDrillId;
      var best = bestResultForDrill(drill.id);
      return [
        '<button class="select-card" type="button" data-drill-id="' + escapeHtml(drill.id) + '" aria-selected="' + selected + '">',
        "<strong>" + escapeHtml(drill.title) + "</strong>",
        "<span>" + escapeHtml(drill.summary) + "</span>",
        '<span class="meta-row">',
        '<span class="pill warn">' + drill.xp + " XP</span>",
        '<span class="pill">' + (best ? "Best " + formatAccuracy(best.accuracy) : "No result") + "</span>",
        "</span>",
        "</button>"
      ].join("");
    }).join("");

    var drill = findDrill(state.activeDrillId);
    if (state.activeRun && state.activeRun.drillId === drill.id) {
      renderActiveDrill(drill, state.activeRun);
      return;
    }

    dom.drillWorkspace.innerHTML = [
      '<div class="drill-header">',
      "<div>",
      '<span class="panel-label">Selected Drill</span>',
      "<h3>" + escapeHtml(drill.title) + "</h3>",
      "</div>",
      '<div class="button-row">',
      '<button type="button" data-drill-action="start">Start</button>',
      "</div>",
      "</div>",
      "<p>" + escapeHtml(drill.summary) + "</p>",
      '<div class="prompt-line">' + escapeHtml(drill.target) + "</div>",
      '<div class="meta-row">' + drill.metrics.map(tagPill).join("") + "</div>"
    ].join("");
  }

  function renderActiveDrill(drill, run) {
    var remaining = getRemainingMs(run);
    var progressText = drill.rounds ? run.round + " / " + drill.rounds : formatTime(remaining);
    var metricHtml = [
      '<dl class="stat-list">',
      "<div><dt>Progress</dt><dd>" + escapeHtml(progressText) + "</dd></div>",
      "<div><dt>Points</dt><dd>" + run.points + "</dd></div>",
      "<div><dt>Attempts</dt><dd>" + run.attempts + "</dd></div>",
      "<div><dt>Correct</dt><dd>" + run.correct + "</dd></div>",
      "</dl>"
    ].join("");

    if (run.type === "counter") {
      dom.drillWorkspace.innerHTML = [
        '<div class="drill-header">',
        "<div><span class=\"panel-label\">Active Drill</span><h3>" + escapeHtml(drill.title) + "</h3></div>",
        '<div class="button-row"><button type="button" data-drill-action="finish">Finish &amp; Save</button><button type="button" data-drill-action="cancel">Cancel</button></div>',
        "</div>",
        '<div class="drill-main-grid">',
        '<div class="stat-panel">' + metricHtml + "</div>",
        "<div>",
        '<div class="counter-grid">',
        '<button type="button" data-drill-action="clean">Clean Lock</button>',
        '<button type="button" data-drill-action="mistake">Mistake</button>',
        '<button type="button" data-drill-action="tetris">Blocks</button>',
        '<button type="button" data-drill-action="burn">Useful Burn</button>',
        "</div>",
        '<ol class="event-log">' + recentRunEvents(run).map(eventLine).join("") + "</ol>",
        "</div>",
        "</div>"
      ].join("");
      return;
    }

    var boardId = "drill-board";
    var prompt = run.current || {};
    var laneButtons = run.type === "scanner" || run.type === "well"
      ? '<div class="lane-grid">' + range(1, 10).map(function (lane) {
          return '<button type="button" data-lane="' + lane + '">' + lane + "</button>";
        }).join("") + "</div>"
      : "";
    var sequencePanel = run.type === "sequence"
      ? [
          '<div><span class="panel-label">Input Trail</span><div class="chip-row">' + run.input.map(inputChip).join("") + "</div></div>",
          '<div class="prompt-line">Finish each sequence with Hard Drop.</div>'
        ].join("")
      : '<div class="prompt-line">' + escapeHtml(prompt.text || "") + "</div>";

    dom.drillWorkspace.innerHTML = [
      '<div class="drill-header">',
      "<div><span class=\"panel-label\">Active Drill</span><h3>" + escapeHtml(drill.title) + "</h3></div>",
      '<div class="button-row"><button type="button" data-drill-action="finish">Finish &amp; Save</button><button type="button" data-drill-action="cancel">Cancel</button></div>',
      "</div>",
      '<div class="drill-main-grid">',
      "<div>",
      '<span class="panel-label">Board</span>',
      '<div id="' + boardId + '" class="training-board compact-board" aria-label="Active drill board"></div>',
      laneButtons,
      "</div>",
      '<div class="stat-panel">' + metricHtml + sequencePanel + '<ol class="event-log">' + recentRunEvents(run).map(eventLine).join("") + "</ol></div>",
      "</div>"
    ].join("");

    renderBoard(document.getElementById(boardId), prompt.board || emptyBoard(), prompt.options || {});
  }

  function renderFinesse() {
    var challenge = state.finesse || createFinesseChallenge();
    state.finesse = challenge;
    dom.finesseTitle.textContent = challenge.piece + " to column " + (challenge.column + 1) + ", rotation " + rotationLabel(challenge.rotation);
    renderPiece(dom.finessePiece, challenge.piece, challenge.rotation);
    renderBoard(dom.finesseBoard, challenge.board, {});
    dom.finessePrompt.textContent = challenge.revealed
      ? "Expected: " + challenge.expected.join(" -> ")
      : "Enter the placement sequence. Hard Drop scores the attempt.";
    dom.finesseInput.innerHTML = challenge.input.map(inputChip).join("") || '<span class="chip">Waiting</span>';

    if (challenge.lastResult) {
      dom.finesseResult.hidden = false;
      dom.finesseResult.className = "result-callout " + (challenge.lastResult.perfect ? "success" : "fail");
      dom.finesseResult.textContent = challenge.lastResult.message;
    } else {
      dom.finesseResult.hidden = true;
    }

    dom.finesseAttempts.textContent = String(progress.finesse.attempts);
    dom.finessePerfect.textContent = String(progress.finesse.perfect);
    dom.finesseBest.textContent = progress.finesse.bestMs == null ? "--" : Math.round(progress.finesse.bestMs) + " ms";
    dom.finesseStreak.textContent = String(progress.finesse.streak);
  }

  function renderKeyboard() {
    var keyboard = state.keyboard;
    var prompt = keyboard.prompt;
    dom.keyboardTarget.textContent = prompt ? prompt.label : "Idle";
    dom.keyboardKeys.innerHTML = prompt
      ? prompt.display.map(function (label) { return '<span class="keycap">' + escapeHtml(label) + "</span>"; }).join("")
      : '<span class="keycap">Start</span>';
    dom.keyboardFeedback.textContent = keyboard.active
      ? "Active set: " + (keyboard.hits + keyboard.misses) + " inputs"
      : "No active keyboard set.";
    dom.keyboardFeedback.className = "result-callout " + (keyboard.active ? "" : "muted-callout");
    dom.keyboardHits.textContent = String(keyboard.hits);
    dom.keyboardMisses.textContent = String(keyboard.misses);
    dom.keyboardAverage.textContent = keyboard.timings.length ? Math.round(avg(keyboard.timings)) + " ms" : "--";
    dom.keyboardStreak.textContent = String(keyboard.streak);
    dom.keyboardLog.innerHTML = keyboard.log.slice(-12).reverse().map(function (item) {
      return "<li>" + escapeHtml(item) + "</li>";
    }).join("") || '<li>No inputs recorded.</li>';
    dom.actionMap.innerHTML = KEYBOARD_ACTIONS.map(function (action) {
      var stats = progress.keyboard.actionStats[action.id] || { hits: 0, misses: 0 };
      var attempts = stats.hits + stats.misses;
      var rate = attempts ? Math.round((stats.hits / attempts) * 100) + "%" : "--";
      return '<span class="badge">' + escapeHtml(action.label) + " " + rate + "</span>";
    }).join("");
  }

  function renderResults() {
    var rows = progress.drillResults.slice().reverse();
    dom.resultTotal.textContent = rows.length + " saved results";
    dom.resultsTable.innerHTML = rows.length ? rows.map(function (result) {
      return [
        "<tr>",
        "<td>" + escapeHtml(formatDate(result.completedAt || result.startedAt)) + "</td>",
        "<td>" + escapeHtml(result.title || result.drillId || result.type) + "</td>",
        "<td>" + escapeHtml(String(result.points == null ? "--" : result.points)) + "</td>",
        "<td>" + escapeHtml(formatAccuracy(result.accuracy)) + "</td>",
        "<td>" + escapeHtml(String(result.awardedXp || 0)) + "</td>",
        "</tr>"
      ].join("");
    }).join("") : '<tr><td colspan="5">No saved results.</td></tr>';

    dom.badgeList.innerHTML = computeBadges().map(function (badge) {
      return '<span class="badge ' + (badge.active ? "active" : "") + '">' + escapeHtml(badge.label) + "</span>";
    }).join("");

    dom.recentResults.innerHTML = rows.slice(0, 8).map(function (result) {
      return "<li>" + escapeHtml(formatDate(result.completedAt || result.startedAt)) + " - " + escapeHtml(result.title || result.type) + " - " + escapeHtml(formatAccuracy(result.accuracy)) + "</li>";
    }).join("") || '<li>No recent results.</li>';
  }

  function completeSelectedLesson() {
    var lesson = findLesson(state.selectedLessonId);
    if (progress.completedLessons[lesson.id]) {
      return;
    }
    progress.completedLessons[lesson.id] = new Date().toISOString();
    progress.xp += lesson.xp;
    progress.drillResults.push({
      id: uid(),
      type: "lesson",
      drillId: lesson.id,
      title: lesson.title,
      startedAt: progress.completedLessons[lesson.id],
      completedAt: progress.completedLessons[lesson.id],
      durationMs: 0,
      attempts: 1,
      correct: 1,
      mistakes: 0,
      accuracy: 1,
      points: lesson.xp,
      awardedXp: lesson.xp
    });
    saveProgress();
    renderAll();
  }

  function openLessonDrill(drillId) {
    if (drillId === "keyboard-map") {
      setTab("keyboard");
      return;
    }
    state.activeDrillId = drillId;
    setTab("drills");
  }

  function handleDrillAction(action) {
    var drill = findDrill(state.activeDrillId);
    if (action === "start") {
      startDrill(drill);
      return;
    }
    if (!state.activeRun) {
      return;
    }
    if (action === "finish") {
      endDrill("finished");
      return;
    }
    if (action === "cancel") {
      cancelDrill();
      return;
    }
    if (state.activeRun.type === "counter") {
      recordCounterAction(action);
    }
  }

  function startDrill(drill) {
    cancelTimer();
    var now = performance.now();
    state.activeRun = {
      id: uid(),
      drillId: drill.id,
      title: drill.title,
      type: drill.type,
      startedAt: now,
      startedIso: new Date().toISOString(),
      durationMs: drill.durationMs || 0,
      endsAt: drill.durationMs ? now + drill.durationMs : null,
      round: 0,
      rounds: drill.rounds || 0,
      attempts: 0,
      correct: 0,
      mistakes: 0,
      adjacent: 0,
      points: 0,
      clean: 0,
      tetris: 0,
      burns: 0,
      current: null,
      input: [],
      responseStart: now,
      events: []
    };

    if (drill.type !== "counter") {
      nextDrillPrompt();
    }

    if (drill.durationMs) {
      state.tickTimer = window.setInterval(function () {
        if (state.activeRun && getRemainingMs(state.activeRun) <= 0) {
          endDrill("time");
        } else if (state.tab === "drills") {
          renderDrills();
        }
      }, 250);
    }
    renderDrills();
  }

  function nextDrillPrompt() {
    var run = state.activeRun;
    if (!run) {
      return;
    }
    if (run.rounds && run.round >= run.rounds) {
      endDrill("complete");
      return;
    }
    run.round += 1;
    run.input = [];
    run.responseStart = performance.now();
    if (run.type === "scanner") {
      run.current = createScannerPrompt();
    } else if (run.type === "well") {
      run.current = createWellPrompt();
    } else if (run.type === "sequence") {
      run.current = createSequencePrompt();
    }
  }

  function handleLaneAnswer(lane) {
    var run = state.activeRun;
    if (!run || (run.type !== "scanner" && run.type !== "well") || !run.current) {
      return;
    }
    var expected = run.current.expectedLane;
    var responseMs = performance.now() - run.responseStart;
    var distance = Math.abs(lane - expected);
    var correct = distance === 0;
    var adjacent = distance === 1;
    run.attempts += 1;
    run.correct += correct ? 1 : 0;
    run.adjacent += adjacent ? 1 : 0;
    run.mistakes += correct ? 0 : 1;
    run.points += correct ? 100 : adjacent ? 45 : 0;
    run.events.push({
      label: "Lane " + lane + " vs " + expected,
      result: correct ? "correct" : adjacent ? "adjacent" : "miss",
      responseMs: responseMs
    });
    nextDrillPrompt();
    renderDrills();
  }

  function recordCounterAction(action) {
    var run = state.activeRun;
    if (!run) {
      return;
    }
    var points = 0;
    var label = "";
    if (action === "clean") {
      run.clean += 1;
      run.correct += 1;
      run.attempts += 1;
      points = 35;
      label = "Clean lock";
    } else if (action === "mistake") {
      run.mistakes += 1;
      run.attempts += 1;
      points = -45;
      label = "Mistake";
    } else if (action === "tetris") {
      run.tetris += 1;
      run.correct += 1;
      run.attempts += 1;
      points = 160;
      label = "Tetris";
    } else if (action === "burn") {
      run.burns += 1;
      run.correct += 1;
      run.attempts += 1;
      points = 20;
      label = "Useful burn";
    }
    run.points = Math.max(0, run.points + points);
    run.events.push({ label: label, result: points >= 0 ? "gain" : "cost", responseMs: performance.now() - run.startedAt });
    renderDrills();
  }

  function handleDrillSequenceKey(action) {
    var run = state.activeRun;
    if (!run || run.type !== "sequence" || !run.current) {
      return false;
    }
    if (action === "Submit") {
      scoreSequenceRun();
      return true;
    }
    run.input.push(action);
    if (action === "Hard Drop") {
      scoreSequenceRun();
    } else {
      renderDrills();
    }
    return true;
  }

  function scoreSequenceRun() {
    var run = state.activeRun;
    if (!run || !run.current) {
      return;
    }
    var responseMs = performance.now() - run.responseStart;
    var comparison = compareSequences(run.current.expected, run.input);
    run.attempts += 1;
    run.correct += comparison.perfect ? 1 : 0;
    run.mistakes += comparison.perfect ? 0 : 1;
    run.points += Math.max(0, 120 - comparison.errors * 25 - comparison.wasted * 8 - Math.floor(responseMs / 1200));
    run.events.push({
      label: comparison.perfect ? "Exact sequence" : comparison.errors + " errors, " + comparison.wasted + " wasted",
      result: comparison.perfect ? "correct" : "miss",
      responseMs: responseMs
    });
    nextDrillPrompt();
    renderDrills();
  }

  function endDrill(reason) {
    var run = state.activeRun;
    if (!run) {
      return;
    }
    cancelTimer();
    var drill = findDrill(run.drillId);
    var durationMs = performance.now() - run.startedAt;
    var accuracy = run.attempts ? run.correct / run.attempts : 0;
    var quality = reason === "cancelled" ? 0 : clamp(accuracy, 0.2, 1);
    if (run.type === "counter" && run.attempts) {
      quality = clamp((run.correct - run.mistakes * 0.7) / Math.max(1, run.attempts), 0.15, 1);
    }
    var awardedXp = reason === "cancelled" || run.attempts === 0 ? 0 : Math.round(drill.xp * quality);
    var result = {
      id: run.id,
      type: "drill",
      drillId: drill.id,
      title: drill.title,
      startedAt: run.startedIso,
      completedAt: new Date().toISOString(),
      durationMs: Math.round(durationMs),
      attempts: run.attempts,
      correct: run.correct,
      mistakes: run.mistakes,
      adjacent: run.adjacent,
      accuracy: accuracy,
      points: run.points,
      awardedXp: awardedXp,
      reason: reason,
      events: run.events.slice(-80)
    };
    progress.xp += awardedXp;
    if (reason !== "cancelled") {
      progress.drillResults.push(result);
      saveProgress();
    }
    state.activeRun = null;
    renderAll();
  }

  function cancelDrill() {
    if (!state.activeRun) {
      return;
    }
    cancelTimer();
    state.activeRun = null;
    renderDrills();
  }

  function cancelTimer() {
    if (state.tickTimer) {
      window.clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
  }

  function createFinesseChallenge() {
    var piece = randomPiece();
    var rotation = piece === "O" ? 0 : randomInt(0, 3);
    var bounds = getBounds(PIECES[piece].rotations[rotation]);
    var width = bounds.maxX - bounds.minX + 1;
    var column = randomInt(0, BOARD_WIDTH - width);
    var board = emptyBoard();
    var targetY = BOARD_HEIGHT - (bounds.maxY - bounds.minY + 1);
    PIECES[piece].rotations[rotation].forEach(function (cell) {
      var x = column + cell[0] - bounds.minX;
      var y = targetY + cell[1] - bounds.minY;
      if (board[y] && x >= 0 && x < BOARD_WIDTH) {
        board[y][x] = "target";
      }
    });
    return {
      piece: piece,
      rotation: rotation,
      column: column,
      expected: getFinesseSequence(piece, column, rotation),
      board: board,
      input: [],
      startedAt: performance.now(),
      revealed: false,
      scored: false,
      lastResult: null
    };
  }

  function handleFinesseAction(action) {
    if (action === "new") {
      state.finesse = createFinesseChallenge();
    } else if (action === "clear") {
      state.finesse.input = [];
      state.finesse.lastResult = null;
      state.finesse.scored = false;
      state.finesse.startedAt = performance.now();
    } else if (action === "reveal") {
      state.finesse.revealed = true;
    }
    renderFinesse();
  }

  function handleFinesseKey(action) {
    var challenge = state.finesse;
    if (!challenge) {
      return false;
    }
    if (challenge.scored) {
      return false;
    }
    if (action === "Submit") {
      scoreFinesse();
      return true;
    }
    challenge.input.push(action);
    if (action === "Hard Drop") {
      scoreFinesse();
    } else {
      renderFinesse();
    }
    return true;
  }

  function scoreFinesse() {
    var challenge = state.finesse;
    if (!challenge || challenge.scored) {
      return;
    }
    challenge.scored = true;
    var responseMs = performance.now() - challenge.startedAt;
    var comparison = compareSequences(challenge.expected, challenge.input);
    var perfect = comparison.perfect;
    var points = Math.max(0, 100 - comparison.errors * 25 - comparison.wasted * 8 - Math.floor(responseMs / 1500));
    progress.finesse.attempts += 1;
    progress.finesse.perfect += perfect ? 1 : 0;
    progress.finesse.streak = perfect ? progress.finesse.streak + 1 : 0;
    progress.finesse.bestMs = progress.finesse.bestMs == null ? responseMs : Math.min(progress.finesse.bestMs, responseMs);
    progress.xp += perfect ? 12 : 4;
    progress.drillResults.push({
      id: uid(),
      type: "finesse",
      drillId: "finesse-trainer",
      title: "Finesse Trainer",
      startedAt: new Date(Date.now() - responseMs).toISOString(),
      completedAt: new Date().toISOString(),
      durationMs: Math.round(responseMs),
      attempts: 1,
      correct: perfect ? 1 : 0,
      mistakes: perfect ? 0 : 1,
      accuracy: perfect ? 1 : 0,
      points: points,
      awardedXp: perfect ? 12 : 4,
      expected: challenge.expected,
      input: challenge.input.slice(),
      piece: challenge.piece,
      column: challenge.column,
      rotation: challenge.rotation
    });
    challenge.lastResult = {
      perfect: perfect,
      message: perfect
        ? "Perfect in " + Math.round(responseMs) + " ms. +" + (perfect ? 12 : 4) + " XP"
        : comparison.errors + " sequence errors, " + comparison.wasted + " wasted inputs. Expected " + challenge.expected.join(" -> ")
    };
    saveProgress();
    renderAll();
  }

  function startKeyboardPractice() {
    state.keyboard = {
      active: true,
      prompt: randomKeyboardPrompt(),
      startedAt: performance.now(),
      hits: 0,
      misses: 0,
      timings: [],
      streak: 0,
      log: []
    };
    state.keyboard.promptStartedAt = performance.now();
    renderKeyboard();
  }

  function stopKeyboardPractice(save) {
    var keyboard = state.keyboard;
    if (!keyboard.active) {
      return;
    }
    var attempts = keyboard.hits + keyboard.misses;
    if (save && attempts) {
      var accuracy = keyboard.hits / attempts;
      var awardedXp = Math.round(55 * clamp(accuracy, 0.2, 1));
      progress.keyboard.attempts += attempts;
      progress.keyboard.hits += keyboard.hits;
      progress.keyboard.misses += keyboard.misses;
      progress.keyboard.streak = Math.max(progress.keyboard.streak, keyboard.streak);
      if (keyboard.timings.length) {
        var best = Math.min.apply(null, keyboard.timings);
        progress.keyboard.bestMs = progress.keyboard.bestMs == null ? best : Math.min(progress.keyboard.bestMs, best);
      }
      progress.xp += awardedXp;
      progress.drillResults.push({
        id: uid(),
        type: "keyboard",
        drillId: "keyboard-map",
        title: "Keyboard Practice",
        startedAt: new Date(Date.now() - (performance.now() - keyboard.startedAt)).toISOString(),
        completedAt: new Date().toISOString(),
        durationMs: Math.round(performance.now() - keyboard.startedAt),
        attempts: attempts,
        correct: keyboard.hits,
        mistakes: keyboard.misses,
        accuracy: accuracy,
        points: Math.round(accuracy * 1000),
        awardedXp: awardedXp,
        averageMs: keyboard.timings.length ? Math.round(avg(keyboard.timings)) : null
      });
      saveProgress();
    }
    keyboard.active = false;
    keyboard.prompt = null;
    renderAll();
  }

  function handleKeyboardKey(event) {
    var keyboard = state.keyboard;
    if (!keyboard.active || !keyboard.prompt) {
      return false;
    }
    var prompt = keyboard.prompt;
    var elapsed = performance.now() - keyboard.promptStartedAt;
    var hit = prompt.keys.indexOf(event.code) !== -1;
    var stats = progress.keyboard.actionStats[prompt.id] || { hits: 0, misses: 0 };
    if (hit) {
      keyboard.hits += 1;
      keyboard.timings.push(elapsed);
      keyboard.streak += 1;
      stats.hits += 1;
      keyboard.log.push(prompt.label + " hit in " + Math.round(elapsed) + " ms");
    } else {
      keyboard.misses += 1;
      keyboard.streak = 0;
      stats.misses += 1;
      keyboard.log.push("Missed " + prompt.label + " with " + readableKey(event));
    }
    progress.keyboard.actionStats[prompt.id] = stats;
    keyboard.prompt = randomKeyboardPrompt(prompt.id);
    keyboard.promptStartedAt = performance.now();
    renderKeyboard();
    return true;
  }

  function handleGlobalKeydown(event) {
    var action = ACTION_KEYS[event.code];
    var handled = false;

    if (state.tab === "drills" && state.activeRun) {
      if ((state.activeRun.type === "scanner" || state.activeRun.type === "well") && /^[0-9]$/.test(event.key)) {
        handleLaneAnswer(event.key === "0" ? 10 : Number(event.key));
        handled = true;
      } else if (action) {
        handled = handleDrillSequenceKey(action);
      }
    } else if (state.tab === "finesse" && action) {
      handled = handleFinesseKey(action);
    } else if (state.tab === "keyboard") {
      handled = handleKeyboardKey(event);
    }

    if (handled) {
      event.preventDefault();
    }
  }

  function createScannerPrompt() {
    var board = emptyBoard();
    var rows = randomInt(8, 13);
    var seam = randomInt(0, BOARD_WIDTH - 1);
    for (var y = BOARD_HEIGHT - rows; y < BOARD_HEIGHT; y += 1) {
      var hole = clamp(seam + randomInt(-1, 1), 0, BOARD_WIDTH - 1);
      for (var x = 0; x < BOARD_WIDTH; x += 1) {
        if (x !== hole && Math.random() > 0.12) {
          board[y][x] = "G";
        }
      }
    }
    addSurfaceNoise(board, randomInt(4, 9));
    var expected = findBestDownstackLane(board) + 1;
    return {
      text: "Choose the column that opens the deepest connected garbage route.",
      board: board,
      expectedLane: expected,
      options: {}
    };
  }

  function createWellPrompt() {
    var board = emptyBoard();
    var well = Math.random() > 0.5 ? 0 : BOARD_WIDTH - 1;
    var height = randomInt(8, 14);
    for (var y = BOARD_HEIGHT - height; y < BOARD_HEIGHT; y += 1) {
      for (var x = 0; x < BOARD_WIDTH; x += 1) {
        if (x !== well && Math.random() > 0.08) {
          board[y][x] = pick(["J", "L", "T", "S", "Z", "O"]);
        }
      }
    }
    addSurfaceNoise(board, randomInt(2, 6));
    return {
      text: "Choose the column that should stay open as the scoring well.",
      board: board,
      expectedLane: well + 1,
      options: {}
    };
  }

  function createSequencePrompt() {
    var challenge = createFinesseChallenge();
    return {
      text: challenge.piece + " to column " + (challenge.column + 1),
      board: challenge.board,
      expected: challenge.expected,
      piece: challenge.piece,
      rotation: challenge.rotation,
      column: challenge.column,
      options: {}
    };
  }

  function createLessonBoard(type) {
    if (type === "spawn") {
      var spawn = emptyBoard();
      placeCells(spawn, "T", [[4, 1], [3, 2], [4, 2], [5, 2]]);
      placeCells(spawn, "target", [[3, 17], [4, 17], [5, 17], [4, 18]]);
      return spawn;
    }
    if (type === "well") {
      var well = emptyBoard();
      for (var y = 11; y < BOARD_HEIGHT; y += 1) {
        for (var x = 0; x < BOARD_WIDTH - 1; x += 1) {
          if (!(y === 12 && x === 3) && !(y === 15 && x === 6)) {
            well[y][x] = pick(["J", "L", "O", "S", "T"]);
          }
        }
      }
      return well;
    }
    if (type === "garbage") {
      return createScannerPrompt().board;
    }
    if (type === "finesse") {
      return createFinesseChallenge().board;
    }
    var pressure = emptyBoard();
    for (var row = 13; row < BOARD_HEIGHT; row += 1) {
      for (var col = 0; col < BOARD_WIDTH; col += 1) {
        if (Math.random() > 0.18) {
          pressure[row][col] = pick(["G", "J", "L", "T"]);
        }
      }
    }
    return pressure;
  }

  function emptyBoard() {
    return range(0, BOARD_HEIGHT - 1).map(function () {
      return range(0, BOARD_WIDTH - 1).map(function () {
        return null;
      });
    });
  }

  function renderBoard(target, board) {
    if (!target) {
      return;
    }
    var html = [];
    for (var y = 0; y < BOARD_HEIGHT; y += 1) {
      for (var x = 0; x < BOARD_WIDTH; x += 1) {
        var cell = board[y][x];
        var classes = ["cell"];
        if (cell) {
          classes.push("filled");
          classes.push(cell);
        }
        html.push('<span class="' + classes.join(" ") + '"></span>');
      }
    }
    target.innerHTML = html.join("");
  }

  function renderPiece(target, piece, rotation) {
    var cells = PIECES[piece].rotations[rotation];
    var map = {};
    cells.forEach(function (cell) {
      map[cell[0] + "," + cell[1]] = true;
    });
    var html = [];
    for (var y = 0; y < 4; y += 1) {
      for (var x = 0; x < 4; x += 1) {
        html.push('<span class="cell ' + (map[x + "," + y] ? "filled " + piece : "") + '"></span>');
      }
    }
    target.innerHTML = html.join("");
  }

  function placeCells(board, type, cells) {
    cells.forEach(function (cell) {
      if (board[cell[1]] && cell[0] >= 0 && cell[0] < BOARD_WIDTH) {
        board[cell[1]][cell[0]] = type;
      }
    });
  }

  function addSurfaceNoise(board, count) {
    for (var i = 0; i < count; i += 1) {
      var x = randomInt(0, BOARD_WIDTH - 1);
      var y = randomInt(9, 15);
      board[y][x] = pick(["G", "J", "L", "T"]);
    }
  }

  function findBestDownstackLane(board) {
    var best = 0;
    var bestScore = -Infinity;
    for (var x = 0; x < BOARD_WIDTH; x += 1) {
      var holes = 0;
      var blockers = 0;
      var firstHole = null;
      for (var y = BOARD_HEIGHT - 1; y >= 0; y -= 1) {
        if (!board[y][x]) {
          holes += y > 8 ? 1 : 0;
          if (firstHole == null) {
            firstHole = y;
          }
        } else if (firstHole != null) {
          blockers += 1;
        }
      }
      var neighborOpen = 0;
      for (var yy = BOARD_HEIGHT - 8; yy < BOARD_HEIGHT; yy += 1) {
        if (x > 0 && !board[yy][x - 1]) {
          neighborOpen += 0.4;
        }
        if (x < BOARD_WIDTH - 1 && !board[yy][x + 1]) {
          neighborOpen += 0.4;
        }
      }
      var score = holes * 4 + neighborOpen - blockers * 1.7 - Math.abs(x - 4.5) * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = x;
      }
    }
    return best;
  }

  function getFinesseSequence(piece, column, rotation) {
    var sequence = [];
    if (piece !== "O") {
      if (rotation === 1) {
        sequence.push("Rotate CW");
      } else if (rotation === 2) {
        sequence.push("Rotate CW", "Rotate CW");
      } else if (rotation === 3) {
        sequence.push("Rotate CCW");
      }
    }
    var dx = column - 3;
    var action = dx < 0 ? "Left" : "Right";
    for (var i = 0; i < Math.abs(dx); i += 1) {
      sequence.push(action);
    }
    sequence.push("Hard Drop");
    return sequence;
  }

  function compareSequences(expected, actual) {
    var errors = 0;
    var max = Math.max(expected.length, actual.length);
    for (var i = 0; i < max; i += 1) {
      if (expected[i] !== actual[i]) {
        errors += 1;
      }
    }
    return {
      errors: errors,
      wasted: Math.max(0, actual.length - expected.length),
      perfect: errors === 0 && expected.length === actual.length
    };
  }

  function getBounds(cells) {
    return cells.reduce(function (bounds, cell) {
      return {
        minX: Math.min(bounds.minX, cell[0]),
        maxX: Math.max(bounds.maxX, cell[0]),
        minY: Math.min(bounds.minY, cell[1]),
        maxY: Math.max(bounds.maxY, cell[1])
      };
    }, { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
  }

  function getRemainingMs(run) {
    if (!run.endsAt) {
      return 0;
    }
    return Math.max(0, run.endsAt - performance.now());
  }

  function recentRunEvents(run) {
    return run.events.slice(-8).reverse();
  }

  function eventLine(event) {
    return "<li>" + escapeHtml(event.label) + " <span class=\"pill\">" + escapeHtml(event.result) + "</span> <span class=\"pill\">" + Math.round(event.responseMs) + " ms</span></li>";
  }

  function inputChip(action) {
    return '<span class="chip">' + escapeHtml(action) + "</span>";
  }

  function tagPill(label) {
    return '<span class="pill">' + escapeHtml(label) + "</span>";
  }

  function drillButtonLabel(drillId) {
    return drillId === "keyboard-map" ? "Keyboard" : "Open Drill";
  }

  function findLesson(id) {
    return LESSONS.filter(function (lesson) { return lesson.id === id; })[0] || LESSONS[0];
  }

  function findDrill(id) {
    return DRILLS.filter(function (drill) { return drill.id === id; })[0] || DRILLS[0];
  }

  function bestResultForDrill(id) {
    var results = progress.drillResults.filter(function (result) {
      return result.drillId === id && typeof result.accuracy === "number";
    });
    return results.sort(function (a, b) {
      return (b.accuracy || 0) - (a.accuracy || 0) || (b.points || 0) - (a.points || 0);
    })[0] || null;
  }

  function aggregateAccuracy(results) {
    return results.reduce(function (acc, result) {
      if (result.attempts) {
        acc.correct += result.correct || 0;
        acc.attempts += result.attempts || 0;
      }
      acc.accuracy = acc.attempts ? acc.correct / acc.attempts : 0;
      return acc;
    }, { correct: 0, attempts: 0, accuracy: 0 });
  }

  function computeBadges() {
    var stats = aggregateAccuracy(progress.drillResults);
    return [
      { label: "First Lesson", active: Object.keys(progress.completedLessons).length > 0 },
      { label: "Full Curriculum", active: Object.keys(progress.completedLessons).length === LESSONS.length },
      { label: "Finesse 10", active: progress.finesse.perfect >= 10 },
      { label: "Keyboard 90", active: progress.keyboard.attempts >= 20 && progress.keyboard.hits / Math.max(1, progress.keyboard.attempts) >= 0.9 },
      { label: "Drill Ledger", active: progress.drillResults.length >= 10 },
      { label: "Accuracy 80", active: stats.attempts >= 30 && stats.accuracy >= 0.8 }
    ];
  }

  function exportJson() {
    var payload = {
      app: "tetris-training-academy",
      exportedAt: new Date().toISOString(),
      progress: progress
    };
    downloadBlob("tetris-academy-results.json", JSON.stringify(payload, null, 2), "application/json");
  }

  function exportCsv() {
    var header = ["id", "completedAt", "type", "drillId", "title", "durationMs", "attempts", "correct", "mistakes", "accuracy", "points", "awardedXp"];
    var rows = progress.drillResults.map(function (result) {
      return header.map(function (key) {
        return csvEscape(result[key] == null ? "" : result[key]);
      }).join(",");
    });
    downloadBlob("tetris-academy-results.csv", header.join(",") + "\n" + rows.join("\n"), "text/csv");
  }

  function copySummary() {
    var stats = aggregateAccuracy(progress.drillResults);
    var text = [
      "Blocks Training Academy",
      "XP: " + progress.xp,
      "Lessons: " + Object.keys(progress.completedLessons).length + "/" + LESSONS.length,
      "Results: " + progress.drillResults.length,
      "Accuracy: " + (stats.attempts ? Math.round(stats.accuracy * 100) + "%" : "--")
    ].join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
    }
  }

  function resetProgress() {
    if (!window.confirm("Reset academy progress and local drill results?")) {
      return;
    }
    progress = defaultProgress();
    saveProgress();
    renderAll();
  }

  function downloadBlob(filename, content, type) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 0);
  }

  function csvEscape(value) {
    var text = String(value);
    if (/[",\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function randomKeyboardPrompt(previousId) {
    var pool = KEYBOARD_ACTIONS.filter(function (action) {
      return action.id !== previousId;
    });
    return pick(pool);
  }

  function readableKey(event) {
    if (event.code === "Space") {
      return "Space";
    }
    return event.key || event.code;
  }

  function rotationLabel(rotation) {
    return ["spawn", "CW", "180", "CCW"][rotation] || "spawn";
  }

  function randomPiece() {
    return pick(Object.keys(PIECES));
  }

  function pick(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function range(start, end) {
    var values = [];
    for (var value = start; value <= end; value += 1) {
      values.push(value);
    }
    return values;
  }

  function avg(values) {
    if (!values.length) {
      return 0;
    }
    return values.reduce(function (sum, value) { return sum + value; }, 0) / values.length;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function formatTime(ms) {
    var total = Math.ceil(ms / 1000);
    var minutes = Math.floor(total / 60);
    var seconds = total % 60;
    return minutes + ":" + String(seconds).padStart(2, "0");
  }

  function formatAccuracy(value) {
    if (typeof value !== "number" || Number.isNaN(value)) {
      return "--";
    }
    return Math.round(value * 100) + "%";
  }

  function formatDate(value) {
    if (!value) {
      return "--";
    }
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "--";
    }
    return date.toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  }

  function uid() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
})();
