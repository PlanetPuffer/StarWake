// The mines' look (src/render/mine.js): a burr of blades that must never read as a drop's glowing, bobbing gem; an
// enemy's says how near it is to going off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HEATS, MINE_LOOKS, enemyMineGeometry, lampBlink, mineFlash, mineGeometry } from '../src/render/mine.js';
import { createOrdnanceView } from '../src/render/ordnance.js';
import { PICKUP_COLORS } from '../src/render/pickups.js';

const vertices = (geometry) => {
  const pos = geometry.attributes.position, col = geometry.attributes.color;
  return Array.from({ length: pos.count }, (_, i) => ({
    r: Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i)),
    light: Math.max(col.getX(i), col.getY(i), col.getZ(i)),
  }));
};

/** A geometry's triangles, each as its three corners. */
const facets = (g) => { const p = g.attributes.position; return Array.from({ length: p.count / 3 }, (_, t) => [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(p, t * 3 + i))); };
const REACH = 1.9, HEART = 0.75;

test("a mine's outline is a burr: ten blades' tips twice as far out as its heart, where a drop's has none", () => {
  for (const g of [mineGeometry(), enemyMineGeometry()]) {
    const tips = new Set(), heart = facets(g).filter((f) => f.every((p) => p.length() < HEART + 0.05));
    for (const p of facets(g).flat()) if (p.length() > REACH - 1e-4) tips.add(p.toArray().map((c) => Math.round(c * 100)).join());
    assert.equal(tips.size, 10);
    assert.ok(Math.max(...vertices(g).map((v) => v.r)) < REACH + 1e-4, 'nothing reaches past them');
    assert.ok(heart.length > 40);
  }
});

test('its faces are turned out and its blades rooted in its heart: nothing is seen through', () => {
  const g = enemyMineGeometry(), along = g.attributes.along, n = new THREE.Vector3(), mid = new THREE.Vector3();
  facets(g).forEach(([a, b, c], t) => {
    n.subVectors(b, a).cross(mid.subVectors(c, a));
    assert.ok(n.length() > 1e-5, `facet ${t} has no area`);
    mid.copy(a).add(b).add(c).divideScalar(3);
    if (along.getX(t * 3) > 1) { // the heart and its bands, but the bands' two faces that lie flat
      if (Math.abs(n.y) < 0.6 * n.length()) assert.ok(n.dot(mid.setY(0)) > 0, `facet ${t} faces in`);
      return;
    }
    const tip = [a, b, c].reduce((far, p) => (p.length() > far.length() ? p : far)), out = tip.clone().normalize();
    const axis = [...facets(g).flat()].filter((p) => p.length() > REACH - 1e-4).map((p) => p.clone().normalize()).reduce((best, d) => (d.dot(out) > best.dot(out) ? d : best));
    assert.ok(n.dot(mid.addScaledVector(axis, -mid.dot(axis))) > 0, `blade facet ${t} faces in`);
  });
  const roots = facets(g).flat().filter((p, i) => along.getX(i) === 0);
  assert.ok(roots.length > 0 && Math.max(...roots.map((p) => p.length())) < 0.6, 'every root lies inside the heart');
});

test("yours is dark but for its blades' tips: the body below the bloom even armed, only the tips at full", () => {
  const vs = vertices(mineGeometry());
  const reach = Math.max(...vs.map((v) => v.r));
  for (const v of vs) {
    if (v.r > reach - 1e-6) assert.equal(v.light, 1, 'a tip is lit full');
    else assert.ok(v.light <= 0.26, `a heart or blade vertex at ${v.light}`);
  }
  const brightest = Math.max(...Object.values(MINE_LOOKS).map((l) => Math.max(l.armed.r, l.armed.g, l.armed.b)));
  assert.ok(brightest * 0.26 < 0.72, 'the body stays under the bloom threshold (renderer.js) when flashed full');
});

test('an armed mine flashes like a beacon: short and hard, not a smooth fade', () => {
  const levels = new Set();
  let on = 0;
  const N = 9000;
  for (let k = 0; k < N; k++) {
    const f = mineFlash(k * 0.001, 3);
    levels.add(f);
    if (f === 1) on++;
  }
  assert.equal(levels.size, 2, 'two levels only');
  assert.ok(Math.min(...levels) <= 0.4, 'a dim rest between flashes');
  assert.ok(on / N > 0.1 && on / N < 0.25, `lit ${(100 * on / N).toFixed(0)}% of the time`);
  assert.equal(new Set(Array.from({ length: 8 }, (_, i) => mineFlash(0, i))).size, 2, 'a field does not flash in step');
});

test("every owner's mine is at least 30° of hue from every drop colour", () => {
  const hue = (c) => c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).h * 360; // as seen on screen
  for (const [owner, look] of Object.entries(MINE_LOOKS)) for (const state of ['arming', 'armed']) {
    const h = hue(look[state].clone().multiplyScalar(1 / Math.max(look[state].r, look[state].g, look[state].b)));
    for (const [kind, c] of Object.entries(PICKUP_COLORS)) {
      const d = Math.abs(h - hue(c));
      assert.ok(Math.min(d, 360 - d) >= 30, `${owner} ${state} vs ${kind}: ${Math.min(d, 360 - d).toFixed(0)}°`);
    }
  }
});

