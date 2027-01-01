// The Bloom's sky guard as it is drawn (gen/shipkit/skyguard.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { BITES, createSkyguardView } from '../src/render/skyguards.js';
import { SKYGUN } from '../src/sim/skygun.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { GUARD_AXLE, GUARD_BORE, GUARD_DRUM, GUARD_MOUTH, GUARD_WIDE, SKYGUARD, SKYGUARD_FAR } from '../src/gen/shipkit/skyguard.js';
import { SKYGUARD as RULES } from '../src/sim/skyguard.js';

const made = (bodies) => Object.fromEntries(Object.entries(bodies).map(([name, draw]) => { const k = createKit(); draw(k); const g = k.finish(); g.computeBoundingBox(); return [name, g]; }));
const NEAR = made(SKYGUARD), FAR = made(SKYGUARD_FAR), count = (all) => Object.values(all).reduce((n, g) => n + (g.index ?? g.attributes.position).count / 3, 0);
/** The room all of it takes, stood on the ground with its gun level. */
const room = (all) => {
  const high = (name) => (name === 'light' ? GUARD_DRUM : /^(drum|rind)/.test(name) ? GUARD_DRUM : GUARD_AXLE), of = (f, pick) => f(...Object.entries(all).map(([name, g]) => pick(g.boundingBox, high(name))));
  return { wide: of(Math.max, (b) => b.max.x) - of(Math.min, (b) => b.min.x), top: of(Math.max, (b, y) => b.max.y + y), foot: of(Math.min, (b, y) => b.min.y + y), long: of(Math.max, (b) => b.max.z) - of(Math.min, (b) => b.min.z) };
};

test('it is few enough triangles, far fewer far off, and the same bodies', () => {
  assert.ok(count(NEAR) <= 2500, `${count(NEAR)} near`);
  assert.ok(count(FAR) <= 750, `${count(FAR)} far`);
  assert.deepEqual(Object.keys(FAR), Object.keys(NEAR));
});

test('it is as big as it was drawn, near and far, and stands on its drum', () => { // (the drawing's own bounds, measured)
  for (const all of [NEAR, FAR]) {
    const { wide, top, foot, long } = room(all);
    for (const [is, drawn] of [[wide, 12.26], [top, 13.8], [long, 20.19]]) assert.ok(Math.abs(is / drawn - 1) < 0.05, `${is.toFixed(2)} for ${drawn}`);
    assert.ok(Math.abs(foot) < 0.15, `its foot ${foot.toFixed(2)} over the ground`);
  }
});

test('its gun points ahead, and its mouth is where its shots leave it', () => {
  const { min, max } = NEAR.gun.boundingBox;
  assert.ok(-min.z > 1.5 * max.z, 'longer before its axle than behind it');
  assert.ok(Math.abs(-min.z - GUARD_MOUTH) < 0.8, `${-min.z} for ${GUARD_MOUTH}`);
  assert.ok(GUARD_BORE < max.x);
});

/** How far out its gun's shell is, seen from `ahead` or behind, within `most` units of that end. */
function widest(g, ahead, most) {
  const p = g.attributes.position, end = ahead ? g.boundingBox.min.z : g.boundingBox.max.z; let far = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - end) < most) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i)));
  return far;
}
test('its gun is plain to tell the front of: its back end is closed and much less than its mouth', () => {
  for (const { gun } of [NEAR, FAR]) {
    assert.ok(widest(gun, false, 1) < 0.55 * widest(gun, true, 3), `${widest(gun, false, 1)} behind, ${widest(gun, true, 3)} at its mouth`);
    const from = new Vector3(), back = new Vector3(0, 0, -1), mesh = new Mesh(gun, new MeshBasicMaterial()), ends = gun.boundingBox.max.z;
    for (const out of [0.1, 0.5, 1]) for (let a = 0.1; a < 6; a += 1) { // (nothing sunk into it: from behind the eye meets shell, as it bulges)
      const [hit] = new Raycaster(from.set(out * Math.cos(a), out * Math.sin(a), ends + 5), back).intersectObject(mesh);
      assert.ok(hit && hit.distance < 6, `open ${out} out, ${a} round`);
    }
  }
});

