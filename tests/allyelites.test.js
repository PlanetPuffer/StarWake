// Allies, part 2: elite allies. An arrival is sometimes one elite in place of two wingmen, carrying a kit from your
// own roster (never the cloak or the drone), and fighting it at its own enemy by the mirror of the enemy elites' rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, statsFor } from '../src/sim/arsenal.js';
import { ALLY_KIT, KIT_DPS, kitLoadout, kitSecondaryStats, planKit } from '../src/sim/kits.js';
import { ELITE_WING_HULL, ELITE_WING_SHIELD, WING_GUN, WING_HULL, eliteCount, eliteOdds, planWing, wingGrowth } from '../src/sim/wing.js';
import { createSim } from '../src/sim/world.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { planShip } from '../src/gen/shipplan.js';
import { DT, arena, controls, run } from './simkit.js';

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

test('an elite arrival brings half the wingmen, rounded up, never fewer than one', () => {
  assert.equal(eliteCount(2), 1);
  assert.equal(eliteCount(4), 2);
  assert.equal(eliteCount(3), 2);
  assert.equal(eliteCount(1), 1);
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

test('the ally pool: any primary, secondary and shield of yours, any module but the cloak and the drone', () => {
  assert.deepEqual(ALLY_KIT.primary, PRIMARY_IDS);
  assert.deepEqual(ALLY_KIT.secondaries, SECONDARY_IDS);
  assert.deepEqual(ALLY_KIT.shields, SHIELD_IDS);
  assert.deepEqual(ALLY_KIT.modules, MODULE_IDS.filter((id) => id !== 'cloak' && id !== 'drone'));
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

test("the beacon rolls its elite from the wing's stream, at the sector's odds", () => {
  let elites = 0;
  for (let seed = 0; seed < 60; seed++) if (createSim({ seed, environment: 'belt' }).callWing().length === 1) elites++;
  assert.ok(elites > 5 && elites < 30, `${elites} of 60 at 1 in 4`);
});

test("an elite wingman: 1.5× a plain one's hull, its kit shield's numbers × 0.8, its kit at its level", () => {
  const sim = arena();
  const [w] = sim.callWing({ kit: KIT });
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

test("an elite wingman's ship carries its kit's hardware, and is sized as a plain one", () => {
  const sim = arena();
  const [w] = sim.callWing({ kit: KIT });
  const items = new Set(w.plan.parts.map((p) => p.item).filter(Boolean));
  assert.ok(items.has('flak') && items.has('repair'), [...items].join());
  const bare = planShip(createRng(w.look).fork('ship'), w.shipId);
  assert.equal(w.plan.radius, bare.radius);
});

test("an elite's primary fires its kit gun at KIT_DPS times a plain wingman's damage a second, as the wing's", () => {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const e = sittingDart(sim, [0, 0, -200]);
  const [w] = sim.callWing({ kit: { ...KIT, primary: 'rail', secondaries: ['mines'] } });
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
  space.callWing({ kit: KIT });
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
