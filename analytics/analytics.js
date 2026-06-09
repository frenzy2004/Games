(function attachAnalyticsDashboard(global) {
  "use strict";

  const PIECES = ["I", "J", "L", "O", "S", "T", "Z"];
  const PIECE_COLORS = {
    I: "#62d7ff",
    J: "#64a8ff",
    L: "#f7a84b",
    O: "#f7c948",
    S: "#47d77a",
    T: "#a78bfa",
    Z: "#ff6b7a"
  };
  const CLEAR_COLORS = {
    single: "#64a8ff",
    double: "#47d7b0",
    triple: "#f7c948",
    tetris: "#ff6b7a"
  };
  const ACTION_ROWS = [
    { id: "left", label: "Left" },
    { id: "right", label: "Right" },
    { id: "softDrop", label: "Soft" },
    { id: "rotateCW", label: "Rotate" },
    { id: "hardDrop", label: "Hard" },
    { id: "hold", label: "Hold" }
  ];
  const ACTION_ALIASES = {
    moveLeft: "left",
    moveRight: "right",
    down: "softDrop",
    soft_drop: "softDrop",
    rotate: "rotateCW",
    rotateClockwise: "rotateCW",
    rotateCounterClockwise: "rotateCCW",
    drop: "hardDrop",
    hard_drop: "hardDrop"
  };
  const IMPORT_STORAGE_KEY = "tetris.analytics.imports.v1";
  const SAMPLE_STORAGE_KEY = "tetris.analytics.sample.enabled";
  const FRAME_MS = 1000 / 60;

  const state = {
    sampleEnabled: readBoolean(SAMPLE_STORAGE_KEY, true),
    browserStore: null,
    imports: loadImports(),
    filters: {
      profile: "all",
      range: "all",
      mode: "all",
      source: "all",
      minScore: 0,
      trend: "score"
    },
    selectedReplayId: "",
    data: null,
    resizeHandle: 0,
    statusHandle: 0
  };

  const elements = {};

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  function init() {
    cacheElements();
    state.browserStore = loadBrowserStore();
    bindEvents();
    renderAll();
    showStatus("Analytics dashboard ready");
  }

  function cacheElements() {
    elements.metricGrid = document.getElementById("metric-grid");
    elements.profileFilter = document.getElementById("profile-filter");
    elements.rangeFilter = document.getElementById("range-filter");
    elements.modeFilter = document.getElementById("mode-filter");
    elements.sourceFilter = document.getElementById("source-filter");
    elements.minScore = document.getElementById("min-score");
    elements.trendMetric = document.getElementById("trend-metric");
    elements.resetFilters = document.getElementById("reset-filters");
    elements.syncData = document.getElementById("sync-data");
    elements.sampleData = document.getElementById("sample-data");
    elements.importFile = document.getElementById("import-file");
    elements.exportJson = document.getElementById("export-json");
    elements.exportCsv = document.getElementById("export-csv");
    elements.status = document.getElementById("dashboard-status");
    elements.scoreChart = document.getElementById("score-chart");
    elements.efficiencyChart = document.getElementById("efficiency-chart");
    elements.consistencyChart = document.getElementById("consistency-chart");
    elements.replayChart = document.getElementById("replay-chart");
    elements.pieceDistribution = document.getElementById("piece-distribution");
    elements.lineClearStack = document.getElementById("line-clear-stack");
    elements.replaySelect = document.getElementById("replay-select");
    elements.replaySummary = document.getElementById("replay-summary");
    elements.actionHeatmap = document.getElementById("action-heatmap");
    elements.matchTable = document.getElementById("match-table");
    elements.highScoreList = document.getElementById("high-score-list");
    elements.scoreHistoryNote = document.getElementById("score-history-note");
    elements.efficiencyNote = document.getElementById("efficiency-note");
    elements.pieceNote = document.getElementById("piece-note");
    elements.clearNote = document.getElementById("clear-note");
    elements.consistencyNote = document.getElementById("consistency-note");
    elements.matchCount = document.getElementById("match-count");
    elements.highScoreNote = document.getElementById("high-score-note");
  }

  function bindEvents() {
    elements.profileFilter.addEventListener("change", () => {
      state.filters.profile = elements.profileFilter.value;
      renderAll();
    });
    elements.rangeFilter.addEventListener("change", () => {
      state.filters.range = elements.rangeFilter.value;
      renderAll();
    });
    elements.modeFilter.addEventListener("change", () => {
      state.filters.mode = elements.modeFilter.value;
      renderAll();
    });
    elements.sourceFilter.addEventListener("change", () => {
      state.filters.source = elements.sourceFilter.value;
      renderAll();
    });
    elements.minScore.addEventListener("input", () => {
      state.filters.minScore = Math.max(0, Math.floor(Number(elements.minScore.value) || 0));
      renderAll();
    });
    elements.trendMetric.addEventListener("change", () => {
      state.filters.trend = elements.trendMetric.value;
      renderAll();
    });
    elements.resetFilters.addEventListener("click", () => {
      state.filters = {
        profile: "all",
        range: "all",
        mode: "all",
        source: "all",
        minScore: 0,
        trend: "score"
      };
      elements.rangeFilter.value = "all";
      elements.sourceFilter.value = "all";
      elements.minScore.value = "0";
      elements.trendMetric.value = "score";
      renderAll();
    });
    elements.sampleData.addEventListener("click", () => {
      state.sampleEnabled = !state.sampleEnabled;
      writeBoolean(SAMPLE_STORAGE_KEY, state.sampleEnabled);
      elements.sampleData.setAttribute("aria-pressed", String(state.sampleEnabled));
      renderAll();
      showStatus(state.sampleEnabled ? "Sample data enabled" : "Sample data hidden");
    });
    elements.syncData.addEventListener("click", () => {
      state.browserStore = loadBrowserStore();
      renderAll();
      showStatus("Browser persistence synced");
    });
    elements.importFile.addEventListener("change", handleImportFile);
    elements.exportJson.addEventListener("click", exportFilteredJson);
    elements.exportCsv.addEventListener("click", exportFilteredCsv);
    elements.replaySelect.addEventListener("change", () => {
      state.selectedReplayId = elements.replaySelect.value;
      renderReplayPanel(getFilteredMatches(state.data.matches));
    });
    global.addEventListener("resize", scheduleChartRedraw);
    global.addEventListener("tetris:persistence-change", (event) => {
      state.browserStore = event.detail || loadBrowserStore();
      renderAll();
    });
  }

  function renderAll() {
    elements.sampleData.setAttribute("aria-pressed", String(state.sampleEnabled));
    state.data = buildDataset();
    syncFilterOptions(state.data);
    const matches = getFilteredMatches(state.data.matches);
    renderMetrics(matches);
    renderCharts(matches);
    renderPieceDistribution(matches, state.data.replays);
    renderLineClears(matches);
    renderTables(matches);
    renderReplayOptions(matches, state.data.replays);
    renderReplayPanel(matches);
  }

  function buildDataset() {
    const profiles = new Map();
    const matches = [];
    const replays = [];
    const replayByMatchId = new Map();

    if (state.sampleEnabled) {
      addStoreToDataset(createSampleStore(), "sample", "Sample", profiles, matches);
      createSampleReplays().forEach((replay) => {
        replays.push(normalizeReplay(replay, "sample", "Sample"));
      });
    }

    if (state.browserStore) {
      addStoreToDataset(state.browserStore, "browser", "Browser", profiles, matches);
    }

    state.imports.stores.forEach((store, index) => {
      addStoreToDataset(store, `import-store-${index + 1}`, "Import", profiles, matches);
    });
    state.imports.matches.forEach((match, index) => {
      const profileId = `import:standalone:${match.profileId || "profile"}`;
      if (!profiles.has(profileId)) {
        profiles.set(profileId, {
          id: profileId,
          originalId: match.profileId || "profile",
          displayName: match.profileName || "Imported",
          source: "import",
          sourceLabel: "Import",
          stats: {}
        });
      }
      matches.push(normalizeMatch(match, profiles.get(profileId), "import", "Import", index));
    });
    state.imports.replays.forEach((replay) => {
      replays.push(normalizeReplay(replay, "import", "Import"));
    });

    replays.forEach((replay) => {
      if (replay.matchId && !replayByMatchId.has(replay.matchId)) {
        replayByMatchId.set(replay.matchId, replay);
      }
    });

    matches.forEach((match) => {
      const replay = replayByMatchId.get(match.originalId) || replayByMatchId.get(match.id);
      if (!replay) {
        return;
      }

      match.replayId = replay.id;
      if (sumPieceCounts(match.pieceCounts) === 0 && sumPieceCounts(replay.analysis.pieceCounts) > 0) {
        match.pieceCounts = replay.analysis.pieceCounts;
      }
      if (!match.piecesPlaced && replay.analysis.pieceTotal) {
        match.piecesPlaced = replay.analysis.pieceTotal;
      }
      match.lineEfficiency = match.piecesPlaced ? match.lines / match.piecesPlaced : 0;
      match.scorePerPiece = match.piecesPlaced ? match.score / match.piecesPlaced : 0;
    });

    replays.forEach((replay, index) => {
      if (replay.matchId && matches.some((match) => match.originalId === replay.matchId || match.id === replay.matchId)) {
        return;
      }
      matches.push(matchFromReplay(replay, index));
    });

    return {
      profiles: Array.from(profiles.values()).sort((a, b) => a.displayName.localeCompare(b.displayName)),
      matches: matches.sort((a, b) => b.timestamp - a.timestamp),
      replays: replays.sort((a, b) => b.timestamp - a.timestamp)
    };
  }

  function addStoreToDataset(store, source, sourceLabel, profiles, matches) {
    const storeProfiles = store && store.profiles && typeof store.profiles === "object" ? store.profiles : {};
    Object.keys(storeProfiles).forEach((profileKey) => {
      const rawProfile = storeProfiles[profileKey];
      const profileId = `${source}:${rawProfile.id || profileKey}`;
      const profile = {
        id: profileId,
        originalId: rawProfile.id || profileKey,
        displayName: rawProfile.displayName || "Player",
        source,
        sourceLabel,
        stats: rawProfile.stats || {},
        highScores: Array.isArray(rawProfile.highScores) ? rawProfile.highScores : []
      };
      profiles.set(profileId, profile);

      const history = Array.isArray(rawProfile.matchHistory) ? rawProfile.matchHistory : [];
      history.forEach((match, index) => {
        matches.push(normalizeMatch(match, profile, source, sourceLabel, index));
      });
    });
  }

  function normalizeMatch(rawMatch, profile, source, sourceLabel, index) {
    const metadata = isObject(rawMatch.metadata) ? rawMatch.metadata : {};
    const pieceCounts = normalizePieceCounts(
      rawMatch.pieceCounts || metadata.pieceCounts || metadata.pieces || countsFromSequence(metadata.pieceSequence)
    );
    const lineClearCounts = normalizeLineClearCounts(rawMatch.lineClearCounts || metadata.lineClearCounts);
    const endedAt = safeDate(rawMatch.endedAt || rawMatch.playedAt || metadata.endedAt, new Date());
    const durationMs = safeInteger(rawMatch.durationMs || metadata.durationMs, 0);
    const startedAt = safeDate(
      rawMatch.startedAt || metadata.startedAt,
      durationMs ? new Date(endedAt.getTime() - durationMs) : endedAt
    );
    const piecesPlaced = safeInteger(
      rawMatch.piecesPlaced || metadata.piecesPlaced || metadata.pieceCount || sumPieceCounts(pieceCounts),
      0
    );
    const score = safeInteger(rawMatch.score || metadata.score, 0);
    const lines = safeInteger(rawMatch.lines || metadata.lines, 0);
    const id = String(rawMatch.id || metadata.matchId || `${source}.match.${index}.${endedAt.getTime()}`);

    return {
      id: `${source}:${id}`,
      originalId: id,
      profileId: profile.id,
      originalProfileId: profile.originalId,
      profileName: profile.displayName,
      source,
      sourceLabel,
      mode: safeText(rawMatch.mode || metadata.mode || metadata.gameMode, "Marathon"),
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      timestamp: endedAt.getTime(),
      durationMs,
      score,
      lines,
      level: Math.max(1, safeInteger(rawMatch.level || metadata.level, 1)),
      piecesPlaced,
      tetrises: Math.max(safeInteger(rawMatch.tetrises || metadata.tetrises, 0), lineClearCounts.tetris),
      maxCombo: safeInteger(rawMatch.maxCombo || metadata.maxCombo, 0),
      usedHold: Boolean(rawMatch.usedHold || metadata.usedHold),
      completed: rawMatch.completed !== false,
      lineClearCounts,
      pieceCounts,
      replayId: rawMatch.replayId || metadata.replayId || "",
      lineEfficiency: piecesPlaced ? lines / piecesPlaced : 0,
      scorePerPiece: piecesPlaced ? score / piecesPlaced : 0
    };
  }

  function normalizeReplay(rawReplay, source, sourceLabel) {
    const metadata = isObject(rawReplay.metadata) ? rawReplay.metadata : {};
    const analysis = analyzeReplay(rawReplay);
    const createdAt = safeDate(rawReplay.createdAt || metadata.createdAt || metadata.startedAt, new Date());
    const id = `${source}:replay:${rawReplay.seed || metadata.matchId || createdAt.getTime()}:${analysis.durationFrames}`;

    return {
      id,
      originalId: rawReplay.id || rawReplay.seed || id,
      matchId: metadata.matchId || (rawReplay.result && rawReplay.result.matchId) || "",
      profileId: metadata.profileId || "",
      profileName: metadata.profileName || "Replay",
      source,
      sourceLabel,
      mode: safeText(metadata.mode || metadata.gameMode, "Replay"),
      createdAt: createdAt.toISOString(),
      timestamp: createdAt.getTime(),
      replay: rawReplay,
      analysis
    };
  }

  function matchFromReplay(replay, index) {
    const analysis = replay.analysis;
    const finalPoint = analysis.scoreSeries[analysis.scoreSeries.length - 1] || { score: 0, lines: 0, level: 1 };
    const piecesPlaced = analysis.pieceTotal || analysis.counts.hardDrop || 0;
    const durationMs = Math.round(analysis.durationSeconds * 1000);
    const endedAt = safeDate(replay.replay.endedAt || replay.replay.createdAt, new Date(replay.timestamp + durationMs));

    return {
      id: `${replay.id}:match`,
      originalId: replay.matchId || replay.originalId || `${replay.source}.replay.match.${index}`,
      profileId: `${replay.source}:replay-profile:${replay.profileId || "unknown"}`,
      originalProfileId: replay.profileId || "",
      profileName: replay.profileName,
      source: replay.source,
      sourceLabel: replay.sourceLabel,
      mode: replay.mode,
      startedAt: replay.createdAt,
      endedAt: endedAt.toISOString(),
      timestamp: endedAt.getTime(),
      durationMs,
      score: safeInteger(finalPoint.score, 0),
      lines: safeInteger(finalPoint.lines, 0),
      level: Math.max(1, safeInteger(finalPoint.level, 1)),
      piecesPlaced,
      tetrises: 0,
      maxCombo: 0,
      usedHold: analysis.counts.hold > 0,
      completed: true,
      lineClearCounts: estimateLineClearCounts(finalPoint.lines),
      pieceCounts: analysis.pieceCounts,
      replayId: replay.id,
      lineEfficiency: piecesPlaced ? finalPoint.lines / piecesPlaced : 0,
      scorePerPiece: piecesPlaced ? finalPoint.score / piecesPlaced : 0
    };
  }

  function getFilteredMatches(matches) {
    const cutoff = rangeCutoff(state.filters.range);
    return matches.filter((match) => {
      if (state.filters.profile !== "all" && match.profileId !== state.filters.profile) {
        return false;
      }
      if (state.filters.mode !== "all" && match.mode !== state.filters.mode) {
        return false;
      }
      if (state.filters.source !== "all" && match.source !== state.filters.source) {
        return false;
      }
      if (match.score < state.filters.minScore) {
        return false;
      }
      if (cutoff && match.timestamp < cutoff) {
        return false;
      }
      return true;
    });
  }

  function syncFilterOptions(data) {
    syncSelect(
      elements.profileFilter,
      [{ value: "all", label: "All profiles" }].concat(
        data.profiles.map((profile) => ({
          value: profile.id,
          label: `${profile.displayName} (${profile.sourceLabel})`
        }))
      ),
      state.filters.profile
    );
    state.filters.profile = elements.profileFilter.value;

    const modes = Array.from(new Set(data.matches.map((match) => match.mode))).sort();
    syncSelect(
      elements.modeFilter,
      [{ value: "all", label: "All modes" }].concat(modes.map((mode) => ({ value: mode, label: mode }))),
      state.filters.mode
    );
    state.filters.mode = elements.modeFilter.value;

    elements.rangeFilter.value = state.filters.range;
    elements.sourceFilter.value = state.filters.source;
    elements.minScore.value = String(state.filters.minScore);
    elements.trendMetric.value = state.filters.trend;
  }

  function syncSelect(select, options, selectedValue) {
    const validValues = new Set(options.map((option) => option.value));
    const nextValue = validValues.has(selectedValue) ? selectedValue : options[0].value;
    select.innerHTML = "";
    options.forEach((option) => {
      const element = document.createElement("option");
      element.value = option.value;
      element.textContent = option.label;
      select.appendChild(element);
    });
    select.value = nextValue;
  }

  function renderMetrics(matches) {
    const stats = summarizeMatches(matches);
    const cards = [
      {
        label: "Games",
        value: formatInteger(stats.games),
        hint: `${formatInteger(stats.profileCount)} profiles`
      },
      {
        label: "Best Score",
        value: formatInteger(stats.bestScore),
        hint: stats.bestScoreDate ? formatDate(stats.bestScoreDate) : "No scores"
      },
      {
        label: "Average Score",
        value: formatInteger(stats.averageScore),
        hint: `${formatNumber(stats.scorePerPiece, 1)} score per piece`
      },
      {
        label: "Lines / Min",
        value: formatNumber(stats.linesPerMinute, 2),
        hint: `${formatDuration(stats.totalDurationMs)} played`
      },
      {
        label: "Lines / Piece",
        value: formatNumber(stats.lineEfficiency, 3),
        hint: `${formatInteger(stats.totalPieces)} pieces`
      },
      {
        label: "Tetris Rate",
        value: `${formatNumber(stats.tetrisRate * 100, 1)}%`,
        hint: `${formatInteger(stats.totalTetrises)} tetrises`
      }
    ];

    elements.metricGrid.innerHTML = "";
    cards.forEach((card) => {
      const item = document.createElement("article");
      item.className = "metric-card";
      item.innerHTML = `<span></span><strong></strong><em></em>`;
      item.querySelector("span").textContent = card.label;
      item.querySelector("strong").textContent = card.value;
      item.querySelector("em").textContent = card.hint;
      elements.metricGrid.appendChild(item);
    });
  }

  function renderCharts(matches) {
    const ascending = matches.slice().sort((a, b) => a.timestamp - b.timestamp);
    const trendMetric = state.filters.trend;
    const trendLabel = metricLabel(trendMetric);
    const trendData = ascending.map((match) => ({
      label: shortDate(match.timestamp),
      value: metricValue(match, trendMetric),
      color: PIECE_COLORS.T
    }));
    elements.scoreHistoryNote.textContent = `${formatInteger(matches.length)} matches`;
    drawLineChart(elements.scoreChart, trendData, {
      label: trendLabel,
      color: trendMetric === "score" ? PIECE_COLORS.I : PIECE_COLORS.T,
      formatter: trendMetric === "score" || trendMetric === "lines" ? formatInteger : (value) => formatNumber(value, 2)
    });

    const efficiencyData = ascending.map((match) => ({
      label: shortDate(match.timestamp),
      value: match.lineEfficiency,
      color: match.lineEfficiency >= 0.25 ? PIECE_COLORS.S : match.lineEfficiency >= 0.18 ? PIECE_COLORS.O : PIECE_COLORS.Z
    }));
    const averageEfficiency = average(efficiencyData.map((item) => item.value));
    elements.efficiencyNote.textContent = `${formatNumber(averageEfficiency, 3)} avg`;
    drawBarChart(elements.efficiencyChart, efficiencyData, {
      label: "Lines per piece",
      formatter: (value) => formatNumber(value, 3),
      average: averageEfficiency
    });

    const histogram = createScoreHistogram(matches);
    const consistency = consistencyScore(matches.map((match) => match.score));
    elements.consistencyNote.textContent = `${formatNumber(consistency * 100, 0)} consistency`;
    drawBarChart(elements.consistencyChart, histogram, {
      label: "Score bands",
      formatter: formatInteger,
      color: PIECE_COLORS.J
    });
  }

  function renderPieceDistribution(matches, replays) {
    const counts = aggregatePieceCounts(matches);
    filteredReplays(replays, matches).forEach((replay) => {
      if (replay.matchId && matches.some((match) => match.originalId === replay.matchId || match.replayId === replay.id)) {
        return;
      }
      mergePieceCounts(counts, replay.analysis.pieceCounts);
    });

    const total = sumPieceCounts(counts);
    elements.pieceNote.textContent = `${formatInteger(total)} pieces`;
    elements.pieceDistribution.innerHTML = "";

    if (!total) {
      elements.pieceDistribution.appendChild(emptyState("No piece data in this filter"));
      return;
    }

    const max = Math.max(...PIECES.map((piece) => counts[piece]));
    PIECES.forEach((piece) => {
      const row = document.createElement("div");
      row.className = "piece-row";
      row.innerHTML = [
        `<span class="piece-token" style="--piece-color:${PIECE_COLORS[piece]}"></span>`,
        `<span class="piece-bar-track"><span class="piece-bar" style="--piece-color:${PIECE_COLORS[piece]};--bar-width:${max ? (counts[piece] / max) * 100 : 0}%"></span></span>`,
        `<span class="piece-value"></span>`
      ].join("");
      row.querySelector(".piece-token").textContent = piece;
      row.querySelector(".piece-value").textContent = `${formatInteger(counts[piece])} ${formatNumber((counts[piece] / total) * 100, 1)}%`;
      elements.pieceDistribution.appendChild(row);
    });
  }

  function renderLineClears(matches) {
    const counts = matches.reduce(
      (total, match) => {
        total.single += match.lineClearCounts.single;
        total.double += match.lineClearCounts.double;
        total.triple += match.lineClearCounts.triple;
        total.tetris += match.lineClearCounts.tetris;
        return total;
      },
      { single: 0, double: 0, triple: 0, tetris: 0 }
    );
    const rows = [
      { key: "single", label: "Singles" },
      { key: "double", label: "Doubles" },
      { key: "triple", label: "Triples" },
      { key: "tetris", label: "Tetrises" }
    ];
    const totalEvents = rows.reduce((sum, row) => sum + counts[row.key], 0);
    const max = Math.max(...rows.map((row) => counts[row.key]), 1);

    elements.clearNote.textContent = `${formatInteger(totalEvents)} clears`;
    elements.lineClearStack.innerHTML = "";

    if (!totalEvents) {
      elements.lineClearStack.appendChild(emptyState("No line clear data in this filter"));
      return;
    }

    rows.forEach((row) => {
      const item = document.createElement("div");
      item.className = "clear-row";
      item.innerHTML = [
        `<span class="clear-label"></span>`,
        `<span class="clear-bar-track"><span class="clear-bar" style="--piece-color:${CLEAR_COLORS[row.key]};--bar-width:${(counts[row.key] / max) * 100}%"></span></span>`,
        `<span class="clear-value"></span>`
      ].join("");
      item.querySelector(".clear-label").textContent = row.label;
      item.querySelector(".clear-value").textContent = formatInteger(counts[row.key]);
      elements.lineClearStack.appendChild(item);
    });
  }

  function renderTables(matches) {
    const rows = matches.slice().sort((a, b) => b.timestamp - a.timestamp);
    elements.matchCount.textContent = `${formatInteger(rows.length)} rows`;
    elements.matchTable.innerHTML = "";

    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.textContent = "No matches in this filter";
      td.style.textAlign = "center";
      tr.appendChild(td);
      elements.matchTable.appendChild(tr);
    } else {
      rows.slice(0, 40).forEach((match) => {
        const tr = document.createElement("tr");
        [
          formatDate(match.timestamp),
          `${match.profileName} (${match.sourceLabel})`,
          match.mode,
          formatInteger(match.score),
          formatInteger(match.lines),
          formatNumber(match.lineEfficiency, 3),
          formatInteger(match.piecesPlaced)
        ].forEach((value) => {
          const td = document.createElement("td");
          td.textContent = value;
          tr.appendChild(td);
        });
        elements.matchTable.appendChild(tr);
      });
    }

    const highScores = rows.slice().sort((a, b) => b.score - a.score || b.lines - a.lines).slice(0, 10);
    elements.highScoreNote.textContent = `${formatInteger(highScores.length)} shown`;
    elements.highScoreList.innerHTML = "";
    if (!highScores.length) {
      elements.highScoreList.appendChild(emptyListItem("No high scores"));
      return;
    }

    highScores.forEach((match) => {
      const item = document.createElement("li");
      item.innerHTML = `<strong></strong> <span></span>`;
      item.querySelector("strong").textContent = formatInteger(match.score);
      item.querySelector("span").textContent = `${match.profileName}, ${match.mode}, ${formatDate(match.timestamp)}`;
      elements.highScoreList.appendChild(item);
    });
  }

  function renderReplayOptions(matches, replays) {
    const options = filteredReplays(replays, matches).map((replay) => ({
      value: replay.id,
      label: `${formatDate(replay.timestamp)} ${replay.profileName} (${replay.sourceLabel})`
    }));

    if (!options.length) {
      syncSelect(elements.replaySelect, [{ value: "", label: "No replay data" }], "");
      state.selectedReplayId = "";
      return;
    }

    const preferred = options.some((option) => option.value === state.selectedReplayId)
      ? state.selectedReplayId
      : options[0].value;
    syncSelect(elements.replaySelect, options, preferred);
    state.selectedReplayId = elements.replaySelect.value;
  }

  function renderReplayPanel(matches) {
    const replay = state.data.replays.find((item) => item.id === state.selectedReplayId);
    if (!replay) {
      drawNoData(elements.replayChart, "No replay selected");
      elements.actionHeatmap.innerHTML = "";
      elements.replaySummary.innerHTML = "";
      return;
    }

    const analysis = replay.analysis;
    const series = analysis.scoreSeries.map((point) => ({
      label: formatFrameTime(point.frame, analysis.frameMs),
      value: point.score
    }));
    drawLineChart(elements.replayChart, series, {
      label: "Replay score",
      color: PIECE_COLORS.I,
      formatter: formatInteger,
      secondary: analysis.scoreSeries.map((point) => ({
        label: formatFrameTime(point.frame, analysis.frameMs),
        value: point.lines
      })),
      secondaryColor: PIECE_COLORS.O,
      secondaryLabel: "Lines"
    });
    renderActionHeatmap(analysis);
    renderReplaySummary(replay, analysis, matches);
  }

  function renderActionHeatmap(analysis) {
    const max = Math.max(
      1,
      ...ACTION_ROWS.flatMap((row) => analysis.phaseCounts[row.id] || Array.from({ length: 10 }, () => 0))
    );
    elements.actionHeatmap.innerHTML = "";
    ACTION_ROWS.forEach((row) => {
      const values = analysis.phaseCounts[row.id] || Array.from({ length: 10 }, () => 0);
      const line = document.createElement("div");
      line.className = "heatmap-row";
      const label = document.createElement("span");
      label.className = "heatmap-label";
      label.textContent = row.label;
      line.appendChild(label);
      values.forEach((value, index) => {
        const cell = document.createElement("span");
        cell.className = "heatmap-cell";
        cell.style.setProperty("--heat", String(0.08 + (value / max) * 0.84));
        cell.title = `${row.label} phase ${index + 1}: ${value}`;
        line.appendChild(cell);
      });
      elements.actionHeatmap.appendChild(line);
    });
  }

  function renderReplaySummary(replay, analysis, matches) {
    const matchingMatch = matches.find((match) => match.replayId === replay.id || match.originalId === replay.matchId);
    const topAction = Object.keys(analysis.counts).sort((a, b) => analysis.counts[b] - analysis.counts[a])[0] || "none";
    const drought = analysis.longestDrought.piece
      ? `${analysis.longestDrought.piece} ${analysis.longestDrought.gap}`
      : "None";
    const rows = [
      ["Mode", matchingMatch ? matchingMatch.mode : replay.mode],
      ["Duration", formatDuration(Math.round(analysis.durationSeconds * 1000))],
      ["Actions / Min", formatNumber(analysis.actionsPerMinute, 1)],
      ["Top Action", `${labelAction(topAction)} (${formatInteger(analysis.counts[topAction] || 0)})`],
      ["Hard Drops", formatInteger(analysis.counts.hardDrop || 0)],
      ["Hold Inputs", formatInteger(analysis.counts.hold || 0)],
      ["Pieces", formatInteger(analysis.pieceTotal)],
      ["Longest Drought", drought],
      ["Snapshots", formatInteger(analysis.snapshotCount)]
    ];

    elements.replaySummary.innerHTML = "";
    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "summary-row";
      row.innerHTML = "<span></span><strong></strong>";
      row.querySelector("span").textContent = label;
      row.querySelector("strong").textContent = value;
      elements.replaySummary.appendChild(row);
    });
  }

  function analyzeReplay(replay) {
    const frameMs = Number(replay.frameMs) > 0 ? Number(replay.frameMs) : FRAME_MS;
    const durationFrames = Math.max(0, safeInteger(replay.durationFrames, 0));
    const durationSeconds = Math.max(0.001, (durationFrames * frameMs) / 1000);
    const inputs = Array.isArray(replay.inputs) ? replay.inputs : [];
    const snapshots = Array.isArray(replay.snapshots) ? replay.snapshots : [];
    const counts = ACTION_ROWS.reduce((output, row) => {
      output[row.id] = 0;
      return output;
    }, {});
    counts.rotateCCW = 0;
    const phaseCounts = ACTION_ROWS.reduce((output, row) => {
      output[row.id] = Array.from({ length: 10 }, () => 0);
      return output;
    }, {});

    inputs.forEach((input) => {
      const action = normalizeAction(input.a);
      counts[action] = (counts[action] || 0) + 1;
      if (phaseCounts[action]) {
        const phase = durationFrames ? Math.min(9, Math.floor((safeInteger(input.f, 0) / durationFrames) * 10)) : 0;
        phaseCounts[action][phase] += 1;
      }
    });

    const scoreSeries = snapshots
      .filter((snapshot) => snapshot && isObject(snapshot.s))
      .map((snapshot) => {
        const stateSnapshot = snapshot.s;
        return {
          frame: safeInteger(snapshot.f, 0),
          score: safeInteger(stateSnapshot.score, 0),
          lines: safeInteger(stateSnapshot.lines, 0),
          level: Math.max(1, safeInteger(stateSnapshot.level, 1)),
          piece: stateSnapshot.current && stateSnapshot.current.type ? String(stateSnapshot.current.type) : ""
        };
      })
      .sort((a, b) => a.frame - b.frame);

    if (!scoreSeries.length) {
      scoreSeries.push({ frame: 0, score: 0, lines: 0, level: 1, piece: "" });
      scoreSeries.push({
        frame: durationFrames,
        score: safeInteger(replay.result && replay.result.score, 0),
        lines: safeInteger(replay.result && replay.result.lines, 0),
        level: Math.max(1, safeInteger(replay.result && replay.result.level, 1)),
        piece: ""
      });
    }

    const metadata = isObject(replay.metadata) ? replay.metadata : {};
    const pieceSequence = Array.isArray(metadata.pieceSequence)
      ? metadata.pieceSequence.map(String)
      : inferPieceSequence(scoreSeries);
    const pieceCounts = normalizePieceCounts(
      metadata.pieceCounts ||
        metadata.pieces ||
        countsFromSequence(pieceSequence) ||
        (replay.result && replay.result.pieceCounts)
    );
    const pieceTotal = sumPieceCounts(pieceCounts);
    const longestDrought = longestDroughtFromSequence(pieceSequence);
    const actionTotal = Object.keys(counts).reduce((sum, key) => sum + counts[key], 0);

    return {
      frameMs,
      durationFrames,
      durationSeconds,
      inputs,
      counts,
      phaseCounts,
      scoreSeries,
      pieceCounts,
      pieceTotal,
      longestDrought,
      snapshotCount: snapshots.length,
      actionsPerMinute: actionTotal / (durationSeconds / 60)
    };
  }

  function drawLineChart(canvas, data, options) {
    const context = prepareCanvas(canvas);
    const width = canvas._chartWidth;
    const height = canvas._chartHeight;
    context.clearRect(0, 0, width, height);
    fillCanvasBackground(context, width, height);

    if (!data.length) {
      drawCanvasMessage(context, width, height, "No data");
      return;
    }

    const padding = { top: 24, right: 26, bottom: 42, left: 58 };
    const values = data.map((item) => item.value);
    const secondary = Array.isArray(options.secondary) ? options.secondary : [];
    const secondaryValues = secondary.map((item) => item.value);
    const maxValue = niceMax(Math.max(...values, ...secondaryValues, 1));
    const minValue = Math.min(0, ...values, ...secondaryValues);
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    drawGrid(context, padding, width, height, maxValue, minValue, options.formatter);
    drawSeries(context, data, padding, plotWidth, plotHeight, minValue, maxValue, options.color || PIECE_COLORS.I);
    if (secondary.length) {
      drawSeries(context, secondary, padding, plotWidth, plotHeight, minValue, maxValue, options.secondaryColor || PIECE_COLORS.O);
    }
    drawXAxisLabels(context, data, padding, plotWidth, height);
    drawChartLabel(context, options.label || "", padding.left, 18, options.color || PIECE_COLORS.I);
    if (secondary.length) {
      drawChartLabel(context, options.secondaryLabel || "", padding.left + 110, 18, options.secondaryColor || PIECE_COLORS.O);
    }
  }

  function drawSeries(context, data, padding, plotWidth, plotHeight, minValue, maxValue, color) {
    const valueRange = Math.max(1, maxValue - minValue);
    const xFor = (index) => padding.left + (data.length === 1 ? plotWidth / 2 : (plotWidth * index) / (data.length - 1));
    const yFor = (value) => padding.top + plotHeight - ((value - minValue) / valueRange) * plotHeight;

    context.save();
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    data.forEach((item, index) => {
      const x = xFor(index);
      const y = yFor(item.value);
      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    });
    context.stroke();
    context.fillStyle = color;
    data.forEach((item, index) => {
      const x = xFor(index);
      const y = yFor(item.value);
      context.beginPath();
      context.arc(x, y, 3.4, 0, Math.PI * 2);
      context.fill();
    });
    context.restore();
  }

  function drawBarChart(canvas, data, options) {
    const context = prepareCanvas(canvas);
    const width = canvas._chartWidth;
    const height = canvas._chartHeight;
    context.clearRect(0, 0, width, height);
    fillCanvasBackground(context, width, height);

    if (!data.length) {
      drawCanvasMessage(context, width, height, "No data");
      return;
    }

    const padding = { top: 24, right: 24, bottom: 42, left: 58 };
    const values = data.map((item) => item.value);
    const maxValue = niceMax(Math.max(...values, 1));
    const minValue = 0;
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const barGap = Math.max(3, Math.min(8, plotWidth / Math.max(1, data.length) / 4));
    const barWidth = Math.max(4, plotWidth / Math.max(1, data.length) - barGap);

    drawGrid(context, padding, width, height, maxValue, minValue, options.formatter);
    data.forEach((item, index) => {
      const barHeight = (item.value / maxValue) * plotHeight;
      const x = padding.left + index * (barWidth + barGap);
      const y = padding.top + plotHeight - barHeight;
      context.fillStyle = item.color || options.color || PIECE_COLORS.S;
      context.fillRect(x, y, barWidth, barHeight);
    });

    if (Number.isFinite(options.average) && options.average > 0) {
      const y = padding.top + plotHeight - (options.average / maxValue) * plotHeight;
      context.save();
      context.strokeStyle = "rgba(247, 201, 72, 0.82)";
      context.setLineDash([5, 4]);
      context.beginPath();
      context.moveTo(padding.left, y);
      context.lineTo(width - padding.right, y);
      context.stroke();
      context.restore();
    }

    drawXAxisLabels(context, data, padding, plotWidth, height);
    drawChartLabel(context, options.label || "", padding.left, 18, options.color || PIECE_COLORS.S);
  }

  function drawNoData(canvas, message) {
    const context = prepareCanvas(canvas);
    const width = canvas._chartWidth;
    const height = canvas._chartHeight;
    context.clearRect(0, 0, width, height);
    fillCanvasBackground(context, width, height);
    drawCanvasMessage(context, width, height, message);
  }

  function prepareCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width || canvas.clientWidth || canvas.width));
    const height = Math.max(220, Math.floor(rect.height || canvas.clientHeight || canvas.height));
    const ratio = Math.max(1, Math.floor(global.devicePixelRatio || 1));
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas._chartWidth = width;
    canvas._chartHeight = height;
    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return context;
  }

  function fillCanvasBackground(context, width, height) {
    context.fillStyle = "#15181d";
    context.fillRect(0, 0, width, height);
  }

  function drawGrid(context, padding, width, height, maxValue, minValue, formatter) {
    const lines = 4;
    const plotHeight = height - padding.top - padding.bottom;
    context.save();
    context.strokeStyle = "rgba(255, 255, 255, 0.08)";
    context.fillStyle = "rgba(244, 240, 232, 0.62)";
    context.font = "700 12px Inter, system-ui, sans-serif";
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (let index = 0; index <= lines; index += 1) {
      const ratio = index / lines;
      const y = padding.top + plotHeight * ratio;
      const value = maxValue - (maxValue - minValue) * ratio;
      context.beginPath();
      context.moveTo(padding.left, y);
      context.lineTo(width - padding.right, y);
      context.stroke();
      context.fillText((formatter || formatInteger)(value), padding.left - 8, y);
    }
    context.restore();
  }

  function drawXAxisLabels(context, data, padding, plotWidth, height) {
    if (!data.length) {
      return;
    }
    const labelIndexes = Array.from(new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]));
    context.save();
    context.fillStyle = "rgba(244, 240, 232, 0.62)";
    context.font = "700 12px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "top";
    labelIndexes.forEach((index) => {
      const x = padding.left + (data.length === 1 ? plotWidth / 2 : (plotWidth * index) / (data.length - 1));
      context.fillText(data[index].label, x, height - padding.bottom + 16);
    });
    context.restore();
  }

  function drawChartLabel(context, label, x, y, color) {
    context.save();
    context.fillStyle = color;
    context.font = "850 12px Inter, system-ui, sans-serif";
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(label, x, y);
    context.restore();
  }

  function drawCanvasMessage(context, width, height, message) {
    context.save();
    context.fillStyle = "rgba(244, 240, 232, 0.66)";
    context.font = "800 15px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(message, width / 2, height / 2);
    context.restore();
  }

  function scheduleChartRedraw() {
    if (state.resizeHandle) {
      global.cancelAnimationFrame(state.resizeHandle);
    }
    state.resizeHandle = global.requestAnimationFrame(() => {
      state.resizeHandle = 0;
      if (!state.data) {
        return;
      }
      const matches = getFilteredMatches(state.data.matches);
      renderCharts(matches);
      renderReplayPanel(matches);
    });
  }

  function summarizeMatches(matches) {
    const profileCount = new Set(matches.map((match) => match.profileId)).size;
    const totalScore = matches.reduce((sum, match) => sum + match.score, 0);
    const totalLines = matches.reduce((sum, match) => sum + match.lines, 0);
    const totalPieces = matches.reduce((sum, match) => sum + match.piecesPlaced, 0);
    const totalDurationMs = matches.reduce((sum, match) => sum + match.durationMs, 0);
    const totalTetrises = matches.reduce((sum, match) => sum + match.tetrises, 0);
    const totalClears = matches.reduce((sum, match) => {
      const counts = match.lineClearCounts;
      return sum + counts.single + counts.double + counts.triple + counts.tetris;
    }, 0);
    const best = matches.reduce((winner, match) => (!winner || match.score > winner.score ? match : winner), null);

    return {
      games: matches.length,
      profileCount,
      totalScore,
      totalLines,
      totalPieces,
      totalDurationMs,
      totalTetrises,
      bestScore: best ? best.score : 0,
      bestScoreDate: best ? best.timestamp : null,
      averageScore: matches.length ? totalScore / matches.length : 0,
      scorePerPiece: totalPieces ? totalScore / totalPieces : 0,
      linesPerMinute: totalDurationMs ? totalLines / (totalDurationMs / 60000) : 0,
      lineEfficiency: totalPieces ? totalLines / totalPieces : 0,
      tetrisRate: totalClears ? totalTetrises / totalClears : 0
    };
  }

  function aggregatePieceCounts(matches) {
    return matches.reduce((counts, match) => mergePieceCounts(counts, match.pieceCounts), emptyPieceCounts());
  }

  function mergePieceCounts(target, source) {
    PIECES.forEach((piece) => {
      target[piece] = safeInteger(target[piece], 0) + safeInteger(source && source[piece], 0);
    });
    return target;
  }

  function normalizePieceCounts(source) {
    const counts = emptyPieceCounts();
    if (!isObject(source)) {
      return counts;
    }
    PIECES.forEach((piece) => {
      counts[piece] = safeInteger(source[piece] || source[piece.toLowerCase()], 0);
    });
    return counts;
  }

  function emptyPieceCounts() {
    return PIECES.reduce((counts, piece) => {
      counts[piece] = 0;
      return counts;
    }, {});
  }

  function countsFromSequence(sequence) {
    if (!Array.isArray(sequence)) {
      return null;
    }
    const counts = emptyPieceCounts();
    sequence.forEach((piece) => {
      const key = String(piece).toUpperCase();
      if (Object.prototype.hasOwnProperty.call(counts, key)) {
        counts[key] += 1;
      }
    });
    return counts;
  }

  function sumPieceCounts(counts) {
    return PIECES.reduce((sum, piece) => sum + safeInteger(counts && counts[piece], 0), 0);
  }

  function normalizeLineClearCounts(source) {
    const input = isObject(source) ? source : {};
    return {
      single: safeInteger(input.single || input.singles, 0),
      double: safeInteger(input.double || input.doubles, 0),
      triple: safeInteger(input.triple || input.triples, 0),
      tetris: safeInteger(input.tetris || input.tetrises || input.four, 0)
    };
  }

  function estimateLineClearCounts(lines) {
    let remaining = Math.max(0, safeInteger(lines, 0));
    const counts = { single: 0, double: 0, triple: 0, tetris: 0 };
    counts.tetris = Math.floor(remaining / 11);
    remaining -= counts.tetris * 4;
    counts.triple = Math.floor(remaining / 9);
    remaining -= counts.triple * 3;
    counts.double = Math.floor(remaining / 5);
    remaining -= counts.double * 2;
    counts.single = remaining;
    return counts;
  }

  function inferPieceSequence(scoreSeries) {
    const sequence = [];
    let previous = "";
    scoreSeries.forEach((point) => {
      const piece = String(point.piece || "").toUpperCase();
      if (PIECES.includes(piece) && piece !== previous) {
        sequence.push(piece);
        previous = piece;
      }
    });
    return sequence;
  }

  function longestDroughtFromSequence(sequence) {
    const lastSeen = {};
    let best = { piece: "", gap: 0 };
    PIECES.forEach((piece) => {
      lastSeen[piece] = -1;
    });

    sequence.forEach((rawPiece, index) => {
      const piece = String(rawPiece).toUpperCase();
      if (!PIECES.includes(piece)) {
        return;
      }
      const gap = index - lastSeen[piece] - 1;
      if (lastSeen[piece] >= 0 && gap > best.gap) {
        best = { piece, gap };
      }
      lastSeen[piece] = index;
    });

    return best;
  }

  function filteredReplays(replays, matches) {
    const matchIds = new Set(matches.flatMap((match) => [match.originalId, match.id, match.replayId]).filter(Boolean));
    const profileIds = new Set(matches.map((match) => match.originalProfileId).filter(Boolean));
    const cutoff = rangeCutoff(state.filters.range);

    return replays.filter((replay) => {
      if (state.filters.source !== "all" && replay.source !== state.filters.source) {
        return false;
      }
      if (state.filters.mode !== "all" && replay.mode !== state.filters.mode) {
        return false;
      }
      if (cutoff && replay.timestamp < cutoff) {
        return false;
      }
      if (state.filters.profile !== "all") {
        const selectedProfile = state.data.profiles.find((profile) => profile.id === state.filters.profile);
        if (!selectedProfile) {
          return false;
        }
        return replay.profileId === selectedProfile.originalId || matchIds.has(replay.matchId);
      }
      return !replay.matchId || matchIds.has(replay.matchId) || profileIds.has(replay.profileId) || matches.length === 0;
    });
  }

  function rangeCutoff(range) {
    if (range === "all") {
      return null;
    }
    const days = Number(range);
    if (!Number.isFinite(days) || days <= 0) {
      return null;
    }
    return Date.now() - days * 86400000;
  }

  function createScoreHistogram(matches) {
    if (!matches.length) {
      return [];
    }
    const scores = matches.map((match) => match.score);
    const max = Math.max(...scores, 1);
    const bucketCount = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(scores.length))));
    const bucketSize = Math.max(1, Math.ceil(max / bucketCount / 500) * 500);
    const buckets = Array.from({ length: bucketCount }, (_, index) => ({
      label: `${formatCompact(index * bucketSize)}`,
      value: 0,
      color: index % 2 === 0 ? PIECE_COLORS.J : PIECE_COLORS.I
    }));
    scores.forEach((score) => {
      const index = Math.min(bucketCount - 1, Math.floor(score / bucketSize));
      buckets[index].value += 1;
    });
    return buckets;
  }

  function consistencyScore(scores) {
    if (scores.length <= 1) {
      return scores.length ? 1 : 0;
    }
    const mean = average(scores);
    if (!mean) {
      return 0;
    }
    const variance = average(scores.map((score) => Math.pow(score - mean, 2)));
    const coefficient = Math.sqrt(variance) / mean;
    return Math.max(0, Math.min(1, 1 - coefficient));
  }

  function metricValue(match, metric) {
    switch (metric) {
      case "lines":
        return match.lines;
      case "lineEfficiency":
        return match.lineEfficiency;
      case "scorePerPiece":
        return match.scorePerPiece;
      case "score":
      default:
        return match.score;
    }
  }

  function metricLabel(metric) {
    switch (metric) {
      case "lines":
        return "Lines";
      case "lineEfficiency":
        return "Lines per piece";
      case "scorePerPiece":
        return "Score per piece";
      case "score":
      default:
        return "Score";
    }
  }

  function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const payload = JSON.parse(String(reader.result || "{}"));
        const summary = importPayload(payload);
        saveImports();
        renderAll();
        showStatus(`Imported ${summary}`);
      } catch (error) {
        showStatus(`Import failed: ${error.message}`);
      } finally {
        elements.importFile.value = "";
      }
    });
    reader.readAsText(file);
  }

  function importPayload(payload) {
    const imported = { stores: 0, matches: 0, replays: 0 };
    const queue = Array.isArray(payload) ? payload.slice() : [payload];

    queue.forEach((item) => {
      if (!item || typeof item !== "object") {
        return;
      }
      if (item.kind === "tetris.analytics.export") {
        if (Array.isArray(item.matches)) {
          state.imports.matches.push(...item.matches);
          imported.matches += item.matches.length;
        }
        if (Array.isArray(item.replays)) {
          state.imports.replays.push(...item.replays.map((entry) => entry.replay || entry));
          imported.replays += item.replays.length;
        }
        return;
      }
      if (item.kind === "tetris.persistence.export" && item.store) {
        state.imports.stores.push(item.store);
        imported.stores += 1;
        return;
      }
      if (item.kind === "tetris.persistence.store" || item.profiles) {
        state.imports.stores.push(item);
        imported.stores += 1;
        return;
      }
      if (item.schema === "tetris-replay" || Array.isArray(item.inputs) || Array.isArray(item.snapshots)) {
        state.imports.replays.push(item);
        imported.replays += 1;
        return;
      }
      if (Array.isArray(item.matches)) {
        state.imports.matches.push(...item.matches);
        imported.matches += item.matches.length;
      }
      if (Array.isArray(item.replays)) {
        state.imports.replays.push(...item.replays.map((entry) => entry.replay || entry));
        imported.replays += item.replays.length;
      }
    });

    const parts = [];
    if (imported.stores) parts.push(`${imported.stores} stores`);
    if (imported.matches) parts.push(`${imported.matches} matches`);
    if (imported.replays) parts.push(`${imported.replays} replays`);
    return parts.length ? parts.join(", ") : "0 records";
  }

  function exportFilteredJson() {
    const matches = getFilteredMatches(state.data.matches);
    const replays = filteredReplays(state.data.replays, matches);
    const payload = {
      kind: "tetris.analytics.export",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      filters: { ...state.filters },
      summary: summarizeMatches(matches),
      matches: matches.map(serializeMatch),
      replays: replays.map((replay) => replay.replay)
    };
    downloadText("tetris-analytics-export.json", JSON.stringify(payload, null, 2), "application/json");
    showStatus("Analytics JSON exported");
  }

  function exportFilteredCsv() {
    const matches = getFilteredMatches(state.data.matches);
    const headers = ["date", "profile", "source", "mode", "score", "lines", "level", "pieces", "lines_per_piece", "score_per_piece", "duration_ms"];
    const rows = matches.map((match) => [
      match.endedAt,
      match.profileName,
      match.sourceLabel,
      match.mode,
      match.score,
      match.lines,
      match.level,
      match.piecesPlaced,
      formatNumber(match.lineEfficiency, 4),
      formatNumber(match.scorePerPiece, 2),
      match.durationMs
    ]);
    const csv = [headers].concat(rows).map((row) => row.map(csvCell).join(",")).join("\n");
    downloadText("tetris-analytics-matches.csv", csv, "text/csv");
    showStatus("Match CSV exported");
  }

  function serializeMatch(match) {
    return {
      id: match.originalId,
      profileId: match.originalProfileId,
      profileName: match.profileName,
      source: match.source,
      mode: match.mode,
      startedAt: match.startedAt,
      endedAt: match.endedAt,
      durationMs: match.durationMs,
      score: match.score,
      lines: match.lines,
      level: match.level,
      piecesPlaced: match.piecesPlaced,
      tetrises: match.tetrises,
      maxCombo: match.maxCombo,
      usedHold: match.usedHold,
      lineClearCounts: match.lineClearCounts,
      pieceCounts: match.pieceCounts,
      replayId: match.replayId
    };
  }

  function downloadText(filename, text, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function loadBrowserStore() {
    try {
      if (global.TetrisPersistence && typeof global.TetrisPersistence.loadStore === "function") {
        return global.TetrisPersistence.loadStore();
      }
    } catch (error) {
      showStatus(`Browser data unavailable: ${error.message}`);
    }
    return null;
  }

  function loadImports() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(IMPORT_STORAGE_KEY);
      if (!raw) {
        return { stores: [], matches: [], replays: [] };
      }
      const parsed = JSON.parse(raw);
      return {
        stores: Array.isArray(parsed.stores) ? parsed.stores : [],
        matches: Array.isArray(parsed.matches) ? parsed.matches : [],
        replays: Array.isArray(parsed.replays) ? parsed.replays : []
      };
    } catch (error) {
      return { stores: [], matches: [], replays: [] };
    }
  }

  function saveImports() {
    try {
      global.localStorage.setItem(IMPORT_STORAGE_KEY, JSON.stringify(state.imports));
    } catch (error) {
      showStatus(`Import cache unavailable: ${error.message}`);
    }
  }

  function readBoolean(key, fallback) {
    try {
      const raw = global.localStorage && global.localStorage.getItem(key);
      if (raw === null || raw === undefined) {
        return fallback;
      }
      return raw === "true";
    } catch (error) {
      return fallback;
    }
  }

  function writeBoolean(key, value) {
    try {
      global.localStorage.setItem(key, String(Boolean(value)));
    } catch (error) {
      // Non-persistent file URL sessions can still use the dashboard.
    }
  }

  function createSampleStore() {
    const profiles = createSampleProfiles();
    return {
      kind: "tetris.persistence.store",
      schemaVersion: 1,
      createdAt: daysAgo(96).toISOString(),
      updatedAt: daysAgo(1).toISOString(),
      activeProfileId: profiles[0].id,
      profiles: profiles.reduce((output, profile) => {
        output[profile.id] = profile;
        return output;
      }, {})
    };
  }

  function createSampleProfiles() {
    const ariaMatches = [
      blueprint("sample-match-001", 82, "Marathon", 5420, 31, 4, 356000, 164, 2, true),
      blueprint("sample-match-002", 70, "Sprint 40L", 7390, 40, 5, 214000, 151, 3, false),
      blueprint("sample-match-003", 58, "Marathon", 11280, 49, 6, 476000, 236, 5, true),
      blueprint("sample-match-004", 44, "Ultra", 16890, 55, 7, 182000, 248, 6, true),
      blueprint("sample-match-005", 29, "Marathon", 14840, 61, 7, 582000, 298, 7, true),
      blueprint("sample-match-006", 13, "Marathon", 18420, 66, 8, 622000, 328, 8, true),
      blueprint("sample-match-007", 4, "Sprint 40L", 8610, 40, 6, 188000, 143, 4, false)
    ];
    const renMatches = [
      blueprint("sample-match-101", 77, "Ultra", 9360, 33, 5, 180000, 177, 3, false),
      blueprint("sample-match-102", 63, "Marathon", 12880, 53, 6, 518000, 272, 5, true),
      blueprint("sample-match-103", 39, "Sprint 40L", 9130, 40, 6, 172000, 136, 5, true),
      blueprint("sample-match-104", 21, "Ultra", 19710, 59, 8, 180000, 254, 7, false),
      blueprint("sample-match-105", 8, "Marathon", 22580, 74, 9, 701000, 356, 10, true),
      blueprint("sample-match-106", 2, "Marathon", 17330, 62, 8, 588000, 314, 7, false)
    ];

    return [
      createSampleProfile("profile.sample.aria", "Aria Stack", ariaMatches),
      createSampleProfile("profile.sample.ren", "Ren Clear", renMatches)
    ];
  }

  function blueprint(id, days, mode, score, lines, level, durationMs, piecesPlaced, tetrises, usedHold) {
    const pieceCounts = makePieceCounts(piecesPlaced, id.length + score);
    return {
      id,
      startedAt: new Date(daysAgo(days).getTime() - durationMs).toISOString(),
      endedAt: daysAgo(days).toISOString(),
      mode,
      score,
      lines,
      level,
      durationMs,
      piecesPlaced,
      tetrises,
      maxCombo: Math.max(1, Math.floor(tetrises / 2) + (score % 5)),
      usedHold,
      completed: true,
      lineClearCounts: createLineClearCounts(lines, tetrises),
      metadata: {
        mode,
        pieceCounts,
        pieceSequence: makePieceSequence(pieceCounts, id)
      }
    };
  }

  function createSampleProfile(id, displayName, matches) {
    const stats = matches.reduce(
      (output, match) => {
        output.gamesPlayed += 1;
        output.totalScore += match.score;
        output.bestScore = Math.max(output.bestScore, match.score);
        output.bestLines = Math.max(output.bestLines, match.lines);
        output.totalLines += match.lines;
        output.maxLevel = Math.max(output.maxLevel, match.level);
        output.totalDurationMs += match.durationMs;
        output.longestDurationMs = Math.max(output.longestDurationMs, match.durationMs);
        output.totalPiecesPlaced += match.piecesPlaced;
        output.totalTetrises += match.tetrises;
        output.lastPlayedAt = output.lastPlayedAt && Date.parse(output.lastPlayedAt) > Date.parse(match.endedAt)
          ? output.lastPlayedAt
          : match.endedAt;
        return output;
      },
      {
        gamesPlayed: 0,
        totalScore: 0,
        bestScore: 0,
        bestLines: 0,
        totalLines: 0,
        maxLevel: 1,
        totalDurationMs: 0,
        longestDurationMs: 0,
        totalPiecesPlaced: 0,
        totalTetrises: 0,
        lastPlayedAt: null
      }
    );

    return {
      id,
      displayName,
      createdAt: daysAgo(100).toISOString(),
      updatedAt: stats.lastPlayedAt,
      settings: {},
      stats,
      highScores: matches
        .slice()
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map((match) => ({
          id: match.id,
          score: match.score,
          lines: match.lines,
          level: match.level,
          durationMs: match.durationMs,
          playedAt: match.endedAt
        })),
      matchHistory: matches.slice().sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt)),
      achievements: {}
    };
  }

  function createSampleReplays() {
    const profiles = createSampleProfiles();
    const selectedMatches = [
      profiles[0].matchHistory[0],
      profiles[0].matchHistory[2],
      profiles[1].matchHistory[0],
      profiles[1].matchHistory[1]
    ];
    return selectedMatches.map((match, index) => createReplayFromMatch(match, index));
  }

  function createReplayFromMatch(match, index) {
    const frameMs = FRAME_MS;
    const durationFrames = Math.max(600, Math.round(match.durationMs / frameMs));
    const pieceSequence = match.metadata.pieceSequence;
    const inputs = [];
    const random = seededRandom(match.id);
    const framesPerPiece = durationFrames / Math.max(1, pieceSequence.length);

    pieceSequence.forEach((piece, pieceIndex) => {
      const base = Math.floor(pieceIndex * framesPerPiece);
      const drift = Math.floor(random() * Math.max(2, framesPerPiece * 0.22));
      const moveFrame = Math.min(durationFrames, base + drift);
      const rotateFrame = Math.min(durationFrames, moveFrame + 4 + Math.floor(random() * 12));
      const dropFrame = Math.min(durationFrames, base + Math.floor(framesPerPiece * (0.62 + random() * 0.26)));
      const moveAction = random() > 0.5 ? "left" : "right";
      inputs.push({ f: moveFrame, a: moveAction });
      if (piece !== "O" && random() > 0.22) {
        inputs.push({ f: rotateFrame, a: random() > 0.15 ? "rotateCW" : "rotateCCW" });
      }
      if (random() > 0.35) {
        inputs.push({ f: Math.min(durationFrames, dropFrame - 7), a: "softDrop" });
      }
      if (match.usedHold && pieceIndex % 39 === 8) {
        inputs.push({ f: Math.min(durationFrames, base + 2), a: "hold" });
      }
      inputs.push({ f: dropFrame, a: "hardDrop" });
    });

    inputs.sort((a, b) => a.f - b.f);

    const snapshots = [];
    const points = 28;
    for (let step = 0; step <= points; step += 1) {
      const progress = step / points;
      const eased = 1 - Math.pow(1 - progress, 1.35);
      const frame = Math.round(durationFrames * progress);
      const piece = pieceSequence[Math.min(pieceSequence.length - 1, Math.floor(progress * pieceSequence.length))] || "T";
      snapshots.push({
        f: frame,
        h: `sample:${match.id}:${step}`,
        s: {
          score: Math.round(match.score * eased),
          lines: Math.floor(match.lines * eased),
          level: Math.max(1, Math.min(match.level, Math.floor(1 + (match.level - 1) * eased))),
          current: { type: piece, x: 4, y: Math.floor(progress * 18), matrix: [[piece]] },
          queue: pieceSequence.slice(step, step + 5),
          holdType: match.usedHold ? "I" : null,
          board: [],
          playing: true,
          paused: false,
          gameOver: step === points
        }
      });
    }

    return {
      schema: "tetris-replay",
      version: 1,
      createdAt: match.startedAt,
      endedAt: match.endedAt,
      appVersion: "analytics-sample",
      seed: `analytics-${match.id}`,
      frameMs,
      durationFrames,
      metadata: {
        matchId: match.id,
        profileId: index < 2 ? "profile.sample.aria" : "profile.sample.ren",
        profileName: index < 2 ? "Aria Stack" : "Ren Clear",
        mode: match.mode,
        pieceCounts: match.metadata.pieceCounts,
        pieceSequence
      },
      inputs,
      snapshots,
      result: {
        score: match.score,
        lines: match.lines,
        level: match.level,
        pieceCounts: match.metadata.pieceCounts
      }
    };
  }

  function makePieceCounts(total, seed) {
    const counts = emptyPieceCounts();
    const base = Math.floor(total / PIECES.length);
    PIECES.forEach((piece) => {
      counts[piece] = base;
    });
    let remaining = total - base * PIECES.length;
    let cursor = seed % PIECES.length;
    while (remaining > 0) {
      counts[PIECES[cursor]] += 1;
      cursor = (cursor + 3) % PIECES.length;
      remaining -= 1;
    }
    counts.I += Math.floor((seed % 5) / 2);
    counts.S = Math.max(0, counts.S - Math.floor((seed % 3) / 2));
    return counts;
  }

  function makePieceSequence(pieceCounts, seedText) {
    const sequence = [];
    const counts = { ...pieceCounts };
    const random = seededRandom(seedText);
    while (sumPieceCounts(counts) > 0) {
      const available = PIECES.filter((piece) => counts[piece] > 0);
      const piece = available[Math.floor(random() * available.length)];
      sequence.push(piece);
      counts[piece] -= 1;
    }
    return sequence;
  }

  function createLineClearCounts(lines, tetrises) {
    let remaining = Math.max(0, lines - tetrises * 4);
    const triple = Math.floor(remaining / 13);
    remaining -= triple * 3;
    const double = Math.floor(remaining / 5);
    remaining -= double * 2;
    return {
      single: remaining,
      double,
      triple,
      tetris: tetrises
    };
  }

  function seededRandom(seedText) {
    let seed = 2166136261;
    String(seedText).split("").forEach((char) => {
      seed ^= char.charCodeAt(0);
      seed = Math.imul(seed, 16777619);
    });
    return function next() {
      seed += 0x6d2b79f5;
      let value = seed;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function daysAgo(days) {
    const anchor = new Date();
    anchor.setHours(20, 0, 0, 0);
    return new Date(anchor.getTime() - days * 86400000);
  }

  function normalizeAction(action) {
    const value = String(action || "");
    return ACTION_ALIASES[value] || value;
  }

  function labelAction(action) {
    const row = ACTION_ROWS.find((item) => item.id === action);
    return row ? row.label : action;
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function safeInteger(value, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
      return fallback;
    }
    return Math.max(0, Math.floor(number));
  }

  function safeText(value, fallback) {
    const text = String(value || "").trim();
    return text || fallback;
  }

  function safeDate(value, fallback) {
    const time = Date.parse(value);
    if (Number.isNaN(time)) {
      return fallback instanceof Date ? fallback : new Date(fallback);
    }
    return new Date(time);
  }

  function average(values) {
    const finite = values.filter((value) => Number.isFinite(value));
    return finite.length ? finite.reduce((sum, value) => sum + value, 0) / finite.length : 0;
  }

  function niceMax(value) {
    if (value <= 1) {
      return 1;
    }
    const exponent = Math.pow(10, Math.floor(Math.log10(value)));
    const normalized = value / exponent;
    const rounded = normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return rounded * exponent;
  }

  function formatInteger(value) {
    return Math.round(Number(value) || 0).toLocaleString();
  }

  function formatNumber(value, digits) {
    return (Number(value) || 0).toLocaleString(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function formatCompact(value) {
    return Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(Number(value) || 0);
  }

  function formatDate(value) {
    return new Date(value).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric"
    });
  }

  function shortDate(value) {
    return new Date(value).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric"
    });
  }

  function formatDuration(ms) {
    const totalSeconds = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (hours) {
      return `${hours}h ${remainingMinutes}m`;
    }
    return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
  }

  function formatFrameTime(frame, frameMs) {
    return formatDuration(safeInteger(frame, 0) * frameMs);
  }

  function csvCell(value) {
    const text = String(value === null || value === undefined ? "" : value);
    return `"${text.replace(/"/g, '""')}"`;
  }

  function emptyState(message) {
    const item = document.createElement("div");
    item.className = "empty-state";
    item.textContent = message;
    return item;
  }

  function emptyListItem(message) {
    const item = document.createElement("li");
    item.textContent = message;
    return item;
  }

  function showStatus(message) {
    elements.status.textContent = message;
    elements.status.classList.add("is-visible");
    if (state.statusHandle) {
      global.clearTimeout(state.statusHandle);
    }
    state.statusHandle = global.setTimeout(() => {
      elements.status.classList.remove("is-visible");
    }, 2600);
  }

  global.TetrisAnalytics = Object.freeze({
    analyzeReplay,
    createSampleStore,
    createSampleReplays,
    normalizeMatch,
    normalizeReplay,
    summarizeMatches
  });
})(window);
