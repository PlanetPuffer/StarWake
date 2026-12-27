// The dock's preview: the camera frames the whole ship, the blueprint shows the hardware through the hull, and a
// model is freed when it is replaced. A node test has no DOM: a stub canvas stands in (no WebGL at all).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NO_PERKS } from '../src/sim/ranks.js';

// Enough of a 2D canvas for the engine glow texture; `getContext('webgl2'/'webgl')` gives null, as with no WebGL.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({
  getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {},
  style: {}, width: 300, height: 150,
});
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { blueprintGroup, createPreview, disposeTree, previewCamera, watchContext } = await import('../src/render/preview.js');
const { playerLook } = await import('../src/gen/playerlook.js');
const { wornPalette } = await import('../src/gen/palettes.js');
const { createRng } = await import('../src/core/rng.js');

const item = (id) => ({ id, level: 1 });
const fullKit = () => ({
  primary: item('rail'), secondarySlots: 3, secondaries: [item('seeker'), item('swarm'), item('flak')],
  shield: item('bulwark'), moduleSlots: 2, modules: [item('drone'), item('overdrive')],
});
const look = (id, seed = 2) => {
  const { plan } = playerLook({ id, seed, perks: NO_PERKS }, fullKit());
  return { plan, palette: { ...wornPalette(createRng(seed), null), finish: 'flesh' } }; // flesh: no panel texture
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
    preview.play(() => assert.fail('a show staged with nowhere to draw it'));
    preview.clear();
    preview.setView('blueprint');
    preview.resize(400, 300);
    preview.start();
    preview.stop();
  });
  assert.deepEqual(preview.project([[0, 0, 0], [1, 0, 0]]), [null, null]);
});

test('a pane collapsed to nothing is not shown: its show waits, then goes on when it has a size again', () => {
  const frames = [];
  globalThis.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
  globalThis.cancelAnimationFrame = () => {};
  globalThis.window ??= { devicePixelRatio: 1 };
  const renderer = { setPixelRatio() {}, setSize() {}, setClearColor() {}, getContext: () => ({ blendFunc() {} }), render() { renderer.drawn++; }, compile() {}, drawn: 0 };
  const preview = createPreview({ makeRenderer: () => renderer });
  const stepped = [];
  preview.play(() => ({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), frame: (dt) => stepped.push(dt), dispose() {} }));
  preview.resize(400, 300);
  preview.start();
  let now = performance.now();
  const tick = () => { now += 16; frames.shift()(now); };
  tick();
  assert.ok(stepped.at(-1) > 0, 'a shown show did not step');
  preview.resize(0, 0);
  const steps = stepped.length, draws = renderer.drawn;
  tick();
  tick();
  assert.equal(stepped.length, steps, 'a collapsed show stepped unseen');
  assert.equal(renderer.drawn, draws, 'a collapsed preview drew');
  preview.resize(400, 300);
  tick();
  assert.ok(stepped.at(-1) > 0, 'the show did not go on once shown again');
  preview.stop();
});

test('a ship turns at the idle rate and a show runs at the full one, however fast the display', () => {
  let ask = null;
  globalThis.requestAnimationFrame = (fn) => { ask = fn; return 1; };
  globalThis.cancelAnimationFrame = () => { ask = null; };
  globalThis.window ??= { devicePixelRatio: 1 };
  const renderer = { setPixelRatio() {}, setSize() {}, setClearColor() {}, getContext: () => ({ blendFunc() {} }), render() { renderer.drawn++; }, compile() {}, drawn: 0 };
  let rate = (idle) => (idle ? 30 : 60);
  const preview = createPreview({ makeRenderer: () => renderer, rate: (i) => rate(i) });
  preview.resize(400, 300);
  const { plan, palette } = look('wayfarer');
  let now = performance.now();
  /** Frames drawn in the second of a 120 Hz display once the preview has had one to settle. */
  const second = () => {
    preview.start();
    let before = 0;
    for (let i = 0; i < 240; i++) {
      if (i === 120) before = renderer.drawn;
      ask(now += 1000 / 120);
    }
    preview.stop();
    return renderer.drawn - before;
  };
  preview.show(plan, palette);
  assert.equal(second(), 30);
  preview.play(() => ({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), frame() {}, dispose() {} }));
  assert.equal(second(), 60);
  rate = () => Infinity;
  assert.equal(second(), 120);
});

// The preview's canvas is see-through, so light added by a flame or glow must leave its alpha alone: a flame's square
// writes alpha 1 where it adds no light, and the pane showed it as a black box under the engines.
test('added light covers nothing of the pane behind the preview', () => {
  const calls = [];
  const gl = { ONE: 1, ZERO: 0, SRC_ALPHA: 770, ONE_MINUS_SRC_ALPHA: 771,
    blendFunc: (...a) => calls.push(['both', ...a]), blendFuncSeparate: (...a) => calls.push(['separate', ...a]) };
  createPreview({ makeRenderer: () => ({ setClearColor() {}, getContext: () => gl }) });
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE); // three's additive blending, and premultiplied
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); // anything else stays as asked
  assert.deepEqual(calls, [
    ['separate', gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE],
    ['separate', gl.ONE, gl.ONE, gl.ZERO, gl.ONE],
    ['both', gl.ZERO, gl.SRC_ALPHA],
  ]);
});

test('with the two guns fitted, they stand joined at the tail, in the picture on every hull, and go with the model', async () => {
  const { joinedGuns } = await import('../src/render/twoguns.js');
  for (const id of ['mattock', 'wayfarer', 'switchblade', 'starwake']) {
    const { plan } = playerLook({ id, seed: 2, perks: NO_PERKS }, { ...fullKit(), secondarySlots: 1, secondaries: [item('seeker')] }), pair = joinedGuns(plan), cam = cameraFor(plan.radius, 1.6, 'turn');
    assert.equal(pair.children.length, 2);
    const box = new THREE.Box3().setFromObject(pair), v = new THREE.Vector3();
    assert.ok(Math.abs(box.min.x + box.max.x) < 0.6, `${id}: in the middle`);
    for (let turn = 0; turn < 8; turn++) for (let c = 0; c < 8; c++) {
      v.set(c & 1 ? box.min.x : box.max.x, c & 2 ? box.min.y : box.max.y, c & 4 ? box.min.z : box.max.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn * Math.PI / 4).project(cam);
      assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1, `${id}: ${v.x.toFixed(2)}, ${v.y.toFixed(2)} turned ${turn}`);
    }
    disposeTree(pair);
  }
});
