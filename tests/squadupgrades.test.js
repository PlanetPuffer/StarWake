// Squadron upgrades (docs/superpowers/specs/2026-12-07-squadron-upgrades-design.md): credits put into a pilot of your
// side, saved on the pilot with the campaign: their wing kit's level and their armour. Each costs half again the same
// step on your own ship; it is kept while they recover, lost with them if they are killed, and carried by a veteran to
// the next front. A mate flies the higher of the kit bought and their tier's, and their armour over their tier's hull.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newWar, nextCampaign } from '../src/sim/campaign.js';
import { MEDIC_STEP, NO_UPGRADES, SEAT_STEP, SURVIVE, TIER_XP, UPGRADE_MAX, mergePilot, settlePilots, tierOf, upgradesOf } from '../src/sim/pilots.js';
import { ARMOUR_STEP, MATE_LEVEL, MATE_PRICE, MATE_TRACKS, ROOKIE_MODULE_AT, TRAIN_PRICE, buyMate, mateArmour, medicShortens, mateKit, mateLevel, mateQuote, squadronFor } from '../src/sim/squadron.js';
import { MAX_LEVEL, MIN_LEVEL, statsFor } from '../src/sim/arsenal.js';
import { PRICES, resetProgress, startingProgress } from '../src/sim/progress.js';
import { NO_PERKS, RANKS, rankPerks } from '../src/sim/ranks.js';
import { createRng } from '../src/core/rng.js';

/** A fresh save flying for the Compact with `credits`, at `rank`. */
function flying({ credits = 100000, rank = 0, side = 'compact' } = {}) {
  const p = startingProgress(1);
  const standing = rank > 0 ? { ...p.standing, [side]: { points: RANKS[rank - 1].at } } : p.standing;
  return { ...p, credits, side, standing };
}
const roster = (progress, side = 'compact') => progress.war.campaign.rosters[side];
/** `progress` with pilot `id` of the Compact given `upgrades`. */
const withUpgrades = (progress, id, upgrades) => ({
  ...progress,
  war: { ...progress.war, campaign: { ...progress.war.campaign, rosters: { ...progress.war.campaign.rosters, compact: roster(progress).map((p) => (p.id === id ? { ...p, upgrades } : p)) } } },
});
const byTier = (progress, tier) => roster(progress).find((p) => tierOf(p.xp) === tier);

test('a pilot has no upgrades until bought; a save from before them, or one with junk, is repaired', () => {
  const c = newWar(3).campaign;
  const p = c.rosters.compact[0];
  assert.equal(p.upgrades, undefined, 'a fresh pilot has none');
  assert.deepEqual(upgradesOf(p), NO_UPGRADES);
  assert.deepEqual(NO_UPGRADES, { kit: MIN_LEVEL, armour: MIN_LEVEL, seat: MIN_LEVEL, medic: MIN_LEVEL });
  assert.deepEqual(UPGRADE_MAX, { kit: MAX_LEVEL, armour: MAX_LEVEL, seat: MAX_LEVEL, medic: 3 });
  const all = (u) => ({ ...NO_UPGRADES, ...u });
  assert.equal(mergePilot(structuredClone(p), 'compact').upgrades, undefined, 'a save from before has none');
  assert.deepEqual(mergePilot({ ...p, upgrades: { kit: 3, armour: 5 } }, 'compact').upgrades, all({ kit: 3, armour: 5 }), 'a save from before the seat and medic: none of those');
  assert.deepEqual(mergePilot({ ...p, upgrades: { kit: 9.7, armour: -2, seat: 7, medic: 5 } }, 'compact').upgrades, { kit: MAX_LEVEL, armour: MIN_LEVEL, seat: MAX_LEVEL, medic: 3 }, 'clamped, each to its most');
  assert.deepEqual(mergePilot({ ...p, upgrades: { kit: 2.6, armour: 'x' } }, 'compact').upgrades, all({ kit: 2 }), 'whole levels');
  assert.deepEqual(mergePilot({ ...p, upgrades: { medic: 2 } }, 'compact').upgrades, all({ medic: 2 }));
  assert.deepEqual(upgradesOf({ ...p, upgrades: { kit: 3, armour: 2 } }), all({ kit: 3, armour: 2 }), 'a track not bought reads as level 1');
  assert.equal(mergePilot({ ...p, upgrades: { kit: 1, armour: 1 } }, 'compact').upgrades, undefined, 'none bought is none');
  assert.equal(mergePilot({ ...p, upgrades: 'junk' }, 'compact').upgrades, undefined);
});

