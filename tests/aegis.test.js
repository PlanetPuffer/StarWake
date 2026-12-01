// The Aegis (the sides design, docs/superpowers/specs/2026-11-26-sides-design.md, §2 "Side-unique roles"): the
// Meridian Compact's own frigate, flown by no other side. Its ring wards the Compact ships about it while the Aegis
// lives and its ring stands; it fires a charged, telegraphed beam lance along its spine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { BORDER_SHARE, OWN_ROLES, WAVE_WEIGHT, planWaves, roleMix, waveSides } from '../src/sim/run.js';
import { OWN_SIDE, hostile, leanRole, ownSide } from '../src/sim/sides.js';
import { ROLE_STATS, WARD_FACTOR, WARD_RADIUS } from '../src/sim/ai.js';
import { bossParts } from '../src/sim/bossparts.js';
import { POINTS, createSim } from '../src/sim/world.js';
import { BASE_SHIP, shipStats, startingProgress } from '../src/sim/progress.js';
import { DEFAULT_LOADOUT, mergeLoadout } from '../src/sim/loadout.js';
import { pickSidePalette } from '../src/gen/sidepaints.js';
import { DT, controls, placeAhead, run } from './simkit.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { SIDE_ROLES, planRole, planSideShip } from '../src/gen/sidekits.js';
import { TYPE_COLORS, typeColor } from '../src/gen/palettes.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { stageShow } from '../src/sim/show.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { dangerous, wardLine } from '../src/ui/hud.js';
import { raiderLines } from '../src/render/lines.js';

const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;
const total = (mix) => mix.reduce((n, [, p]) => n + p, 0);

test('the Aegis is the Compact\'s alone: no other side flies it', () => {
  assert.equal(OWN_SIDE.aegis, 'compact');
  assert.equal(ownSide('aegis'), 'compact');
  for (const role of ['dart', 'gunboat', 'jelly', 'carrier']) assert.equal(ownSide(role), null, role);
  assert.ok(Object.isFrozen(OWN_SIDE));
});

test('it joins only the Compact\'s waves, from sector 8, at a share an event: out of the heavier raiders\', never the darts\' or strafers\'', () => {
  assert.deepEqual({ ...OWN_ROLES.aegis }, { share: 0.015, from: 8 });
  assert.ok(Object.isFrozen(OWN_ROLES) && Object.isFrozen(OWN_ROLES.aegis));
  for (const env of [null, ...ENVIRONMENTS]) {
    for (let s = 1; s <= 15; s++) {
      const plain = roleMix(s, env), compact = roleMix(s, env, undefined, { compact: 1 });
      assert.ok(Math.abs(total(compact) - 1) < 1e-9, `sector ${s} ${env}: sums to 1`);
      for (const side of ['hegemony', 'rogue', 'bloom']) assert.equal(share(roleMix(s, env, undefined, { [side]: 1 }), 'aegis'), 0, `${side} sector ${s}`);
      if (s < 8) {
        assert.deepEqual(compact, plain, `sector ${s} ${env}: unchanged before the Aegis comes`);
        continue;
      }
      assert.ok(share(compact, 'aegis') > 0 && share(compact, 'aegis') <= 0.03, `sector ${s} ${env}: ${share(compact, 'aegis')}`);
      const border = roleMix(s, env, undefined, { hegemony: 0.7, compact: 0.3 });
      assert.ok(Math.abs(share(border, 'aegis') - 0.3 * share(compact, 'aegis')) < 1e-12, "on a border, as far as the Compact flies its groups");
      assert.ok(Math.abs(total(border) - 1) < 1e-9);
      for (const role of ['dart', 'strafer']) assert.ok(Math.abs(share(compact, role) - share(plain, role)) < 1e-12, `${role} kept in sector ${s}`);
      for (const [role, p] of plain) if (role !== 'dart' && role !== 'strafer' && p > 0 && !['leech', 'jelly', 'mimic', 'barbshell', 'needlefin', 'veilwing'].includes(role)) assert.ok(share(compact, role) < p, `${role} gives room in sector ${s}`);
    }
  }
});

/** A sector held as `kind` by `sides` (see territory.js fillTerritory). */
const held = (sides, kind = 'rival') => ({ kind, sides });
/** Sector `s`'s waves at `seed`, held by `territory`, as the world plans them. */
const wavesOf = (seed, s, territory) => planWaves(createRng(seed), s, 'belt', { territory, sideRng: createRng(seed).fork('wave sides') });

