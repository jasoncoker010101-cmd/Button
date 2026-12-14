export const SAVE_VERSION = 1;
export const PRESTIGE_BASE = 1_000_000;
export const PRESTIGE_CORE_BONUS = 0.1;

// Shapes are a visual axis of the existing rebirth count, not a saved appearance choice.
// Keeping this derived means older saves and older builds remain compatible.
export const REBIRTH_FORMS = [
  {
    id: "core",
    name: "Pressure Core",
    description: "The original pressure dome, rebuilt for another cycle.",
    minRebirths: 0
  },
  {
    id: "saurian",
    name: "Saurian Press",
    description: "A fossil jaw reforged into a single predatory switch.",
    minRebirths: 1
  },
  {
    id: "maw",
    name: "Mecha Maw",
    description: "A hinged industrial mouth with a gear-driven bite.",
    minRebirths: 2
  },
  {
    id: "swarm",
    name: "Cell Cluster",
    description: "A linked cluster of presses that moves as one body.",
    minRebirths: 3
  }
];
export const RAPID_WINDOW_MS = 3_000;
export const RAPID_PRESS_TARGET = 13;
export const EVENT_MIN_DELAY_MS = 120_000;
export const EVENT_MAX_DELAY_MS = 300_000;
export const BOSS_MIN_PRESSES = 40;
export const BOSS_MIN_DELAY_MS = 95_000;
export const BOSS_MAX_DELAY_MS = 190_000;

// Bosses use fixed hit counts so a fight reads clearly on a phone. Rewards scale
// from the player's current economy, not from an arbitrary fake score.
export const BOSSES = [
  {
    id: "auditor",
    name: "THE AUDITOR",
    title: "COMPLIANCE // LINE 07",
    taunt: "READY TO CLICK?",
    hits: 18,
    durationMs: 11_000,
    rewardSeconds: 30
  },
  {
    id: "foreman",
    name: "THE FOREMAN",
    title: "FOUNDRY // NIGHT SHIFT",
    taunt: "READY TO CLICK?",
    hits: 22,
    durationMs: 12_500,
    rewardSeconds: 45
  },
  {
    id: "null-partner",
    name: "NULL PARTNER",
    title: "ASSET CONTROL // UNLISTED",
    taunt: "READY TO CLICK?",
    hits: 26,
    durationMs: 14_000,
    rewardSeconds: 60
  }
];

const BOSS_BY_ID = new Map(BOSSES.map(boss => [boss.id, boss]));

const HOUR_MS = 60 * 60 * 1000;

const NUMBER_SUFFIXES = [
  "",
  "K",
  "M",
  "B",
  "T",
  "Qa",
  "Qi",
  "Sx",
  "Sp",
  "Oc",
  "No",
  "Dc"
];

export const UPGRADES = [
  {
    id: "finger",
    name: "Better Finger",
    description: "A more deliberate press. Every level adds one button to each manual press.",
    baseCost: 15,
    growth: 1.16,
    unlockAt: 0,
    lockText: "Available immediately",
    effects: { clickFlat: 1 }
  },
  {
    id: "auto",
    name: "Auto Presser",
    description: "A small motor keeps tapping while you are away. Adds one button per second.",
    baseCost: 90,
    growth: 1.18,
    unlockAt: 35,
    lockText: "Earn 35 buttons",
    effects: { bps: 1 }
  },
  {
    id: "stronger",
    name: "Stronger Button",
    description: "Reinforced springs make the whole press mechanism hit harder.",
    baseCost: 300,
    growth: 1.3,
    unlockAt: 120,
    lockText: "Earn 120 buttons",
    effects: { clickPct: 0.25 }
  },
  {
    id: "mechanical",
    name: "Mechanical Finger",
    description: "A cam-driven finger adds a steady mechanical press to production.",
    baseCost: 2_500,
    growth: 1.24,
    unlockAt: 1_500,
    lockText: "Earn 1,500 buttons",
    effects: { bps: 8 }
  },
  {
    id: "factory",
    name: "Button Factory",
    description: "Rows of machines turn raw pressure into a continuous button supply.",
    baseCost: 25_000,
    growth: 1.25,
    unlockAt: 12_000,
    lockText: "Earn 12,000 buttons",
    effects: { bps: 70 }
  },
  {
    id: "super",
    name: "Super Presser",
    description: "An overbuilt press line that multiplies output as the assembly grows.",
    baseCost: 250_000,
    growth: 1.28,
    unlockAt: 100_000,
    lockText: "Earn 100,000 buttons",
    effects: { bps: 700, productionPct: 0.01 }
  },
  {
    id: "quantum",
    name: "Quantum Button",
    description: "The button exists in several production states. Presses also siphon a share of output.",
    baseCost: 5_000_000,
    growth: 1.31,
    unlockAt: 1_000_000,
    lockText: "Earn 1,000,000 buttons",
    effects: { bps: 9_000, bpsClickShare: 0.002 }
  },
  {
    id: "corporation",
    name: "The Button Corporation",
    description: "A global pressure concern. Massive production and a rising system-wide bonus.",
    baseCost: 80_000_000,
    growth: 1.35,
    unlockAt: 25_000_000,
    lockText: "Earn 25,000,000 buttons",
    effects: { bps: 100_000, productionPct: 0.02 }
  },
  {
    id: "other-button",
    name: "The Other Button",
    description: "It was under the first button the whole time. Improves clicks and production.",
    baseCost: 313,
    growth: 1.6,
    secret: true,
    requiresAchievement: "pattern",
    effects: { clickPct: 0.13, productionPct: 0.03 }
  },
  {
    id: "afterhours",
    name: "After-Hours Press",
    description: "A night-shift modification nobody signed off on. Raises all production.",
    baseCost: 50_000,
    growth: 1.45,
    secret: true,
    requiresAchievement: "night-operator",
    effects: { bps: 500, productionPct: 0.1 }
  }
];

