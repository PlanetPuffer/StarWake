// The dock's preview: the camera frames the whole ship, the blueprint shows the hardware through the hull, and a
// model is freed when it is replaced. A node test has no DOM: a stub canvas stands in (no WebGL at all).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture; `getContext('webgl2'/'webgl')` gives null, as with no WebGL.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({
  getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {},
  style: {}, width: 300, height: 150,
});
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { blueprintGroup, createPreview, disposeTree, previewCamera, watchContext } = await import('../src/render/preview.js');
const { playerLook } = await import('../src/gen/playerlook.js');
const { pickPalette } = await import('../src/gen/palettes.js');
const { createRng } = await import('../src/core/rng.js');

const item = (id) => ({ id, level: 1 });
const fullKit = () => ({
  primary: item('rail'), secondarySlots: 3, secondaries: [item('seeker'), item('swarm'), item('flak')],
  shield: item('bulwark'), moduleSlots: 2, modules: [item('drone'), item('overdrive')],
});
const look = (id, seed = 2) => {
  const { plan } = playerLook({ id, seed }, fullKit());
  return { plan, palette: { ...pickPalette(createRng(seed), 'player'), finish: 'flesh' } }; // flesh: no panel texture
};

function cameraFor(radius, aspect, view) {
  const c = previewCamera(radius, aspect, view);
  const cam = new THREE.PerspectiveCamera(c.fov, aspect, 0.1, 1000);
  cam.position.fromArray(c.position);
  cam.up.fromArray(c.up);
  cam.lookAt(new THREE.Vector3().fromArray(c.target));
  cam.updateMatrixWorld();
  return cam;
}

test('the preview frames the whole ship', () => {
  const dirs = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) dirs.push(new THREE.Vector3(x, y, z).normalize());
  for (const view of ['turn', 'blueprint']) for (const radius of [2, 5, 9]) for (const aspect of [0.6, 1, 1.8]) {
    const cam = cameraFor(radius, aspect, view);
    for (const d of dirs) {
      const p = d.clone().multiplyScalar(radius).project(cam);
      assert.ok(Math.abs(p.x) <= 0.95 && Math.abs(p.y) <= 0.95 && p.z < 1, `${view} r${radius} a${aspect}: ${d.toArray()} off screen`);
    }
  }
});

test('the blueprint looks straight down, nose up', () => {
  const c = previewCamera(4, 1.4, 'blueprint');
  const away = c.position.map((v, k) => v - c.target[k]);
  assert.ok(Math.abs(away[0]) < 1e-9 && Math.abs(away[2]) < 1e-9 && away[1] > 0, `camera at ${away}`);
  const cam = cameraFor(4, 1.4, 'blueprint');
  assert.ok(new THREE.Vector3(0, 0, -3).project(cam).y > 0.1, 'the nose is not up the screen');
});

test('the blueprint draws the hull see-through and the hardware over it', () => {
  for (const id of ['wayfarer', 'interceptor', 'gunship']) {
    const { plan, palette } = look(id);
    const group = blueprintGroup(plan, palette);
    const meshes = [];
    group.traverse((o) => { if (o.isMesh || o.isLineSegments) meshes.push(o); });
    const fill = meshes.find((m) => m.userData.blueprint === 'fill');
    const edges = meshes.find((m) => m.userData.blueprint === 'edges');
    const hardware = meshes.filter((m) => m.userData.blueprint === 'hardware');
    assert.ok(fill && fill.material.transparent && fill.material.depthWrite === false, `${id}: no see-through fill`);
    assert.ok(edges?.isLineSegments, `${id}: no edges`);
    assert.ok(hardware.length > 0, `${id}: no hardware`);
    // The hull writes no depth, so it never hides the hardware; the hardware still hides its own back faces.
    for (const m of meshes.filter((x) => x.userData.blueprint !== 'hardware')) assert.equal(m.material.depthWrite, false, `${id}: the hull hides what is under it`);
    for (const m of hardware) {
      assert.ok(m.material.depthTest && m.material.depthWrite, `${id}: hardware does not hide its own back`);
      // Drawn with the hull's see-through pieces, after them (three sorts by renderOrder only within one list).
      assert.ok(m.material.transparent && m.material.opacity === 1, `${id}: hardware drawn before the hull, in the opaque list`);
      assert.ok(m.renderOrder > fill.renderOrder && m.renderOrder > edges.renderOrder, `${id}: hardware drawn under the hull`);
    }
  }
});

test('disposeTree frees every geometry and material once', () => {
  const { plan, palette } = look('gunship');
  const group = blueprintGroup(plan, palette);
  const calls = new Map();
  group.traverse((o) => {
    for (const r of [o.geometry, ...[o.material].flat()].filter(Boolean)) {
      if (calls.has(r)) continue;
      calls.set(r, 0);
      r.dispose = () => calls.set(r, calls.get(r) + 1);
    }
  });
  assert.ok(calls.size > 4);
  disposeTree(group);
  for (const [r, n] of calls) assert.equal(n, 1, `${r.type} ${r.name} disposed ${n} times`);
});