test("the waves' sides: a holder's alone, or on a border its share and the other's", () => {
  assert.equal(waveSides(null), null);
  assert.deepEqual(waveSides(held(['compact'])), { compact: 1 });
  assert.deepEqual(waveSides(held(['hegemony'], 'yours')), { hegemony: 1 });
  assert.deepEqual(waveSides(held(['hegemony', 'compact'], 'border')), { hegemony: 1 - BORDER_SHARE, compact: BORDER_SHARE });
  assert.deepEqual(waveSides(held(['rogue'], 'open')), { rogue: 1 });
});

test("a wave holds one Aegis at most, weighing as two ships, always the Compact's; the Compact's waves hold one now and then, on a border fewer, no one else's ever", () => {
  assert.equal(WAVE_WEIGHT.aegis, 2);
  const count = (territory) => {
    let waves = 0, holding = 0;
    for (let seed = 0; seed < 200; seed++) {
      for (const wave of wavesOf(seed, 9, territory)) {
        const aegises = wave.filter((g) => g.role === 'aegis');
        const n = aegises.reduce((k, g) => k + g.count, 0);
        assert.ok(n <= 1, `seed ${seed}: ${n} in a wave`);
        for (const g of aegises) assert.equal(g.side, 'compact', 'it flies for the Compact');
        waves++;
        if (n) holding++;
      }
    }
    return holding / waves;
  };
  const rival = count(held(['compact'])), front = count(held(['compact'], 'yours')), border = count(held(['hegemony', 'compact'], 'border'));
  assert.ok(rival > 0.05 && rival < 0.35, `${rival} of the Compact's waves hold one`);
  assert.ok(front > 0.05, `a Compact attack on your front: ${front}`);
  assert.ok(border > 0 && border < rival, `a border: ${border}`);
  for (const territory of [held(['hegemony']), held(['rogue'], 'open'), held(['hegemony', 'rogue'], 'border'), null]) assert.equal(count(territory), 0, JSON.stringify(territory));
});

test("before sector 8 the Compact's waves are planned exactly as anyone's", () => {
  for (let s = 1; s <= 7; s++) {
    for (let seed = 0; seed < 20; seed++) {
      const roster = (territory) => wavesOf(seed, s, territory).map((w) => w.map(({ side, ...g }) => g));
      assert.deepEqual(roster(held(['compact'])), roster(held(['hegemony'])), `sector ${s} seed ${seed}`);
    }
  }
});

test("the Aegis's numbers: a light frigate, its ring a breakable part, its ward and its lance", () => {
  const a = ROLE_STATS.aegis, ring = ROLE_STATS.aegisring;
  assert.deepEqual([a.class, a.hull, a.shield, a.fireInterval], ['light', 75, 25, Infinity]);
  assert.deepEqual({ ...a.ward }, { radius: 150, takes: 0.1, from: 'aegisring' });
  assert.deepEqual({ ...a.lance, rest: [...a.lance.rest] }, { aim: 2.2, lock: 0.5, range: 800, reach: 650, damage: 30, rest: [6, 8] });
  assert.ok(Object.isFrozen(a.ward) && Object.isFrozen(a.lance));
  assert.deepEqual([ring.class, ring.hull, ring.shield], ['light', 50, 0]);
  assert.deepEqual([POINTS.aegis, POINTS.aegisring], [350, 100]);
  assert.equal(typeColor('aegis'), TYPE_COLORS.green, 'its lights: shelters the others, kill it first');
});

