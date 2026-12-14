import {
  ACHIEVEMENTS,
  BUTTON_STYLES,
  EVENT_TYPES,
  THEMES,
  UPGRADES,
  advance,
  beginEvent,
  buttonStyleById,
  createState,
  deriveState,
  deserializeSave,
  exportSave,
  formatDuration,
  formatNumber,
  formatRate,
  isUpgradeUnlocked,
  leaderboardSnapshot,
  maybeStartEvent,
  ownedUpgradeCount,
  press,
  prestige,
  prestigePreview,
  purchaseUpgrade,
  quoteUpgrade,
  resetProgress,
  syncUnlocks,
  themeById,
  upgradeIsRevealed
} from "./game.js";

const SAVE_KEY = "the-button-save-v1";
const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map(achievement => [achievement.id, achievement]));
const THEME_COLORS = {
  control: "#0c0b0a",
  blueprint: "#071219",
  paper: "#e8e1d2"
};

const getById = id => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element;
};

const refs = {
  app: getById("app"),
  soundToggle: getById("soundToggle"),
  soundState: getById("soundState"),
  openStats: getById("openStats"),
  openAchievements: getById("openAchievements"),
  openSettings: getById("openSettings"),
  buttonsValue: getById("buttonsValue"),
  lifetimeValue: getById("lifetimeValue"),
  bpsValue: getById("bpsValue"),
  clickValue: getById("clickValue"),
  eventBanner: getById("eventBanner"),
  eventTag: getById("eventTag"),
  eventName: getById("eventName"),
  eventDescription: getById("eventDescription"),
  eventTimer: getById("eventTimer"),
  prestigePrompt: getById("prestigePrompt"),
  prestigePromptGain: getById("prestigePromptGain"),
  buttonField: getById("buttonField"),
  bigButton: getById("bigButton"),
  fxLayer: getById("fxLayer"),
  shopSummary: getById("shopSummary"),
  upgradeList: getById("upgradeList"),
  shopNote: getById("shopNote"),
  footerSaveState: getById("footerSaveState"),
  footerPrestige: getById("footerPrestige"),
  footerSave: getById("footerSave"),
  statsDialog: getById("statsDialog"),
  statPresses: getById("statPresses"),
  statEarned: getById("statEarned"),
  statCurrentBps: getById("statCurrentBps"),
  statHighestBps: getById("statHighestBps"),
  statUpgrades: getById("statUpgrades"),
  statPlay: getById("statPlay"),
  statPrestige: getById("statPrestige"),
  statCores: getById("statCores"),
  statAchievements: getById("statAchievements"),
  statBank: getById("statBank"),
  statNote: getById("statNote"),
  achievementsDialog: getById("achievementsDialog"),
  achievementProgress: getById("achievementProgress"),
  achievementList: getById("achievementList"),
  settingsDialog: getById("settingsDialog"),
  discoveryCount: getById("discoveryCount"),
  buttonSkins: getById("buttonSkins"),
  themeSkins: getById("themeSkins"),
  prestigeSettingsCopy: getById("prestigeSettingsCopy"),
  openPrestige: getById("openPrestige"),
  settingsSaveState: getById("settingsSaveState"),
  manualSave: getById("manualSave"),
  exportSave: getById("exportSave"),
  importSave: getById("importSave"),
  resetSave: getById("resetSave"),
  importFile: getById("importFile"),
  prestigeDialog: getById("prestigeDialog"),
  prestigeCores: getById("prestigeCores"),
  prestigeBonus: getById("prestigeBonus"),
  prestigeGain: getById("prestigeGain"),
  prestigeTarget: getById("prestigeTarget"),
  confirmPrestige: getById("confirmPrestige"),
  confirmDialog: getById("confirmDialog"),
  confirmEyebrow: getById("confirmEyebrow"),
  confirmTitle: getById("confirmTitle"),
  confirmBody: getById("confirmBody"),
  confirmCancel: getById("confirmCancel"),
  confirmAccept: getById("confirmAccept"),
  toastStack: getById("toastStack"),
  statusAnnouncer: getById("statusAnnouncer")
};

const themeMeta = document.querySelector('meta[name="theme-color"]');
const prestigeSettingsGroup = refs.openPrestige.closest(".settings-group");

let storageAvailable = true;
let state = createState();
let loadWarning = "";
let saveTimer = null;
let saveFailureAnnounced = false;
let lastTick = performance.now();
let pressPulseTimer = null;
let confirmCallback = null;
let skinSignature = "";
let prestigeReadyKnown = false;

const upgradeRows = new Map();
const achievementItems = new Map();

function loadGame() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(SAVE_KEY);
  } catch {
    storageAvailable = false;
    return {
      state: createState(),
      warning: "Browser storage is unavailable. Progress cannot be saved in this browser."
    };
  }

  if (!raw) return { state: createState(), warning: "" };

  try {
    return { state: deserializeSave(raw), warning: "" };
  } catch {
    try {
      window.localStorage.setItem(`${SAVE_KEY}-unreadable-${Date.now()}`, raw);
    } catch {
      // The original value stays in place if the backup cannot be written.
    }
    return {
      state: createState(),
      warning: "The saved game could not be read. A backup copy was kept in local storage."
    };
  }
}

