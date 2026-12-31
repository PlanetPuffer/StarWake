// The Bloom's shield walker as it is drawn (src/gen/shipkit/bulwark.js, src/render/bulwarks.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { BULWARK as DRAWN, BULWARK_NOSE, BULWARK_OVER, DARTS, HOMES, RACKS } from '../src/gen/shipkit/bulwark.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { armyShapes, createBloomArmyView } from '../src/render/bloomarmy.js';
import { sinks, standing, walkOn } from '../src/render/bulwarkwalk.js';
import { BULWARK } from '../src/sim/bulwark.js';
import { createUnderlight } from '../src/render/underlight.js';
import { LAMPS } from '../src/render/base/skin.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';

const made = Object.fromEntries(Object.entries(DRAWN).map(([name, draw]) => { const k = createKit(); draw(k); const g = k.finish(); g.computeBoundingBox(); return [name, g]; }));
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** No two of the fallen walls of the `k`th drawn lie over one another, seen from above: some line parts each pair's outlines. */
function crossed(root, k) {
  const outline = (i) => { const g = made[`wall ${i}`].attributes.position, m = new Matrix4(), v = new Vector3(); root.getObjectByName(`bloom bulwark wall ${i}`).getMatrixAt(k, m); return hull(Array.from({ length: g.count }, (_, j) => { v.fromBufferAttribute(g, j).applyMatrix4(m); return [v.x, v.z]; })); };
  const all = [0, 1, 2, 3].map(outline);
  const parted = (a, b) => [a, b].some((of) => of.some((p, j) => { const q = of[(j + 1) % of.length], nx = q[1] - p[1], nz = p[0] - q[0], span = (o) => o.map(([x, z]) => x * nx + z * nz), s = span(a), t = span(b); return Math.max(...s) <= Math.min(...t) || Math.max(...t) <= Math.min(...s); }));
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(parted(all[i], all[j]), `walls ${i} and ${j} lie through each other`);
}
function hull(points) {
  const turns = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => { const out = []; for (const p of list) { while (out.length > 1 && turns(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
  return [...half(sorted), ...half(sorted.reverse())];
}

test('it is drawn where the sim has it: how high it hangs, where its gate is, its walls on the ground beside it', () => {
  assert.ok(Math.abs(BULWARK_OVER - BULWARK.over) < 0.01 && Math.abs(BULWARK_NOSE - BULWARK.nose) < 0.01);
  const front = Math.min(made['gate 1'].boundingBox.min.z, made['gate -1'].boundingBox.min.z);
  assert.ok(Math.abs(-front - BULWARK.nose) < 0.4, `its gate ${-front} ahead`);
  HOMES.forEach(({ k, x }, i) => {
    const { min, max } = made[`wall ${i}`].boundingBox, out = Math.max(k * (x + min.x), k * (x + max.x));
    assert.ok(out < BULWARK.half + 0.8 && Math.min(k * (x + min.x), k * (x + max.x)) > 2.5, `wall ${i} ${out} out`);
    assert.ok(Math.abs(min.y) < 0.15, `its foot at ${min.y}`);
  });
  assert.ok(made.body.boundingBox.min.y > -BULWARK.over + 1, 'clear of the ground');
});

test('whole under 5,000 triangles, and nothing of it, nor of a soldier, loose', () => {
  const whole = Object.entries(made).reduce((n, [name, g]) => n + tris(g) * (name === 'flare' ? RACKS.length + DARTS.length : 1), 0);
  assert.ok(whole < 5000, `${whole}`);
  assert.equal(Object.keys(made).length, 1 + 2 + 4 + 4 + 1);
});

/** Walks one over `high` as `drive(t)` ([speed, turning]) has it: what `each` sees after every frame. */
function walks(high, drive, seconds, each) {
  let [x, z, yaw] = [3, -4, 0.7];
  const s = standing(x, z, yaw, high);
  for (let i = 0; i < seconds * 60; i++) {
    const [v, turns] = drive(i / 60);
    yaw += turns / 60; x -= Math.sin(yaw) * v / 60; z -= Math.cos(yaw) * v / 60;
    const was = s.walls.map((w) => ({ ...w }));
    walkOn(s, 1 / 60, x, z, yaw, high);
    each(s, was, i / 60, { x, z, yaw });
  }
  return s;
}
const flat = () => 0, hill = (x, z) => 0.22 * x - 0.1 * z + 1.5 * Math.sin(x / 14);
for (const v of [4.5, 6]) for (const [what, high, turns] of [['straight', flat, 0], ['turning', flat, 0.5], ['on a slope', hill, 0], ['turning on the spot', flat, 0.9]]) {
  test(`a planted wall does not move on the ground: ${what}, at ${v}`, () => {
    const went = [0, 0, 0, 0];
    let steps = 0, most = 0;
    walks(high, () => [what === 'turning on the spot' ? 0 : v, turns], 8, (s, was, t, at) => {
      s.walls.forEach((w, i) => {
        if (!w.air && !was[i].air) for (const key of ['x', 'y', 'z', 'yaw', 'pitch']) assert.equal(w[key], was[i][key], `${key} of wall ${i} at ${t}`);
        assert.ok(Math.abs(w.y - high(w.x, w.z)) < 1e-9, 'on the ground under it');
        const by = Math.hypot(w.x - was[i].x, w.z - was[i].z);
        assert.ok(Math.abs(by - went[i]) < 0.2, `wall ${i} jumps at ${t}: ${went[i]}, then ${by} in a frame`); // (it swings fast, but gathers its speed and loses it)
        went[i] = by;
        if (w.landed) steps++;
        most = Math.max(most, Math.hypot(w.x - at.x, w.z - at.z));
      });
      assert.ok(s.walls.filter((w) => !w.air).length >= 2 && s.walls[0].air === s.walls[3].air && s.walls[1].air === s.walls[2].air, 'two at a time, crosswise');
    });
    assert.ok(steps >= 10 && most < 11.5, `${steps} steps, a wall ${most} from the middle`);
  });
}

test('it goes heavily: no wall is flung forward, and the body is at its lowest just after two of them strike', () => {
  let fastest = 0, up = [0, 0, 0, 0], shortest = 9, struck = 9, strikes = 0, lows = 0, before = 0;
  walks(flat, () => [4.5, 0], 10, (s, was, t) => {
    if (t < 2) return;
    s.walls.forEach((w, i) => { fastest = Math.max(fastest, Math.hypot(w.x - was[i].x, w.z - was[i].z) * 60); if (w.air) up[i]++; else { if (up[i] && t > 3.5) shortest = Math.min(shortest, up[i] / 60); up[i] = 0; } });
    if (s.walls.some((w) => w.landed)) { strikes++; struck = t; }
    if (strikes && sinks(s.step) > 0.99 && before <= 0.99) { lows++; assert.ok(t - struck < 0.25, `lowest ${t - struck} s after they strike`); }
    before = sinks(s.step);
  });
  assert.ok(strikes > 4 && lows >= strikes - 1 && fastest < 25 && shortest > 0.5, `${strikes} strikes, ${lows} times low, ${fastest} a second at most, ${shortest} s in the air`);
});

test('stopped it sets its walls down evenly and then is still; it takes its walk up from there at once', () => {
  for (const stop of [2, 2.2, 2.4, 2.6, 2.8]) {
    let lifts = null;
    walks(hill, (t) => [t < stop || t > 8 ? 6 : 0, 0], 10, (s, was, t, at) => {
      if (t > stop + 2.8 && t < 8) s.walls.forEach((w, i) => { const h = HOMES[i]; assert.ok(!w.air && w.x === was[i].x, `still at ${t}`); assert.ok(Math.hypot(w.x - at.x - h.x * Math.cos(at.yaw) - h.z * Math.sin(at.yaw), w.z - at.z + h.x * Math.sin(at.yaw) - h.z * Math.cos(at.yaw)) < 0.31, 'evenly'); });
      if (t > 8 && lifts === null && s.walls.some((w) => w.air)) lifts = t;
    });
    assert.ok(lifts < 8.3, `${lifts}`);
  }
});

test('it is seen in its pod as that opens, out of it, among its pack, its missiles out of their cells and in the air, and lost; from far off as whole', () => {
  const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }) });
  for (const { ship } of sim.baseFight.guns.guns) { ship.ai.power = 0; ship.dmg.hull = ship.dmg.hullMax = 500; }
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const meshes = new Map(), meshOf = (ship) => { if (!meshes.has(ship)) meshes.set(ship, new Mesh(new BoxGeometry(6, 14, 6, 3, 9, 3), new MeshBasicMaterial())); return meshes.get(ship); };
  const called = new Set(), effects = new Proxy({}, { get: (_, name) => () => called.add(name) }), root = new Group(), view = createBloomArmyView(sim, root, effects, meshOf), eye = new Vector3();
  const drawn = (name) => { const mesh = root.getObjectByName(`bloom bulwark ${name}`), m = new Matrix4(), s = new Vector3(); let n = 0; for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); assert.ok(m.elements.every(Number.isFinite)); if (s.setFromMatrixScale(m).x > 1e-6) n++; } return n; };
  const look = () => { for (const [ship, mesh] of meshes) { mesh.position.copy(ship.flight.position); mesh.quaternion.copy(ship.flight.quaternion); } view.sync(1 / 60, sim.time, eye); };
  const shields = () => sim.baseFight.packs.flatMap((p) => p.bells).filter((b) => b.bulwark);
  const until = (done, most = 150) => { for (let i = 0; i < most / DT; i++) { for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false; sim.step(DT, controls(sim)); sim.drainEvents(); if (done()) return; } assert.fail('never'); };
  look();
  assert.equal(drawn('body'), 0);
  until(() => sim.baseFight.packs.some((p) => p.bears && p.bells.length === 0));
  eye.copy(sim.baseFight.landings.find((k) => k.pack?.bears).at);
  look();
  assert.equal(drawn('body'), 1, 'in its pod');
  assert.equal(drawn('wall 0'), 1);
  until(() => shields().some((b) => b.climbs === 0));
  const b = shields().find((s) => s.climbs === 0), all = shields().length + sim.baseFight.packs.filter((p) => p.bears && p.bells.length === 0 && p.out).length;
  eye.copy(b.ship.flight.position).add(new Vector3(0, 60, 0));
  for (let i = 0; i < 60; i++) look();
  const bodies = drawn('body'), burn = drawn('flare');
  assert.ok(bodies >= 1 && all >= 1 && drawn('wall 3') === bodies && drawn('lid 2') === bodies);
  assert.equal(burn, 10 * bodies, 'six flares and four missiles in each');
  view.trodden.length = 0;
  const mesh = meshOf(b.ship), bodyMesh = root.getObjectByName('bloom bulwark body'), at = b.ship.flight.position.clone(), mid = new Matrix4(), low = [], high = [];
  called.clear();
  for (let i = 0; i < 360; i++) { // (carried on at 4.5 a second, by its body alone)
    b.ship.flight.position.x += 4.5 / 60;
    const struck = view.trodden.length;
    look();
    for (let k = 0; k < bodies; k++) { bodyMesh.getMatrixAt(k, mid); if (Math.hypot(mid.elements[12] - mesh.position.x, mid.elements[14] - mesh.position.z) < 1) break; }
    (i > 60 ? (view.trodden.length > struck ? low : high) : []).push(mid.elements[13] - mesh.position.y);
  }
  assert.ok(view.trodden.length >= 10 && called.has('pressedOut'), `${view.trodden.length} walls came down, told of for the ear`);
  assert.ok(Math.max(...high) - Math.min(...high, ...low) > 0.6, 'its body rises and sinks');
  b.ship.flight.position.copy(at);
  look();
  const lows = Math.min(...high, ...low), lidAt = () => { const m = new Matrix4(); root.getObjectByName('bloom bulwark lid 0').getMatrixAt(0, m); return m.elements.join(); }, shut = lidAt();
  until(() => b.missiles.length > 0); // (the volley the sim sends)
  assert.ok(b.settles === 1 && b.lids === 1);
  for (let i = 0; i < 60; i++) look();
  assert.equal(drawn('flare'), 10 * drawn('body'), 'each of its missiles is in its cell or in the air, never both');
  assert.notEqual(lidAt(), shut, 'its lids are up');
  const trails = root.getObjectByName('bloom bulwark trails'), sent = b.missiles[0], head = new Matrix4();
  const lit = () => { for (let i = 0; i < trails.count; i++) { trails.getMatrixAt(i, head); if (new Vector3().setFromMatrixPosition(head).distanceTo(sent.flight.position) < 0.1) return trails.geometry.attributes.lit.getX(i); } return 0; };
  while (b.missiles.includes(sent)) { sim.step(DT, controls(sim)); sim.drainEvents(); look(); }
  assert.ok(lit() > 0.5, 'its trail reaches the point it hit');
  for (let i = 0; i < 30; i++) look();
  assert.equal(lit(), 0, 'and is gone soon after');
  for (let k = 0; k < drawn('body'); k++) { bodyMesh.getMatrixAt(k, mid); if (Math.hypot(mid.elements[12] - mesh.position.x, mid.elements[14] - mesh.position.z) < 1) break; }
  assert.ok(mid.elements[13] - mesh.position.y < lows - 0.3, 'it has settled low to fire');
  eye.y += 900;
  look();
  assert.equal(drawn('body'), bodies, 'whole from far off');
  eye.y -= 900;
  b.ship.alive = false;
  look();
  for (let i = 0; i < 90; i++) look();
  assert.ok(called.has('sapBurst') && !called.has('explosion'));
  sim.time += 3; // (its walls are down)
  look();
  for (let k = 0; k < drawn('body'); k++) { bodyMesh.getMatrixAt(k, mid); if (Math.hypot(mid.elements[12] - mesh.position.x, mid.elements[14] - mesh.position.z) < 4) crossed(root, k); }
  view.dispose();
});

test('the grass pressed under them is darkened by the hour as the ground is', () => {
  const under = createUnderlight(1, 0xffffff, () => 0);
  assert.equal(under.mesh.material.uniforms.uLamps, LAMPS);
  assert.match(under.mesh.material.fragmentShader, /gl_FragColor\s*=[^;]*vec3\(0\.30, 0\.42, 0\.17\)\s*\*\s*\(1\.0 - 0\.6 \* uLamps\)\s*\*\s*laid/, 'the pressed grass takes the factor');
  under.dispose();
});