const UPGRADE_BY_ID = new Map(UPGRADES.map(upgrade => [upgrade.id, upgrade]));

export const ACHIEVEMENTS = [
  {
    id: "first-press",
    name: "First Contact",
    description: "Press the button once.",
    reward: { clickPct: 0.02 },
    condition: state => state.stats.manualPresses >= 1
  },
  {
    id: "hundred",
    name: "Warm-Up",
    description: "Press the button 100 times.",
    reward: { clickPct: 0.02 },
    condition: state => state.stats.manualPresses >= 100
  },
  {
    id: "thousand",
    name: "Operator",
    description: "Press the button 1,000 times.",
    reward: { clickPct: 0.03 },
    condition: state => state.stats.manualPresses >= 1_000
  },
  {
    id: "ten-thousand",
    name: "Repetition Injury",
    description: "Press the button 10,000 times.",
    reward: { productionPct: 0.03 },
    condition: state => state.stats.manualPresses >= 10_000
  },
  {
    id: "first-upgrade",
    name: "Procurement",
    description: "Buy your first upgrade.",
    reward: { productionPct: 0.01 },
    condition: state => state.stats.lifetimeUpgrades >= 1
  },
  {
    id: "first-auto",
    name: "Hands-Free",
    description: "Own an Auto Presser.",
    reward: { productionPct: 0.02 },
    condition: state => state.upgrades.auto >= 1
  },
  {
    id: "million",
    name: "Seven Figures",
    description: "Earn one million buttons in total.",
    reward: { productionPct: 0.05 },
    condition: state => state.stats.lifetimeButtons >= 1_000_000
  },
  {
    id: "billion",
    name: "Button Baron",
    description: "Earn one billion buttons in total.",
    reward: { productionPct: 0.15 },
    condition: state => state.stats.lifetimeButtons >= 1_000_000_000
  },
  {
    id: "hundred-upgrades",
    name: "Assembly Line",
    description: "Purchase 100 upgrades across all runs.",
    reward: { clickPct: 0.05 },
    condition: state => state.stats.lifetimeUpgrades >= 100
  },
  {
    id: "reborn",
    name: "Second Cycle",
    description: "Rebirth once.",
    reward: { productionPct: 0.05 },
    condition: state => state.prestige.count >= 1
  },
  {
    id: "pattern",
    name: "Pattern Recognition",
    description: "Press 13 times in three seconds.",
    hidden: true,
    reward: { clickPct: 0.1 },
    condition: state => state.pressWindow.count >= RAPID_PRESS_TARGET
  },
  {
    id: "bare-hands",
    name: "Bare Hands",
    description: "Reach 100 presses without buying a single upgrade.",
    hidden: true,
    reward: { clickPct: 0.15 },
    condition: state => state.stats.manualPresses >= 100 && state.stats.lifetimeUpgrades === 0
  },
  {
    id: "silent",
    name: "Silent Treatment",
    description: "Reach 100 presses with sound switched off.",
    hidden: true,
    reward: { productionPct: 0.03 },
    condition: state => state.settings.muted && state.stats.manualPresses >= 100
  },
  {
    id: "night-operator",
    name: "Night Operator",
    description: "Press the button between 2:00 and 4:00 in the morning.",
    hidden: true,
    reward: { productionPct: 0.05 },
    condition: (state, now) => {
      const hour = new Date(now).getHours();
      const recentPress =
        state.pressWindow.startedAt > 0 &&
        now - state.pressWindow.startedAt <= RAPID_WINDOW_MS;
      return state.stats.manualPresses >= 1 && recentPress && hour >= 2 && hour < 4;
    }
  },
  {
    id: "golden",
    name: "Gold Standard",
    description: "Witness a Golden Button event.",
    hidden: true,
    reward: { clickPct: 0.02 },
    condition: state => state.stats.eventCounts.golden >= 1
  },
  {
    id: "overdrive",
    name: "Redline",
    description: "Witness an Overdrive event.",
    hidden: true,
    reward: { clickPct: 0.02 },
    condition: state => state.stats.eventCounts.overdrive >= 1
  },
  {
    id: "mystery",
    name: "Uncalculated",
    description: "Receive a Mystery Bonus.",
    hidden: true,
    reward: { productionPct: 0.02 },
    condition: state => state.stats.eventCounts.mystery >= 1
  },
  {
    id: "glitch",
    name: "Reality Error",
    description: "Witness a Glitch event.",
    hidden: true,
    reward: { productionPct: 0.02 },
    condition: state => state.stats.eventCounts.glitch >= 1
  },
  {
    id: "boss-breaker",
    name: "Line Breaker",
    description: "Defeat a random boss encounter.",
    reward: { clickPct: 0.04 },
    condition: state => state.stats.bossesWon >= 1
  },
  {
    id: "boss-hunter",
    name: "Hostile Takeover",
    description: "Defeat five boss encounters.",
    hidden: true,
    reward: { productionPct: 0.05 },
    condition: state => state.stats.bossesWon >= 5
  }
];