function localTimeLabel(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function coreWord(count) {
  return Number(count) === 1 ? "core" : "cores";
}

function setSaveStatus(text) {
  refs.footerSaveState.textContent = text;
  refs.settingsSaveState.textContent = text;
}

function saveGame(manual = false) {
  if (!storageAvailable) {
    setSaveStatus("STORAGE UNAVAILABLE");
    if (manual) {
      showToast("SAVE FAILED // Browser storage is unavailable.", "error");
      audio.error();
    }
    return false;
  }

  const now = Date.now();
  state.meta.lastSavedAt = now;

  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(exportSave(state, now)));
    setSaveStatus(`SAVED ${localTimeLabel(new Date(now))}`);
    saveFailureAnnounced = false;
    if (manual) showToast("GAME SAVED // LOCAL STORAGE");
    return true;
  } catch {
    setSaveStatus("SAVE FAILED");
    storageAvailable = false;
    if (manual || !saveFailureAnnounced) {
      showToast("SAVE FAILED // The browser refused local storage.", "error");
      audio.error();
    }
    saveFailureAnnounced = true;
    return false;
  }
}

function requestSave(delay = 1200) {
  if (saveTimer) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    saveGame(false);
  }, delay);
}

function showToast(message, tone = "") {
  const toast = document.createElement("div");
  toast.className = `toast${tone ? ` is-${tone}` : ""}`;
  toast.textContent = message;
  refs.toastStack.append(toast);
  while (refs.toastStack.childElementCount > 4) {
    refs.toastStack.firstElementChild?.remove();
  }
  refs.statusAnnouncer.textContent = message;
  window.setTimeout(() => {
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 180);
  }, 3420);
}

function pulseElement(element, className, duration = 420) {
  if (!element || element.classList.contains(className)) return;
  element.classList.add(className);
  window.setTimeout(() => element.classList.remove(className), duration);
}

function percentLabel(value) {
  const percent = Number(value) * 100;
  return `${Number(percent.toFixed(2))}%`;
}

function describeUpgrade(definition) {
  const effects = definition.effects || {};
  const parts = [];
  if (effects.clickFlat) parts.push(`+${formatNumber(effects.clickFlat)} per press`);
  if (effects.clickPct) parts.push(`+${percentLabel(effects.clickPct)} click power`);
  if (effects.bps) parts.push(`+${formatNumber(effects.bps)}/s production`);
  if (effects.productionPct) parts.push(`+${percentLabel(effects.productionPct)} all production`);
  if (effects.bpsClickShare) {
    parts.push(`+${percentLabel(effects.bpsClickShare)} of output to clicks`);
  }
  return `EFFECT // ${parts.join(" / ")} PER LEVEL`;
}

function achievementRewardText(achievement) {
  const parts = [];
  if (achievement.reward?.clickPct) {
    parts.push(`+${percentLabel(achievement.reward.clickPct)} click`);
  }
  if (achievement.reward?.productionPct) {
    parts.push(`+${percentLabel(achievement.reward.productionPct)} production`);
  }
  return parts.length ? `REWARD // ${parts.join(" / ")}` : "REWARD // RECORD ONLY";
}

function createAudio() {
  let context = null;

  function ensureContext() {
    if (state.settings.muted) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      if (!context) context = new AudioContextClass();
      if (context.state === "suspended") context.resume().catch(() => {});
      return context;
    } catch {
      return null;
    }
  }

  function note(frequency, delay, duration, type = "sine", volume = 0.02) {
    const audioContext = ensureContext();
    if (!audioContext) return;
    try {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = audioContext.currentTime + delay;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    } catch {
      // Audio is optional and must never interrupt the game.
    }
  }

  return {
    unlock() {
      ensureContext();
    },
    press() {
      note(144 + Math.random() * 26, 0, 0.055, "triangle", 0.017);
    },
    purchase() {
      note(238, 0, 0.05, "square", 0.012);
      note(356, 0.035, 0.07, "square", 0.009);
    },
    select() {
      note(420, 0, 0.045, "sine", 0.012);
    },
    achievement() {
      note(440, 0, 0.1, "sine", 0.017);
      note(554, 0.07, 0.12, "sine", 0.015);
      note(659, 0.15, 0.16, "sine", 0.012);
    },
    event() {
      note(277, 0, 0.12, "triangle", 0.016);
      note(370, 0.08, 0.14, "triangle", 0.014);
      note(554, 0.17, 0.2, "triangle", 0.012);
    },
    prestige() {
      note(220, 0, 0.2, "sine", 0.018);
      note(330, 0.12, 0.24, "sine", 0.016);
      note(440, 0.25, 0.3, "sine", 0.014);
      note(660, 0.4, 0.42, "sine", 0.011);
    },
    error() {
      note(92, 0, 0.07, "sawtooth", 0.012);
    }
  };
}

