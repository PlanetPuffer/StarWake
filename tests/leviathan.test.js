import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import {
  ARRIVE_TIME, JAWS_GAP, BOSS_DELAY, BREATHER, CLOUD_DPS, GLOB_BLAST, GLOB_DAMAGE, GLOB_AIR, GLOB_FAN, GLOB_GAP, GLOB_LIFE, GLOB_SPEED, MAX_GLOBS, createSim,
} from '../src/sim/world.js';
import { BOSS_ARMOR, BOSS_PHASES, GUARD_TEARS, SPACING, along, createTrail, follow, phaseOf } from '../src/sim/boss.js';
import { COIL_TURN, ROLE_STATS, WEAVE_WIDTH, SPIT_REACH, flightOf, leadCurve, leadTarget } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { CLING, CLOUD_STEP, GLOB_PUFF, WAKE_PUFF } from '../src/sim/cloud.js';
import { GATHER, LUNGE, clearRun, lungeTell } from '../src/sim/lunge.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';
import { pilot } from './bosskit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const total = (d) => d.hull + d.shield;
const BODY = ROLE_STATS.coil.contact; // its body segments hurt by contact

// ---------- the plan ----------

test('a leviathan plan is a serpent or an eel: a head with eyes and jaws, 12 body segments tapering to the tail, nodes on four of them', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'leviathan');
    designs.add(p.design);
    assert.ok(p.parts.some((x) => x.kind === 'jaw'), 'jaws');
    assert.ok(p.parts.filter((x) => x.kind === 'core').length >= 2, 'glowing eyes');
    assert.equal(p.guns.length, 0);
    assert.equal(p.body.length, 12);
    const sizes = p.body.map((b) => b.size);
    assert.ok(Math.abs(sizes[0] - 0.6) < 1e-9 && Math.abs(sizes[11] - 0.3) < 1e-9, `tapers ${sizes[0]} → ${sizes[11]}`);
    for (let i = 1; i < 12; i++) assert.ok(sizes[i] < sizes[i - 1], 'each segment smaller than the one before');
    assert.deepEqual(p.nodes, [2, 5, 8, 11]);
  }
  assert.deepEqual([...designs].sort(), ['eel', 'serpent']);
});

test('a body segment can be planned at a given radius', () => {
  const p = planShip(createRng(4), 'coil', 7.25);
  assert.equal(p.radius, 7.25);
  assert.ok(Math.max(...p.parts.map((x) => Math.hypot(...x.pos) + Math.max(...x.size) / 2)) <= 7.25 + 1e-9);
});

/** Its drawn reach: the farthest any part's bounding sphere comes from its centre. */
const reachOf = (p) => Math.max(...p.parts.map((x) => Math.hypot(...x.pos) + Math.max(...x.size) / 2));
const kinds = (p, kind) => p.parts.filter((x) => x.kind === kind).reduce((n, x) => n + (x.mirror ? 2 : 1), 0);

test('a leviathan stands half again its first size: its head 13.5–15, its segments still 0.6 to 0.3 of it, its nodes 3.3–4', () => {
  assert.deepEqual([ROLE_RADIUS.leviathan, ROLE_RADIUS.coil, ROLE_RADIUS.node], [[13.5, 15], [4, 9], [3.3, 4]]);
  for (const seed of [1, 5, 9]) {
    const { boss } = lairArena({ seed });
    assert.ok(boss.radius >= 13.5 && boss.radius <= 15, `seed ${seed}: a head of ${boss.radius}`);
    const coils = boss.parts.filter((p) => p.role === 'coil'), nodes = boss.parts.filter((p) => p.role === 'node');
    assert.ok(Math.abs(coils[0].radius - 0.6 * boss.radius) < 1e-9 && Math.abs(coils[11].radius - 0.3 * boss.radius) < 1e-9);
    for (const n of nodes) assert.ok(n.radius >= 3.3 && n.radius <= 4, `seed ${seed}: a node of ${n.radius}`);
  }
});

test("its fixed distances grew with it: the weave swings 90, the coil rings it 75 out (its head's gap kept), its bite reaches 4.5 past both", () => {
  assert.equal(WEAVE_WIDTH, 90);
  assert.equal(BOSS_PHASES.leviathan[2].range, 75);
  assert.deepEqual(BOSS_PHASES.leviathan.map((p) => p.range).slice(0, 2), [220, 200], "the weave's ranges keep their gap");
  assert.equal(JAWS_GAP, 4.5);
});

test("a leviathan's head has real anatomy: brows over its eyes, teeth in both jaws, plated jaws, scutes, a ridge, and its own neck", () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'leviathan'), at = `seed ${seed} (${p.design})`;
    designs.add(p.design);
    assert.ok(p.parts.length >= 24, `${at}: ${p.parts.length} parts (8 before its detail)`);
    assert.ok(reachOf(p) <= p.radius + 1e-9, `${at}: drawn inside its radius`);
    const hull = p.parts.find((x) => x.kind === 'hull');
    const was = p.design === 'serpent' ? 2.6 / (Math.hypot(0.25, 1.6) + 0.7) : 2.2 / (Math.hypot(0.2, 1.4) + 0.6); // its hull over its upper jaw's reach
    assert.ok(Math.abs(hull.size[2] / p.radius - was) < 1e-9, `${at}: its skull fills its radius as before (no detail past its jaws)`);
    assert.ok(kinds(p, 'brow') >= 2 && kinds(p, 'tooth') >= 16 && kinds(p, 'jawplate') >= 4, `${at}: brows, teeth, jaw plates`);
    const [a, b, c] = hull.size.map((v) => v / 2);
    for (const t of p.parts.filter((x) => x.kind === 'tooth')) {
      const [x, y, z] = t.pos;
      assert.ok((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2 > 1, `${at}: a tooth at ${t.pos.map((v) => v.toFixed(1))} is buried in its skull`);
    }
    assert.ok(kinds(p, 'scute') >= 6 && kinds(p, 'ridge') >= 2, `${at}: scutes and a ridge`);
    if (p.design === 'serpent') assert.ok(kinds(p, 'frill') >= 4 && kinds(p, 'gill') >= 6, `${at}: fins swept back from its neck, gill slits`);
    else assert.ok(kinds(p, 'frillspine') >= 12 && kinds(p, 'barbel') >= 4, `${at}: a fan of spines round its frill, barbels at its jaws`);
  }
  assert.deepEqual([...designs].sort(), ['eel', 'serpent']);
});

