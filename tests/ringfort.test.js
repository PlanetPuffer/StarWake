import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, ENEMY_MINE, FORT_SHELL, FORT_SOW, createSim } from '../src/sim/world.js';
import { BOSS_ARMOR, BOSS_PHASES, GUARD_TEARS, solidContact, createMount, hullGap, hullOf, hullPoint, phaseOf, pin, shipHit } from '../src/sim/boss.js';
import { CORE_FLAK, FORT_MINES, FORT_PULSE, FORT_TELL, FORT_TURN, ROLE_STATS, aiControls, cannonGlow, targetable } from '../src/sim/ai.js';
import { ON_AIM, barrel, gunPoint } from '../src/sim/pivots.js';
import { bossPool } from '../src/sim/run.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls, landed } from './simkit.js';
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
  solidContact(ship, ship.hull.solids[0], new Vector3(1, 0, 1).normalize().multiplyScalar(0.9), n);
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
    assert.equal(p.guns.length, 2, 'its guns are its two core cannons');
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

/** A ringfort plan's core cannons from its gun mounts: each one's pivot, its barrel's length and its droop. */
const cannonsOf = (p) => p.pivots.map((v, k) => ({ pivot: v.at, barrel: new Vector3(...v.at).distanceTo(new Vector3(...p.guns[k])), droop: -v.pitch[0] }));

/** World direction `dir` in a fort's own frame. */
const inFort = (boss, dir) => dir.applyQuaternion(boss.flight.quaternion.clone().invert());

/** Turn a fort's cannon onto the player (its clock held off, so it fires nothing): its mount turns at its own rate. */
function settle(sim, boss) {
  for (let i = 0; i < 6 / DT; i++) {
    boss.ai.cannon = 1;
    aiControls(boss, sim, DT);
  }
}

test("a ringfort's core carries a flak cannon in each cap: a drum, a wide barrel and a glowing muzzle about its pivot, upper and lower", () => {
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'ringfort');
    assert.equal(cannonsOf(p).length, 2);
    const [upper, lower] = cannonsOf(p);
    for (const c of cannonsOf(p)) {
      assert.equal(c.pivot[0], 0);
      assert.equal(c.pivot[2], 0);
      assert.ok(c.barrel > 0);
    }
    assert.ok(upper.pivot[1] > 0 && Math.abs(lower.pivot[1] + upper.pivot[1]) < 1e-9, 'mirror images, the upper first');
    assert.equal(upper.barrel, lower.barrel);
    const towers = p.parts.filter((x) => x.kind === 'tower');
    assert.ok(upper.pivot[1] > Math.max(...towers.map((t) => t.pos[1])), 'seated on top of the upper cap');
    for (const k of [0, 1]) {
      const own = p.parts.filter((x) => x.pivot === k), pivot = new Vector3(...cannonsOf(p)[k].pivot);
      assert.ok(own.some((x) => x.kind === 'drum') && own.some((x) => x.kind === 'bore') && own.some((x) => x.kind === 'muzzle' && x.material === 'glow'));
      for (const x of own) assert.ok(new Vector3(...x.pos).distanceTo(pivot) <= cannonsOf(p)[k].barrel * 1.01, `its ${x.kind} lies about its pivot`);
    }
    const drum = p.parts.find((x) => x.kind === 'drum' && x.pivot === 0);
    const top = new Vector3(0, upper.pivot[1] + drum.size[1] / 2, 0);
    assert.ok(hullOf(p).solids.some((b) => Math.abs(top.y - b.center.y) <= b.half.y + 1e-9 && b.half.x > 0), "the drum's top is inside the core's hit shape");
  }
});

