// The Bloom's digger as it is drawn (src/gen/shipkit/digger.js, src/render/diggers.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { BLADES, DIGGER as DRAWN } from '../src/gen/shipkit/digger.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { armyShapes, createBloomArmyView } from '../src/render/bloomarmy.js';
import { DIGGER } from '../src/sim/digger.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith, crossed } from './basefightkit.js';
import { drawnFor } from './diggerkit.js';

const made = Object.fromEntries(Object.entries(DRAWN).map(([name, draw]) => { const k = createKit(); draw(k); const g = k.finish(); g.computeBoundingBox(); return [name, g]; }));
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('as big as the sim has it, and under 1,950 triangles whole', () => {
  const p = made.blade.attributes.position;
  // How far it reaches under its middle as it turns, over one blade's worth: on the whole, as far as the sim has it, so it covers the ground it turns over.
  let sum = 0;
  for (let s = 0; s < 24; s++) { let far = 0; for (let i = 0; i < p.count; i++) for (let k = 0; k < BLADES; k++) far = Math.max(far, -Math.hypot(p.getX(i), p.getY(i)) * Math.cos(Math.atan2(p.getX(i), p.getY(i)) + ((s / 24 + k) * 2 * Math.PI) / BLADES)); sum += far / 24; }
  assert.ok(Math.abs(sum - DIGGER.radius) < 0.05, `its rim is ${sum} out`);
  const whole = tris(made.hub) + BLADES * tris(made.blade);
  assert.ok(whole <= 1950, `${whole}`);
});

const HOME = baseWith({}, { free: false }), { object: drawn } = drawnFor(HOME); // (the base they come to, and as it is drawn: what they drill is looked up on that)
/** A fight with diggers in it, seen frame by frame: `each(b, view's root, what was)` for the first of them till `until`. */
function watched(until, each, setup = () => {}) {
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base: HOME }), fight = sim.baseFight, root = new Group(), said = [];
  sim.invincible = true;
  const effects = new Proxy({}, { get: (_, name) => (...args) => said.push([name, ...args]) }), meshes = new Map();
  const meshOf = (ship) => { let m = meshes.get(ship.id); if (!m) meshes.set(ship.id, (m = new Mesh(made.hub, new MeshBasicMaterial()))); m.position.copy(ship.flight.position); m.quaternion.copy(ship.flight.quaternion); return m; };
  const view = createBloomArmyView(sim, root, effects, meshOf, undefined, () => drawn), eye = new Vector3(0, 60, 200);
  let b = null;
  for (let i = 0; i < 150 / DT; i++) {
    sim.player.flight.position.set(0, 900, 0); sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    view.sync(DT, sim.time, eye);
    b ??= fight.packs.flatMap((p) => p.bells).find((d) => d.digger) ?? null;
    if (!b) continue;
    b.ship.hidden = true;
    setup(b, sim);
    if (each(b, root, { sim, view, said, high: fight.ground?.height }) === false || until(b, sim)) return { b, root, sim, view, said, eye };
  }
  return assert.fail('it never came to that');
}
const named = (root, name) => root.getObjectByName(`bloom digger ${name}`);

test('it rolls without slipping: what bears on the ground stands still on it, and it neither hovers nor sinks', () => {
  const p = made.blade.attributes.position, m = new Matrix4(), v = new Vector3(), was = new Vector3();
  let held = null, looked = 0, steps = 0;
  watched((b) => b.phase === 'tips', (b, root) => {
    if (b.phase !== 'rolls' || b.ship.stun > 0) { held = null; return; }
    const blades = named(root, 'blade'), ground = b.ship.flight.position.y - DIGGER.radius;
    let low = Infinity, on = null;
    for (let i = 0; i < BLADES; i++) { blades.getMatrixAt(i, m); for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j).applyMatrix4(m); if (v.y < low) { low = v.y; on = [i, j]; } } }
    if (looked++ < 40) return; // (up on its rim, and even)
    if (Math.abs(low - ground) > 1.2) assert.fail(`its rim ${low - ground} off the ground`);
    if (held) { blades.getMatrixAt(held[0], m); v.fromBufferAttribute(p, held[1]).applyMatrix4(m); const slid = Math.hypot(v.x - was.x, v.z - was.z) / DT; assert.ok(slid < 2.6, `it slides at ${slid} a second`); steps++; }
    blades.getMatrixAt(on[0], m); was.fromBufferAttribute(p, on[1]).applyMatrix4(m); held = on;
  });
  assert.ok(steps > 60, `${steps}`);
});

