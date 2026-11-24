import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, FORT_SHELL, FORT_SOW, createSim } from '../src/sim/world.js';
import { BOSS_ARMOR, BOSS_PHASES, GUARD_TEAR, boxContact, createMount, hullGap, hullOf, phaseOf, pin, shipHit } from '../src/sim/boss.js';
import { FORT_MINES, FORT_PULSE, FORT_TELL, FORT_TURN, ROLE_STATS, aiControls, targetable } from '../src/sim/ai.js';
import { bossPool } from '../src/sim/run.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls } from './simkit.js';
import { checkBoxes, pilot } from './bosskit.js';

const DEG = Math.PI / 180;
const ofType = (events, type) => events.filter((e) => e.type === type);
const total = (d) => d.hull + d.shield;

// ---------- the frame: turned boxes, turning rings, parts riding parts ----------

/** A ship at the origin, unturned, whose hull is `boxes`. */
const boxed = (boxes) => ({ hull: hullOf({ boxes }), radius: 10, flight: { position: new Vector3(), quaternion: new Quaternion() } });

test('a hull box may be turned about the upright axis: it is hit, measured and pushed out along its own axes', () => {
  const ship = boxed([[0, 0, 0, 4, 1, 1, 45 * DEG]]); // a long box laid along the diagonal x = -z
  const along = new Vector3(-1, 0, 1).normalize().multiplyScalar(3.5); // inside it, near one end
  const across = new Vector3(1, 0, 1).normalize().multiplyScalar(3.5); // outside it, beside its middle
  assert.ok(hullGap(ship, along) < 0, 'inside, along its length');
  assert.ok(hullGap(ship, across) > 2, `outside, across it (${hullGap(ship, across)})`);
  assert.ok(Math.abs(hullGap(ship, new Vector3(1, 0, 1).normalize().multiplyScalar(2)) - 1) < 1e-9, "1 out from its face, which is 1 out across it");
  assert.notEqual(shipHit(ship, along.clone().setY(5), along.clone().setY(-5), 0, 1), null, 'a shot down through one end hits');
  assert.equal(shipHit(ship, across.clone().setY(5), across.clone().setY(-5), 0, 1), null, 'one beside it misses');
  const n = new Vector3();
  boxContact(ship, ship.hull.boxes[0], new Vector3(1, 0, 1).normalize().multiplyScalar(0.9), n);
  assert.ok(n.distanceTo(new Vector3(1, 0, 1).normalize()) < 1e-9, `out through its own face: ${n.toArray()}`);
});

test('a box with no turn is as before', () => {
  const ship = boxed([[0, 0, 0, 4, 1, 1]]);
  assert.ok(Math.abs(hullGap(ship, new Vector3(0, 0, 2)) - 1) < 1e-9);
  assert.ok(hullGap(ship, new Vector3(3.5, 0, 0)) < 0);
});

test('a ring mount turns its ring about its axis by its spin, and a part mounted on the ring rides it', () => {
  const host = { flight: { position: new Vector3(5, 0, 0), quaternion: new Quaternion(), velocity: new Vector3(1, 2, 3) } };
  const ring = { radius: 30, ai: {}, flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } };
  ring.mount = createMount(host, { kind: 'ring', normal: [1, 0, 0], spin: 90 * DEG, turn: -1 });
  pin(ring);
  assert.ok(ring.flight.position.distanceTo(host.flight.position) < 1e-9, 'centred on its host');
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(ring.flight.quaternion).distanceTo(new Vector3(1, 0, 0)) < 1e-9, 'its axis along the normal');
  const gap = new Vector3(0, 0, -1).applyQuaternion(ring.flight.quaternion);
  assert.ok(Math.abs(gap.x) < 1e-9 && Math.abs(gap.length() - 1) < 1e-9, 'its own -Z turned in its plane');
  assert.ok(Math.abs(gap.angleTo(new Vector3(0, 0, -1)) - 90 * DEG) < 1e-9, 'a quarter turn');
  const turret = { radius: 2.5, ai: {}, flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } };
  turret.mount = createMount(host, { kind: 'turret', on: ring, pos: [0, 0, -30], normal: [0, 0, -1], cone: 0.5 });
  pin(turret);
  const seat = gap.clone().multiplyScalar(30 + 2.5 * 0.35).add(host.flight.position);
  assert.ok(turret.flight.position.distanceTo(seat) < 1e-9, `on the ring's turned rim: ${turret.flight.position.toArray()}`);
  assert.ok(turret.mount.up.distanceTo(gap) < 1e-9, 'facing out from it');
  assert.equal(turret.mount.cone, 0.5);
  ring.mount.spin += 90 * DEG;
  pin(ring);
  pin(turret);
  assert.ok(turret.mount.up.distanceTo(new Vector3(0, 0, -1).applyQuaternion(ring.flight.quaternion)) < 1e-9, 'it turns with the ring');
});

