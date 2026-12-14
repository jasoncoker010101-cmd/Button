import test from "node:test";
import assert from "node:assert/strict";

import {
  ACHIEVEMENTS,
  BOSSES,
  BOSS_MAX_DELAY_MS,
  BOSS_MIN_DELAY_MS,
  BOSS_MIN_PRESSES,
  EVENT_MAX_DELAY_MS,
  EVENT_MIN_DELAY_MS,
  PRESTIGE_BASE,
  REBIRTH_FORMS,
  SAVE_VERSION,
  UPGRADES,
  achievementBonuses,
  advance,
  beginEvent,
  bossById,
  bossReward,
  buttonStyleById,
  createState,
  deriveState,
  deserializeSave,
  exportSave,
  formatDuration,
  formatNumber,
  isUpgradeUnlocked,
  leaderboardSnapshot,
  maybeStartBoss,
  maybeStartEvent,
  normalizeState,
  ownedUpgradeCount,
  press,
  prestige,
  prestigePreview,
  purchaseUpgrade,
  quoteUpgrade,
  rebirthFormById,
  resolveBoss,
  rebirthFormForState,
  nextRebirthForm,
  resetProgress,
  syncUnlocks,
  upgradeCost,
  upgradeIsRevealed
} from "../game.js";

const NOW = 1_800_000_000_000;

function richState(amount = 1_000_000_000, now = NOW) {
  const state = createState(now);
  state.buttons = amount;
  state.stats.lifetimeButtons = amount;
  state.stats.runButtons = amount;
  return state;
}

function eventReadyState(now = NOW) {
  const state = richState(10_000, now);
  state.upgrades.auto = 10;
  state.achievements = {
    "first-auto": now,
    golden: now,
    overdrive: now,
    mystery: now,
    glitch: now
  };
  return state;
}

test("new state starts empty and ready for a first press", () => {
  const state = createState(NOW);
  assert.equal(state.buttons, 0);
  assert.equal(state.stats.manualPresses, 0);
  assert.equal(state.stats.lifetimeButtons, 0);
  assert.equal(state.prestige.count, 0);
  assert.deepEqual(state.unlocks.buttons, ["signal"]);
  assert.deepEqual(state.unlocks.themes, ["control"]);
  assert.equal(deriveState(state, NOW).clickPower, 1);
  assert.equal(deriveState(state, NOW).bps, 0);
});

test("pressing adds click value and increments presses", () => {
  const state = createState(NOW);
  const result = press(state, NOW);
  assert.equal(result.amount, 1);
  assert.equal(state.buttons, 1);
  assert.equal(state.stats.lifetimeButtons, 1);
  assert.equal(state.stats.runButtons, 1);
  assert.equal(state.stats.manualPresses, 1);
  assert.deepEqual(result.achievements, ["first-press"]);
});

test("rapid presses inside three seconds unlock the pattern discovery", () => {
  const state = createState(NOW);
  let result;
  for (let index = 0; index < 13; index += 1) {
    result = press(state, NOW + index * 50);
  }
  assert.equal(state.stats.manualPresses, 13);
  assert.ok(result.achievements.includes("pattern"));
  assert.ok(result.unlockButtons.includes("scorched") === false);
  const other = UPGRADES.find(upgrade => upgrade.id === "other-button");
  assert.equal(upgradeIsRevealed(other, state), true);
});

test("slow presses do not falsely unlock the rapid pattern", () => {
  const state = createState(NOW);
  let result;
  for (let index = 0; index < 13; index += 1) {
    result = press(state, NOW + index * 400);
  }
  assert.equal(state.achievements.pattern, undefined);
  assert.equal(result.achievements.includes("pattern"), false);
});

test("hidden night and silent achievements respond to real conditions", () => {
  const night = createState(new Date(2026, 0, 1, 3, 0, 0, 0).getTime());
  const nightResult = press(night, new Date(2026, 0, 1, 3, 0, 1, 0).getTime());
  assert.ok(nightResult.achievements.includes("night-operator"));

  const silent = createState(NOW);
  silent.stats.manualPresses = 99;
  silent.settings.muted = true;
  const silentResult = press(silent, NOW);
  assert.ok(silentResult.achievements.includes("silent"));
  assert.ok(silentResult.achievements.includes("bare-hands"));
});