test("a cannon's barrel stands clear of its cap at any heading, dipped as far as its droop, its muzzle past the cap's edge", () => {
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'ringfort');
    const cap = p.parts.find((x) => x.kind === 'tower' && x.pos[1] > 0), face = cap.pos[1] + cap.size[1] / 2, half = cap.size[0] / 2;
    const c = cannonsOf(p)[0], pivot = new Vector3(...c.pivot), drum = p.parts.find((x) => x.kind === 'drum' && x.pivot === 0);
    const rim = p.parts.find((x) => x.kind === 'muzzle' && x.pivot === 0).size[0] / 2; // the barrel's widest
    assert.ok(c.droop > 0.15, `seed ${seed}: it dips ${(c.droop / DEG).toFixed(1)}°`);
    assert.ok(c.pivot[1] - drum.size[1] / 2 < face, `seed ${seed}: its drum seated into the cap`);
    for (let h = 0; h < 360; h += 5) {
      const dir = new Vector3(Math.sin(h * DEG) * Math.cos(c.droop), -Math.sin(c.droop), -Math.cos(h * DEG) * Math.cos(c.droop));
      for (let s = 0; s <= 40; s++) {
        const at = pivot.clone().addScaledVector(dir, (c.barrel * s) / 40);
        if (at.distanceTo(pivot) < drum.size[0] / 2) continue; // inside the drum
        if (Math.abs(at.x) <= half && Math.abs(at.z) <= half) assert.ok(at.y - rim >= face, `seed ${seed}: at ${h}° its barrel ${(at.y - rim - face).toFixed(4)} into the cap`);
      }
      const end = pivot.clone().addScaledVector(dir, c.barrel);
      assert.ok(Math.max(Math.abs(end.x), Math.abs(end.z)) > half, `seed ${seed}: at ${h}° its muzzle past the cap's edge`);
    }
  }
});

test("the cannon takes no draws: a seed's ringfort keeps its design, its radius and the stream after it", () => {
  const before = [['crossed', 56.462, 0.467328], ['crossed', 64.8105, 0.968378], ['crossed', 60.3796, 0.875288], ['crossed', 55.7493, 0.763005], ['crossed', 55.8184, 0.233997], ['flat', 61.2318, 0.085137]]; // at ab7d88e
  for (let seed = 0; seed < 6; seed++) {
    const r = createRng(seed), p = planShip(r, 'ringfort');
    assert.deepEqual([p.design, +p.radius.toFixed(4), +r.next().toFixed(6)], before[seed]);
  }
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
  const boss = landed(sim.spawnBoss(at, 'ringfort'));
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
  const shooting = new Set(); // those that fire once they have turned (each turns at its own rate)
  for (let i = 0; i < 4 / DT; i++) for (const t of turrets) if (aiControls(t, sim, DT).fire) shooting.add(t);
  return [...shooting];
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
  shootAt(sim, boss.flight.position.clone().addScaledVector(axis, 120), boss.flight.position, 30); // light enough to land in full (see staying.js)
  assert.ok(Math.abs(before - boss.dmg.hull - 30 * BOSS_ARMOR) < 1e-6, `took ${before - boss.dmg.hull}`);
});

