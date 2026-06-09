(function () {
  "use strict";

  const STORAGE_KEY = "tetris.shell.preferences.v1";
  const DEFAULT_CONTROLS = {
    left: "ArrowLeft",
    right: "ArrowRight",
    softDrop: "ArrowDown",
    rotateCw: "ArrowUp",
    hardDrop: "Space",
    hold: "KeyC",
    pause: "KeyP",
    start: "Enter"
  };
  const DEFAULT_CONTROL_CODES = new Set(Object.values(DEFAULT_CONTROLS));
  const MODE_META = {
    marathon: { label: "Marathon", target: "Endless" },
    sprint: { label: "Sprint", target: "40 lines" },
    ultra: { label: "Ultra", target: "2:00" },
    zen: { label: "Zen", target: "Practice" },
    custom: { label: "Custom", target: "Ruleset" }
  };
  const ACTION_TO_TOUCH = {
    left: "left",
    right: "right",
    softDrop: "down",
    rotateCw: "rotate",
    hardDrop: "drop",
    hold: "hold"
  };

  const fallbackState = {
    theme: "arcade",
    mode: "marathon",
    ghost: true,
    grid: true,
    sound: true,
    haptics: false,
    reducedMotion: false,
    das: 120,
    arr: 30,
    softDrop: 1,
    bestScore: 0,
    controls: { ...DEFAULT_CONTROLS }
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  let state = loadState();
  let captureAction = null;
  let elapsedSeconds = 0;
  let timerRunning = false;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        ...fallbackState,
        ...saved,
        controls: { ...DEFAULT_CONTROLS, ...(saved.controls || {}) }
      };
    } catch {
      return { ...fallbackState, controls: { ...DEFAULT_CONTROLS } };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      return false;
    }
    window.__tetrisShellPreferences = { ...state, controls: { ...state.controls } };
    return true;
  }

  function applyState() {
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.ghost = String(state.ghost);
    document.documentElement.dataset.grid = String(state.grid);
    document.documentElement.dataset.reducedMotion = String(state.reducedMotion);

    $$("[data-theme-option]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.themeOption === state.theme));
    });

    $$("[data-pref]").forEach((input) => {
      const key = input.dataset.pref;
      if (input.type === "checkbox") {
        input.checked = Boolean(state[key]);
      } else {
        input.value = state[key];
      }
    });

    updateRangeOutputs();
    updateModeButtons();
    renderControlBindings();
    updateBestReadout();
  }

  function updateRangeOutputs() {
    const units = {
      das: " ms",
      arr: " ms",
      softDrop: "x"
    };

    $$("output[data-output-for]").forEach((output) => {
      const key = output.dataset.outputFor;
      output.textContent = `${state[key]}${units[key] || ""}`;
    });
  }

  function updateModeButtons() {
    const meta = MODE_META[state.mode] || MODE_META.marathon;
    $("#mode-readout").textContent = meta.label;
    $("#target-readout").textContent = meta.target;

    $$("[data-mode]").forEach((button) => {
      const selected = button.dataset.mode === state.mode;
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function setMode(mode) {
    if (!MODE_META[mode]) {
      return;
    }
    state.mode = mode;
    updateModeButtons();
    saveState();
  }

  function openDialog(dialog) {
    if (!dialog) {
      return;
    }
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeDialog(dialog) {
    if (!dialog) {
      return;
    }
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }

  function bindDialogs() {
    $("#menu-open").addEventListener("click", () => openDialog($("#menu-dialog")));
    $("#settings-open").addEventListener("click", () => openDialog($("#settings-dialog")));
    $("#controls-open").addEventListener("click", () => openDialog($("#controls-dialog")));
    $("#menu-controls-open").addEventListener("click", () => {
      closeDialog($("#menu-dialog"));
      openDialog($("#controls-dialog"));
    });

    $$(".shell-dialog").forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
          closeDialog(dialog);
        }
      });
    });
  }

  function bindSettings() {
    $$("[data-theme-option]").forEach((button) => {
      button.addEventListener("click", () => {
        state.theme = button.dataset.themeOption;
        applyState();
        saveState();
      });
    });

    $$("[data-pref]").forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.pref;
        state[key] = input.type === "checkbox" ? input.checked : Number(input.value);
        applyState();
        saveState();
        if (key === "sound") {
          syncSoundButton();
        }
      });
    });
  }

  function bindModes() {
    $$("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        setMode(button.dataset.mode);
        closeDialog($("#menu-dialog"));
      });
    });
  }

  function formatCode(code) {
    const labels = {
      ArrowLeft: "Arrow Left",
      ArrowRight: "Arrow Right",
      ArrowDown: "Arrow Down",
      ArrowUp: "Arrow Up",
      Space: "Space",
      Enter: "Enter",
      Escape: "Escape"
    };

    if (labels[code]) {
      return labels[code];
    }
    if (/^Key[A-Z]$/.test(code)) {
      return code.replace("Key", "");
    }
    if (/^Digit[0-9]$/.test(code)) {
      return code.replace("Digit", "");
    }
    return code.replace(/([a-z])([A-Z])/g, "$1 $2");
  }

  function renderControlBindings() {
    $$("[data-bind-action]").forEach((button) => {
      const action = button.dataset.bindAction;
      const listening = captureAction === action;
      button.textContent = listening ? "Press key" : formatCode(state.controls[action]);
      button.classList.toggle("is-listening", listening);
      button.setAttribute("aria-pressed", String(listening));
    });
  }

  function setControlBinding(action, code) {
    const existingAction = Object.keys(state.controls).find((key) => state.controls[key] === code);
    if (existingAction && existingAction !== action) {
      state.controls[existingAction] = state.controls[action];
    }
    state.controls[action] = code;
    captureAction = null;
    renderControlBindings();
    saveState();
  }

  function bindControlRemapping() {
    $$("[data-bind-action]").forEach((button) => {
      button.addEventListener("click", () => {
        captureAction = button.dataset.bindAction;
        renderControlBindings();
      });
    });

    $("#controls-reset").addEventListener("click", () => {
      state.controls = { ...DEFAULT_CONTROLS };
      captureAction = null;
      renderControlBindings();
      saveState();
    });
  }

  function handleShellKeydown(event) {
    if (captureAction) {
      event.preventDefault();
      event.stopImmediatePropagation();
      setControlBinding(captureAction, event.code);
      return;
    }

    if (event.target.closest("dialog")) {
      return;
    }

    const action = Object.keys(state.controls).find((key) => state.controls[key] === event.code);
    const isDefaultGameKey = DEFAULT_CONTROL_CODES.has(event.code);
    if (!action && !isDefaultGameKey) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    if (!action) {
      return;
    }

    if (event.repeat && action !== "softDrop") {
      return;
    }

    triggerGameAction(action);
  }

  function triggerGameAction(action) {
    if (ACTION_TO_TOUCH[action]) {
      const button = $(`[data-action="${ACTION_TO_TOUCH[action]}"]`);
      if (button) {
        const PointerCtor = window.PointerEvent || window.Event;
        button.dispatchEvent(new PointerCtor("pointerdown", {
          bubbles: true,
          cancelable: true,
          pointerType: "keyboard"
        }));
      }
      return;
    }

    if (action === "pause") {
      $("#pause").click();
    }

    if (action === "start") {
      $("#start").click();
    }
  }

  function decorateCommandButtons() {
    const pause = $("#pause");
    const sound = $("#sound");
    if (pause) {
      const label = pause.textContent.trim() === "Resume" ? "Resume" : "Pause";
      const icon = label === "Resume" ? "icon-play" : "icon-pause";
      setButtonMarkup(pause, icon, label);
    }
    if (sound) {
      const enabled = sound.getAttribute("aria-pressed") !== "false";
      setButtonMarkup(sound, "icon-sound", enabled ? "Sound" : "Muted");
      sound.setAttribute("aria-label", enabled ? "Sound on" : "Sound off");
    }
  }

  function setButtonMarkup(button, icon, label) {
    const currentLabel = button.querySelector("span")?.textContent || button.textContent.trim();
    const currentIcon = button.querySelector("use")?.getAttribute("href");
    if (currentLabel === label && currentIcon === `#${icon}`) {
      return;
    }

    if (button.classList.contains("icon-button")) {
      button.innerHTML = `<svg aria-hidden="true"><use href="#${icon}"></use></svg><span class="sr-only">${label}</span>`;
    } else {
      button.innerHTML = `<svg aria-hidden="true"><use href="#${icon}"></use></svg><span>${label}</span>`;
    }
  }

  function syncSoundButton() {
    const sound = $("#sound");
    if (!sound) {
      return;
    }
    const enabled = sound.getAttribute("aria-pressed") !== "false";
    if (enabled !== state.sound) {
      sound.click();
    }
  }

  function bindGameUiSync() {
    const status = $("#status");
    const score = $("#score");
    const pause = $("#pause");
    const sound = $("#sound");
    const commandObserver = new MutationObserver(() => {
      decorateCommandButtons();
      updateOverlayFromStatus();
    });

    [status, pause, sound].forEach((node) => {
      if (node) {
        commandObserver.observe(node, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["aria-pressed"]
        });
      }
    });

    if (score) {
      new MutationObserver(() => updateBestFromScore()).observe(score, {
        childList: true,
        subtree: true
      });
    }

    [$("#start"), $("#pause"), $("#restart")].forEach((button) => {
      if (button) {
        button.addEventListener("click", () => {
          window.setTimeout(updateOverlayFromStatus, 0);
        });
      }
    });

    if (sound) {
      sound.addEventListener("click", () => {
        state.sound = sound.getAttribute("aria-pressed") !== "false";
        applyState();
        saveState();
      });
    }

    decorateCommandButtons();
    updateOverlayFromStatus();
  }

  function updateOverlayFromStatus() {
    const overlay = $("#board-overlay");
    const title = $("#overlay-title");
    const kicker = $("#overlay-kicker");
    const primary = $("#overlay-primary-label");
    const text = ($("#status")?.textContent || "Ready").trim();
    const normalized = text.toLowerCase();

    if (normalized.includes("playing")) {
      overlay.hidden = true;
      timerRunning = true;
      return;
    }

    overlay.hidden = false;
    title.textContent = text || "Ready";
    kicker.textContent = state.mode ? MODE_META[state.mode].label : "Tetris";
    timerRunning = false;

    if (normalized.includes("paused")) {
      primary.textContent = "Resume";
    } else if (normalized.includes("game over")) {
      primary.textContent = "Restart";
    } else {
      primary.textContent = "Start";
      elapsedSeconds = 0;
      updateClock();
    }
  }

  function bindOverlayActions() {
    $$("[data-overlay-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const action = button.dataset.overlayAction;
        const status = ($("#status")?.textContent || "").toLowerCase();
        if (action === "settings") {
          openDialog($("#settings-dialog"));
        }
        if (action === "restart") {
          $("#restart").click();
        }
        if (action === "resume" && status.includes("paused")) {
          $("#pause").click();
        }
        if (action === "resume" && status.includes("game over")) {
          $("#restart").click();
        }
        if (action === "resume" && !status.includes("paused") && !status.includes("game over")) {
          $("#start").click();
        }
      });
    });
  }

  function updateBestFromScore() {
    const value = Number(($("#score")?.textContent || "0").replace(/,/g, ""));
    if (Number.isFinite(value) && value > state.bestScore) {
      state.bestScore = value;
      updateBestReadout();
      saveState();
    }
  }

  function updateBestReadout() {
    $("#best-readout").textContent = Number(state.bestScore || 0).toLocaleString();
  }

  function updateClock() {
    const minutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
    const seconds = String(elapsedSeconds % 60).padStart(2, "0");
    $("#clock-readout").textContent = `${minutes}:${seconds}`;
  }

  function bindSecondaryUi() {
    $("#stats-toggle").addEventListener("click", () => {
      const panel = $(".stats-panel");
      panel.classList.toggle("compact");
      $("#stats-toggle").textContent = panel.classList.contains("compact") ? "Expanded" : "Compact";
    });

    $$("[data-action]").forEach((button) => {
      button.addEventListener("pointerdown", () => {
        if (state.haptics && navigator.vibrate) {
          navigator.vibrate(8);
        }
      });
    });
  }

  function startClock() {
    window.setInterval(() => {
      if (!timerRunning) {
        return;
      }
      elapsedSeconds += 1;
      updateClock();
    }, 1000);
  }

  document.addEventListener("keydown", handleShellKeydown, true);
  bindDialogs();
  bindSettings();
  bindModes();
  bindControlRemapping();
  bindOverlayActions();
  bindSecondaryUi();
  bindGameUiSync();
  applyState();
  syncSoundButton();
  startClock();
  saveState();
})();