test("upgrade prices increase after purchase and x10 sums scaling costs", () => {
  const state = richState();
  const auto = UPGRADES.find(upgrade => upgrade.id === "auto");
  const quote = quoteUpgrade(state, "auto", 10);
  let expected = 0;
  for (let index = 0; index < 10; index += 1) {
    expected += upgradeCost(auto, index);
  }
  assert.equal(quote.cost, expected);
  assert.equal(quote.ok, true);

  const before = quote.cost;
  const result = purchaseUpgrade(state, "auto", 10, NOW);
  assert.equal(result.ok, true);
  assert.equal(state.upgrades.auto, 10);
  assert.equal(state.stats.lifetimeUpgrades, 10);
  const next = quoteUpgrade(state, "auto", 1);
  assert.ok(next.cost > before / 10);
});

test("locked upgrades reject purchases until lifetime earnings qualify", () => {
  const state = createState(NOW);
  state.buttons = 1_000;
  state.stats.lifetimeButtons = 20;
  const quote = quoteUpgrade(state, "auto", 1);
  assert.equal(quote.ok, false);
  assert.equal(quote.reason, "locked");
  const result = purchaseUpgrade(state, "auto", 1, NOW);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "locked");
  assert.equal(state.upgrades.auto, 0);
});

test("buying finger and stronger button changes click power and owned counts", () => {
  const fingerState = richState(1_000);
  fingerState.stats.lifetimeButtons = 1_000;
  const baseClick = deriveState(fingerState, NOW).clickPower;
  assert.equal(purchaseUpgrade(fingerState, "finger", 1, NOW).ok, true);
  assert.equal(deriveState(fingerState, NOW).clickPower, baseClick + 1);

  const strongerState = richState(1_000);
  strongerState.stats.lifetimeButtons = 1_000;
  assert.equal(purchaseUpgrade(strongerState, "stronger", 1, NOW).ok, true);
  assert.equal(deriveState(strongerState, NOW).clickPower, 1.25);
});

test("automatic production advances currency and play time", () => {
  const state = createState(NOW);
  state.upgrades.auto = 1;
  const result = advance(state, 5, NOW);
  assert.equal(result.earned, 5);
  assert.equal(state.buttons, 5);
  assert.equal(state.stats.playMs, 5_000);
  assert.ok(state.stats.highestBps > 0);
});

test("achievement bonuses modify derived values", () => {
  const state = createState(NOW);
  assert.equal(deriveState(state, NOW).clickPower, 1);
  state.achievements["first-press"] = NOW;
  const bonuses = achievementBonuses(state);
  assert.ok(bonuses.clickPct > 0);
  assert.equal(deriveState(state, NOW).clickPower, 1 + bonuses.clickPct);
});

test("secret upgrade stays hidden until its achievement is earned", () => {
  const state = richState(100_000);
  const other = UPGRADES.find(upgrade => upgrade.id === "other-button");
  assert.equal(upgradeIsRevealed(other, state), false);
  assert.equal(quoteUpgrade(state, "other-button", 1).reason, "locked");

  state.achievements.pattern = NOW;
  assert.equal(upgradeIsRevealed(other, state), true);
  assert.equal(isUpgradeUnlocked(other, state), true);
  assert.equal(quoteUpgrade(state, "other-button", 1).ok, true);
});

test("golden and overdrive events apply the intended multipliers only", () => {
  const goldenState = eventReadyState();
  const goldenBefore = deriveState(goldenState, NOW);
  beginEvent(goldenState, "golden", NOW);
  const goldenAfter = deriveState(goldenState, NOW);
  assert.ok(Math.abs(goldenAfter.bps / goldenBefore.bps - 5) < 1e-9);
  assert.ok(Math.abs(goldenAfter.clickPower / goldenBefore.clickPower - 5) < 1e-9);

  const overdriveState = eventReadyState();
  const overdriveBefore = deriveState(overdriveState, NOW);
  beginEvent(overdriveState, "overdrive", NOW);
  const overdriveAfter = deriveState(overdriveState, NOW);
  assert.ok(Math.abs(overdriveAfter.bps / overdriveBefore.bps - 6) < 1e-9);
  assert.equal(overdriveAfter.clickPower, overdriveBefore.clickPower);
});

test("no event takes away earned currency and mystery adds a deposit", () => {
  for (const type of ["golden", "overdrive", "glitch"]) {
    const state = richState(1_000);
    const before = state.buttons;
    beginEvent(state, type, NOW);
    assert.ok(state.buttons >= before);
  }

  const mystery = richState(1_000);
  const before = mystery.buttons;
  let sequence = 0;
  const result = beginEvent(mystery, "mystery", NOW, () => {
    sequence += 1;
    return 0.9;
  });
  assert.ok(mystery.buttons > before);
  assert.ok(result.event.reward > 0);
  assert.equal(mystery.event.type, "mystery");
});