test('the prices: half again the same step on your own ship, a kit level as an item level, armour, seat and medic as a Hull level', () => {
  assert.equal(MATE_PRICE, 1.5);
  assert.deepEqual(Object.keys(MATE_TRACKS), ['training', 'kit', 'armour', 'seat', 'medic']);
  assert.deepEqual(Object.fromEntries(Object.entries(MATE_TRACKS).map(([k, t]) => [k, t.max])), { training: 3, kit: 5, armour: 5, seat: 5, medic: 3 });
  const progress = flying();
  const rookie = byTier(progress, 'rookie'), regular = byTier(progress, 'regular');
  assert.deepEqual(mateQuote(progress, rookie.id, 'kit'), { price: MATE_PRICE * PRICES.level[0], level: 1, next: 2 }, "a rookie's kit to level 2");
  assert.deepEqual(mateQuote(progress, regular.id, 'kit'), { price: MATE_PRICE * PRICES.level[2], level: 3, next: 4 }, "a regular's from their tier's level 3 to 4");
  assert.deepEqual(mateQuote(progress, rookie.id, 'armour'), { price: MATE_PRICE * PRICES.track[0], level: 1, next: 2 });
  const armoured = withUpgrades(progress, rookie.id, { kit: 1, armour: 4 });
  assert.deepEqual(mateQuote(armoured, rookie.id, 'armour'), { price: MATE_PRICE * PRICES.track[3], level: 4, next: 5 });
  assert.deepEqual(mateQuote(progress, rookie.id, 'seat'), { price: MATE_PRICE * PRICES.track[0], level: 1, next: 2 });
  assert.deepEqual(mateQuote(withUpgrades(progress, rookie.id, { medic: 2 }), rookie.id, 'medic'), { price: MATE_PRICE * PRICES.track[1], level: 2, next: 3 });
  for (let i = 0; i < 4; i++) {
    assert.ok(MATE_PRICE * PRICES.level[i] > PRICES.level[i] && MATE_PRICE * PRICES.track[i] > PRICES.track[i], 'every step dearer than your own');
    assert.ok(Number.isInteger(MATE_PRICE * PRICES.level[i]) && Number.isInteger(MATE_PRICE * PRICES.track[i]), 'whole credits');
  }
});