test('the light before a shot runs along its gun from its back end to its mouth, and is dark again after', () => {
  const s = seen(() => 0), mesh = s.group.children.find((o) => o.name === 'bloom skyguard seams'), at = new Matrix4(), v = new Vector3(), into = new Matrix4();
  /** Units ahead of its axle the lit ones reach, and how many are lit. */
  const lit = () => { into.copy(s.where('gun')).invert(); let n = 0, on = -99; for (let i = 0; i < mesh.count; i++) if (mesh.instanceColor.getY(i) > 1) { mesh.getMatrixAt(i, at); n++; on = Math.max(on, -v.set(0, 0, 1).applyMatrix4(at).applyMatrix4(into).z); } return { n, on }; };
  s.phase('stands'); s.go(1); assert.equal(lit().n, 0);
  s.ship.skyguard.fires = s.sim.time + SKYGUN.light;
  const seenAt = [0.2, 0.2, 0.2, 0.2].map((t) => { s.go(t); return lit(); });
  seenAt.forEach((x, i) => assert.ok(!i || (x.n > seenAt[i - 1].n && x.on > seenAt[i - 1].on), JSON.stringify(seenAt)));
  assert.ok(seenAt[0].on < 5 && seenAt[3].on > 11 && seenAt[3].n === mesh.count, JSON.stringify(seenAt));
  s.ship.skyguard.fires = null; s.go(0.1); assert.equal(lit().n, 0);
});

test('its drum is round enough to roll: nothing of it stands out past that', () => {
  for (const all of [NEAR, FAR]) for (const [name, g] of Object.entries(all)) {
    if (!/^(drum|rind)/.test(name)) continue;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) assert.ok(Math.hypot(p.getY(i), p.getZ(i)) < GUARD_DRUM + 0.02 && Math.abs(p.getX(i)) < GUARD_WIDE + 0.6, name);
  }
});

/** One on the slope `high`, seen by its view alone: `where(name)` its body's matrix this frame; `go(s, change)` lets time pass. */
function seen(high) {
  const sim = { time: 100 }, group = new Group(), now = new Map();
  const herd = (name) => ({ mesh: new Mesh(NEAR[name.replace(/^skyguard (far )?/, '')], new MeshBasicMaterial()), begin() { now.delete(name); }, put(m) { now.set(name, m.clone()); }, end() {} });
  const ship = { id: 1, alive: true, dmg: { hull: 1 }, flight: { position: new Vector3() }, skyguard: { phase: 'goes', t: 0, aim: { yaw: 0, pitch: 0 }, fires: null, fired: null } }, b = { ship, yaw: 0 };
  const view = createSkyguardView(sim, group, { herd, coat: () => new MeshBasicMaterial(), lies: (x) => x, under: null, effects: { pressedOut() {}, sapBurst() {} }, meshOf: () => null, high }), eye = new Vector3(0, 20, 60);
  const go = (s, change = () => {}) => { for (let i = 0; i < Math.round(s * 60); i++) { sim.time += 1 / 60; ship.skyguard.t += 1 / 60; change(1 / 60); view.begin(); view.draw(b, 1 / 60, sim.time, eye); view.end(); } };
  const low = (name) => { const p = NEAR[name].attributes.position, v = new Vector3(); let d = Infinity; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(now.get(`skyguard ${name}`)); d = Math.min(d, v.y - high(v.x, v.z)); } return d; };
  const phase = (name) => { ship.skyguard.phase = name; ship.skyguard.t = 0; };
  return { sim, group, ship, b, go, low, phase, where: (name) => now.get(`skyguard ${name}`) };
}
const SLOPE = (x, z) => 0.08 * x - 0.05 * z, PARTS = Object.keys(SKYGUARD).filter((n) => n !== 'light');

