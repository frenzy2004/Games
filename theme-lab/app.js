"use strict";

const PIECE_KEYS = ["I", "O", "T", "S", "Z", "J", "L"];

const PIECE_SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [0, 1, 1, 0],
    [0, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  T: [
    [0, 1, 0, 0],
    [1, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  S: [
    [0, 1, 1, 0],
    [1, 1, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  Z: [
    [1, 1, 0, 0],
    [0, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  J: [
    [1, 0, 0, 0],
    [1, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  L: [
    [0, 0, 1, 0],
    [1, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
};

const PREVIEW_CELLS = [
  { x: 4, y: 1, piece: "I" },
  { x: 4, y: 2, piece: "I" },
  { x: 4, y: 3, piece: "I" },
  { x: 4, y: 4, piece: "I" },
  { x: 7, y: 6, piece: "T" },
  { x: 6, y: 7, piece: "T" },
  { x: 7, y: 7, piece: "T" },
  { x: 8, y: 7, piece: "T" },
  { x: 2, y: 9, piece: "S" },
  { x: 3, y: 9, piece: "S" },
  { x: 1, y: 10, piece: "S" },
  { x: 2, y: 10, piece: "S" },
  { x: 6, y: 11, piece: "Z" },
  { x: 7, y: 11, piece: "Z" },
  { x: 7, y: 12, piece: "Z" },
  { x: 8, y: 12, piece: "Z" },
  { x: 0, y: 15, piece: "J" },
  { x: 0, y: 16, piece: "J" },
  { x: 1, y: 16, piece: "J" },
  { x: 2, y: 16, piece: "J" },
  { x: 7, y: 15, piece: "O" },
  { x: 8, y: 15, piece: "O" },
  { x: 7, y: 16, piece: "O" },
  { x: 8, y: 16, piece: "O" },
  { x: 1, y: 18, piece: "L" },
  { x: 2, y: 18, piece: "L" },
  { x: 3, y: 18, piece: "L" },
  { x: 3, y: 17, piece: "L" },
  { x: 0, y: 19, piece: "I" },
  { x: 1, y: 19, piece: "I" },
  { x: 2, y: 19, piece: "I" },
  { x: 3, y: 19, piece: "I" },
  { x: 5, y: 19, piece: "T" },
  { x: 6, y: 19, piece: "T" },
  { x: 7, y: 19, piece: "T" },
  { x: 6, y: 18, piece: "T" },
  { x: 8, y: 19, piece: "Z" },
  { x: 9, y: 19, piece: "Z" },
];

const GHOST_CELLS = [
  { x: 4, y: 14 },
  { x: 4, y: 15 },
  { x: 4, y: 16 },
  { x: 4, y: 17 },
];

const TOKEN_CONTROLS = [
  { key: "background", label: "Background" },
  { key: "surface", label: "Game Surface" },
  { key: "panel", label: "Panel" },
  { key: "text", label: "Text" },
  { key: "muted", label: "Muted Text" },
  { key: "accent", label: "Accent" },
  { key: "warning", label: "Warning" },
  { key: "danger", label: "Danger" },
  { key: "board", label: "Board Well" },
  { key: "grid", label: "Grid Lines" },
  { key: "ghost", label: "Ghost Piece" },
];

const SKIN_CONTROLS = [
  { key: "cellGap", label: "Cell Gap", min: 0, max: 6, unit: "px" },
  { key: "cellRadius", label: "Cell Radius", min: 0, max: 9, unit: "px" },
  { key: "borderWidth", label: "Board Border", min: 0, max: 6, unit: "px" },
  { key: "glow", label: "Glow", min: 0, max: 100, unit: "%" },
  { key: "gridOpacity", label: "Grid Opacity", min: 0, max: 100, unit: "%" },
];

const PIECE_PALETTES = [
  {
    name: "Guideline",
    pieces: {
      I: "#39c6f4",
      O: "#f7d44c",
      T: "#b56cf0",
      S: "#56d364",
      Z: "#ff5c70",
      J: "#5a8df7",
      L: "#ff9f43",
    },
  },
  {
    name: "Color Safe",
    pieces: {
      I: "#56b4e9",
      O: "#f0e442",
      T: "#cc79a7",
      S: "#009e73",
      Z: "#d55e00",
      J: "#0072b2",
      L: "#e69f00",
    },
  },
  {
    name: "Arcade Pop",
    pieces: {
      I: "#00e5ff",
      O: "#ffe66d",
      T: "#c77dff",
      S: "#80ed99",
      Z: "#ff5d8f",
      J: "#4d96ff",
      L: "#ffb703",
    },
  },
  {
    name: "Soft Blocks",
    pieces: {
      I: "#89c2d9",
      O: "#ffd166",
      T: "#cdb4db",
      S: "#95d5b2",
      Z: "#ffadad",
      J: "#a0c4ff",
      L: "#ffc6a8",
    },
  },
  {
    name: "Signal",
    pieces: {
      I: "#2ec4b6",
      O: "#ffca3a",
      T: "#9b5de5",
      S: "#8ac926",
      Z: "#ff595e",
      J: "#1982c4",
      L: "#f77f00",
    },
  },
];

const BOARD_SKINS = [
  {
    name: "Glass Grid",
    skin: {
      cellGap: 2,
      cellRadius: 3,
      borderWidth: 2,
      glow: 45,
      gridOpacity: 70,
      pieceStyle: "beveled",
      boardStyle: "well",
      checker: false,
    },
  },
  {
    name: "Flat Arena",
    skin: {
      cellGap: 1,
      cellRadius: 1,
      borderWidth: 1,
      glow: 8,
      gridOpacity: 38,
      pieceStyle: "flat",
      boardStyle: "flat",
      checker: false,
    },
  },
  {
    name: "Pixel Cabinet",
    skin: {
      cellGap: 3,
      cellRadius: 0,
      borderWidth: 4,
      glow: 28,
      gridOpacity: 88,
      pieceStyle: "flat",
      boardStyle: "cabinet",
      checker: true,
    },
  },
  {
    name: "Outline Pro",
    skin: {
      cellGap: 2,
      cellRadius: 5,
      borderWidth: 2,
      glow: 14,
      gridOpacity: 56,
      pieceStyle: "outline",
      boardStyle: "focus",
      checker: false,
    },
  },
];

const PRESETS = [
  {
    name: "Neon Arcade",
    colors: {
      background: "#0d1017",
      surface: "#171b26",
      panel: "#212633",
      text: "#f6f7fb",
      muted: "#a7b1c2",
      accent: "#00d1b2",
      warning: "#f6c453",
      danger: "#ff5a76",
      board: "#070a10",
      grid: "#263244",
      ghost: "#9ba8b7",
    },
    pieces: PIECE_PALETTES[0].pieces,
    skin: BOARD_SKINS[0].skin,
  },
  {
    name: "Tournament Light",
    colors: {
      background: "#f4f7fb",
      surface: "#ffffff",
      panel: "#e9eef5",
      text: "#17202a",
      muted: "#546173",
      accent: "#007c89",
      warning: "#b35f00",
      danger: "#c5304f",
      board: "#dce5ef",
      grid: "#b8c6d6",
      ghost: "#596579",
    },
    pieces: PIECE_PALETTES[1].pieces,
    skin: BOARD_SKINS[1].skin,
  },
  {
    name: "CRT Cabinet",
    colors: {
      background: "#10130f",
      surface: "#172018",
      panel: "#223024",
      text: "#f2ffe8",
      muted: "#a9c2a4",
      accent: "#6dff8f",
      warning: "#ffd166",
      danger: "#ff6b6b",
      board: "#060906",
      grid: "#2e4730",
      ghost: "#b0c4ad",
    },
    pieces: {
      I: "#65e4ff",
      O: "#ffe45e",
      T: "#c9a0ff",
      S: "#8cff98",
      Z: "#ff7171",
      J: "#7cb7ff",
      L: "#ffb15e",
    },
    skin: BOARD_SKINS[2].skin,
  },
  {
    name: "Studio Night",
    colors: {
      background: "#151515",
      surface: "#202020",
      panel: "#2b2b2b",
      text: "#f4f1ea",
      muted: "#b7b0a3",
      accent: "#f28f3b",
      warning: "#f4d35e",
      danger: "#ee4266",
      board: "#090909",
      grid: "#414141",
      ghost: "#bfb7aa",
    },
    pieces: PIECE_PALETTES[4].pieces,
    skin: BOARD_SKINS[3].skin,
  },
  {
    name: "Candy Stack",
    colors: {
      background: "#fff7fb",
      surface: "#ffffff",
      panel: "#f3edf8",
      text: "#241f2e",
      muted: "#685c75",
      accent: "#2a9d8f",
      warning: "#e9a227",
      danger: "#d64072",
      board: "#ebe4f2",
      grid: "#c9bfd4",
      ghost: "#70667d",
    },
    pieces: PIECE_PALETTES[3].pieces,
    skin: BOARD_SKINS[0].skin,
  },
];

const DEFAULT_THEME = cloneTheme(PRESETS[0]);
const STORAGE_KEY = "tetris.themeLab.current";
const NUMBER_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

let theme = loadInitialTheme();
let activePresetName = findMatchingPreset(theme) || theme.name || PRESETS[0].name;
let toastTimer = 0;

const elements = {};

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  renderStaticControls();
  bindEvents();
  syncAll();
});

function cacheElements() {
  elements.previewBoard = document.querySelector("#previewBoard");
  elements.nextQueue = document.querySelector("#nextQueue");
  elements.presetGrid = document.querySelector("#presetGrid");
  elements.tokenControls = document.querySelector("#tokenControls");
  elements.pieceControls = document.querySelector("#pieceControls");
  elements.piecePaletteButtons = document.querySelector("#piecePaletteButtons");
  elements.skinGrid = document.querySelector("#skinGrid");
  elements.skinControls = document.querySelector("#skinControls");
  elements.cssOutput = document.querySelector("#cssOutput");
  elements.jsonOutput = document.querySelector("#jsonOutput");
  elements.contrastReport = document.querySelector("#contrastReport");
  elements.accessibilityScore = document.querySelector("#accessibilityScore");
  elements.themeNameBadge = document.querySelector("#themeNameBadge");
  elements.skinNameBadge = document.querySelector("#skinNameBadge");
  elements.contrastBadge = document.querySelector("#contrastBadge");
  elements.jsonMessage = document.querySelector("#jsonMessage");
  elements.importFile = document.querySelector("#importFile");
  elements.toast = document.querySelector("#toast");
}

function renderStaticControls() {
  renderBoardPreview();
  renderQueue();
  renderPresets();
  renderTokenControls();
  renderPiecePalettes();
  renderPieceControls();
  renderSkins();
  renderSkinControls();
}

function bindEvents() {
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.addEventListener("click", () => activateTab(button.dataset.tab));
  });

  document.querySelector("#randomizeTheme").addEventListener("click", () => {
    theme = randomTheme();
    activePresetName = theme.name;
    syncAll();
    showToast("Random theme applied");
  });

  document.querySelector("#resetTheme").addEventListener("click", () => {
    const preset = PRESETS.find((item) => item.name === activePresetName) || PRESETS[0];
    theme = cloneTheme(preset);
    activePresetName = preset.name;
    syncAll();
    showToast("Preset reset");
  });

  document.querySelector("#copyCss").addEventListener("click", () => {
    copyText(elements.cssOutput.value, "CSS copied");
  });

  document.querySelector("#downloadCss").addEventListener("click", () => {
    downloadFile("tetris-theme.css", elements.cssOutput.value, "text/css");
  });

  document.querySelector("#copySummary").addEventListener("click", () => {
    copyText(buildSummary(), "Summary copied");
  });

  document.querySelector("#copyJson").addEventListener("click", () => {
    copyText(elements.jsonOutput.value, "JSON copied");
  });

  document.querySelector("#downloadJson").addEventListener("click", () => {
    downloadFile(`${slugify(theme.name || "tetris-theme")}.json`, buildThemeJson(), "application/json");
  });

  document.querySelector("#uploadJson").addEventListener("click", () => {
    elements.importFile.click();
  });

  elements.importFile.addEventListener("change", handleFileImport);

  document.querySelector("#applyJson").addEventListener("click", () => {
    applyJsonFromTextarea();
  });

  document.querySelector("#reformatJson").addEventListener("click", () => {
    reformatJson();
  });
}

function activateTab(tabName) {
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });
}

function renderBoardPreview() {
  const fragment = document.createDocumentFragment();
  const filledMap = new Map(PREVIEW_CELLS.map((cell) => [`${cell.x}:${cell.y}`, cell.piece]));
  const ghostSet = new Set(GHOST_CELLS.map((cell) => `${cell.x}:${cell.y}`));

  for (let y = 0; y < 20; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      const key = `${x}:${y}`;
      const cell = document.createElement("span");
      const piece = filledMap.get(key);
      cell.className = "board-cell";
      if (piece) {
        cell.classList.add("filled", `piece-${piece.toLowerCase()}`);
      } else if (ghostSet.has(key)) {
        cell.classList.add("ghost");
      }
      fragment.append(cell);
    }
  }

  elements.previewBoard.replaceChildren(fragment);
}

function renderQueue() {
  elements.nextQueue.replaceChildren(
    createMiniPiece("L"),
    createMiniPiece("S"),
    createMiniPiece("O"),
    createMiniPiece("J"),
  );

  document.querySelectorAll(".mini-piece[data-mini-piece]").forEach((target) => {
    target.replaceChildren(...Array.from(createMiniPiece(target.dataset.miniPiece).children));
  });
}

function createMiniPiece(pieceKey) {
  const wrapper = document.createElement("div");
  wrapper.className = "mini-piece";
  wrapper.setAttribute("aria-label", `${pieceKey} piece`);

  PIECE_SHAPES[pieceKey].forEach((row) => {
    row.forEach((filled) => {
      const cell = document.createElement("span");
      cell.className = "mini-cell";
      if (filled) {
        cell.classList.add("filled", `piece-${pieceKey.toLowerCase()}`);
      }
      wrapper.append(cell);
    });
  });

  return wrapper;
}

function renderPresets() {
  elements.presetGrid.replaceChildren(
    ...PRESETS.map((preset) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "preset-card";
      button.dataset.preset = preset.name;
      button.innerHTML = `
        <strong>${escapeHtml(preset.name)}</strong>
        <span class="preset-swatches">${buildSwatches([preset.colors.background, preset.colors.accent, preset.colors.text, ...PIECE_KEYS.map((key) => preset.pieces[key])])}</span>
      `;
      button.addEventListener("click", () => {
        theme = cloneTheme(preset);
        activePresetName = preset.name;
        syncAll();
        showToast(`${preset.name} applied`);
      });
      return button;
    }),
  );
}

function renderTokenControls() {
  elements.tokenControls.replaceChildren(
    ...TOKEN_CONTROLS.map((control) => {
      const card = document.createElement("div");
      card.className = "control-card";
      card.innerHTML = `
        <label for="token-${control.key}">${escapeHtml(control.label)}</label>
        <div class="color-row">
          <input id="token-${control.key}" type="color" data-token="${control.key}" aria-label="${escapeHtml(control.label)} color">
          <input type="text" data-token-text="${control.key}" spellcheck="false" aria-label="${escapeHtml(control.label)} hex value">
        </div>
      `;
      const colorInput = card.querySelector("[data-token]");
      const textInput = card.querySelector("[data-token-text]");

      colorInput.addEventListener("input", () => {
        setColorToken(control.key, colorInput.value);
        textInput.value = colorInput.value.toUpperCase();
      });

      textInput.addEventListener("change", () => {
        const normalized = normalizeHex(textInput.value);
        if (!normalized) {
          textInput.value = theme.colors[control.key].toUpperCase();
          showToast("Use a valid hex color");
          return;
        }
        setColorToken(control.key, normalized);
      });

      return card;
    }),
  );
}

function renderPiecePalettes() {
  elements.piecePaletteButtons.replaceChildren(
    ...PIECE_PALETTES.map((palette) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "palette-button";
      button.textContent = palette.name;
      button.addEventListener("click", () => {
        theme.pieces = { ...palette.pieces };
        activePresetName = "Custom";
        syncAll();
        showToast(`${palette.name} palette applied`);
      });
      return button;
    }),
  );
}

function renderPieceControls() {
  elements.pieceControls.replaceChildren(
    ...PIECE_KEYS.map((pieceKey) => {
      const card = document.createElement("div");
      card.className = `piece-card piece-${pieceKey.toLowerCase()}`;
      card.innerHTML = `
        <label for="piece-${pieceKey}">${pieceKey} Piece</label>
        <div class="color-row">
          <input id="piece-${pieceKey}" type="color" data-piece="${pieceKey}" aria-label="${pieceKey} piece color">
          <input type="text" data-piece-text="${pieceKey}" spellcheck="false" aria-label="${pieceKey} piece hex value">
        </div>
      `;

      const colorInput = card.querySelector("[data-piece]");
      const textInput = card.querySelector("[data-piece-text]");

      colorInput.addEventListener("input", () => {
        setPieceColor(pieceKey, colorInput.value);
        textInput.value = colorInput.value.toUpperCase();
      });

      textInput.addEventListener("change", () => {
        const normalized = normalizeHex(textInput.value);
        if (!normalized) {
          textInput.value = theme.pieces[pieceKey].toUpperCase();
          showToast("Use a valid hex color");
          return;
        }
        setPieceColor(pieceKey, normalized);
      });

      return card;
    }),
  );
}

function renderSkins() {
  elements.skinGrid.replaceChildren(
    ...BOARD_SKINS.map((skinPreset) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skin-card";
      button.dataset.skin = skinPreset.name;
      button.innerHTML = `
        <strong>${escapeHtml(skinPreset.name)}</strong>
        <span class="skin-sample" aria-hidden="true">${buildSkinSample(skinPreset)}</span>
      `;
      button.addEventListener("click", () => {
        theme.skin = { ...skinPreset.skin };
        activePresetName = findMatchingPreset(theme) || "Custom";
        syncAll();
        showToast(`${skinPreset.name} skin applied`);
      });
      return button;
    }),
  );
}