let audio = createAudio();

function syncSoundUi() {
  const enabled = !state.settings.muted;
  refs.soundToggle.setAttribute("aria-pressed", String(enabled));
  refs.soundToggle.setAttribute("aria-label", enabled ? "Mute sound effects" : "Enable sound");
  refs.soundState.textContent = enabled ? "ON" : "OFF";
  refs.settingsSound = refs.settingsSound || getById("settingsSound");
  refs.settingsSound.setAttribute("aria-pressed", String(enabled));
  refs.settingsSound.textContent = enabled ? "ON" : "OFF";
}

function setMuted(muted) {
  state.settings.muted = Boolean(muted);
  syncSoundUi();
  pulseElement(refs.soundToggle, "is-changed", 280);
  pulseElement(getById("settingsSound"), "is-changed", 280);
  if (!state.settings.muted) {
    audio.unlock();
    audio.select();
  }
  requestSave(250);
}

function applyAppearance() {
  const button = state.unlocks.buttons.includes(state.appearance.button)
    ? state.appearance.button
    : "signal";
  const theme = state.unlocks.themes.includes(state.appearance.theme)
    ? state.appearance.theme
    : "control";

  if (document.body.dataset.button !== button) document.body.dataset.button = button;
  if (document.body.dataset.theme !== theme) {
    document.body.dataset.theme = theme;
    document.documentElement.dataset.theme = theme;
    if (themeMeta) themeMeta.setAttribute("content", THEME_COLORS[theme] || THEME_COLORS.control);
  }
}

function buildShop() {
  refs.upgradeList.replaceChildren();

  for (const definition of UPGRADES) {
    const row = document.createElement("article");
    row.className = "upgrade-row";
    row.dataset.upgrade = definition.id;
    if (definition.secret) row.classList.add("is-secret");

    const main = document.createElement("div");
    main.className = "upgrade-main";

    const nameRow = document.createElement("div");
    nameRow.className = "upgrade-name-row";

    const name = document.createElement("h3");
    name.className = "upgrade-name";
    name.id = `upgrade-name-${definition.id}`;
    name.textContent = definition.name;

    const owned = document.createElement("span");
    owned.className = "upgrade-owned";
    owned.textContent = "0 OWNED";

    const description = document.createElement("p");
    description.className = "upgrade-description";
    description.textContent = definition.description;

    const effect = document.createElement("p");
    effect.className = "upgrade-effect";
    effect.textContent = describeUpgrade(definition);

    const buy = document.createElement("div");
    buy.className = "upgrade-buy";

    const price = document.createElement("span");
    price.className = "upgrade-price";
    price.textContent = "0 BTN";

    const button = document.createElement("button");
    button.className = "buy-button";
    button.type = "button";
    button.textContent = "BUY";
    button.addEventListener("click", () => buyUpgrade(definition.id));

    nameRow.append(name, owned);
    main.append(nameRow, description, effect);
    buy.append(price, button);
    row.append(main, buy);
    row.setAttribute("aria-labelledby", name.id);
    refs.upgradeList.append(row);

    upgradeRows.set(definition.id, { row, owned, price, button, description, effect });
  }
}

function buildAchievementList() {
  refs.achievementList.replaceChildren();
  let achievementOrder = 0;

  for (const achievement of ACHIEVEMENTS) {
    const item = document.createElement("article");
    item.className = "achievement-item";
    item.dataset.achievement = achievement.id;
    item.style.setProperty("--i", achievementOrder);
    achievementOrder += 1;
    if (achievement.hidden) item.classList.add("is-hidden");

    const meta = document.createElement("div");
    meta.className = "achievement-meta";

    const kind = document.createElement("span");
    kind.textContent = achievement.hidden ? "HIDDEN DISCOVERY" : "MILESTONE";

    const status = document.createElement("span");
    status.textContent = "LOCKED";

    const name = document.createElement("h3");
    name.className = "achievement-name";

    const description = document.createElement("p");
    description.className = "achievement-description";

    const reward = document.createElement("p");
    reward.className = "achievement-reward";

    meta.append(kind, status);
    item.append(meta, name, description, reward);
    refs.achievementList.append(item);

    achievementItems.set(achievement.id, { item, status, name, description, reward });
  }
}

