// Sides (the sides design, §1): the side you fly for, its standing and ranks, and how a save keeps them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOOM_EDGE, BLOOM_FLESH, NPC_SIDES, PLAYABLE_SIDES, RANK_TITLES, SIDES, SIDE_IDS, STANDING_RANKS, classFor, standingRank, standingText, titleOf } from '../src/sim/sides.js';
import { BASE_SHIP, SHIPS, chooseSide, mergeProgress, resetProgress, shipStats, standingOf, startingProgress } from '../src/sim/progress.js';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ALLY_COLOR, markPaint, wornPalette } from '../src/gen/palettes.js';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls, dartAhead, high, inRun, run, settle, topOf, openRun, openStructures } from './simkit.js';

test('three playable sides, the Compact, the Hegemony and the Bloom, each named with how it fights and its refit', () => {
  assert.deepEqual(PLAYABLE_SIDES, ['compact', 'hegemony', 'bloom']);
  for (const id of PLAYABLE_SIDES) {
    const s = SIDES[id];
    for (const field of ['name', 'short', 'blurb', 'fights', 'refitLine']) assert.ok(typeof s[field] === 'string' && s[field].length > 0, `${id}.${field}`);
    assert.ok(Array.isArray(s.refit) && s.refit.length > 0, `${id} has a refit`);
  }
  assert.equal(SIDES.compact.name, 'Meridian Compact');
  assert.equal(SIDES.hegemony.name, 'Corvane Hegemony');
  assert.equal(SIDES.bloom.name, 'The Bloom');
});

test('the two navies at war are the Compact and the Hegemony; the Bloom flies for itself, the rogues for no one', () => {
  assert.deepEqual(SIDE_IDS, ['compact', 'hegemony']);
  assert.deepEqual(Object.keys(NPC_SIDES), ['rogue']);
  assert.deepEqual(PLAYABLE_SIDES.map(classFor), ['light', 'armoured', 'creature']);
});

test('ten standing ranks: 10, 30, 60, 100 and 150 as before, then 200 to 400 by fifties', () => {
  assert.deepEqual(STANDING_RANKS, [10, 30, 60, 100, 150, 200, 250, 300, 350, 400]);
  assert.deepEqual([0, 9, 10, 29, 30, 149, 150, 199, 200, 399, 400, 999].map(standingRank), [0, 0, 1, 1, 2, 4, 5, 5, 6, 9, 10, 10]);
});

test('ten titles, Corporal to Grand Marshal, and a Recruit before the first', () => {
  assert.deepEqual(RANK_TITLES, ['Recruit', 'Corporal', 'Sergeant', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'Brigadier', 'General', 'Marshal', 'Grand Marshal']);
  assert.deepEqual([0, 10, 104, 400].map(titleOf), ['Recruit', 'Corporal', 'Captain', 'Grand Marshal']);
});

test('standing reads as its title, its points and the next title with its threshold, or no next at the top', () => {
  assert.equal(standingText(0), 'Recruit · 0 standing · Corporal at 10');
  assert.equal(standingText(34), 'Sergeant · 34 standing · Lieutenant at 60');
  assert.equal(standingText(104), 'Captain · 104 standing · Major at 150');
  assert.equal(standingText(150), 'Major · 150 standing · Colonel at 200');
  assert.equal(standingText(400), 'Grand Marshal · 400 standing');
  assert.equal(standingText(999), 'Grand Marshal · 999 standing');
});

test('a fresh start has no side yet, so the game asks, and no standing', () => {
  const p = startingProgress(7);
  assert.equal(p.side, null);
  assert.deepEqual(p.standing, {});
});

test('a saved side stays when it is playable; anything else is unset, so the game asks', () => {
  assert.equal(mergeProgress({ side: 'compact' }, 1).side, 'compact');
  assert.equal(mergeProgress({ side: 'hegemony' }, 1).side, 'hegemony');
  assert.equal(mergeProgress({ side: 'bloom' }, 1).side, 'bloom');
  for (const side of ['rogue', 'Compact', 7, null, undefined, {}]) assert.equal(mergeProgress({ side }, 1).side, null, String(side));
  assert.equal(mergeProgress({}, 1).side, null);
  assert.equal(mergeProgress(null, 1).side, null);
});

test('standing is repaired: whole points of at least 0 for known sides, none for zero', () => {
  const standing = { compact: { points: 12.7 }, hegemony: { points: -3 }, bloom: { points: 40 }, rogue: { points: 5 } };
  assert.deepEqual(mergeProgress({ standing }, 1).standing, { compact: { points: 12 }, bloom: { points: 40 } });
  assert.deepEqual(mergeProgress({ standing: { compact: { points: NaN }, hegemony: { points: 0 } } }, 1).standing, {});
  assert.deepEqual(mergeProgress({ standing: { compact: 5, hegemony: { points: '9' } } }, 1).standing, {});
  assert.deepEqual(mergeProgress({ standing: 'lots' }, 1).standing, {});
  assert.deepEqual(mergeProgress({ standing: { hegemony: { points: 31 } } }, 1).standing, { hegemony: { points: 31 } });
});