test("what can't be bought: at level 5, a veteran's kit, a Grand Marshal's mates' kit, a stranger, a side not at war", () => {
  const progress = flying();
  const rookie = byTier(progress, 'rookie'), veteran = byTier(progress, 'veteran');
  assert.deepEqual(mateQuote(withUpgrades(progress, rookie.id, { kit: 5, armour: 5 }), rookie.id, 'kit'), { reason: 'max' });
  assert.deepEqual(mateQuote(withUpgrades(progress, rookie.id, { kit: 5, armour: 5 }), rookie.id, 'armour'), { reason: 'max' });
  assert.deepEqual(mateQuote(progress, veteran.id, 'kit'), { reason: 'max' }, "a veteran's kit is level 5 already");
  assert.ok(mateQuote(progress, veteran.id, 'armour').price > 0, 'but their armour can be bought');
  assert.deepEqual(mateQuote(flying({ rank: 10 }), rookie.id, 'kit'), { reason: 'max' }, "a Grand Marshal's mates fly as veterans");
  assert.deepEqual(mateQuote(progress, roster(progress, 'hegemony')[0].id, 'kit'), { reason: 'unknown' }, "the rival's");
  assert.deepEqual(mateQuote(progress, 'p-nobody', 'kit'), { reason: 'unknown' });
  assert.deepEqual(mateQuote(progress, rookie.id, 'ship'), { reason: 'unknown' });
  assert.deepEqual(mateQuote({ ...progress, side: 'bloom' }, rookie.id, 'kit'), { reason: 'side' }, 'the Bloom is not at war');
  assert.deepEqual(mateQuote({ ...progress, side: null }, rookie.id, 'kit'), { reason: 'side' });
  const resting = { ...progress, war: { ...progress.war, campaign: { ...progress.war.campaign, rosters: { ...progress.war.campaign.rosters, compact: roster(progress).map((p) => (p.id === rookie.id ? { ...p, out: 2 } : p)) } } } };
  assert.ok(mateQuote(resting, rookie.id, 'kit').price > 0, 'one recovering can be upgraded');
});

test('buying: the credits paid and the level raised on that pilot alone; the progress passed in untouched', () => {
  const progress = flying({ credits: 1000 });
  const rookie = byTier(progress, 'rookie'), regular = byTier(progress, 'regular');
  const before = structuredClone(progress);
  const r = buyMate(progress, rookie.id, 'kit');
  assert.equal(r.ok, true);
  assert.equal(r.progress.credits, 1000 - MATE_PRICE * PRICES.level[0]);
  assert.deepEqual(upgradesOf(roster(r.progress).find((p) => p.id === rookie.id)), { ...NO_UPGRADES, kit: 2 });
  assert.deepEqual(progress, before);
  assert.deepEqual(roster(r.progress).filter((p) => p.id !== rookie.id), roster(progress).filter((p) => p.id !== rookie.id));
  assert.equal(r.progress.war.campaign.rosters.hegemony, progress.war.campaign.rosters.hegemony);
  const r2 = buyMate(progress, regular.id, 'kit');
  assert.deepEqual(upgradesOf(roster(r2.progress).find((p) => p.id === regular.id)), { ...NO_UPGRADES, kit: 4 }, "a regular's kit goes from their tier's level");
  assert.deepEqual(buyMate({ ...progress, credits: 10 }, rookie.id, 'kit'), { ok: false, reason: 'credits' });
  assert.deepEqual(buyMate(progress, 'p-nobody', 'kit'), { ok: false, reason: 'unknown' });
});

test('a mate flies the higher of the kit bought and their tier, at most 5, and their armour over their hull', () => {
  const progress = flying();
  const rookie = byTier(progress, 'rookie');
  const c = withUpgrades(progress, rookie.id, { kit: 4, armour: 3 }).war.campaign;
  const pick = { ...c, squadron: { ...c.squadron, compact: [rookie.id] } };
  const [m] = squadronFor(pick, 'compact', NO_PERKS);
  assert.equal(m.kit.level, 4);
  assert.deepEqual(m.kit, mateKit(rookie.seed, 'rookie', 4));
  assert.equal(m.armour, 3);
  const [gm] = squadronFor(pick, 'compact', rankPerks(10));
  assert.equal(gm.kit.level, MATE_LEVEL.veteran, "a Grand Marshal's: a veteran's level 5");
  assert.equal(gm.armour, 3, 'armour stacks on any tier');
  const [plain] = squadronFor({ ...newWar(3).campaign, squadron: { ...newWar(3).campaign.squadron } }, 'compact', NO_PERKS);
  assert.equal(plain.armour, MIN_LEVEL);
  assert.equal(plain.kit.level, MATE_LEVEL[plain.tier]);
  for (const tier of ['rookie', 'regular', 'veteran']) {
    assert.equal(mateKit(7, tier, 2).level, Math.max(2, MATE_LEVEL[tier]));
    assert.equal(mateKit(7, tier, 9).level, MAX_LEVEL);
    assert.equal(mateKit(7, tier, 5).arms, MATE_LEVEL[tier], "its arms at the tier's level, whatever is bought");
    const { level, module, ...rest } = mateKit(7, tier, 5);
    const { level: l0, module: m0, ...base } = mateKit(7, tier);
    assert.deepEqual(rest, base, 'the same kit, its shield and module raised');
  }
  assert.equal(mateKit(7, 'rookie').module, null, "a rookie's has no module…");
  assert.equal(mateKit(7, 'rookie', ROOKIE_MODULE_AT - 1).module, null);
  assert.equal(mateKit(7, 'rookie', ROOKIE_MODULE_AT).module, mateKit(7, 'regular').module === null ? null : mateKit(7, 'rookie', 5).module, '…until one is bought to a regular’s level');
  assert.ok(mateKit(7, 'rookie', ROOKIE_MODULE_AT).module);
  assert.equal(mateArmour(1), 1);
  assert.equal(mateArmour(5), 1 + 4 * ARMOUR_STEP);
  assert.equal(ARMOUR_STEP, 0.15);
});