const near = (a, b) => Math.abs(a.r - b.r) < 1e-5 && Math.abs(a.g - b.g) < 1e-5 && Math.abs(a.b - b.b) < 1e-5;

test('the ordnance view draws your mines as one solid instanced mesh, held at the mine (no bob, no pulse)', () => {
  const scene = new THREE.Group();
  const view = createOrdnanceView(scene, {}, 4);
  const meshes = scene.children.filter((c) => c.name === 'mine');
  assert.equal(meshes.length, 1);
  const [mesh] = meshes;
  assert.ok(mesh.isInstancedMesh);
  assert.equal(mesh.material.blending, THREE.NormalBlending, 'no additive halo');
  assert.equal(mesh.material.vertexColors, true);
  const o = { kind: 'mine', pos: new THREE.Vector3(10, 20, 30), arm: 0, owner: 'player', index: 0, size: 1, target: null };
  const ordnance = { forEachActive: (fn) => fn(o) };
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const c = new THREE.Color();
  for (const time of [0, 0.3, 1.7]) {
    view.sync(ordnance, time);
    assert.equal(mesh.count, 1);
    mesh.getMatrixAt(0, m);
    m.decompose(p, q, s);
    assert.ok(p.distanceTo(o.pos) < 1e-5, `at ${time}: held at the mine`); // the instance buffers are float32
    assert.ok(Math.abs(s.x - 1) < 1e-5 && Math.abs(s.y - 1) < 1e-5 && Math.abs(s.z - 1) < 1e-5, `at ${time}: full size`);
    mesh.getColorAt(0, c);
    assert.ok(near(c, MINE_LOOKS.player.armed.clone().multiplyScalar(mineFlash(time, 0))), `at ${time}: the armed flash`);
  }
  o.arm = 1;
  view.sync(ordnance, 0.5);
  mesh.getColorAt(0, c);
  assert.ok(near(c, MINE_LOOKS.player.arming), 'arming: the steady dim glow');
  view.dispose();
});

test("an enemy's mine has pale blades round a heart in the danger colour, where yours is dark", () => {
  const g = enemyMineGeometry(), col = g.attributes.color, lamp = g.attributes.lamp;
  const casing = [], lit = [];
  for (let i = 0; i < col.count; i++) (lamp.getX(i) === 1 ? lit : casing).push(Math.max(col.getX(i), col.getY(i), col.getZ(i)));
  assert.ok(lit.length >= 48 * 3 / 2, 'its whole heart is its lamp');
  assert.ok(Math.max(...casing) >= 0.55, 'its lit facets are pale, twice your mine’s brightest');
  assert.ok(Math.max(...casing) < 0.72, 'and under the bloom');
  g.dispose();
});

test("its lamps are always lit, blinking slowly at rest and fast while it hunts", () => {
  const changes = (hunting) => {
    let n = 0, was = lampBlink(0, 2, hunting);
    for (let k = 1; k <= 8000; k++) {
      const now = lampBlink(k * 0.001, 2, hunting);
      assert.ok(now > 0.3, 'never dark');
      if (now !== was) n++;
      was = now;
    }
    return n / 2 / 8; // blinks a second
  };
  assert.ok(changes(false) < 1, `${changes(false)} at rest`);
  assert.ok(changes(true) > 2.5, `${changes(true)} hunting`);
});

test("an enemy's mine is drawn in a mesh of its own at its size, with no halo; yours and the wing's stay where they were", () => {
  const scene = new THREE.Group();
  const view = createOrdnanceView(scene, { flame() {} }, 4);
  const [mines] = scene.children.filter((c) => c.name === 'mine');
  const [theirs] = scene.children.filter((c) => c.name === 'enemyMine');
  assert.equal(theirs.material.blending, THREE.NormalBlending);
  const at = (owner, size, index) => ({ kind: 'mine', pos: new THREE.Vector3(index, 0, 0), prev: new THREE.Vector3(index, 0, 0), arm: 0, owner, index, serial: 1, size, target: null });
  const list = [at('enemy', 1.5, 0), at('enemy', 1, 1), at('player', 1, 2), at('wing', 1, 3)];
  view.sync({ forEachActive: (fn) => list.forEach(fn) }, 0);
  assert.deepEqual([mines.count, theirs.count], [2, 2]);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color();
  theirs.getMatrixAt(0, m);
  m.decompose(p, q, s);
  assert.ok(Math.abs(s.x - 1.5) < 1e-5, "at its own size");
  theirs.getColorAt(0, c);
  assert.ok(near(c, MINE_LOOKS.enemy.armed.clone().multiplyScalar(0.4 * lampBlink(0, 0, false))));
  view.dispose();
});