function renderSkinControls() {
  elements.skinControls.replaceChildren(
    ...SKIN_CONTROLS.map((control) => {
      const card = document.createElement("div");
      card.className = "slider-card";
      card.innerHTML = `
        <label for="skin-${control.key}">${escapeHtml(control.label)}</label>
        <input id="skin-${control.key}" type="range" min="${control.min}" max="${control.max}" step="1" data-skin="${control.key}">
        <span class="range-value" data-skin-value="${control.key}"></span>
      `;
      const input = card.querySelector("[data-skin]");
      input.addEventListener("input", () => {
        theme.skin[control.key] = Number(input.value);
        activePresetName = findMatchingPreset(theme) || "Custom";
        syncAll({ skipInputs: false });
      });
      return card;
    }),
  );
}

function buildSwatches(colors) {
  return colors
    .slice(0, 7)
    .map((color) => `<span class="swatch" style="background:${escapeHtml(color)}"></span>`)
    .join("");
}

function buildSkinSample(skinPreset) {
  const classes = skinPreset.skin.pieceStyle === "outline" ? "skin-dot outline" : "skin-dot";
  return Array.from({ length: 18 }, (_, index) => {
    const color = index % 3 === 0 ? "var(--lab-accent)" : index % 3 === 1 ? "var(--lab-warn)" : "var(--lab-danger)";
    const opacity = skinPreset.skin.checker && index % 2 === 0 ? "0.55" : "1";
    return `<span class="${classes}" style="--sample-color:${color};opacity:${opacity};border-radius:${skinPreset.skin.cellRadius}px"></span>`;
  }).join("");
}