// ---------- the plan ----------

test('a ringfort plan is flat or crossed: a core, two rings round it turning counter to each other, three pylons between them', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'ringfort');
    designs.add(p.design);
    assert.ok(p.radius >= 55 && p.radius <= 65, `radius ${p.radius}`);
    assert.equal(p.guns.length, 0);
    const rings = p.mounts.filter((m) => m.kind === 'ring'), pylons = p.mounts.filter((m) => m.kind === 'pylon');
    assert.equal(p.mounts.length, 5);
    assert.equal(rings.length, 2);
    assert.deepEqual(rings.map((m) => m.turn), [1, -1], 'counter-turning');
    const [inner, outer] = rings;
    assert.ok(inner.size < outer.size && outer.size <= 1, `ring shares ${inner.size}, ${outer.size}`);
    assert.deepEqual(inner.normal, [0, 1, 0]);
    assert.deepEqual(outer.normal, p.design === 'flat' ? [0, 1, 0] : [1, 0, 0]);
    assert.equal(pylons.length, 3);
    for (const m of pylons) {
      const r = Math.hypot(...m.pos) / p.radius;
      assert.ok(r > inner.size && r < outer.size, `a pylon ${r.toFixed(2)} of the radius out, between the rings`);
      assert.ok(Math.abs(Math.hypot(...m.normal) - 1) < 1e-9);
    }
    checkBoxes(assert, p, 'ringfort');
  }
  assert.deepEqual([...designs].sort(), ['crossed', 'flat']);
});

test('a ring is a band of boxes round its axis, dark through its gap quarter, with four turrets along the rest', () => {
  for (let seed = 0; seed < 10; seed++) {
    const r = planShip(createRng(seed), 'ring', 40);
    assert.equal(r.radius, 40);
    assert.ok(r.boxes.length >= 16);
    for (const b of r.boxes) {
      const out = Math.hypot(b[0], b[2]);
      assert.ok(out > 32 && out < 38, `a band box ${out.toFixed(1)} out`);
      assert.equal(b[1], 0);
      const tangent = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), b[6]);
      assert.ok(Math.abs(tangent.dot(new Vector3(b[0], 0, b[2]).normalize())) < 1e-9, 'laid along the band');
    }
    const gapAngle = (pos) => Math.abs(Math.atan2(pos[0], -pos[2]));
    const dark = r.parts.filter((x) => x.kind === 'band' && x.material === 'dark');
    assert.ok(dark.length > 0 && dark.every((x) => gapAngle(x.pos) < Math.PI / 4 + 1e-9), 'the dark sections are its gap');
    assert.ok(r.parts.filter((x) => x.material === 'glow').every((x) => gapAngle(x.pos) > Math.PI / 4), 'no lights in the gap');
    assert.equal(r.mounts.length, 4);
    for (const m of r.mounts) {
      assert.equal(m.kind, 'turret');
      assert.ok(gapAngle(m.pos) > Math.PI / 4 + 0.2, 'none in the gap');
      assert.ok(m.cone > 0 && m.cone < 1, 'a cone of fire');
    }
  }
});