test("a body segment is detailed (a ridged one in scutes down its flanks, a banded one's ring studded and lit), lit along its belly, and keeps its back clear for a node", () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'coil', 6), at = `seed ${seed} (${p.design})`;
    designs.add(p.design);
    assert.ok(p.parts.length >= 10, `${at}: ${p.parts.length} parts (4 before its detail)`);
    if (p.design === 'ridged') assert.ok(kinds(p, 'scute') >= 12, `${at}: scutes down both flanks`);
    else assert.ok(kinds(p, 'stud') >= 4 && p.parts.filter((x) => x.kind === 'core').reduce((n, x) => n + (x.mirror ? 2 : 1), 0) >= 9, `${at}: its ring studded and lit`);
    assert.ok(p.parts.filter((x) => x.kind === 'core' && x.pos[1] < 0).length >= 3, `${at}: lights along its belly`);
    // Its detail sits inside its old reach, so its skin fills its radius as before: a ridged one's fins, a banded one's ring and belly lights.
    const hull = p.parts.find((x) => x.kind === 'hull');
    const was = p.design === 'ridged' ? 2 / (Math.hypot(0.95, 0.2) + 0.2) : 2 / (Math.hypot(0.85, 0.4) + 0.1);
    assert.ok(Math.abs(hull.size[0] / p.radius - was) < 1e-9, `${at}: its skin ${(hull.size[0] / p.radius).toFixed(3)} of its radius across, not ${was.toFixed(3)}`);
    for (const x of p.parts) {
      if (x.kind === 'hull' || x.kind === 'band') continue; // its skin, and a banded one's ring round it
      const [px, py, pz] = x.pos, off = Math.acos(Math.max(-1, Math.min(1, py / Math.hypot(px, py, pz))));
      assert.ok(off > (55 * Math.PI) / 180, `${at}: its ${x.kind} stands on its back, under a node`);
    }
  }
  assert.deepEqual([...designs].sort(), ['banded', 'ridged']);
});

test('a node is detailed: a bulb in petals of flesh, veined, on a root; or a cluster of lights on a mound', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'node'), at = `seed ${seed} (${p.design})`;
    designs.add(p.design);
    assert.ok(p.parts.length >= (p.design === 'bulb' ? 6 : 8), `${at}: ${p.parts.length} parts (${p.design === 'bulb' ? 2 : 4} before)`);
    assert.equal(kinds(p, 'root'), 1, `${at}: on a root`);
    if (p.design === 'bulb') assert.ok(kinds(p, 'petal') >= 6 && kinds(p, 'vein') >= 6, `${at}: petals and veins`);
    else assert.ok(p.parts.filter((x) => x.kind === 'core').length >= 6, `${at}: its lights`);
  }
  assert.deepEqual([...designs].sort(), ['bulb', 'cluster']);
});

test("a leviathan's detail draws nothing from its plan's stream: each look keeps its design, and the draw after it", () => {
  const before = { // at origin/main a194e1a: [design, the next draw]
    leviathan: [['serpent', 0.146202147938], ['serpent', 0.981050967472], ['serpent', 0.537955157459], ['serpent', 0.07492800965], ['serpent', 0.081841019914], ['eel', 0.623178822221], ['serpent', 0.202162700938], ['serpent', 0.699028705712]],
    coil: [['ridged', 0.223272027448], ['ridged', 0.52744703996], ['ridged', 0.285296055255], ['ridged', 0.456192192622], ['ridged', 0.221667900914], ['banded', 0.219763010275], ['ridged', 0.663171421504], ['ridged', 0.976907632779]],
    node: [['bulb', 0.146202147938], ['bulb', 0.981050967472], ['bulb', 0.537955157459], ['bulb', 0.07492800965], ['bulb', 0.081841019914], ['cluster', 0.623178822221], ['bulb', 0.202162700938], ['bulb', 0.699028705712]],
  };
  for (const role of ['leviathan', 'coil', 'node']) for (let seed = 0; seed < 8; seed++) {
    const r = createRng(seed), p = planShip(r, role, role === 'coil' ? 6 : null);
    assert.deepEqual([p.design, +r.next().toFixed(12)], before[role][seed], `${role} seed ${seed}`);
  }
});

// ---------- the trail ----------

test('a trail starts straight behind the head; a point along it is that far back, facing the head', () => {
  const flight = { position: new Vector3(10, 0, 0), quaternion: new Quaternion() }; // nose -Z, so the trail runs +Z
  const trail = createTrail(flight, 100);
  const p = new Vector3(), dir = new Vector3();
  along(trail, flight.position, 40, p, dir);
  assert.ok(p.distanceTo(new Vector3(10, 0, 40)) < 1e-9, `at ${p.toArray()}`);
  assert.ok(dir.distanceTo(new Vector3(0, 0, -1)) < 1e-9, 'facing the head');
});

test('the body follows the head\'s path: after the head flies a quarter circle, a point 40 back lies on that circle', () => {
  const flight = { position: new Vector3(0, 0, 0), quaternion: new Quaternion() };
  const trail = createTrail(flight, 100);
  const R = 100; // the head flies a circle of radius R round (R, 0, 0), starting at the origin heading -Z
  const head = new Vector3();
  for (let k = 1; k <= 400; k++) {
    const a = (k / 400) * (Math.PI / 2);
    head.set(R - R * Math.cos(a), 0, -R * Math.sin(a));
    follow(trail, head);
  }
  const p = new Vector3(), dir = new Vector3();
  along(trail, head, 40, p, dir);
  const a = Math.PI / 2 - 40 / R; // 40 back along the arc
  const expected = new Vector3(R - R * Math.cos(a), 0, -R * Math.sin(a));
  assert.ok(p.distanceTo(expected) < 2, `${p.toArray().map(Math.round)} vs ${expected.toArray().map(Math.round)}`);
});

// ---------- the fight ----------

/** A quiet arena with a leviathan 300 ahead of the player; the player is mortal, with a deep hull and no shield. */
function lairArena({ seed = 5, at = new Vector3(0, 0, -300) } = {}) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(at, 'leviathan'));
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  d.shield = d.shieldMax = 0;
  return { sim, boss };
}

test('a leviathan arrives with 12 segments laid behind its head, tapering, and a node riding on four of them', () => {
  const { sim, boss } = lairArena();
  const coils = boss.parts.filter((p) => p.role === 'coil'), nodes = boss.parts.filter((p) => p.role === 'node');
  assert.equal(coils.length, 12);
  assert.equal(nodes.length, 4);
  for (let i = 1; i < 12; i++) assert.ok(coils[i].radius < coils[i - 1].radius);
  assert.ok(Math.abs(coils[0].radius - 0.6 * boss.radius) < 1e-9);
  for (const [k, i] of [2, 5, 8, 11].entries()) {
    assert.ok(nodes[k].flight.position.distanceTo(coils[i].flight.position) < coils[i].radius * 1.5, `node ${k} rides segment ${i}`);
  }
  assert.equal(bossBar(sim).name, 'LEVIATHAN');
  assert.equal(bossBar(sim).armored, true);
});

test('as the leviathan weaves, its body stays joined: each segment its spacing behind the one before, no gaps and no bunching', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = Infinity; // no charge: it draws its body up to lunge
  const start = boss.flight.position.clone();
  let lo = Infinity, hi = 0;
  for (let i = 0; i < 20 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const coils = boss.parts.filter((p) => p.role === 'coil');
    let prev = boss.flight.position;
    for (const c of coils) {
      const gap = c.flight.position.distanceTo(prev) / (SPACING * c.radius); // a chord of the trail: a little short on a bend
      lo = Math.min(lo, gap);
      hi = Math.max(hi, gap);
      prev = c.flight.position;
    }
  }
  assert.ok(boss.flight.position.distanceTo(start) > 100, 'it moved');
  assert.ok(hi <= 1.001 && lo >= 0.9, `gaps from ${lo.toFixed(3)} to ${hi.toFixed(3)} spacings`);
});

/** Fire a bolt of `damage` down onto `at` and let it land. */
function shoot(sim, at, damage) {
  const up = new Vector3(0, 1, 0);
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(up, 40), vel: up.clone().multiplyScalar(-800), damage, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 6; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
}