function setColorToken(key, value) {
  theme.colors[key] = normalizeHex(value) || value;
  activePresetName = findMatchingPreset(theme) || "Custom";
  syncAll();
}

function setPieceColor(pieceKey, value) {
  theme.pieces[pieceKey] = normalizeHex(value) || value;
  activePresetName = findMatchingPreset(theme) || "Custom";
  syncAll();
}

function syncAll(options = {}) {
  applyCssVariables();
  applyPieceStyleClasses();
  syncInputs(options);
  updatePresetStates();
  updateSkinStates();
  updateOutputs();
  updateContrast();
  persistTheme();
}

function applyCssVariables() {
  const root = document.documentElement;
  Object.entries(theme.colors).forEach(([key, value]) => {
    root.style.setProperty(`--tetris-${kebab(key)}`, value);
  });
  PIECE_KEYS.forEach((pieceKey) => {
    root.style.setProperty(`--piece-${pieceKey.toLowerCase()}`, theme.pieces[pieceKey]);
  });
  root.style.setProperty("--board-cell-gap", `${theme.skin.cellGap}px`);
  root.style.setProperty("--board-cell-radius", `${theme.skin.cellRadius}px`);
  root.style.setProperty("--board-border-width", `${theme.skin.borderWidth}px`);
  root.style.setProperty("--board-glow-opacity", String(theme.skin.glow / 100));
  root.style.setProperty("--board-grid-opacity", String(theme.skin.gridOpacity / 100));
}