function renderAchievements(highlightIds = []) {
  const unlocked = Object.keys(state.achievements).length;

  for (const achievement of ACHIEVEMENTS) {
    const itemRefs = achievementItems.get(achievement.id);
    if (!itemRefs) continue;
    const isUnlocked = Boolean(state.achievements[achievement.id]);
    const isHidden = Boolean(achievement.hidden);

    itemRefs.item.classList.toggle("is-unlocked", isUnlocked);
    itemRefs.item.classList.toggle("is-locked", !isUnlocked);
    itemRefs.status.textContent = isUnlocked ? "UNLOCKED" : "LOCKED";
    if (highlightIds.includes(achievement.id)) {
      pulseElement(itemRefs.item, "just-unlocked", 900);
    }

    if (isHidden && !isUnlocked) {
      itemRefs.name.textContent = "???";
      itemRefs.description.textContent = "A hidden discovery. Its condition is not listed.";
      itemRefs.reward.textContent = "REWARD // UNKNOWN";
    } else {
      itemRefs.name.textContent = achievement.name;
      itemRefs.description.textContent = achievement.description;
      itemRefs.reward.textContent = achievementRewardText(achievement);
    }
  }

  refs.achievementProgress.textContent = `${unlocked} / ${ACHIEVEMENTS.length} unlocked`;
}

function renderSkins() {
  const signature = [
    state.unlocks.buttons.join(","),
    state.unlocks.themes.join(","),
    state.appearance.button,
    state.appearance.theme
  ].join("|");
  if (signature === skinSignature) return;
  skinSignature = signature;

  refs.buttonSkins.replaceChildren();
  refs.themeSkins.replaceChildren();

  for (const style of BUTTON_STYLES) {
    if (!state.unlocks.buttons.includes(style.id)) continue;
    const chip = document.createElement("button");
    chip.className = "skin-chip";
    chip.type = "button";
    chip.textContent = style.name;
    chip.setAttribute("aria-pressed", String(state.appearance.button === style.id));
    chip.addEventListener("click", () => {
      state.appearance.button = style.id;
      applyAppearance();
      renderSkins();
      audio.select();
      showToast(`BUTTON SURFACE // ${style.name}`);
      requestSave(250);
    });
    refs.buttonSkins.append(chip);
  }

  for (const theme of THEMES) {
    if (!state.unlocks.themes.includes(theme.id)) continue;
    const chip = document.createElement("button");
    chip.className = "skin-chip";
    chip.type = "button";
    chip.textContent = theme.name;
    chip.setAttribute("aria-pressed", String(state.appearance.theme === theme.id));
    chip.addEventListener("click", () => {
      state.appearance.theme = theme.id;
      applyAppearance();
      renderSkins();
      audio.select();
      showToast(`CONSOLE THEME // ${theme.name}`);
      requestSave(250);
    });
    refs.themeSkins.append(chip);
  }

  const buttonCount = state.unlocks.buttons.length;
  const themeCount = state.unlocks.themes.length;
  refs.discoveryCount.textContent = `${buttonCount} button${buttonCount === 1 ? "" : "s"} / ${themeCount} theme${
    themeCount === 1 ? "" : "s"
  } discovered`;
}