test("random event scheduling respects the press gate and cooldown", () => {
  const early = createState(NOW);
  early.stats.manualPresses = 24;
  early.nextEventAt = NOW;
  assert.equal(maybeStartEvent(early, NOW, () => 0.1), null);

  const ready = createState(NOW);
  ready.stats.manualPresses = 25;
  ready.nextEventAt = NOW - 1;
  const rolls = [0, 0.5];
  let index = 0;
  const result = maybeStartEvent(ready, NOW, () => rolls[index++]);
  assert.ok(result);
  assert.equal(result.event.type, "golden");
  assert.ok(ready.nextEventAt >= NOW + EVENT_MIN_DELAY_MS);
  assert.ok(ready.nextEventAt <= NOW + EVENT_MAX_DELAY_MS);
});

test("boss definitions are fixed-hit encounters with real rewards", () => {
  assert.equal(BOSSES.length, 3);
  assert.equal(new Set(BOSSES.map(boss => boss.id)).size, BOSSES.length);
  for (const boss of BOSSES) {
    assert.ok(boss.hits >= 8);
    assert.ok(boss.durationMs >= 8_000);
    assert.ok(boss.rewardSeconds > 0);
    assert.equal(bossById(boss.id).name, boss.name);
  }
});

test("boss schedule waits for the press gate, events and cooldown", () => {
  const early = createState(NOW);
  early.stats.manualPresses = BOSS_MIN_PRESSES - 1;
  early.nextBossAt = NOW - 1;
  assert.equal(maybeStartBoss(early, NOW, () => 0), null);

  const inEvent = createState(NOW);
  inEvent.stats.manualPresses = BOSS_MIN_PRESSES;
  inEvent.nextBossAt = NOW - 1;
  beginEvent(inEvent, "golden", NOW);
  assert.equal(maybeStartBoss(inEvent, NOW, () => 0), null);

  const ready = createState(NOW);
  ready.stats.manualPresses = BOSS_MIN_PRESSES;
  ready.nextBossAt = NOW - 1;
  const rolls = [0.4, 0.5];
  let index = 0;
  const result = maybeStartBoss(ready, NOW, () => rolls[index++]);
  assert.ok(result);
  assert.equal(result.boss.id, "foreman");
  assert.ok(ready.nextBossAt >= NOW + BOSS_MIN_DELAY_MS);
  assert.ok(ready.nextBossAt <= NOW + BOSS_MAX_DELAY_MS);
});

test("the first boss arrives at the press gate without the initial cooldown", () => {
  const state = createState(NOW);
  state.stats.manualPresses = BOSS_MIN_PRESSES;
  assert.ok(state.nextBossAt > NOW, "fresh saves keep their idle schedule");

  const boss = maybeStartBoss(state, NOW, () => 0);
  assert.ok(boss, "40 presses must summon the first encounter immediately");
  assert.equal(state.stats.bossesSeen, 1);
  assert.ok(state.nextBossAt >= NOW + BOSS_MIN_DELAY_MS);
});

test("an offered first boss cannot chain after being abandoned", () => {
  const state = createState(NOW);
  state.stats.manualPresses = BOSS_MIN_PRESSES;
  assert.ok(maybeStartBoss(state, NOW, () => 0));
  assert.equal(state.stats.bossesWon + state.stats.bossesLost, 0);
  assert.equal(maybeStartBoss(state, NOW + 2_400, () => 0), null);
  assert.ok(state.nextBossAt > NOW + 2_400);
});

test("later bosses still wait for the scheduled cooldown", () => {
  const state = createState(NOW);
  state.stats.manualPresses = BOSS_MIN_PRESSES;
  state.stats.bossesSeen = 1;
  state.nextBossAt = NOW + 1;
  assert.equal(maybeStartBoss(state, NOW, () => 0), null);

  state.nextBossAt = NOW;
  assert.ok(maybeStartBoss(state, NOW, () => 0));
  assert.equal(state.stats.bossesSeen, 2);
});