test('a mine that hunts blinks fast and trails a flame in its owner’s colour, yours and theirs; one at rest trails none', () => {
  const scene = new THREE.Group(), flames = [];
  const view = createOrdnanceView(scene, { flame: (p, colour) => flames.push([p.clone(), colour.clone()]) }, 4);
  const [mines] = scene.children.filter((c) => c.name === 'mine');
  const [theirs] = scene.children.filter((c) => c.name === 'enemyMine');
  const at = (owner, index, target) => ({ kind: 'mine', pos: new THREE.Vector3(index * 100, 0, 0), prev: new THREE.Vector3(index * 100, 0, 0), arm: 0, fuse: 12, owner, index, serial: 1, size: 1, target });
  const far = { radius: 2, flight: { position: new THREE.Vector3(0, 0, 200) } };
  const list = [at('enemy', 0, far), at('player', 1, far), at('enemy', 2, null)];
  const ordnance = { forEachActive: (fn) => list.forEach(fn) };
  for (let k = 0; k < 10; k++) {
    for (const o of list) if (o.target) o.pos.z += 2;
    view.sync(ordnance, 0.2);
  }
  assert.ok(flames.filter(([p]) => p.x === 0).length >= 5 && flames.filter(([p]) => p.x === 100).length >= 5, `${flames.length} puffs`);
  assert.equal(flames.filter(([p]) => p.x === 200).length, 0);
  for (const [p, colour] of flames) assert.ok(near(colour, MINE_LOOKS[p.x === 0 ? 'enemy' : 'player'].armed));
  const c = new THREE.Color();
  theirs.getColorAt(0, c);
  assert.ok(near(c, MINE_LOOKS.enemy.armed.clone().multiplyScalar(0.4 * lampBlink(0.2, 0, true))));
  mines.getColorAt(0, c);
  assert.ok(near(c, MINE_LOOKS.player.armed.clone().multiplyScalar(mineFlash(0.2, 1, true))));
  view.dispose();
});

test("an enemy mine's shader takes its blades' own colour, the instance's on its heart and as far up them as its heat, and grows far off", () => {
  const scene = new THREE.Group();
  const view = createOrdnanceView(scene, {}, 4);
  const [fort] = scene.children.filter((c) => c.name === 'enemyMine');
  const shader = { vertexShader: THREE.ShaderLib.basic.vertexShader };
  fort.material.onBeforeCompile(shader);
  // three renaming a chunk would drop a patch in silence, and the casing would be tinted dark red again
  assert.match(shader.vertexShader, /#include <color_vertex>\nvColor\.rgb = mix\(color\.rgb, instanceColor\.rgb, max\(lamp, clamp\(heat - along, 0\.0, 1\.0\)\)\);/);
  assert.match(shader.vertexShader, /#include <begin_vertex>\ntransformed \*= clamp\(/);
  for (const name of ['lamp', 'along', 'heat']) assert.match(shader.vertexShader, new RegExp(`attribute float ${name};`));
  view.dispose();
});

test('an enemy mine asleep, awake and about to blow are three looks, and drawn larger far off it stays inside its fuse', () => {
  const scene = new THREE.Group(), view = createOrdnanceView(scene, { flame() {} }, 4), [mesh] = scene.children.filter((c) => c.name === 'enemyMine');
  const you = { radius: 2, flight: { position: new THREE.Vector3() } }, c = new THREE.Color();
  const at = (index, z, target, arm = 0) => ({ kind: 'mine', pos: new THREE.Vector3(0, 0, z), prev: new THREE.Vector3(0, 0, z), arm, fuse: 12, owner: 'enemy', index, serial: 1, size: 1, target });
  const list = [at(0, 60, null), at(1, 60, you), at(2, 20, you), at(3, 20, null, 1)], seen = [0, 1, 2, 3].map(() => new Set());
  for (let t = 0; t < 2; t += 0.05) {
    view.sync({ forEachActive: (fn) => list.forEach(fn) }, t);
    seen.forEach((s, i) => { mesh.getColorAt(i, c); s.add(+c.r.toFixed(3)); });
  }
  const heat = mesh.geometry.attributes.heat;
  assert.deepEqual([0, 1, 2, 3].map((i) => heat.getX(i)), [HEATS.asleep, HEATS.awake, HEATS.soon, HEATS.asleep].map(Math.fround));
  assert.deepEqual(seen.map((s) => s.size), [2, 2, 1, 1], 'asleep and awake blink, about to blow and arming are steady');
  assert.ok(Math.min(...seen[2]) > 2 * Math.max(...seen[0], ...seen[1]), 'about to blow it burns');
  const shader = { vertexShader: THREE.ShaderLib.basic.vertexShader };
  mesh.material.onBeforeCompile(shader);
  const [from, most] = shader.vertexShader.match(/\.z \/ ([\d.]+), 1\.0, ([\d.]+)\)/).slice(1).map(Number);
  assert.ok(200 / from >= 1.8 && 200 / from < 1.85, `${200 / from} times at 200`);
  assert.ok(REACH * most < 12 * 0.4, 'far inside what sets it off');
  view.dispose();
});