test('a hit on a segment passes half to the head (armoured while a node stands) and never kills the segment', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity; // no charge
  const coil = boss.parts.filter((p) => p.role === 'coil')[0];
  const before = total(boss.dmg), coilBefore = total(coil.dmg);
  shoot(sim, coil.flight.position, 60); // light enough to land in full (see staying.js)
  assert.ok(Math.abs(before - total(boss.dmg) - 60 * 0.5 * BOSS_ARMOR) < 1e-6, `the head took ${before - total(boss.dmg)}`);
  assert.equal(total(coil.dmg), coilBefore);
  assert.equal(coil.alive, true);
});

test('a rail slug fired down the body hurts the head once, as the first segment it meets', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coils = boss.parts.filter((p) => p.role === 'coil');
  const tail = coils[11].flight.position, dir = tail.clone().sub(coils[10].flight.position).normalize();
  const before = total(boss.dmg);
  sim.projectiles.spawn({ pos: tail.clone().addScaledVector(dir, 40), vel: dir.clone().multiplyScalar(-800), damage: 60, owner: 'player', life: 1, radius: 0.6, kind: 'slug', pierce: 4 });
  for (let i = 0; i < 12; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(Math.abs(before - total(boss.dmg) - 60 * 0.5 * BOSS_ARMOR) < 1e-6, `the head took ${before - total(boss.dmg)}`);
});

test('a blast on the body hurts the head once, by the segment it lands hardest on', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coil = boss.parts.filter((p) => p.role === 'coil')[5];
  const before = total(boss.dmg);
  sim.ordnance.spawn({ kind: 'flak', pos: coil.flight.position.clone(), vel: new Vector3(0, 0, -1), damage: 30, blast: 30, fuse: 0, life: 0.001, owner: 'player' });
  for (let i = 0; i < 3; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(Math.abs(before - total(boss.dmg) - 30 * 0.5 * BOSS_ARMOR) < 1e-6, `the head took ${before - total(boss.dmg)}`);
});

test('flying into the body hurts the player and shoves them out; a segment rests a second before it hurts again', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = boss.ai.spit = Infinity; // no charge, no spit
  const coil = boss.parts.filter((p) => p.role === 'coil')[3], p = sim.player;
  const out = new Vector3(0, 1, 0), reach = p.radius * 0.8;
  const into = () => {
    p.flight.position.copy(coil.flight.position).addScaledVector(out, coil.radius + reach - 1);
    p.flight.velocity.copy(out).multiplyScalar(-30); // flying into the body
  };
  into();
  const hull = total(p.dmg);
  sim.step(DT, controls(sim));
  assert.equal(ofType(sim.drainEvents(), 'contact').length, 1);
  assert.ok(Math.abs(hull - total(p.dmg) - BODY.damage * sim.difficulty.damage) < 1e-6, `took ${hull - total(p.dmg)}`);
  assert.ok(p.flight.position.distanceTo(coil.flight.position) > coil.radius + reach - 1, 'pushed out');
  assert.ok(p.flight.velocity.dot(out) > BODY.shove * 0.9, `shoved out at ${p.flight.velocity.dot(out).toFixed(1)}`);
  let hits = 0;
  for (let i = 0; i < Math.round(BODY.rest / DT) - 2; i++) {
    into();
    sim.step(DT, controls(sim));
    hits += ofType(sim.drainEvents(), 'contact').length;
  }
  assert.equal(hits, 0, 'it rests');
  for (let i = 0; i < 4; i++) {
    into();
    sim.step(DT, controls(sim));
    hits += ofType(sim.drainEvents(), 'contact').length;
  }
  assert.equal(hits, 1, 'then hurts again');
});

test('the head only nudges a player it touches outside a charge', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = boss.ai.spit = Infinity;
  const p = sim.player, out = new Vector3(0, 1, 0), reach = p.radius * 0.8;
  p.flight.position.copy(boss.flight.position).addScaledVector(out, boss.radius + reach - 1);
  p.flight.velocity.copy(out).multiplyScalar(-30);
  const hull = total(p.dmg);
  sim.step(DT, controls(sim));
  assert.equal(total(p.dmg), hull, 'no hurt');
  assert.ok(p.flight.position.distanceTo(boss.flight.position) > boss.radius + reach - 1, 'pushed out');
});

test('the body never pushes the player into a hulk: the hulk has the last word', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coil = boss.parts.filter((p) => p.role === 'coil')[3], p = sim.player;
  const out = new Vector3(0, 1, 0), reach = p.radius * 0.8;
  p.flight.position.copy(coil.flight.position).addScaledVector(out, coil.radius + reach - 1);
  p.flight.velocity.set(0, 0, 0);
  const hulk = { pos: p.flight.position.clone().addScaledVector(out, 10 + reach - 1), radius: 10, alive: true, hp: Infinity };
  sim.obstacleGrid.insert(hulk, hulk.pos, hulk.radius);
  sim.step(DT, controls(sim));
  assert.ok(p.flight.position.distanceTo(hulk.pos) >= hulk.radius + reach - 1e-6, 'outside the hulk');
});

test('the head breaks the rocks it flies through', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && a.radius < 6);
  rock.pos.copy(boss.flight.position);
  sim.obstacleGrid.clear();
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  sim.step(DT, controls(sim));
  assert.equal(rock.alive, false);
});

test('each node destroyed tears its quarter of 12% off the head; with all four gone the head takes full damage', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const max = boss.dmg.hullMax;
  for (const [k, n] of boss.parts.filter((p) => p.role === 'node').entries()) {
    const before = boss.dmg.hull;
    n.dmg.hull = 1;
    shoot(sim, n.flight.position, 10);
    assert.equal(n.alive, false, `node ${k} blew`);
    assert.ok(Math.abs(before - boss.dmg.hull - (GUARD_TEARS / 4) * max) < 1e-6, `node ${k} breached ${before - boss.dmg.hull}`);
  }
  assert.equal(bossBar(sim).armored, false);
  const before = total(boss.dmg);
  shoot(sim, boss.flight.position, 10);
  assert.ok(Math.abs(before - total(boss.dmg) - 10) < 1e-6, `took ${before - total(boss.dmg)}`);
});

test("the leviathan charges when its cooldown is up: announced, boosting, then a told lunge that bites once, and it weaves again", () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = 0;
  boss.ai.spit = Infinity; // its bite alone
  const events = [];
  let boosted = false, bite = null;
  for (let i = 0; i < 6 / DT; i++) {
    sim.player.flight.velocity.set(0, 0, 0);
    const hull = sim.player.dmg.hull;
    sim.step(DT, controls(sim));
    const ev = sim.drainEvents();
    events.push(...ev);
    boosted ||= boss.flight.boosting;
    if (!bite && ofType(ev, 'leviathanBite').length) bite = { took: hull - sim.player.dmg.hull };
  }
  assert.equal(ofType(events, 'leviathanCharge').length, 1);
  assert.ok(boosted, 'it boosted');
  assert.equal(ofType(events, 'leviathanBite').length, 1);
  assert.ok(bite, 'it bit');
  assert.equal(ofType(events, 'lungeTell').length, 1);
  assert.equal(ofType(events, 'leviathanLunge').length, 1);
  assert.ok(Math.abs(bite.took - LUNGE.damage * sim.difficulty.damage) < 0.5, `took ${bite.took}`); // and what a step of its wake's acid may add
  assert.equal(boss.ai.mode, 'weave');
});