test('it rolls as far as it goes, and planted its shells bite, stand still, and leave the earth they broke', () => {
  const s = seen(SLOPE), p = s.ship.flight.position;
  s.go(1 / 60);
  const from = s.where('drum').clone(), quarter = (GUARD_DRUM * Math.PI) / 2;
  s.go(1, (dt) => { p.z -= (quarter * dt) / Math.hypot(1, 0.05); });
  const top = new Vector3(0, 1, 0).transformDirection(s.where('drum')), was = new Vector3(0, 1, 0).transformDirection(from);
  assert.ok(Math.abs(top.angleTo(was) - Math.PI / 2) < 0.03, `it turned ${top.angleTo(was)}`);
  assert.ok(Math.abs(s.low('drum')) < 1.1);
  s.phase('plants');
  for (let i = 0; i < 72; i++) { s.go(1 / 60); for (const n of PARTS) assert.ok(s.low(n) > -BITES - 0.12, `${n} is ${s.low(n)} at ${i}`); }
  s.phase('stands'); s.go(0.1);
  const stood = [0, 1, 2].map((i) => s.where(`rind ${i}`).clone());
  for (let i = 0; i < 3; i++) assert.ok(s.low(`rind ${i}`) < -BITES + 0.15, `rind ${i} bites ${s.low(`rind ${i}`)}`);
  s.go(1, (dt) => { s.ship.skyguard.aim.yaw += dt; s.ship.skyguard.fired = s.sim.time - 0.1; });
  stood.forEach((m, i) => assert.deepEqual(s.where(`rind ${i}`).elements, m.elements));
  const sods = s.group.children.find((o) => o.name === 'bloom skyguard sods'), laid = [...sods.instanceMatrix.array];
  assert.ok(sods.count > 6);
  s.phase('lifts'); s.go(1.05); s.phase('goes'); s.go(1, (dt) => { p.z -= 5 * dt; });
  assert.deepEqual([...sods.instanceMatrix.array], laid);
});

test('lost, rolling or planted, every part comes down to the ground and lies there', () => {
  for (const phase of ['goes', 'stands']) {
    const s = seen(SLOPE);
    s.phase(phase); s.ship.skyguard.aim.yaw = 0.6; s.go(0.5); s.ship.alive = false;
    for (let i = 0; i < 120; i++) { s.go(1 / 60); for (const n of PARTS) assert.ok(s.low(n) > -BITES - 0.12, `${phase}: ${n} is ${s.low(n)} at ${i}`); }
    for (const n of PARTS) if (n !== 'cradle') assert.ok(s.low(n) < 0.25, `${phase}: ${n} hangs ${s.low(n)}`); // (its ring lies over the drum)
    const lies = PARTS.map((n) => s.where(n).clone()); s.go(1);
    PARTS.forEach((n, i) => assert.deepEqual(s.where(n).elements, lies[i].elements, n));
    const v = new Vector3(), shells = [0, 1, 2].map((i) => s.where(`rind ${i}`).clone().invert());
    for (const n of ['half 1', 'half -1']) { // each against a shell, never through it (a shell is part of a cylinder about its own x)
      const at = NEAR[n].attributes.position;
      for (let i = 0; i < at.count; i++) shells.forEach((shell, k) => { v.fromBufferAttribute(at, i).applyMatrix4(s.where(n)).applyMatrix4(shell); assert.ok(Math.abs(v.x) > GUARD_WIDE || Math.hypot(v.y, v.z) > GUARD_DRUM, `${phase}: ${n} through rind ${k}, ${v.toArray()}`); });
    }
  }
});

test('climbing out it is drawn as high as it is, and killed there it drops to the ground: no jump, nothing left in the air', () => {
  const s = seen(SLOPE), p = s.ship.flight.position, over = RULES.over, high = 9, y = (n) => new Vector3().setFromMatrixPosition(s.where(n)).y;
  p.set(6, SLOPE(6, 4) + over, 4); s.go(0.1); const stood = PARTS.map(y);
  s.b.climbs = 1; p.y += high; s.go(0.1);
  PARTS.forEach((n, i) => assert.ok(Math.abs(y(n) - stood[i] - high) < 0.2, `${n} is drawn ${(y(n) - stood[i]).toFixed(2)} up for ${high}`));
  s.ship.alive = false;
  let was = PARTS.map(y), fell = PARTS.map(() => 0), lands = 0;
  for (let i = 0; i < 180; i++) {
    s.go(1 / 60);
    PARTS.forEach((n, k) => { const now = y(n), d = was[k] - now; assert.ok(d < fell[k] + 0.25, `${n} jumps ${d.toFixed(2)} in a frame, ${i} after, from ${fell[k].toFixed(2)}`); assert.ok(s.low(n) > -BITES - 0.12, `${n} is ${s.low(n)} at ${i}`); fell[k] = Math.max(0, d); was[k] = now; });
    if (!lands && Math.min(...PARTS.map(s.low)) < 0.1) lands = (i + 1) / 60;
  }
  assert.ok(lands > 0.5 && lands < 1.2, `on the ground after ${lands} s`);
  for (const n of PARTS) if (n !== 'cradle') assert.ok(s.low(n) < 0.25, `${n} hangs ${s.low(n)}`);
});