function applyPieceStyleClasses() {
  const style = theme.skin.pieceStyle || "beveled";
  document.querySelectorAll(".board-cell, .mini-cell").forEach((cell) => {
    cell.classList.toggle("flat", style === "flat");
    cell.classList.toggle("outline", style === "outline");
  });
}

function syncInputs(options = {}) {
  if (!options.skipInputs) {
    TOKEN_CONTROLS.forEach((control) => {
      const value = theme.colors[control.key];
      const colorInput = document.querySelector(`[data-token="${control.key}"]`);
      const textInput = document.querySelector(`[data-token-text="${control.key}"]`);
      if (colorInput) colorInput.value = value;
      if (textInput) textInput.value = value.toUpperCase();
    });

    PIECE_KEYS.forEach((pieceKey) => {
      const value = theme.pieces[pieceKey];
      const colorInput = document.querySelector(`[data-piece="${pieceKey}"]`);
      const textInput = document.querySelector(`[data-piece-text="${pieceKey}"]`);
      if (colorInput) colorInput.value = value;
      if (textInput) textInput.value = value.toUpperCase();
    });

    SKIN_CONTROLS.forEach((control) => {
      const input = document.querySelector(`[data-skin="${control.key}"]`);
      const output = document.querySelector(`[data-skin-value="${control.key}"]`);
      if (input) input.value = theme.skin[control.key];
      if (output) output.textContent = `${theme.skin[control.key]}${control.unit}`;
    });
  }

  elements.themeNameBadge.textContent = theme.name || activePresetName || "Custom";
  elements.skinNameBadge.textContent = findMatchingSkin(theme.skin) || "Custom Skin";
}