test('each pylon destroyed tears its third of 12% off the core; with all three gone it is not armoured', () => {
  const { sim, boss, pylons } = fortArena();
  boss.ai.timer = Infinity;
  for (const [k, p] of pylons.entries()) {
    const before = boss.dmg.hull;
    p.dmg.hull = 1;
    p.dmg.shield = 0;
    shootAt(sim, p.flight.position.clone().addScaledVector(p.mount.up, 30), p.flight.position, 10);
    assert.equal(p.alive, false, `pylon ${k} fell`);
    assert.ok(Math.abs(before - boss.dmg.hull - (GUARD_TEARS / pylons.length) * boss.dmg.hullMax) < 1e-6, `pylon ${k} tore ${before - boss.dmg.hull}`);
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
    if (o.kind !== 'mine' || o.source !== boss.id) return; // not its cannon's shells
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

// ---------- the core's flak cannon ----------

/**
 * A fort arena whose turrets are silenced, the player `range` out along `dir` from the core, flying `along` at cruise
 * (60), the cannon on their side turned onto them.
 */
function cannonArena({ dir = new Vector3(1, 0.4, 0), range = 400, along = new Vector3(0, 0, -1), speed = 60, seed = 5 } = {}) {
  const a = fortArena({ seed, at: new Vector3(0, 0, -600) });
  for (const t of a.turrets) t.alive = false;
  const p = a.sim.player.flight;
  p.position.copy(dir).normalize().multiplyScalar(range).add(a.boss.flight.position);
  p.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), along.clone().normalize());
  p.velocity.copy(along).normalize().multiplyScalar(speed);
  settle(a.sim, a.boss); // its cannon turned onto them, as it would be by the time it fires
  return a;
}

/** Steps until the core fires a shell (or `limit` seconds pass): the seconds it took, the shell, and its muzzle. */
function untilShell(sim, boss, limit = 10, make = () => controls(sim, { throttle: 1 })) {
  for (let i = 0; i < Math.round(limit / DT); i++) {
    sim.step(DT, make(i));
    const ev = sim.drainEvents().find((e) => e.type === 'flakFire' && e.owner === 'enemy');
    if (ev) {
      let shell = null;
      sim.ordnance.forEachActive((o) => { if (o.kind === 'flak' && o.source === boss.id) shell = o; });
      return { at: (i + 1) * DT, shell, pos: ev.pos };
    }
  }
  return null;
}

/** Steps until the shell bursts: the burst event and what the player lost meanwhile. */
function untilBurst(sim, make = () => controls(sim, { throttle: 1 })) {
  const d = sim.player.dmg, before = d.hull + d.shield;
  for (let i = 0; i < 600; i++) {
    sim.step(DT, make(i));
    const ev = sim.drainEvents().find((e) => e.type === 'burst' && e.kind === 'flak');
    if (ev) return { burst: ev, lost: before - d.hull - d.shield, at: sim.player.flight.position.clone() };
  }
  return null;
}

test("its core's flak is a fenced boss's fire: untyped, and fired for no side (see the sides design, Built: PR 2)", () => {
  const { sim, boss } = cannonArena();
  const { shell } = untilShell(sim, boss);
  assert.ok(shell, 'it fires');
  assert.deepEqual([shell.damageKind, shell.side], [null, null]);
});

test('its core fires a flak shell from the cap on the player\'s side, every CORE_FLAK.every times its phase\'s fire', () => {
  for (const [phase, fire] of [[1, 1], [3, 0.5]]) {
    const { sim, boss } = cannonArena();
    boss.phase = phase;
    boss.ai.cannon = CORE_FLAK.every * fire;
    const first = untilShell(sim, boss);
    assert.ok(first && Math.abs(first.at - CORE_FLAK.every * fire) < 2 * DT, `phase ${phase}: first at ${first?.at}`);
    const second = untilShell(sim, boss);
    assert.ok(Math.abs(second.at - CORE_FLAK.every * fire) < 2 * DT, `phase ${phase}: then ${second.at} apart`);
    const cap = hullPoint(boss, new Vector3(...boss.plan.pivots[0].at), new Vector3());
    assert.ok(Math.abs(second.pos.distanceTo(cap) - cannonsOf(boss.plan)[0].barrel) < 1e-6, 'from the upper cap\'s muzzle');
    assert.ok(Math.abs(second.shell.vel.clone().sub(boss.flight.velocity).length() - CORE_FLAK.speed) < 1e-6, `at ${CORE_FLAK.speed}`);
    assert.equal(second.shell.blast, CORE_FLAK.blast);
    assert.equal(second.shell.fuse, CORE_FLAK.fuse);
  }
});

test('its shell leads: it bursts where the player was heading, hurting them up to CORE_FLAK.damage times the damage scale', () => {
  for (const seed of [1, 2, 3]) {
    const { sim, boss } = cannonArena({ seed });
    sim.difficulty = { hull: 1, damage: 1.18 };
    boss.ai.cannon = 0.5;
    const shot = untilShell(sim, boss);
    const full = CORE_FLAK.damage * 1.18;
    assert.equal(shot.shell.damage, full, `seed ${seed}: its shell carries the damage scale`);
    const r = untilBurst(sim);
    assert.ok(r.burst.pos.distanceTo(r.at) < CORE_FLAK.fuse + sim.player.radius + 2, `seed ${seed}: burst ${r.burst.pos.distanceTo(r.at).toFixed(1)} from the player`);
    assert.ok(r.lost > full / 2 - 1e-6 && r.lost <= full + 1e-6, `seed ${seed}: lost ${r.lost}`);
  }
});

test("a shell that meets nothing bursts at the player's intercept, its life its flight there", () => {
  for (const seed of [1, 2, 3]) {
    const { sim, boss } = cannonArena({ seed });
    sim.invincible = true;
    boss.ai.cannon = 0.5;
    const p = sim.player.flight;
    let from = null, v = null;
    const shot = untilShell(sim, boss, 10, () => { from = p.position.clone(); v = p.velocity.clone(); return controls(sim, { throttle: 1 }); });
    const life = shot.shell.life;
    const stop = () => { p.velocity.set(0, 0, 0); return controls(sim); }; // it brakes dead as the shell leaves, off the shell's line
    let flown = 0, burst = null;
    for (let i = 0; i < 600 && !burst; i++) {
      sim.step(DT, stop());
      flown += DT;
      burst = sim.drainEvents().find((e) => e.type === 'burst' && e.kind === 'flak');
    }
    const intercept = from.clone().addScaledVector(v, life + DT); // where it was heading as the fort aimed (a step before the shell flew)
    assert.ok(Math.abs(flown - life) <= 2 * DT, `seed ${seed}: burst after ${flown.toFixed(3)} s of a ${life.toFixed(3)} s life`);
    assert.ok(burst.pos.distanceTo(intercept) < CORE_FLAK.speed * DT + 1, `seed ${seed}: burst ${burst.pos.distanceTo(intercept).toFixed(2)} from the intercept`);
  }
});

test("it leads on the player's motion relative to its own: a player flying alongside it is aimed at straight", () => {
  const { sim, boss } = cannonArena({ along: new Vector3(0, 0, -1) });
  boss.flight.velocity.copy(sim.player.flight.velocity); // the two fly together
  settle(sim, boss);
  boss.ai.cannon = DT / 2;
  const shot = untilShell(sim, boss, 1);
  const at = sim.player.flight.position.clone().sub(shot.pos).normalize(), aim = barrel(boss, boss.ai.cap, new Vector3());
  assert.ok(aim.angleTo(at) < 0.02, `aimed ${aim.angleTo(at).toFixed(4)} off the player`);
  assert.ok(untilBurst(sim).lost > 0, 'and it lands');
});

test('an intercept past its reach gets a shell that bursts at its reach', () => {
  const { sim, boss } = cannonArena({ dir: new Vector3(0, 0, 1), range: 600, along: new Vector3(0, 0, 1), speed: 150 });
  sim.invincible = true;
  boss.ai.cannon = DT / 2;
  assert.equal(aiControls(boss, sim, DT).act, 'flak');
  assert.ok(Math.abs(boss.ai.burst - CORE_FLAK.reach / CORE_FLAK.speed) < 1e-9, `its life ${boss.ai.burst}`);
});

test("a cannon holds its aim in the fort's own frame while the other fires, turning with the fort", () => {
  const { sim, boss } = cannonArena({ dir: new Vector3(1, 0.5, 0), speed: 0 });
  sim.invincible = true;
  boss.ai.cannon = 0.2;
  assert.ok(untilShell(sim, boss, 1, () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); }));
  const local = inFort(boss, barrel(boss, 0, new Vector3())), q = boss.flight.quaternion.clone();
  const up = new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion);
  sim.player.flight.position.addScaledVector(up, -400); // now below: the lower cannon's
  for (let i = 0; i < Math.round(3 / DT); i++) { sim.step(DT, controls(sim)); sim.player.flight.velocity.set(0, 0, 0); }
  assert.equal(boss.ai.cap, 1);
  assert.ok(boss.flight.quaternion.angleTo(q) > 2 * DEG, 'the fort turned');
  const now = barrel(boss, 0, new Vector3()), was = local.clone().applyQuaternion(boss.flight.quaternion);
  assert.ok(now.distanceTo(was) < 1e-9, 'the upper cannon kept its aim on the fort');
});

