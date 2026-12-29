// Allies, part 2: elite allies. An arrival is sometimes one elite in place of two wingmen, carrying a kit from your
// own roster (never the cloak or the drone), and fighting it at its own enemy by the mirror of the enemy elites' rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ITEMS, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, commonIds, statsFor } from '../src/sim/arsenal.js';
import { ALLY_KIT, KIT_ALLY_LANDS, KIT_DPS, RANKED_GUNS, gunsAtRank, kitLoadout, kitSecondaryStats, planKit } from '../src/sim/kits.js';
import { mateKit } from '../src/sim/squadron.js';
import { pilotFlying } from '../src/sim/pilots.js';
import { rankPerks } from '../src/sim/ranks.js';
import { ELITE_WING_HULL, ELITE_WING_SHIELD, MAX_WING, WING_GUN, WING_HULL, createFlying, eliteCount, eliteOdds, planWing, wingGrowth } from '../src/sim/wing.js';
import { ION_REGEN, createSim } from '../src/sim/world.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { planShip } from '../src/gen/shipplan.js';
import { DT, arena, controls, run, landed } from './simkit.js';

const NONE_TAKEN = { callsigns: [], spots: [] };

// ---- The pure rules ----

test('the elite odds: 1 in 4 in sector 1, rising a twentieth a sector to 1 in 2 by sector 6, and no higher', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} vs ${b}`);
  near(eliteOdds(1), 0.25);
  near(eliteOdds(2), 0.3);
  near(eliteOdds(4), 0.4);
  near(eliteOdds(6), 0.5);
  near(eliteOdds(7), 0.5);
  near(eliteOdds(20), 0.5);
});

test('an elite arrival brings half the wingmen, rounded up, never fewer than one; with no room it brings none', () => {
  assert.equal(eliteCount(2), 1);
  assert.equal(eliteCount(4), 2);
  assert.equal(eliteCount(3), 2);
  assert.equal(eliteCount(1), 1);
  assert.equal(eliteCount(0), 0);
});

test('an elite beacon wing with the wing full brings no one past the most at once', () => {
  const sim = arena();
  sim.invincible = true;
  landed(sim.callWing({ elite: false }));
  landed(sim.callWing({ elite: false }));
  assert.equal(sim.wing.filter((w) => w.alive).length, MAX_WING);
  landed(sim.callWing({ elite: true }));
  assert.equal(sim.wing.filter((w) => w.alive).length, MAX_WING);
});

test('an arrival is elite as often as the odds say, rolled once from the wing\'s stream', () => {
  for (const sector of [1, 3, 6]) {
    let elite = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const specs = planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, sector, NONE_TAKEN);
      if (specs[0].kit) elite++;
    }
    assert.ok(Math.abs(elite / n - eliteOdds(sector)) < 0.03, `sector ${sector}: ${elite / n}`);
  }
});

test('an elite arrival is half as many wingmen, each with a kit; a plain one is the full count with none', () => {
  let seen = { elite: false, plain: false };
  for (let i = 0; i < 200 && !(seen.elite && seen.plain); i++) {
    const specs = planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, 1, NONE_TAKEN);
    if (specs.length === 1) {
      seen.elite = true;
      assert.ok(specs[0].kit, 'the lone wingman of an elite arrival carries a kit');
    } else {
      seen.plain = true;
      assert.equal(specs.length, 2);
      assert.ok(specs.every((s) => s.kit === null), 'a plain arrival carries no kit');
    }
  }
  assert.ok(seen.elite && seen.plain);
});

test('a forced elite or plain arrival still rolls, so it draws from the wing\'s stream as a rolled one does', () => {
  const arrival = (elite) => planWing(createRng(9).fork('wing'), createRng(9).fork('wing kits'), 2, 1, NONE_TAKEN, elite);
  const elite = arrival(true), plain = arrival(false);
  assert.equal(elite.length, 1);
  assert.equal(plain.length, 2);
  const pilot = ({ ship, look, callsign, temper }) => ({ ship, look, callsign, temper });
  assert.deepEqual(pilot(elite[0]), pilot(plain[0]), 'the elite is drawn as the first of a pair would be, after the same roll');
  const rolled = arrival(null);
  assert.deepEqual(rolled.map(pilot), (rolled.length === 1 ? elite : plain).map(pilot));
});

test('a kit draws only from its own stream: the wing\'s draws are the same whatever the kits drew', () => {
  const wing = (kitSeed) => planWing(createRng(4).fork('wing'), createRng(kitSeed).fork('wing kits'), 2, 1, NONE_TAKEN, true)
    .map(({ kit, ...rest }) => rest);
  assert.deepEqual(wing(1), wing(2));
});

test('the ally pool: any primary, secondary and shield of yours but the side gear, any module but the cloak and the drone', () => {
  // its primaries stay the three roster guns: a new primary comes by the swap, at your rank (the new primaries design, §6)
  assert.deepEqual(ALLY_KIT.primary, ['pulse', 'scatter', 'rail']);
  assert.deepEqual(ALLY_KIT.primary, commonIds(PRIMARY_IDS).filter((id) => !RANKED_GUNS.includes(id)));
  assert.deepEqual(ALLY_KIT.secondaries, commonIds(SECONDARY_IDS));
  assert.deepEqual(ALLY_KIT.shields, commonIds(SHIELD_IDS));
  assert.deepEqual(ALLY_KIT.modules, commonIds(MODULE_IDS).filter((id) => id !== 'cloak' && id !== 'drone'));
});

test('an ally kit always has all four pieces at one level 1–5, never the cloak or the drone, and reaches every item and level', () => {
  const rng = createRng(3).fork('wing kits');
  const seen = { primary: new Set(), secondary: new Set(), module: new Set(), shield: new Set(), level: new Set() };
  for (let i = 0; i < 2000; i++) {
    const kit = planKit(rng, 'wingman');
    assert.ok(PRIMARY_IDS.includes(kit.primary), kit.primary);
    assert.equal(kit.secondaries.length, 1);
    assert.ok(SECONDARY_IDS.includes(kit.secondaries[0]), kit.secondaries[0]);
    assert.ok(MODULE_IDS.includes(kit.module) && kit.module !== 'cloak' && kit.module !== 'drone', kit.module);
    assert.ok(SHIELD_IDS.includes(kit.shield), kit.shield);
    assert.ok(Number.isInteger(kit.level) && kit.level >= 1 && kit.level <= 5, String(kit.level));
    seen.primary.add(kit.primary);
    seen.secondary.add(kit.secondaries[0]);
    seen.module.add(kit.module);
    seen.shield.add(kit.shield);
    seen.level.add(kit.level);
  }
  assert.equal(seen.primary.size, ALLY_KIT.primary.length);
  assert.equal(seen.secondary.size, ALLY_KIT.secondaries.length);
  assert.equal(seen.module.size, ALLY_KIT.modules.length);
  assert.equal(seen.shield.size, ALLY_KIT.shields.length);
  assert.equal(seen.level.size, 5);
});

test('a kit as a loadout: its primary, its secondary and module in one slot each, and its shield', () => {
  const kit = { primary: 'rail', secondaries: ['swarm'], module: 'repair', shield: 'bulwark', level: 3 };
  assert.deepEqual(kitLoadout(kit), {
    primary: { id: 'rail', level: 3 }, secondarySlots: 1, secondaries: [{ id: 'swarm', level: 3 }],
    shield: { id: 'bulwark', level: 3 }, moduleSlots: 1, modules: [{ id: 'repair', level: 3 }],
  });
});

// ---- An elite in the sim ----

const KIT = Object.freeze({ primary: 'scatter', secondaries: ['flak'], module: 'repair', shield: 'bulwark', level: 3 });

/** Hold ship `s` at `pos`, at rest, facing -z. */
const hold = (s, [x, y, z]) => {
  s.flight.position.set(x, y, z);
  s.flight.velocity.set(0, 0, 0);
  s.flight.quaternion.set(0, 0, 0, 1);
  return s;
};

/** A stunned dart at `pos` with a deep hull and no shield, held still. */
function sittingDart(sim, pos) {
  const e = hold(sim.spawnEnemy('dart', new Vector3(...pos)), pos);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1e5;
  e.stun = 100;
  return e;
}

test('a plain beacon wing is two wingmen with no kit; an elite one is one wingman with a kit', () => {
  const plain = arena().callWing({ elite: false });
  assert.equal(plain.length, 2);
  assert.ok(plain.every((w) => !w.kit));
  const elite = arena().callWing({ elite: true });
  assert.equal(elite.length, 1);
  assert.ok(elite[0].kit, 'an elite wingman is armed');
});

test("a squadron's wing rolls for an elite as a beacon wing does: half as many elites in place of its wingmen, staying the sector", () => {
  const seen = { elite: 0, plain: 0 };
  const territory = { kind: 'yours', sides: ['hegemony'] }, mix = { kind: 'squadron', role: 'defence', wing: 3 };
  for (let seed = 0; seed < 40; seed++) {
    const sim = createSim(sectorOptions({ ...createRun(seed, [], 'wayfarer', 'compact'), sector: 3, twist: null, territory, mix }));
    if (sim.wing.some((w) => w.kit)) {
      seen.elite++;
      assert.equal(sim.wing.length, eliteCount(3), `seed ${seed}`);
      assert.ok(sim.wing.every((w) => w.kit && !w.beacon), `seed ${seed}: every squadron elite is armed`);
    } else {
      seen.plain++;
      assert.equal(sim.wing.length, 3);
    }
  }
  assert.ok(seen.elite > 4 && seen.plain > 15, `${seen.elite} elite of 40 at 0.35`);
});

test("the beacon rolls its elite from the wing's stream, at the sector's odds", () => {
  let elites = 0;
  for (let seed = 0; seed < 60; seed++) if (createSim({ seed, environment: 'belt' }).callWing().length === 1) elites++;
  assert.ok(elites > 5 && elites < 30, `${elites} of 60 at 1 in 4`);
});

test("an elite wingman: 1.5× a plain one's hull, its kit shield's numbers × 0.8, its kit at its level", () => {
  const sim = arena();
  const [w] = landed(sim.callWing({ kit: KIT }));
  const bulwark = statsFor('bulwark', 3);
  assert.equal(w.dmg.hullMax, ELITE_WING_HULL * WING_HULL * wingGrowth(sim.difficulty.hull));
  assert.equal(w.dmg.hull, w.dmg.hullMax);
  assert.equal(w.dmg.shieldMax, bulwark.capacity * ELITE_WING_SHIELD);
  assert.equal(w.dmg.regenRate, bulwark.regenRate * ELITE_WING_SHIELD);
  assert.equal(w.dmg.regenDelay, bulwark.regenDelay);
  assert.equal(w.kit.primary.id, 'scatter');
  assert.equal(w.kit.primary.level, 3);
  assert.deepEqual(w.kit.secondaries.map((s) => s.id), ['flak']);
  assert.deepEqual(w.kit.secondaries[0].stats, kitSecondaryStats('flak', 3, false, wingGrowth(sim.difficulty.damage)));
  assert.equal(w.kit.secondaries[0].charges, 1);
  assert.equal(w.kit.module.id, 'repair');
  assert.equal(w.kit.shield, 'bulwark');
});

test("an ion storm slows an elite wingman's shield as it does yours", () => {
  const storm = createSim({ seed: 5, environment: 'belt', sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: 'ion' } });
  const [w] = storm.callWing({ kit: KIT });
  assert.equal(w.dmg.regenRate, statsFor('bulwark', 3).regenRate * ELITE_WING_SHIELD * ION_REGEN);
});

test("an elite wingman's ship carries its kit's hardware, and is sized as a plain one", () => {
  const sim = arena();
  const [w] = landed(sim.callWing({ kit: KIT }));
  const items = new Set(w.plan.parts.map((p) => p.item).filter(Boolean));
  assert.ok(items.has('flak') && items.has('repair'), [...items].join());
  const bare = planShip(createRng(w.look).fork('ship'), w.shipId);
  assert.equal(w.plan.radius, bare.radius);
});

test("an elite's primary fires its kit gun at KIT_DPS times a plain wingman's damage a second, as the wing's", () => {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const e = sittingDart(sim, [0, 0, -200]);
  const [w] = landed(sim.callWing({ kit: { ...KIT, primary: 'rail', secondaries: ['mines'] } }));
  const shots = [];
  run(sim, 2, () => {
    hold(sim.player, [0, 0, 0]);
    hold(w, [0, 0, -60]);
    e.flight.velocity.set(0, 0, 0);
    sim.projectiles.forEachActive((b) => { if (b.owner === 'wing' && !shots.includes(b)) shots.push(b); });
    return controls(sim);
  });
  assert.ok(shots.length > 0, 'it fired');
  const shot = w.kit.primary.shot, dps = WING_GUN.damage * WING_GUN.rate * wingGrowth(sim.difficulty.damage);
  assert.ok(Math.abs((shot.damage * shot.pellets) / shot.period - KIT_DPS * dps) < 1e-9);
  assert.ok(shots.every((b) => b.kind === 'slug' && b.source === w.id && Math.abs(b.damage - shot.damage) < 1e-9));
  assert.ok(e.dmg.hull < e.dmg.hullMax, 'its slugs hit');
});

test('an elite going down to a surface and back keeps its kit', () => {
  const run0 = { ...createRun(7), sector: 3, planet: true };
  const space = createSim(sectorOptions(run0));
  space.invincible = true;
  landed(space.callWing({ kit: KIT }));
  run(space, 1, () => controls(space));
  const down = foldLeg(run0, space, 'surface');
  assert.deepEqual(down.carry.wing[0].kit, KIT);
  const surface = createSim(sectorOptions(down));
  assert.equal(surface.wing.length, 1);
  assert.equal(surface.wing[0].kit.primary.id, 'scatter');
  assert.equal(surface.wing[0].dmg.hullMax, space.wing[0].dmg.hullMax);
  const orbit = createSim(sectorOptions(foldLeg(down, surface, 'orbit')));
  assert.deepEqual(orbit.wing[0].kit.plan, KIT);
});

test("an elite's spent kit stays spent across a descent: its charges, its flares' throws and its nova, as yours do", () => {
  const run0 = { ...createRun(7), sector: 3, planet: true };
  const space = createSim(sectorOptions(run0));
  space.invincible = true;
  const [w] = landed(space.callWing({ kit: { ...KIT, secondaries: ['seeker'], module: 'flares', shield: 'nova' } }));
  run(space, 1, () => controls(space));
  w.kit.secondaries[0].charges = 0;
  w.kit.secondaries[0].rechargeT = 1.5;
  w.kit.module.throws = 1;
  w.kit.module.cooldown = 2;
  w.kit.novaArmed = false;
  const surface = createSim(sectorOptions(foldLeg(run0, space, 'surface')));
  const kit = surface.wing[0].kit;
  assert.equal(kit.secondaries[0].charges, 0);
  assert.equal(kit.secondaries[0].rechargeT, 1.5);
  assert.equal(kit.module.throws, 1);
  assert.equal(kit.module.cooldown, 2);
  assert.equal(kit.novaArmed, false);
});

// ---- The fire rules: each item at the enemy the elite fights, by the mirror of the enemy elites' ----

/** A quiet arena, you held at the centre, a sitting dart at each of `foes`, and an elite wingman with `kit` at `at`. */
function armed(kit, { foes = [[0, 0, -300]], at = [0, 0, -60] } = {}) {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const es = foes.map((p) => sittingDart(sim, p));
  const [w] = landed(sim.callWing({ kit: { ...KIT, ...kit } }));
  hold(w, at);
  return { sim, w, es, at };
}

/** Step `seconds` holding you, the wingman and the darts still; `each` runs every step. Returns the events. */
const fly = ({ sim, w, es, at }, seconds, each = () => {}) => run(sim, seconds, () => {
  hold(sim.player, [0, 0, 0]);
  if (w.alive) hold(w, at);
  for (const e of es) e.flight.velocity.set(0, 0, 0);
  each();
  return controls(sim);
});

/** Every ordnance shot of `owner`'s seen while flying (`look` each step), as it was when first seen. */
function ordnanceOf(sim, owner) {
  const last = new Map(), all = [];
  return {
    look: () => sim.ordnance.forEachActive((o) => {
      if (o.owner !== owner || last.get(o) === o.serial) return;
      last.set(o, o.serial);
      all.push({ kind: o.kind, target: o.target, source: o.source, breach: o.breachFactor, chain: o.chain });
    }),
    all: () => all,
  };
}

test("an elite's seeker locks the enemy it fights, ahead within 600, and its missile is the wing's", () => {
  const a = armed({ secondaries: ['seeker'] });
  const ord = ordnanceOf(a.sim, 'wing');
  fly(a, 3, ord.look);
  const missiles = ord.all().filter((o) => o.kind === 'missile');
  assert.ok(missiles.length > 0, 'it fired');
  assert.ok(missiles.every((m) => m.target === a.es[0] && m.source === a.w.id));
  assert.equal(a.sim.kitGap, 0, "the wing never takes the enemy elites' turn");
});

test("an elite's penetrator locks and breaches as yours does", () => {
  const a = armed({ secondaries: ['penetrator'] });
  const ord = ordnanceOf(a.sim, 'wing');
  fly(a, 3, ord.look);
  const missiles = ord.all().filter((o) => o.kind === 'missile');
  assert.ok(missiles.length > 0 && missiles.every((m) => m.target === a.es[0] && m.breach > 0));
  assert.ok(missiles.every((m) => !m.chain), 'a wingman\'s never chains');
});

test("an elite's swarm paints the enemies in its nose and sends its micro-missiles at each", () => {
  const a = armed({ secondaries: ['swarm'] }, { foes: [[0, 0, -300], [40, 0, -300]] });
  const ord = ordnanceOf(a.sim, 'wing');
  fly(a, 4, ord.look);
  const targets = new Set(ord.all().filter((o) => o.kind === 'missile').map((o) => o.target));
  assert.deepEqual(targets, new Set(a.es));
});

test("an elite's swarm passes over a bounty's ace that is not your target, as its gun does, and paints it once it is", () => {
  const a = armed({ secondaries: ['swarm'] }, { foes: [[0, 0, -300], [30, 0, -300]] });
  a.es[1].ace = 'VEX';
  const ord = ordnanceOf(a.sim, 'wing');
  fly(a, 4, ord.look);
  const targets = new Set(ord.all().filter((o) => o.kind === 'missile').map((o) => o.target));
  assert.deepEqual(targets, new Set([a.es[0]]));
  assert.equal(a.es[1].dmg.hull, a.es[1].dmg.hullMax, 'the ace is untouched');

  const b = armed({ secondaries: ['swarm'] }, { foes: [[30, 0, -300], [0, 0, -300]] }); // the ace dead in your aim
  b.es[1].ace = 'VEX';
  const ordB = ordnanceOf(b.sim, 'wing');
  fly(b, 4, ordB.look);
  assert.equal(b.sim.player.target, b.es[1]);
  assert.ok(ordB.all().some((o) => o.kind === 'missile' && o.target === b.es[1]), 'your target, ace or not, is fair');
});

test('an elite never fires a secondary at a hidden enemy, nor at a ground target', () => {
  for (const hide of ['hidden', 'grounded']) {
    for (const id of ['seeker', 'swarm', 'lance', 'flak', 'emp']) {
      const a = armed({ secondaries: [id] }, { foes: [[0, 0, -120]] });
      a.es[0][hide] = true;
      const ord = ordnanceOf(a.sim, 'wing');
      const events = fly(a, 3, ord.look);
      assert.deepEqual(ord.all(), [], `${hide} ${id}`);
      assert.ok(!events.some((e) => (e.type === 'beam' || e.type === 'emp') && e.owner === 'wing'), `${hide} ${id}`);
    }
  }
});

test("an elite's EMP answers an enemy missile on it at once, even with no enemy to fight, and wipes it", () => {
  const a = armed({ secondaries: ['emp'] }, { foes: [] });
  const m = a.sim.ordnance.spawn({
    kind: 'missile', pos: new Vector3(0, 0, -100), vel: new Vector3(0, 0, 95), damage: 18, life: 6, turnRate: 1.2, speed: 95,
    target: a.w, targetId: a.w.id, owner: 'enemy', source: -1,
  });
  const events = fly(a, 0.5);
  assert.ok(events.some((ev) => ev.type === 'emp' && ev.owner === 'wing'));
  assert.ok(!m.active, 'the missile is wiped');
  assert.equal(a.w.dmg.hull, a.w.dmg.hullMax);
});

test('with no enemy to fight, an elite fires no secondary', () => {
  for (const id of ['seeker', 'swarm', 'lance', 'flak', 'mines', 'emp']) {
    const a = armed({ secondaries: [id] }, { foes: [] });
    const ord = ordnanceOf(a.sim, 'wing');
    const events = fly(a, 3, ord.look);
    assert.deepEqual(ord.all(), [], id);
    assert.ok(!events.some((e) => (e.type === 'beam' || e.type === 'emp') && e.owner === 'wing'), id);
  }
});

test("an elite's lance charges with its enemy ahead and burns it, the wing's beam", () => {
  const a = armed({ secondaries: ['lance'] });
  const events = fly(a, 3);
  const beams = events.filter((e) => e.type === 'beam' && e.owner === 'wing');
  assert.ok(beams.length > 0, 'it fired');
  const lance = kitSecondaryStats('lance', 3, false, wingGrowth(a.sim.difficulty.damage));
  assert.ok(a.es[0].dmg.hullMax - a.es[0].dmg.hull >= lance.damage, 'its beam burnt the dart');
});

test("an elite's flak fires at its enemy dead ahead within 400, and the burst is the wing's", () => {
  const a = armed({ secondaries: ['flak'] }, { foes: [[0, 0, -250]] });
  const ord = ordnanceOf(a.sim, 'wing');
  const events = fly(a, 2, ord.look);
  assert.ok(ord.all().some((o) => o.kind === 'flak' && o.source === a.w.id));
  assert.ok(events.some((e) => e.type === 'burst' && e.kind === 'flak'));
});

test("an elite drops a mine for the enemy it fights behind it, the wing's mine", () => {
  const a = armed({ secondaries: ['mines'] }, { foes: [[0, 0, 100]] });
  const ord = ordnanceOf(a.sim, 'wing');
  fly(a, 2, ord.look);
  assert.ok(ord.all().some((o) => o.kind === 'mine'));
});

test("an elite's live mines are held to its item's limit: at it, the oldest of the wing's goes as the next drops", () => {
  const a = armed({ secondaries: ['mines'] }, { foes: [[0, 0, 100]] });
  const { maxLive } = statsFor('mines', KIT.level);
  // The pool reuses its records: a shot is told by its slot and that slot's serial.
  const key = (o) => `${o.index}:${o.serial}`;
  const laid = () => { const out = []; a.sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.owner === 'wing') out.push(key(o)); }); return out; };
  const old = Array.from({ length: maxLive }, (_, i) => key(a.sim.ordnance.spawn({
    kind: 'mine', pos: new Vector3(200 + 20 * i, 0, 300), vel: new Vector3(), damage: 1, blast: 5, fuse: 1, arm: 0, life: 20 + i, owner: 'wing', dropped: true,
  }))); // the first has the least life left: the oldest
  fly(a, 2);
  const now = laid();
  assert.equal(now.length, maxLive);
  assert.ok(!now.includes(old[0]), 'the oldest stayed');
  assert.ok(now.some((k) => !old.includes(k)), 'it dropped none');
});

test("an elite's EMP, once its enemy has sat in the pulse, does what yours does: never to you", () => {
  const a = armed({ secondaries: ['emp'] }, { foes: [[0, 0, -120]] });
  const [e] = a.es;
  e.stun = 0;
  e.dmg.shield = e.dmg.shieldMax = 50;
  a.sim.invincible = false;
  const mine = a.sim.ordnance.spawn({ kind: 'mine', pos: new Vector3(0, 30, 0), vel: new Vector3(), damage: 10, blast: 5, fuse: 1, arm: 100, life: 100, owner: 'player' });
  const events = fly(a, 2);
  assert.ok(events.some((ev) => ev.type === 'emp' && ev.owner === 'wing'));
  const st = statsFor('emp', 3);
  assert.ok(e.stun > 0 && e.stun <= st.stun, `the dart is stunned: ${e.stun}`);
  assert.equal(a.sim.player.dmg.shield, a.sim.player.dmg.shieldMax, 'your shield is untouched');
  assert.ok(mine.active, 'your mine is untouched');
});

test("an elite's EMP, like its guns, leaves the ground targets to you", () => {
  const a = armed({ secondaries: ['emp'] }, { foes: [[0, 0, -120], [30, 0, -90]] });
  const [, ground] = a.es;
  ground.grounded = true;
  ground.stun = 0;
  ground.dmg.shield = ground.dmg.shieldMax = 50;
  const events = fly(a, 2);
  assert.ok(events.some((ev) => ev.type === 'emp' && ev.owner === 'wing'), 'it pulsed at the dart it fights');
  assert.equal(ground.dmg.shield, 50, "the ground target keeps its shield");
  assert.equal(ground.stun, 0, "and is not stunned");
});

test("an elite's repair starts at half its hull and patches it", () => {
  const a = armed({ module: 'repair' }, { foes: [] });
  a.w.dmg.hull = a.w.dmg.hullMax * 0.45;
  const before = a.w.dmg.hull;
  const events = fly(a, 2);
  assert.ok(events.some((ev) => ev.type === 'kitModule' && ev.id === a.w.id && ev.item === 'repair' && ev.on));
  assert.ok(a.w.dmg.hull > before);
});

test("an elite's overdrive runs with its enemy in reach ahead, and fires its gun faster", () => {
  const a = armed({ primary: 'pulse', secondaries: ['mines'], module: 'overdrive' });
  const period = a.w.kit.primary.shot.period;
  fly(a, 0.5);
  assert.ok(a.w.kit.module.active > 0, 'it runs');
  assert.ok(Math.abs(a.w.kit.primary.shot.period * statsFor('overdrive', 3).rateMul - period) < 1e-9);
});

test("an elite throws flares at an enemy missile closing on it, and they fly out and meet it", () => {
  const a = armed({ module: 'flares' }, { foes: [] });
  const m = a.sim.ordnance.spawn({
    kind: 'missile', pos: new Vector3(0, 0, -260), vel: new Vector3(0, 0, 95), damage: 18, life: 6, turnRate: 1.2, speed: 95,
    target: a.w, targetId: a.w.id, owner: 'enemy', source: -1,
  }); // 200 off the wingman's nose: its flares leave its tail and turn back to meet it
  const hull = a.w.dmg.hull + a.w.dmg.shield;
  const events = fly(a, 3);
  assert.ok(events.some((ev) => ev.type === 'flares' && ev.owner === 'wing' && ev.id === a.w.id));
  assert.ok(!m.active, 'the missile is still flying');
  assert.ok(events.some((ev) => ev.type === 'ordnanceHit' && ev.targetId === null), 'no flare met it');
  assert.equal(a.w.dmg.hull + a.w.dmg.shield, hull, 'the missile hit the wingman');
});

test("an elite's nova shield bursts as it breaks, hurting the enemies by it and never you", () => {
  const a = armed({ shield: 'nova' }, { foes: [[20, 0, -60]] });
  a.sim.invincible = false;
  hold(a.sim.player, [0, 0, -40]);
  const [e] = a.es;
  a.sim.projectiles.spawn({
    pos: a.w.flight.position.clone().add(new Vector3(0, a.w.radius + 3, 0)), vel: new Vector3(0, -420, 0),
    damage: a.w.dmg.shield + 1, owner: 'enemy', life: 1, radius: 0.6, source: e.id,
  });
  const events = run(a.sim, DT * 2, () => controls(a.sim));
  assert.ok(events.some((ev) => ev.type === 'burst' && ev.kind === 'nova' && ev.owner === 'wing'));
  assert.ok(e.dmg.hull < e.dmg.hullMax, 'the dart by it is hurt');
  assert.equal(a.sim.player.dmg.hull, a.sim.player.dmg.hullMax, 'you are not');
  assert.equal(a.sim.player.dmg.shield, a.sim.player.dmg.shieldMax);
});

test("a wingman's flare never stops your missile", () => {
  const a = armed({ module: 'flares' });
  const [e] = a.es;
  const m = a.sim.ordnance.spawn({
    kind: 'missile', pos: new Vector3(0, 0, -100), vel: new Vector3(0, 0, -140), damage: 45, life: 6, turnRate: 2.5, speed: 140,
    target: e, targetId: e.id, owner: 'player', source: -1,
  });
  const fl = a.sim.flares.spawn({ pos: new Vector3(0, 0, -110), vel: new Vector3(), life: 5, owner: 'wing', from: a.w });
  fly(a, 0.2);
  assert.ok(fl.alive, "your missile went off on the wingman's flare");
  assert.ok(m.active && m.owner === 'player', 'your missile stopped');
});

test("a wingman's flare goes for a creature that threatens you, over a nearer enemy to strike, and burns it, as yours does", () => {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const [w] = sim.callWing({ kit: { ...KIT, module: 'flares' } });
  hold(w, [0, 0, -60]);
  const dart = sittingDart(sim, [40, 0, -30]); // 40 from the flare, the spore 110
  const spore = sim.spawnEnemy('spore', new Vector3(0, 0, 80));
  const hull = spore.dmg.hull;
  sim.flares.spawn({ pos: new Vector3(0, 0, -30), vel: new Vector3(), life: 5, owner: 'wing', from: w, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  const events = run(sim, 2, () => (hold(sim.player, [0, 0, 0]), hold(w, [0, 0, -60]), hold(dart, [40, 0, -30]), controls(sim)));
  assert.ok(events.some((ev) => ev.type === 'flareOut' && ev.soaked), 'no flare met the spore');
  assert.ok(!spore.alive || spore.dmg.hull < hull, 'the spore was not burnt');
  assert.equal(dart.dmg.hull, dart.dmg.hullMax, 'the flare struck the dart instead');
});

test("an enemy bolt that touches a wingman's flare stops on it, as on yours", () => {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const [w] = sim.callWing({ kit: { ...KIT, module: 'flares' } });
  const fl = sim.flares.spawn({ pos: new Vector3(0, 0, -30), vel: new Vector3(), life: 6, owner: 'wing', from: w });
  sim.projectiles.spawn({ pos: new Vector3(0, 0, -60), vel: new Vector3(0, 0, 300), damage: 10, owner: 'enemy', life: 1, radius: 0.6 });
  const events = run(sim, 0.3, () => (hold(sim.player, [0, 0, 0]), hold(w, [80, 0, 0]), controls(sim)));
  assert.ok(!fl.alive);
  assert.deepEqual(events.filter((ev) => ev.type === 'flareOut').map((ev) => ev.soaked), [true]);
  assert.equal(sim.projectiles.activeCount, 0, 'the bolt flew on');
});

test("an enemy elite's flares meet a wing missile on it as they do yours", () => {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const e = sim.spawnEnemy('strafer', new Vector3(0, 0, -400));
  sim.armKit(e, { primary: 'pulse', secondaries: ['flak'], module: 'flares', shield: null, level: 1 });
  const m = sim.ordnance.spawn({
    kind: 'missile', pos: new Vector3(0, 0, -250), vel: new Vector3(0, 0, -140), damage: 30, life: 6, turnRate: 2.5, speed: 140,
    target: e, targetId: e.id, owner: 'wing', source: -1,
  });
  const hull = e.dmg.hull + e.dmg.shield;
  const events = run(sim, 2, () => {
    hold(sim.player, [0, 0, 0]);
    hold(e, [0, 0, -400]);
    return controls(sim);
  });
  assert.ok(events.some((ev) => ev.type === 'flares' && ev.owner === 'enemy'));
  assert.ok(events.some((ev) => ev.type === 'ordnanceHit' && ev.targetId === null), 'no flare met the wing missile');
  assert.equal(e.dmg.hull + e.dmg.shield, hull, 'the wing missile hit it');
});

test("an enemy elite's EMP wipes your side's shots in it, the wing's too", () => {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const e = sim.spawnEnemy('strafer', new Vector3(0, 0, -60));
  sim.armKit(e, { primary: 'pulse', secondaries: ['emp'], module: 'repair', shield: null, level: 1 });
  const mine = sim.ordnance.spawn({ kind: 'mine', pos: new Vector3(0, 40, -60), vel: new Vector3(), damage: 10, blast: 5, fuse: 1, arm: 100, life: 100, owner: 'wing' });
  const events = run(sim, 3, () => {
    hold(sim.player, [0, 0, 0]);
    hold(e, [0, 0, -60]);
    return controls(sim);
  });
  assert.ok(events.some((ev) => ev.type === 'emp' && ev.owner === 'enemy'), 'it pulsed');
  assert.ok(!mine.active, "the wing's mine is gone");
});

// ---- The look and the HUD ----

test("an elite wingman's roster card shows its kit as chips, named in full in its title; a plain one's has none", async () => {
  const { kitLine, rosterRows } = await import('../src/ui/hud.js');
  const sim = arena();
  const [w] = landed(sim.callWing({ kit: KIT }));
  const [plain] = landed(sim.callWing({ elite: false }));
  const rows = rosterRows(sim);
  const row = rows.find((r) => r.id === w.id);
  assert.equal(row.kit, kitLine(w));
  assert.equal(kitLine(w), 'ELITE · SCATTER GUN · FLAK CANNON · REPAIR · BULWARK SHIELD');
  assert.deepEqual(row.chips.map((c) => c.id), ['scatter', 'flak', 'repair', 'bulwark']);
  assert.equal(row.tag, 'ELITE');
  assert.equal(rows.find((r) => r.id === plain?.id)?.kit ?? '', '');
});

test("an elite's chevron is doubled, a plain wingman's single; either says its callsign alone, its kit the roster's", async () => {
  const { wingLabel } = await import('../src/ui/hud.js');
  const sim = arena();
  const [w] = landed(sim.callWing({ kit: KIT }));
  assert.deepEqual(wingLabel(w, 10), { callsign: w.callsign, elite: true, taken: false, lost: false, alpha: 1 });
  const [plain] = arena().callWing({ elite: false });
  assert.deepEqual(wingLabel(plain, 10), { callsign: plain.callsign, elite: false, taken: false, lost: false, alpha: 1 });
});

test("an elite wingman's tell is in the ally colour: azure strobes, where an enemy elite's are white", async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const { buildShipMesh, strobeColor } = await import('../src/render/ships.js');
  const { ALLY_COLOR } = await import('../src/gen/palettes.js');
  const sim = arena();
  const [w] = landed(sim.callWing({ kit: KIT }));
  assert.equal(strobeColor(w), ALLY_COLOR);
  const e = sim.spawnEnemy('strafer', new Vector3(0, 0, -300));
  sim.armKit(e, { primary: 'pulse', secondaries: ['flak'], module: 'repair', shield: null, level: 1 });
  assert.equal(strobeColor(e), 0xffffff);
  const mesh = buildShipMesh(w.plan, w.palette, { elite: true, strobe: strobeColor(w) });
  const strobes = mesh.children.filter((c) => c.name === 'strobe');
  assert.equal(strobes.length, 2);
  for (const s of strobes) assert.ok(s.material.color.b > s.material.color.r * 2, 'azure');
});

test("the wing's mines and lance beam have a look of their own", async () => {
  const { BEAM_LOOKS } = await import('../src/render/ordnance.js'), { MINE_LOOKS } = await import('../src/render/mine.js');
  for (const looks of [MINE_LOOKS, BEAM_LOOKS]) {
    assert.ok(looks.wing, 'a wing look');
    assert.notEqual(looks.wing, looks.player);
    assert.notEqual(looks.wing, looks.enemy);
  }
});

// ---- The new primaries on your allies (docs/superpowers/specs/2026-12-07-new-primaries-design.md §6) ----

test("an elite wingman's kit draws a new gun only at or above its rank with your side: none unaligned or at rank 0", () => {
  const primaries = (rank) => {
    const seen = new Set();
    for (let i = 0; i < 300; i++) {
      const specs = planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, 8, NONE_TAKEN, true, 0, false, gunsAtRank(rank));
      for (const s of specs) seen.add(s.kit.primary);
    }
    return seen;
  };
  assert.ok(!primaries(0).has('needlegun'), 'rank 0 (or unaligned): none');
  assert.ok(primaries(1).has('needlegun'), 'rank 1: the Needle gun');
  const plain = (i) => planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, 8, NONE_TAKEN, true);
  for (let i = 0; i < 20; i++) assert.deepEqual(planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, 8, NONE_TAKEN, true, 0, false, []), plain(i), 'nothing open: as before');
  assert.equal(rankPerks(0).rank, 0);
  assert.equal(rankPerks(1).rank, 1);
  assert.equal(rankPerks(10).rank, 10);
});

test("a mate's kit draws a new gun only from your rank 1, and a mate who took one keeps one as your rank rises", () => {
  let took = 0;
  for (let seed = 0; seed < 300; seed++) {
    for (const tier of ['rookie', 'regular', 'veteran']) {
      assert.deepEqual(mateKit(seed, tier, 1, 0), mateKit(seed, tier), 'rank 0: as before');
      assert.notEqual(mateKit(seed, tier, 1, 0).primary, 'needlegun');
      const at = (rank) => mateKit(seed, tier, 1, rank).primary;
      if (RANKED_GUNS.includes(at(1))) {
        took++;
        for (const rank of [3, 5, 10]) assert.ok(RANKED_GUNS.includes(at(rank)), `seed ${seed} ${tier}: lost its new gun at rank ${rank}`);
      }
    }
  }
  assert.ok(took > 100, `only ${took} took one`);
});

/**
 * The damage a second an elite wingman on `primary` (its kit's gun only) lands on a pack of a dart, a strafer and a
 * gunboat with huge hulls 500 ahead, over `seconds`; flown by a pilot of `accuracy` (all four traits at it), or none.
 */
function wingLands(primary, seed, accuracy = null, seconds = 60) {
  const sim = arena({}, {}, seed);
  const f = sim.player.flight, ahead = new Vector3(0, 0, -1).applyQuaternion(f.quaternion), right = new Vector3(1, 0, 0).applyQuaternion(f.quaternion);
  const foes = ['dart', 'strafer', 'gunboat'].map((r, i) => landed(sim.spawnEnemy(r, f.position.clone().addScaledVector(ahead, 500).addScaledVector(right, (i - 1) * 120))));
  for (const e of foes) { e.dmg.hull = e.dmg.hullMax = 1e7; e.dmg.shield = e.dmg.shieldMax = 0; }
  const [w] = landed(sim.callWing({ kit: { primary, secondaries: ['mines'], module: 'repair', shield: 'standard', level: 3 } }));
  w.dmg.hull = w.dmg.hullMax = 1e7;
  w.kit.secondaries.length = 0;
  if (accuracy !== null) {
    const traits = { accuracy, aggression: accuracy, nerve: 1, reflexes: accuracy };
    w.pilot = { id: 'm', broke: false, breakT: 0 };
    w.flying = createFlying({ traits, habit: 'stubborn' }, pilotFlying, null);
  }
  for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  return foes.reduce((n, e) => n + 1e7 - e.dmg.hull, 0) / seconds;
}

for (const gun of ['needlegun', 'arccaster', 'ricochet']) test(`an ally on the ${ITEMS[gun].name} lands what it would on the pulse blasters before its sector cut (KIT_ALLY_LANDS), whatever its aim (kitShot)`, (t) => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
  let mine = 0, pulse = 0;
  for (const accuracy of [null, 0.7, 0.4, 0.15]) {
    let n = 0, p = 0;
    for (const s of seeds) { n += wingLands(gun, s, accuracy); p += wingLands('pulse', s, accuracy); }
    n *= KIT_ALLY_LANDS[gun] ?? 1; // cut for what a gun lands in a sector that a pack of targets held for it cannot show (kits.js)
    t.diagnostic(`${accuracy === null ? 'an elite wingman' : `a pilot of accuracy ${accuracy}`}: ×${(n / p).toFixed(3)} the pulse blasters'`);
    assert.ok(Math.abs(n / p - 1) <= 0.2, `accuracy ${accuracy}: ×${(n / p).toFixed(3)}`);
    mine += n / p;
    pulse += 1;
  }
  assert.ok(Math.abs(mine / pulse - 1) <= 0.1, `over the accuracies: ×${(mine / pulse).toFixed(3)}`);
});