test("boss rewards ignore event multipliers and resolve outcomes once", () => {
  const state = eventReadyState();
  state.stats.manualPresses = BOSS_MIN_PRESSES;
  const normalReward = bossReward(state, "auditor", NOW);
  beginEvent(state, "golden", NOW);
  assert.equal(bossReward(state, "auditor", NOW), normalReward);

  const beforeWin = state.buttons;
  const win = resolveBoss(state, "auditor", true, NOW);
  assert.equal(win.ok, true);
  assert.ok(win.reward > 0);
  assert.equal(state.buttons, beforeWin + win.reward);
  assert.equal(state.stats.bossesWon, 1);
  assert.equal(state.stats.bossesLost, 0);

  const beforeLoss = state.buttons;
  const loss = resolveBoss(state, "foreman", false, NOW);
  assert.equal(loss.reward, 0);
  assert.equal(state.buttons, beforeLoss);
  assert.equal(state.stats.bossesWon, 1);
  assert.equal(state.stats.bossesLost, 1);
  assert.equal(resolveBoss(state, "unknown", true, NOW).ok, false);
});

test("boss records survive save round-trip and reset but not random imports", () => {
  const state = richState(5_000);
  state.stats.manualPresses = BOSS_MIN_PRESSES;
  state.stats.bossesWon = 3;
  state.stats.bossesLost = 2;
  state.stats.bossesSeen = 7;
  state.nextBossAt = NOW + 123_456;
  const imported = deserializeSave(
    JSON.stringify({ ...exportSave(state, NOW), boss: { id: "auditor", endsAt: NOW + 999_999 } }),
    NOW
  );
  assert.equal(imported.stats.bossesWon, 3);
  assert.equal(imported.stats.bossesLost, 2);
  assert.equal(imported.stats.bossesSeen, 7);
  assert.equal(imported.nextBossAt, NOW + 123_456);
  assert.equal("boss" in imported, false);

  const legacy = normalizeState({ version: 1, stats: { bossesWon: 2 } }, NOW);
  assert.equal(legacy.stats.bossesWon, 2);
  assert.equal(legacy.stats.bossesLost, 0);
  assert.ok(legacy.stats.bossesSeen >= 2);
  assert.ok(legacy.nextBossAt > NOW);

  const zero = normalizeState({ version: 1, nextBossAt: 0 }, NOW);
  assert.ok(zero.nextBossAt > NOW);

  const reset = resetProgress(state, NOW);
  assert.equal(reset.stats.bossesWon, 0);
  assert.equal(reset.stats.bossesLost, 0);
  assert.equal(reset.stats.bossesSeen, 0);
  assert.ok(reset.nextBossAt > NOW);
});

test("prestige pushes the next boss encounter into the future", () => {
  const state = richState(2_000_000);
  state.nextBossAt = NOW - 100_000;
  const result = prestige(state, NOW);
  assert.equal(result.ok, true);
  assert.ok(state.nextBossAt >= NOW + BOSS_MIN_DELAY_MS);
});

test("prestige stays locked until substantial run earnings and grants cores", () => {
  const locked = createState(NOW);
  locked.stats.runButtons = PRESTIGE_BASE - 1;
  assert.equal(prestigePreview(locked).unlocked, false);
  assert.equal(prestigePreview(locked).gain, 0);

  const ready = richState(2_500_000);
  ready.stats.runButtons = 2_000_000;
  ready.stats.lifetimeButtons = 5_000_000;
  ready.settings.muted = true;
  ready.settings.buyMode = 10;
  ready.achievements["first-press"] = NOW;
  ready.unlocks.buttons.push("scorched");
  ready.appearance.button = "scorched";
  const preview = prestigePreview(ready);
  assert.equal(preview.unlocked, true);
  assert.equal(preview.gain, 1);

  const result = prestige(ready, NOW);
  assert.equal(result.ok, true);
  assert.equal(ready.prestige.cores, 1);
  assert.equal(ready.prestige.count, 1);
  assert.equal(ready.buttons, 0);
  assert.equal(ready.stats.runButtons, 0);
  assert.equal(ownedUpgradeCount(ready), 0);
  assert.equal(ready.achievements["first-press"], NOW);
  assert.equal(ready.settings.muted, true);
  assert.equal(ready.settings.buyMode, 10);
  assert.ok(ready.unlocks.buttons.includes("scorched"));
  assert.ok(ready.unlocks.buttons.includes("singularity"));
  assert.ok(Math.abs(deriveState(ready, NOW).prestigeMultiplier - 1.1) < 1e-9);
});