test('its charge leads: it turns for where a crossing player will be, not where they are', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.spit = Infinity;
  const p = sim.player.flight, v = new Vector3(60, 0, 0), start = p.position.clone();
  boss.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), start.clone().sub(boss.flight.position).normalize()); // facing them
  boss.ai.timer = 0;
  let seen = null;
  for (let i = 0; i < Math.round(1.5 / DT); i++) {
    p.position.copy(start).addScaledVector(v, i * DT);
    p.velocity.copy(v);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.equal(boss.ai.mode, 'charge');
  const head = boss.flight.position, fwd = forwardOf(boss.flight.quaternion, new Vector3());
  const lead = leadTarget(head, p.position, v, ROLE_STATS.leviathan.flight.boostSpeed, new Vector3());
  seen = { toLead: fwd.angleTo(lead.clone().sub(head)), toThem: fwd.angleTo(p.position.clone().sub(head)) };
  assert.ok(seen.toLead < seen.toThem, `nose ${(seen.toLead * 180 / Math.PI).toFixed(1)}° off the lead, ${(seen.toThem * 180 / Math.PI).toFixed(1)}° off them`);
  assert.ok(seen.toLead < (10 * Math.PI) / 180, 'on the lead');
});

test("it reads the player's turn from how they turn, not from a shove", () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = boss.ai.spit = Infinity;
  const p = sim.player.flight;
  for (let i = 0; i < 1 / DT; i++) { sim.step(DT, controls(sim, { throttle: 1 })); sim.drainEvents(); }
  p.velocity.add(new Vector3(45, 0, 0)); // a bite's shove, square to their flight
  let most = 0;
  for (let i = 0; i < 1 / DT; i++) {
    sim.step(DT, controls(sim, { throttle: 1 }));
    sim.drainEvents();
    most = Math.max(most, boss.ai.turn.length());
  }
  assert.ok(most < 5, `a shove read as a turn of ${most.toFixed(0)}`);
  const right = () => new Vector3(1, 0, -1).normalize().applyQuaternion(p.quaternion); // always off their nose: a steady turn
  for (let i = 0; i < 3 / DT; i++) { sim.step(DT, controls(sim, { aimDir: right(), throttle: 1 })); sim.drainEvents(); }
  const bend = p.velocity.length() * 0.5; // their turn's pull at half a radian a second
  assert.ok(boss.ai.turn.length() > bend, `a steady turn read as ${boss.ai.turn.length().toFixed(1)} (over ${bend.toFixed(1)})`);
});

test('a charge that never reaches the player runs out after 6 s', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.spit = Infinity;
  boss.ai.timer = 0;
  let start = -1, end = -1;
  for (let i = 0; i < 9 / DT && end < 0; i++) {
    const fwd = forwardOf(boss.flight.quaternion, new Vector3());
    sim.player.flight.position.copy(boss.flight.position).addScaledVector(fwd, 300); // always ahead of it
    sim.player.flight.velocity.copy(boss.flight.velocity);
    sim.step(DT, controls(sim));
    if (ofType(sim.drainEvents(), 'leviathanCharge').length) start = i;
    if (start >= 0 && end < 0 && boss.ai.mode === 'weave') end = i;
  }
  assert.ok(start >= 0 && end > 0, 'it charged and stopped');
  assert.ok(Math.abs((end - start) * DT - 6) < 0.05, `charged for ${((end - start) * DT).toFixed(2)} s`);
});

test("the cooldown after a charge shortens by phase, 7 s then 5.5 s, and is its coil's 11 s in the last; the range it flies at closes in, to its coil's 75", () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  const seen = [1, 2, 3].map((phase) => {
    boss.phase = phase;
    boss.ai.mode = 'charge';
    boss.ai.timer = DT / 2; // the charge runs out this step
    sim.step(DT, controls(sim));
    sim.drainEvents();
    assert.equal(boss.ai.mode, phase === 3 ? 'coil' : 'weave');
    return [Math.round((boss.ai.timer + DT) * 100) / 100, phaseOf(boss).range];
  });
  assert.deepEqual(seen, [[7, 220], [5.5, 200], [11, 75]]);
});

test('in phase 3 its charge sheds three spores from its tail', () => {
  const { sim, boss } = lairArena();
  boss.phase = 3;
  boss.ai.timer = 0;
  const tail = boss.parts.filter((p) => p.role === 'coil')[11];
  let spores = [];
  for (let i = 0; i < 60 && spores.length === 0; i++) {
    sim.step(DT, controls(sim));
    if (ofType(sim.drainEvents(), 'leviathanCharge').length) spores = sim.enemies.filter((e) => e.role === 'spore');
  }
  assert.equal(spores.length, 3);
  for (const s of spores) assert.ok(s.flight.position.distanceTo(tail.flight.position) < tail.radius * 3, 'from its tail');
});

test('the leviathan breaks the rocks its body passes through', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coil = boss.parts.filter((p) => p.role === 'coil')[3];
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && a.radius < 6);
  rock.pos.copy(coil.flight.position);
  sim.obstacleGrid.clear();
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  sim.step(DT, controls(sim));
  assert.equal(rock.alive, false);
});

// ---------- the spit ----------

const globs = (sim) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'glob') out.push(o); });
  return out;
};

/** Step until the leviathan spits (at most `seconds`), calling `each(i)` before each step; that step's spit event, or null. */
function untilSpit(sim, seconds, each = () => {}) {
  for (let i = 0; i < seconds / DT; i++) {
    each(i);
    sim.step(DT, controls(sim));
    const spit = ofType(sim.drainEvents(), 'spit')[0];
    if (spit) return { ...spit, step: i };
  }
  return null;
}

test('it first spits 3 s after it arrives, a fan of 4 globs, then every 6 s, 5 s, and 6 s in its coil', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = Infinity;
  const spit = untilSpit(sim, 4);
  assert.ok(spit, 'it spat');
  assert.ok(Math.abs((spit.step + 1) * DT - 3) < 0.05, `at ${((spit.step + 1) * DT).toFixed(2)} s`);
  assert.equal(spit.id, boss.id);
  const fan = globs(sim);
  assert.equal(fan.length, GLOB_FAN);
  for (const g of fan) {
    assert.ok(g.life > GLOB_AIR - 2 * DT && g.vel.length() < 1.05 * GLOB_SPEED, `at ${g.vel.length()} for ${g.life} s`);
    assert.equal(g.source, boss.id);
    assert.equal(g.owner, 'enemy');
  }
  assert.deepEqual(BOSS_PHASES.leviathan.map((p) => p.spit), [6, 5, 6]);
  assert.equal(boss.ai.spit, phaseOf(boss).spit);
});