test('the ground it breaks is laid once and lies: no sod or clod moves again, none travels with it, and nothing is made anew', () => {
  const m = new Matrix4(), v = new Vector3(), lay = [];
  let after = 0, made = 0, first = null;
  const meshes = (root) => { let n = 0; root.traverse((o) => { n += o.isMesh ? 1 : 0; }); return n; };
  watched((b) => { if (b.phase === 'under' && b.broken > 8) after++; return after > 200; }, (b, root) => {
    if (first === null) first = meshes(root);
    if (b.phase === 'rolls' || b.phase === 'climbs') assert.equal(named(root, 'sods').count, 1, 'nothing broken yet');
    for (const [name, slots] of [['sods', 24], ['clods', 24]]) for (let i = 0; i < slots; i++) {
      const mesh = named(root, name);
      if (after === 0 || i >= mesh.count) continue;
      mesh.getMatrixAt(i, m);
      (lay[name] ??= [])[i] ??= m.clone();
      if (after > 1) assert.ok(m.equals(lay[name][i]), `${name} ${i} moved`);
      v.setFromMatrixPosition(m); assert.ok(Number.isFinite(v.y));
    }
    made = meshes(root);
  });
  assert.equal(made, first, 'no mesh made while it dug');
});

test('under the ground nothing of it is drawn; cut in, its middle goes down with the sim', () => {
  let cut = 0;
  watched((b) => b.phase === 'under' && b.t > 1, (b, root) => {
    const hub = named(root, 'hub'), m = new Matrix4(), ys = [], at = b.ship.flight.position; // (another may be about, or wait in its pod)
    for (let i = 0; i < hub.count; i++) { hub.getMatrixAt(i, m); if (Math.hypot(m.elements[12] - at.x, m.elements[14] - at.z) < 3) ys.push(m.elements[13]); }
    if (b.phase === 'under') assert.equal(ys.length, 0);
    if (b.phase === 'cuts') { const y = ys[0] - (at.y + b.sink - DIGGER.radius); assert.ok(Math.abs(y + b.sink - 3.1) < 1.2, `${y} over the ground, ${b.sink} down`); cut++; }
  });
  assert.ok(cut > 20);
});

test('it drills with its ring turning on the wall, chips fall and lie, and broken it leaves its five blades where they fell', () => {
  let drilled = 0, dead = 0, chips = 0, turned = null;
  const m = new Matrix4(), rest = [], lies = new Map();
  watched(() => dead > 260, (b, root, { sim }) => {
    const chip = named(root, 'chips'), blades = named(root, 'blade');
    if (b.phase === 'drills' && b.ship.alive) {
      drilled++;
      const now = b.roll + b.spin; if (turned !== null && b.face >= 1) assert.ok(now > turned || b.ship.stun > 0, `its ring stands still ${b.t}`); turned = now;
      if (drilled > 120) chips = chip.count;
      if (drilled === 300) { b.ship.dmg.hull = 0; b.ship.alive = false; }
    }
    if (b.ship.alive) return;
    dead++;
    if (dead < 130) return;
    let own = 0;
    for (let i = 0; i < blades.count; i++) { blades.getMatrixAt(i, m); if (Math.hypot(m.elements[12] - b.ship.flight.position.x, m.elements[14] - b.ship.flight.position.z) < 9) { const key = own++; rest[key] ??= m.clone(); assert.ok(m.equals(rest[key]), `blade ${key} moved`); } }
    if (dead === 140) assert.equal(own, BLADES);
    for (let i = 0; i < Math.min(20, chip.count); i++) { chip.getMatrixAt(i, m); if (dead > 200) { lies.set(i, lies.get(i) ?? m.clone()); assert.ok(m.equals(lies.get(i)), `chip ${i} moved`); } }
  });
  assert.ok(chips > 10, `${chips} chips`);
});

test('stunned at its work it cuts no deeper: its scar stays as it is, and cools', () => {
  let was = null, still = 0;
  watched(() => still > 120, (b, root) => {
    if (b.phase !== 'drills' || b.face < 1 || b.t < 3) return;
    b.ship.stun = 5;
    if (++still < 5) return;
    const splits = named(root, 'splits'), now = { at: Array.from(splits.instanceMatrix.array), hot: splits.geometry.getAttribute('heat').array.reduce((sum, h) => sum + h, 0) };
    was ??= now;
    assert.ok(was.hot > 0 && now.at.every((n, i) => n === was.at[i]), `it goes on after ${still} frames`);
    if (still > 120) assert.ok(now.hot < 0.9 * was.hot, `${now.hot} of ${was.hot}`);
  });
});

/** Every one of its meshes in what \`root\` holds. */
const its = (root) => { const out = []; root.traverse((o) => { if (o.isInstancedMesh && o.name.startsWith('bloom digger ')) out.push(o); }); return out; };

test('all it made for the picture is freed with it', () => {
  const { root, view } = watched((b) => b.phase === 'rolls', () => {});
  const all = new Set(its(root).flatMap((o) => [o, o.geometry, o.material])), left = new Set(all);
  for (const o of all) o.addEventListener('dispose', () => left.delete(o));
  view.dispose();
  assert.ok(all.size > 20, `${all.size}`);
  assert.deepEqual([...left].map((o) => o.name || o.type), []);
});