test('a cannon dips no further than its droop: a player low beside its cap gets the lowest aim it takes', () => {
  const { sim, boss } = cannonArena({ speed: 0 });
  sim.invincible = true;
  const up = new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion);
  const side = new Vector3(1, 0, 0).applyQuaternion(boss.flight.quaternion);
  sim.player.flight.position.copy(boss.flight.position).addScaledVector(side, boss.radius + 15).addScaledVector(up, 1); // just above its middle plane, close
  settle(sim, boss);
  boss.ai.cannon = DT / 2;
  assert.equal(aiControls(boss, sim, DT).act, 'flak');
  assert.equal(boss.ai.cap, 0);
  const { droop } = cannonsOf(boss.plan)[0], aim = inFort(boss, barrel(boss, 0, new Vector3()));
  assert.ok(Math.abs(aim.y + Math.sin(droop)) < 1e-9, `dipped ${(-Math.asin(aim.y) / DEG).toFixed(2)} of ${(droop / DEG).toFixed(2)} degrees`);
  assert.ok(aim.x > 0.9 * Math.cos(droop), "still on the player's heading");
});

test("the cap on its intercept's side fires: a player close beside the core diving through its middle plane is shot from below", () => {
  const { sim, boss } = cannonArena({ speed: 0 });
  sim.invincible = true;
  const up = new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion);
  const side = new Vector3(1, 0, 0).applyQuaternion(boss.flight.quaternion);
  sim.player.flight.position.copy(boss.flight.position).addScaledVector(side, boss.radius + 15).addScaledVector(up, 2); // just above its plane…
  sim.player.flight.velocity.copy(up).multiplyScalar(-80); // …and diving through it
  settle(sim, boss);
  boss.ai.cannon = DT / 2;
  assert.equal(aiControls(boss, sim, DT).act, 'flak');
  assert.equal(boss.ai.cap, 1, 'shot from the cap on the side the player has left');
  const { pivot, droop, barrel: length } = cannonsOf(boss.plan)[1];
  assert.ok(inFort(boss, barrel(boss, 1, new Vector3())).y < Math.sin(droop) - 1e-6, 'the lower cannon dipped as far as its droop: the pick gained nothing');
  const from = hullPoint(boss, new Vector3(...pivot), new Vector3());
  const intercept = from.clone().addScaledVector(barrel(boss, 1, new Vector3()), CORE_FLAK.speed * boss.ai.burst + length);
  const below = intercept.clone().sub(boss.flight.position).dot(up);
  assert.ok(below < 0, `its intercept ${below.toFixed(1)} off its plane`);
});