function renderShop() {
  const mode = state.settings.buyMode;
  for (const definition of UPGRADES) {
    const item = upgradeRows.get(definition.id);
    if (!item) continue;

    const revealed = upgradeIsRevealed(definition, state);
    item.row.hidden = !revealed;
    if (!revealed) continue;

    const unlocked = isUpgradeUnlocked(definition, state);
    const owned = state.upgrades[definition.id] || 0;
    item.owned.textContent = `${formatNumber(owned)} OWNED`;
    item.row.classList.toggle("is-locked", !unlocked);
    item.row.classList.toggle("is-secret", Boolean(definition.secret));

    if (!unlocked) {
      item.price.textContent = definition.lockText || "Locked";
      item.button.textContent = "LOCKED";
      item.button.disabled = true;
      item.button.setAttribute("aria-label", `${definition.name} is locked`);
      item.row.classList.remove("is-affordable");
      continue;
    }

    const quote = quoteUpgrade(state, definition.id, mode);
    item.price.textContent = `${formatNumber(quote.cost, 2)} BTN`;
    item.button.textContent = mode === 10 ? "BUY x10" : "BUY";
    item.button.disabled = !quote.ok;
    item.button.setAttribute(
      "aria-label",
      `Buy ${definition.name} ${mode === 10 ? "ten times" : "once"} for ${formatNumber(
        quote.cost,
        2
      )} buttons`
    );
    item.row.classList.toggle("is-affordable", quote.ok);
  }

  const ownedUpgrades = ownedUpgradeCount(state);
  refs.shopSummary.textContent = `${formatNumber(ownedUpgrades)} upgrade${
    ownedUpgrades === 1 ? "" : "s"
  } owned`;
  for (const button of document.querySelectorAll("[data-buy-mode]")) {
    const active = Number(button.dataset.buyMode) === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function renderTelemetry(derived) {
  refs.buttonsValue.textContent = formatNumber(state.buttons, 2);
  refs.lifetimeValue.textContent = formatNumber(state.stats.lifetimeButtons, 2);
  refs.bpsValue.textContent = formatRate(derived.bps);
  refs.clickValue.textContent = formatNumber(derived.clickPower, 2);
  refs.footerPrestige.textContent = `RUN ${String(state.prestige.count + 1).padStart(2, "0")}`;
}

function renderEvent(now, derived) {
  const event = derived.event;
  if (!event) {
    refs.eventBanner.hidden = true;
    if (document.body.dataset.event !== "idle") document.body.dataset.event = "idle";
    return;
  }

  const definition = EVENT_TYPES[event.type];
  if (!definition) {
    refs.eventBanner.hidden = true;
    document.body.dataset.event = "idle";
    return;
  }

  refs.eventBanner.hidden = false;
  refs.eventTag.textContent = definition.tag;
  refs.eventName.textContent = definition.name;
  refs.eventDescription.textContent =
    event.type === "mystery" && event.reward > 0
      ? `An unclassified deposit of ${formatNumber(event.reward)} buttons was added.`
      : definition.description;
  refs.eventTimer.textContent = `${Math.max(0, Math.ceil((event.endsAt - now) / 1000))}s`;
  document.body.dataset.event = event.type;
}

function renderPrestige() {
  const preview = prestigePreview(state);
  const showPrompt = preview.gain >= 1;

  refs.prestigePrompt.hidden = !showPrompt;
  refs.prestigePromptGain.textContent = `+${formatNumber(preview.gain)} ${coreWord(
    preview.gain
  ).toUpperCase()}`;

  const showSettings = preview.unlocked;
  refs.openPrestige.hidden = !showSettings;
  if (prestigeSettingsGroup) prestigeSettingsGroup.hidden = !showSettings;
  refs.prestigeSettingsCopy.textContent = "Reset the run for permanent production cores.";

  if (showPrompt && !prestigeReadyKnown) {
    showToast(
      `PRESTIGE READY // +${formatNumber(preview.gain)} permanent ${coreWord(
        preview.gain
      )} available`
    );
    audio.achievement();
  }
  prestigeReadyKnown = showPrompt;
}

function renderStats(derived) {
  const unlockedAchievements = Object.keys(state.achievements).length;
  refs.statPresses.textContent = formatNumber(state.stats.manualPresses);
  refs.statEarned.textContent = formatNumber(state.stats.lifetimeButtons, 2);
  refs.statCurrentBps.textContent = formatRate(derived.bps);
  refs.statHighestBps.textContent = formatRate(state.stats.highestBps);
  refs.statUpgrades.textContent = formatNumber(state.stats.lifetimeUpgrades);
  refs.statPlay.textContent = formatDuration(state.stats.playMs);
  refs.statPrestige.textContent = formatNumber(state.prestige.count);
  refs.statCores.textContent = formatNumber(state.prestige.cores);
  refs.statAchievements.textContent = `${unlockedAchievements} / ${ACHIEVEMENTS.length}`;
  refs.statBank.textContent = formatNumber(state.buttons, 2);
  refs.statNote.textContent = storageAvailable
    ? "Time played counts only while the game is open."
    : "Time played counts only while the game is open. Browser storage is unavailable.";
}

function renderPrestigeDialog() {
  const preview = prestigePreview(state);
  refs.prestigeCores.textContent = formatNumber(preview.cores);
  refs.prestigeBonus.textContent = `+${percentLabel(preview.bonus - 1)}`;
  refs.prestigeGain.textContent = `+${formatNumber(preview.gain)}`;
  refs.prestigeTarget.textContent = formatNumber(preview.nextTarget, 2);
  refs.confirmPrestige.disabled = preview.gain < 1;
  refs.confirmPrestige.textContent =
    preview.gain >= 1
      ? `PRESTIGE FOR +${formatNumber(preview.gain)} ${coreWord(preview.gain).toUpperCase()}`
      : "NOT ENOUGH RUN EARNINGS";
}

function render() {
  const now = Date.now();
  const derived = deriveState(state, now);
  applyAppearance();
  renderTelemetry(derived);
  renderEvent(now, derived);
  renderShop();
  renderPrestige();
  renderStats(derived);
}

function pulseButton() {
  refs.bigButton.classList.add("is-pressed");
  if (pressPulseTimer) window.clearTimeout(pressPulseTimer);
  pressPulseTimer = window.setTimeout(() => {
    refs.bigButton.classList.remove("is-pressed");
    pressPulseTimer = null;
  }, 90);
}

function spawnPressFeedback(amount, clientX, clientY) {
  const rect = refs.buttonField.getBoundingClientRect();
  const left =
    Number.isFinite(clientX) && rect.width > 0
      ? Math.min(rect.width - 18, Math.max(18, clientX - rect.left))
      : rect.width / 2;
  const top =
    Number.isFinite(clientY) && rect.height > 0
      ? Math.min(rect.height - 18, Math.max(18, clientY - rect.top))
      : rect.height / 2;

  const float = document.createElement("span");
  float.className = "float-point";
  float.textContent = `+${formatNumber(amount, 2)}`;
  float.style.left = `${left}px`;
  float.style.top = `${top}px`;
  float.style.setProperty("--drift", `${Math.round(Math.random() * 26 - 13)}px`);
  refs.fxLayer.append(float);

  for (let index = 0; index < 3; index += 1) {
    const spark = document.createElement("span");
    spark.className = "spark-point";
    spark.style.left = `${left + (Math.random() * 22 - 11)}px`;
    spark.style.top = `${top + (Math.random() * 18 - 9)}px`;
    spark.style.setProperty("--spark-x", `${Math.round(Math.random() * 52 - 26)}px`);
    spark.style.setProperty("--spark-y", `${Math.round(-24 - Math.random() * 24)}px`);
    refs.fxLayer.append(spark);
  }

  while (refs.fxLayer.childElementCount > 48) {
    refs.fxLayer.firstElementChild?.remove();
  }
}

function handleProgress(result) {
  if (!result) return 0;
  const achievements = result.achievements || [];
  const newButtons = result.unlockButtons || [];
  const newThemes = result.unlockThemes || [];
  let discoveries = 0;

  for (const id of achievements) {
    const achievement = ACHIEVEMENT_MAP.get(id);
    if (!achievement) continue;
    showToast(`ACHIEVEMENT // ${achievement.name}`, "achievement");
    discoveries += 1;
  }

  for (const id of newButtons) {
    const style = buttonStyleById(id);
    if (!style) continue;
    showToast(`NEW BUTTON SURFACE // ${style.name}`);
    discoveries += 1;
  }

  for (const id of newThemes) {
    const theme = themeById(id);
    if (!theme) continue;
    showToast(`NEW CONSOLE THEME // ${theme.name}`);
    discoveries += 1;
  }

  if (achievements.length) {
    audio.achievement();
    renderAchievements(achievements);
  } else if (newButtons.length || newThemes.length) {
    audio.achievement();
  }

  if (newButtons.length || newThemes.length) renderSkins();
  return discoveries;
}

function handleEventStart(result) {
  if (!result?.event) return;
  // The event banner is the visible announcement; avoid a second toast covering the button.
  audio.event();
}

function doPress(clientX, clientY) {
  const result = press(state, Date.now());
  if (!result.amount) return;

  spawnPressFeedback(result.amount, clientX, clientY);
  pulseButton();
  audio.press();
  handleProgress(result);
  render();
  pulseElement(refs.buttonsValue, "is-bumped");
  pulseElement(refs.lifetimeValue, "is-bumped");
  requestSave(1400);
}

function buyUpgrade(id) {
  const result = purchaseUpgrade(state, id, state.settings.buyMode, Date.now());
  if (!result.ok) {
    const reason = result.reason === "funds" ? "Not enough buttons." : "That upgrade is locked.";
    showToast(`PURCHASE FAILED // ${reason}`, "error");
    audio.error();
    return;
  }

  const definition = UPGRADES.find(upgrade => upgrade.id === id);
  audio.purchase();
  handleProgress(result);
  render();
  const rowRefs = upgradeRows.get(id);
  pulseElement(rowRefs?.row, "is-purchased", 460);
  pulseElement(refs.shopSummary, "is-bumped", 380);
  pulseElement(refs.buttonsValue, "is-bumped");
  pulseElement(refs.clickValue, "is-bumped");
  pulseElement(refs.bpsValue, "is-bumped");
  requestSave(450);
  if (definition?.secret) {
    showToast(`SECRET EQUIPMENT // ${definition.name} x${result.quantity}`);
  }
}

function setBuyMode(mode) {
  state.settings.buyMode = Number(mode) === 10 ? 10 : 1;
  renderShop();
  pulseElement(document.querySelector(`[data-buy-mode="${state.settings.buyMode}"]`), "is-changed", 280);
  requestSave(350);
}

function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

function askConfirm({ eyebrow, title, body, acceptLabel, onAccept }) {
  if (refs.confirmDialog.open) return;
  refs.confirmEyebrow.textContent = eyebrow || "CONFIRM ACTION";
  refs.confirmTitle.textContent = title;
  refs.confirmBody.textContent = body;
  refs.confirmAccept.textContent = acceptLabel || "CONFIRM";
  confirmCallback = onAccept;
  refs.confirmDialog.showModal();
}

function closeConfirm() {
  confirmCallback = null;
  closeDialog(refs.confirmDialog);
}

function applyImportedState(imported) {
  state = imported;
  syncUnlocks(state);
  skinSignature = "";
  prestigeReadyKnown = prestigePreview(state).gain >= 1;
  lastTick = performance.now();
  syncSoundUi();
  renderSkins();
  renderAchievements();
  render();
  saveGame(false);
  showToast("SAVE IMPORTED // Progress replaced.");
}

function startPrestigeFlow() {
  renderPrestigeDialog();
  if (prestigePreview(state).gain < 1) {
    showToast("PRESTIGE // Not enough run earnings yet.", "error");
    return;
  }
  askConfirm({
    eyebrow: "PERMANENT RESET",
    title: `Prestige for +${formatNumber(prestigePreview(state).gain)} ${coreWord(
      prestigePreview(state).gain
    )}?`,
    body:
      "The current bank, run earnings, upgrades and temporary events will be cleared. " +
      "Achievements, lifetime statistics, discoveries and settings remain.",
    acceptLabel: "PRESTIGE",
    onAccept: () => {
      const result = prestige(state, Date.now());
      if (!result.ok) {
        showToast("PRESTIGE FAILED // Not enough run earnings.", "error");
        return;
      }
      closeDialog(refs.prestigeDialog);
      audio.prestige();
      handleProgress(result);
      renderSkins();
      renderAchievements();
      render();
      saveGame(false);
      showToast(
        `PRESTIGE COMPLETE // +${formatNumber(result.gain)} permanent ${coreWord(result.gain)}`
      );
    }
  });
}

function downloadSaveFile() {
  const payload = exportSave(state, Date.now());
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const date = new Date();
  const stamp = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
  link.href = url;
  link.download = `the-button-save-${stamp}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  saveGame(false);
  showToast("SAVE EXPORTED // Check your downloads.");
}

async function importSelectedFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast("IMPORT FAILED // Save files must be under 5 MB.", "error");
    return;
  }

  let imported;
  try {
    imported = deserializeSave(await file.text(), Date.now());
  } catch (error) {
    showToast(`IMPORT FAILED // ${error.message}`, "error");
    audio.error();
    return;
  }

  askConfirm({
    eyebrow: "REPLACE CURRENT GAME",
    title: "Import this save?",
    body:
      `This file contains ${formatNumber(imported.stats.lifetimeButtons, 2)} lifetime buttons, ` +
      `${formatNumber(imported.stats.manualPresses)} presses and ` +
      `${formatNumber(Object.keys(imported.achievements).length)} achievements. ` +
      "Importing replaces the current game.",
    acceptLabel: "IMPORT",
    onAccept: () => {
      applyImportedState(imported);
      audio.achievement();
    }
  });
}

function resetAllProgress() {
  askConfirm({
    eyebrow: "DESTRUCTIVE ACTION",
    title: "Reset all progress?",
    body:
      "This erases buttons, upgrades, achievements, discoveries, statistics and prestige. " +
      "Sound and purchase settings are kept. Export a save first if you may want this run back.",
    acceptLabel: "RESET EVERYTHING",
    onAccept: () => {
      state = resetProgress(state, Date.now());
      syncUnlocks(state);
      skinSignature = "";
      prestigeReadyKnown = false;
      lastTick = performance.now();
      syncSoundUi();
      renderSkins();
      renderAchievements();
      render();
      saveGame(false);
      showToast("PROGRESS RESET // Starting from zero.");
    }
  });
}

function renderGameToText() {
  const now = Date.now();
  const derived = deriveState(state, now);
  const preview = prestigePreview(state);
  const shop = UPGRADES.filter(definition => upgradeIsRevealed(definition, state)).map(
    definition => {
      const unlocked = isUpgradeUnlocked(definition, state);
      const quote = unlocked ? quoteUpgrade(state, definition.id, state.settings.buyMode) : null;
      return {
        id: definition.id,
        name: definition.name,
        owned: state.upgrades[definition.id] || 0,
        unlocked,
        cost: quote?.cost || 0,
        affordable: Boolean(quote?.ok)
      };
    }
  );

  return JSON.stringify({
    game: "the-button",
    note: "No spatial coordinates. This is a resource game.",
    currency: state.buttons,
    lifetime: state.stats.lifetimeButtons,
    bps: derived.bps,
    clickPower: derived.clickPower,
    presses: state.stats.manualPresses,
    upgrades: {
      totalOwned: ownedUpgradeCount(state),
      lifetimePurchased: state.stats.lifetimeUpgrades,
      buyMode: state.settings.buyMode,
      shop
    },
    achievements: {
      unlocked: Object.keys(state.achievements),
      total: ACHIEVEMENTS.length
    },
    unlocks: {
      buttons: state.unlocks.buttons,
      themes: state.unlocks.themes,
      appearance: state.appearance
    },
    prestige: {
      count: state.prestige.count,
      cores: state.prestige.cores,
      unlocked: preview.unlocked,
      gain: preview.gain,
      bonus: preview.bonus
    },
    activeEvent: derived.event
      ? {
          type: derived.event.type,
          remainingMs: Math.max(0, derived.event.endsAt - now),
          reward: derived.event.reward
        }
      : null,
    settings: {
      muted: state.settings.muted,
      buyMode: state.settings.buyMode
    },
    storageAvailable,
    dialogs: {
      stats: refs.statsDialog.open,
      achievements: refs.achievementsDialog.open,
      settings: refs.settingsDialog.open,
      prestige: refs.prestigeDialog.open,
      confirm: refs.confirmDialog.open
    }
  });
}

function tick() {
  const now = Date.now();
  if (document.hidden) {
    lastTick = now;
    return;
  }

  const elapsedSeconds = Math.max(0, Math.min(0.5, (now - lastTick) / 1000));
  lastTick = now;

  const production = advance(state, elapsedSeconds, now);
  handleProgress(production);

  const eventStart = maybeStartEvent(state, now);
  if (eventStart) {
    handleProgress(eventStart);
    handleEventStart(eventStart);
  }

  render();
}

function quickAdvance(ms) {
  const duration = Math.max(0, Number(ms) || 0);
  if (!duration) return renderGameToText();
  const result = advance(state, Math.min(duration / 1000, 86_400), Date.now());
  handleProgress(result);
  render();
  return renderGameToText();
}

function bindEvents() {
  refs.bigButton.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    audio.unlock();
    doPress(event.clientX, event.clientY);
  });

  refs.bigButton.addEventListener("click", event => {
    if (event.detail !== 0) return;
    audio.unlock();
    doPress();
  });

  refs.soundToggle.addEventListener("click", () => setMuted(!state.settings.muted));
  getById("settingsSound").addEventListener("click", () => setMuted(!state.settings.muted));

  refs.openStats.addEventListener("click", () => {
    renderStats(deriveState(state, Date.now()));
    openDialog(refs.statsDialog);
  });
  refs.openAchievements.addEventListener("click", () => {
    renderAchievements();
    openDialog(refs.achievementsDialog);
  });
  refs.openSettings.addEventListener("click", () => {
    syncSoundUi();
    renderPrestige();
    renderSkins();
    openDialog(refs.settingsDialog);
  });

  for (const button of document.querySelectorAll("[data-close-dialog]")) {
    button.addEventListener("click", () => {
      const dialog = button.closest("dialog");
      if (dialog) closeDialog(dialog);
    });
  }

  for (const button of document.querySelectorAll("[data-buy-mode]")) {
    button.addEventListener("click", () => setBuyMode(button.dataset.buyMode));
  }

  refs.footerSave.addEventListener("click", () => saveGame(true));
  refs.manualSave.addEventListener("click", () => saveGame(true));
  refs.exportSave.addEventListener("click", downloadSaveFile);

  refs.importSave.addEventListener("click", () => {
    refs.importFile.value = "";
    refs.importFile.click();
  });
  refs.importFile.addEventListener("change", () => {
    importSelectedFile(refs.importFile.files?.[0]);
  });

  refs.resetSave.addEventListener("click", resetAllProgress);

  refs.prestigePrompt.addEventListener("click", () => {
    renderPrestigeDialog();
    openDialog(refs.prestigeDialog);
  });
  refs.openPrestige.addEventListener("click", () => {
    renderPrestigeDialog();
    openDialog(refs.prestigeDialog);
  });
  refs.confirmPrestige.addEventListener("click", startPrestigeFlow);

  refs.confirmCancel.addEventListener("click", closeConfirm);
  refs.confirmAccept.addEventListener("click", () => {
    const callback = confirmCallback;
    confirmCallback = null;
    closeDialog(refs.confirmDialog);
    if (callback) callback();
  });
  refs.confirmDialog.addEventListener("close", () => {
    confirmCallback = null;
  });

  window.addEventListener("pagehide", () => saveGame(false));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      saveGame(false);
    } else {
      lastTick = performance.now();
    }
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (!/^https?:$/.test(window.location.protocol)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // The game remains fully usable online if registration is blocked.
    });
  });
}