test("a boss's parts may carry parts of their own: a ringfort's rings carry its turrets, which share one design", () => {
  const host = planShip(createRng(3), 'ringfort');
  const parts = bossParts(host, 3);
  assert.deepEqual(parts.map((p) => p.role), ['ring', 'ring', 'pylon', 'pylon', 'pylon', ...Array(8).fill('turret')]);
  assert.ok(Math.abs(parts[0].plan.radius - parts[0].mount.size * host.radius) < 1e-9, 'a ring is planned at its share of the radius');
  assert.equal(parts[0].plan.design, parts[1].plan.design, 'the rings share a design');
  const turrets = parts.filter((p) => p.role === 'turret');
  assert.deepEqual(turrets.map((p) => p.mount.on), [0, 0, 0, 0, 1, 1, 1, 1]);
  assert.ok(turrets.every((t) => t.plan.design === turrets[0].plan.design));
});

// ---------- the fight ----------

/** A quiet arena with a ringfort 300 ahead of the player; the player mortal with a deep hull. */
function fortArena({ seed = 5, at = new Vector3(0, 0, -300), loadout = {}, tuning = {} } = {}) {
  const sim = arena(loadout, tuning, seed);
  const boss = sim.spawnBoss(at, 'ringfort');
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  d.shield = d.shieldMax = 0;
  return { sim, boss, rings: boss.parts.filter((p) => p.role === 'ring'), turrets: boss.parts.filter((p) => p.role === 'turret'), pylons: boss.parts.filter((p) => p.role === 'pylon') };
}

/** Where a ring's gap points, in the world: the middle of its dark quarter (its own -Z). */
const gapOf = (ring) => new Vector3(0, 0, -1).applyQuaternion(ring.flight.quaternion);
const steps = (sim, seconds, make = () => controls(sim)) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, make(i)); events.push(...sim.drainEvents()); }
  return events;
};

test('a ringfort arrives with two rings round its core, four turrets riding each, three pylons; it reads RINGFORT, ARMORED', () => {
  const { sim, boss, rings, turrets, pylons } = fortArena();
  assert.equal(rings.length, 2);
  assert.equal(turrets.length, 8);
  assert.equal(pylons.length, 3);
  for (const ring of rings) assert.ok(ring.flight.position.distanceTo(boss.flight.position) < 1e-9);
  for (const t of turrets) {
    const r = t.mount.on.radius, d = t.flight.position.distanceTo(boss.flight.position);
    assert.ok(d > r * 0.8 && d < r, `a turret ${d.toFixed(1)} out on a ring of ${r.toFixed(1)}`);
  }
  assert.equal(bossBar(sim).name, 'RINGFORT');
  assert.equal(bossBar(sim).armored, true);
  assert.deepEqual(bossBar(sim).marks, [0.6, 0.3]);
  assert.equal(1 + rings.length + turrets.length + pylons.length, 14, 'its draw cost: 14 ships');
});

test('its rings turn counter to each other at 10°/s, then 18°/s, and lock in phase 3', () => {
  const { sim, boss, rings } = fortArena();
  sim.invincible = true;
  const rates = [1, 2, 3].map((phase) => {
    boss.phase = phase;
    const before = rings.map((r) => r.mount.spin);
    steps(sim, 1);
    return rings.map((r, i) => Math.round((r.mount.spin - before[i]) / DEG));
  });
  assert.deepEqual(rates, [[10, -10], [18, -18], [0, 0]]);
  assert.deepEqual(BOSS_PHASES.ringfort.map((p) => p.fire), [1, 0.7, 0.5]);
});

/** Which of the fort's turrets would fire at a still player in direction `dir` from the core, `range` out. */
function firing(sim, boss, turrets, dir, range = 300) {
  const p = sim.player.flight;
  p.position.copy(dir).normalize().multiplyScalar(range).add(boss.flight.position);
  p.velocity.set(0, 0, 0);
  return turrets.filter((t) => aiControls(t, sim, DT).fire);
}