test('a player straight over a cap is shot at, the cannon turned all the way up onto them', () => {
  const { sim, boss } = cannonArena({ speed: 0 });
  sim.invincible = true;
  const at = boss.flight.position.clone(), pose = boss.flight.quaternion.clone();
  const over = at.clone().addScaledVector(new Vector3(0, 1, 0).applyQuaternion(pose), 400);
  const hold = () => { // both held still: its aim is the player, not a lead
    boss.flight.position.copy(at); boss.flight.velocity.set(0, 0, 0); boss.flight.quaternion.copy(pose);
    sim.player.flight.position.copy(over); sim.player.flight.velocity.set(0, 0, 0);
    return controls(sim);
  };
  hold();
  settle(sim, boss);
  const fired = untilShell(sim, boss, 6, hold);
  assert.ok(fired, 'it fires');
  assert.equal(boss.ai.cap, 0, 'from its upper cap');
  const off = barrel(boss, boss.ai.cap, new Vector3()).angleTo(sim.player.flight.position.clone().sub(fired.pos));
  assert.ok(off < ON_AIM, `its barrel ${(off / DEG).toFixed(2)}° off them`);
});

test('a player who changes course after the shell leaves is clear of its burst', () => {
  const { sim, boss } = cannonArena();
  boss.ai.cannon = 0.5;
  assert.ok(untilShell(sim, boss));
  const r = untilBurst(sim, () => controls(sim, { aimDir: new Vector3(0, 1, 0), throttle: 1, boost: true }));
  assert.ok(r.burst.pos.distanceTo(r.at) > CORE_FLAK.blast + sim.player.radius, `burst ${r.burst.pos.distanceTo(r.at).toFixed(1)} away`);
  assert.equal(r.lost, 0);
});

test('its muzzle glows over the last CORE_FLAK.tell before each shell, and only before a shell it will fire', () => {
  const { sim, boss } = cannonArena();
  boss.ai.cannon = 2;
  const glow = [];
  untilShell(sim, boss, 10, () => { glow.push(cannonGlow(boss)); return controls(sim, { throttle: 1 }); });
  const lit = glow.findIndex((g) => g > 0);
  assert.ok(Math.abs(glow.length - lit - CORE_FLAK.tell / DT) <= 2, `lit ${(glow.length - lit) * DT} s before the shell`);
  assert.ok(glow.at(-1) > 0.95, 'full as it fires');
  for (const [label, set] of [['out of reach', (s) => s.player.flight.position.set(0, 0, CORE_FLAK.reach + 100)], ['cloaked', (s) => { s.player.cloaked = true; }]]) {
    const a = cannonArena();
    a.boss.ai.cannon = 0.3;
    let lit2 = 0;
    const shot = untilShell(a.sim, a.boss, 3, (i) => { set(a.sim); a.sim.player.flight.velocity.set(0, 0, 0); if (i > 0 && cannonGlow(a.boss) > 0) lit2++; return controls(a.sim); }); // from its first step on
    assert.equal(shot, null, `${label}: no shell`);
    assert.equal(lit2, 0, `${label}: no glow`);
    assert.ok(a.boss.ai.cannon >= CORE_FLAK.tell, `${label}: its clock holds a tell off`);
  }
});