test('a save from before sides keeps everything it owns, and gains no side and no standing', () => {
  const old = {
    credits: 900, best: 4000, shipSeed: 5, ship: 'gunship',
    fleet: { wayfarer: { tracks: { hull: 3 }, secondarySlots: 2, moduleSlots: 1 }, gunship: { tracks: { plating: 4 }, secondarySlots: 1, moduleSlots: 1 } },
    mastery: { gunship: { points: 12, perks: ['b'] } }, items: { pulse: 2, rail: 1 }, stock: { repairkit: 2 }, defeated: { dart: 3 }, elites: {},
  };
  const merged = mergeProgress(old, 1);
  const without = (p) => { const { side, standing, ...rest } = p; return rest; };
  assert.deepEqual(without(merged), without(mergeProgress({ ...old, side: 'compact', standing: { compact: { points: 4 } } }, 1)));
  assert.equal(merged.credits, 900);
  assert.equal(merged.ship, 'gunship');
  assert.equal(merged.fleet.gunship.tracks.plating, 4);
  assert.deepEqual(merged.mastery.gunship, { points: 12, perks: ['b'] });
  assert.equal(merged.side, null);
  assert.deepEqual(merged.standing, {});
});

test('a reset keeps the side and its standing, as it keeps mastery: neither was bought', () => {
  const p = { ...startingProgress(7), credits: 500, side: 'hegemony', standing: { hegemony: { points: 22 }, compact: { points: 3 } } };
  const reset = resetProgress(p, 2);
  assert.equal(reset.credits, 0);
  assert.equal(reset.side, 'hegemony');
  assert.deepEqual(reset.standing, p.standing);
  assert.notEqual(reset.standing, p.standing, 'a copy, not the same record');
});

test('choosing a side is free and changeable, the Bloom too; an unplayable or unknown side changes nothing', () => {
  const p = { ...startingProgress(7), credits: 300 };
  const compact = chooseSide(p, 'compact');
  assert.equal(compact.side, 'compact');
  assert.equal(compact.credits, 300);
  assert.equal(p.side, null, 'the record passed in is not changed');
  assert.equal(chooseSide(compact, 'hegemony').side, 'hegemony');
  assert.equal(chooseSide(compact, 'compact'), compact);
  assert.equal(chooseSide(compact, 'bloom').side, 'bloom');
  assert.equal(chooseSide(compact, 'rogue'), compact);
});

test('switching keeps the standing of the side you left', () => {
  const p = { ...startingProgress(7), side: 'compact', standing: { compact: { points: 40 } } };
  const switched = chooseSide(p, 'hegemony');
  assert.equal(standingOf(switched, 'compact'), 40);
  assert.equal(standingOf(switched, 'hegemony'), 0);
});

// ---- Refits ----

const flying = (side, more = {}) => shipStats(mergeProgress({ side, ...more }, 0));
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

test('with no side yet a ship flies unrefitted: every kind of damage at 1', () => {
  const plain = flying(null);
  assert.equal(plain.side, null);
  assert.deepEqual(plain.kinds, { energy: 1, kinetic: 1, explosive: 1, acid: 1 });
  assert.deepEqual({ ...plain, side: null }, { ...BASE_SHIP, seed: plain.seed });
});

test('the Compact refit: +15% shield, −10% hull, energy weapons +5% (tuned against the curve from −5% and +10%)', () => {
  const plain = flying(null), c = flying('compact');
  assert.equal(c.side, 'compact');
  close(c.shield, plain.shield * 1.15, 'shield');
  close(c.hull, plain.hull * 0.9, 'hull');
  close(c.speed, plain.speed, 'speed');
  assert.deepEqual(c.kinds, { energy: 1.05, kinetic: 1, explosive: 1, acid: 1 });
});

test('the Hegemony refit: +10% hull, −5% speed, kinetic and explosive weapons +5% (tuned against the Compact from +15% and +10%)', () => {
  const plain = flying(null), h = flying('hegemony');
  assert.equal(h.side, 'hegemony');
  close(h.hull, plain.hull * 1.1, 'hull');
  close(h.speed, plain.speed * 0.95, 'speed');
  close(h.shield, plain.shield, 'shield');
  assert.deepEqual(h.kinds, { energy: 1, kinetic: 1.05, explosive: 1.05, acid: 1 });
});