test('the gaps line up 9 s in, then every 18 s in phase 1, opening a blind lane down which no turret fires; elsewhere one does', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { sim, boss, rings, turrets } = fortArena({ seed });
    sim.invincible = true;
    const label = `seed ${seed} (${boss.plan.design})`;
    assert.ok(gapOf(rings[0]).angleTo(gapOf(rings[1])) > Math.PI / 2 - 1e-6, `${label}: they start apart`);
    let best = Infinity, at = -1;
    steps(sim, 12, (i) => {
      const a = gapOf(rings[0]).angleTo(gapOf(rings[1]));
      if (a < best) { best = a; at = i * DT; }
      return controls(sim);
    });
    assert.ok(best < 0.02, `${label}: closest ${best}`);
    assert.ok(Math.abs(at - 9) < 0.2, `${label}: lined up at ${at}`);
    boss.phase = 3; // locked, so they hold still while we look
    for (const r of rings) r.mount.spin = r.mount.turn * Math.PI; // lined up again, the other way
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const down = gapOf(rings[0]);
    assert.ok(down.angleTo(gapOf(rings[1])) < 1e-6);
    assert.equal(firing(sim, boss, turrets, down).length, 0, `${label}: the lane is blind`);
    const side = new Vector3().crossVectors(down, new Vector3(0.3, 1, 0.2)).normalize();
    for (const dir of [down.clone().negate(), side, side.clone().negate(), new Vector3(0, 1, 0), new Vector3(0, -1, 0)]) {
      assert.ok(firing(sim, boss, turrets, dir).length > 0, `${label}: covered toward ${dir.toArray().map((v) => v.toFixed(2))}`);
    }
  }
});

/** Fire a player bolt of `damage` from `from` at `at`, and let it land; returns the events. */
function shootAt(sim, from, at, damage, pierce = 1) {
  const dir = at.clone().sub(from).normalize();
  sim.projectiles.spawn({ pos: from.clone(), vel: dir.multiplyScalar(800), damage, owner: 'player', life: 1, radius: 0.6, pierce });
  return steps(sim, 12 * DT);
}

/** A point on the middle of a ring's band, at its turn `angle` round from its gap, and the ring's axis there. */
function onBand(ring, angle = 0) {
  const at = new Vector3(Math.sin(angle), 0, -Math.cos(angle)).multiplyScalar(ring.radius * 0.8625).applyQuaternion(ring.flight.quaternion).add(ring.flight.position);
  return { at, up: new Vector3(0, 1, 0).applyQuaternion(ring.flight.quaternion) };
}

/** A point outside a ring's band, `out` past it along the line from the core through the band at its turn `angle`. */
function pastBand(boss, ring, angle, out) {
  const { at } = onBand(ring, angle), dir = at.clone().sub(boss.flight.position).normalize();
  return { at, dir, from: at.clone().addScaledVector(dir, out) };
}

test('a ring stops a shot fired at the core through it, takes nothing and passes nothing on; it is never a target', () => {
  const { sim, boss, rings } = fortArena();
  boss.ai.timer = Infinity;
  const { from } = pastBand(boss, rings[0], Math.PI, 40);
  const before = total(boss.dmg), ring = rings.map((r) => total(r.dmg));
  const events = shootAt(sim, from, boss.flight.position, 100);
  assert.equal(total(boss.dmg), before, 'the core took nothing');
  assert.deepEqual(rings.map((r) => total(r.dmg)), ring, 'nor the rings');
  assert.ok(rings.every((r) => r.alive));
  const hits = ofType(events, 'hit');
  assert.equal(hits.length, 1, 'one hit');
  assert.ok(rings.some((r) => r.id === hits[0].targetId), 'on a ring');
  assert.equal(hits[0].effect, 'weak');
  let mine = 0;
  sim.projectiles.forEachActive((b) => { if (b.owner === 'player') mine++; });
  assert.equal(mine, 0, 'the bolt stopped there');
  for (const r of rings) assert.equal(targetable(r), false);
  assert.equal(targetable(boss), true);
});