test('the cap on the player\'s side fires; a player exactly in its middle plane is shot from the upper', () => {
  for (const [label, y, k] of [['above', 0.5, 0], ['below', -0.5, 1], ['level', 0, 0]]) {
    const { sim, boss } = cannonArena({ dir: new Vector3(1, y, 0), speed: 0 });
    sim.step(DT, controls(sim)); // it turns a little first: level is level in its own frame
    const up = new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion);
    const rel = sim.player.flight.position.clone().sub(boss.flight.position);
    sim.player.flight.position.addScaledVector(up, -rel.dot(up) + (y === 0 ? 0 : Math.sign(y) * 150)); // exactly in, or well out of, its plane
    boss.ai.cannon = 0.2;
    const shot = untilShell(sim, boss, 2, () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); });
    const cap = hullPoint(boss, new Vector3(...boss.plan.pivots[k].at), new Vector3());
    assert.ok(Math.abs(shot.pos.distanceTo(cap) - cannonsOf(boss.plan)[k].barrel) < 1e-6, `${label}: from cannon ${k}`);
  }
});

test('a player just outside its radius over a cap is shot from the cap\'s muzzle, outside its hull; inside its radius the cannon holds', () => {
  const { sim, boss } = cannonArena({ dir: new Vector3(0, 1, 0), range: 0, speed: 0 });
  sim.player.flight.position.copy(boss.flight.position).addScaledVector(new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion), boss.radius + 10);
  settle(sim, boss);
  boss.ai.cannon = 0.2;
  const shot = untilShell(sim, boss, 2, () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); });
  assert.ok(shot && hullGap(boss, shot.pos) > 0, 'its muzzle is outside the core');
  assert.ok(shot.shell.vel.clone().sub(boss.flight.velocity).dot(new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion)) > 0, 'and it flies out');
  const inside = cannonArena({ range: 40, speed: 0 });
  inside.sim.invincible = true;
  inside.boss.ai.cannon = 0.2;
  let lit = 0;
  assert.equal(untilShell(inside.sim, inside.boss, 10, (i) => { inside.sim.player.flight.velocity.set(0, 0, 0); if (i > 0 && cannonGlow(inside.boss) > 0) lit++; return controls(inside.sim); }), null, 'inside: no shell');
  assert.equal(lit, 0, 'inside: no glow');
});

test('a shell and a sowing due in one step go on successive steps', () => {
  const { sim, boss } = cannonArena({ speed: 0 });
  sim.invincible = true;
  boss.phase = 3;
  boss.ai.cannon = DT / 2;
  boss.ai.timer = DT / 2;
  const acts = [];
  for (let i = 0; i < 3; i++) acts.push(aiControls(boss, sim, DT).act ?? null);
  assert.deepEqual(acts, ['flak', 'sow', null]);
});

test('with no lead to be had it aims at the player and its shell bursts at its reach', () => {
  const { sim, boss } = cannonArena({ dir: new Vector3(0, 0, 1), range: 300, along: new Vector3(0, 0, 1), speed: 300 });
  sim.invincible = true;
  const before = sim.player.flight.position.clone();
  settle(sim, boss);
  boss.ai.cannon = DT / 2;
  const c = aiControls(boss, sim, DT);
  assert.equal(c.act, 'flak');
  const k = boss.ai.cap, from = gunPoint(boss, k, new Vector3());
  assert.ok(barrel(boss, k, new Vector3()).angleTo(before.clone().sub(from)) < 1e-6, 'straight at the player from its muzzle, its barrel turned from the far side');
  assert.ok(Math.abs(boss.ai.burst - CORE_FLAK.reach / CORE_FLAK.speed) < 1e-9, 'its life the whole reach');
});