const loaded = loadGame();
state = loaded.state;
loadWarning = loaded.warning;
syncUnlocks(state);
prestigeReadyKnown = prestigePreview(state).gain >= 1;

buildShop();
buildAchievementList();
bindEvents();
syncSoundUi();
renderSkins();
renderAchievements();
render();

if (loadWarning) showToast(loadWarning, "error");

window.render_game_to_text = renderGameToText;
window.advanceTime = quickAdvance;

if (new URLSearchParams(window.location.search).has("qa")) {
  window.__buttonQa = {
    getState: () => JSON.parse(JSON.stringify(state)),
    triggerEvent(type) {
      const result = beginEvent(state, type, Date.now());
      handleProgress(result);
      handleEventStart(result);
      render();
      saveGame(false);
      return renderGameToText();
    },
    grant(amount) {
      const value = Number(amount);
      if (!Number.isFinite(value) || value <= 0) return renderGameToText();
      state.buttons += value;
      state.stats.lifetimeButtons += value;
      state.stats.runButtons += value;
      render();
      return renderGameToText();
    },
    setNextEventAt(timestamp) {
      const value = Number(timestamp);
      if (Number.isFinite(value)) state.nextEventAt = value;
      return renderGameToText();
    },
    leaderboardSnapshot: () => leaderboardSnapshot(state, Date.now())
  };
}

window.setInterval(tick, 100);
window.setInterval(() => saveGame(false), 10_000);
registerServiceWorker();
