// The Reaver (docs/superpowers/specs/2026-11-26-sides-design.md §2, side-unique roles): the rogues' own frigate. It
// strips wrecks, each bolting a breakable plate onto its hull; it fights with one stolen turret whose kind is the last
// wreck's side's; two rogue fighters escort it and break off after whoever hurts it; it never runs; and it carries a
// big bounty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createHulk, wreckClass } from '../src/sim/wreck.js';
import { QUARRY_ROLES, REAVER_RANGE, REAVER_SIDE, ROLE_STATS } from '../src/sim/ai.js';
import { OWN_SIDE, ROGUE_BOUNTY, ROGUE_RINGS, ownSide } from '../src/sim/sides.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { SIDE_ROLES, planRole, planSideShip } from '../src/gen/sidekits.js';
import { createRng } from '../src/core/rng.js';
import { TYPE_COLORS, typeColor } from '../src/gen/palettes.js';
import { bountyFor } from '../src/sim/twists.js';
import { environmentOf } from '../src/gen/scene.js';
import { OPEN_RAID_ODDS, RAID_ODDS, REAVER_FROM, REAVER_ODDS, REAVER_OPEN_ODDS, createRun, planWaves, sectorOptions } from '../src/sim/run.js';
import { EVENT_TYPES, POINTS, createSim } from '../src/sim/world.js';
import { DT, arena, controls, run } from './simkit.js';

const STATS = ROLE_STATS.reaver;

/** A quiet arena with the player held at the origin, facing -Z. */
function quiet() {
  const sim = arena();
  sim.player.flight.position.set(0, 0, 0);
  return sim;
}

