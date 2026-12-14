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
  maybeStartBoss,
  maybeStartEvent,
  nextRebirthForm,
  ownedUpgradeCount,
  randomBoss,
  resolveBoss,
  bossById,
  press,
  prestige,
  prestigePreview,
  purchaseUpgrade,
  quoteUpgrade,
  rebirthFormForState,
  resetProgress,
  syncUnlocks,
  themeById,
  upgradeIsRevealed
} from "./game.js";
import { createBossAudio } from "./boss-audio.js";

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
  statForm: getById("statForm"),
  statAchievements: getById("statAchievements"),
  statBank: getById("statBank"),
  statBosses: getById("statBosses"),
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
  prestigeBody: getById("prestigeBody"),
  prestigeNextBody: getById("prestigeNextBody"),
  confirmPrestige: getById("confirmPrestige"),
  confirmDialog: getById("confirmDialog"),
  confirmEyebrow: getById("confirmEyebrow"),
  confirmTitle: getById("confirmTitle"),
  confirmBody: getById("confirmBody"),
  confirmCancel: getById("confirmCancel"),
  confirmAccept: getById("confirmAccept"),
  bossOverlay: getById("bossOverlay"),
  bossCinematic: getById("bossCinematic"),
  bossClass: getById("bossClass"),
  bossTimer: getById("bossTimer"),
  bossHealthBar: getById("bossHealthBar"),
  bossHealthFill: getById("bossHealthFill"),
  bossTarget: getById("bossTarget"),
  bossHitFx: getById("bossHitFx"),
  bossTaunt: getById("bossTaunt"),
  bossName: getById("bossName"),
  bossTitle: getById("bossTitle"),
  bossResult: getById("bossResult"),
  bossResultLabel: getById("bossResultLabel"),
  bossResultValue: getById("bossResultValue"),
  bossCaption: getById("bossCaption"),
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
let activeBoss = null;
let bossSequence = 0;
let bossIntroTimer = null;
let bossIntroScanTimer = null;
let bossCloseTimer = null;
let bossFinalizeTimer = null;
let bossHitAnimation = null;
let bossShakeAnimation = null;
let pendingBossProgress = null;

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
  while (refs.toastStack.childElementCount > 2) {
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
    getContext() {
      return ensureContext();
    },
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
const bossAudio = createBossAudio({
  getContext: () => audio.getContext(),
  isMuted: () => state.settings.muted
});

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
  bossAudio.setMuted(state.settings.muted);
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

  const form = rebirthFormForState(state);

  if (document.body.dataset.button !== button) document.body.dataset.button = button;
  if (document.body.dataset.form !== form.id) document.body.dataset.form = form.id;
  if (refs.buttonField.dataset.form !== form.id) refs.buttonField.dataset.form = form.id;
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
  refs.prestigeSettingsCopy.textContent =
    "Reset the run to evolve the press and install permanent cores.";

  if (showPrompt && !prestigeReadyKnown) {
    showToast(
      `REBIRTH READY // +${formatNumber(preview.gain)} permanent ${coreWord(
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
  refs.statForm.textContent = rebirthFormForState(state).name;
  refs.statAchievements.textContent = `${unlockedAchievements} / ${ACHIEVEMENTS.length}`;
  refs.statBank.textContent = formatNumber(state.buttons, 2);
  refs.statBosses.textContent = formatNumber(state.stats.bossesWon);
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
  const form = rebirthFormForState(state);
  const nextForm = nextRebirthForm(state);
  refs.prestigeBody.textContent = form.name;
  refs.prestigeNextBody.textContent = nextForm ? nextForm.name : "Fully evolved";
  refs.confirmPrestige.disabled = preview.gain < 1;
  refs.confirmPrestige.textContent =
    preview.gain >= 1
      ? `REBIRTH FOR +${formatNumber(preview.gain)} ${coreWord(preview.gain).toUpperCase()}`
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
  updateBoss(now);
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

  const achievementNames = [];
  for (const id of achievements) {
    const achievement = ACHIEVEMENT_MAP.get(id);
    if (!achievement) continue;
    achievementNames.push(achievement.name);
    discoveries += 1;
  }

  if (achievementNames.length === 1) {
    showToast(`ACHIEVEMENT // ${achievementNames[0]}`, "achievement");
  } else if (achievementNames.length > 1) {
    showToast(
      `${achievementNames.length} ACHIEVEMENTS // ${achievementNames.join(" / ")}`,
      "achievement"
    );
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

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function gameDialogsOpen() {
  return [
    refs.statsDialog,
    refs.achievementsDialog,
    refs.settingsDialog,
    refs.prestigeDialog,
    refs.confirmDialog
  ].some(dialog => dialog.open);
}

function setBossHealth() {
  if (!activeBoss) return;
  const percent = Math.max(0, Math.min(100, (activeBoss.health / activeBoss.maxHealth) * 100));
  refs.bossHealthFill.style.width = `${percent}%`;
  refs.bossHealthBar.setAttribute("aria-valuenow", String(Math.round(percent)));
  refs.bossHealthBar.setAttribute(
    "aria-valuetext",
    `${activeBoss.health} of ${activeBoss.maxHealth} segments remaining`
  );
}

function spawnBossHitFeedback(clientX, clientY) {
  if (!activeBoss) return;
  const rect = refs.bossTarget.getBoundingClientRect();
  const left =
    Number.isFinite(clientX) && rect.width > 0
      ? Math.min(rect.width - 8, Math.max(8, clientX - rect.left))
      : rect.width * (0.42 + Math.random() * 0.16);
  const top =
    Number.isFinite(clientY) && rect.height > 0
      ? Math.min(rect.height - 8, Math.max(8, clientY - rect.top))
      : rect.height * (0.38 + Math.random() * 0.22);

  for (let index = 0; index < 5; index += 1) {
    const spark = document.createElement("span");
    spark.className = "boss-spark";
    spark.style.left = `${left + (Math.random() * 20 - 10)}px`;
    spark.style.top = `${top + (Math.random() * 16 - 8)}px`;
    spark.style.setProperty("--spark-x", `${Math.round(Math.random() * 92 - 46)}px`);
    spark.style.setProperty("--spark-y", `${Math.round(-18 - Math.random() * 50)}px`);
    refs.bossHitFx.append(spark);
  }

  const damage = document.createElement("span");
  damage.className = "boss-damage";
  damage.textContent = "−1";
  damage.style.left = `${left}px`;
  damage.style.top = `${top}px`;
  refs.bossHitFx.append(damage);

  while (refs.bossHitFx.childElementCount > 52) {
    refs.bossHitFx.firstElementChild?.remove();
  }
}

function animateBossHit() {
  if (prefersReducedMotion()) return;
  try {
    bossHitAnimation?.cancel();
    bossHitAnimation = refs.bossTarget.animate(
      [
        { transform: "translate3d(0, 0, 0) scale(1)" },
        { transform: "translate3d(-6px, 4px, 0) scale(0.986)", offset: 0.28 },
        { transform: "translate3d(4px, -2px, 0) scale(1.006)", offset: 0.68 },
        { transform: "translate3d(0, 0, 0) scale(1)" }
      ],
      { duration: 170, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)" }
    );
    bossShakeAnimation?.cancel();
    bossShakeAnimation = refs.bossCinematic.animate(
      [
        { transform: "translate3d(0, 0, 0)" },
        { transform: "translate3d(-2px, 1px, 0)", offset: 0.3 },
        { transform: "translate3d(2px, -1px, 0)", offset: 0.62 },
        { transform: "translate3d(0, 0, 0)" }
      ],
      { duration: 110, easing: "ease-out" }
    );
  } catch {
    // Visual feedback is optional; gameplay continues without it.
  }
}

function beginBossLive(sequence) {
  if (!activeBoss || activeBoss.sequence !== sequence || activeBoss.resolved) return;
  activeBoss.canHit = true;
  activeBoss.endsAt = Date.now() + activeBoss.boss.durationMs;
  refs.bossOverlay.classList.add("is-live");
  refs.bossTarget.disabled = false;
  refs.bossTaunt.textContent = activeBoss.boss.taunt;
  refs.bossCaption.textContent = "CLICK THE BOSS // BREAK EVERY SEGMENT";
  refs.bossTimer.classList.remove("is-urgent");
  refs.bossTimer.textContent = `${(activeBoss.boss.durationMs / 1000).toFixed(1)}s`;
  refs.statusAnnouncer.textContent = `${activeBoss.boss.name}: ${activeBoss.boss.taunt}`;
  bossAudio.taunt();
  activeBoss.lastHeartbeatAt = 0;
  refs.bossTarget.focus({ preventScroll: true });
}

function startBossEncounter(boss, { force = false } = {}) {
  if (!boss || activeBoss) return false;
  if (!force && gameDialogsOpen()) return false;

  bossSequence += 1;
  const sequence = bossSequence;
  activeBoss = {
    sequence,
    boss,
    health: boss.hits,
    maxHealth: boss.hits,
    canHit: false,
    resolved: false,
    endsAt: 0,
    pausedAt: 0,
    lastHeartbeatAt: 0
  };
  pendingBossProgress = null;

  window.clearTimeout(bossIntroTimer);
  window.clearTimeout(bossIntroScanTimer);
  window.clearTimeout(bossCloseTimer);
  window.clearTimeout(bossFinalizeTimer);
  bossIntroTimer = null;
  bossIntroScanTimer = null;
  bossCloseTimer = null;
  bossFinalizeTimer = null;

  refs.bossOverlay.dataset.boss = boss.id;
  refs.bossOverlay.classList.remove("is-open", "is-live", "is-won", "is-lost", "is-closing", "is-revealing");
  refs.bossClass.textContent = `HOSTILE SIGNAL // ${boss.hits} SEGMENTS`;
  refs.bossTimer.textContent = "--";
  refs.bossTimer.classList.remove("is-urgent");
  refs.bossHealthFill.style.width = "100%";
  refs.bossHealthBar.setAttribute("aria-valuenow", "100");
  refs.bossHealthBar.setAttribute("aria-valuetext", `${boss.hits} of ${boss.hits} segments remaining`);
  refs.bossTaunt.textContent = "SLASH DETECTED";
  refs.bossName.textContent = boss.name;
  refs.bossTitle.textContent = boss.title;
  refs.bossCaption.textContent = "THE SCREEN IS ALREADY OPEN.";
  refs.bossResult.hidden = true;
  refs.bossResultLabel.textContent = "CACHE CLAIMED";
  refs.bossResultValue.textContent = "+0 BTN";
  refs.bossTarget.disabled = true;
  refs.bossTarget.setAttribute("aria-label", `Click ${boss.name} to attack`);

  if (!refs.bossOverlay.open) refs.bossOverlay.showModal();
  document.body.classList.add("boss-active");

  audio.unlock();
  bossAudio.unlock();
  bossAudio.glassSplit();
  bossIntroScanTimer = window.setTimeout(() => bossAudio.scan(), 260);
  refs.statusAnnouncer.textContent = `${boss.name} incoming.`;

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if (!activeBoss || activeBoss.sequence !== sequence || activeBoss.resolved) return;
      refs.bossOverlay.classList.add("is-revealing", "is-open");
    });
  });

  bossIntroTimer = window.setTimeout(
    () => beginBossLive(sequence),
    prefersReducedMotion() ? 80 : 920
  );
  saveGame(false);
  return true;
}