test('the stakes: kept while recovering, lost with a pilot killed, carried by a veteran to the next front', () => {
  const progress = flying();
  const c0 = progress.war.campaign;
  const [mate] = roster(progress);
  const c = withUpgrades(progress, mate.id, { kit: 4, armour: 4 }).war.campaign;
  const settle = (how, seed) => settlePilots(c.rosters, {
    side: 'compact', rival: 'hegemony', squadron: [mate.id], rng: createRng(seed), seed: c.seed, made: c.made, taken: [], perks: NO_PERKS,
    met: { [mate.id]: { downed: { how, by: 'other' }, killedYou: false, kills: 0 } },
  });
  let kept = false, lost = false;
  for (let seed = 1; seed < 60 && !(kept && lost); seed++) {
    const s = settle('brokeUp', seed);
    const after = s.rosters.compact.find((p) => p.id === mate.id);
    if (after) {
      assert.ok(after.out > 0);
      assert.deepEqual(after.upgrades, { kit: 4, armour: 4 }, 'recovering: kept');
      kept = true;
    } else {
      assert.ok(s.rosters.compact.every((p) => p.upgrades === undefined), 'killed: lost with them, and their replacement starts with none');
      lost = true;
    }
  }
  assert.ok(kept && lost, 'both fates seen');
  const veteran = c0.rosters.compact.find((p) => tierOf(p.xp) === 'veteran');
  const vc = withUpgrades(progress, veteran.id, { kit: 1, armour: 5 }).war.campaign;
  const next = nextCampaign(vc, []);
  assert.deepEqual(next.rosters.compact.find((p) => p.id === veteran.id).upgrades, { kit: 1, armour: 5 }, 'carried to the next front');
});

test("in the sim a mate's armour raises their hull and shield over their tier's, and their kit flies at its level", async () => {
  const { createRun, sectorOptions } = await import('../src/sim/run.js');
  const { createSim } = await import('../src/sim/world.js');
  const { shipStats } = await import('../src/sim/progress.js');
  const { toggleMate } = await import('../src/sim/campaign.js');
  const attack = Object.freeze({ territory: Object.freeze({ kind: 'rival', sides: ['hegemony'] }), mix: Object.freeze({ kind: 'squadron', role: 'attack', wing: 2 }) });
  const progress = flying();
  const rookie = byTier(progress, 'rookie');
  const fly = (upgrades) => {
    let c = withUpgrades(progress, rookie.id, upgrades).war.campaign;
    c = toggleMate({ ...c, squadron: { ...c.squadron, compact: [] } }, 'compact', rookie.id, 2);
    const run0 = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], squadronFor(c, 'compact', NO_PERKS)), sector: 5, planet: false, twist: null, ...attack };
    const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(7), side: 'compact' }) });
    return sim.wing.find((w) => w.pilot);
  };
  const plain = fly({ kit: 1, armour: 1 }), armoured = fly({ kit: 1, armour: 5 }), kitted = fly({ kit: 5, armour: 1 });
  assert.ok(Math.abs(armoured.dmg.hullMax / plain.dmg.hullMax - mateArmour(5)) < 1e-9, 'hull');
  assert.ok(Math.abs(armoured.dmg.shieldMax / plain.dmg.shieldMax - mateArmour(5)) < 1e-9, 'shield');
  assert.equal(kitted.kit.plan.level, 5);
  assert.ok(kitted.dmg.shieldMax > plain.dmg.shieldMax, 'a stronger kit shield');
  assert.equal(kitted.dmg.hullMax, plain.dmg.hullMax);
});