/** Step `seconds` with the player held still at `at`; every event. */
function steps(sim, seconds, at = new Vector3(), each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each(i);
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test("the Reaver's numbers: an armoured frigate, 110 hull and 20 shield, 400 points, its turret's reach and its station", () => {
  assert.deepEqual([STATS.class, STATS.hull, STATS.shield, STATS.fireInterval], ['armoured', 110, 20, 0.4]);
  assert.equal(POINTS.reaver, 400);
  assert.deepEqual(STATS.strip, { range: 900, reach: 10, time: 3, left: 0.5 });
  assert.deepEqual(STATS.plating, { into: 'scrap', most: 4, cover: 0.1 });
  assert.ok(Object.isFrozen(STATS.strip) && Object.isFrozen(STATS.plating));
  assert.deepEqual([REAVER_RANGE, REAVER_SIDE], [450, 260]);
  assert.deepEqual(ROLE_RADIUS.reaver, [5, 5.8]);
  assert.equal(wreckClass({ role: 'reaver', plan: { role: 'reaver' } }, true), 'big', 'a frigate: it leaves a wreck of its own');
  assert.ok(QUARRY_ROLES.includes('reaver'), 'it goes for the nearest hostile ship, any side');
  assert.equal(typeColor('reaver'), TYPE_COLORS.red, 'it shoots bolts');
});

test('its hit boxes do not make it a boss: it breaks no rock it meets, and is pushed out of a wreck as a gunboat is', () => {
  for (const role of ['reaver', 'gunboat']) {
    const sim = quiet();
    const e = sim.spawnEnemy(role, new Vector3(0, 0, -600), undefined, 3);
    const rock = sim.asteroids.filter((a) => a.alive && !a.satellite && a.hp !== Infinity).sort((a, b) => a.radius - b.radius)[0];
    rock.pos.copy(e.flight.position).add(new Vector3(0, 0, -e.radius));
    const w = sim.addWreck(e.flight.position.clone(), 8, 'rogue'); // (it files the moved rock in the field's grid too)
    steps(sim, 0.2);
    assert.ok(rock.alive, `${role}: the rock it met stands`);
    assert.ok(e.flight.position.distanceTo(w.pos) >= w.radius + e.radius * 0.9, `${role}: pushed out of the wreck, ${e.flight.position.distanceTo(w.pos).toFixed(1)} from its centre`);
  }
});

test('its scrap plate: an armoured part of 50 hull and no shield, 50 points', () => {
  assert.deepEqual([ROLE_STATS.scrap.class, ROLE_STATS.scrap.hull, ROLE_STATS.scrap.shield, ROLE_STATS.scrap.fireInterval], ['armoured', 50, 0, Infinity]);
  assert.equal(POINTS.scrap, 50);
  assert.deepEqual(ROLE_RADIUS.scrap, [1.4, 1.7]);
});

test('its bounty: three rings, more than an elite rogue and as many as the ace; 160 credits, between an elite and the ace', () => {
  assert.equal(ROGUE_RINGS.reaver, 3);
  assert.ok(ROGUE_RINGS.reaver > ROGUE_RINGS.elite && ROGUE_RINGS.reaver <= ROGUE_RINGS.ace);
  assert.equal(ROGUE_BOUNTY.reaver, 160);
  assert.ok(ROGUE_BOUNTY.reaver > ROGUE_BOUNTY.elite && ROGUE_BOUNTY.reaver < bountyFor(1), 'under even sector 1\'s ace');
});

const SHAPES = new Set(['box', 'cone', 'cylinder', 'sphere', 'chamfer', 'plate', 'ring', 'disc']);
const MATERIALS = new Set(['body', 'accent', 'dark', 'patch', 'scrap', 'glow', 'heat', 'engine', 'mark']);
const reavers = (n) => Array.from({ length: n }, (_, seed) => [planSideShip(createRng(seed), 'reaver', 'rogue', { bounty: ROGUE_RINGS.reaver }), `reaver ${seed}`]);
/** Whether `x` has a twin at -x in `parts`. */
const twinned = (x, parts) => parts.some((y) => y !== x && y.kind === x.kind && y.shape === x.shape && Math.abs(y.pos[0] + x.pos[0]) < 1e-9
  && Math.abs(y.pos[1] - x.pos[1]) < 1e-9 && Math.abs(y.pos[2] - x.pos[2]) < 1e-9);

test('only the rogues build a Reaver: a side of its own, not a shared role; planRole plans it as they do', () => {
  assert.deepEqual([OWN_SIDE.reaver, ownSide('reaver')], ['rogue', 'rogue']);
  assert.ok(!SIDE_ROLES.has('reaver'));
  for (const side of ['compact', 'hegemony']) assert.throws(() => planSideShip(createRng(1), 'reaver', side), /the rogue alone builds/);
  assert.deepEqual(planRole(createRng(4), 'reaver'), planSideShip(createRng(4), 'reaver', 'rogue', { bounty: ROGUE_RINGS.reaver }), 'with its three rings');
  assert.deepEqual(planRole(createRng(4), 'dart'), planShip(createRng(4), 'dart'), 'any other role its own design');
});

test("the Reaver's look: a sound Compact airframe, its shield ring broken off, Hegemony collars bolted on, black and yellow, three red rings", () => {
  for (const [p, at] of reavers(15)) {
    assert.equal(p.design, 'rogue-reaver', at);
    const [lo, hi] = ROLE_RADIUS.reaver;
    assert.ok(p.radius >= lo && p.radius <= hi, `${at}: radius ${p.radius}`);
    for (const x of p.parts) {
      assert.ok(Math.hypot(...x.pos) + Math.max(...x.size) / 2 <= p.radius + 1e-9, `${at}: its ${x.kind} reaches past its radius`);
      assert.ok(SHAPES.has(x.shape) && MATERIALS.has(x.material), `${at}: ${x.shape} in ${x.material}`);
      if (x.mirror) assert.ok(x.pos[0] > 0, `${at}: a mirrored ${x.kind} at x=${x.pos[0]}`);
    }
    const frame = p.parts.filter((x) => x.material !== 'patch' && !(x.material === 'scrap' && x.kind === 'patch'));
    for (const x of frame) if (!x.mirror) assert.ok(Math.abs(x.pos[0]) < 1e-9 || twinned(x, frame), `${at}: a one-sided ${x.kind} at x=${x.pos[0]}`);
    for (const k of ['nose', 'stripe', 'bridge']) assert.ok(p.parts.some((x) => x.kind === k), `${at}: a Compact ${k}`);
    assert.ok(p.parts.some((x) => x.kind === 'nozzle' && x.shape === 'disc' && x.material === 'engine'), `${at}: Compact nacelles`);
    assert.ok(!p.parts.some((x) => ['prong', 'deck', 'armour'].includes(x.kind)), `${at}: no Hegemony airframe`);
    assert.ok(!p.parts.some((x) => x.shape === 'ring' && x.kind === 'emitter'), `${at}: its shield ring broken off`);
    assert.equal(p.parts.filter((x) => x.kind === 'stub').length, 1, `${at}: the stubs where it stood (a mirrored pair)`);
    assert.equal(p.parts.filter((x) => x.kind === 'collar' && x.material === 'scrap' && x.pos[0] === 0).length, 2, `${at}: two Hegemony collars`);
    assert.equal(p.parts.filter((x) => x.material === 'mark' && x.shape === 'ring').length, ROGUE_RINGS.reaver, `${at}: its bounty's rings`);
    assert.ok(p.parts.some((x) => x.material === 'patch') && p.parts.some((x) => x.kind === 'patch' && x.material === 'scrap'), `${at}: a rogue's patching`);
    assert.equal(p.pivots.length, 1, `${at}: one stolen turret`);
    assert.deepEqual(p.pivots[0].guns, [0, 1], `${at}: twin barrels on it`);
    assert.equal(p.guns.length, 2, at);
    assert.ok(p.pivots[0].at[1] > 0, `${at}: on its back`);
    assert.ok(p.parts.some((x) => x.kind === 'eye' && x.material === 'glow'), `${at}: an eye`);
    assert.ok(p.boxes?.length > 0, `${at}: hit as its airframe's boxes`);
  }
});

test('its plate slots: two mirrored pairs on its flanks, each facing out of it, filled port and starboard by turns', () => {
  for (const [p, at] of reavers(10)) {
    assert.equal(p.slots.length, ROLE_STATS.reaver.plating.most, at);
    assert.equal(p.mounts, undefined, `${at}: it hosts nothing as it spawns`);
    for (let k = 0; k < p.slots.length; k += 2) {
      const [a, b] = [p.slots[k], p.slots[k + 1]];
      assert.ok(a.kind === 'scrap' && b.kind === 'scrap', at);
      assert.ok(Math.abs(a.pos[0] + b.pos[0]) < 1e-9 && a.pos[0] > 0 && a.pos[1] === b.pos[1] && a.pos[2] === b.pos[2], `${at}: pair ${k / 2} mirrored`);
      assert.deepEqual([a.normal, b.normal], [[1, 0, 0], [-1, 0, 0]], at);
    }
  }
  const plate = planShip(createRng(1), 'scrap');
  assert.ok(plate.parts.some((x) => x.material === 'scrap'), 'a slab of Hegemony graphite');
});

test("a wreck's hulks carry the dead ship's side, whole and unstripped: the hook the Bloom's waking reads", () => {
  const sim = quiet();
  sim.spawnEnemy('frigate', new Vector3(0, 0, -400), undefined, 7, { side: 'hegemony' });
  sim.killAllEnemies();
  assert.ok(sim.wreckHulks.length > 0, 'a frigate leaves hulks');
  for (const h of sim.wreckHulks) assert.deepEqual([h.side, h.stripped, h.left], ['hegemony', false, 1]);
});

test('a hulk is one record: createHulk, its sphere its base times what is left of it, shrinking at its fade', () => {
  const h = createHulk({ pos: new Vector3(1, 2, 3), vel: new Vector3(), radius: 10, life: 20, side: 'compact' });
  assert.deepEqual([h.radius, h.base, h.life, h.side, h.stripped, h.left, h.alive, h.hp], [10, 10, 20, 'compact', false, 1, true, Infinity]);
  const sim = quiet();
  const w = sim.addWreck(new Vector3(0, 0, -300), 10, 'compact');
  w.left = 0.5;
  steps(sim, DT);
  assert.ok(Math.abs(w.radius - 5) < 1e-9, `half left: half its sphere (${w.radius})`);
});

/** A Reaver of look `look` spawned at `at` (with `group`, as its group: its escorts with it), facing the player. */
function reaverAt(sim, at, look = 3, group = false) {
  if (group) return sim.spawnGroup('reaver', at, 1, undefined, look);
  return sim.spawnEnemy('reaver', at, undefined, look);
}
const platesOf = (r) => (r.parts ?? []).filter((p) => p.alive && p.role === 'scrap');
/** A bolt of `damage` dropped onto `ship` from straight above, by `owner` (with `more`: its side, kind, source). */
const drop = (sim, ship, damage, owner = 'player', more = {}) => sim.projectiles.spawn({
  pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0)), vel: new Vector3(0, -600, 0), damage, owner, life: 1, radius: 0.6, ...more,
});
/** The kinds of the bolts `ship` has in flight, into `into`. */
const firedBy = (sim, ship, into) => sim.projectiles.forEachActive((b) => { if (b.source === ship.id) into.push(b.damageKind); });