test("only the Compact builds it: a long spine in the Compact's kit, its lance's muzzle at the nose, its ring mounted round its middle", () => {
  assert.ok(!SIDE_ROLES.has('aegis'), 'not a shared role');
  for (const side of ['hegemony', 'rogue']) assert.throws(() => planSideShip(createRng(1), 'aegis', side), /the compact alone builds the aegis/);
  for (let seed = 0; seed < 20; seed++) {
    const p = planSideShip(createRng(seed), 'aegis', 'compact');
    assert.deepEqual(planRole(createRng(seed), 'aegis'), p, "its own plan is the Compact's");
    assert.equal(p.design, 'compact-aegis');
    const [lo, hi] = ROLE_RADIUS.aegis;
    assert.ok(p.radius >= lo && p.radius <= hi, `radius ${p.radius}`);
    for (const x of p.parts) assert.ok(Math.hypot(...x.pos) + Math.max(...x.size) / 2 <= p.radius + 1e-9, `its ${x.kind} reaches past its radius`);
    assert.ok(p.parts.some((x) => x.kind === 'stripe' && x.material === 'accent'), "the Compact's azure stripe");
    assert.equal(p.guns.length, 1, 'one lance');
    const nose = Math.min(...p.parts.map((x) => x.pos[2] - x.size[2] / 2));
    assert.ok(p.guns[0][2] - nose < p.radius * 0.15, 'its muzzle at the nose');
    const long = Math.max(...p.parts.map((x) => x.pos[2] + x.size[2] / 2)) - nose, wide = 2 * Math.max(...p.parts.map((x) => Math.abs(x.pos[0]) + x.size[0] / 2));
    assert.ok(long > 1.6 * wide, `a long spine: ${long.toFixed(1)} by ${wide.toFixed(1)}`);
    assert.equal(p.mounts.length, 1);
    const [m] = p.mounts;
    assert.equal(m.kind, 'aegisring');
    assert.deepEqual(m.normal, [0, 0, -1], 'its ring faces along the spine');
    assert.ok(Math.abs(m.pos[0]) < 1e-9 && Math.abs(m.pos[1]) < 1e-9 && Math.abs(m.pos[2]) < p.radius * 0.3, 'round its middle');
    const parts = bossParts(p, seed);
    assert.deepEqual(parts.map((x) => x.role), ['aegisring']);
    assert.ok(parts[0].plan.radius > p.radius * 0.2 && parts[0].plan.radius < p.radius * 0.45, `its ring ${parts[0].plan.radius} round a hull of ${p.radius}`);
    assert.ok(p.boxes.length > 0, 'hit as its spine and wings, so its ring stands out of it');
  }
});

// ---- In the sim ----

const flying = (side) => shipStats({ ...startingProgress(1), side });

/** A quiet belt sim flying for `side` against `raiders`, rocks moved far away, the player mortal and deep. */
function field({ side = null, raiders = 'compact', seed = 5 } = {}) {
  const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), ship: flying(side), raiders });
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const d = sim.player.dmg;
  d.hull = d.hullMax = 5000;
  d.regenTimer = Infinity;
  return sim;
}

/** An enemy of `role` `dist` ahead of the player (and `side` to its right), at rest. */
const ahead = (sim, role, dist, side = 0) => placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -dist)), dist, side);

/** A player bolt of `damage` dropping straight onto `e`. */
const dropOn = (sim, e, damage) => sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 8, 0)), vel: new Vector3(0, -600, 0), damage, owner: 'player', life: 0.1, radius: 0.6 });
const health = (e) => e.dmg.shield + e.dmg.hull;

test("an Aegis spawns on the Compact's side whoever the sector's raiders are, in the Compact's look and lean, its ring mounted", () => {
  for (const raiders of ['hegemony', 'rogue', 'compact']) {
    const sim = field({ raiders }), a = ahead(sim, 'aegis', 300);
    assert.equal(a.side, 'compact', raiders);
    assert.equal(a.plan.design, 'compact-aegis');
    assert.equal(a.palette.body, pickSidePalette(createRng(a.look), 'compact', 'aegis').body, "the Compact's paint");
    const tough = sim.difficulty.hull, lean = leanRole('compact', ROLE_STATS.aegis);
    assert.ok(Math.abs(a.dmg.hullMax - lean.hull * tough) < 1e-9 && Math.abs(a.dmg.shieldMax - lean.shield * tough) < 1e-9, "the Compact's lean");
    assert.deepEqual(a.parts.map((p) => [p.role, p.alive, p.side]), [['aegisring', true, 'compact']]);
  }
});

test("its ring wards its side's ships within its reach: they take a tenth of the damage while the Aegis lives, unstunned, and its ring stands", () => {
  const sim = field();
  const a = ahead(sim, 'aegis', 400), near = ahead(sim, 'dart', 400, 100), far = ahead(sim, 'dart', 400, 200), creature = ahead(sim, 'leech', 400, -60);
  for (const e of [near, far, creature]) e.stun = 100;
  const spots = [[a, 0], [near, 100], [far, 200], [creature, -60]];
  const hold = () => { for (const [e, x] of spots) placeAhead(sim, e, 400, x); return controls(sim); };
  const events = run(sim, 0.1, hold);
  assert.deepEqual([near.wardedBy, near.wardTakes], [a.id, 0.1]);
  assert.equal(far.wardedBy, null, 'beyond its reach');
  assert.equal(creature.wardedBy, null, 'not a Compact ship');
  assert.equal(a.wardedBy, null, 'it wards the others, not itself');
  assert.ok(events.some((e) => e.type === 'ward' && e.id === a.id), 'it says so');
  const before = health(near);
  dropOn(sim, near, 20);
  run(sim, DT * 2, hold);
  assert.ok(Math.abs(before - health(near) - 2) < 1e-6, `it took ${before - health(near)}`);
  a.stun = 1;
  run(sim, DT, hold);
  assert.equal(near.wardedBy, null, 'a stunned Aegis wards nothing');
  a.stun = 0;
  run(sim, DT, hold);
  assert.equal(near.wardedBy, a.id);
  const [ring] = a.parts;
  dropOn(sim, ring, 1e6);
  run(sim, DT * 2, hold);
  assert.equal(ring.alive, false, 'its ring is shot down');
  assert.ok(a.alive, 'the Aegis lives on');
  assert.equal(near.wardedBy, null, 'with its ring down it wards nothing');
});