test('a piercing slug and the lance stop at a ring too, short of the core', () => {
  {
    const { sim, boss, rings } = fortArena();
    boss.ai.timer = Infinity;
    const before = total(boss.dmg);
    shootAt(sim, pastBand(boss, rings[0], Math.PI, 40).from, boss.flight.position, 100, 5);
    assert.equal(total(boss.dmg), before, 'the slug stopped at the ring');
  }
  const { sim, boss, rings } = fortArena({ loadout: { secondaries: [{ id: 'lance', level: 1 }, null, null] }, tuning: { aimAssist: 0 } });
  boss.ai.timer = Infinity;
  const { dir, from } = pastBand(boss, rings[0], Math.PI, 100), p = sim.player.flight;
  const hold = (extra) => {
    p.position.copy(from);
    p.velocity.set(0, 0, 0);
    p.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), dir.clone().negate());
    return controls(sim, extra);
  };
  const before = total(boss.dmg);
  const events = [...steps(sim, 1.3, () => hold({ secondary: true })), ...steps(sim, 2 * DT, () => hold())];
  const beam = ofType(events, 'beam').find((e) => e.owner === 'player');
  assert.ok(beam, 'the lance fired');
  assert.equal(total(boss.dmg), before, 'the core took nothing');
  assert.ok(beam.to.distanceTo(boss.flight.position) > rings[0].radius * 0.7, `the beam ended at a ring, ${beam.to.distanceTo(boss.flight.position).toFixed(1)} from the core`);
});

test('a blast on a ring takes nothing from it, and sparks where it met the band', () => {
  const { sim, boss, rings } = fortArena();
  boss.ai.timer = Infinity;
  const { at } = onBand(rings[1], Math.PI);
  const ring = total(rings[1].dmg);
  sim.ordnance.spawn({ kind: 'flak', pos: at, vel: new Vector3(0, 0, -1), damage: 30, blast: 6, fuse: 0, life: 0.001, owner: 'player' });
  const hits = ofType(steps(sim, 3 * DT), 'hit').filter((e) => e.targetId === rings[1].id);
  assert.equal(total(rings[1].dmg), ring);
  assert.equal(hits.length, 1);
  assert.ok(hits[0].pos.distanceTo(at) < 6, `the spark ${hits[0].pos.distanceTo(at).toFixed(1)} from the blast, not at the core`);
});

test("inside its radius the core pulses, a shock ring every FORT_PULSE, its belt flaring first; from outside it never does", () => {
  const spots = { 'above the core': (r) => new Vector3(0, 0.75 * r, 0), 'inside the inner ring': (r) => new Vector3(0.45 * r, 0, 0) };
  for (const [label, spot] of Object.entries(spots)) {
    const { sim, boss } = fortArena();
    boss.ai.timer = Infinity;
    const p = sim.player.flight, before = sim.player.dmg.hull;
    let tell = false;
    const events = steps(sim, 2 * FORT_PULSE + 0.5, () => {
      p.position.copy(spot(boss.radius).applyQuaternion(boss.flight.quaternion).add(boss.flight.position));
      p.velocity.set(0, 0, 0);
      if (boss.ai.pulse < FORT_TELL) tell = true;
      return controls(sim);
    });
    assert.equal(ofType(events, 'shockRing').filter((e) => e.id === boss.id).length, 2, label);
    assert.ok(tell, `${label}: its belt flared first`);
    assert.ok(sim.player.dmg.hull < before, `${label}: it hurt`);
  }
  const { sim, boss } = fortArena(); // the player 300 off
  boss.ai.timer = Infinity;
  const events = steps(sim, 2 * FORT_PULSE + 0.5);
  assert.equal(ofType(events, 'shockRing').length, 0, 'none from outside');
  assert.ok(boss.ai.pulse > FORT_TELL, 'nor a flare');
});

test("a ringfort's rings break the rocks they pass through", () => {
  const { sim, boss, rings } = fortArena();
  boss.ai.timer = Infinity;
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && a.radius < 6);
  rock.pos.copy(onBand(rings[1], Math.PI).at);
  sim.obstacleGrid.clear();
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  sim.step(DT, controls(sim));
  assert.equal(rock.alive, false);
});

/** A direction off both rings' planes, whichever the design. */
const clear = (rings) => {
  const axis = new Vector3(1, 1, 1).normalize().applyQuaternion(rings[0].mount.host.flight.quaternion);
  for (const r of rings) assert.ok(Math.abs(axis.dot(new Vector3(0, 1, 0).applyQuaternion(r.flight.quaternion))) > 0.4);
  return axis;
};