function updatePresetStates() {
  const match = findMatchingPreset(theme);
  document.querySelectorAll("[data-preset]").forEach((button) => {
    button.classList.toggle("active", button.dataset.preset === match);
  });
  if (match) {
    activePresetName = match;
  }
}

function updateSkinStates() {
  const match = findMatchingSkin(theme.skin);
  document.querySelectorAll("[data-skin]").forEach((button) => {
    if (button.classList.contains("skin-card")) {
      button.classList.toggle("active", button.dataset.skin === match);
    }
  });
}

function updateOutputs() {
  elements.cssOutput.value = buildCssVariables();
  if (document.activeElement !== elements.jsonOutput) {
    elements.jsonOutput.value = buildThemeJson();
  }
}

function updateContrast() {
  const rows = getContrastRows(theme);
  const passCount = rows.filter((row) => row.status !== "fail").length;
  elements.accessibilityScore.textContent = `${passCount}/${rows.length}`;
  elements.contrastBadge.textContent = `${passCount}/${rows.length} contrast checks`;

  elements.contrastReport.replaceChildren(
    ...rows.map((row) => {
      const item = document.createElement("div");
      item.className = "contrast-row";
      item.innerHTML = `
        <div>
          <strong>${escapeHtml(row.name)}</strong>
          <span>${row.ratio}:1 against ${escapeHtml(row.target)}</span>
        </div>
        <em class="contrast-mark ${row.status}">${row.label}</em>
      `;
      return item;
    }),
  );
}