test('the Bloom refit: −10% shield, healing flesh grown over the hull, and an acid edge on shields', () => {
  const plain = flying(null), b = flying('bloom');
  assert.equal(b.side, 'bloom');
  close(b.shield, plain.shield * 0.9, 'shield');
  close(b.hull, plain.hull, 'the hull as it was: the flesh grows over it');
  close(b.flesh, BLOOM_FLESH, 'flesh share');
  close(b.shieldEdge, BLOOM_EDGE, 'shield edge');
  close(b.speed, plain.speed, 'speed');
  assert.deepEqual(b.kinds, plain.kinds, 'no lean on a kind: the edge is on shields');
  assert.ok(BLOOM_FLESH > 0 && BLOOM_FLESH < 1 && BLOOM_EDGE > 1);
  assert.equal(plain.flesh, 0);
  assert.equal(plain.shieldEdge, 1);
});

test('a refit stacks on every ship, its tracks and its perks (a Gunship with Ablative, on Plating 3)', () => {
  const owned = { fleet: { wayfarer: {}, gunship: { tracks: { plating: 3 } } }, ship: 'gunship', mastery: { gunship: { points: 10, perks: ['a'] } } };
  const plain = flying(null, owned), c = flying('compact', owned);
  close(plain.shield, SHIPS.gunship.shield * (1 + 2 * 0.06) * 1.15, 'Ablative on plating 3, unaligned');
  close(c.shield, plain.shield * 1.15, 'and the Compact refit on top');
  close(c.hull, plain.hull * 0.9, 'hull');
});

/** What one player bolt of `damage` and `damageKind` does to a shieldless (rogue: unleaned) dart, flying ship `ship`, from `owner`. */
function boltOnDart(ship, damageKind, owner = 'player') {
  const sim = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout({}), ship, raiders: 'rogue' });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const e = dartAhead(sim, 400);
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage: 10, owner, life: 0.1, radius: 0.6, damageKind });
  run(sim, DT * 2, () => controls(sim));
  return e.dmg.hullMax - e.dmg.hull;
}

test("the refit's weapons lean multiplies the player's own damage of its kinds, on top of the matchup", () => {
  // A dart is light: energy ×1.25, kinetic ×1, explosive ×0.75.
  close(boltOnDart(flying(null), 'energy'), 12.5, 'unaligned energy');
  close(boltOnDart(flying('compact'), 'energy'), 12.5 * 1.05, 'Compact energy');
  close(boltOnDart(flying('compact'), 'kinetic'), 10, 'Compact kinetic');
  close(boltOnDart(flying('hegemony'), 'energy'), 12.5, 'Hegemony energy');
  close(boltOnDart(flying('hegemony'), 'kinetic'), 10 * 1.05, 'Hegemony kinetic');
  close(boltOnDart(flying('hegemony'), 'explosive'), 7.5 * 1.05, 'Hegemony explosive');
  close(boltOnDart(flying('hegemony'), null), 10, 'untyped damage gets no lean');
});

test("the wing's fire is not the flown ship's: no lean", () => {
  close(boltOnDart(flying('compact'), 'energy', 'wing'), 12.5, 'a wingman bolt for the Compact');
});

test("a structure takes the player's lean too: a Hegemony missile on a silo", () => {
  const strike = (ship) => {
    const sim = openRun(['silo'], 1, { ship });
    sim.invincible = true;
    const hold = high(sim);
    const silo = openStructures(sim, 'silo')[0];
    sim.ordnance.spawn({ kind: 'missile', pos: topOf(silo).add(new Vector3(0, 30, 0)), vel: new Vector3(0, -200, 0), damage: 40, life: 1, owner: 'player', damageKind: 'explosive' });
    settle(sim, 20, hold);
    return silo.hpMax - silo.hp;
  };
  close(strike(flying(null)), 60, 'unaligned: structure ×1.5');
  close(strike(flying('hegemony')), 60 * 1.05, 'Hegemony');
  close(strike(flying('compact')), 60, 'Compact');
});

// ---- Paint ----

test("each side has its own worn paint, three of them, none of another side's or the independents'", () => {
  const bodies = (side) => new Set(Array.from({ length: 40 }, (_, seed) => wornPalette(createRng(seed), side).body));
  const sets = [...PLAYABLE_SIDES, null].map(bodies);
  for (const set of sets) assert.equal(set.size, 3);
  sets.forEach((a, i) => sets.forEach((b, j) => { if (i !== j) for (const body of a) assert.ok(!b.has(body), `${body.toString(16)} in two sides' paints`); }));
  for (const side of [...PLAYABLE_SIDES, null]) {
    const p = wornPalette(createRng(1), side);
    assert.equal(p.finish, 'worn');
    for (const field of ['body', 'accent', 'patch', 'glow', 'dark']) assert.ok(Number.isInteger(p[field]), `${side} ${field}`);
    assert.equal(p.rim, undefined, 'your own ship has no rim');
  }
});