test('drawn, each cannon turns on a mount of its own at its pivot, its muzzle lit apart from the belt', async () => {
  const { buildShipMesh, shipGeometries } = await import('../src/render/ships.js');
  const { pickPalette } = await import('../src/gen/palettes.js');
  const plan = planShip(createRng(4), 'ringfort');
  const keys = Object.keys(shipGeometries(plan));
  for (const k of [0, 1]) assert.ok(keys.includes(`glow@elev${k}`) && keys.includes(`dark@elev${k}`), `cannon ${k}'s barrel: ${keys}`);
  const mesh = buildShipMesh(plan, { ...pickPalette(createRng(4), 'raider', 'ringfort'), finish: 'flesh' }); // flesh: no canvas textures in node
  for (const k of [0, 1]) {
    const group = mesh.getObjectByName(`pivot${k}`);
    assert.ok(group && group.children.length > 0, `cannon ${k} drawn`);
    assert.ok(group.position.distanceTo(new Vector3(...plan.pivots[k].at)) < 1e-9, 'at its pivot');
  }
  const muzzleOf = (k) => mesh.getObjectByName(`slide${k}`).children.find((m) => m.material.name === `pivot${k}`).material;
  const belt = mesh.children.find((m) => m.material?.name === 'glow').material, muzzle = muzzleOf(0);
  const before = belt.color.getHex();
  mesh.userData.setPivotGlow(0, 1);
  assert.equal(belt.color.getHex(), before, 'the belt stays as it was');
  assert.notEqual(muzzle, muzzleOf(1), 'each muzzle lit on its own');
  const lit = muzzle.color.r;
  mesh.userData.setPivotGlow(0, 0);
  assert.ok(muzzle.color.r < lit, 'the muzzle dims');
});

test('its shells in flight burst as they would after it dies', () => {
  const { sim, boss } = cannonArena();
  boss.ai.cannon = 0.5;
  assert.ok(untilShell(sim, boss));
  sim.killAllEnemies();
  assert.ok(untilBurst(sim), 'the shell still bursts');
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
  for (const s of [4, 6, 9]) assert.ok(bossPool(s).includes('ringfort'));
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

// ---------- the last phase's mines (boss offence design, §4) ----------

/** Its live mines, and one sown by the core now (the player still, far off). */
const fortMines = (sim, boss) => { const out = []; sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === boss.id) out.push(o); }); return out; };
function sown(seed) {
  const { sim, boss } = fortArena({ seed, at: new Vector3(0, 0, -600) });
  sim.invincible = true;
  boss.phase = 3;
  boss.ai.timer = 0;
  boss.ai.cannon = boss.ai.pulse = 1e9;
  const still = () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };
  return { sim, boss, still };
}

test('the last phase sows shells of 9, up to 18 of its own live', () => {
  assert.equal(FORT_SOW, 9);
  assert.equal(FORT_MINES, 18);
  const { sim, boss, still } = sown(5);
  let most = 0;
  steps(sim, 30, () => { most = Math.max(most, fortMines(sim, boss).length); return still(); });
  assert.equal(most, 18);
});

test("the ringfort's mines are half as large again in body, trigger and blast, at the same damage; a tender's is as it was", () => {
  const { sim, boss, still } = sown(5);
  steps(sim, 0.1, still);
  const m = fortMines(sim, boss)[0];
  assert.deepEqual([m.blast, m.fuse, m.size], [ENEMY_MINE.blast * 1.5, ENEMY_MINE.fuse * 1.5, 1.5]);
  assert.equal(m.damage, ENEMY_MINE.damage * sim.difficulty.damage);
  const tender = sim.spawnEnemy('tender', new Vector3(400, 0, 0));
  steps(sim, 8, still);
  const t = fortMines(sim, tender)[0];
  assert.deepEqual([t.blast, t.fuse, t.size, t.creep], [ENEMY_MINE.blast, ENEMY_MINE.fuse, 1, 0]);
});

