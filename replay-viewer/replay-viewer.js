(function () {
  "use strict";

  const Replay = window.TetrisReplay;
  const COLS = 10;
  const ROWS = 20;

  const COLORS = {
    I: ["#31c7d5", "#75edf5", "#117f8c"],
    J: ["#5078f2", "#8aa6ff", "#2440a8"],
    L: ["#f2994a", "#ffc173", "#a35416"],
    O: ["#f7d44a", "#ffea83", "#a98010"],
    S: ["#4ecb71", "#87ed9b", "#1d7d3b"],
    T: ["#a46cf5", "#c9a4ff", "#6337a8"],
    Z: ["#f05d5e", "#ff9290", "#a51f28"],
    X: ["#8f9aab", "#c2cad8", "#505b6b"]
  };

  const dom = {
    loadStatus: document.querySelector("#load-status"),
    dropZone: document.querySelector("#drop-zone"),
    loadSample: document.querySelector("#load-sample"),
    primaryFile: document.querySelector("#primary-file"),
    compareFile: document.querySelector("#compare-file"),
    compareToggle: document.querySelector("#compare-toggle"),
    boardCanvas: document.querySelector("#board-canvas"),
    compareCanvas: document.querySelector("#compare-canvas"),
    compareBoardWrap: document.querySelector("#compare-board-wrap"),
    snapshotLabel: document.querySelector("#snapshot-label"),
    primaryCaption: document.querySelector("#primary-caption"),
    compareCaption: document.querySelector("#compare-caption"),
    frameValue: document.querySelector("#frame-value"),
    timeValue: document.querySelector("#time-value"),
    durationValue: document.querySelector("#duration-value"),
    inputCountValue: document.querySelector("#input-count-value"),
    snapshotCountValue: document.querySelector("#snapshot-count-value"),
    integrityValue: document.querySelector("#integrity-value"),
    timelineNote: document.querySelector("#timeline-note"),
    speedSelect: document.querySelector("#speed-select"),
    firstFrame: document.querySelector("#first-frame"),
    stepBack: document.querySelector("#step-back"),
    playToggle: document.querySelector("#play-toggle"),
    stepForward: document.querySelector("#step-forward"),
    lastFrame: document.querySelector("#last-frame"),
    frameRange: document.querySelector("#frame-range"),
    timelineTrack: document.querySelector("#timeline-track"),
    nearestSnapshot: document.querySelector("#nearest-snapshot"),
    snapshotHashStatus: document.querySelector("#snapshot-hash-status"),
    currentPiece: document.querySelector("#current-piece"),
    queueValue: document.querySelector("#queue-value"),
    resultValue: document.querySelector("#result-value"),
    inputList: document.querySelector("#input-list"),
    stateJson: document.querySelector("#state-json"),
    hashGrid: document.querySelector("#hash-grid"),
    comparisonSummary: document.querySelector("#comparison-summary")
  };

  const state = {
    primary: null,
    primaryName: "",
    primaryValidation: null,
    primaryPlayback: null,
    compare: null,
    compareName: "",
    compareValidation: null,
    comparePlayback: null,
    compareMode: false,
    currentFrame: 0,
    playing: false,
    speed: 1,
    rafId: 0,
    lastTick: 0,
    frameRemainderMs: 0
  };

  function init() {
    bindEvents();
    drawBoard(dom.boardCanvas, null);
    drawBoard(dom.compareCanvas, null);

    if (!Replay) {
      setStatus("Replay system failed to load. Check ../replay-system.js.", "bad");
      setControlsEnabled(false);
      return;
    }

    renderAll();
  }

  function bindEvents() {
    dom.loadSample.addEventListener("click", loadSampleReplay);
    dom.primaryFile.addEventListener("change", (event) => loadFileInput(event, "primary"));
    dom.compareFile.addEventListener("change", (event) => loadFileInput(event, "compare"));
    dom.compareToggle.addEventListener("change", () => {
      state.compareMode = dom.compareToggle.checked && Boolean(state.compare);
      renderAll();
    });

    dom.firstFrame.addEventListener("click", () => seekFrame(0));
    dom.stepBack.addEventListener("click", () => stepFrame(-1));
    dom.playToggle.addEventListener("click", togglePlayback);
    dom.stepForward.addEventListener("click", () => stepFrame(1));
    dom.lastFrame.addEventListener("click", () => seekFrame(getDuration(state.primary)));
    dom.frameRange.addEventListener("input", () => seekFrame(Number(dom.frameRange.value)));
    dom.speedSelect.addEventListener("change", () => {
      state.speed = Number(dom.speedSelect.value);
      if (state.primaryPlayback) {
        state.primaryPlayback.setSpeed(state.speed);
      }
    });

    dom.dropZone.addEventListener("dragenter", markDragTarget);
    dom.dropZone.addEventListener("dragover", markDragTarget);
    dom.dropZone.addEventListener("dragleave", clearDragTarget);
    dom.dropZone.addEventListener("drop", handleDrop);

    document.addEventListener("keydown", (event) => {
      const tagName = event.target && event.target.tagName;
      if (tagName === "INPUT" || tagName === "SELECT" || tagName === "TEXTAREA") {
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        togglePlayback();
      }

      if (event.code === "ArrowLeft") {
        event.preventDefault();
        stepFrame(-1);
      }

      if (event.code === "ArrowRight") {
        event.preventDefault();
        stepFrame(1);
      }
    });
  }

  function setStatus(message, tone) {
    dom.loadStatus.textContent = message;
    dom.loadStatus.dataset.tone = tone || "neutral";
  }

  function markDragTarget(event) {
    event.preventDefault();
    dom.dropZone.classList.add("is-dragging");
  }

  function clearDragTarget(event) {
    event.preventDefault();
    dom.dropZone.classList.remove("is-dragging");
  }

  function handleDrop(event) {
    event.preventDefault();
    dom.dropZone.classList.remove("is-dragging");
    const files = Array.from(event.dataTransfer.files || []).filter((file) => {
      return file.type === "application/json" || file.name.toLowerCase().endsWith(".json");
    });

    if (files.length === 0) {
      setStatus("No JSON replay files were dropped.", "warn");
      return;
    }

    loadFile(files[0], "primary");
    if (files[1]) {
      loadFile(files[1], "compare");
    }
  }

  function loadFileInput(event, slot) {
    const file = event.target.files && event.target.files[0];
    if (file) {
      loadFile(file, slot);
    }
    event.target.value = "";
  }

  async function loadFile(file, slot) {
    try {
      const text = await file.text();
      loadReplayText(text, slot, file.name);
    } catch (error) {
      setStatus(`Could not read ${file.name}: ${error.message}`, "bad");
    }
  }

  async function loadSampleReplay() {
    try {
      const response = await fetch("sample-replay.json", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      loadReplayText(await response.text(), "primary", "sample-replay.json");
    } catch (error) {
      loadReplayObject(createSampleReplay(), "primary", "generated sample");
      setStatus("Loaded generated sample replay. Host this folder to fetch sample-replay.json directly.", "warn");
    }
  }

  function loadReplayText(text, slot, name) {
    try {
      loadReplayObject(JSON.parse(text), slot, name);
    } catch (error) {
      setStatus(`Could not parse ${name}: ${error.message}`, "bad");
    }
  }

  function loadReplayObject(source, slot, name) {
    const analyzed = analyzeReplay(source);

    if (slot === "primary") {
      stopPlayback();
      state.primary = analyzed.replay;
      state.primaryName = name;
      state.primaryValidation = analyzed.validation;
      state.primaryPlayback = createPlayback(analyzed.replay);
      state.currentFrame = clampFrame(state.currentFrame, state.primary);
      seekFrame(0, { silent: true });
    } else {
      state.compare = analyzed.replay;
      state.compareName = name;
      state.compareValidation = analyzed.validation;
      state.comparePlayback = createPlayback(analyzed.replay);
      state.compareMode = true;
      dom.compareToggle.checked = true;
    }

    dom.compareToggle.disabled = !state.compare;
    setStatus(formatLoadStatus(slot, name, analyzed.validation), analyzed.validation.ok ? "ok" : "warn");
    renderAll();
  }

  function analyzeReplay(source) {
    const raw = cloneJson(source);
    const validation = {
      ok: false,
      importError: "",
      integrity: null,
      snapshotHashes: {
        checked: 0,
        missingState: 0,
        mismatches: 0
      }
    };

    let replay = raw;
    try {
      replay = Replay.importReplay(raw);
      validation.ok = true;
    } catch (error) {
      validation.importError = error.message;
    }

    validation.integrity = analyzeIntegrity(replay);
    validation.snapshotHashes = analyzeSnapshotHashes(replay);
    return { replay, validation };
  }

  function analyzeIntegrity(replay) {
    const result = {
      available: Boolean(replay && replay.integrity),
      computable: false,
      ok: false,
      rows: [],
      error: ""
    };

    try {
      const computed = Replay.computeIntegrity(replay);
      result.computable = true;
      ["inputHash", "snapshotHash", "replayHash"].forEach((key) => {
        const declared = replay.integrity && replay.integrity[key] ? replay.integrity[key] : "";
        result.rows.push({
          key,
          label: labelForHashKey(key),
          declared,
          computed: computed[key],
          ok: declared.length > 0 && declared === computed[key]
        });
      });
      result.ok = result.available && result.rows.every((row) => row.ok);
    } catch (error) {
      result.error = error.message;
    }

    return result;
  }

  function analyzeSnapshotHashes(replay) {
    const summary = {
      checked: 0,
      missingState: 0,
      mismatches: 0
    };

    getSnapshots(replay).forEach((snapshot) => {
      if (!snapshot || !snapshot.s) {
        summary.missingState += 1;
        return;
      }

      summary.checked += 1;
      if (Replay.hashValue(snapshot.s) !== snapshot.h) {
        summary.mismatches += 1;
      }
    });

    return summary;
  }

  function createPlayback(replay) {
    try {
      return new Replay.ReplayPlayback(replay);
    } catch (error) {
      return null;
    }
  }

  function formatLoadStatus(slot, name, validation) {
    const label = slot === "primary" ? "Primary" : "Comparison";
    if (validation.ok) {
      return `${label} loaded: ${name}. Replay import and integrity checks passed.`;
    }

    return `${label} loaded for inspection: ${name}. ${validation.importError || "Replay validation reported warnings."}`;
  }

  function togglePlayback() {
    if (!state.primary) {
      return;
    }

    if (state.playing) {
      stopPlayback();
      renderAll();
      return;
    }

    if (state.currentFrame >= getDuration(state.primary)) {
      seekFrame(0, { silent: true });
    }

    state.playing = true;
    state.lastTick = performance.now();
    state.frameRemainderMs = 0;
    if (state.primaryPlayback) {
      state.primaryPlayback.play();
    }
    state.rafId = requestAnimationFrame(playbackTick);
    renderAll();
  }

  function stopPlayback() {
    state.playing = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    if (state.primaryPlayback) {
      state.primaryPlayback.pause();
    }
  }

  function playbackTick(now) {
    if (!state.playing || !state.primary) {
      return;
    }

    const frameMs = getFrameMs(state.primary);
    const elapsed = Math.max(0, now - state.lastTick);
    state.lastTick = now;
    state.frameRemainderMs += elapsed * state.speed;

    const framesToAdvance = Math.floor(state.frameRemainderMs / frameMs);
    if (framesToAdvance > 0) {
      state.frameRemainderMs -= framesToAdvance * frameMs;
      seekFrame(state.currentFrame + framesToAdvance, { silent: true });
    }

    if (state.currentFrame >= getDuration(state.primary)) {
      stopPlayback();
      renderAll();
      return;
    }

    state.rafId = requestAnimationFrame(playbackTick);
  }

  function stepFrame(delta) {
    if (!state.primary) {
      return;
    }
    seekFrame(state.currentFrame + delta);
  }

  function seekFrame(frame, options) {
    const nextFrame = clampFrame(frame, state.primary);
    state.currentFrame = nextFrame;
    if (state.primaryPlayback) {
      state.primaryPlayback.seek(nextFrame);
    }
    if (state.comparePlayback) {
      state.comparePlayback.seek(clampFrame(nextFrame, state.compare));
    }
    renderAll();

    if (!options || !options.silent) {
      dom.frameRange.focus({ preventScroll: true });
    }
  }

  function renderAll() {
    renderControls();
    renderSummary();
    renderTimeline();
    renderBoards();
    renderInspector();
    renderHashes();
    renderComparison();
  }

  function renderControls() {
    const hasReplay = Boolean(state.primary);
    setControlsEnabled(hasReplay);
    dom.playToggle.textContent = state.playing ? "Pause" : "Play";
    dom.frameRange.max = String(getDuration(state.primary));
    dom.frameRange.value = String(clampFrame(state.currentFrame, state.primary));
    dom.compareToggle.disabled = !state.compare;
    dom.compareToggle.checked = state.compareMode && Boolean(state.compare);
    dom.compareBoardWrap.hidden = !(state.compareMode && state.compare);
  }

  function setControlsEnabled(enabled) {
    [
      dom.firstFrame,
      dom.stepBack,
      dom.playToggle,
      dom.stepForward,
      dom.lastFrame,
      dom.frameRange,
      dom.speedSelect
    ].forEach((control) => {
      control.disabled = !enabled;
    });
  }

  function renderSummary() {
    const replay = state.primary;
    const duration = getDuration(replay);
    const frame = clampFrame(state.currentFrame, replay);
    const snapshots = getSnapshots(replay);
    const inputs = getInputs(replay);
    const validation = state.primaryValidation;

    dom.frameValue.textContent = String(frame);
    dom.timeValue.textContent = replay ? formatFrameTime(frame, replay) : "0.00s";
    dom.durationValue.textContent = replay ? `${duration}f` : "0";
    dom.inputCountValue.textContent = replay ? String(inputs.length) : "0";
    dom.snapshotCountValue.textContent = replay ? String(snapshots.length) : "0";
    dom.integrityValue.textContent = validation ? integrityLabel(validation) : "None";
    dom.primaryCaption.textContent = state.primaryName ? `Primary: ${state.primaryName}` : "Primary";
    dom.compareCaption.textContent = state.compareName ? `Comparison: ${state.compareName}` : "Comparison";
  }

  function renderTimeline() {
    const replay = state.primary;
    dom.timelineTrack.textContent = "";

    if (!replay) {
      dom.timelineNote.textContent = "Snapshot and input markers appear after import.";
      return;
    }

    const duration = Math.max(1, getDuration(replay));
    const snapshots = sampleFrames(getSnapshots(replay).map((snapshot) => snapshot.f), 220);
    const inputFrames = sampleFrames(uniqueFrames(getInputs(replay).map((input) => input.f)), 260);

    snapshots.forEach((frame) => addTimelineMarker(frame, duration, "snapshot"));
    inputFrames.forEach((frame) => addTimelineMarker(frame, duration, "input"));

    dom.timelineNote.textContent = `${snapshots.length} snapshot markers, ${inputFrames.length} input markers shown.`;
  }

  function addTimelineMarker(frame, duration, type) {
    const marker = document.createElement("span");
    marker.className = `timeline-marker ${type}`;
    marker.style.left = `${Math.max(0, Math.min(100, (frame / duration) * 100))}%`;
    marker.title = `${type} f${frame}`;
    dom.timelineTrack.append(marker);
  }

  function renderBoards() {
    const primarySnapshot = findNearestSnapshot(state.primary, state.currentFrame);
    const compareSnapshot = findNearestSnapshot(state.compare, clampFrame(state.currentFrame, state.compare));
    const diffMap = state.compareMode && state.compare ? createDiffMap(primarySnapshot, compareSnapshot) : null;

    drawBoard(dom.boardCanvas, primarySnapshot, {
      diffMap,
      frame: state.currentFrame
    });
    drawBoard(dom.compareCanvas, compareSnapshot, {
      frame: clampFrame(state.currentFrame, state.compare)
    });

    if (!state.primary) {
      dom.snapshotLabel.textContent = "No replay loaded";
    } else if (!primarySnapshot) {
      dom.snapshotLabel.textContent = `Frame ${state.currentFrame}: no snapshot state`;
    } else {
      const exact = primarySnapshot.f === state.currentFrame ? "exact" : "nearest";
      dom.snapshotLabel.textContent = `Frame ${state.currentFrame}: ${exact} snapshot f${primarySnapshot.f}`;
    }
  }

  function renderInspector() {
    const replay = state.primary;
    const frame = clampFrame(state.currentFrame, replay);
    const snapshot = findNearestSnapshot(replay, frame);
    const exactSnapshot = findExactSnapshot(replay, frame);
    const inputsAtFrame = getInputs(replay).filter((input) => input.f === frame);
    const stateBody = snapshot && snapshot.s ? snapshot.s : null;

    dom.nearestSnapshot.textContent = snapshot ? formatSnapshotLabel(snapshot, frame) : "None";
    dom.snapshotHashStatus.textContent = formatSnapshotHashStatus(exactSnapshot);
    dom.currentPiece.textContent = stateBody && stateBody.current ? formatPiece(stateBody.current) : "None";
    dom.queueValue.textContent = stateBody && Array.isArray(stateBody.queue) && stateBody.queue.length > 0
      ? stateBody.queue.join(", ")
      : "None";
    dom.resultValue.textContent = replay && replay.result ? formatResult(replay.result) : "None";

    dom.inputList.textContent = "";
    if (inputsAtFrame.length === 0) {
      const item = document.createElement("li");
      item.textContent = "No inputs";
      dom.inputList.append(item);
    } else {
      inputsAtFrame.forEach((input) => {
        const item = document.createElement("li");
        item.textContent = input.p === undefined ? input.a : `${input.a} ${JSON.stringify(input.p)}`;
        dom.inputList.append(item);
      });
    }

    dom.stateJson.textContent = stateBody ? truncateText(JSON.stringify(stateBody, null, 2), 10000) : "No state loaded.";
  }

  function renderHashes() {
    dom.hashGrid.textContent = "";

    if (!state.primary || !state.primaryValidation) {
      addHashItem("Import", "warn", ["No primary replay loaded."]);
      return;
    }

    const validation = state.primaryValidation;
    addHashItem(
      "Import",
      validation.ok ? "ok" : "bad",
      [validation.ok ? "Replay.importReplay accepted the file." : validation.importError]
    );

    if (!validation.integrity.available) {
      addHashItem("Integrity block", "warn", ["No replay.integrity block was found."]);
    }

    if (validation.integrity.error) {
      addHashItem("Integrity compute", "bad", [validation.integrity.error]);
    } else {
      validation.integrity.rows.forEach((row) => {
        addHashItem(row.label, row.ok ? "ok" : "bad", [
          `Declared: ${row.declared || "missing"}`,
          `Computed: ${row.computed}`
        ]);
      });
    }

    const snapshotSummary = validation.snapshotHashes;
    const snapshotTone = snapshotSummary.mismatches > 0 ? "bad" : "ok";
    addHashItem("Snapshot states", snapshotTone, [
      `${snapshotSummary.checked} checked`,
      `${snapshotSummary.mismatches} mismatches`,
      `${snapshotSummary.missingState} hash-only snapshots`
    ]);
  }

  function addHashItem(label, tone, lines) {
    const item = document.createElement("div");
    item.className = "hash-item";

    const labelEl = document.createElement("div");
    labelEl.className = "hash-label";
    labelEl.textContent = label;

    const badge = document.createElement("span");
    badge.className = `badge ${tone}`;
    badge.textContent = badgeText(tone);

    const value = document.createElement("div");
    value.className = "hash-value";
    value.textContent = lines.filter(Boolean).join("\n");

    item.append(labelEl, badge, value);
    dom.hashGrid.append(item);
  }

  function renderComparison() {
    dom.comparisonSummary.textContent = "";

    if (!state.compare) {
      dom.comparisonSummary.textContent = "Load a comparison replay to compare timeline, hashes, inputs, and board state at the selected frame.";
      return;
    }

    const primary = state.primary;
    const compare = state.compare;
    const frame = clampFrame(state.currentFrame, primary);
    const compareFrame = clampFrame(frame, compare);
    const primarySnapshot = findNearestSnapshot(primary, frame);
    const compareSnapshot = findNearestSnapshot(compare, compareFrame);
    const diffMap = createDiffMap(primarySnapshot, compareSnapshot);
    const cellDiffs = diffMap ? diffMap.flat().filter(Boolean).length : 0;
    const primaryInputs = getInputs(primary).filter((input) => input.f === frame).map((input) => input.a);
    const compareInputs = getInputs(compare).filter((input) => input.f === compareFrame).map((input) => input.a);

    addComparisonRow("Duration", compareNumber(getDuration(primary), getDuration(compare), "f"), getDuration(primary) === getDuration(compare) ? "ok" : "warn");
    addComparisonRow("Seed", compareText(primary && primary.seed, compare && compare.seed), primary && compare && primary.seed === compare.seed ? "ok" : "warn");
    addComparisonRow("Input hash", compareHash(primary, compare, "inputHash"), hashMatch(primary, compare, "inputHash") ? "ok" : "bad");
    addComparisonRow("Snapshot hash", compareHash(primary, compare, "snapshotHash"), hashMatch(primary, compare, "snapshotHash") ? "ok" : "bad");
    addComparisonRow("Frame inputs", `${primaryInputs.join(", ") || "none"} / ${compareInputs.join(", ") || "none"}`, arraysEqual(primaryInputs, compareInputs) ? "ok" : "warn");
    addComparisonRow("Snapshot frame", `${snapshotFrame(primarySnapshot)} / ${snapshotFrame(compareSnapshot)}`, primarySnapshot && compareSnapshot && primarySnapshot.f === compareSnapshot.f ? "ok" : "warn");
    addComparisonRow("Board cells", `${cellDiffs} differences`, cellDiffs === 0 ? "ok" : "warn");
  }

  function addComparisonRow(label, value, tone) {
    const row = document.createElement("div");
    row.className = "comparison-row";

    const labelEl = document.createElement("div");
    labelEl.className = "comparison-label";
    labelEl.textContent = label;

    const badge = document.createElement("span");
    badge.className = `badge ${tone}`;
    badge.textContent = badgeText(tone);

    const valueEl = document.createElement("div");
    valueEl.className = "comparison-value";
    valueEl.textContent = value;

    row.append(labelEl, badge, valueEl);
    dom.comparisonSummary.append(row);
  }

  function drawBoard(canvas, snapshot, options) {
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    const cellWidth = width / COLS;
    const cellHeight = height / ROWS;
    const drawOptions = options || {};

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#11151b";
    ctx.fillRect(0, 0, width, height);
    drawGrid(ctx, cellWidth, cellHeight);

    if (!snapshot || !snapshot.s) {
      drawCanvasMessage(ctx, width, height, "No snapshot");
      return;
    }

    const cells = snapshotToCells(snapshot);
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (cells[y][x]) {
          drawBlock(ctx, x, y, cells[y][x], cellWidth, cellHeight);
        }
      }
    }

    if (drawOptions.diffMap) {
      drawDiffOverlay(ctx, drawOptions.diffMap, cellWidth, cellHeight);
    }

    drawGrid(ctx, cellWidth, cellHeight, true);
    drawFrameBadge(ctx, snapshot.f, drawOptions.frame);
  }

  function drawGrid(ctx, cellWidth, cellHeight, bright) {
    ctx.save();
    ctx.strokeStyle = bright ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.055)";
    ctx.lineWidth = 1;

    for (let x = 0; x <= COLS; x += 1) {
      const px = Math.round(x * cellWidth) + 0.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, ROWS * cellHeight);
      ctx.stroke();
    }

    for (let y = 0; y <= ROWS; y += 1) {
      const py = Math.round(y * cellHeight) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(COLS * cellWidth, py);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBlock(ctx, x, y, type, cellWidth, cellHeight) {
    const palette = COLORS[type] || COLORS.X;
    const left = x * cellWidth;
    const top = y * cellHeight;
    const inset = 2;

    ctx.fillStyle = palette[0];
    ctx.fillRect(left + inset, top + inset, cellWidth - inset * 2, cellHeight - inset * 2);

    ctx.fillStyle = palette[1];
    ctx.fillRect(left + inset, top + inset, cellWidth - inset * 2, Math.max(3, cellHeight * 0.18));

    ctx.fillStyle = palette[2];
    ctx.fillRect(left + inset, top + cellHeight - Math.max(5, cellHeight * 0.18) - inset, cellWidth - inset * 2, Math.max(3, cellHeight * 0.18));
  }

  function drawDiffOverlay(ctx, diffMap, cellWidth, cellHeight) {
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ff6868";
    diffMap.forEach((row, y) => {
      row.forEach((changed, x) => {
        if (changed) {
          ctx.strokeRect(x * cellWidth + 3.5, y * cellHeight + 3.5, cellWidth - 7, cellHeight - 7);
        }
      });
    });
    ctx.restore();
  }

  function drawCanvasMessage(ctx, width, height, message) {
    ctx.save();
    ctx.fillStyle = "#a7afbd";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(message, width / 2, height / 2);
    ctx.restore();
  }

  function drawFrameBadge(ctx, snapshotFrame, selectedFrame) {
    const text = selectedFrame === snapshotFrame ? `f${snapshotFrame}` : `f${selectedFrame} from f${snapshotFrame}`;
    ctx.save();
    ctx.font = "800 13px system-ui, sans-serif";
    const width = Math.ceil(ctx.measureText(text).width) + 18;
    ctx.fillStyle = "rgba(13, 16, 22, 0.78)";
    ctx.fillRect(8, 8, width, 28);
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.strokeRect(8.5, 8.5, width, 28);
    ctx.fillStyle = "#f4f0e8";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 17, 22);
    ctx.restore();
  }

  function createDiffMap(leftSnapshot, rightSnapshot) {
    if (!leftSnapshot || !rightSnapshot || !leftSnapshot.s || !rightSnapshot.s) {
      return null;
    }

    const left = snapshotToCells(leftSnapshot);
    const right = snapshotToCells(rightSnapshot);
    return left.map((row, y) => row.map((value, x) => value !== right[y][x]));
  }

  function snapshotToCells(snapshot) {
    const cells = createEmptyBoard();
    const stateBody = snapshot && snapshot.s ? snapshot.s : {};
    const board = Array.isArray(stateBody.board) ? stateBody.board : [];

    for (let y = 0; y < ROWS; y += 1) {
      const row = Array.isArray(board[y]) ? board[y] : [];
      for (let x = 0; x < COLS; x += 1) {
        cells[y][x] = resolveCellType(row[x], null);
      }
    }

    if (stateBody.current && Array.isArray(stateBody.current.matrix)) {
      const piece = stateBody.current;
      piece.matrix.forEach((row, y) => {
        if (!Array.isArray(row)) {
          return;
        }
        row.forEach((value, x) => {
          if (!value) {
            return;
          }
          const boardX = Number(piece.x || 0) + x;
          const boardY = Number(piece.y || 0) + y;
          if (boardX >= 0 && boardX < COLS && boardY >= 0 && boardY < ROWS) {
            cells[boardY][boardX] = resolveCellType(value, piece.type);
          }
        });
      });
    }

    return cells;
  }

  function resolveCellType(value, fallback) {
    if (value === null || value === undefined || value === false || value === 0 || value === "") {
      return null;
    }

    if (typeof value === "string") {
      return COLORS[value] ? value : "X";
    }

    if (typeof value === "object") {
      return resolveCellType(value.type || value.value || fallback, fallback);
    }

    return COLORS[fallback] ? fallback : "X";
  }

  function createEmptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function findNearestSnapshot(replay, frame) {
    const snapshots = getSnapshots(replay);
    let nearest = null;
    snapshots.forEach((snapshot) => {
      if (snapshot.f <= frame) {
        nearest = snapshot;
      }
    });
    return nearest || snapshots[0] || null;
  }

  function findExactSnapshot(replay, frame) {
    return getSnapshots(replay).find((snapshot) => snapshot.f === frame) || null;
  }

  function getSnapshots(replay) {
    return replay && Array.isArray(replay.snapshots) ? replay.snapshots.slice().sort((a, b) => a.f - b.f) : [];
  }

  function getInputs(replay) {
    return replay && Array.isArray(replay.inputs) ? replay.inputs.slice().sort((a, b) => a.f - b.f) : [];
  }

  function getDuration(replay) {
    return replay && Number.isInteger(replay.durationFrames) ? replay.durationFrames : 0;
  }

  function getFrameMs(replay) {
    return replay && Number.isFinite(replay.frameMs) && replay.frameMs > 0 ? replay.frameMs : Replay.DEFAULT_FRAME_MS;
  }

  function clampFrame(frame, replay) {
    const duration = getDuration(replay);
    if (!Number.isFinite(frame)) {
      return 0;
    }
    return Math.max(0, Math.min(duration, Math.floor(frame)));
  }

  function formatFrameTime(frame, replay) {
    const totalSeconds = (frame * getFrameMs(replay)) / 1000;
    if (totalSeconds < 60) {
      return `${totalSeconds.toFixed(2)}s`;
    }
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds - minutes * 60;
    return `${minutes}:${seconds.toFixed(2).padStart(5, "0")}`;
  }

  function formatSnapshotLabel(snapshot, frame) {
    if (!snapshot) {
      return "None";
    }
    return snapshot.f === frame ? `f${snapshot.f} exact` : `f${snapshot.f} nearest previous`;
  }

  function formatSnapshotHashStatus(snapshot) {
    if (!snapshot) {
      return "No exact snapshot at this frame";
    }

    if (!snapshot.s) {
      return `${snapshot.h} (hash only)`;
    }

    const actual = Replay.hashValue(snapshot.s);
    return actual === snapshot.h ? `${snapshot.h} (valid)` : `${snapshot.h} expected, ${actual} actual`;
  }

  function formatPiece(piece) {
    const matrix = Array.isArray(piece.matrix) ? `${piece.matrix[0] ? piece.matrix[0].length : 0}x${piece.matrix.length}` : "unknown";
    return `${piece.type || "?"} at ${piece.x || 0},${piece.y || 0} (${matrix})`;
  }

  function formatResult(result) {
    return [
      `score ${Number(result.score || 0).toLocaleString()}`,
      `lines ${Number(result.lines || 0).toLocaleString()}`,
      `level ${Number(result.level || 0).toLocaleString()}`
    ].join(", ");
  }

  function integrityLabel(validation) {
    if (!validation.integrity.available) {
      return "Missing";
    }
    if (validation.integrity.ok) {
      return "Valid";
    }
    return "Mismatch";
  }

  function labelForHashKey(key) {
    if (key === "inputHash") {
      return "Input hash";
    }
    if (key === "snapshotHash") {
      return "Snapshot hash";
    }
    return "Replay hash";
  }

  function badgeText(tone) {
    if (tone === "ok") {
      return "OK";
    }
    if (tone === "bad") {
      return "Fail";
    }
    return "Check";
  }

  function truncateText(text, maxLength) {
    if (text.length <= maxLength) {
      return text;
    }
    return `${text.slice(0, maxLength)}\n... truncated ...`;
  }

  function uniqueFrames(frames) {
    return Array.from(new Set(frames.filter(Number.isFinite))).sort((a, b) => a - b);
  }

  function sampleFrames(frames, limit) {
    const unique = uniqueFrames(frames);
    if (unique.length <= limit) {
      return unique;
    }
    const step = Math.ceil(unique.length / limit);
    return unique.filter((_, index) => index % step === 0);
  }

  function compareNumber(left, right, suffix) {
    const delta = right - left;
    if (delta === 0) {
      return `${left}${suffix} / ${right}${suffix}`;
    }
    return `${left}${suffix} / ${right}${suffix} (${delta > 0 ? "+" : ""}${delta}${suffix})`;
  }

  function compareText(left, right) {
    return `${left || "missing"} / ${right || "missing"}`;
  }

  function compareHash(left, right, key) {
    return `${computedHash(left, key) || "missing"} / ${computedHash(right, key) || "missing"}`;
  }

  function computedHash(replay, key) {
    if (!replay) {
      return "";
    }
    try {
      return Replay.computeIntegrity(replay)[key];
    } catch (error) {
      return "";
    }
  }

  function hashMatch(left, right, key) {
    const leftHash = computedHash(left, key);
    const rightHash = computedHash(right, key);
    return leftHash.length > 0 && leftHash === rightHash;
  }

  function snapshotFrame(snapshot) {
    return snapshot ? `f${snapshot.f}` : "none";
  }

  function arraysEqual(left, right) {
    if (left.length !== right.length) {
      return false;
    }
    return left.every((value, index) => value === right[index]);
  }

  function cloneJson(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function createSampleReplay() {
    const snapshots = [
      sampleSnapshot(0, sampleState({
        current: { type: "T", x: 3, y: 0, matrix: [[0, 1, 0], [1, 1, 1]] },
        queue: ["I", "O", "S", "Z", "J"],
        score: 0
      })),
      sampleSnapshot(40, sampleState({
        current: { type: "T", x: 2, y: 5, matrix: [[1, 0], [1, 1], [1, 0]] },
        queue: ["I", "O", "S", "Z", "J"],
        score: 18,
        dropCounter: 72
      })),
      sampleSnapshot(84, sampleState({
        cells: [
          [4, 18, "T"],
          [3, 19, "T"],
          [4, 19, "T"],
          [5, 19, "T"]
        ],
        current: { type: "I", x: 3, y: 1, matrix: [[1, 1, 1, 1]] },
        queue: ["O", "S", "Z", "J", "L"],
        score: 118
      })),
      sampleSnapshot(132, sampleState({
        cells: [
          [4, 18, "T"],
          [3, 19, "T"],
          [4, 19, "T"],
          [5, 19, "T"],
          [3, 17, "I"],
          [4, 17, "I"],
          [5, 17, "I"],
          [6, 17, "I"]
        ],
        current: { type: "O", x: 4, y: 3, matrix: [[1, 1], [1, 1]] },
        queue: ["S", "Z", "J", "L", "T"],
        holdType: "L",
        holdLocked: true,
        score: 338
      })),
      sampleSnapshot(180, sampleState({
        cells: [
          [3, 18, "I"],
          [4, 18, "I"],
          [5, 18, "I"],
          [6, 18, "I"],
          [4, 19, "O"],
          [5, 19, "O"],
          [4, 18, "O"],
          [5, 18, "O"]
        ],
        current: { type: "S", x: 3, y: 2, matrix: [[0, 1, 1], [1, 1, 0]] },
        queue: ["Z", "J", "L", "T", "I"],
        score: 900,
        lines: 1,
        level: 1
      }))
    ];

    const replay = {
      schema: Replay.SCHEMA,
      version: Replay.VERSION,
      createdAt: "2026-06-09T01:15:00.000Z",
      endedAt: "2026-06-09T01:15:03.000Z",
      appVersion: "static-tetris-sample",
      seed: "viewer-sample-001",
      frameMs: Replay.DEFAULT_FRAME_MS,
      durationFrames: 180,
      metadata: {
        player: "sample",
        mode: "marathon",
        note: "Replay viewer static sample"
      },
      inputs: [
        { f: 8, a: Replay.Actions.START },
        { f: 18, a: Replay.Actions.LEFT },
        { f: 21, a: Replay.Actions.ROTATE_CW },
        { f: 34, a: Replay.Actions.SOFT_DROP },
        { f: 48, a: Replay.Actions.HARD_DROP },
        { f: 78, a: Replay.Actions.RIGHT },
        { f: 80, a: Replay.Actions.RIGHT },
        { f: 88, a: Replay.Actions.HARD_DROP },
        { f: 126, a: Replay.Actions.HOLD },
        { f: 138, a: Replay.Actions.ROTATE_CW },
        { f: 150, a: Replay.Actions.SOFT_DROP },
        { f: 170, a: Replay.Actions.HARD_DROP }
      ],
      snapshots,
      result: {
        score: 900,
        lines: 1,
        level: 1
      }
    };

    replay.integrity = Replay.computeIntegrity(replay);
    return replay;
  }

  function sampleSnapshot(frame, sampleStateBody) {
    return {
      f: frame,
      h: Replay.hashValue(sampleStateBody),
      s: sampleStateBody
    };
  }

  function sampleState(options) {
    const board = createEmptyBoard();
    (options.cells || []).forEach(([x, y, type]) => {
      if (board[y] && x >= 0 && x < COLS) {
        board[y][x] = type;
      }
    });

    return {
      board,
      current: options.current || null,
      queue: options.queue || [],
      holdType: options.holdType || null,
      holdLocked: Boolean(options.holdLocked),
      score: options.score || 0,
      lines: options.lines || 0,
      level: options.level || 1,
      playing: true,
      paused: false,
      gameOver: false,
      dropCounter: options.dropCounter || 0
    };
  }

  init();
})();