test('a shot clear of the rings reaches the core, armoured while a pylon stands', () => {
  const { sim, boss, rings } = fortArena();
  boss.ai.timer = Infinity;
  const axis = clear(rings);
  boss.dmg.shield = 0;
  boss.dmg.regenTimer = 10;
  const before = boss.dmg.hull;
  shootAt(sim, boss.flight.position.clone().addScaledVector(axis, 120), boss.flight.position, 100);
  assert.ok(Math.abs(before - boss.dmg.hull - 100 * BOSS_ARMOR) < 1e-6, `took ${before - boss.dmg.hull}`);
});

test('each pylon destroyed tears 12% off the core; with all three gone it is not armoured', () => {
  const { sim, boss, pylons } = fortArena();
  boss.ai.timer = Infinity;
  for (const [k, p] of pylons.entries()) {
    const before = boss.dmg.hull;
    p.dmg.hull = 1;
    p.dmg.shield = 0;
    shootAt(sim, p.flight.position.clone().addScaledVector(p.mount.up, 30), p.flight.position, 10);
    assert.equal(p.alive, false, `pylon ${k} fell`);
    assert.ok(Math.abs(before - boss.dmg.hull - GUARD_TEAR * boss.dmg.hullMax) < 1e-6, `pylon ${k} tore ${before - boss.dmg.hull}`);
  }
  assert.equal(bossBar(sim).armored, false);
});

test("while a pylon stands the core's shield refills at 10/s, 3 s after its last hit; with none standing, it stays down", () => {
  const { sim, boss, pylons } = fortArena();
  sim.invincible = true;
  boss.ai.timer = Infinity;
  const d = boss.dmg;
  d.shield = 0;
  d.regenTimer = d.regenDelay;
  steps(sim, 2.9);
  assert.ok(d.shield < 1e-9, 'not before 3 s');
  steps(sim, 1.1);
  assert.ok(Math.abs(d.shield - 10) < 1.5, `about 10 a second later: ${d.shield}`);
  for (const p of pylons) p.alive = false;
  d.shield = 0;
  d.regenTimer = 0;
  steps(sim, 5);
  assert.equal(d.shield, 0, 'no pylon, no refill');
});

test("in phase 3 the core sows a shell of the tender's mines every 8 s, never more than its cap of its own", () => {
  const { sim, boss } = fortArena();
  sim.invincible = true;
  const mines = () => { let n = 0; sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === boss.id) n++; }); return n; };
  const still = () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };
  steps(sim, 12, still);
  assert.equal(mines(), 0, 'none before phase 3');
  boss.phase = 3;
  const counts = [];
  steps(sim, 30, (i) => {
    if (i % Math.round(1 / DT) === 0) counts.push(mines());
    return still();
  });
  assert.equal(counts[0], 0);
  assert.equal(Math.max(...counts), FORT_MINES, `${counts}`);
  const first = counts.findIndex((n) => n > 0), second = counts.findIndex((n) => n > counts[first]);
  assert.equal(counts[first], FORT_SOW, `a sowing lays ${FORT_SOW}: ${counts}`);
  assert.ok(Math.abs(second - first - 8) <= 1, `sowings 8 s apart: ${counts}`);
  sim.ordnance.forEachActive((o) => {
    if (o.source !== boss.id) return;
    const d = o.pos.distanceTo(boss.flight.position);
    assert.ok(d > FORT_SHELL[0] - 2 && d < FORT_SHELL[1] + 2, `a mine at rest ${d.toFixed(0)} out`);
  });
});

test('at its cap the core holds its next shell, flaring only before one it will sow', () => {
  const { sim, boss } = fortArena();
  sim.invincible = true;
  const mines = () => { let n = 0; sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === boss.id) n++; }); return n; };
  const still = () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };
  boss.phase = 3;
  boss.ai.timer = FORT_TELL; // its glow before its next shell about to start
  for (let k = 0; k < FORT_MINES; k++) {
    sim.ordnance.spawn({ kind: 'mine', pos: boss.flight.position.clone().add(new Vector3(0, 200 + 5 * k, 0)), vel: new Vector3(), damage: 1, blast: 1, fuse: 1, arm: 99, life: 6, owner: 'enemy', source: boss.id });
  }
  let flared = 0;
  steps(sim, 5.5, () => { if (boss.ai.timer < FORT_TELL) flared++; return still(); });
  assert.equal(flared, 0, 'no flare while it cannot sow');
  assert.equal(mines(), FORT_MINES);
  steps(sim, 0.6 + FORT_TELL + 0.2, () => { if (boss.ai.timer < FORT_TELL) flared++; return still(); });
  assert.equal(mines(), FORT_SOW, 'its old mines gone, it sowed');
  assert.ok(flared > 0, 'and flared first');
});