function hitBoss(event) {
  if (!activeBoss || !activeBoss.canHit || activeBoss.resolved) return;
  event.preventDefault();

  activeBoss.health = Math.max(0, activeBoss.health - 1);
  setBossHealth();
  if (!prefersReducedMotion()) {
    spawnBossHitFeedback(event.clientX, event.clientY);
    animateBossHit();
  }
  bossAudio.hit();

  if (activeBoss.health <= 0) {
    finishBoss(true);
    return;
  }

  refs.bossCaption.textContent = `${activeBoss.health} SEGMENT${
    activeBoss.health === 1 ? "" : "S"
  } LEFT // KEEP CLICKING`;
}

function finishBoss(won, { abandoned = false } = {}) {
  if (!activeBoss || activeBoss.resolved) return;
  const current = activeBoss;
  current.resolved = true;
  current.canHit = false;
  current.pausedAt = 0;
  window.clearTimeout(bossIntroTimer);
  window.clearTimeout(bossIntroScanTimer);
  bossIntroTimer = null;
  bossIntroScanTimer = null;
  bossHitAnimation?.cancel();

  let result = null;
  if (!abandoned) {
    result = resolveBoss(state, current.boss.id, won, Date.now());
    pendingBossProgress = result;
    requestSave(220);
  }

  refs.bossOverlay.classList.remove("is-live", "is-won", "is-lost");
  refs.bossOverlay.classList.add(won ? "is-won" : "is-lost");
  refs.bossTimer.classList.remove("is-urgent");
  refs.bossTimer.textContent = won ? "CLEAR" : abandoned ? "--" : "0.0s";
  refs.bossResult.hidden = false;

  if (won) {
    refs.bossTaunt.textContent = "SYSTEM BREACHED";
    refs.bossResultLabel.textContent = "CACHE CLAIMED";
    refs.bossResultValue.textContent = `+${formatNumber(result.reward, 2)} BTN`;
    refs.bossCaption.textContent = "BOSS CLEARED // CACHE ROUTED.";
    bossAudio.win();
  } else if (abandoned) {
    refs.bossTaunt.textContent = "ENCOUNTER ABORTED";
    refs.bossResultLabel.textContent = "NO CACHE";
    refs.bossResultValue.textContent = "STEPPED BACK";
    refs.bossCaption.textContent = "NO REWARD // THE BOSS KEEPS MOVING.";
  } else {
    refs.bossTaunt.textContent = "SIGNAL LOST";
    refs.bossResultLabel.textContent = "NO CACHE";
    refs.bossResultValue.textContent = "0 BTN";
    refs.bossCaption.textContent = "IT LEFT WITH THE SCREEN.";
    bossAudio.fail();
  }

  refs.statusAnnouncer.textContent = won
    ? `Boss defeated. ${formatNumber(result.reward, 2)} buttons claimed.`
    : abandoned
      ? "Boss encounter abandoned. No reward."
      : "Boss escaped. No reward.";

  bossCloseTimer = window.setTimeout(
    closeBossEncounter,
    prefersReducedMotion() ? 160 : won ? 1900 : 1600
  );
}