const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map(achievement => [achievement.id, achievement]));

export const BUTTON_STYLES = [
  {
    id: "signal",
    name: "Signal Red",
    description: "The factory-standard press face.",
    condition: () => true
  },
  {
    id: "scorched",
    name: "Scorched",
    description: "Worn dark by a thousand manual cycles.",
    condition: state => state.stats.manualPresses >= 1_000
  },
  {
    id: "radiant",
    name: "Radiant",
    description: "A hotter signal ring for serious output.",
    condition: state => state.stats.lifetimeButtons >= 100_000
  },
  {
    id: "fracture",
    name: "Fracture",
    description: "The surface never quite reassembled after the glitch.",
    condition: state => Boolean(state.achievements.glitch)
  },
  {
    id: "singularity",
    name: "Singularity",
    description: "A press face rebuilt from a collapsed run.",
    condition: state => state.prestige.count >= 1
  }
];

export const THEMES = [
  {
    id: "control",
    name: "Control Room",
    description: "Warm black steel and signal red.",
    condition: () => true
  },
  {
    id: "blueprint",
    name: "Blueprint",
    description: "Cold drafting-table surfaces after ten thousand presses.",
    condition: state => state.stats.manualPresses >= 10_000
  },
  {
    id: "paper",
    name: "Paper Log",
    description: "An off-white maintenance record for million-button operations.",
    condition: state => state.stats.lifetimeButtons >= 1_000_000
  }
];

const BUTTON_STYLE_IDS = new Set(BUTTON_STYLES.map(style => style.id));
const THEME_IDS = new Set(THEMES.map(theme => theme.id));

export const EVENT_TYPES = {
  golden: {
    id: "golden",
    name: "Golden Button",
    tag: "RARE SIGNAL",
    description: "All click and automatic earnings are multiplied by 5.",
    durationMs: 20_000
  },
  overdrive: {
    id: "overdrive",
    name: "Overdrive",
    tag: "OUTPUT SPIKE",
    description: "Automatic production is multiplied by 6.",
    durationMs: 30_000
  },
  mystery: {
    id: "mystery",
    name: "Mystery Bonus",
    tag: "UNCLASSIFIED",
    description: "An unexplained deposit has been added to the counter.",
    durationMs: 7_000
  },
  glitch: {
    id: "glitch",
    name: "Glitch",
    tag: "SYSTEM FAULT",
    description: "The interface is unstable. Nothing has been taken away.",
    durationMs: 12_000
  }
};

const EVENT_IDS = new Set(Object.keys(EVENT_TYPES));

function finiteNumber(value, fallback = 0) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return parsed;
}

function safeInteger(value, fallback = 0, maximum = Number.MAX_SAFE_INTEGER) {
  const parsed = Math.floor(finiteNumber(value, fallback));
  return Math.min(maximum, Math.max(0, parsed));
}

function clampNumber(value) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(Number.MAX_VALUE, value);
}

function nowIso(now) {
  return new Date(now).toISOString();
}

function uniquePush(array, value) {
  if (!array.includes(value)) {
    array.push(value);
    return true;
  }
  return false;
}