test('it holds station: within 500 it slows to a stop and turns slowly; beyond, it drifts after the player', () => {
  const { sim, boss } = fortArena();
  sim.invincible = true;
  const params = ROLE_STATS.ringfort.flight;
  const nose = () => new Vector3(0, 0, -1).applyQuaternion(boss.flight.quaternion);
  const still = () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };
  steps(sim, 6, still);
  assert.ok(boss.flight.velocity.length() < 0.5, `still: ${boss.flight.velocity.length()}`);
  const was = nose();
  steps(sim, 2, still);
  const turned = was.angleTo(nose()) / 2;
  assert.ok(Math.abs(turned - FORT_TURN) < FORT_TURN * 0.2, `turning ${turned} rad/s`);
  sim.player.flight.position.copy(boss.flight.position).add(new Vector3(900, 0, 0));
  const start = boss.flight.position.clone();
  steps(sim, 20, still);
  const moved = boss.flight.position.clone().sub(start);
  assert.ok(moved.x > 50, `drifted ${moved.toArray().map(Math.round)}`);
  assert.ok(boss.flight.velocity.length() <= params.maxSpeed + 1e-6);
});

test('flying into a ring pushes the ship out of it', () => {
  const { sim, boss, rings } = fortArena();
  sim.invincible = true;
  boss.ai.timer = Infinity;
  const outer = rings[1], { at, up } = onBand(outer, Math.PI);
  const p = sim.player;
  p.flight.position.copy(at).addScaledVector(up, 1);
  p.flight.velocity.copy(up).multiplyScalar(-20);
  sim.step(DT, controls(sim));
  sim.drainEvents();
  assert.ok(hullGap(outer, p.flight.position) > 0, `outside the band: ${hullGap(outer, p.flight.position)}`);
});

test('its phases are announced as its hull falls', () => {
  const { sim, boss, rings } = fortArena();
  sim.invincible = true;
  boss.dmg.shield = 0;
  for (const p of boss.parts) if (p.role === 'pylon') p.alive = false;
  boss.dmg.hull = boss.dmg.hullMax * 0.6 + 1;
  const axis = clear(rings);
  const ev = shootAt(sim, boss.flight.position.clone().addScaledVector(axis, 120), boss.flight.position, 10);
  assert.deepEqual(ofType(ev, 'bossPhase').map((e) => [e.role, e.phase]), [['ringfort', 2]]);
  assert.equal(phaseOf(boss).spin, BOSS_PHASES.ringfort[1].spin);
});

// ---------- the boss stage ----------

test('the ringfort joins the boss pool from sector 4', () => {
  assert.ok(!bossPool(3).includes('ringfort'));
  for (const s of [4, 6, 9]) assert.deepEqual(bossPool(s), ['carrier', 'dreadnought', 'leviathan', 'ringfort']);
});

/** A run of sector `n` planned with `boss`, its waves skipped, up to the boss's arrival (invincible). */
function stageSim(n, boss, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: n, boss } });
  sim.invincible = true;
  for (let w = 0; w < sim.waveTotal; w++) {
    steps(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1);
    sim.skipWave();
    steps(sim, DT);
  }
  steps(sim, BOSS_DELAY + 0.1);
  return sim;
}

test('the ringfort fight ends: a pilot that shoots the pylons, then the core, brings a sector-4 ringfort down', () => {
  for (const seed of [1, 2, 3]) {
    const sim = stageSim(4, 'ringfort', seed);
    assert.equal(sim.boss?.role, 'ringfort');
    let opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim));
      opened = ofType(sim.drainEvents(), 'gateOpen').length > 0;
    }
    assert.ok(opened, `seed ${seed}: the ringfort still stands`);
    assert.equal(sim.enemies.filter((e) => e.alive && e.mount).length, 0, 'its parts go with it');
  }
});