test("rebirth bodies follow saved rebirth count without changing save version", () => {
  assert.equal(SAVE_VERSION, 1);
  assert.equal(REBIRTH_FORMS[0].id, "core");
  assert.equal(new Set(REBIRTH_FORMS.map(form => form.id)).size, REBIRTH_FORMS.length);
  assert.deepEqual(
    REBIRTH_FORMS.map(form => form.minRebirths),
    [...REBIRTH_FORMS.map(form => form.minRebirths)].sort((a, b) => a - b)
  );

  const state = createState(NOW);
  assert.equal(rebirthFormForState(state).id, "core");
  assert.equal(nextRebirthForm(state).id, "saurian");

  state.prestige.cores = 99;
  state.prestige.count = 0;
  assert.equal(rebirthFormForState(state).id, "core");

  state.prestige.count = 1;
  assert.equal(rebirthFormForState(state).id, "saurian");
  state.prestige.count = 2;
  assert.equal(rebirthFormForState(state).name, "Mecha Maw");
  assert.equal(nextRebirthForm(state).id, "swarm");
  state.prestige.count = 3;
  assert.equal(rebirthFormForState(state).id, "swarm");
  assert.equal(nextRebirthForm(state), null);
  state.prestige.count = 5;
  assert.equal(rebirthFormForState(state).id, "swarm");
  assert.equal(rebirthFormById("maw").name, "Mecha Maw");

  const roundTrip = deserializeSave(exportSave(state), NOW);
  assert.equal(roundTrip.prestige.count, 5);
  assert.equal(rebirthFormForState(roundTrip).id, "swarm");

  const legacy = normalizeState({ version: 1, prestige: { count: 2, cores: 7 } }, NOW);
  assert.equal(rebirthFormForState(legacy).id, "maw");
  assert.equal("form" in legacy.appearance, false);
});

test("prestige changes the derived body and full reset returns to pressure core", () => {
  const state = richState(2_000_000);
  const result = prestige(state, NOW);
  assert.equal(result.ok, true);
  assert.equal(rebirthFormForState(state).id, "saurian");

  state.prestige.count = 3;
  assert.equal(rebirthFormForState(state).id, "swarm");
  const reset = resetProgress(state, NOW);
  assert.equal(rebirthFormForState(reset).id, "core");
});

test("reset clears progression but keeps sound and buy settings", () => {
  const state = richState();
  state.settings.muted = true;
  state.settings.buyMode = 10;
  state.achievements["first-press"] = NOW;
  state.prestige.cores = 4;
  state.unlocks.themes.push("paper");
  const reset = resetProgress(state, NOW);
  assert.equal(reset.buttons, 0);
  assert.equal(reset.prestige.cores, 0);
  assert.deepEqual(reset.achievements, {});
  assert.deepEqual(reset.unlocks.buttons, ["signal"]);
  assert.equal(reset.settings.muted, true);
  assert.equal(reset.settings.buyMode, 10);
});

test("save round-trip preserves progress, event, achievements and unlock choices", () => {
  const state = richState(50_000);
  state.stats.manualPresses = 10_000;
  state.stats.lifetimeButtons = 1_000_000;
  state.achievements["first-press"] = NOW;
  state.achievements.pattern = NOW;
  state.achievements.glitch = NOW;
  syncUnlocks(state);
  state.appearance.button = "fracture";
  state.appearance.theme = "blueprint";
  state.upgrades.factory = 3;
  beginEvent(state, "golden", NOW);
  const payload = JSON.stringify(exportSave(state, NOW + 500));
  const loaded = deserializeSave(payload, NOW + 1_000);
  assert.equal(loaded.buttons, state.buttons);
  assert.equal(loaded.stats.manualPresses, 10_000);
  assert.equal(loaded.achievements.pattern, NOW);
  assert.equal(loaded.upgrades.factory, 3);
  assert.equal(loaded.event.type, "golden");
  assert.equal(loaded.appearance.button, "fracture");
  assert.equal(loaded.appearance.theme, "blueprint");
});

test("expired events and malformed saves are handled safely", () => {
  const state = richState(100);
  beginEvent(state, "glitch", NOW);
  const exported = exportSave(state, NOW);
  const later = deserializeSave(exported, NOW + 60_000);
  assert.equal(later.event, null);

  assert.throws(() => deserializeSave("not-json", NOW), /valid JSON/);
  assert.throws(() => deserializeSave({ format: "other-save", version: 1 }, NOW), /not a THE BUTTON/);
  assert.throws(
    () => deserializeSave({ format: "the-button-save", version: 99, state: {} }, NOW),
    /unsupported version/
  );
});

