"use strict";

(function attachTetrisPersistence(global) {
  const STORAGE_KEY = "tetris.persistence.store.v1";
  const EXPORT_KIND = "tetris.persistence.export";
  const STORE_KIND = "tetris.persistence.store";
  const SCHEMA_VERSION = 1;
  const DEFAULT_PROFILE_ID = "profile.default";
  const MAX_HIGH_SCORES = 10;
  const MAX_MATCH_HISTORY = 100;

  const DEFAULT_SETTINGS = {
    soundEnabled: true,
    ghostPiece: true,
    touchControls: true,
    boardSkin: "classic",
    reducedMotion: false,
    keyBindings: {
      left: "ArrowLeft",
      right: "ArrowRight",
      softDrop: "ArrowDown",
      rotateClockwise: "ArrowUp",
      hardDrop: "Space",
      hold: "KeyC",
      pause: "KeyP",
      start: "Enter"
    }
  };

  const ACHIEVEMENT_DEFINITIONS = [
    {
      id: "first_match",
      name: "First Match",
      description: "Finish one match.",
      target: 1
    },
    {
      id: "score_1000",
      name: "Four Digits",
      description: "Reach a score of 1,000.",
      target: 1000
    },
    {
      id: "score_10000",
      name: "Five Digits",
      description: "Reach a score of 10,000.",
      target: 10000
    },
    {
      id: "level_5",
      name: "Level Five",
      description: "Reach level 5 in a match.",
      target: 5
    },
    {
      id: "first_tetris",
      name: "Tetris",
      description: "Clear four lines at once.",
      target: 1
    },
    {
      id: "hold_used",
      name: "Pocket Piece",
      description: "Use hold during a match.",
      target: 1
    },
    {
      id: "marathon_50",
      name: "Marathon Runner",
      description: "Clear 50 lines in one match.",
      target: 50
    },
    {
      id: "century_lines",
      name: "Line Century",
      description: "Clear 100 total lines.",
      target: 100
    },
    {
      id: "endurance_5m",
      name: "Endurance",
      description: "Play one match for five minutes.",
      target: 300000
    }
  ];

  const memoryStorage = (function createMemoryStorage() {
    const data = {};
    return {
      getItem(key) {
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      setItem(key, value) {
        data[key] = String(value);
      },
      removeItem(key) {
        delete data[key];
      }
    };
  })();

  const storage = selectStorage();

  function selectStorage() {
    try {
      if (!global.localStorage) {
        return memoryStorage;
      }

      const testKey = "__tetris_persistence_test__";
      global.localStorage.setItem(testKey, "1");
      global.localStorage.removeItem(testKey);
      return global.localStorage;
    } catch (error) {
      return memoryStorage;
    }
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isPlainObject(value) {
    return Object.prototype.toString.call(value) === "[object Object]";
  }

  function toSafeInteger(value, fallback) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.max(0, Math.floor(parsed));
  }

  function toSafeString(value, fallback, maxLength) {
    const text = String(value || "").trim();
    if (!text) {
      return fallback;
    }
    return text.slice(0, maxLength);
  }

  function safeIso(value, fallback) {
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) {
      return fallback;
    }
    return new Date(parsed).toISOString();
  }

  function createId(prefix) {
    const random = randomToken();
    return `${prefix}.${Date.now().toString(36)}.${random}`;
  }

  function randomToken() {
    if (global.crypto && typeof global.crypto.getRandomValues === "function") {
      const values = new Uint32Array(2);
      global.crypto.getRandomValues(values);
      return Array.from(values, (value) => value.toString(36)).join("");
    }
    return Math.random().toString(36).slice(2, 12);
  }

  function createStore() {
    const timestamp = nowIso();
    const profile = createProfileRecord("Player 1", {
      id: DEFAULT_PROFILE_ID,
      createdAt: timestamp,
      updatedAt: timestamp
    });

    return {
      kind: STORE_KIND,
      schemaVersion: SCHEMA_VERSION,
      createdAt: timestamp,
      updatedAt: timestamp,
      activeProfileId: profile.id,
      profiles: {
        [profile.id]: profile
      }
    };
  }

  function createProfileRecord(displayName, options) {
    const timestamp = nowIso();
    const id = options && options.id ? options.id : createId("profile");
    return {
      id,
      displayName: toSafeString(displayName, "Player", 32),
      createdAt: options && options.createdAt ? options.createdAt : timestamp,
      updatedAt: options && options.updatedAt ? options.updatedAt : timestamp,
      settings: deepClone(DEFAULT_SETTINGS),
      stats: createEmptyStats(),
      highScores: [],
      matchHistory: [],
      achievements: {}
    };
  }

  function createEmptyStats() {
    return {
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
    };
  }

  function loadStore() {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return createStore();
    }

    try {
      return migrateStore(JSON.parse(rawText));
    } catch (error) {
      backupUnreadableStore(rawText);
      return createStore();
    }
  }

  function saveStore(store) {
    const normalized = normalizeStore(store);
    normalized.kind = STORE_KIND;
    normalized.schemaVersion = SCHEMA_VERSION;
    normalized.updatedAt = nowIso();
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    emitChange(normalized);
    return deepClone(normalized);
  }

  function backupUnreadableStore(rawText) {
    try {
      const backupKey = `${STORAGE_KEY}.unreadable.${Date.now()}`;
      storage.setItem(backupKey, rawText);
    } catch (error) {
      // A corrupt localStorage payload should not prevent the app from starting.
    }
  }

  function migrateStore(rawStore) {
    const version = toSafeInteger(rawStore && rawStore.schemaVersion, 0);
    if (version > SCHEMA_VERSION) {
      throw new Error(`Unsupported Tetris persistence schema: ${version}`);
    }

    let store = rawStore;
    if (version === 0) {
      store = migrateLegacyStore(rawStore);
    }

    return normalizeStore(store);
  }

  function migrateLegacyStore(rawStore) {
    const store = createStore();
    const profile = store.profiles[store.activeProfileId];

    if (rawStore && isPlainObject(rawStore.settings)) {
      profile.settings = mergeSettings(profile.settings, rawStore.settings);
    }

    if (rawStore && Array.isArray(rawStore.highScores)) {
      profile.highScores = normalizeHighScores(rawStore.highScores);
    }

    store.schemaVersion = 1;
    store.updatedAt = nowIso();
    profile.updatedAt = store.updatedAt;
    return store;
  }

  function normalizeStore(rawStore) {
    const fallback = createStore();
    const source = isPlainObject(rawStore) ? rawStore : fallback;
    const profiles = {};

    if (isPlainObject(source.profiles)) {
      Object.keys(source.profiles).forEach((profileId) => {
        const profile = normalizeProfile(source.profiles[profileId], profileId);
        profiles[profile.id] = profile;
      });
    }

    if (Object.keys(profiles).length === 0) {
      profiles[fallback.activeProfileId] = fallback.profiles[fallback.activeProfileId];
    }

    const firstProfileId = Object.keys(profiles)[0];
    const activeProfileId = profiles[source.activeProfileId] ? source.activeProfileId : firstProfileId;
    const createdAt = safeIso(source.createdAt, fallback.createdAt);
    const updatedAt = safeIso(source.updatedAt, fallback.updatedAt);

    return {
      kind: STORE_KIND,
      schemaVersion: SCHEMA_VERSION,
      createdAt,
      updatedAt,
      activeProfileId,
      profiles
    };
  }

  function normalizeProfile(rawProfile, fallbackId) {
    const fallback = createProfileRecord("Player", { id: fallbackId || createId("profile") });
    const source = isPlainObject(rawProfile) ? rawProfile : fallback;
    const id = toSafeString(source.id || fallbackId, fallback.id, 80);
    const settings = mergeSettings(DEFAULT_SETTINGS, isPlainObject(source.settings) ? source.settings : {});
    const matchHistory = normalizeMatchHistory(source.matchHistory, id);

    return {
      id,
      displayName: toSafeString(source.displayName, fallback.displayName, 32),
      createdAt: safeIso(source.createdAt, fallback.createdAt),
      updatedAt: safeIso(source.updatedAt, fallback.updatedAt),
      settings,
      stats: normalizeStats(source.stats),
      highScores: normalizeHighScores(source.highScores),
      matchHistory,
      achievements: normalizeAchievements(source.achievements)
    };
  }

  function normalizeStats(rawStats) {
    const fallback = createEmptyStats();
    const source = isPlainObject(rawStats) ? rawStats : fallback;
    return {
      gamesPlayed: toSafeInteger(source.gamesPlayed, fallback.gamesPlayed),
      totalScore: toSafeInteger(source.totalScore, fallback.totalScore),
      bestScore: toSafeInteger(source.bestScore, fallback.bestScore),
      bestLines: toSafeInteger(source.bestLines, fallback.bestLines),
      totalLines: toSafeInteger(source.totalLines, fallback.totalLines),
      maxLevel: Math.max(1, toSafeInteger(source.maxLevel, fallback.maxLevel)),
      totalDurationMs: toSafeInteger(source.totalDurationMs, fallback.totalDurationMs),
      longestDurationMs: toSafeInteger(source.longestDurationMs, fallback.longestDurationMs),
      totalPiecesPlaced: toSafeInteger(source.totalPiecesPlaced, fallback.totalPiecesPlaced),
      totalTetrises: toSafeInteger(source.totalTetrises, fallback.totalTetrises),
      lastPlayedAt: source.lastPlayedAt ? safeIso(source.lastPlayedAt, null) : null
    };
  }

  function normalizeHighScores(rawHighScores) {
    if (!Array.isArray(rawHighScores)) {
      return [];
    }

    return sortHighScores(
      rawHighScores.map((scoreRow) => normalizeHighScore(scoreRow)).filter(Boolean)
    ).slice(0, MAX_HIGH_SCORES);
  }

  function normalizeHighScore(rawScore) {
    if (!isPlainObject(rawScore)) {
      return null;
    }

    const playedAt = safeIso(rawScore.playedAt || rawScore.endedAt, nowIso());
    return {
      id: toSafeString(rawScore.id, createId("score"), 80),
      score: toSafeInteger(rawScore.score, 0),
      lines: toSafeInteger(rawScore.lines, 0),
      level: Math.max(1, toSafeInteger(rawScore.level, 1)),
      durationMs: toSafeInteger(rawScore.durationMs, 0),
      playedAt
    };
  }

  function normalizeMatchHistory(rawHistory, profileId) {
    if (!Array.isArray(rawHistory)) {
      return [];
    }

    return rawHistory
      .map((match) => normalizeMatch(match, profileId))
      .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt))
      .slice(0, MAX_MATCH_HISTORY);
  }

  function normalizeAchievements(rawAchievements) {
    if (!isPlainObject(rawAchievements)) {
      return {};
    }

    const achievements = {};
    Object.keys(rawAchievements).forEach((achievementId) => {
      const rawAchievement = rawAchievements[achievementId];
      if (!isPlainObject(rawAchievement)) {
        return;
      }

      achievements[achievementId] = {
        id: toSafeString(rawAchievement.id || achievementId, achievementId, 80),
        unlockedAt: safeIso(rawAchievement.unlockedAt, nowIso()),
        matchId: rawAchievement.matchId ? toSafeString(rawAchievement.matchId, "", 80) : null
      };
    });
    return achievements;
  }

  function mergeSettings(baseSettings, patch) {
    const output = deepClone(baseSettings);
    if (!isPlainObject(patch)) {
      return output;
    }

    Object.keys(patch).forEach((key) => {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        return;
      }

      const value = patch[key];
      if (value === undefined) {
        return;
      }

      if (isPlainObject(value) && isPlainObject(output[key])) {
        output[key] = mergeSettings(output[key], value);
      } else {
        output[key] = value;
      }
    });

    return output;
  }

  function normalizeMatch(rawMatch, profileId) {
    const source = isPlainObject(rawMatch) ? rawMatch : {};
    const endedAt = safeIso(source.endedAt, nowIso());
    const startedAt = safeIso(source.startedAt, endedAt);
    const inferredDuration = Math.max(0, Date.parse(endedAt) - Date.parse(startedAt));
    const lineClearCounts = normalizeLineClearCounts(source.lineClearCounts);
    const tetrises = Math.max(
      toSafeInteger(source.tetrises, lineClearCounts.tetris),
      lineClearCounts.tetris
    );

    return {
      id: toSafeString(source.id, createId("match"), 80),
      profileId,
      startedAt,
      endedAt,
      durationMs: toSafeInteger(source.durationMs, inferredDuration),
      score: toSafeInteger(source.score, 0),
      lines: toSafeInteger(source.lines, 0),
      level: Math.max(1, toSafeInteger(source.level, 1)),
      piecesPlaced: toSafeInteger(source.piecesPlaced, 0),
      tetrises,
      maxCombo: toSafeInteger(source.maxCombo, 0),
      usedHold: Boolean(source.usedHold),
      completed: source.completed !== false,
      lineClearCounts,
      metadata: isPlainObject(source.metadata) ? deepClone(source.metadata) : {}
    };
  }

  function normalizeLineClearCounts(rawCounts) {
    const source = isPlainObject(rawCounts) ? rawCounts : {};
    return {
      single: toSafeInteger(source.single, 0),
      double: toSafeInteger(source.double, 0),
      triple: toSafeInteger(source.triple, 0),
      tetris: toSafeInteger(source.tetris || source.four, 0)
    };
  }

  function listProfiles() {
    const store = loadStore();
    return Object.values(store.profiles).map((profile) => ({
      id: profile.id,
      displayName: profile.displayName,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
      stats: deepClone(profile.stats)
    }));
  }

  function getActiveProfile() {
    const store = loadStore();
    return deepClone(store.profiles[store.activeProfileId]);
  }

  function setActiveProfile(profileId) {
    const store = loadStore();
    if (!store.profiles[profileId]) {
      throw new Error(`Unknown profile: ${profileId}`);
    }
    store.activeProfileId = profileId;
    return saveStore(store).profiles[profileId];
  }

  function createProfile(displayName) {
    const store = loadStore();
    const profile = createProfileRecord(displayName || `Player ${Object.keys(store.profiles).length + 1}`);
    store.profiles[profile.id] = profile;
    store.activeProfileId = profile.id;
    return saveStore(store).profiles[profile.id];
  }

  function renameProfile(profileId, displayName) {
    const store = loadStore();
    const profile = getProfileRef(store, profileId);
    profile.displayName = toSafeString(displayName, profile.displayName, 32);
    profile.updatedAt = nowIso();
    return saveStore(store).profiles[profile.id];
  }

  function deleteProfile(profileId) {
    const store = loadStore();
    if (!store.profiles[profileId]) {
      throw new Error(`Unknown profile: ${profileId}`);
    }

    if (Object.keys(store.profiles).length === 1) {
      throw new Error("Cannot delete the only profile.");
    }

    delete store.profiles[profileId];
    if (store.activeProfileId === profileId) {
      store.activeProfileId = Object.keys(store.profiles)[0];
    }

    return saveStore(store);
  }

  function getSettings(profileId) {
    const store = loadStore();
    return deepClone(getProfileRef(store, profileId).settings);
  }

  function updateSettings(patch, profileId) {
    const store = loadStore();
    const profile = getProfileRef(store, profileId);
    profile.settings = mergeSettings(profile.settings, patch);
    profile.updatedAt = nowIso();
    return saveStore(store).profiles[profile.id].settings;
  }

  function recordMatch(matchData, profileId) {
    const store = loadStore();
    const profile = getProfileRef(store, profileId);
    const match = normalizeMatch(matchData, profile.id);

    profile.matchHistory.unshift(match);
    profile.matchHistory = profile.matchHistory
      .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt))
      .slice(0, MAX_MATCH_HISTORY);

    profile.highScores = sortHighScores([
      ...profile.highScores,
      highScoreFromMatch(match)
    ]).slice(0, MAX_HIGH_SCORES);

    applyMatchStats(profile, match);
    const unlocked = unlockAchievements(profile, match);
    profile.updatedAt = nowIso();

    const saved = saveStore(store);
    return {
      profile: saved.profiles[profile.id],
      match: deepClone(match),
      unlocked
    };
  }

  function highScoreFromMatch(match) {
    return {
      id: match.id,
      score: match.score,
      lines: match.lines,
      level: match.level,
      durationMs: match.durationMs,
      playedAt: match.endedAt
    };
  }

  function sortHighScores(scores) {
    return scores
      .filter(Boolean)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.lines !== a.lines) return b.lines - a.lines;
        if (b.level !== a.level) return b.level - a.level;
        return Date.parse(a.playedAt) - Date.parse(b.playedAt);
      });
  }

  function applyMatchStats(profile, match) {
    const stats = profile.stats;
    stats.gamesPlayed += 1;
    stats.totalScore += match.score;
    stats.bestScore = Math.max(stats.bestScore, match.score);
    stats.bestLines = Math.max(stats.bestLines, match.lines);
    stats.totalLines += match.lines;
    stats.maxLevel = Math.max(stats.maxLevel, match.level);
    stats.totalDurationMs += match.durationMs;
    stats.longestDurationMs = Math.max(stats.longestDurationMs, match.durationMs);
    stats.totalPiecesPlaced += match.piecesPlaced;
    stats.totalTetrises += match.tetrises;
    stats.lastPlayedAt = match.endedAt;
  }

  function unlockAchievements(profile, match) {
    const unlocked = [];

    ACHIEVEMENT_DEFINITIONS.forEach((definition) => {
      if (profile.achievements[definition.id]) {
        return;
      }

      if (!isAchievementUnlocked(definition.id, profile, match)) {
        return;
      }

      const record = {
        id: definition.id,
        unlockedAt: nowIso(),
        matchId: match.id
      };
      profile.achievements[definition.id] = record;
      unlocked.push({
        ...definition,
        ...record
      });
    });

    return unlocked;
  }

  function isAchievementUnlocked(achievementId, profile, match) {
    const stats = profile.stats;
    switch (achievementId) {
      case "first_match":
        return stats.gamesPlayed >= 1;
      case "score_1000":
        return stats.bestScore >= 1000;
      case "score_10000":
        return stats.bestScore >= 10000;
      case "level_5":
        return stats.maxLevel >= 5;
      case "first_tetris":
        return match.tetrises >= 1;
      case "hold_used":
        return match.usedHold;
      case "marathon_50":
        return stats.bestLines >= 50;
      case "century_lines":
        return stats.totalLines >= 100;
      case "endurance_5m":
        return stats.longestDurationMs >= 300000;
      default:
        return false;
    }
  }

  function getHighScores(limit, profileId) {
    const store = loadStore();
    const profile = getProfileRef(store, profileId);
    const count = toSafeInteger(limit, MAX_HIGH_SCORES) || MAX_HIGH_SCORES;
    return deepClone(profile.highScores.slice(0, count));
  }

  function getMatchHistory(limit, profileId) {
    const store = loadStore();
    const profile = getProfileRef(store, profileId);
    const count = toSafeInteger(limit, MAX_MATCH_HISTORY) || MAX_MATCH_HISTORY;
    return deepClone(profile.matchHistory.slice(0, count));
  }

  function getAchievements(profileId) {
    const store = loadStore();
    const profile = getProfileRef(store, profileId);
    return ACHIEVEMENT_DEFINITIONS.map((definition) => {
      const record = profile.achievements[definition.id] || null;
      return {
        ...definition,
        unlocked: Boolean(record),
        unlockedAt: record ? record.unlockedAt : null,
        matchId: record ? record.matchId : null,
        progress: achievementProgress(definition.id, profile)
      };
    });
  }

  function achievementProgress(achievementId, profile) {
    const stats = profile.stats;
    switch (achievementId) {
      case "first_match":
        return { current: Math.min(stats.gamesPlayed, 1), target: 1 };
      case "score_1000":
        return { current: Math.min(stats.bestScore, 1000), target: 1000 };
      case "score_10000":
        return { current: Math.min(stats.bestScore, 10000), target: 10000 };
      case "level_5":
        return { current: Math.min(stats.maxLevel, 5), target: 5 };
      case "century_lines":
        return { current: Math.min(stats.totalLines, 100), target: 100 };
      case "endurance_5m":
        return { current: Math.min(stats.longestDurationMs, 300000), target: 300000 };
      case "first_tetris":
        return { current: Math.min(stats.totalTetrises, 1), target: 1 };
      case "marathon_50":
        return { current: Math.min(stats.bestLines, 50), target: 50 };
      default:
        return { current: profile.achievements[achievementId] ? 1 : 0, target: 1 };
    }
  }

  function exportData(options) {
    const payload = {
      kind: EXPORT_KIND,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowIso(),
      app: "static-browser-tetris",
      store: loadStore()
    };

    if (options && options.stringify === false) {
      return payload;
    }

    return JSON.stringify(payload, null, 2);
  }

  function importData(payload, options) {
    const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
    const rawStore = parsed && parsed.kind === EXPORT_KIND ? parsed.store : parsed;
    const incomingStore = migrateStore(rawStore);
    const mode = options && options.mode ? options.mode : "replace";
    const nextStore = mode === "merge" ? mergeStores(loadStore(), incomingStore) : incomingStore;

    if (options && options.activateProfileId && nextStore.profiles[options.activateProfileId]) {
      nextStore.activeProfileId = options.activateProfileId;
    }

    return saveStore(nextStore);
  }

  function mergeStores(currentStore, incomingStore) {
    const current = normalizeStore(currentStore);
    const incoming = normalizeStore(incomingStore);
    const merged = deepClone(current);

    Object.keys(incoming.profiles).forEach((profileId) => {
      if (!merged.profiles[profileId]) {
        merged.profiles[profileId] = incoming.profiles[profileId];
        return;
      }

      merged.profiles[profileId] = mergeProfiles(merged.profiles[profileId], incoming.profiles[profileId]);
    });

    if (!merged.profiles[merged.activeProfileId]) {
      merged.activeProfileId = incoming.activeProfileId;
    }
    merged.updatedAt = nowIso();
    return merged;
  }

  function mergeProfiles(currentProfile, incomingProfile) {
    const current = normalizeProfile(currentProfile, currentProfile.id);
    const incoming = normalizeProfile(incomingProfile, incomingProfile.id);
    const incomingIsNewer = Date.parse(incoming.updatedAt) > Date.parse(current.updatedAt);
    const highScores = uniqueById([...current.highScores, ...incoming.highScores]);
    const matchHistory = uniqueById([...current.matchHistory, ...incoming.matchHistory]);

    return {
      ...current,
      displayName: incomingIsNewer ? incoming.displayName : current.displayName,
      updatedAt: incomingIsNewer ? incoming.updatedAt : current.updatedAt,
      settings: incomingIsNewer ? incoming.settings : current.settings,
      stats: mergeStats(current.stats, incoming.stats),
      highScores: sortHighScores(highScores).slice(0, MAX_HIGH_SCORES),
      matchHistory: matchHistory
        .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt))
        .slice(0, MAX_MATCH_HISTORY),
      achievements: mergeAchievements(current.achievements, incoming.achievements)
    };
  }

  function mergeStats(currentStats, incomingStats) {
    return {
      gamesPlayed: Math.max(currentStats.gamesPlayed, incomingStats.gamesPlayed),
      totalScore: Math.max(currentStats.totalScore, incomingStats.totalScore),
      bestScore: Math.max(currentStats.bestScore, incomingStats.bestScore),
      bestLines: Math.max(currentStats.bestLines, incomingStats.bestLines),
      totalLines: Math.max(currentStats.totalLines, incomingStats.totalLines),
      maxLevel: Math.max(currentStats.maxLevel, incomingStats.maxLevel),
      totalDurationMs: Math.max(currentStats.totalDurationMs, incomingStats.totalDurationMs),
      longestDurationMs: Math.max(currentStats.longestDurationMs, incomingStats.longestDurationMs),
      totalPiecesPlaced: Math.max(currentStats.totalPiecesPlaced, incomingStats.totalPiecesPlaced),
      totalTetrises: Math.max(currentStats.totalTetrises, incomingStats.totalTetrises),
      lastPlayedAt: newestIso(currentStats.lastPlayedAt, incomingStats.lastPlayedAt)
    };
  }

  function mergeAchievements(currentAchievements, incomingAchievements) {
    const merged = {
      ...currentAchievements
    };

    Object.keys(incomingAchievements).forEach((achievementId) => {
      const incoming = incomingAchievements[achievementId];
      const current = merged[achievementId];
      if (!current || Date.parse(incoming.unlockedAt) < Date.parse(current.unlockedAt)) {
        merged[achievementId] = incoming;
      }
    });

    return merged;
  }

  function newestIso(first, second) {
    if (!first) return second || null;
    if (!second) return first;
    return Date.parse(second) > Date.parse(first) ? second : first;
  }

  function uniqueById(rows) {
    const seen = new Map();
    rows.forEach((row) => {
      const key = row.id || JSON.stringify(row);
      seen.set(key, row);
    });
    return Array.from(seen.values());
  }

  function resetProfile(profileId) {
    const store = loadStore();
    const existing = getProfileRef(store, profileId);
    const fresh = createProfileRecord(existing.displayName, {
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: nowIso()
    });
    fresh.settings = deepClone(existing.settings);
    store.profiles[existing.id] = fresh;
    return saveStore(store).profiles[existing.id];
  }

  function resetAll() {
    return saveStore(createStore());
  }

  function getProfileRef(store, profileId) {
    const id = profileId || store.activeProfileId;
    if (!store.profiles[id]) {
      throw new Error(`Unknown profile: ${id}`);
    }
    return store.profiles[id];
  }

  function emitChange(store) {
    if (typeof global.dispatchEvent !== "function" || typeof global.CustomEvent !== "function") {
      return;
    }

    global.dispatchEvent(
      new global.CustomEvent("tetris:persistence-change", {
        detail: deepClone(store)
      })
    );
  }

  global.TetrisPersistence = Object.freeze({
    version: SCHEMA_VERSION,
    storageKey: STORAGE_KEY,
    exportKind: EXPORT_KIND,
    defaultSettings: deepClone(DEFAULT_SETTINGS),
    achievementDefinitions: deepClone(ACHIEVEMENT_DEFINITIONS),
    loadStore,
    saveStore,
    listProfiles,
    getActiveProfile,
    setActiveProfile,
    createProfile,
    renameProfile,
    deleteProfile,
    getSettings,
    updateSettings,
    recordMatch,
    getHighScores,
    getMatchHistory,
    getAchievements,
    exportData,
    importData,
    resetProfile,
    resetAll
  });
})(window);