test("the waves are sized by the veterans flying, by tier: nothing bought a mate weighs on them", async () => {
  const { waveWorth } = await import('../src/sim/squadron.js');
  const mate = (tier, kit = MATE_LEVEL[tier], armour = 1) => ({ tier, kit: { level: kit, arms: MATE_LEVEL[tier] }, armour });
  assert.equal(waveWorth([]), 0);
  assert.equal(waveWorth([mate('veteran'), mate('veteran'), mate('regular'), mate('rookie')]), 2);
  assert.equal(waveWorth([mate('rookie', 5, 5), mate('regular', 5, 5)]), 0, 'a kit and armour bought weigh nothing');
  const { createRun, sectorOptions } = await import('../src/sim/run.js');
  const { createSim } = await import('../src/sim/world.js');
  const { shipStats } = await import('../src/sim/progress.js');
  const attack = Object.freeze({ territory: Object.freeze({ kind: 'rival', sides: ['hegemony'] }), mix: Object.freeze({ kind: 'squadron', role: 'attack', wing: 2 }) });
  const c = newWar(8).campaign;
  const base = squadronFor({ ...c, squadron: { ...c.squadron, compact: c.rosters.compact.slice(0, 2).map((p) => p.id) } }, 'compact', NO_PERKS);
  const flown = (mates, seed) => {
    const run0 = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: 10, planet: false, twist: null, ...attack };
    return createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(seed), side: 'compact' }) });
  };
  const as = (tier, bought, armour) => base.map((m) => ({ ...m, tier, kit: mateKit(1, tier, bought), armour }));
  for (let seed = 1; seed < 6; seed++) {
    assert.equal(JSON.stringify(flown(as('rookie', 5, 5), seed).waves), JSON.stringify(flown(as('rookie', 1, 1), seed).waves), `seed ${seed}: the same waves`);
  }
  const sim = flown(as('rookie', 5, 1), 3), plain = flown(as('rookie', 1, 1), 3);
  const [kitted] = sim.wing.filter((w) => w.pilot), [bare] = plain.wing.filter((w) => w.pilot);
  assert.deepEqual(kitted.kit.secondaries.map((x) => x.level), bare.kit.secondaries.map((x) => x.level), "the arms at the tier's level");
  assert.equal(kitted.kit.module?.stats !== undefined, true, 'a module bought');
  for (const tier of ['regular', 'veteran']) {
    const [a] = flown(as(tier, 5, 1), 3).wing.filter((w) => w.pilot), [b] = flown(as(tier, MATE_LEVEL[tier], 1), 3).wing.filter((w) => w.pilot);
    assert.deepEqual(a.kit.module?.stats, b.kit.module?.stats, `${tier}: the module at the tier's level`);
    assert.deepEqual(a.kit.secondaries.map((x) => x.stats), b.kit.secondaries.map((x) => x.stats), `${tier}: the secondary too`);
    assert.equal(a.kit.shieldStats?.novaDamage, b.kit.shieldStats?.novaDamage, `${tier}: and a nova's blast`);
    if (tier === 'regular') assert.ok(a.dmg.shieldMax > b.dmg.shieldMax, 'the shield stronger');
  }
  const nova = Array.from({ length: 64 }, (_, seed) => seed).find((seed) => mateKit(seed, 'regular').shield === 'nova');
  const novaOf = (bought) => flown(base.map((m) => ({ ...m, tier: 'regular', kit: mateKit(nova, 'regular', bought), armour: 1 })), 3).wing.find((w) => w.pilot).kit.shieldStats;
  assert.equal(novaOf(5).novaDamage, novaOf(MATE_LEVEL.regular).novaDamage, "a nova shield's blast at the tier's level, whatever is bought");
  assert.equal(novaOf(5).novaDamage, statsFor('nova', MATE_LEVEL.regular).novaDamage);
  assert.ok(novaOf(5).capacity > novaOf(MATE_LEVEL.regular).capacity, 'its capacity at the level bought');
});