test("normalization removes invalid and unknown values", () => {
  const normalized = normalizeState(
    {
      version: 1,
      buttons: -50,
      upgrades: { auto: -5, factory: 2, bogus: 999 },
      settings: { muted: true, buyMode: 7 },
      unlocks: { buttons: ["scorched", "made-up"], themes: ["paper", "bad"] },
      appearance: { button: "made-up", theme: "paper" }
    },
    NOW
  );
  assert.equal(normalized.buttons, 0);
  assert.equal(normalized.upgrades.auto, 0);
  assert.equal(normalized.upgrades.factory, 2);
  assert.equal(normalized.upgrades.bogus, undefined);
  assert.equal(normalized.settings.muted, true);
  assert.equal(normalized.settings.buyMode, 1);
  assert.deepEqual(normalized.unlocks.buttons, ["signal", "scorched"]);
  assert.deepEqual(normalized.unlocks.themes, ["control", "paper"]);
  assert.equal(normalized.appearance.button, "signal");
  assert.equal(normalized.appearance.theme, "paper");
});

test("large-number and duration formatters handle tiers and boundaries", () => {
  assert.equal(formatNumber(999), "999");
  assert.equal(formatNumber(1_000), "1K");
  assert.equal(formatNumber(1_234), "1.23K");
  assert.equal(formatNumber(999_999), "1M");
  assert.equal(formatNumber(1_500_000), "1.5M");
  assert.equal(formatNumber(1_000_000_000), "1B");
  assert.match(formatNumber(1e36), /^1\.00e36$/);
  assert.equal(formatDuration(0), "0s");
  assert.equal(formatDuration(65_000), "1m 05s");
  assert.equal(formatDuration(3_725_000), "1h 02m");
  assert.equal(formatDuration(90_000_000), "1d 01h");
});

test("every advertised upgrade has a cost, description and meaningful effect", () => {
  const required = [
    "finger",
    "stronger",
    "auto",
    "mechanical",
    "factory",
    "super",
    "quantum",
    "corporation"
  ];
  for (const id of required) {
    const upgrade = UPGRADES.find(entry => entry.id === id);
    assert.ok(upgrade, `missing ${id}`);
    assert.ok(upgrade.baseCost > 0);
    assert.ok(upgrade.growth > 1);
    assert.ok(upgrade.description.length > 20);
    assert.ok(Object.keys(upgrade.effects).length > 0);
  }

  const achievementIds = new Set(ACHIEVEMENTS.map(achievement => achievement.id));
  for (const id of [
    "first-press",
    "hundred",
    "thousand",
    "ten-thousand",
    "first-upgrade",
    "first-auto",
    "million",
    "billion"
  ]) {
    assert.ok(achievementIds.has(id), `missing achievement ${id}`);
  }
  assert.ok(ACHIEVEMENTS.some(achievement => achievement.hidden));
});

test("unlock helpers expose button and theme discoveries", () => {
  const state = createState(NOW);
  state.stats.manualPresses = 10_000;
  state.stats.lifetimeButtons = 1_000_000;
  state.prestige.count = 1;
  state.achievements.glitch = NOW;
  const unlocks = syncUnlocks(state);
  assert.ok(unlocks.buttons.includes("scorched"));
  assert.ok(unlocks.buttons.includes("radiant"));
  assert.ok(unlocks.buttons.includes("fracture"));
  assert.ok(unlocks.buttons.includes("singularity"));
  assert.ok(unlocks.themes.includes("blueprint"));
  assert.ok(unlocks.themes.includes("paper"));
  assert.equal(buttonStyleById("signal").name, "Signal Red");
});

test("leaderboard snapshot is honest, local and backend-free", () => {
  const state = richState(123_000);
  state.stats.manualPresses = 900;
  state.prestige.count = 2;
  state.prestige.cores = 6;
  const snapshot = leaderboardSnapshot(state, NOW);
  assert.equal(snapshot.game, "the-button");
  assert.equal(snapshot.lifetimeButtons, 123_000);
  assert.equal(snapshot.manualPresses, 900);
  assert.equal(snapshot.prestigeCount, 2);
  assert.equal(snapshot.prestigeCores, 6);
  assert.equal(typeof snapshot.generatedAt, "string");
  assert.equal("accountId" in snapshot, false);
});