export function formatNumber(value, decimals = 2) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "0";
  const absolute = Math.abs(amount);

  if (absolute < 1_000) {
    if (absolute >= 100 || decimals <= 0) {
      return String(Math.round(amount));
    }
    const precision = absolute >= 10 ? Math.min(1, decimals) : decimals;
    return String(Number(amount.toFixed(precision)));
  }

  let tier = Math.floor(Math.log10(absolute) / 3);
  if (tier >= NUMBER_SUFFIXES.length) {
    return amount.toExponential(2).replace("+", "");
  }

  let scaled = amount / 1_000 ** tier;
  let precision = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
  let rounded = Number(scaled.toFixed(precision));

  if (Math.abs(rounded) >= 1_000 && tier < NUMBER_SUFFIXES.length - 1) {
    tier += 1;
    scaled = amount / 1_000 ** tier;
    precision = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
    rounded = Number(scaled.toFixed(precision));
  }

  return `${rounded}${NUMBER_SUFFIXES[tier]}`;
}

export function formatRate(value) {
  return `${formatNumber(value, 2)}/s`;
}

export function formatDuration(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(finiteNumber(milliseconds) / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${String(hours).padStart(2, "0")}h`;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}

function freshUpgradeCounts() {
  return Object.fromEntries(UPGRADES.map(upgrade => [upgrade.id, 0]));
}

export function createState(now = Date.now()) {
  return {
    version: SAVE_VERSION,
    buttons: 0,
    upgrades: freshUpgradeCounts(),
    stats: {
      lifetimeButtons: 0,
      runButtons: 0,
      manualPresses: 0,
      lifetimeUpgrades: 0,
      playMs: 0,
      highestBps: 0,
      eventCounts: {
        golden: 0,
        overdrive: 0,
        mystery: 0,
        glitch: 0
      },
      bossesWon: 0,
      bossesLost: 0,
      bossesSeen: 0,
      startedAt: now
    },
    achievements: {},
    unlocks: {
      buttons: ["signal"],
      themes: ["control"]
    },
    appearance: {
      button: "signal",
      theme: "control"
    },
    prestige: {
      cores: 0,
      count: 0,
      lastAt: 0
    },
    settings: {
      muted: false,
      buyMode: 1
    },
    event: null,
    nextEventAt: now + 150_000,
    nextBossAt: now + BOSS_MIN_DELAY_MS,
    pressWindow: {
      startedAt: 0,
      count: 0
    },
    meta: {
      createdAt: now,
      lastSavedAt: now
    }
  };
}

function normalizeEvent(raw, now) {
  if (!raw || typeof raw !== "object" || !EVENT_IDS.has(raw.type)) return null;
  const startedAt = safeInteger(raw.startedAt, now);
  const endsAt = safeInteger(raw.endsAt, 0);
  if (endsAt <= now) return null;
  const event = {
    type: raw.type,
    startedAt,
    endsAt,
    reward: safeInteger(raw.reward, 0)
  };
  return event;
}

export function normalizeState(raw, now = Date.now()) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("The save file does not contain a game state.");
  }
  if (raw.version !== undefined && raw.version !== SAVE_VERSION) {
    throw new Error("That save file uses an unsupported version.");
  }

  const state = createState(now);
  state.buttons = clampNumber(finiteNumber(raw.buttons, 0));

  const stats = raw.stats && typeof raw.stats === "object" ? raw.stats : {};
  state.stats.lifetimeButtons = Math.max(
    state.buttons,
    finiteNumber(stats.lifetimeButtons, 0)
  );
  state.stats.runButtons = Math.max(
    state.buttons,
    finiteNumber(stats.runButtons, 0)
  );
  state.stats.manualPresses = safeInteger(stats.manualPresses, 0);
  state.stats.lifetimeUpgrades = safeInteger(stats.lifetimeUpgrades, 0);
  state.stats.playMs = safeInteger(stats.playMs, 0);
  state.stats.highestBps = finiteNumber(stats.highestBps, 0);
  state.stats.startedAt = safeInteger(stats.startedAt, now);

  const eventCounts =
    stats.eventCounts && typeof stats.eventCounts === "object" ? stats.eventCounts : {};
  for (const type of EVENT_IDS) {
    state.stats.eventCounts[type] = safeInteger(eventCounts[type], 0);
  }
  state.stats.bossesWon = safeInteger(stats.bossesWon, 0);
  state.stats.bossesLost = safeInteger(stats.bossesLost, 0);
  state.stats.bossesSeen = Math.max(
    safeInteger(stats.bossesSeen, 0),
    state.stats.bossesWon + state.stats.bossesLost
  );

  const upgrades = raw.upgrades && typeof raw.upgrades === "object" ? raw.upgrades : {};
  for (const definition of UPGRADES) {
    state.upgrades[definition.id] = safeInteger(upgrades[definition.id], 0, 1_000_000);
  }

  const achievements =
    raw.achievements && typeof raw.achievements === "object" ? raw.achievements : {};
  for (const achievement of ACHIEVEMENTS) {
    if (!achievements[achievement.id]) continue;
    const timestamp = Number(achievements[achievement.id]);
    state.achievements[achievement.id] =
      Number.isFinite(timestamp) && timestamp > 0 ? timestamp : now;
  }

  const unlocks = raw.unlocks && typeof raw.unlocks === "object" ? raw.unlocks : {};
  if (Array.isArray(unlocks.buttons)) {
    for (const id of unlocks.buttons) {
      if (BUTTON_STYLE_IDS.has(id)) uniquePush(state.unlocks.buttons, id);
    }
  }
  if (Array.isArray(unlocks.themes)) {
    for (const id of unlocks.themes) {
      if (THEME_IDS.has(id)) uniquePush(state.unlocks.themes, id);
    }
  }

  const appearance =
    raw.appearance && typeof raw.appearance === "object" ? raw.appearance : {};
  if (state.unlocks.buttons.includes(appearance.button)) {
    state.appearance.button = appearance.button;
  }
  if (state.unlocks.themes.includes(appearance.theme)) {
    state.appearance.theme = appearance.theme;
  }

  const prestige = raw.prestige && typeof raw.prestige === "object" ? raw.prestige : {};
  state.prestige.cores = safeInteger(prestige.cores, 0);
  state.prestige.count = safeInteger(prestige.count, 0);
  state.prestige.lastAt = safeInteger(prestige.lastAt, 0);

  const settings = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
  state.settings.muted = Boolean(settings.muted);
  state.settings.buyMode = Number(settings.buyMode) === 10 ? 10 : 1;

  state.event = normalizeEvent(raw.event, now);
  state.nextEventAt = safeInteger(raw.nextEventAt, now + 150_000);
  const nextBossAt = finiteNumber(raw.nextBossAt, 0);
  state.nextBossAt =
    nextBossAt > 0
      ? Math.min(now + 7 * 24 * HOUR_MS, safeInteger(nextBossAt, now + BOSS_MIN_DELAY_MS))
      : now + BOSS_MIN_DELAY_MS;

  const pressWindow =
    raw.pressWindow && typeof raw.pressWindow === "object" ? raw.pressWindow : {};
  state.pressWindow.startedAt = safeInteger(pressWindow.startedAt, 0);
  state.pressWindow.count = safeInteger(pressWindow.count, 0, 1_000);

  const meta = raw.meta && typeof raw.meta === "object" ? raw.meta : {};
  state.meta.createdAt = safeInteger(meta.createdAt, now);
  state.meta.lastSavedAt = safeInteger(meta.lastSavedAt, now);

  return state;
}

export function serializeState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function exportSave(state, now = Date.now()) {
  return {
    format: "the-button-save",
    version: SAVE_VERSION,
    exportedAt: nowIso(now),
    state: serializeState(state)
  };
}

export function deserializeSave(value, now = Date.now()) {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error("That file is not valid JSON.");
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("That file does not contain a save.");
  }
  if (parsed.format !== undefined) {
    if (parsed.format !== "the-button-save") {
      throw new Error("That file is not a THE BUTTON save.");
    }
    if (parsed.version !== SAVE_VERSION) {
      throw new Error("That save file uses an unsupported version.");
    }
    return normalizeState(parsed.state, now);
  }
  return normalizeState(parsed, now);
}

export function achievementBonuses(state) {
  let clickPct = 0;
  let productionPct = 0;
  for (const achievement of ACHIEVEMENTS) {
    if (!state.achievements[achievement.id]) continue;
    clickPct += achievement.reward?.clickPct || 0;
    productionPct += achievement.reward?.productionPct || 0;
  }
  return { clickPct, productionPct };
}

function activeEvent(state, now) {
  if (!state.event || state.event.endsAt <= now) return null;
  return state.event;
}

export function deriveState(state, now = Date.now()) {
  const levels = state.upgrades;
  const bonuses = achievementBonuses(state);
  const event = activeEvent(state, now);
  const prestigeMultiplier = 1 + state.prestige.cores * PRESTIGE_CORE_BONUS;

  const rawBps =
    levels.auto * 1 +
    levels.mechanical * 8 +
    levels.factory * 70 +
    levels.super * 700 +
    levels.quantum * 9_000 +
    levels.corporation * 100_000 +
    levels.afterhours * 500;

  const upgradeProduction =
    1 +
    levels.super * 0.01 +
    levels.quantum * 0 +
    levels.corporation * 0.02 +
    levels["other-button"] * 0.03 +
    levels.afterhours * 0.1;

  const normalProduction =
    rawBps *
    upgradeProduction *
    (1 + bonuses.productionPct) *
    prestigeMultiplier;

  const eventProductionMultiplier =
    event?.type === "golden" ? 5 : event?.type === "overdrive" ? 6 : 1;
  const eventClickMultiplier = event?.type === "golden" ? 5 : 1;

  const quantumClick = normalProduction * levels.quantum * 0.002;
  const clickFlat = 1 + levels.finger + quantumClick;
  const clickMultiplier =
    (1 +
      levels.stronger * 0.25 +
      levels["other-button"] * 0.13 +
      bonuses.clickPct) *
    prestigeMultiplier *
    eventClickMultiplier;

  return {
    bps: normalProduction * eventProductionMultiplier,
    normalProduction,
    clickPower: clickFlat * clickMultiplier,
    rawBps,
    prestigeMultiplier,
    achievementClickBonus: bonuses.clickPct,
    achievementProductionBonus: bonuses.productionPct,
    event: event ? { ...event } : null,
    eventProductionMultiplier,
    eventClickMultiplier
  };
}

export function upgradeIsRevealed(definition, state) {
  if (!definition.secret) return true;
  return Boolean(definition.requiresAchievement && state.achievements[definition.requiresAchievement]);
}

export function isUpgradeUnlocked(definition, state) {
  if (!definition || !upgradeIsRevealed(definition, state)) return false;
  if (definition.secret) return true;
  return state.stats.lifetimeButtons >= definition.unlockAt;
}

export function upgradeCost(definition, owned) {
  return Math.ceil(definition.baseCost * definition.growth ** owned);
}

export function quoteUpgrade(state, id, amount = 1) {
  const definition = UPGRADE_BY_ID.get(id);
  if (!definition) return { ok: false, reason: "unknown", cost: 0 };
  if (!isUpgradeUnlocked(definition, state)) {
    return { ok: false, reason: "locked", cost: 0, definition };
  }
  const quantity = Number(amount) === 10 ? 10 : 1;
  const owned = state.upgrades[id] || 0;
  let cost = 0;
  for (let index = 0; index < quantity; index += 1) {
    cost += upgradeCost(definition, owned + index);
  }
  return {
    ok: state.buttons >= cost,
    reason: state.buttons >= cost ? null : "funds",
    cost,
    quantity,
    owned,
    definition
  };
}

function addEarned(state, amount) {
  const earned = clampNumber(amount);
  if (!earned) return 0;
  state.buttons = clampNumber(state.buttons + earned);
  state.stats.lifetimeButtons = clampNumber(state.stats.lifetimeButtons + earned);
  state.stats.runButtons = clampNumber(state.stats.runButtons + earned);
  return earned;
}

export function evaluateAchievements(state, now = Date.now()) {
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (state.achievements[achievement.id]) continue;
    let earned = false;
    try {
      earned = Boolean(achievement.condition(state, now));
    } catch {
      earned = false;
    }
    if (!earned) continue;
    state.achievements[achievement.id] = now;
    unlocked.push(achievement.id);
  }
  return unlocked;
}

export function syncUnlocks(state) {
  const buttons = [];
  const themes = [];
  if (!Array.isArray(state.unlocks.buttons)) state.unlocks.buttons = ["signal"];
  if (!Array.isArray(state.unlocks.themes)) state.unlocks.themes = ["control"];
  for (const style of BUTTON_STYLES) {
    if (!style.condition(state)) continue;
    if (uniquePush(state.unlocks.buttons, style.id)) buttons.push(style.id);
  }
  for (const theme of THEMES) {
    if (!theme.condition(state)) continue;
    if (uniquePush(state.unlocks.themes, theme.id)) themes.push(theme.id);
  }
  return { buttons, themes };
}

export function progressState(state, now = Date.now()) {
  if (state.event && state.event.endsAt <= now) state.event = null;
  const achievements = evaluateAchievements(state, now);
  const unlocks = syncUnlocks(state);
  const derived = deriveState(state, now);
  if (derived.bps > state.stats.highestBps) state.stats.highestBps = derived.bps;
  return {
    achievements,
    unlockButtons: unlocks.buttons,
    unlockThemes: unlocks.themes,
    derived
  };
}

export function press(state, now = Date.now()) {
  const derived = deriveState(state, now);
  const amount = addEarned(state, derived.clickPower);
  state.stats.manualPresses += 1;

  const window = state.pressWindow;
  if (!window.startedAt || now - window.startedAt > RAPID_WINDOW_MS || now < window.startedAt) {
    state.pressWindow = { startedAt: now, count: 1 };
  } else {
    window.count += 1;
  }

  return { amount, ...progressState(state, now) };
}

export function advance(state, seconds, now = Date.now()) {
  const delta = Math.max(0, Math.min(86_400, finiteNumber(seconds)));
  if (!delta) return { earned: 0, ...progressState(state, now) };
  const before = deriveState(state, now);
  const earned = addEarned(state, before.bps * delta);
  state.stats.playMs = safeInteger(state.stats.playMs + delta * 1000, 0);
  return { earned, ...progressState(state, now) };
}

export function purchaseUpgrade(state, id, amount = 1, now = Date.now()) {
  const quote = quoteUpgrade(state, id, amount);
  if (!quote.ok) {
    return {
      ok: false,
      reason: quote.reason,
      cost: quote.cost,
      ...progressState(state, now)
    };
  }

  state.buttons = Math.max(0, state.buttons - quote.cost);
  state.upgrades[id] = (state.upgrades[id] || 0) + quote.quantity;
  state.stats.lifetimeUpgrades += quote.quantity;

  return {
    ok: true,
    cost: quote.cost,
    quantity: quote.quantity,
    id,
    ...progressState(state, now)
  };
}

export function beginEvent(state, type, now = Date.now(), random = Math.random) {
  const definition = EVENT_TYPES[type];
  if (!definition) throw new Error("Unknown event type.");

  let reward = 0;
  if (type === "mystery") {
    const derived = deriveState(state, now);
    const base = Math.max(50, Math.floor(derived.bps * 30 + derived.clickPower * 13));
    const roll = Math.min(0.999999, Math.max(0, Number(random())));
    const factor = [0.5, 1, 2][Math.floor(roll * 3)];
    reward = addEarned(state, Math.floor(base * factor));
  }

  state.event = {
    type,
    startedAt: now,
    endsAt: now + definition.durationMs,
    reward
  };
  state.stats.eventCounts[type] += 1;

  return {
    event: { ...state.event, definition },
    ...progressState(state, now)
  };
}

export function randomEventType(random = Math.random) {
  const roll = Math.min(0.999999, Math.max(0, Number(random())));
  return ["golden", "overdrive", "mystery", "glitch"][Math.floor(roll * 4)];
}

export function maybeStartEvent(state, now = Date.now(), random = Math.random) {
  if (state.event && state.event.endsAt > now) return null;
  if (state.stats.manualPresses < 25) return null;
  if (!Number.isFinite(state.nextEventAt) || now < state.nextEventAt) return null;

  const type = randomEventType(random);
  const result = beginEvent(state, type, now, random);
  const delayRoll = Math.min(0.999999, Math.max(0, Number(random())));
  state.nextEventAt =
    now + EVENT_MIN_DELAY_MS + Math.floor(delayRoll * (EVENT_MAX_DELAY_MS - EVENT_MIN_DELAY_MS));
  return result;
}

export function bossById(id) {
  return BOSS_BY_ID.get(id) || null;
}

export function randomBoss(random = Math.random) {
  const roll = Math.min(0.999999, Math.max(0, Number(random())));
  return BOSSES[Math.floor(roll * BOSSES.length)];
}

export function bossReward(state, bossId, now = Date.now()) {
  const boss = bossById(bossId);
  if (!boss) return 0;
  const derived = deriveState(state, now);
  // Do not let Golden/Overdrive event multipliers inflate a boss cache, and
  // do not use bps (which includes them). A boss pays time-equivalent output.
  const production = Math.max(0, derived.normalProduction);
  const baseClick = derived.clickPower / (derived.eventClickMultiplier || 1);
  const reward = production * boss.rewardSeconds + baseClick * 25;
  return Math.max(10, Math.floor(Number.isFinite(reward) ? reward : 10));
}

export function maybeStartBoss(state, now = Date.now(), random = Math.random) {
  if (state.stats.manualPresses < BOSS_MIN_PRESSES) return null;
  if (state.event && state.event.endsAt > now) return null;
  if (!Number.isFinite(state.nextBossAt)) state.nextBossAt = now + BOSS_MIN_DELAY_MS;

  // The first encounter is the tutorial boss. It must arrive as soon as the
  // press gate is met, rather than hiding behind the initial idle cooldown.
  // "Seen" is written when a boss is offered, so abandoning or reloading a
  // fight cannot bypass the cooldown that starts with it.
  const seen = Math.max(
    state.stats.bossesSeen || 0,
    (state.stats.bossesWon || 0) + (state.stats.bossesLost || 0)
  );
  if (seen > 0 && now < state.nextBossAt) return null;

  const boss = randomBoss(random);
  const delayRoll = Math.min(0.999999, Math.max(0, Number(random())));
  state.nextBossAt =
    now + BOSS_MIN_DELAY_MS + Math.floor(delayRoll * (BOSS_MAX_DELAY_MS - BOSS_MIN_DELAY_MS));
  state.stats.bossesSeen = seen + 1;
  return { boss: { ...boss }, nextBossAt: state.nextBossAt };
}

export function resolveBoss(state, bossId, won, now = Date.now()) {
  const boss = bossById(bossId);
  if (!boss) return { ok: false, won: false, reward: 0, ...progressState(state, now) };

  let reward = 0;
  if (won) {
    reward = bossReward(state, boss.id, now);
    addEarned(state, reward);
    state.stats.bossesWon += 1;
  } else {
    state.stats.bossesLost += 1;
  }

  return {
    ok: true,
    boss: { ...boss },
    won: Boolean(won),
    reward,
    ...progressState(state, now)
  };
}

export function prestigePreview(state) {
  const runButtons = finiteNumber(state.stats.runButtons, 0);
  const gain = Math.floor((runButtons / PRESTIGE_BASE) ** 0.6);
  const unlocked = runButtons >= PRESTIGE_BASE || state.prestige.count > 0;
  const nextTarget =
    gain < 1
      ? PRESTIGE_BASE
      : PRESTIGE_BASE * (gain + 1) ** (1 / 0.6);
  return {
    unlocked,
    gain,
    cores: state.prestige.cores,
    count: state.prestige.count,
    bonus: 1 + state.prestige.cores * PRESTIGE_CORE_BONUS,
    nextTarget: Math.ceil(nextTarget)
  };
}

export function prestige(state, now = Date.now()) {
  const preview = prestigePreview(state);
  if (preview.gain < 1) {
    return { ok: false, gain: 0, ...progressState(state, now) };
  }

  state.prestige.cores += preview.gain;
  state.prestige.count += 1;
  state.prestige.lastAt = now;
  state.buttons = 0;
  state.upgrades = freshUpgradeCounts();
  state.stats.runButtons = 0;
  state.event = null;
  state.pressWindow = { startedAt: 0, count: 0 };
  state.nextEventAt = now + 120_000;
  state.nextBossAt = now + BOSS_MIN_DELAY_MS;

  return {
    ok: true,
    gain: preview.gain,
    ...progressState(state, now)
  };
}

export function resetProgress(state, now = Date.now()) {
  const next = createState(now);
  next.settings = {
    muted: Boolean(state.settings.muted),
    buyMode: state.settings.buyMode === 10 ? 10 : 1
  };
  return next;
}

export function pressWindowIsActive(state, now = Date.now()) {
  return Boolean(
    state.pressWindow.startedAt &&
      now - state.pressWindow.startedAt <= RAPID_WINDOW_MS
  );
}

export function hourOf(now) {
  return new Date(Math.floor(now / HOUR_MS) * HOUR_MS).getHours();
}

export function achievementById(id) {
  return ACHIEVEMENT_BY_ID.get(id) || null;
}

export function upgradeById(id) {
  return UPGRADE_BY_ID.get(id) || null;
}

export function buttonStyleById(id) {
  return BUTTON_STYLES.find(style => style.id === id) || null;
}

export function rebirthFormById(id) {
  return REBIRTH_FORMS.find(form => form.id === id) || null;
}

export function rebirthFormForState(state) {
  const count = safeInteger(state?.prestige?.count, 0);
  let active = REBIRTH_FORMS[0];
  for (const form of REBIRTH_FORMS) {
    if (count >= form.minRebirths) active = form;
  }
  return active;
}

export function nextRebirthForm(state) {
  const active = rebirthFormForState(state);
  const index = REBIRTH_FORMS.findIndex(form => form.id === active.id);
  return REBIRTH_FORMS[index + 1] || null;
}

export function themeById(id) {
  return THEMES.find(theme => theme.id === id) || null;
}

export function ownedUpgradeCount(state) {
  return UPGRADES.reduce((total, upgrade) => total + (state.upgrades[upgrade.id] || 0), 0);
}

export function leaderboardSnapshot(state, now = Date.now()) {
  return {
    game: "the-button",
    schemaVersion: 1,
    generatedAt: nowIso(now),
    lifetimeButtons: state.stats.lifetimeButtons,
    manualPresses: state.stats.manualPresses,
    prestigeCount: state.prestige.count,
    prestigeCores: state.prestige.cores,
    achievements: Object.keys(state.achievements).length
  };
}

export { HOUR_MS };