test('its ring is not warded by the Aegis it shelters others for: a shot at it lands in full', () => {
  const sim = field();
  const a = ahead(sim, 'aegis', 400);
  const [ring] = a.parts;
  const hold = () => { placeAhead(sim, a, 400); return controls(sim); };
  run(sim, 0.1, hold);
  assert.deepEqual([ring.wardedBy, ring.wardTakes], [null, 1]);
  const before = health(ring);
  dropOn(sim, ring, 20);
  run(sim, DT * 2, hold);
  assert.ok(Math.abs(before - health(ring) - 20) < 1e-6, `it took ${before - health(ring)}`);
});

test('a warder wards no other warder: an Aegis and a shield drone side by side each stand bare', () => {
  const sim = field();
  const a = ahead(sim, 'aegis', 400), d = ahead(sim, 'shielder', 400, 30), dart = ahead(sim, 'dart', 400, 50);
  dart.stun = 100;
  run(sim, 0.1, () => { placeAhead(sim, a, 400); placeAhead(sim, d, 400, 30); placeAhead(sim, dart, 400, 50); return controls(sim); });
  assert.equal(a.wardedBy, null, 'the drone wards not the Aegis');
  assert.equal(d.wardedBy, null, 'the Aegis wards not the drone');
  assert.notEqual(dart.wardedBy, null, 'the dart beside them is warded');
});

test("an Aegis of your own side never aims its lance at you", () => {
  const sim = field({ side: 'compact', raiders: 'hegemony' });
  const a = ahead(sim, 'aegis', 300);
  a.ai.timer = 0;
  run(sim, 1, () => { placeAhead(sim, a, 300); return controls(sim); });
  assert.equal(a.ai.mode, 'move');
});

test('a shield drone wards as before: a quarter, within 70', () => {
  const sim = field();
  const d = ahead(sim, 'shielder', 400), near = ahead(sim, 'dart', 400, 60);
  near.stun = 100;
  run(sim, 0.1, () => { placeAhead(sim, d, 400); placeAhead(sim, near, 400, 60); return controls(sim); });
  assert.deepEqual([near.wardedBy, near.wardTakes], [d.id, WARD_FACTOR]);
  assert.equal(ROLE_STATS.shielder.ward.radius, WARD_RADIUS);
  assert.equal(ROLE_STATS.shielder.ward.takes, WARD_FACTOR);
});

test('it charges its lance at you, telegraphed, and the beam along its spine hurts you its damage', () => {
  const sim = field();
  const a = ahead(sim, 'aegis', 300);
  a.ai.timer = 0;
  const lance = ROLE_STATS.aegis.lance;
  let cueAt = null, beamAt = null;
  const before = health(sim.player);
  for (let i = 0; i < Math.round((lance.aim + 0.5) / DT); i++) {
    placeAhead(sim, a, 300);
    sim.step(DT, controls(sim));
    const ev = sim.drainEvents();
    if (cueAt === null && ev.some((e) => e.type === 'snipe' && e.id === a.id)) cueAt = sim.time;
    if (beamAt === null && ev.some((e) => e.type === 'beam' && e.owner === 'enemy')) beamAt = sim.time;
  }
  assert.ok(cueAt !== null && beamAt !== null, 'cued, then fired');
  assert.ok(Math.abs(beamAt - cueAt - lance.aim) < 0.05, `fired ${(beamAt - cueAt).toFixed(2)} s after its cue`);
  const lost = before - health(sim.player);
  assert.ok(Math.abs(lost - lance.damage * sim.difficulty.damage) < 1e-6, `it hurt you ${lost}`);
});

test('a stun loses its charge', () => {
  const sim = field();
  const a = ahead(sim, 'aegis', 300);
  a.ai.timer = 0;
  run(sim, 1, () => { placeAhead(sim, a, 300); return controls(sim); });
  assert.equal(a.ai.mode, 'aim');
  a.stun = 0.5;
  run(sim, DT, () => controls(sim));
  assert.deepEqual([a.ai.mode, a.ai.charge], ['move', 0]);
});