function closeBossEncounter() {
  if (!activeBoss) return;
  window.clearTimeout(bossCloseTimer);
  bossCloseTimer = null;
  refs.bossOverlay.classList.remove("is-open", "is-live", "is-revealing");
  refs.bossOverlay.classList.add("is-closing");

  bossFinalizeTimer = window.setTimeout(
    () => {
      if (refs.bossOverlay.open) refs.bossOverlay.close();
      refs.bossOverlay.classList.remove("is-closing", "is-won", "is-lost");
      refs.bossResult.hidden = true;
      refs.bossTarget.disabled = false;
      document.body.classList.remove("boss-active");
      activeBoss = null;
      const progress = pendingBossProgress;
      pendingBossProgress = null;
      if (progress) handleProgress(progress);
      lastTick = performance.now();
      render();
      saveGame(false);
      if (document.visibilityState !== "hidden") {
        refs.bigButton.focus({ preventScroll: true });
      }
    },
    prefersReducedMotion() ? 30 : 620
  );
}

function abandonBoss() {
  if (!activeBoss || activeBoss.resolved) return;
  finishBoss(false, { abandoned: true });
}

function cancelBossEncounter() {
  if (!activeBoss) return;
  window.clearTimeout(bossIntroTimer);
  window.clearTimeout(bossIntroScanTimer);
  window.clearTimeout(bossCloseTimer);
  window.clearTimeout(bossFinalizeTimer);
  bossIntroTimer = null;
  bossIntroScanTimer = null;
  bossCloseTimer = null;
  bossFinalizeTimer = null;
  bossHitAnimation?.cancel();
  bossShakeAnimation?.cancel();
  activeBoss = null;
  pendingBossProgress = null;
  if (refs.bossOverlay.open) refs.bossOverlay.close();
  refs.bossOverlay.classList.remove(
    "is-open",
    "is-live",
    "is-won",
    "is-lost",
    "is-closing",
    "is-revealing"
  );
  refs.bossResult.hidden = true;
  refs.bossTarget.disabled = false;
  document.body.classList.remove("boss-active");
}

