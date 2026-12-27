// Elites beyond the twist: from sector ELITE_FROM a space wave may hold one lone elite, planned in planWaves; its arrival,
// the record of elites shot down, and how the Encounters tab and the save keep it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { CURVE_TOP, ELITE_FROM, advanceRun, createRun, eliteOdds, endRun, foldLeg, mixShift, planWaves } from '../src/sim/run.js';
import { KITS, KIT_NEW_GUNS, gunsAtSector, planKit } from '../src/sim/kits.js';
import { ownSide } from '../src/sim/sides.js';
import { Vector3 } from 'three';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { BASE_SHIP, mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { ENCOUNTER_SECTIONS, mergeElites } from '../src/sim/encounters.js';
import { EVENT_TYPES, createSim } from '../src/sim/world.js';
import { eliteBadge, foundLine } from '../src/ui/dockmodel.js';
import { DT, arena, controls, landed } from './simkit.js';
import { newsSaid, readOut } from './messagekit.js';

const ENVS = ENVIRONMENTS;
const lone = (waves) => waves.map((w) => w.filter((g) => g.lead));
/** The waves with their lone elites' marks taken off. */
const unmarked = (waves) => waves.map((w) => w.map(({ lead, ...g }) => g));

test('the odds of a lone elite: none before sector 4, then 15% a sector more up to 60%', () => {
  assert.equal(ELITE_FROM, 4);
  assert.deepEqual([1, 3, 4, 5, 6, 7, 9, 12].map(eliteOdds), [0, 0, 0.15, 0.3, 0.45, 0.6, 0.6, 0.6]);
});

test('from sector 4 a space wave holds one lone elite at most (two past CURVE_TOP), each the lead of a kit role\'s group; the groups are unchanged', () => {
  for (let seed = 0; seed < 60; seed++) {
    for (const s of [4, 6, 7, 9, 12]) {
      for (const env of ENVS) {
        const plain = planWaves(createRng(seed), s, env);
        const waves = planWaves(createRng(seed), s, env, { eliteRng: createRng(seed + 1000) });
        assert.deepEqual(unmarked(waves), plain, `${seed} ${s} ${env}: the groups changed`);
        for (const elites of lone(waves)) {
          assert.ok(elites.length <= (s > CURVE_TOP ? 2 : 1), `${seed} ${s} ${env}: ${elites.length} elites in a wave`);
          for (const g of elites) {
            assert.ok(!g.elite && !g.ace);
            assert.ok(Object.hasOwn(KITS, g.role), `${g.role} has no kit`);
          }
        }
      }
    }
  }
});

test('below sector 4, and with no elite stream, no wave holds an elite', () => {
  for (let seed = 0; seed < 40; seed++) {
    for (const s of [1, 2, 3]) assert.ok(planWaves(createRng(seed), s, 'belt', { eliteRng: createRng(seed) }).flat().every((g) => !g.elite && !g.lead));
    assert.ok(planWaves(createRng(seed), 8, 'belt').flat().every((g) => !g.elite && !g.lead));
  }
});

test('a dart pack can carry the lone elite, kept whole', () => {
  const packs = [];
  for (let seed = 0; seed < 200; seed++) {
    for (const w of planWaves(createRng(seed), 8, 'belt', { eliteRng: createRng(seed) })) packs.push(...w.filter((g) => g.lead && g.role === 'dart'));
  }
  assert.ok(packs.some((g) => g.count > 1), 'no pack led by an elite');
});

test('the share of waves with an elite follows the odds', () => {
  for (const s of [4, 7]) {
    let waves = 0, withElite = 0;
    for (let seed = 0; seed < 400; seed++) {
      for (const w of planWaves(createRng(seed), s, 'belt', { eliteRng: createRng(seed + 7) })) {
        waves++;
        if (w.some((g) => g.lead)) withElite++;
      }
    }
    const share = withElite / waves;
    assert.ok(Math.abs(share - eliteOdds(s)) < 0.06, `sector ${s}: ${share}`);
  }
});

test('past CURVE_TOP a wave with a lone elite may hold a second, with mixShift\'s odds; none to CURVE_TOP', () => {
  assert.deepEqual([6, 7, 8, 10, 12, 20].map((s) => mixShift(s).secondElite), [0, 0.15, 0.3, 0.6, 0.6, 0.6]);
  for (const s of [CURVE_TOP, 8, 12]) {
    let led = 0, two = 0;
    for (let seed = 0; seed < 400; seed++) {
      for (const w of planWaves(createRng(seed), s, 'belt', { eliteRng: createRng(seed + 7) })) {
        const n = w.filter((g) => g.lead).length;
        if (n > 0) led++;
        if (n === 2) two++;
      }
    }
    const share = two / led;
    assert.ok(Math.abs(share - mixShift(s).secondElite) < 0.06, `sector ${s}: ${share} of led waves hold two`);
  }
});

test("the elite twist's wave stays all elites and gains no lone one; the other waves may", () => {
  let others = 0;
  for (let seed = 0; seed < 80; seed++) {
    const plain = planWaves(createRng(seed), 7, 'belt', { twist: 'elite' });
    const waves = planWaves(createRng(seed), 7, 'belt', { twist: 'elite', eliteRng: createRng(seed) });
    assert.deepEqual(waves.at(-1), plain.at(-1));
    assert.ok(waves.at(-1).every((g) => !g.lead), 'a lone elite in the twist wave');
    others += waves.slice(0, -1).filter((w) => w.some((g) => g.lead)).length;
  }
  assert.ok(others > 0);
});

test('a lone elite carries a kit at the elite level, and never takes the bounty ace', () => {
  for (let seed = 0; seed < 80; seed++) {
    const waves = planWaves(createRng(seed), 7, 'belt', { twist: 'bounty', eliteRng: createRng(seed), kitRng: createRng(seed + 5) });
    for (const g of waves.flat()) {
      if (g.lead) assert.equal(g.kit?.level, 1);
      assert.ok(!(g.lead && g.ace), 'an ace made an elite');
    }
  }
});

test("a lone elite changes no other group's kit: the twist wave's and the ace's kits are the same with or without one", () => {
  for (let seed = 0; seed < 80; seed++) {
    for (const twist of ['elite', 'bounty']) {
      const kits = (eliteRng) => planWaves(createRng(seed), 7, 'belt', { twist, eliteRng, kitRng: createRng(seed + 5) })
        .map((w) => w.map((g) => (g.lead ? null : g.kit ?? null))); // every group's kit but a lone elite's own
      assert.deepEqual(kits(createRng(seed)), kits(null), `seed ${seed} ${twist}`);
    }
  }
});

// ---- In the sim ----

/** A sector-`s` sim (invincible) in the belt whose wave `w` holds a lone elite (in a group `which(group, wave)` takes), with its group. */
function loneSim(s = 7, w = 0, which = () => true) {
  for (let seed = 1; seed < 800; seed++) {
    const sim = createSim({ seed, environment: 'belt', sector: { number: s, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: null } });
    const g = sim.waves[w].find((x) => x.lead && which(x, sim.waves[w]));
    if (g) { sim.invincible = true; return { sim, g }; }
  }
  throw new Error('no seed');
}
function toSpawned(sim, w) {
  const events = [];
  for (let i = 0; i < 40 / DT && !(sim.waveIndex === w && sim.enemies.some((e) => e.alive && e.elite)); i++) {
    if (sim.phase === 'wave' && sim.waveIndex < w) sim.skipWave();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('a lone elite arrives as an elite with its kit, says so by role, and its wave is no elite wave', () => {
  assert.ok(EVENT_TYPES.includes('eliteArrive'));
  const { sim, g } = loneSim();
  const events = toSpawned(sim, 0);
  const start = events.find((ev) => ev.type === 'waveStart');
  assert.equal(start.elite, false, 'a lone elite made it an elite wave');
  const arrive = events.filter((ev) => ev.type === 'eliteArrive');
  assert.equal(arrive.length, 1);
  assert.equal(arrive[0].role, g.role);
  const e = sim.enemies.find((x) => x.alive && x.elite);
  assert.equal(e.role, g.role);
  assert.ok(e.kit, 'it flies with no kit');
});

test('a dart pack led by a lone elite arrives together: one elite with a kit, its packmates plain', () => {
  const firstPack = (g, wave) => g.role === 'dart' && g.count === 3 && wave.find((x) => x.role === 'dart') === g; // no other darts yet
  const { sim } = loneSim(7, 0, firstPack);
  toSpawned(sim, 0);
  const pack = sim.enemies.filter((e) => e.alive && e.role === 'dart' && e.wave === 0);
  const spawnedWith = pack.filter((e) => e.flight.position.distanceTo(pack.find((x) => x.elite).flight.position) < 200);
  assert.equal(pack.filter((e) => e.elite).length, 1);
  assert.ok(pack.find((e) => e.elite).kit);
  assert.ok(pack.filter((e) => !e.elite).every((e) => !e.kit && !e.elite));
  assert.equal(spawnedWith.length, 3, 'the pack came apart');
});

test("the elite twist's wave says ELITE, with no arrival message per ship", () => {
  const sim = createSim({ seed: 3, environment: 'belt', sector: { number: 7, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: 'elite' } });
  sim.invincible = true;
  const last = sim.waveTotal - 1;
  const events = toSpawned(sim, last);
  assert.equal(events.filter((ev) => ev.type === 'waveStart').at(-1).elite, true);
  const lastStart = events.findLastIndex((ev) => ev.type === 'waveStart');
  assert.equal(events.slice(lastStart).filter((ev) => ev.type === 'eliteArrive').length, 0);
});

test('the arrival and wave messages', () => {
  assert.equal(newsSaid({ type: 'eliteArrive', role: 'strafer' }), 'ELITE STRAFER');
  assert.equal(newsSaid({ type: 'eliteArrive', role: 'frigate' }), `ELITE ${encounterFacts('frigate').name.toUpperCase()}`);
  assert.equal(readOut({ type: 'waveStart', index: 1, total: 4, ambush: false, elite: false }), 'WAVE 2/4');
});

/** A `role` held still ahead of the ship (an elite with a kit when `kitted`), shot down by a player bolt. */
function shootDown(sim, role, kitted, ahead = 80) {
  const f = sim.player.flight;
  const dir = forwardOf(f.quaternion, new Vector3());
  const e = sim.spawnEnemy(role, f.position.clone().addScaledVector(dir, ahead));
  if (kitted) { e.elite = true; sim.armKit(e, planKit(createRng(3), role)); }
  e.stun = 100;
  e.flight.velocity.set(0, 0, 0);
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(dir, -4), vel: dir.clone().multiplyScalar(300), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  assert.equal(e.alive, false);
}

test('shooting down a kitted ship counts in the elites record as well as in the defeats; a plain one does not', () => {
  const sim = arena();
  assert.deepEqual(sim.elites, {});
  shootDown(sim, 'strafer', true);
  assert.deepEqual(sim.elites, { strafer: 1 });
  assert.equal(sim.defeated.strafer, 1);
  shootDown(sim, 'strafer', false);
  assert.deepEqual(sim.elites, { strafer: 1 }, 'a plain ship counted as an elite');
  assert.equal(sim.defeated.strafer, 2);
});

test('the run and the save carry the elites record', () => {
  const run = createRun(5);
  assert.deepEqual(run.elites, {});
  const sim = { ...fakeSim(), elites: { strafer: 2 } };
  const folded = foldLeg(run, sim, 'surface');
  assert.deepEqual(folded.elites, { strafer: 2 });
  const card = { planet: false, boss: 'carrier', twist: null, index: 0, sectorSeed: 9 };
  const next = advanceRun(folded, { ...sim, elites: { strafer: 1, dart: 1 }, plan: { environment: 'belt' } }, card);
  assert.deepEqual(next.elites, { strafer: 3, dart: 1 });
  const progress = { ...startingProgress(1), elites: { gunboat: 4 } };
  const banked = endRun(next, { ...sim, elites: { dart: 2 } }, progress);
  assert.deepEqual(banked.progress.elites, { gunboat: 4, strafer: 3, dart: 3 });
  assert.deepEqual(startingProgress(1).elites, {});
  assert.deepEqual(resetProgress(banked.progress, 2).elites, banked.progress.elites, 'a reset forgets the elites');
  assert.deepEqual(mergeProgress({ elites: { dart: 3, jelly: 2, carrier: 1, strafer: -1, gunboat: 1.5, toString: 4 } }, 1).elites, { dart: 3 });
  assert.deepEqual(mergeProgress({}, 1).elites, {});
});

function fakeSim() {
  return {
    score: 0, kills: 0, defeated: {}, sideDefeats: {}, chips: 0, bounty: 0, cleared: false, stowed: {}, ship: BASE_SHIP,
    player: {
      dmg: { hull: 50, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], modules: [], selected: 0, novaArmed: false,
      consumables: [], pick: 0, overcharge: 0,
    },
    combo: 1, comboTimer: 0, flawless: true, loadout: null, wing: [], beacon: null,
  };
}

test('mergeElites keeps only the ships, by role, with a whole count above 0', () => {
  const ships = ENCOUNTER_SECTIONS.find((s) => s.title === 'Ships').ids;
  // an intercept's courier and a planet's grazer and warden are shared but never in a wave (see intercept.js, grazer.js, warden.js), so they fly no elites either
  assert.deepEqual(ships.filter((s) => ownSide(s) === null && !['courier', 'grazer', 'warden'].includes(s)).sort(), Object.keys(KITS).sort(), 'every shared wave ship is a kit role (a side-unique one flies no elites)');
  assert.equal(KITS.courier, undefined);
  assert.equal(KITS.grazer, undefined);
  assert.equal(KITS.warden, undefined);
  assert.deepEqual(mergeElites({ rammer: 2, leech: 1, battery: 1 }), { rammer: 2 });
  assert.deepEqual(mergeElites(null), {});
  assert.deepEqual(mergeElites([1]), {});
});

test("a kit role's entry names what its elites carry and from which sector; any other has none", () => {
  for (const id of Object.keys(KITS)) {
    const { elite } = encounterFacts(id);
    assert.equal(elite.from, 4, id);
    assert.ok(/flares/i.test(elite.carries), `${id}: ${elite.carries}`);
    assert.ok(elite.tip.length > 0);
  }
  assert.ok(/pulse/i.test(encounterFacts('dart').elite.carries));
  assert.ok(/lance/i.test(encounterFacts('sniper').elite.carries));
  assert.match(encounterFacts('strafer').elite.carries, /EMP burst/, 'EMP lower-cased');
  const frigate = encounterFacts('frigate').elite;
  assert.doesNotMatch(frigate.carries, /EMP/);
  assert.match(frigate.aces, /bulwark shield or nova shield/);
  assert.match(frigate.aces, /EMP burst/, "a frigate ace's wider pick is not named");
  assert.match(encounterFacts('gunboat').elite.aces, /level 3, 4 from sector 7 and 5 from 10, with a second secondary from 10/);
  assert.match(encounterFacts('gunboat').elite.aces, /dodges/);
  assert.match(frigate.tip, /Its EMP/, 'a frigate ace may carry an EMP, and the tip says nothing');
  assert.equal(encounterFacts('dart').elite.aces, null, 'a dart is never an ace');
  assert.equal(eliteBadge(encounterFacts('dart'), { dart: 1 }).carries, `Its elites carry ${encounterFacts('dart').elite.carries}.`);
  for (const id of ['leech', 'flak', 'carrier']) assert.equal(encounterFacts(id).elite, null, id);
});

test("the Elite badge shows on a kit role's entry once one of its elites is down, with the count, what they carry and a tip", () => {
  const f = encounterFacts('gunboat');
  assert.equal(eliteBadge(f, {}), null, 'a badge before any elite was shot down');
  assert.equal(eliteBadge(f, { strafer: 3 }), null);
  const b = eliteBadge(f, { gunboat: 3 });
  assert.equal(b.badge, 'Elite ×3');
  assert.equal(b.carries, `Its elites carry ${f.elite.carries}. ${f.elite.aces}`);
  assert.equal(b.tip, f.elite.tip);
  assert.equal(eliteBadge(encounterFacts('leech'), { leech: 2 }), null, 'a creature has no elites');
});

test('the Found line names where elites join a kit role', () => {
  assert.match(foundLine(encounterFacts('strafer')), / · Elites from sector 4$/);
  assert.doesNotMatch(foundLine(encounterFacts('jelly')), /Elites/);
  assert.equal(foundLine(encounterFacts('carrier')), 'The boss of some of the sectors from 1; the route card says which');
  assert.equal(foundLine(encounterFacts('jelly')), 'From sector 2: Star corona · Nebula · Bloom incursions from sector 3');
});

/** The damage per second `role` deals to a still player with a huge hull over `seconds` (60: a secondary has time to recharge; kitted with `kit`, if any). */
function dealtBy(role, kit, seed, seconds = 60) {
  const sim = arena({}, {}, seed);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e7;
  d.shield = d.shieldMax = 0;
  const f = sim.player.flight;
  const e = sim.spawnEnemy(role, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 300));
  if (kit) { e.elite = true; sim.armKit(e, kit); }
  e.dmg.hull = e.dmg.hullMax = 1e7; // it fights the whole time
  for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  return (1e7 - d.hull) / seconds;
}

test("a lone elite's damage per second stays within the budget of about 1.5 times its role's (a rail slug misses as bolts do)", () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  const mean = (f) => seeds.reduce((t, s) => t + f(s), 0) / seeds.length;
  const rail = { primary: 'rail', secondaries: [], module: 'repair', shield: null, level: 1 };
  const plainBoat = mean((s) => dealtBy('gunboat', null, s));
  assert.ok(mean((s) => dealtBy('gunboat', rail, s)) <= 1.5 * plainBoat, 'a rail gunboat out of budget');
  for (const role of ['dart', 'strafer', 'gunboat', 'sniper', 'frigate']) {
    const plain = mean((s) => dealtBy(role, null, s));
    const kitted = mean((s) => dealtBy(role, planKit(createRng(s * 13 + 1), role, null, gunsAtSector(12)), s)); // sector 12's: the new guns open
    assert.ok(kitted <= 1.75 * plain, `${role}: ${kitted.toFixed(2)} against ${plain.toFixed(2)}`);
  }
});

/**
 * The damage an elite `role` on `primary` (its kit's gun only) lands a second on a weaving player and their two plain
 * wingmen over `seconds`, all with huge hulls, less what the same seed lands with its guns doing nothing (its rams and
 * the wave's): so only its gun's. The player weaves across their heading at throttle 0.5.
 */
function landedOnYou(role, primary, seed, seconds = 60) {
  const gun = (enemyBoltDamage) => {
    const sim = arena({}, enemyBoltDamage === undefined ? {} : { enemyBoltDamage }, seed);
    sim.invincible = false;
    const d = sim.player.dmg, f = sim.player.flight;
    d.hull = d.hullMax = 1e7;
    d.shield = d.shieldMax = 0;
    const wing = landed(sim.callWing({ elite: false }));
    for (const w of wing) { w.dmg.hull = w.dmg.hullMax = 1e7; w.dmg.shield = w.dmg.shieldMax = 0; }
    const e = landed(sim.spawnEnemy(role, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 400)));
    e.elite = true;
    sim.armKit(e, { primary, secondaries: [], module: null, shield: null, level: 1 });
    e.dmg.hull = e.dmg.hullMax = 1e7;
    const aim = new Vector3(), right = new Vector3(), up = new Vector3();
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      const t = i * DT;
      forwardOf(f.quaternion, aim).addScaledVector(rightOf(f.quaternion, right), 0.3 * Math.sin(t * 1.3 + seed))
        .addScaledVector(upOf(f.quaternion, up), 0.15 * Math.sin(t * 0.7 + 2 * seed)).normalize();
      sim.step(DT, controls(sim, { aimDir: aim, throttle: 0.5 }));
      sim.drainEvents();
    }
    return (1e7 - d.hull + wing.reduce((n, w) => n + 1e7 - w.dmg.hull, 0)) / seconds;
  };
  return gun() - gun(0);
}

test("an elite on a new gun lands on a weaving you and your wing within 10% of the same elite on the pulse blasters (KIT_LANDS)", (t) => {
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
  const guns = [...new Set(Object.values(KIT_NEW_GUNS).flat())];
  assert.ok(guns.includes('needlegun') && guns.includes('arccaster') && guns.includes('ricochet'));
  for (const gun of guns) {
    const roles = Object.keys(KIT_NEW_GUNS).filter((r) => r in KITS && KIT_NEW_GUNS[r].includes(gun));
    let mine = 0, pulse = 0;
    for (const role of roles) for (const s of seeds) { mine += landedOnYou(role, gun, s); pulse += landedOnYou(role, 'pulse', s); }
    t.diagnostic(`${gun} (${roles}): ×${(mine / pulse).toFixed(3)} the pulse blasters'`);
    assert.ok(Math.abs(mine / pulse - 1) <= 0.1, `${gun} (${roles}): ×${(mine / pulse).toFixed(3)} the pulse blasters'`);
  }
});