test('a Reaver flies to the nearest wreck, strips it over its time to half of it, and bolts a scrap plate on', () => {
  const sim = quiet();
  const w = sim.addWreck(new Vector3(0, 0, -700), 8, 'hegemony');
  const r = reaverAt(sim, new Vector3(0, 0, -800));
  assert.equal(r.side, 'rogue', 'only the rogues fly one');
  const events = steps(sim, 12);
  assert.equal(w.stripped, true, 'stripped');
  assert.equal(w.left, STATS.strip.left, 'half of it left: the husk drifts on');
  assert.ok(w.alive, 'used up, not gone');
  assert.equal(platesOf(r).length, 1, 'one plate');
  assert.equal(r.stolen, 'kinetic', "its turret's kind the Hegemony wreck's");
  const ev = events.find((e) => e.type === 'stripped');
  assert.ok(ev && ev.id === r.id && ev.kind === 'kinetic' && ev.plates === 1, 'a stripped event');
});

test('stripping takes its time, and only within its reach of the wreck', () => {
  const sim = quiet();
  const w = sim.addWreck(new Vector3(0, 0, -700), 8, 'compact');
  const r = reaverAt(sim, new Vector3(0, 0, -800));
  let start = null, end = null;
  steps(sim, 12, undefined, () => {
    const near = r.flight.position.distanceTo(w.pos) <= w.radius + r.radius + STATS.strip.reach;
    if (near && start === null) start = sim.time;
    if (start === null) assert.equal(w.left, 1, 'nothing comes off it from afar');
    if (w.stripped && end === null) end = sim.time;
  });
  assert.ok(start !== null && end !== null, 'it reached the wreck and stripped it');
  assert.ok(end - start >= STATS.strip.time - 1e-6, `over its time (${(end - start).toFixed(2)} s)`);
  assert.equal(r.stolen, 'energy', "a Compact wreck's energy");
});