test('training: experience to the next tier, priced as the promotion, dearer than it on your own ship', () => {
  // A promotion on your own ship: a rookie's to a regular two kit levels and two Hull levels; a regular's to a veteran
  // two kit levels and more than your Hull track's whole (twice the hull).
  const own = { rookie: PRICES.level[0] + PRICES.level[1] + PRICES.track[0] + PRICES.track[1], regular: PRICES.level[2] + PRICES.level[3] + PRICES.track.reduce((a, b) => a + b, 0) };
  for (const tier of ['rookie', 'regular']) assert.ok(TRAIN_PRICE[tier] >= MATE_PRICE * own[tier], `${tier}: at least half again`);
  const progress = flying({ credits: 20000 });
  const rookie = byTier(progress, 'rookie');
  assert.equal(mateLevel(rookie, 'training'), 1);
  assert.deepEqual(mateQuote(progress, rookie.id, 'training'), { price: TRAIN_PRICE.rookie, level: 1, next: 2 });
  const r = buyMate(progress, rookie.id, 'training');
  const trained = roster(r.progress).find((p) => p.id === rookie.id);
  assert.equal(trained.xp, TIER_XP.regular);
  assert.equal(tierOf(trained.xp), 'regular');
  assert.equal(trained.upgrades, undefined, 'experience, not an upgrade');
  assert.equal(r.progress.credits, 20000 - TRAIN_PRICE.rookie);
  assert.deepEqual(mateQuote(r.progress, rookie.id, 'training'), { price: TRAIN_PRICE.regular, level: 2, next: 3 });
  const r2 = buyMate(r.progress, rookie.id, 'training');
  assert.equal(tierOf(roster(r2.progress).find((p) => p.id === rookie.id).xp), 'veteran');
  assert.deepEqual(mateQuote(r2.progress, rookie.id, 'training'), { reason: 'max' }, 'never past a veteran');
  const near = { ...progress, war: { ...progress.war, campaign: { ...progress.war.campaign, rosters: { ...progress.war.campaign.rosters, compact: roster(progress).map((p) => (p.id === rookie.id ? { ...p, xp: TIER_XP.regular - 1 } : p)) } } } };
  assert.equal(mateQuote(near, rookie.id, 'training').price, TRAIN_PRICE.rookie, 'a point short pays the promotion: it is worth the same');
  assert.equal(mateQuote(flying({ rank: 10 }), rookie.id, 'training').level, 1, "a Grand Marshal's mates fly as veterans, but their record trains");
  assert.deepEqual(buyMate({ ...progress, credits: 10 }, rookie.id, 'training'), { ok: false, reason: 'credits' });
});