test('it spits only at a player within reach, and never in the step a charge starts', () => {
  const { sim, boss } = lairArena({ at: new Vector3(0, 0, -(SPIT_REACH + 150)) });
  sim.invincible = true;
  boss.ai.timer = Infinity;
  boss.ai.spit = 0;
  const away = () => {
    const out = sim.player.flight.position.clone().sub(boss.flight.position).normalize();
    sim.player.flight.position.copy(boss.flight.position).addScaledVector(out, SPIT_REACH + 150);
  };
  assert.equal(untilSpit(sim, 1, away), null, 'out of reach');
  const { sim: s2, boss: b2 } = lairArena();
  s2.invincible = true;
  b2.ai.timer = 0;
  b2.ai.spit = 0;
  s2.step(DT, controls(s2));
  const ev = s2.drainEvents();
  assert.equal(ofType(ev, 'leviathanCharge').length, 1);
  assert.equal(ofType(ev, 'spit').length, 0, 'the charge first');
});

test("its fan is centred on a moving player's lead point and spread along their path", () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = Infinity;
  boss.ai.spit = DT / 2;
  const p = sim.player.flight, v = new Vector3(60, 0, 0);
  const spit = untilSpit(sim, 0.1, () => p.velocity.copy(v));
  assert.ok(spit, 'it spat');
  const fan = globs(sim).map((g) => g.vel.clone().normalize());
  const lead = leadCurve(spit.pos, spit.at, spit.vel, boss.ai.turn, GLOB_SPEED, new Vector3()).sub(spit.pos).normalize();
  const mid = fan[1].clone().add(fan[2]).normalize();
  assert.ok(mid.angleTo(lead) < 1e-3, `its middle ${mid.angleTo(lead)} off the lead`);
  const ends = globs(sim).map((g) => g.pos.clone().addScaledVector(g.vel, g.life));
  for (let k = 1; k < GLOB_FAN; k++) assert.ok(Math.abs(ends[k].distanceTo(ends[k - 1]) - GLOB_GAP) < 1e-6, 'evenly along their path');
  const across = fan[GLOB_FAN - 1].clone().sub(fan[0]).normalize();
  const path = spit.vel.clone().addScaledVector(mid, -spit.vel.dot(mid)).normalize(); // their path, square to the fan's line
  assert.ok(Math.abs(across.dot(path)) > 0.99, 'along their path');
});

test("a glob that reaches the player bursts on them: its damage (times the damage scale) by how near, and a puff of acid", () => {
  const { sim, boss } = lairArena({ at: new Vector3(0, 0, -150) });
  boss.ai.timer = Infinity;
  boss.ai.spit = DT / 2;
  const p = sim.player, seen = [];
  for (let i = 0; i < 3 / DT; i++) {
    p.flight.velocity.set(0, 0, 0);
    const hull = p.dmg.hull, laid = sim.cloud.activeCount;
    sim.step(DT, controls(sim));
    const bursts = sim.drainEvents().filter((e) => e.type === 'burst' && e.kind === 'acid');
    if (i === 0) boss.ai.spit = Infinity; // one spit
    for (const b of bursts) assert.ok(b.radius === GLOB_BLAST && sim.cloud.touches(b.pos, 0.1), 'acid where it burst');
    if (bursts.length) seen.push({ n: bursts.length, took: hull - p.dmg.hull, laid: sim.cloud.activeCount - laid });
  }
  assert.equal(seen.reduce((n, s) => n + s.n, 0), GLOB_FAN, 'every one bursts, on the player or where it was bound');
  const took = seen.reduce((n, s) => n + s.took, 0) / (GLOB_DAMAGE * sim.difficulty.damage);
  assert.ok(took > 1 && took < 3, `a spit on one who sits still does ${took.toFixed(1)} globs' worth`);
  assert.equal(globs(sim).length, 0);
});

test('a glob is at least GLOB_AIR on its way and at most GLOB_LIFE, never faster than GLOB_SPEED, however they fly', () => {
  for (const [off, speed] of [[60, 0], [75, 150], [150, 125], [400, 125], [480, 60], [300, -150]]) {
    const { sim, boss } = lairArena({ at: new Vector3(0, 0, -off) });
    openSpace(sim);
    boss.ai.timer = Infinity;
    boss.ai.spit = DT / 2;
    const p = sim.player.flight, spit = untilSpit(sim, 0.1, () => p.velocity.set(0, 0, speed));
    assert.ok(spit, 'it spat');
    for (const g of globs(sim)) {
      assert.ok(g.life > GLOB_AIR - 2 * DT && g.life <= GLOB_LIFE, `${off} off at ${speed}: ${g.life.toFixed(2)} s`);
      assert.ok(g.vel.length() < 1.05 * GLOB_SPEED, `${off} off at ${speed}: ${g.vel.length().toFixed(0)}`); // its ends a little farther than its middle
    }
  }
});

test('a glob bursts where it was bound: a pilot who flies on meets it, one who has turned off leaves its acid behind', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = Infinity;
  boss.ai.spit = DT / 2;
  const p = sim.player.flight, v = new Vector3(60, 0, 0);
  const spit = untilSpit(sim, 0.1, () => p.velocity.copy(v));
  boss.ai.spit = Infinity;
  const lead = leadCurve(spit.pos, spit.at, spit.vel, boss.ai.turn, GLOB_SPEED, new Vector3());
  const at = [];
  for (let i = 0; i < 5 / DT; i++) {
    p.position.set(0, 600, 0); // away
    sim.step(DT, controls(sim));
    at.push(...sim.drainEvents().filter((e) => e.type === 'burst' && e.kind === 'acid').map((e) => e.pos));
  }
  assert.equal(at.length, GLOB_FAN);
  for (const pos of at) assert.ok(pos.distanceTo(lead) < ((GLOB_FAN - 1) / 2) * GLOB_GAP + 3, `burst ${pos.distanceTo(lead).toFixed(0)} from where it was bound`);
});

/** A glob of `boss`'s hanging still at `at`. */
const hangGlob = (sim, boss, at) => sim.ordnance.spawn({ kind: 'glob', pos: at, vel: new Vector3(), life: 6, fuse: 1.5, blast: GLOB_BLAST, puff: GLOB_PUFF, damage: GLOB_DAMAGE, owner: 'enemy', source: boss.id });