test('it strips every wreck in range up to its four plates, and no more; the plates fill its slots in order', () => {
  const sim = quiet();
  const r = reaverAt(sim, new Vector3(0, 0, -700));
  const wrecks = [];
  for (let i = 0; i < STATS.plating.most + 1; i++) { // a wreck by it at a time: a wreck lasts only so long
    wrecks.push(sim.addWreck(r.flight.position.clone().add(new Vector3(0, 0, -60)), 6, 'compact'));
    steps(sim, 12);
  }
  assert.equal(platesOf(r).length, STATS.plating.most);
  assert.equal(wrecks.filter((w) => w.stripped).length, STATS.plating.most, 'the fifth left whole');
  assert.equal(r.ai.wreck, null, 'full: it strips no more');
  platesOf(r).forEach((p, i) => assert.deepEqual(p.mount.offset.toArray(), r.plan.slots[i].pos, `plate ${i} in slot ${i}`));
});

test("it leaves alone the Bloom's wrecks (flesh), stripped ones and ones out of its range", () => {
  const sim = quiet();
  const flesh = sim.addWreck(new Vector3(0, 0, -650), 6, 'bloom');
  const done = sim.addWreck(new Vector3(40, 0, -650), 6, 'hegemony');
  done.stripped = true;
  const far = sim.addWreck(new Vector3(0, 0, -800 - STATS.strip.range - 50), 6, 'hegemony');
  const r = reaverAt(sim, new Vector3(0, 0, -800));
  steps(sim, 15);
  assert.equal(platesOf(r).length, 0);
  assert.ok(!flesh.stripped && !far.stripped);
  assert.equal(r.ai.wreck, null, 'no wreck to strip');
});