test('a lost context is asked back and reported, and so is its return', () => {
  const canvas = new EventTarget();
  const seen = [];
  const context = watchContext(canvas, (lost) => seen.push(lost));
  assert.equal(context.lost, false);
  const lost = new Event('webglcontextlost', { cancelable: true });
  canvas.dispatchEvent(lost);
  assert.equal(lost.defaultPrevented, true, 'the context was not asked back');
  assert.equal(context.lost, true);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(context.lost, false);
  assert.deepEqual(seen, [true, false]);
});

test('no WebGL leaves a working, empty preview', () => {
  const preview = createPreview();
  assert.equal(preview.status, 'none');
  const { plan, palette } = look('wayfarer');
  assert.doesNotThrow(() => {
    preview.show(plan, palette);
    preview.showModel(() => assert.fail('a model built with nowhere to draw it'));
    preview.clear();
    preview.setView('blueprint');
    preview.resize(400, 300);
    preview.start();
    preview.stop();
  });
  assert.deepEqual(preview.project([[0, 0, 0], [1, 0, 0]]), [null, null]);
});

// ---- The Encounters tab's models ----

const { encounterModel } = await import('../src/render/encountermodel.js');
const { encounterVariants } = await import('../src/sim/encountervariants.js');
const { ENCOUNTER_IDS } = await import('../src/sim/encounters.js');
const { RIM_STRENGTH } = await import('../src/render/ships.js');
const { typeColor } = await import('../src/gen/palettes.js');

const first = (id) => encounterVariants(id, {})[0];

test('every entry has a model, centred, inside the radius it gives', () => {
  for (const id of ENCOUNTER_IDS) {
    const { object, radius } = encounterModel(id, first(id));
    assert.ok(Number.isFinite(radius) && radius > 0, `${id}: radius ${radius}`);
    object.updateMatrixWorld(true);
    const sphere = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
    assert.ok(sphere.center.length() < radius * 0.02, `${id}: centred at ${sphere.center.toArray()}`);
    assert.ok(sphere.radius <= radius * 1.0001, `${id}: reaches ${sphere.radius} past its radius ${radius}`);
    disposeTree(object);
  }
});

test("each variant's model is that variant: its design, and a boss's every part's", () => {
  for (const id of ['dart', 'jelly', 'flak', 'derelict', 'silo', 'carrier', 'ringfort']) {
    for (const v of encounterVariants(id, {})) {
      const { object } = encounterModel(id, v);
      assert.deepEqual(object.userData.design, v.design, `${id}: ${v.key}`);
      disposeTree(object);
    }
  }
  const leviathan = encounterModel('leviathan', first('leviathan')).object;
  assert.equal(leviathan.userData.parts, 16, 'the leviathan without its body and nodes'); // 12 segments, 4 nodes
  assert.equal(encounterModel('carrier', first('carrier')).object.userData.parts, 6);
});

test('an elite variant carries its strobes, lit by the preview each frame; a plain one has none', () => {
  const strobes = (object) => {
    const out = [];
    object.traverse((o) => { if (o.name === 'strobe') out.push(o); });
    return out;
  };
  const variants = encounterVariants('dart', { dart: 1 });
  const plain = encounterModel('dart', variants[0]).object;
  assert.equal(strobes(plain).length, 0);
  assert.equal(plain.userData.animate, undefined);
  const elite = encounterModel('dart', variants.find((v) => v.elite)).object;
  assert.equal(strobes(elite).length, 2);
  elite.userData.animate(0); // the left strobe's flash starts each beat
  assert.ok(strobes(elite).some((s) => s.visible), 'no strobe lit');
  disposeTree(plain);
  disposeTree(elite);
});

test("an entry's model wears its type's colour, as the sim's enemy does: its glow, and its rim", () => {
  const hue = (c) => new THREE.Vector3(c.r, c.g, c.b).normalize(); // the glow's brightness follows its engines
  for (const id of ENCOUNTER_IDS.filter((id) => typeColor(id))) {
    const type = new THREE.Color(typeColor(id).hex);
    const object = encounterModel(id, first(id)).object;
    const glows = [], rims = [];
    object.traverse((o) => {
      if (o.material?.isMeshBasicMaterial && o.material.toneMapped === false) glows.push(o.material.color);
      if (o.material?.userData.rim) rims.push(o.material.userData.rim.value);
    });
    assert.ok(glows.length > 0, `${id}: no glow`);
    for (const g of glows) {
      assert.ok(hue(g).distanceTo(hue(type)) < 1e-6, `${id}: glow ${g.getHexString()}, not its type's`);
    }
    if (id !== 'mimic') assert.ok(rims.length > 0, `${id}: no rim`); // a mimic is all rock, which wears none
    const want = type.clone().multiplyScalar(RIM_STRENGTH);
    for (const rim of rims) assert.ok(rim.equals(want), `${id}: rim ${rim.getHexString()}, not its type's`);
    disposeTree(object);
  }
});