test("the player's bolts and blasts burst a glob where it is, its acid hanging there; flares leave it be", () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = boss.ai.spit = Infinity;
  const at = new Vector3(60, 0, -60);
  const shot = hangGlob(sim, boss, at);
  shoot(sim, at, 10);
  assert.equal(shot.active, false, 'shot down');
  assert.ok(sim.cloud.touches(at, 1), 'its acid where it was shot');
  const blown = hangGlob(sim, boss, at.clone().add(new Vector3(0, 20, 0)));
  sim.ordnance.spawn({ kind: 'flak', pos: blown.pos.clone().add(new Vector3(4, 0, 0)), vel: new Vector3(0, 0, -1), damage: 30, blast: 15, fuse: 0, life: 0.001, owner: 'player' });
  for (let i = 0; i < 3; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.equal(blown.active, false, 'blown down');
  const flared = hangGlob(sim, boss, at.clone().add(new Vector3(0, -20, 0)));
  sim.flares.spawn({ pos: flared.pos.clone(), vel: new Vector3(), life: 3, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  for (let i = 0; i < 10; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.equal(flared.active, true, 'a flare takes no glob');
});

test('at most 16 globs fly: a spit past that fires fewer', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = Infinity;
  for (let k = 0; k < MAX_GLOBS - 2; k++) hangGlob(sim, boss, new Vector3(200 + 5 * k, 300, 0));
  boss.ai.spit = DT / 2;
  assert.ok(untilSpit(sim, 0.1), 'it spat');
  assert.equal(globs(sim).length, MAX_GLOBS);
});

test('its globs and its cloud go with it', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = Infinity;
  for (let i = 0; i < 3.5 / DT; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(globs(sim).length > 0 && sim.cloud.activeCount > 0, 'it spat and left a cloud');
  for (const n of boss.parts.filter((p) => p.role === 'node')) n.dmg.hull = 0.001;
  boss.dmg.hull = 0.001;
  shoot(sim, boss.flight.position, 1000);
  assert.equal(boss.alive, false);
  assert.equal(globs(sim).length, 0);
  assert.equal(sim.cloud.activeCount, 0);
});

// ---------- the cloud ----------

test('its head leaves a cloud along its path: a puff every 30 of its travel, 13.5 across its radius, the newest close behind it', () => {
  assert.deepEqual([CLOUD_STEP, WAKE_PUFF], [30, 13.5]);
  const { sim, boss } = lairArena();
  sim.invincible = true;
  boss.ai.timer = boss.ai.spit = Infinity;
  let flown = 0;
  const was = boss.flight.position.clone();
  for (let i = 0; i < 3 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    flown += boss.flight.position.distanceTo(was);
    was.copy(boss.flight.position);
  }
  const puffs = [];
  sim.cloud.forEachActive((p) => puffs.push(p));
  assert.ok(Math.abs(puffs.length - flown / CLOUD_STEP) <= 1, `${puffs.length} puffs over ${flown.toFixed(0)}`);
  const newest = puffs.reduce((a, b) => (b.age < a.age ? b : a));
  assert.ok(newest.pos.distanceTo(boss.flight.position) <= CLOUD_STEP + 1e-6, 'close behind its head');
  assert.ok(puffs.every((p) => p.radius === WAKE_PUFF), 'each its size');
});

test('a player in the cloud takes 12 a second (times the damage scale) as acid, once a step however many puffs overlap', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = boss.ai.spit = Infinity;
  const p = sim.player;
  for (let k = 0; k < 3; k++) sim.cloud.lay(p.flight.position.clone().add(new Vector3(k, 0, 0)), WAKE_PUFF);
  const hull = p.dmg.hull;
  sim.step(DT, controls(sim));
  const ev = sim.drainEvents();
  assert.ok(Math.abs(hull - p.dmg.hull - CLOUD_DPS * sim.difficulty.damage * DT) < 1e-9, `took ${hull - p.dmg.hull}`);
  assert.equal(ofType(ev, 'playerHit').length, 0, 'no hit: acid');
});

test('no other boss leaves a cloud', () => {
  const sim = arena({}, {}, 5);
  landed(sim.spawnBoss(new Vector3(0, 0, -400), 'carrier'));
  for (let i = 0; i < 3 / DT; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.equal(sim.cloud.activeCount, 0);
});

// ---------- the coil ----------

test("in its last phase it coils: it boosts round the player at its phase's range between charges, then charges from the coil", () => {
  const { sim, boss } = lairArena({ at: new Vector3(0, 0, -160) });
  sim.invincible = true;
  boss.dmg.hull = 0.3 * boss.dmg.hullMax;
  sim.updateBossPhase();
  assert.equal(boss.phase, 3);
  boss.ai.spit = Infinity;
  boss.ai.timer = phaseOf(boss).cooldown;
  const out = [], speed = [];
  let charged = -1, swept = 0;
  const was = boss.flight.position.clone().normalize();
  for (let i = 0; i < (phaseOf(boss).cooldown + 0.5) / DT && charged < 0; i++) {
    sim.player.flight.position.set(0, 0, 0);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    if (ofType(sim.drainEvents(), 'leviathanCharge').length) charged = i;
    else assert.equal(boss.ai.mode, 'coil');
    out.push(boss.flight.position.length());
    speed.push(boss.flight.velocity.length());
    const now = boss.flight.position.clone().normalize();
    swept += now.angleTo(was);
    was.copy(now);
  }
  assert.ok(charged > 0 && Math.abs((charged + 1) * DT - phaseOf(boss).cooldown) < 0.05, `charged at ${((charged + 1) * DT).toFixed(2)} s`);
  const last = (xs) => xs.slice(-Math.round(2 / DT));
  const range = phaseOf(boss).range;
  for (const d of last(out)) assert.ok(Math.abs(d - range) < 20, `its last 2 s's ring ${d.toFixed(0)} from them (its range ${range})`); // its path trails its nose: about 90
  for (const v of last(speed)) assert.ok(Math.abs(v - ROLE_STATS.leviathan.flight.boostSpeed) < 1, `boosting (${v.toFixed(0)})`);
  assert.ok(swept > 2 * Math.PI, `round them ${(swept / (2 * Math.PI)).toFixed(1)} times`);
});

test('it turns at the coil turn through its coiling phase, its charges included, and at its own before it', () => {
  const { sim, boss } = lairArena();
  assert.equal(flightOf(boss).yawRate, ROLE_STATS.leviathan.flight.yawRate);
  boss.dmg.hull = 0.3 * boss.dmg.hullMax;
  sim.updateBossPhase();
  for (const mode of ['coil', 'charge']) {
    boss.ai.mode = mode;
    assert.equal(flightOf(boss).yawRate, COIL_TURN);
    assert.equal(flightOf(boss).boostDrain, 0, 'its boost lasts the coil');
  }
});

// ---------- the lunge ----------

/** A leviathan `off` ahead of a player who stays put, charging, stepped until its tell begins. */
function poised({ off = 140, phase = 1, seed = 5 } = {}) {
  const { sim, boss } = lairArena({ seed, at: new Vector3(0, 0, -off) });
  openSpace(sim);
  boss.phase = phase;
  boss.ai.spit = Infinity;
  boss.ai.timer = 0;
  for (let i = 0; i < 10 && boss.ai.mode !== 'poise'; i++) { sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.equal(boss.ai.mode, 'poise');
  return { sim, boss };
}

/** Step until `boss` neither poises nor lunges, `fly(i)` the player's controls; what happened. */
function through(sim, boss, fly = () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); }, seconds = 6) {
  const events = [];
  let told = 0, struck = 0, fastest = 0, shoved = 0;
  for (let i = 0; i < seconds / DT && ['poise', 'lunge'].includes(boss.ai.mode); i++) {
    const { mode } = boss.ai;
    sim.step(DT, fly(i));
    events.push(...sim.drainEvents());
    if (mode === 'poise') told += DT;
    else struck += DT;
    fastest = Math.max(fastest, boss.flight.velocity.length());
    shoved = Math.max(shoved, sim.player.flight.velocity.length());
  }
  return { events, told, struck, fastest, shoved };
}

test('its lunge: within 150 it stops, draws its body up and turns its nose on one line for a second, then strikes down it at three times its charge, for a second at most', () => {
  assert.deepEqual([LUNGE.from, LUNGE.tell, LUNGE.speed, LUNGE.time], [150, 1, 3 * ROLE_STATS.leviathan.flight.boostSpeed, 1]);
  const { sim, boss } = poised();
  const line = boss.ai.line.clone(), tail = boss.parts.filter((p) => p.role === 'coil').at(-1);
  const length = () => tail.flight.position.distanceTo(boss.flight.position), was = length();
  while (boss.ai.mode === 'poise') {
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (boss.ai.mode === 'poise' && boss.ai.timer < 0.1) {
      assert.ok(boss.flight.velocity.length() < 2, `stopped: ${boss.flight.velocity.length().toFixed(1)}`);
      assert.ok(forwardOf(boss.flight.quaternion, new Vector3()).angleTo(line) < 0.02, 'its nose on its line');
      assert.ok(length() < (1 - 0.7 * GATHER) * was, `drawn up: ${length().toFixed(0)} from ${was.toFixed(0)}`);
    }
  }
  sim.player.flight.position.set(0, 500, 0); // gone
  const { struck, fastest } = through(sim, boss, () => controls(sim));
  assert.ok(boss.ai.line.equals(line), 'the line it held as its tell began');
  assert.ok(Math.abs(fastest - LUNGE.speed) < 1, `at ${fastest.toFixed(0)}`);
  assert.ok(struck <= LUNGE.time + 2 * DT, `for ${struck.toFixed(2)} s`);
  assert.ok(boss.flight.velocity.length() <= ROLE_STATS.leviathan.flight.boostSpeed + 1, 'and flies on no faster than it charges');
});

test('a lunge lands on one who sits still, breaking a stock shield and biting hull, and shoves them', () => {
  const { sim, boss } = poised();
  const before = total(sim.player.dmg);
  const { events, told, shoved } = through(sim, boss);
  assert.ok(told >= LUNGE.tell - 2 * DT, `told for ${told.toFixed(2)} s`);
  assert.equal(ofType(events, 'leviathanBite').length, 1);
  const took = before - total(sim.player.dmg);
  assert.ok(Math.abs(took - LUNGE.damage * sim.difficulty.damage) < 2 * BODY.damage * sim.difficulty.damage + 1, `took ${took.toFixed(0)}`);
  assert.ok(shoved > 0.8 * LUNGE.shove, `shoved at ${shoved.toFixed(0)}`);
});

test('it lands on one who flies on as they were, straight or turning, and misses one who turns across its line', () => {
  const fight = (react, turning = 0) => {
    const { sim, boss } = poised();
    const p = sim.player.flight, side = new Vector3(1, 0, 0), up = new Vector3(0, 1, 0);
    const round = () => side.applyAxisAngle(up, turning * DT); // the way they fly, coming about at `turning` radians a second
    // set flying across its line, the tell begun afresh on them as they fly
    boss.ai.mode = 'weave'; boss.ai.timer = Infinity;
    for (let i = 0; i < 1.5 / DT; i++) { sim.step(DT, controls(sim, { aimDir: round(), throttle: 1 })); sim.drainEvents(); }
    boss.flight.position.copy(p.position).add(new Vector3(0, 0, -145));
    boss.flight.velocity.set(0, 0, 10);
    boss.ai.mode = 'charge'; boss.ai.timer = 3; boss.ai.lunges = 0;
    sim.step(DT, controls(sim, { aimDir: round(), throttle: 1 }));
    sim.drainEvents();
    assert.equal(boss.ai.mode, 'poise');
    return through(sim, boss, (i) => (react !== null && i * DT >= react ? controls(sim, { aimDir: new Vector3(0, 1, 0), throttle: 1, boost: true }) : controls(sim, { aimDir: round(), throttle: 1 })));
  };
  assert.equal(ofType(fight(null).events, 'leviathanBite').length, 1, 'on one who flies straight on');
  assert.equal(ofType(fight(null, 0.5).events, 'leviathanBite').length, 1, 'on one who goes on turning');
  for (const react of [0.2, 0.4, 0.5]) assert.equal(ofType(fight(react).events, 'leviathanBite').length, 0, `off one who turns ${react} s into the tell`);
});

test('how far a line runs clear of a body\'s harm', () => {
  const line = new Vector3(0, 0, 1), from = new Vector3();
  assert.equal(clearRun(from, line, 10, [{ pos: new Vector3(0, 300, 100), harm: 100 }]), Infinity, 'off to one side');
  assert.equal(clearRun(from, line, 10, [{ pos: new Vector3(0, 0, -400), harm: 100 }]), Infinity, 'behind');
  assert.ok(Math.abs(clearRun(from, line, 10, [{ pos: new Vector3(0, 0, 400), harm: 100 }]) - (400 - 110 - LUNGE.clear)) < 1e-9);
  assert.equal(clearRun(from, line, 10, [{ pos: new Vector3(0, 0, 60), harm: 100 }]), 0, 'already near one');
});

test('it never lunges into a planet: with one at the player it goes on with its charge, and one behind them stops the strike short', () => {
  const fight = (behind) => {
    const { sim, boss } = lairArena({ at: new Vector3(0, 0, -140) });
    openSpace(sim);
    sim.bodies.push({ kind: 'planet', pos: new Vector3(0, 0, 100 + behind), radius: 100, harm: 100 });
    boss.ai.spit = Infinity;
    boss.ai.timer = 0;
    let told = false, near = Infinity;
    for (let i = 0; i < 3 / DT; i++) {
      const p = sim.player.flight;
      if (boss.ai.mode === 'lunge') p.position.set(0, 400, 0); // out of its way: only the planet can stop it
      else p.position.set(0, 0, 0);
      p.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      told ||= ofType(sim.drainEvents(), 'lungeTell').length > 0;
      if (boss.ai.mode === 'lunge') near = Math.min(near, boss.flight.position.distanceTo(sim.bodies[0].pos) - 100 - boss.radius);
      if (told && boss.ai.mode === 'weave') break;
    }
    return { told, near };
  };
  assert.equal(fight(20).told, false, 'no lunge at a player beside it');
  const { told, near } = fight(LUNGE.clear + 40);
  assert.ok(told && near > LUNGE.clear - LUNGE.speed * DT - 1, `stopped ${near.toFixed(0)} short`);
});

test('each node lost takes a tenth off its rests between charges and spits; with the last gone it lunges twice in a row', () => {
  const { sim, boss } = lairArena({ at: new Vector3(0, 0, -140) });
  openSpace(sim);
  sim.invincible = true;
  const nodes = boss.parts.filter((p) => p.role === 'node');
  for (let lost = 0; lost <= 4; lost++) {
    if (lost > 0) nodes[lost - 1].alive = false;
    boss.ai.timer = Infinity;
    boss.ai.spit = 0;
    for (let i = 0; i < 3; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
    assert.ok(Math.abs(boss.ai.spit - phaseOf(boss).spit * (1 - 0.1 * lost)) < 3 * DT, `${lost} lost: ${boss.ai.spit.toFixed(2)} s to its next spit`);
    assert.equal(boss.ai.frenzied, lost === 4);
    boss.ai.mode = 'charge';
    boss.ai.timer = DT / 2; // it runs out
    boss.flight.position.set(0, 0, -300);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    assert.ok(Math.abs(boss.ai.timer - phaseOf(boss).cooldown * (1 - 0.1 * lost)) < 2 * DT, `${lost} lost: ${boss.ai.timer.toFixed(2)} s to its next charge`);
  }
  boss.flight.position.set(0, 0, -140);
  boss.ai.spit = Infinity;
  boss.ai.timer = 0;
  const events = [];
  for (let i = 0; i < 7 / DT; i++) { sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); if (ofType(events, 'leviathanCharge').length && boss.ai.mode === 'weave') break; }
  assert.deepEqual(events.filter((e) => ['leviathanCharge', 'lungeTell', 'leviathanLunge'].includes(e.type)).map((e) => e.type), ['leviathanCharge', 'lungeTell', 'leviathanLunge', 'lungeTell', 'leviathanLunge']);
});

test('its rest after a lunge is its phase\'s, a tenth shorter for each node lost', () => {
  for (const lost of [0, 3]) {
    const { sim, boss } = poised();
    boss.parts.filter((p) => p.role === 'node').slice(0, lost).forEach((p) => { p.alive = false; });
    through(sim, boss);
    assert.equal(boss.ai.mode, 'weave');
    assert.ok(Math.abs(boss.ai.timer - phaseOf(boss).cooldown * (1 - 0.1 * lost)) < 2 * DT, `${lost} lost: ${boss.ai.timer.toFixed(2)} s`);
  }
});

test('a strike ends LUNGE.past its prey, and in its frenzy it strikes again only at one still within LUNGE.again', () => {
  const { sim, boss } = poised();
  const from = sim.player.flight.position.clone().addScaledVector(boss.ai.line, 0), line = boss.ai.line.clone();
  while (boss.ai.mode === 'poise') { sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); sim.drainEvents(); }
  sim.player.flight.position.addScaledVector(new Vector3(0, 1, 0), 60); // off its line
  through(sim, boss);
  const past = boss.flight.position.clone().sub(from).dot(line);
  assert.ok(past > LUNGE.past && past < LUNGE.past + 2 * LUNGE.speed * DT + 3, `ended ${past.toFixed(0)} past`);
  for (const [off, again] of [[LUNGE.again - 60, 1], [LUNGE.again + 60, 0]]) {
    const { sim: s2, boss: b2 } = poised();
    for (const p of b2.parts) if (p.role === 'node') p.alive = false;
    let tells = 0;
    for (let i = 0; i < 6 / DT && b2.ai.mode !== 'weave'; i++) {
      s2.player.flight.position.copy(b2.flight.position).addScaledVector(new Vector3(0, 1, 0), off);
      s2.player.flight.velocity.set(0, 0, 0);
      s2.step(DT, controls(s2));
      tells += ofType(s2.drainEvents(), 'lungeTell').length;
    }
    assert.equal(tells, again, `${off} off`);
  }
});