test("a rookie's kit level that brings their module costs its unlock too; a field medic that can shorten nothing more is at its most", () => {
  const progress = flying();
  const rookie = byTier(progress, 'rookie'), regular = byTier(progress, 'regular');
  const at2 = withUpgrades(progress, rookie.id, { kit: 2 });
  const module = mateKit(rookie.seed, 'rookie', ROOKIE_MODULE_AT).module;
  assert.deepEqual(mateQuote(at2, rookie.id, 'kit'), { price: MATE_PRICE * (PRICES.level[1] + PRICES.unlock[module]), level: 2, next: 3 });
  assert.equal(mateQuote(withUpgrades(progress, rookie.id, { kit: 3 }), rookie.id, 'kit').price, MATE_PRICE * PRICES.level[2], 'the next plain');
  assert.equal(mateQuote(progress, regular.id, 'kit').price, MATE_PRICE * PRICES.level[2], "a regular's has its module");
  assert.ok(medicShortens(1, 0) && medicShortens(2, 0) && !medicShortens(3, 0), 'with no perk: two levels to buy');
  const perked = Object.keys(RANKS).map(Number).find((r) => rankPerks(r).recovery > 0);
  assert.ok(perked !== undefined, 'a rank takes a run off recovery');
  const ranked = flying({ rank: perked });
  assert.equal(mateQuote(ranked, rookie.id, 'medic').price, MATE_PRICE * PRICES.track[0]);
  assert.deepEqual(mateQuote(withUpgrades(ranked, rookie.id, { medic: 2 }), rookie.id, 'medic'), { reason: 'max' }, 'your rank and one level: every recovery a run');
});

test('the ejection seat: better odds of living through being downed, for your side alone; the field medic: fewer runs out', () => {
  const progress = flying();
  const c = progress.war.campaign;
  const [mate] = roster(progress);
  const rival = c.rosters.hegemony[0];
  const settle = (upgrades, seed, side = 'compact') => {
    const rosters = withUpgrades(progress, mate.id, upgrades).war.campaign.rosters;
    const rs = side === 'compact' ? rosters : { ...rosters, hegemony: rosters.hegemony.map((p) => (p.id === rival.id ? { ...p, upgrades } : p)) };
    const id = side === 'compact' ? mate.id : rival.id;
    return settlePilots(rs, {
      side: 'compact', rival: 'hegemony', squadron: [mate.id], rng: createRng(seed), seed: c.seed, made: c.made, taken: [], perks: NO_PERKS,
      met: { [id]: { downed: { how: 'brokeUp', by: 'you' }, killedYou: false, kills: 0 } },
    }).rosters[side].find((p) => p.id === id);
  };
  let saved = 0, shorter = 0;
  for (let seed = 1; seed < 120; seed++) {
    const plain = settle({}, seed), seated = settle({ seat: 5 }, seed), tended = settle({ medic: 3 }, seed);
    if (plain) {
      assert.ok(seated, `seed ${seed}: a seat never costs a life`);
      assert.equal(tended.out, 1, `seed ${seed}: the most medic, a run out`);
      if (plain.out > 1) shorter++;
      assert.equal(settle({ medic: 2 }, seed).out, Math.max(1, plain.out - MEDIC_STEP));
    } else if (seated) saved++;
    assert.equal(!!settle({ seat: 5 }, seed, 'hegemony'), !!settle({}, seed, 'hegemony'), `seed ${seed}: never against you`);
  }
  assert.ok(saved > 0 && shorter > 0, 'both seen');
  assert.ok(SURVIVE.brokeUp + 4 * SEAT_STEP < 1, 'a seat helps, never makes them deathless');
});

test("reset progress takes what you bought your squadron (their upgrades), keeping their experience", () => {
  const progress = flying();
  const rookie = byTier(progress, 'rookie');
  const bought = withUpgrades(progress, rookie.id, { kit: 3, armour: 2, seat: 2 });
  const after = resetProgress(bought, 9);
  const p = roster(after).find((x) => x.id === rookie.id);
  assert.equal(p.upgrades, undefined);
  assert.equal(p.xp, rookie.xp);
  assert.ok(roster(after, 'hegemony').every((x) => x.upgrades === undefined));
  assert.equal(bought.war.campaign.rosters.compact.find((x) => x.id === rookie.id).upgrades.kit, 3, 'the progress passed in untouched');
});