test('a standing plate cuts every hit on it by its cover; a plate shot off scores but pays no bounty, and it strips again', () => {
  const plated = (plates) => {
    const sim = quiet();
    for (let i = 0; i < plates; i++) sim.addWreck(new Vector3(i * 50 - 25, 0, -700), 6, 'compact');
    const r = reaverAt(sim, new Vector3(0, 0, -720));
    steps(sim, 12 * plates);
    return { sim, r };
  };
  const taken = ({ sim, r }) => {
    const before = r.dmg.hull + r.dmg.shield;
    drop(sim, r, 10);
    steps(sim, DT * 3);
    return before - (r.dmg.hull + r.dmg.shield);
  };
  const bare = taken(plated(0)), two = plated(2);
  assert.equal(platesOf(two.r).length, 2);
  assert.ok(bare > 0);
  assert.ok(Math.abs(taken(two) / bare - (1 - 2 * STATS.plating.cover)) < 1e-6, 'two plates: 0.8 of it');
  const { sim, r } = plated(1);
  const [plate] = platesOf(r);
  const out = plate.mount.up.clone(); // from off its face, straight in
  sim.projectiles.spawn({ pos: plate.flight.position.clone().addScaledVector(out, 6), vel: out.multiplyScalar(-600), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const events = steps(sim, DT * 3);
  assert.ok(!plate.alive, 'it breaks');
  assert.ok(r.alive, 'it took the shot from off its side, not the hull: the Reaver is hit as its airframe');
  assert.ok(events.some((e) => e.type === 'kill' && e.role === 'scrap'), 'a kill');
  assert.ok(!events.some((e) => e.type === 'bounty'), 'no bounty for a plate');
  sim.addWreck(r.flight.position.clone().add(new Vector3(0, 0, -80)), 6, 'hegemony');
  steps(sim, 15);
  assert.equal(platesOf(r).length, 1, 'a wreck in range: it bolts another on');
  assert.equal(platesOf(r)[0].mount.offset.toArray().join(), r.plan.slots[0].pos.join(), 'into the slot shot clear');
});

test('its stolen turret: one kind drawn from its look, energy or kinetic, its bolts that kind, at its quarry in range', () => {
  const kinds = new Set();
  for (let look = 0; look < 12; look++) kinds.add(reaverAt(quiet(), new Vector3(0, 0, -400), look).stolen);
  assert.deepEqual([...kinds].sort(), ['energy', 'kinetic']);
  const sim = quiet();
  const r = reaverAt(sim, new Vector3(0, 0, -350));
  const fired = [];
  steps(sim, 8, undefined, () => firedBy(sim, r, fired));
  assert.ok(fired.length > 0, 'it fires on you');
  assert.deepEqual([...new Set(fired)], [r.stolen], 'its stolen kind');
});

test('it never flees: hurt to its last hull it still holds its station on you and fires', () => {
  const sim = quiet();
  const r = reaverAt(sim, new Vector3(0, 0, -600));
  r.dmg.shield = 0;
  r.dmg.hull = 1;
  const fired = [];
  let far = 0;
  steps(sim, 20, undefined, (i) => {
    if (i > 600) far = Math.max(far, r.flight.position.length());
    firedBy(sim, r, fired);
  });
  assert.ok(r.alive && fired.length > 0, 'it fights on');
  assert.ok(far < REAVER_SIDE + 200, `it stays by you (${far.toFixed(0)})`);
});

test('two rogue fighters escort it, flying on its flanks, and break off after whoever hurts it', () => {
  const sim = quiet();
  const group = reaverAt(sim, new Vector3(0, 0, -600), 3, true);
  assert.equal(group.length, 3, 'a Reaver and two escorts');
  const [r, ...escorts] = group;
  assert.equal(r.role, 'reaver');
  for (const e of escorts) assert.deepEqual([e.role, e.side, e.ai.guard], ['dart', 'rogue', r]);
  assert.deepEqual(r.escorts, escorts);
  assert.deepEqual(escorts.map((e) => e.ai.flank).sort(), [-1, 1]);
  steps(sim, 6);
  for (const e of escorts) assert.ok(e.flight.position.distanceTo(r.flight.position) < 80, `on its flank (${e.flight.position.distanceTo(r.flight.position).toFixed(0)})`);
  const rival = sim.spawnEnemy('dart', r.flight.position.clone().add(new Vector3(0, 60, 0)), undefined, 9, { side: 'hegemony' });
  drop(sim, r, 5, 'enemy', { damageKind: 'kinetic', source: rival.id, side: 'hegemony' });
  steps(sim, DT * 3);
  for (const e of escorts) {
    assert.equal(e.ai.guard, null, 'broken off');
    assert.equal(e.ai.quarry, rival, 'after whoever hurt it');
    assert.equal(e.ai.quarryT, Infinity, 'held on it while it lives');
  }
});

test('a plate is its armour: shooting one off brings the escorts after you; and down with plates on, they fall with it', () => {
  const sim = quiet();
  sim.addWreck(new Vector3(-25, 0, -700), 6, 'compact');
  const [r, ...escorts] = reaverAt(sim, new Vector3(0, 0, -720), 3, true);
  steps(sim, 12);
  const [plate] = platesOf(r);
  assert.ok(plate, 'a plate on');
  assert.ok(escorts.every((e) => e.ai.guard === r), 'still guarding');
  const out = plate.mount.up.clone();
  sim.projectiles.spawn({ pos: plate.flight.position.clone().addScaledVector(out, 6), vel: out.multiplyScalar(-600), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  steps(sim, DT * 3);
  assert.ok(r.dmg.hull === r.dmg.hullMax && r.dmg.shield === r.dmg.shieldMax, 'the hit was the plate\'s');
  for (const e of escorts) assert.deepEqual([e.ai.guard, e.ai.quarry], [null, sim.player], 'after you');
  drop(sim, r, 1e6);
  const events = steps(sim, DT * 3);
  assert.ok(!r.alive && !plate.alive, 'its plates go down with it');
  assert.deepEqual(events.filter((e) => e.type === 'bounty').map((e) => e.credits), [ROGUE_BOUNTY.reaver], 'one bounty, the Reaver\'s');
  assert.ok(!events.some((e) => e.type === 'kill' && e.role === 'scrap'), 'a plate it falls with scores nothing');
});

test('an escort breaks off after you as well; with its Reaver down it flies as any dart', () => {
  const sim = quiet();
  const [r, a, b] = reaverAt(sim, new Vector3(0, 0, -600), 3, true);
  drop(sim, r, 5);
  steps(sim, DT * 3);
  assert.deepEqual([a.ai.guard, a.ai.quarry, b.ai.quarry], [null, sim.player, sim.player]);
  const other = quiet();
  const [r2, c] = reaverAt(other, new Vector3(0, 0, -600), 3, true);
  drop(other, r2, 1e6, 'enemy', { side: 'hegemony' });
  steps(other, DT * 4);
  assert.ok(!r2.alive);
  assert.equal(c.ai.guard, null, 'free once its Reaver is down');
});

test('its bounty: three rings worn, and 160 credits paid when you down it', () => {
  const sim = quiet();
  const r = reaverAt(sim, new Vector3(0, 0, -400));
  assert.equal(r.plan.parts.filter((x) => x.material === 'mark' && x.shape === 'ring').length, ROGUE_RINGS.reaver);
  drop(sim, r, 1e6);
  const events = steps(sim, DT * 3);
  assert.ok(!r.alive);
  assert.deepEqual(events.filter((e) => e.type === 'bounty').map((e) => e.credits), [ROGUE_BOUNTY.reaver]);
  assert.equal(sim.bounty, ROGUE_BOUNTY.reaver);
});

test("the warning as it jumps in: what it does and its bounty", async () => {
  const { reaverText } = await import('../src/ui/hud.js');
  assert.equal(reaverText({ credits: ROGUE_BOUNTY.reaver }), `REAVER · STRIPPING WRECKS · BOUNTY ${ROGUE_BOUNTY.reaver}`);
});

test('the Encounters tab: the Reaver among the Ships, beside the Aegis, its plate its part, found from REAVER_FROM with a raid', async () => {
  const { ENCOUNTER_SECTIONS, isEncounter } = await import('../src/sim/encounters.js');
  const { encounterFacts } = await import('../src/sim/encounterfacts.js');
  assert.deepEqual(ENCOUNTER_SECTIONS.find((s) => s.title === 'Ships')?.ids.slice(-3), ['aegis', 'reaver', 'tether']);
  assert.ok(isEncounter('reaver') && !isEncounter('scrap'));
  const f = encounterFacts('reaver');
  assert.deepEqual([f.name, f.section, f.hull, f.shield, f.points, f.color], ['Reaver', 'Ships', 110, 20, 400, TYPE_COLORS.red]);
  assert.equal(f.found.from, REAVER_FROM);
  assert.ok(f.found.places.some((p) => /raid/i.test(p)));
  assert.deepEqual(f.parts.map((p) => p.role), ['scrap']);
  assert.ok(f.parts[0].name && f.parts[0].description);
  assert.ok(f.description && f.tip);
});

test('no elite variant: a Reaver never flies kitted, so met or not its catalogue holds only its plain looks', async () => {
  const { encounterVariants } = await import('../src/sim/encountervariants.js');
  const met = encounterVariants('reaver', { reaver: 1 });
  assert.ok(met.length >= 1 && met.every((v) => !v.elite));
  assert.deepEqual(met, encounterVariants('reaver', {}));
  assert.ok(encounterVariants('dart', { dart: 1 }).some((v) => v.elite), 'a kitted role still has its elites');
});

test('the catalogue shows it staged with wrecks to strip, in its own rogue look', async () => {
  const { designLooks } = await import('../src/sim/encountervariants.js');
  const looks = designLooks('reaver');
  assert.ok(looks.length >= 1);
});

const RIVAL = { kind: 'rival', sides: ['hegemony'], wing: 0 };
const OPEN = { kind: 'open', sides: ['rogue'], wing: 0 };
/** Sector `s`'s waves from `seed`, as the world plans them, held by `territory` (`more` overriding the forks). */
const plan = (seed, s, territory, more = {}) => planWaves(createRng(seed).fork('waves'), s, environmentOf(seed), {
  eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'), territory,
  sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), reaverRng: createRng(seed).fork('reaver'), ...more,
});
const reaverIn = (waves) => waves.flat().filter((g) => g.role === 'reaver');

test("a Reaver is an event: from REAVER_FROM a rogue raid is a Reaver's at its odds (more in open space), it alone", () => {
  assert.ok(REAVER_FROM > 2 && REAVER_ODDS > 0 && REAVER_OPEN_ODDS > REAVER_ODDS && REAVER_OPEN_ODDS < 1);
  const N = 800;
  for (const [territory, raid, odds] of [[RIVAL, RAID_ODDS, REAVER_ODDS], [OPEN, OPEN_RAID_ODDS, REAVER_OPEN_ODDS]]) {
    let raids = 0, reavers = 0;
    for (let seed = 0; seed < N; seed++) {
      const waves = plan(seed, REAVER_FROM, territory);
      const raided = waves.flat().some((g) => g.raid);
      const r = reaverIn(waves);
      raids += raided;
      reavers += r.length;
      if (r.length) {
        assert.ok(raided, 'only with a raid');
        assert.deepEqual(r, [{ role: 'reaver', count: 1, side: 'rogue', raid: true }]);
        const mid = waves[Math.floor(waves.length / 2)];
        assert.deepEqual(mid.filter((g) => g.raid), r, 'the whole raid, in its middle wave: its escorts in place of the plain rogues');
      }
    }
    assert.ok(Math.abs(raids / N - raid) < 0.06, `${territory.kind}: raids ${raids / N}`);
    assert.ok(Math.abs(reavers / raids - odds) < 0.08, `${territory.kind}: a Reaver in ${(reavers / raids).toFixed(2)} of its raids`);
  }
  for (let seed = 0; seed < 200; seed++) assert.equal(reaverIn(plan(seed, REAVER_FROM - 1, OPEN)).length, 0, 'never before REAVER_FROM');
  for (let seed = 0; seed < 100; seed++) assert.equal(reaverIn(plan(seed, 12, null, { raidRng: null, sideRng: null, territory: null })).length, 0, 'never without a raid');
});

test("a Reaver's stream is its own: with it or without, every group but the raid's is as it was", () => {
  let changed = 0;
  for (let seed = 0; seed < 200; seed++) {
    const without = plan(seed, 12, OPEN, { reaverRng: null });
    const unraided = (waves) => waves.map((w) => w.filter((g) => !g.raid));
    const withIt = plan(seed, 12, OPEN);
    assert.deepEqual(unraided(withIt), unraided(without));
    assert.equal(reaverIn(without).length, 0);
    if (reaverIn(withIt).length) changed++;
    else assert.deepEqual(withIt, without, 'a raid with no Reaver as it was');
  }
  assert.ok(changed > 0);
});

test('in a sector the director brings it in with its escorts, jumping in, says so, and it holds its wave open', () => {
  let seed = 0, waves;
  do waves = plan(++seed, 9, OPEN); while (!reaverIn(waves).length);
  const sim = createSim(sectorOptions({ ...createRun(seed), sector: 9, twist: null, territory: OPEN, sectorSeed: seed }));
  sim.invincible = true;
  assert.deepEqual(sim.waves, waves, 'the world plans it on the same streams');
  assert.ok(EVENT_TYPES.includes('reaverArrive') && EVENT_TYPES.includes('stripped'));
  let reaver = null, escorts = [];
  const ev = run(sim, 400, () => {
    reaver ??= sim.enemies.find((e) => e.role === 'reaver') ?? null;
    if (reaver && !escorts.length) escorts = [...reaver.escorts];
    if (sim.phase === 'wave') sim.killAllEnemies(); // hurry the waves along, once each ship is seen
    return controls(sim);
  });
  assert.ok(reaver, 'it came');
  assert.equal(reaver.side, 'rogue');
  assert.equal(reaver.plan.parts.filter((x) => x.material === 'mark' && x.shape === 'ring').length, ROGUE_RINGS.reaver, 'in its own rings');
  assert.equal(escorts.length, 2);
  for (const e of [reaver, ...escorts]) {
    assert.ok(e.raid && e.wave !== null, 'of the raid, holding its wave');
    assert.ok(ev.some((x) => x.type === 'warpIn' && x.id === e.id), 'jumping in');
  }
  assert.equal(ev.filter((x) => x.type === 'reaverArrive').length, 1, 'one warning');
});