function getContrastRows(currentTheme) {
  const pairs = [
    {
      name: "Text on Surface",
      foreground: currentTheme.colors.text,
      background: currentTheme.colors.surface,
      target: "4.5 AA",
      threshold: 4.5,
    },
    {
      name: "Muted on Panel",
      foreground: currentTheme.colors.muted,
      background: currentTheme.colors.panel,
      target: "4.5 AA",
      threshold: 4.5,
    },
    {
      name: "Accent on Background",
      foreground: currentTheme.colors.accent,
      background: currentTheme.colors.background,
      target: "3.0 UI",
      threshold: 3,
    },
    {
      name: "Danger on Surface",
      foreground: currentTheme.colors.danger,
      background: currentTheme.colors.surface,
      target: "3.0 UI",
      threshold: 3,
    },
    {
      name: "Ghost on Board",
      foreground: currentTheme.colors.ghost,
      background: currentTheme.colors.board,
      target: "3.0 piece",
      threshold: 3,
    },
    ...PIECE_KEYS.map((pieceKey) => ({
      name: `${pieceKey} Piece on Board`,
      foreground: currentTheme.pieces[pieceKey],
      background: currentTheme.colors.board,
      target: "3.0 piece",
      threshold: 3,
    })),
  ];

  return pairs.map((pair) => {
    const ratio = contrastRatio(pair.foreground, pair.background);
    let status = "fail";
    let label = "Fail";
    if (ratio >= 7 && pair.threshold >= 4.5) {
      status = "pass";
      label = "AAA";
    } else if (ratio >= pair.threshold) {
      status = "pass";
      label = "Pass";
    } else if (ratio >= pair.threshold * 0.82) {
      status = "warn";
      label = "Near";
    }
    return {
      ...pair,
      ratio: NUMBER_FORMAT.format(ratio),
      status,
      label,
    };
  });
}

