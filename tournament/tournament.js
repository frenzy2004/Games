(function () {
  "use strict";

  const STORAGE_KEY = "tetris:tournament-center:v1";
  const SAMPLE_PLAYERS = [
    ["Mira Stack", 1830, "North", "T-spin pressure", "Fast opener specialist with clean garbage timing."],
    ["Jonas Clear", 1765, "East", "Back-to-back chains", "Usually converts small digs into long scoring runs."],
    ["Rin Wells", 1720, "West", "Downstack sprint", "Low misdrop rate and strong late-game recovery."],
    ["Ari Volt", 1695, "South", "Perfect clear routes", "High variance starts, dangerous when first bag aligns."],
    ["Nova Lane", 1650, "Central", "Garbage counter", "Prefers patient boards and wins extended exchanges."],
    ["Kei Blocks", 1610, "North", "Four-wide punish", "Looks for tempo swings after defensive holds."],
    ["Sam Pivot", 1575, "East", "Clean stacking", "Stable fundamentals, slower but rarely tops out early."],
    ["Tala Drop", 1520, "West", "Combo pressure", "Aggressive mid-game tempo with quick spike setups."]
  ];

  const elements = {};
  const storedState = loadState();
  let state = storedState ? normalizeState(storedState) : normalizeState(createSampleState());
  if (!storedState) {
    generateBracket();
    generateLeague();
  }
  let toastTimer = 0;

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    bindElements();
    bindEvents();
    syncBracket();
    renderAll();
    writeJsonBuffer();
  }

  function bindElements() {
    [
      "eventSubtitle",
      "summaryStrip",
      "eventName",
      "defaultView",
      "bestOf",
      "seedByRating",
      "shuffleSeeds",
      "generateBracket",
      "generateLeague",
      "playerForm",
      "playerName",
      "playerRating",
      "playerRegion",
      "playerMain",
      "saveNow",
      "exportState",
      "refreshExport",
      "copyJson",
      "downloadJson",
      "importJson",
      "loadSample",
      "clearStorage",
      "jsonBuffer",
      "bracketView",
      "leagueView",
      "playersView",
      "bracketMeta",
      "leagueMeta",
      "playersMeta",
      "bracketStatus",
      "leagueStatus",
      "playersStatus",
      "bracketBoard",
      "standingsTable",
      "leagueSchedule",
      "playerProfiles",
      "toast"
    ].forEach((id) => {
      elements[id] = document.getElementById(id);
    });

    elements.viewTabs = Array.from(document.querySelectorAll("[data-view]"));
  }

  function bindEvents() {
    elements.eventName.addEventListener("input", () => {
      state.settings.eventName = elements.eventName.value.trim() || "Untitled Tetris Event";
      persistAndRender("Event name updated.");
    });

    elements.defaultView.addEventListener("change", () => {
      state.activeView = elements.defaultView.value;
      persistAndRender("View changed.");
    });

    elements.bestOf.addEventListener("change", () => {
      const parsed = Math.max(1, Number.parseInt(elements.bestOf.value, 10) || 1);
      state.settings.bestOf = parsed % 2 === 0 ? parsed + 1 : parsed;
      persistAndRender("Match length updated.");
    });

    elements.seedByRating.addEventListener("click", () => {
      seedPlayersByRating();
      persistAndRender("Seeds generated from ratings.");
    });

    elements.shuffleSeeds.addEventListener("click", () => {
      shuffleSeeds();
      persistAndRender("Seeds shuffled.");
    });

    elements.generateBracket.addEventListener("click", () => {
      generateBracket();
      state.activeView = "bracket";
      persistAndRender("Bracket generated.");
    });

    elements.generateLeague.addEventListener("click", () => {
      generateLeague();
      state.activeView = "league";
      persistAndRender("Round robin generated.");
    });

    elements.playerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      addPlayerFromForm();
    });

    elements.saveNow.addEventListener("click", () => {
      saveState();
      notify("Tournament saved locally.");
    });

    elements.exportState.addEventListener("click", () => {
      writeJsonBuffer();
      notify("Export JSON refreshed.");
    });

    elements.refreshExport.addEventListener("click", () => {
      writeJsonBuffer();
      notify("Export JSON refreshed.");
    });

    elements.copyJson.addEventListener("click", copyJson);
    elements.downloadJson.addEventListener("click", downloadJson);
    elements.importJson.addEventListener("click", importJson);

    elements.loadSample.addEventListener("click", () => {
      state = normalizeState(createSampleState());
      generateBracket();
      generateLeague();
      persistAndRender("Sample tournament loaded.");
    });

    elements.clearStorage.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      notify("Local tournament save cleared.");
    });

    elements.viewTabs.forEach((button) => {
      button.addEventListener("click", () => {
        state.activeView = button.dataset.view;
        persistAndRender("View changed.");
      });
    });

    elements.bracketBoard.addEventListener("click", handleMatchAction);
    elements.leagueSchedule.addEventListener("click", handleMatchAction);
    elements.playerProfiles.addEventListener("change", handleProfileChange);
    elements.playerProfiles.addEventListener("click", handleProfileAction);
  }

  function createSampleState() {
    const players = SAMPLE_PLAYERS.map(([name, rating, region, main, notes], index) => ({
      id: makeId("player"),
      name,
      rating,
      region,
      main,
      notes,
      seed: index + 1
    }));

    return {
      version: 1,
      activeView: "bracket",
      settings: {
        eventName: "Friday Night Tetris League",
        bestOf: 3
      },
      players,
      bracket: {
        size: 0,
        generatedAt: "",
        matches: []
      },
      league: {
        generatedAt: "",
        matches: []
      }
    };
  }

  function normalizeState(input) {
    const source = input && typeof input === "object" ? input : {};
    const settings = source.settings && typeof source.settings === "object" ? source.settings : {};
    const players = Array.isArray(source.players) ? source.players : [];
    const bracket = source.bracket && typeof source.bracket === "object" ? source.bracket : {};
    const league = source.league && typeof source.league === "object" ? source.league : {};

    return {
      version: 1,
      activeView: ["bracket", "league", "players"].includes(source.activeView) ? source.activeView : "bracket",
      settings: {
        eventName: String(settings.eventName || "Friday Night Tetris League"),
        bestOf: Math.max(1, Number.parseInt(settings.bestOf, 10) || 3)
      },
      players: players.map((player, index) => normalizePlayer(player, index)),
      bracket: {
        size: Number.parseInt(bracket.size, 10) || 0,
        generatedAt: String(bracket.generatedAt || ""),
        matches: Array.isArray(bracket.matches) ? bracket.matches.map(normalizeMatch) : []
      },
      league: {
        generatedAt: String(league.generatedAt || ""),
        matches: Array.isArray(league.matches) ? league.matches.map(normalizeMatch) : []
      }
    };
  }

  function normalizePlayer(player, index) {
    const source = player && typeof player === "object" ? player : {};
    return {
      id: String(source.id || makeId("player")),
      name: String(source.name || `Player ${index + 1}`),
      rating: Number.parseInt(source.rating, 10) || 1500,
      region: String(source.region || "Local"),
      main: String(source.main || "Flexible"),
      notes: String(source.notes || ""),
      seed: Math.max(1, Number.parseInt(source.seed, 10) || index + 1)
    };
  }

  function normalizeMatch(match) {
    const source = match && typeof match === "object" ? match : {};
    return {
      id: String(source.id || makeId("match")),
      type: source.type === "league" ? "league" : "bracket",
      round: Math.max(1, Number.parseInt(source.round, 10) || 1),
      position: Math.max(1, Number.parseInt(source.position, 10) || 1),
      playerAId: source.playerAId ? String(source.playerAId) : null,
      playerBId: source.playerBId ? String(source.playerBId) : null,
      scoreA: source.scoreA === null || source.scoreA === "" || source.scoreA === undefined ? null : Number(source.scoreA),
      scoreB: source.scoreB === null || source.scoreB === "" || source.scoreB === undefined ? null : Number(source.scoreB),
      status: ["waiting", "pending", "complete"].includes(source.status) ? source.status : "pending",
      winnerId: source.winnerId ? String(source.winnerId) : null,
      nextMatchId: source.nextMatchId ? String(source.nextMatchId) : null,
      nextSlot: source.nextSlot === "B" ? "B" : source.nextSlot === "A" ? "A" : null,
      note: String(source.note || "")
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.warn("Unable to load tournament state", error);
      return null;
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function persistAndRender(message) {
    syncBracket();
    saveState();
    renderAll();
    writeJsonBuffer();
    if (message) {
      notify(message);
    }
  }

  function renderAll() {
    elements.eventName.value = state.settings.eventName;
    elements.defaultView.value = state.activeView;
    elements.bestOf.value = state.settings.bestOf;
    elements.eventSubtitle.textContent = state.settings.eventName;

    renderTabs();
    renderSummary();
    renderBracket();
    renderLeague();
    renderPlayers();
  }

  function renderTabs() {
    elements.viewTabs.forEach((button) => {
      button.classList.toggle("is-active", button.dataset.view === state.activeView);
    });

    ["bracket", "league", "players"].forEach((view) => {
      elements[`${view}View`].classList.toggle("is-active", state.activeView === view);
    });
  }

  function renderSummary() {
    const standings = computeStandings();
    const leader = standings[0] ? standings[0].player.name : "No leader";
    const bracketComplete = getCompletedCount(state.bracket.matches);
    const leagueComplete = getCompletedCount(state.league.matches);
    const bracketLabel = state.bracket.size ? `${bracketComplete}/${state.bracket.matches.length}` : "Not built";
    const leagueLabel = state.league.matches.length ? `${leagueComplete}/${state.league.matches.length}` : "Not built";

    elements.summaryStrip.innerHTML = [
      summaryItem("Players", String(state.players.length)),
      summaryItem("Bracket", bracketLabel),
      summaryItem("League", leagueLabel),
      summaryItem("Leader", leader)
    ].join("");
  }

  function summaryItem(label, value) {
    return `<div class="summary-item"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
  }

  function renderBracket() {
    const matches = state.bracket.matches;
    const maxRound = getMaxRound(matches);
    const completeCount = getCompletedCount(matches);

    if (!matches.length) {
      elements.bracketMeta.textContent = "No bracket has been generated.";
      elements.bracketStatus.textContent = "Idle";
      elements.bracketBoard.innerHTML = emptyState("Build a bracket from the seeded player list.");
      return;
    }

    elements.bracketMeta.textContent = `${state.bracket.size}-slot bracket, best of ${state.settings.bestOf}.`;
    elements.bracketStatus.textContent = `${completeCount}/${matches.length} complete`;

    const rounds = [];
    for (let round = 1; round <= maxRound; round += 1) {
      const roundMatches = matches.filter((match) => match.round === round);
      rounds.push(`
        <section class="bracket-round">
          <h3>${escapeHtml(getRoundName(round, maxRound))}</h3>
          <div class="round-matches">
            ${roundMatches.map((match) => renderMatchCard(match, "bracket")).join("")}
          </div>
        </section>
      `);
    }

    elements.bracketBoard.innerHTML = rounds.join("");
  }

  function renderLeague() {
    const matches = state.league.matches;
    const completeCount = getCompletedCount(matches);

    if (!matches.length) {
      elements.leagueMeta.textContent = "No round robin schedule has been generated.";
      elements.leagueStatus.textContent = "Idle";
      elements.standingsTable.innerHTML = emptyState("Build a league schedule from the seeded player list.");
      elements.leagueSchedule.innerHTML = "";
      return;
    }

    elements.leagueMeta.textContent = `${getMaxRound(matches)} rounds, best of ${state.settings.bestOf}.`;
    elements.leagueStatus.textContent = `${completeCount}/${matches.length} complete`;
    elements.standingsTable.innerHTML = renderStandingsTable();

    const maxRound = getMaxRound(matches);
    const sections = [];
    for (let round = 1; round <= maxRound; round += 1) {
      const roundMatches = matches.filter((match) => match.round === round);
      sections.push(`
        <section class="round-section">
          <h3>Round ${round}</h3>
          <div class="round-matches-league">
            ${roundMatches.map((match) => renderMatchCard(match, "league")).join("")}
          </div>
        </section>
      `);
    }
    elements.leagueSchedule.innerHTML = sections.join("");
  }

  function renderPlayers() {
    elements.playersStatus.textContent = `${state.players.length} players`;
    elements.playersMeta.textContent = "Edit seeds, ratings, plans, and scouting notes.";

    if (!state.players.length) {
      elements.playerProfiles.innerHTML = emptyState("Add players to create profiles and schedules.");
      return;
    }

    elements.playerProfiles.innerHTML = getSeededPlayers().map((player) => {
      const standing = computeStandings().find((row) => row.player.id === player.id);
      const record = standing ? `${standing.w}-${standing.l}${standing.d ? `-${standing.d}` : ""}` : "0-0";
      const bracketStatus = getBracketStatus(player.id);
      return `
        <article class="profile-card" data-player-id="${escapeHtml(player.id)}">
          <div class="profile-head">
            <span class="seed-badge">#${escapeHtml(String(player.seed))}</span>
            <div class="profile-title">
              <strong>${escapeHtml(player.name)}</strong>
              <span>${escapeHtml(player.region)} | ${escapeHtml(bracketStatus)} | League ${escapeHtml(record)}</span>
            </div>
          </div>
          <div class="profile-fields">
            <div class="field-pair">
              <label>
                <span>Seed</span>
                <input data-player-field="seed" type="number" min="1" step="1" value="${escapeAttribute(player.seed)}">
              </label>
              <label>
                <span>Rating</span>
                <input data-player-field="rating" type="number" min="0" step="1" value="${escapeAttribute(player.rating)}">
              </label>
            </div>
            <label>
              <span>Name</span>
              <input data-player-field="name" type="text" value="${escapeAttribute(player.name)}">
            </label>
            <label>
              <span>Region</span>
              <input data-player-field="region" type="text" value="${escapeAttribute(player.region)}">
            </label>
            <label>
              <span>Main Plan</span>
              <input data-player-field="main" type="text" value="${escapeAttribute(player.main)}">
            </label>
            <label>
              <span>Notes</span>
              <textarea data-player-field="notes">${escapeHtml(player.notes)}</textarea>
            </label>
          </div>
          <div class="profile-actions">
            <button type="button" data-reseed-around="${escapeHtml(player.id)}">Reorder Seeds</button>
            <button type="button" class="danger-button" data-remove-player="${escapeHtml(player.id)}">Remove</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderStandingsTable() {
    const standings = computeStandings();
    if (!standings.length) {
      return emptyState("No standings yet.");
    }

    return `
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Player</th>
            <th>Record</th>
            <th>Pts</th>
            <th>For</th>
            <th>Against</th>
            <th>Diff</th>
            <th>Seed</th>
          </tr>
        </thead>
        <tbody>
          ${standings.map((row, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHtml(row.player.name)}</td>
              <td>${row.w}-${row.l}${row.d ? `-${row.d}` : ""}</td>
              <td>${row.points}</td>
              <td>${row.for}</td>
              <td>${row.against}</td>
              <td>${row.diff}</td>
              <td>#${escapeHtml(String(row.player.seed))}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }

  function renderMatchCard(match, type) {
    const playerA = getPlayer(match.playerAId);
    const playerB = getPlayer(match.playerBId);
    const winnerId = match.winnerId;
    const statusText = getMatchStatusText(match, type);
    const disabled = type === "bracket" && (!playerA || !playerB);

    return `
      <article class="match-card ${match.status === "complete" ? "is-complete" : ""} ${match.status === "waiting" ? "is-waiting" : ""}" data-match-id="${escapeHtml(match.id)}" data-match-type="${escapeHtml(type)}">
        <div class="match-top">
          <strong>${type === "league" ? `Round ${match.round} Table ${match.position}` : `Match ${match.position}`}</strong>
          <span class="tag">${escapeHtml(statusText)}</span>
        </div>
        ${renderSlot(playerA, match.scoreA, "a", winnerId === match.playerAId, disabled)}
        ${renderSlot(playerB, match.scoreB, "b", winnerId === match.playerBId, disabled)}
        <div class="match-actions">
          <button type="button" data-save-match="${escapeHtml(match.id)}">Save Result</button>
          <button type="button" data-clear-match="${escapeHtml(match.id)}">Clear</button>
        </div>
        <p class="match-note">${escapeHtml(getMatchNote(match, type))}</p>
      </article>
    `;
  }

  function renderSlot(player, score, side, winner, disabled) {
    const scoreValue = score === null || Number.isNaN(score) ? "" : String(score);
    const playerName = player ? player.name : "Open slot";
    const meta = player ? `Seed ${player.seed} | ${player.rating}` : "Waiting for qualifier";
    return `
      <div class="slot slot-${side} ${winner ? "is-winner" : ""}">
        <div class="slot-player">
          <strong>${escapeHtml(playerName)}</strong>
          <span>${escapeHtml(meta)}</span>
        </div>
        <input class="score-input" data-score="${side}" type="number" min="0" step="1" value="${escapeAttribute(scoreValue)}" ${player && !disabled ? "" : "disabled"}>
      </div>
    `;
  }

  function getMatchStatusText(match, type) {
    if (type === "bracket" && match.round === 1 && ((match.playerAId && !match.playerBId) || (!match.playerAId && match.playerBId))) {
      return "Bye";
    }
    if (match.status === "complete") {
      const winner = getPlayer(match.winnerId);
      return winner ? `Winner: ${winner.name}` : "Draw";
    }
    if (!match.playerAId || !match.playerBId) {
      return "Waiting";
    }
    return "Pending";
  }

  function getMatchNote(match, type) {
    if (type === "bracket") {
      if (match.nextMatchId) {
        return `Winner advances to ${match.nextMatchId.toUpperCase()} slot ${match.nextSlot}.`;
      }
      return match.winnerId ? "Champion decided." : "Final winner becomes champion.";
    }
    return "League result awards 3 points for a win and 1 point to each player for a draw.";
  }

  function handleMatchAction(event) {
    const saveButton = event.target.closest("[data-save-match]");
    const clearButton = event.target.closest("[data-clear-match]");
    if (!saveButton && !clearButton) {
      return;
    }

    const matchId = (saveButton || clearButton).dataset.saveMatch || (saveButton || clearButton).dataset.clearMatch;
    const card = event.target.closest("[data-match-id]");
    const type = card ? card.dataset.matchType : "bracket";

    if (saveButton) {
      saveMatchResult(matchId, type, card);
    } else {
      clearMatchResult(matchId, type);
    }
  }

  function saveMatchResult(matchId, type, card) {
    const match = findMatch(matchId, type);
    if (!match) {
      notify("Match not found.");
      return;
    }

    const playerA = getPlayer(match.playerAId);
    const playerB = getPlayer(match.playerBId);
    if (!playerA || !playerB) {
      notify(type === "bracket" ? "Bye and waiting matches resolve automatically." : "Both players are required.");
      return;
    }

    const scoreA = readScore(card, "a");
    const scoreB = readScore(card, "b");
    if (scoreA === null || scoreB === null) {
      notify("Enter both scores before saving.");
      return;
    }

    if (type === "bracket" && scoreA === scoreB) {
      notify("Bracket matches need a winner.");
      return;
    }

    match.scoreA = scoreA;
    match.scoreB = scoreB;
    match.status = "complete";
    match.winnerId = scoreA > scoreB ? match.playerAId : scoreB > scoreA ? match.playerBId : null;
    persistAndRender("Result saved.");
  }

  function clearMatchResult(matchId, type) {
    const match = findMatch(matchId, type);
    if (!match) {
      notify("Match not found.");
      return;
    }
    clearResult(match);
    persistAndRender("Result cleared.");
  }

  function readScore(card, side) {
    if (!card) {
      return null;
    }
    const input = card.querySelector(`[data-score="${side}"]`);
    if (!input || input.value.trim() === "") {
      return null;
    }
    const parsed = Number.parseInt(input.value, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  function handleProfileChange(event) {
    const input = event.target.closest("[data-player-field]");
    if (!input) {
      return;
    }

    const card = input.closest("[data-player-id]");
    const player = card ? getPlayer(card.dataset.playerId) : null;
    if (!player) {
      return;
    }

    const field = input.dataset.playerField;
    if (field === "seed" || field === "rating") {
      player[field] = Math.max(field === "seed" ? 1 : 0, Number.parseInt(input.value, 10) || 0);
    } else if (["name", "region", "main", "notes"].includes(field)) {
      player[field] = input.value.trim();
    }

    persistAndRender("Player profile updated.");
  }

  function handleProfileAction(event) {
    const removeButton = event.target.closest("[data-remove-player]");
    const reseedButton = event.target.closest("[data-reseed-around]");

    if (removeButton) {
      removePlayer(removeButton.dataset.removePlayer);
      return;
    }

    if (reseedButton) {
      normalizeSeeds();
      persistAndRender("Seeds normalized.");
    }
  }

  function addPlayerFromForm() {
    const name = elements.playerName.value.trim();
    if (!name) {
      notify("Player name is required.");
      return;
    }

    const nextSeed = state.players.reduce((max, player) => Math.max(max, player.seed || 0), 0) + 1;
    state.players.push({
      id: makeId("player"),
      name,
      rating: Math.max(0, Number.parseInt(elements.playerRating.value, 10) || 1500),
      region: elements.playerRegion.value.trim() || "Local",
      main: elements.playerMain.value.trim() || "Flexible",
      notes: "",
      seed: nextSeed
    });

    elements.playerForm.reset();
    elements.playerRating.value = "1500";
    persistAndRender("Player added.");
  }

  function removePlayer(playerId) {
    state.players = state.players.filter((player) => player.id !== playerId);
    state.bracket.matches.forEach((match) => {
      if (match.playerAId === playerId) {
        match.playerAId = null;
      }
      if (match.playerBId === playerId) {
        match.playerBId = null;
      }
      if (match.winnerId === playerId) {
        clearResult(match);
      }
    });
    state.league.matches = state.league.matches.filter((match) => match.playerAId !== playerId && match.playerBId !== playerId);
    normalizeSeeds();
    persistAndRender("Player removed.");
  }

  function seedPlayersByRating() {
    state.players
      .slice()
      .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))
      .forEach((player, index) => {
        player.seed = index + 1;
      });
  }

  function shuffleSeeds() {
    const shuffled = state.players.slice();
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }
    shuffled.forEach((player, index) => {
      player.seed = index + 1;
    });
  }

  function normalizeSeeds() {
    getSeededPlayers().forEach((player, index) => {
      player.seed = index + 1;
    });
  }

  function generateBracket() {
    if (state.players.length < 2) {
      notify("Add at least two players for a bracket.");
      return;
    }

    normalizeSeeds();
    const seededPlayers = getSeededPlayers();
    const size = nextPowerOfTwo(seededPlayers.length);
    const roundCount = Math.log2(size);
    const seedOrder = getSeedOrder(size);
    const slots = seedOrder.map((seedNumber) => seededPlayers[seedNumber - 1] || null);
    const matches = [];

    for (let round = 1; round <= roundCount; round += 1) {
      const matchesInRound = size / 2 ** round;
      for (let position = 1; position <= matchesInRound; position += 1) {
        const match = {
          id: `br-r${round}-m${position}`,
          type: "bracket",
          round,
          position,
          playerAId: null,
          playerBId: null,
          scoreA: null,
          scoreB: null,
          status: "waiting",
          winnerId: null,
          nextMatchId: round < roundCount ? `br-r${round + 1}-m${Math.ceil(position / 2)}` : null,
          nextSlot: round < roundCount ? (position % 2 === 1 ? "A" : "B") : null,
          note: ""
        };

        if (round === 1) {
          const slotIndex = (position - 1) * 2;
          match.playerAId = slots[slotIndex] ? slots[slotIndex].id : null;
          match.playerBId = slots[slotIndex + 1] ? slots[slotIndex + 1].id : null;
        }
        matches.push(match);
      }
    }

    state.bracket = {
      size,
      generatedAt: new Date().toISOString(),
      matches
    };
    syncBracket();
  }

  function generateLeague() {
    if (state.players.length < 2) {
      notify("Add at least two players for a league.");
      return;
    }

    normalizeSeeds();
    const seeded = getSeededPlayers().map((player) => player.id);
    const rotation = seeded.slice();
    if (rotation.length % 2 === 1) {
      rotation.push(null);
    }

    const matches = [];
    const rounds = rotation.length - 1;
    const tables = rotation.length / 2;

    for (let round = 1; round <= rounds; round += 1) {
      let table = 1;
      for (let index = 0; index < tables; index += 1) {
        let playerAId = rotation[index];
        let playerBId = rotation[rotation.length - 1 - index];
        if (round % 2 === 0) {
          [playerAId, playerBId] = [playerBId, playerAId];
        }
        if (playerAId && playerBId) {
          matches.push({
            id: `rr-r${round}-m${table}`,
            type: "league",
            round,
            position: table,
            playerAId,
            playerBId,
            scoreA: null,
            scoreB: null,
            status: "pending",
            winnerId: null,
            nextMatchId: null,
            nextSlot: null,
            note: ""
          });
          table += 1;
        }
      }

      rotation.splice(1, 0, rotation.pop());
    }

    state.league = {
      generatedAt: new Date().toISOString(),
      matches
    };
  }

  function syncBracket() {
    if (!state.bracket.matches.length) {
      return;
    }

    const matches = state.bracket.matches;
    const snapshots = new Map(matches.map((match) => [
      match.id,
      {
        playerAId: match.playerAId,
        playerBId: match.playerBId
      }
    ]));

    matches.forEach((match) => {
      if (match.round > 1) {
        match.playerAId = null;
        match.playerBId = null;
      }
    });

    const maxRound = getMaxRound(matches);
    for (let round = 1; round <= maxRound; round += 1) {
      matches
        .filter((match) => match.round === round)
        .sort((a, b) => a.position - b.position)
        .forEach((match) => {
          const snapshot = snapshots.get(match.id);
          if (round > 1 && snapshot && (snapshot.playerAId !== match.playerAId || snapshot.playerBId !== match.playerBId)) {
            clearResult(match);
          }

          resolveBracketMatch(match);
          if (match.winnerId && match.nextMatchId) {
            const next = matches.find((candidate) => candidate.id === match.nextMatchId);
            if (next) {
              if (match.nextSlot === "A") {
                next.playerAId = match.winnerId;
              } else {
                next.playerBId = match.winnerId;
              }
            }
          }
        });
    }
  }

  function resolveBracketMatch(match) {
    const hasA = Boolean(match.playerAId);
    const hasB = Boolean(match.playerBId);

    if (!hasA && !hasB) {
      match.status = "waiting";
      match.winnerId = null;
      return;
    }

    if (hasA && !hasB && match.round === 1) {
      match.status = "complete";
      match.winnerId = match.playerAId;
      match.scoreA = null;
      match.scoreB = null;
      return;
    }

    if (!hasA && hasB && match.round === 1) {
      match.status = "complete";
      match.winnerId = match.playerBId;
      match.scoreA = null;
      match.scoreB = null;
      return;
    }

    if (hasA !== hasB) {
      match.status = "waiting";
      match.winnerId = null;
      return;
    }

    if (match.scoreA === null || match.scoreB === null || Number.isNaN(match.scoreA) || Number.isNaN(match.scoreB)) {
      match.status = "pending";
      match.winnerId = null;
      return;
    }

    if (match.scoreA === match.scoreB) {
      match.status = "pending";
      match.winnerId = null;
      return;
    }

    match.status = "complete";
    match.winnerId = match.scoreA > match.scoreB ? match.playerAId : match.playerBId;
  }

  function clearResult(match) {
    match.scoreA = null;
    match.scoreB = null;
    match.status = match.playerAId || match.playerBId ? "pending" : "waiting";
    match.winnerId = null;
  }

  function computeStandings() {
    const rows = new Map();
    state.players.forEach((player) => {
      rows.set(player.id, {
        player,
        played: 0,
        w: 0,
        l: 0,
        d: 0,
        points: 0,
        for: 0,
        against: 0,
        diff: 0
      });
    });

    state.league.matches.forEach((match) => {
      if (match.status !== "complete" || match.scoreA === null || match.scoreB === null) {
        return;
      }
      const rowA = rows.get(match.playerAId);
      const rowB = rows.get(match.playerBId);
      if (!rowA || !rowB) {
        return;
      }

      rowA.played += 1;
      rowB.played += 1;
      rowA.for += match.scoreA;
      rowA.against += match.scoreB;
      rowB.for += match.scoreB;
      rowB.against += match.scoreA;

      if (match.scoreA > match.scoreB) {
        rowA.w += 1;
        rowA.points += 3;
        rowB.l += 1;
      } else if (match.scoreB > match.scoreA) {
        rowB.w += 1;
        rowB.points += 3;
        rowA.l += 1;
      } else {
        rowA.d += 1;
        rowB.d += 1;
        rowA.points += 1;
        rowB.points += 1;
      }
    });

    return Array.from(rows.values())
      .map((row) => ({
        ...row,
        diff: row.for - row.against
      }))
      .sort((a, b) => (
        b.points - a.points ||
        b.diff - a.diff ||
        b.for - a.for ||
        a.player.seed - b.player.seed ||
        a.player.name.localeCompare(b.player.name)
      ));
  }

  function getBracketStatus(playerId) {
    const matches = state.bracket.matches;
    if (!matches.length) {
      return "No bracket";
    }

    const finalMatch = matches.find((match) => match.round === getMaxRound(matches));
    if (finalMatch && finalMatch.winnerId === playerId) {
      return "Champion";
    }

    const loss = matches.find((match) => {
      if (match.status !== "complete" || !match.winnerId) {
        return false;
      }
      return (match.playerAId === playerId || match.playerBId === playerId) && match.winnerId !== playerId;
    });

    if (loss) {
      return `Out ${getRoundName(loss.round, getMaxRound(matches))}`;
    }

    const active = matches.find((match) => match.playerAId === playerId || match.playerBId === playerId);
    return active ? "Active" : "Unseeded";
  }

  function copyJson() {
    writeJsonBuffer();
    if (!navigator.clipboard) {
      elements.jsonBuffer.select();
      document.execCommand("copy");
      notify("JSON copied.");
      return;
    }

    navigator.clipboard.writeText(elements.jsonBuffer.value)
      .then(() => notify("JSON copied."))
      .catch(() => notify("Clipboard is unavailable."));
  }

  function downloadJson() {
    writeJsonBuffer();
    const blob = new Blob([elements.jsonBuffer.value], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = state.settings.eventName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "tetris-tournament";
    link.href = url;
    link.download = `${safeName}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify("Tournament JSON downloaded.");
  }

  function importJson() {
    try {
      const parsed = JSON.parse(elements.jsonBuffer.value);
      const imported = normalizeState(parsed);
      if (!imported.players.length) {
        notify("Imported data needs at least one player.");
        return;
      }
      state = imported;
      syncBracket();
      persistAndRender("Tournament imported.");
    } catch (error) {
      notify("Import failed: invalid JSON.");
    }
  }

  function writeJsonBuffer() {
    elements.jsonBuffer.value = JSON.stringify(state, null, 2);
  }

  function findMatch(matchId, type) {
    const collection = type === "league" ? state.league.matches : state.bracket.matches;
    return collection.find((match) => match.id === matchId);
  }

  function getPlayer(playerId) {
    return state.players.find((player) => player.id === playerId) || null;
  }

  function getSeededPlayers() {
    return state.players
      .slice()
      .sort((a, b) => a.seed - b.seed || b.rating - a.rating || a.name.localeCompare(b.name));
  }

  function getCompletedCount(matches) {
    return matches.filter((match) => match.status === "complete").length;
  }

  function getMaxRound(matches) {
    return matches.reduce((max, match) => Math.max(max, match.round), 0);
  }

  function getRoundName(round, maxRound) {
    if (round === maxRound) {
      return "Final";
    }
    if (round === maxRound - 1) {
      return "Semifinal";
    }
    if (round === maxRound - 2) {
      return "Quarterfinal";
    }
    return `Round ${round}`;
  }

  function nextPowerOfTwo(value) {
    let size = 1;
    while (size < value) {
      size *= 2;
    }
    return Math.max(size, 2);
  }

  function getSeedOrder(size) {
    let order = [1, 2];
    while (order.length < size) {
      const nextSize = order.length * 2;
      order = order.flatMap((seed) => [seed, nextSize + 1 - seed]);
    }
    return order.slice(0, size);
  }

  function makeId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function emptyState(message) {
    return `<div class="empty-state">${escapeHtml(message)}</div>`;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value);
  }

  function notify(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove("is-visible");
    }, 2200);
  }
})();