test('its tell runs from 0 to 1 over its second, and stays there through the strike: what its jaws are lit by', () => {
  assert.equal(lungeTell({ mode: 'charge', timer: 3 }), 0);
  assert.equal(lungeTell({ mode: 'poise', timer: LUNGE.tell }), 0);
  assert.equal(lungeTell({ mode: 'poise', timer: LUNGE.tell / 2 }), 0.5);
  assert.equal(lungeTell({ mode: 'lunge', timer: 0.4 }), 1);
});

// ---------- acid that clings ----------

test('acid clings for 3 s once you are out of it, burning on at a third of the rate, and your shield does not start refilling while it does', () => {
  assert.deepEqual([CLING.time, CLING.share], [3, 1 / 3]);
  const { sim, boss } = lairArena();
  boss.ai.timer = boss.ai.spit = Infinity;
  const p = sim.player, rate = CLOUD_DPS * sim.difficulty.damage;
  p.dmg.shieldMax = 1000;
  p.dmg.shield = 500;
  sim.cloud.lay(p.flight.position, WAKE_PUFF);
  sim.step(DT, controls(sim));
  assert.ok(Math.abs(500 - p.dmg.shield - rate * DT) < 1e-9, 'in it, its rate');
  sim.cloud.clear();
  let clung = 0, at = 0;
  for (let i = 1; i <= 8 / DT; i++) {
    p.flight.position.set(0, 0, 900); // far from its wake
    const was = p.dmg.shield;
    sim.step(DT, controls(sim));
    if (p.dmg.shield < was) { clung++; assert.ok(Math.abs(was - p.dmg.shield - (rate * DT) / 3) < 1e-9, 'a third of it'); }
    if (p.dmg.shield > was && at === 0) at = i * DT;
  }
  assert.ok(Math.abs(clung * DT - CLING.time) < 2 * DT, `clung for ${(clung * DT).toFixed(2)} s`);
  assert.ok(Math.abs(at - CLING.time - p.dmg.regenDelay) < 3 * DT, `the refill began ${at.toFixed(2)} s after leaving it`);
});