function buildCssVariables() {
  const lines = [
    ":root {",
    `  --tetris-bg: ${theme.colors.background};`,
    `  --tetris-surface: ${theme.colors.surface};`,
    `  --tetris-panel: ${theme.colors.panel};`,
    `  --tetris-text: ${theme.colors.text};`,
    `  --tetris-muted: ${theme.colors.muted};`,
    `  --tetris-accent: ${theme.colors.accent};`,
    `  --tetris-warning: ${theme.colors.warning};`,
    `  --tetris-danger: ${theme.colors.danger};`,
    `  --tetris-board: ${theme.colors.board};`,
    `  --tetris-grid: ${theme.colors.grid};`,
    `  --tetris-ghost: ${theme.colors.ghost};`,
    ...PIECE_KEYS.map((pieceKey) => `  --piece-${pieceKey.toLowerCase()}: ${theme.pieces[pieceKey]};`),
    `  --board-cell-gap: ${theme.skin.cellGap}px;`,
    `  --board-cell-radius: ${theme.skin.cellRadius}px;`,
    `  --board-border-width: ${theme.skin.borderWidth}px;`,
    `  --board-grid-opacity: ${(theme.skin.gridOpacity / 100).toFixed(2)};`,
    `  --board-glow-opacity: ${(theme.skin.glow / 100).toFixed(2)};`,
    "}",
    "",
    `.tetris-board {`,
    `  background: var(--tetris-board);`,
    `  color: var(--tetris-text);`,
    `  gap: var(--board-cell-gap);`,
    `}`,
  ];
  return lines.join("\n");
}

function buildThemeJson() {
  return JSON.stringify(normalizeTheme(theme), null, 2);
}

function buildSummary() {
  const contrastRows = getContrastRows(theme);
  const failures = contrastRows.filter((row) => row.status === "fail");
  return [
    `Theme: ${theme.name || "Custom"}`,
    `Skin: ${findMatchingSkin(theme.skin) || "Custom Skin"}`,
    `Contrast: ${contrastRows.length - failures.length}/${contrastRows.length} passing`,
    `Pieces: ${PIECE_KEYS.map((key) => `${key} ${theme.pieces[key]}`).join(", ")}`,
  ].join("\n");
}

function applyJsonFromTextarea() {
  try {
    const parsed = JSON.parse(elements.jsonOutput.value);
    theme = normalizeTheme(parsed);
    activePresetName = findMatchingPreset(theme) || theme.name || "Custom";
    elements.jsonMessage.textContent = "Theme JSON applied.";
    syncAll();
  } catch (error) {
    elements.jsonMessage.textContent = `Invalid JSON: ${error.message}`;
  }
}

function reformatJson() {
  try {
    elements.jsonOutput.value = JSON.stringify(JSON.parse(elements.jsonOutput.value), null, 2);
    elements.jsonMessage.textContent = "Theme JSON formatted.";
  } catch (error) {
    elements.jsonMessage.textContent = `Invalid JSON: ${error.message}`;
  }
}

function handleFileImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      theme = normalizeTheme(JSON.parse(String(reader.result)));
      activePresetName = findMatchingPreset(theme) || theme.name || "Imported";
      syncAll();
      activateTab("share");
      showToast("Theme imported");
    } catch (error) {
      showToast(`Import failed: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  });
  reader.readAsText(file);
}

function normalizeTheme(input) {
  const base = cloneTheme(DEFAULT_THEME);
  const source = input && typeof input === "object" ? input : {};
  const colors = source.colors && typeof source.colors === "object" ? source.colors : {};
  const pieces = source.pieces && typeof source.pieces === "object" ? source.pieces : {};
  const skin = source.skin && typeof source.skin === "object" ? source.skin : {};

  base.name = typeof source.name === "string" && source.name.trim() ? source.name.trim() : "Custom";

  Object.keys(base.colors).forEach((key) => {
    base.colors[key] = normalizeHex(colors[key]) || base.colors[key];
  });

  PIECE_KEYS.forEach((pieceKey) => {
    base.pieces[pieceKey] = normalizeHex(pieces[pieceKey]) || base.pieces[pieceKey];
  });

  SKIN_CONTROLS.forEach((control) => {
    base.skin[control.key] = clampNumber(skin[control.key], control.min, control.max, base.skin[control.key]);
  });

  base.skin.pieceStyle = ["beveled", "flat", "outline"].includes(skin.pieceStyle) ? skin.pieceStyle : base.skin.pieceStyle;
  base.skin.boardStyle = typeof skin.boardStyle === "string" ? skin.boardStyle : base.skin.boardStyle;
  base.skin.checker = Boolean(skin.checker);

  return base;
}

function cloneTheme(source) {
  return {
    name: source.name,
    colors: { ...source.colors },
    pieces: { ...source.pieces },
    skin: { ...source.skin },
  };
}

function loadInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return normalizeTheme(JSON.parse(saved));
    }
  } catch (error) {
    console.warn("Theme Lab could not restore saved theme", error);
  }
  return cloneTheme(DEFAULT_THEME);
}

function persistTheme() {
  try {
    localStorage.setItem(STORAGE_KEY, buildThemeJson());
  } catch (error) {
    console.warn("Theme Lab could not save theme", error);
  }
}

function randomTheme() {
  const hue = Math.floor(Math.random() * 360);
  const dark = Math.random() > 0.32;
  const randomPieces = {};
  PIECE_KEYS.forEach((pieceKey, index) => {
    randomPieces[pieceKey] = hslToHex((hue + index * 47) % 360, 74, dark ? 58 : 46);
  });

  return {
    name: "Custom Random",
    colors: {
      background: dark ? hslToHex(hue, 18, 8) : hslToHex(hue, 20, 96),
      surface: dark ? hslToHex(hue + 10, 18, 14) : "#ffffff",
      panel: dark ? hslToHex(hue + 20, 17, 20) : hslToHex(hue + 20, 22, 91),
      text: dark ? "#f7f9fc" : "#171c22",
      muted: dark ? hslToHex(hue + 30, 14, 72) : hslToHex(hue + 30, 14, 35),
      accent: hslToHex(hue + 155, 78, dark ? 52 : 34),
      warning: hslToHex(42, 86, dark ? 62 : 38),
      danger: hslToHex(346, 78, dark ? 64 : 43),
      board: dark ? "#06080a" : hslToHex(hue, 22, 88),
      grid: dark ? hslToHex(hue + 18, 18, 27) : hslToHex(hue + 18, 20, 73),
      ghost: dark ? hslToHex(hue + 30, 18, 76) : hslToHex(hue + 30, 15, 42),
    },
    pieces: randomPieces,
    skin: cloneTheme({ ...DEFAULT_THEME, skin: BOARD_SKINS[Math.floor(Math.random() * BOARD_SKINS.length)].skin }).skin,
  };
}

function contrastRatio(foreground, background) {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hexToRgb(hex) {
  const normalized = normalizeHex(hex) || "#000000";
  return [1, 3, 5].map((start) => Number.parseInt(normalized.slice(start, start + 2), 16));
}

function normalizeHex(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  const shorthand = /^#?([a-f\d])([a-f\d])([a-f\d])$/i.exec(trimmed);
  if (shorthand) {
    return `#${shorthand.slice(1).map((part) => part + part).join("")}`.toUpperCase();
  }
  const full = /^#?([a-f\d]{6})$/i.exec(trimmed);
  return full ? `#${full[1]}`.toUpperCase() : "";
}

function hslToHex(hue, saturation, lightness) {
  const s = saturation / 100;
  const l = lightness / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  const ranges = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ];
  const [r, g, b] = ranges[Math.floor(((hue % 360) + 360) % 360 / 60)];
  return `#${[r, g, b]
    .map((channel) => Math.round((channel + m) * 255).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function findMatchingPreset(currentTheme) {
  const normalized = JSON.stringify(normalizeComparableTheme(currentTheme));
  const match = PRESETS.find((preset) => JSON.stringify(normalizeComparableTheme(preset)) === normalized);
  return match ? match.name : "";
}

function findMatchingSkin(currentSkin) {
  const normalized = JSON.stringify(currentSkin);
  const match = BOARD_SKINS.find((skinPreset) => JSON.stringify(skinPreset.skin) === normalized);
  return match ? match.name : "";
}

function normalizeComparableTheme(currentTheme) {
  const normalized = normalizeTheme(currentTheme);
  normalized.name = "";
  return normalized;
}

function kebab(value) {
  return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "tetris-theme";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function copyText(text, successMessage) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.append(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
    }
    showToast(successMessage);
  } catch (error) {
    showToast(`Copy failed: ${error.message}`);
  }
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("visible");
  }, 2200);
}