test("the Compact's paint is light (ivory) and the Hegemony's dark (graphite)", () => {
  const luma = (hex) => 0.299 * (hex >> 16) + 0.587 * ((hex >> 8) & 0xff) + 0.114 * (hex & 0xff);
  for (let seed = 0; seed < 12; seed++) {
    assert.ok(luma(wornPalette(createRng(seed), 'compact').body) > 180, 'ivory');
    assert.ok(luma(wornPalette(createRng(seed), 'hegemony').body) < 100, 'graphite');
  }
});

test("a wingman's paint is yours for the same draw, its lights and rim the ally colour", () => {
  for (const side of [...PLAYABLE_SIDES, null]) for (let seed = 1; seed <= 12; seed++) {
    assert.deepEqual(wornPalette(createRng(seed), side, true), { ...wornPalette(createRng(seed), side), glow: ALLY_COLOR, rim: ALLY_COLOR });
  }
});

test("your ship and your wingmen wear your side's paint in the sim", () => {
  for (const side of PLAYABLE_SIDES) {
    const sim = createSim({ seed: 5, environment: 'belt', ship: flying(side) });
    sim.invincible = true;
    const yours = new Set(Array.from({ length: 40 }, (_, seed) => wornPalette(createRng(seed), side).body));
    assert.ok(yours.has(sim.player.palette.body), `${side}: your ship`);
    const wing = sim.callWing({ elite: false });
    assert.ok(wing.length > 0);
    for (const w of wing) {
      assert.ok(yours.has(w.palette.body), `${side}: a wingman`);
      assert.deepEqual([w.palette.glow, w.palette.rim], [ALLY_COLOR, ALLY_COLOR]);
    }
  }
});

test("the Bloom's paint is a living one: violet and green bodies, the vein's aqua lights, and a dress marked in it", () => {
  for (let seed = 0; seed < 12; seed++) {
    const p = wornPalette(createRng(seed), 'bloom'), r = p.body >> 16, g = (p.body >> 8) & 0xff, b = p.body & 0xff;
    assert.ok(g > r || b > g, `${p.body.toString(16)}: green or violet, not grey or rust`);
  }
  assert.ok(Number.isInteger(markPaint('bloom')), 'a Colonel of the Bloom has a marking');
  assert.equal(wornPalette(createRng(1), 'bloom', false, true).finish, 'clean');
});

test('flying for the Bloom your ship and your wingmen are your ships overgrown, the wing fused, and you carry healing flesh', () => {
  const sim = createSim({ seed: 5, environment: 'belt', ship: flying('bloom') });
  sim.invincible = true;
  const grown = (ship) => ship.plan.parts.some((p) => p.material === 'flesh');
  assert.ok(grown(sim.player), 'your ship wears the fusion look');
  const d = sim.player.dmg;
  close(d.fleshMax, BLOOM_FLESH * d.hullMax, 'flesh grown over the hull, a share of it on top');
  assert.ok(d.fleshRate > 0 && d.flesh === d.fleshMax, 'full, and it heals');
  const wing = sim.callWing({ elite: false });
  assert.ok(wing.length > 0);
  for (const w of wing) {
    assert.ok(grown(w), 'a wingman is overgrown');
    assert.ok(w.dmg.fleshMax > 0 && w.dmg.shieldMax === 0, 'and fused: flesh, no shield');
  }
  for (const side of SIDE_IDS) assert.ok(!grown(createSim({ seed: 5, environment: 'belt', ship: flying(side) }).player), `a ${side} ship is not overgrown`);
});

test("the Bloom's acid edge: your hits on a shield are multiplied by it, a hull's are not", () => {
  const shieldHit = (ship) => {
    const sim = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout({}), ship, raiders: 'rogue' });
    sim.invincible = true;
    for (const a of sim.asteroids) a.pos.multiplyScalar(50);
    sim.obstacleGrid.clear();
    const e = dartAhead(sim, 400);
    e.dmg.shield = e.dmg.shieldMax = 100; // a shield to hit (dartAhead takes it off)
    const before = e.dmg.shield;
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage: 1, owner: 'player', life: 0.1, radius: 0.6, damageKind: 'kinetic' });
    run(sim, DT * 2, () => controls(sim));
    return before - e.dmg.shield;
  };
  const plain = shieldHit(flying(null)), bloom = shieldHit(flying('bloom'));
  assert.ok(plain > 0, 'the hit lands on the shield');
  close(bloom, plain * BLOOM_EDGE, 'the edge on the shield');
  close(boltOnDart(flying('bloom'), 'kinetic'), boltOnDart(flying(null), 'kinetic'), 'a rogue dart has no shield: no edge');
});