test("a shed's fresh skin takes the acid off you", () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = boss.ai.spit = Infinity;
  const p = sim.player;
  p.acid = CLING.time;
  p.ability = { id: 'shed', active: 0 };
  sim.step(DT, controls(sim));
  assert.ok(p.acid > 0);
  p.ability.active = 1;
  sim.step(DT, controls(sim));
  assert.equal(p.acid, 0);
});

test('the acid on you goes with its boss', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = boss.ai.spit = Infinity;
  sim.cloud.lay(sim.player.flight.position, WAKE_PUFF);
  sim.step(DT, controls(sim));
  assert.ok(sim.player.acid > 0);
  for (const n of boss.parts.filter((p) => p.role === 'node')) n.dmg.hull = 0.001;
  boss.dmg.hull = 0.001;
  shoot(sim, boss.flight.position, 1000);
  assert.equal(boss.alive, false);
  assert.equal(sim.player.acid, 0);
});

// ---------- the boss stage ----------

/** A run of sector `n` planned with `boss`, its waves skipped, up to the boss's arrival (invincible). */
function stageSim(n, boss, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: n, boss } });
  sim.invincible = true;
  const events = [];
  for (let w = 0; w < sim.waveTotal; w++) {
    for (let i = 0; i < Math.round(((w === 0 ? ARRIVE_TIME : BREATHER) + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
    sim.skipWave();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  for (let i = 0; i < Math.round((BOSS_DELAY + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return { sim, events };
}

test('a sector planned with a leviathan ends with one, named in its warning and its clear', () => {
  const { sim, events } = stageSim(5, 'leviathan');
  assert.deepEqual(ofType(events, 'bossWarning').map((e) => e.role), ['leviathan']);
  assert.equal(sim.boss?.role, 'leviathan');
  sim.skipWave();
  const ev = [];
  for (let i = 0; i < 3; i++) { sim.step(DT, controls(sim)); ev.push(...sim.drainEvents()); }
  assert.deepEqual(ofType(ev, 'sectorClear').map((e) => e.role), ['leviathan']);
  assert.equal(ofType(ev, 'gateOpen').length, 1);
  assert.equal(sim.enemies.filter((e) => e.alive).length, 0, 'its body and nodes go with it');
});

test('the leviathan fight ends: a pilot that shoots the nodes, then the head, on the lead, brings a sector-5 leviathan down', () => {
  for (const seed of [1, 2, 3]) {
    const { sim } = stageSim(5, 'leviathan', seed);
    assert.equal(sim.boss?.role, 'leviathan');
    let opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim, { lead: true })); // its coil sweeps its nodes round the pilot: it aims on the lead
      opened = ofType(sim.drainEvents(), 'gateOpen').length > 0;
    }
    assert.ok(opened, `seed ${seed}: the leviathan still flies`);
  }
});