test('paused, nothing of it moves, rolling or drilling', () => {
  for (const [phase, at] of [['rolls', (b) => b.t > 1], ['drills', (b) => b.face >= 1 && b.t > 4]]) {
    const { root, view, sim, eye } = watched((b) => b.phase === phase && at(b), () => {});
    const now = () => its(root).map((o) => Array.from(o.instanceMatrix.array.subarray(0, 16 * o.count)));
    view.sync(0, sim.time, eye);
    const was = now();
    for (let i = 0; i < 30; i++) view.sync(0, sim.time, eye);
    now().forEach((m, i) => assert.ok(m.every((n, j) => n === was[i][j]), `${phase}: ${its(root)[i].name} moved, or is nowhere`));
  }
});

test('more broken than it has room for: the one still going is drawn, not those lying', () => {
  const { b, root, view, sim, eye } = watched((d) => d.phase === 'rolls' && d.t > 1, () => {});
  const pack = sim.baseFight.packs.find((p) => p.bells.includes(b)), flight = b.ship.flight;
  for (let i = 0; i < 8; i++) { // (each seen going, then broken)
    const ship = { id: 9000 + i, alive: true, stun: 0, dmg: { ...b.ship.dmg }, flight: { position: flight.position.clone().add(new Vector3(30 + 12 * i, 0, 0)), velocity: flight.velocity, quaternion: flight.quaternion } };
    pack.bells.splice(i, 0, { ...b, ship });
    view.sync(DT, sim.time, eye);
    ship.alive = false;
  }
  view.sync(DT, sim.time, eye);
  const hub = named(root, 'hub'), m = new Matrix4();
  let here = 0;
  for (let i = 0; i < hub.count; i++) { hub.getMatrixAt(i, m); if (Math.hypot(m.elements[12] - flight.position.x, m.elements[14] - flight.position.z) < 4) here++; }
  assert.equal(here, 1);
});

/** `sim` and a view of it, new: `sync()` steps one and draws it. */
function viewed(sim) {
  const root = new Group(), meshes = new Map(), eye = new Vector3(0, 60, 200);
  const meshOf = (ship) => { let m = meshes.get(ship.id); if (!m) meshes.set(ship.id, (m = new Mesh(made.hub, new MeshBasicMaterial()))); m.position.copy(ship.flight.position); m.quaternion.copy(ship.flight.quaternion); return m; };
  sim.invincible = true;
  const view = createBloomArmyView(sim, root, new Proxy({}, { get: () => () => {} }), meshOf, undefined, () => drawn);
  return { root, sync() { sim.player.flight.position.set(0, 900, 0); sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); view.sync(DT, sim.time, eye); } };
}
/** Where the pieces of its scars are, to a tenth. */
function scarred(root) {
  const out = [], m = new Matrix4(), v = new Vector3();
  for (const what of ['splits', 'lumps']) {
    const mesh = named(root, what);
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 0.05) out.push(`${what} ${v.setFromMatrixPosition(m).toArray().map((n) => n.toFixed(1))} ${m.getMaxScaleOnAxis().toFixed(1)}`); }
  }
  return out;
}

test('there and back, the scar is there as deep and as it was before anything is done to it, and the hole it came up by is a hole still', () => {
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const O = { by: 'bloom', kind: 'both', base: HOME, sector: 8 };
  let sim = null, seen = null, b = null;
  for (let seed = 1; seed < 20 && !b; seed++) {
    sim = baseSim({ ...O, seed });
    seen = viewed(sim);
    for (let i = 0; i < 200 / DT && !b; i++) {
      seen.sync();
      b = sim.baseFight.packs.flatMap((p) => p.bells).find((d) => d.digger && d.phase === 'drills' && d.scar?.worked > 8) ?? null;
    }
  }
  assert.ok(b, 'one that has drilled a while');
  b.ship.stun = 100;
  for (let i = 0; i < 3.5 / DT; i++) seen.sync(); // (its light gone out, its heaps risen)
  const before = scarred(seen.root), heaps = named(seen.root, 'sods').count;
  assert.ok(before.length > 50, `${before.length} pieces`);
  const above = crossed(sim, O);
  above.step(DT, controls(above));
  const there = crossed(above, O), again = viewed(there);
  for (let i = 0; i < 3; i++) again.sync();
  const after = scarred(again.root), had = new Set(after), gone = before.filter((p) => !had.has(p));
  assert.ok(gone.length <= 0.02 * before.length && after.length <= 1.02 * before.length, `${gone.length} of ${before.length} not as they were, ${after.length} now`);
  assert.equal(named(again.root, 'sods').count, heaps);
});