test("the ringfort's mine reaches its place in half the time of another's", () => {
  const { sim, boss, still } = sown(5);
  steps(sim, 0.1, still);
  const m = fortMines(sim, boss)[0], from = boss.flight.position.clone();
  const at = [];
  steps(sim, 6, () => { at.push(m.pos.distanceTo(from)); return still(); });
  const end = at.at(-1);
  const half = at.findIndex((d) => d >= end / 2) * DT + 0.1; // another's covers half its way in a second
  assert.ok(Math.abs(half - 0.5) < 0.1, `half way after ${half.toFixed(2)} s`);
});

/** A mine of the ringfort's at rest, its launch spent, and the player put `gap` from it (off its hull). */
function resting(gap) {
  const { sim, boss, still } = sown(5);
  steps(sim, 0.1, still);
  boss.ai.timer = 1e9;
  steps(sim, 6, still);
  const all = fortMines(sim, boss), m = all[0];
  for (const o of all) if (o !== m) sim.ordnance.kill(o);
  const p = sim.player.flight;
  p.position.copy(m.pos).add(new Vector3(0, gap + sim.player.radius * 0.9, 0));
  const hold = () => { p.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); };
  return { sim, boss, m, hold };
}

test('a mine at rest creeps at about 12 toward a ship within three times its trigger reach, and no further off', () => {
  const near = resting(ENEMY_MINE.fuse * 1.5 * 3 - 4), was = near.m.pos.clone();
  const events = steps(near.sim, 1, near.hold);
  assert.ok(Math.abs(near.m.pos.distanceTo(was) - 12) < 1, `${near.m.pos.distanceTo(was).toFixed(1)} in a second`);
  assert.ok(near.m.pos.distanceTo(near.sim.player.flight.position) < was.distanceTo(near.sim.player.flight.position) - 11);
  assert.equal(events.filter((e) => e.type === 'mineArm').length, 1, 'it says once that it has woken');
  const far = resting(ENEMY_MINE.fuse * 1.5 * 3 + 6), stood = far.m.pos.clone();
  steps(far.sim, 1, far.hold);
  assert.ok(far.m.pos.distanceTo(stood) < 0.5);
});

test('a mine does not creep after a ship it cannot see', () => {
  const near = resting(40), was = near.m.pos.clone();
  steps(near.sim, 0.2, () => { near.sim.player.modules = [{ id: 'cloak', active: 9 }]; return near.hold(); });
  assert.ok(near.sim.player.unseen);
  assert.ok(near.m.pos.distanceTo(was) < 0.5);
});

test("a creeping mine closes on a ship that lingers and goes off on it", () => {
  const near = resting(45);
  near.sim.invincible = false;
  const before = near.sim.player.dmg.hull;
  steps(near.sim, 4, near.hold);
  assert.ok(!near.m.active && near.sim.player.dmg.hull < before);
});

test("a tender's mine never moves once it rests", () => {
  const sim = arena({}, {}, 5);
  const tender = sim.spawnEnemy('tender', new Vector3(0, 0, -900));
  let m = null;
  steps(sim, 20);
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === tender.id && !m) m = o; });
  const was = m.pos.clone();
  sim.player.flight.position.copy(m.pos).add(new Vector3(0, 30, 0));
  steps(sim, 1, () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); });
  assert.ok(m.pos.distanceTo(was) < 0.1);
});

test("the bigger mine is shot from further off its middle", () => {
  const { sim, m, hold } = resting(500);
  const bolt = sim.projectiles.spawn({ pos: m.pos.clone().add(new Vector3(-6, 2.9, 0)), vel: new Vector3(600, 0, 0), damage: 1, owner: 'player', life: 1, radius: 0.3 });
  assert.ok(bolt);
  steps(sim, DT * 2, hold);
  assert.ok(!m.active, 'a bolt 2.9 off its middle meets it');
});

test("the ringfort's mines die with it", () => {
  const { sim, boss, still } = sown(5);
  steps(sim, 1, still);
  assert.ok(fortMines(sim, boss).length > 0);
  for (const p of boss.parts) p.alive = false;
  boss.dmg.shield = 0;
  boss.dmg.hull = 0.5;
  boss.dmg.staying.marks = [];
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -600, 0), damage: 500, owner: 'player', life: 1, radius: 1 });
  steps(sim, 0.2, still);
  assert.equal(boss.alive, false);
  assert.equal(fortMines(sim, boss).length, 0);
});