test("a sector's waves hold Aegises only where the Compact flies them, and each spawns the Compact's", () => {
  const holds = (territory) => {
    let n = 0;
    // 120 seeds: on a border with the Hegemony about one sector in ten brings one, so 40 can bring none.
    for (let seed = 1; seed <= 120; seed++) {
      const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), sector: { number: 10, boss: 'carrier', hull: null, score: 0, slot: 0, territory } });
      n += sim.waves.flat().filter((g) => g.role === 'aegis' && g.side === 'compact').length;
    }
    return n;
  };
  assert.ok(holds(held(['compact'])) > 0, 'the Compact sends them');
  assert.ok(holds(held(['hegemony', 'compact'], 'border')) > 0, 'on a border with the Compact too');
  assert.equal(holds(held(['hegemony'])), 0);
  assert.equal(holds(null), 0, 'no territory: the rogues, who fly none');
});

// ---- The Encounters tab, its show, the HUD and the lines ----

test("its Encounters entry: a Ship met in the Compact's raids from sector 8, its ward a tenth, its ring a part", () => {
  const f = encounterFacts('aegis');
  assert.equal(f.section, 'Ships');
  assert.equal(f.name, 'Aegis');
  assert.match(f.description, /a tenth of the damage/);
  assert.equal(f.found.from, OWN_ROLES.aegis.from);
  assert.deepEqual(f.found.places, ['Only in Compact raids, rarely', 'Every environment']);
  assert.deepEqual(f.parts.map((p) => [p.role, p.name]), [['aegisring', 'Shield ring']]);
  assert.equal(f.points, 350);
  assert.equal(f.elite, null, 'no kit: never an elite');
  const variants = encounterVariants('aegis', { aegis: 3 }, 'compact');
  assert.ok(variants.length >= 1 && variants.every((v) => !v.elite && / ring$/.test(v.label)), variants.map((v) => v.label).join(', '));
});

test('its show stages it with a dart pack to shelter, all hostile to the stand-in whatever side it flies, and the darts warded', () => {
  for (const side of [null, 'compact', 'hegemony']) {
    const ship = { ...BASE_SHIP, side };
    const show = stageShow({ id: 'aegis', variant: encounterVariants('aegis', {}, 'compact')[0], ship, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    const ships = show.staged.ships, a = ships.find((e) => e.role === 'aegis'), darts = ships.filter((e) => e.role === 'dart');
    assert.equal(darts.length, 3, `${side}: its dart pack`);
    for (const e of [a, ...darts]) assert.ok(hostile(e.side, show.sim.player.side), `${side}: the ${e.role} fights the stand-in`);
    for (let i = 0; i < 10; i++) show.step(DT);
    assert.ok(darts.some((d) => d.wardedBy === a.id), `${side}: it shelters the darts`);
  }
});

test("the HUD warns of its aim as of a sniper's, and a warded target names what wards it", () => {
  const sim = field();
  const a = ahead(sim, 'aegis', 300), d = ahead(sim, 'dart', 300, 60);
  assert.equal(dangerous(a), false);
  a.ai.mode = 'aim';
  assert.equal(dangerous(a), true, 'aiming');
  assert.equal(wardLine(d, sim), '');
  d.wardedBy = a.id;
  assert.equal(wardLine(d, sim), 'WARDED · AEGIS');
  const drone = ahead(sim, 'shielder', 300, -60);
  d.wardedBy = drone.id;
  assert.equal(wardLine(d, sim), 'WARDED · SHIELD DRONE');
  drone.alive = false;
  assert.equal(wardLine(d, sim), '', 'a dead warder wards nothing');
  assert.equal(wardLine(null, sim), '');
});

test('an aiming Aegis draws its aim line from its muzzle along its aim, to its reach', () => {
  const sim = field();
  const a = ahead(sim, 'aegis', 300);
  const drawn = [];
  const sink = { add: (from, to, color, width) => drawn.push({ from: from.clone(), to: to.clone(), color: color.clone(), width }) };
  raiderLines(sink, sim, (s) => s.flight, 0);
  assert.equal(drawn.length, 0);
  a.ai.mode = 'aim';
  a.ai.charge = 0.5;
  a.ai.aim.set(0, 0, 1);
  a.ai.reach = 250;
  raiderLines(sink, sim, (s) => s.flight, 0);
  assert.equal(drawn.length, 1);
  assert.ok(Math.abs(drawn[0].from.distanceTo(drawn[0].to) - 250) < 1e-6);
});