function updateBoss(now) {
  if (!activeBoss || activeBoss.resolved || !activeBoss.canHit) return;
  const remaining = Math.max(0, activeBoss.endsAt - now);
  refs.bossTimer.textContent = `${(remaining / 1000).toFixed(1)}s`;
  refs.bossTimer.classList.toggle("is-urgent", remaining <= 3000);
  if (remaining <= 5000 && now - activeBoss.lastHeartbeatAt >= 720) {
    activeBoss.lastHeartbeatAt = now;
    bossAudio.heartbeat(1 - remaining / 5000);
  }
  if (remaining <= 0) finishBoss(false);
}

function pauseBossTimer() {
  if (!activeBoss || activeBoss.resolved || !activeBoss.canHit || activeBoss.pausedAt) return;
  activeBoss.pausedAt = Date.now();
}

function resumeBossTimer() {
  if (!activeBoss || activeBoss.resolved || !activeBoss.canHit || !activeBoss.pausedAt) return;
  const hiddenFor = Math.max(0, Date.now() - activeBoss.pausedAt);
  activeBoss.endsAt += hiddenFor;
  activeBoss.pausedAt = 0;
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
  cancelBossEncounter();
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
    showToast("REBIRTH // Not enough run earnings yet.", "error");
    return;
  }
  askConfirm({
    eyebrow: "PERMANENT MUTATION",
    title: `Rebirth for +${formatNumber(prestigePreview(state).gain)} ${coreWord(
      prestigePreview(state).gain
    )}?`,
    body:
      "The current bank, run earnings, upgrades and temporary events will be cleared. " +
      "The press body keeps its earned form. Achievements, lifetime statistics, " +
      "discoveries and settings remain.",
    acceptLabel: "REBIRTH",
    onAccept: () => {
      cancelBossEncounter();
      const beforeForm = rebirthFormForState(state);
      const result = prestige(state, Date.now());
      if (!result.ok) {
        showToast("REBIRTH FAILED // Not enough run earnings.", "error");
        return;
      }
      const afterForm = rebirthFormForState(state);
      closeDialog(refs.prestigeDialog);
      audio.prestige();
      handleProgress(result);
      renderSkins();
      renderAchievements();
      render();
      saveGame(false);
      showToast(
        afterForm.id !== beforeForm.id
          ? `REBIRTH COMPLETE // ${afterForm.name.toUpperCase()} ONLINE // +${formatNumber(
              result.gain
            )} ${coreWord(result.gain)}`
          : `REBIRTH COMPLETE // +${formatNumber(result.gain)} permanent ${coreWord(result.gain)}`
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
      "This erases buttons, upgrades, achievements, discoveries, statistics and rebirths. " +
      "Sound and purchase settings are kept. Export a save first if you may want this run back.",
    acceptLabel: "RESET EVERYTHING",
    onAccept: () => {
      cancelBossEncounter();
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
      showToast("PROGRESS RESET // Pressure Core restored.");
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
      bonus: preview.bonus,
      body: {
        current: rebirthFormForState(state),
        next: nextRebirthForm(state)
      }
    },
    activeEvent: derived.event
      ? {
          type: derived.event.type,
          remainingMs: Math.max(0, derived.event.endsAt - now),
          reward: derived.event.reward
        }
      : null,
    boss: {
      active: activeBoss
        ? {
            id: activeBoss.boss.id,
            name: activeBoss.boss.name,
            health: activeBoss.health,
            maxHealth: activeBoss.maxHealth,
            canHit: activeBoss.canHit,
            resolved: activeBoss.resolved,
            remainingMs: activeBoss.canHit ? Math.max(0, activeBoss.endsAt - now) : 0
          }
        : null,
      wins: state.stats.bossesWon,
      losses: state.stats.bossesLost,
      nextBossInMs: Math.max(0, state.nextBossAt - now)
    },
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
      confirm: refs.confirmDialog.open,
      boss: refs.bossOverlay.open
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

  if (!activeBoss) {
    const eventStart = maybeStartEvent(state, now);
    if (eventStart) {
      handleProgress(eventStart);
      handleEventStart(eventStart);
    }

    if (!state.event && !gameDialogsOpen()) {
      const bossStart = maybeStartBoss(state, now);
      if (bossStart) startBossEncounter(bossStart.boss);
    }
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

  refs.bossTarget.addEventListener("click", event => {
    audio.unlock();
    hitBoss(event);
  });
  refs.bossOverlay.addEventListener("cancel", event => {
    event.preventDefault();
    abandonBoss();
  });
  refs.bossOverlay.addEventListener("close", () => {
    if (activeBoss && !activeBoss.resolved) cancelBossEncounter();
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
      pauseBossTimer();
      saveGame(false);
    } else {
      resumeBossTimer();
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
    setNextBossAt(timestamp) {
      const value = Number(timestamp);
      if (Number.isFinite(value)) state.nextBossAt = value;
      return renderGameToText();
    },
    triggerBoss(id) {
      const boss = id ? bossById(id) : randomBoss();
      if (!boss) return renderGameToText();
      startBossEncounter(boss, { force: true });
      return renderGameToText();
    },
    bossReady() {
      if (activeBoss) beginBossLive(activeBoss.sequence);
      return renderGameToText();
    },
    expireBoss() {
      if (activeBoss && activeBoss.canHit && !activeBoss.resolved) {
        activeBoss.endsAt = Date.now() - 1;
        updateBoss(Date.now());
      }
      return renderGameToText();
    },
    abandonBoss() {
      abandonBoss();
      return renderGameToText();
    },
    leaderboardSnapshot: () => leaderboardSnapshot(state, Date.now())
  };
}

window.setInterval(tick, 100);
window.setInterval(() => saveGame(false), 10_000);
registerServiceWorker();
