// The encounters show on screen (src/render/show.js): every encounter's show draws, each section's camera frames what
// it should, a frame steps the sim at most twice, an ended show comes round again as the same scene, and nothing is
// left once it is disposed. Node has no WebGL, so only the scene is checked, not a picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { EASE, createShowView } = await import('../src/render/show.js');
const { OPENING, SHOW_LOOP, stageShow } = await import('../src/sim/show.js');
const { ENCOUNTER_IDS } = await import('../src/sim/encounters.js');
const { encounterVariants } = await import('../src/sim/encountervariants.js');
const { BASE_SHIP } = await import('../src/sim/progress.js');
const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
const { DEFAULT_LOADOUT } = await import('../src/sim/loadout.js');
const { STRUCTURES } = await import('../src/gen/sites.js');
const { forwardOf } = await import('../src/sim/flight.js');

const DT = 1 / 60;
const W = 640, H = 400; // the canvas, in device pixels
const options = (id, variant = encounterVariants(id, {})[0], phase = 1) => ({ id, variant, phase, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });

/** Frames of `view` for `seconds`, calling `each()` after every one. */
function play(view, seconds, each = () => {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    view.frame(DT, W, H);
    each();
  }
}

/** Where `p` lands in `camera`'s view: x and y in [-1, 1] when on screen, z < 1 when in front. */
function onScreen(camera, p) {
  camera.updateMatrixWorld();
  return new THREE.Vector3().copy(p).project(camera);
}
const inView = (q, margin = 1) => Math.abs(q.x) <= margin && Math.abs(q.y) <= margin && q.z < 1;

test("every encounter's show draws", () => {
  for (const id of ENCOUNTER_IDS) {
    const view = createShowView(options(id));
    play(view, 6);
    const { position } = view.camera;
    assert.ok(Number.isFinite(position.x + position.y + position.z), `${id}: the camera is lost`);
    let meshes = 0;
    view.scene.traverse((o) => { if (o.isMesh || o.isInstancedMesh) meshes++; });
    assert.ok(meshes > 0, `${id}: nothing drawn`);
    view.dispose();
  }
});

test('a flier is kept in view, and opens close on it', () => {
  for (const id of ['dart', 'sniper', 'veilwing', 'jelly', 'derelict', 'relay']) {
    const view = createShowView(options(id));
    const fill = []; // the share of the view's height the encounter's radius takes, during the opening
    let checked = 0;
    play(view, 20, () => {
      const { sim, staged } = view.show;
      const t = sim.time;
      const things = [...staged.ships.filter((e) => e.alive).map((e) => ({ at: e.flight.position, r: e.radius })),
        ...staged.rocks.filter((r) => r.alive).map((r) => ({ at: r.pos, r: r.radius }))];
      if (t < 1) return; // settling from the first frame
      for (const { at } of things) {
        assert.ok(inView(onScreen(view.camera, at), 1.05), `${id} at ${t.toFixed(2)} s: out of view`);
        checked++;
      }
      if (t < OPENING && things.length) {
        const mid = things.reduce((m, x) => m.add(x.at), new THREE.Vector3()).divideScalar(things.length);
        const radius = Math.max(...things.map((x) => x.at.distanceTo(mid) + x.r));
        fill.push(radius / (view.camera.position.distanceTo(mid) * Math.tan(THREE.MathUtils.degToRad(view.camera.fov / 2))));
      }
    });
    assert.ok(checked > 100, `${id}: hardly anything to check`);
    assert.ok(Math.max(...fill) > 0.5, `${id}: the opening is not close (${Math.max(...fill).toFixed(3)})`);
    view.dispose();
  }
});

test("a boss is seen from the chase camera behind the stand-in, as in flight", () => {
  for (const id of ['carrier', 'leviathan', 'ringfort']) {
    const view = createShowView(options(id));
    play(view, OPENING + EASE + 1);
    const p = view.show.sim.player.flight;
    const cam = view.camera;
    assert.ok(cam.position.distanceTo(p.position) < 20, `${id}: the camera is ${cam.position.distanceTo(p.position).toFixed(0)} from the stand-in`);
    assert.ok(Math.abs(cam.fov - 70) < 1, `${id}: fov ${cam.fov}`);
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    assert.ok(look.dot(forwardOf(p.quaternion, new THREE.Vector3())) > 0.8, `${id}: not looking where the stand-in flies`);
    view.dispose();
  }
});

test('a ground target is looked down on from three-quarters, over a patch of its ground', () => {
  for (const id of ['flak', 'silo', 'hive']) {
    const view = createShowView(options(id));
    play(view, OPENING + EASE + 1);
    const { sim, staged } = view.show;
    const target = staged.ships[0]?.flight.position ?? new THREE.Vector3(staged.structures[0].x, staged.structures[0].y + STRUCTURES[staged.structures[0].kind].height / 2, staged.structures[0].z);
    const q = onScreen(view.camera, target);
    assert.ok(inView(q, 0.3), `${id}: the target is at ${q.x.toFixed(2)}, ${q.y.toFixed(2)}, not near the middle`);
    const from = view.camera.position.clone().sub(target);
    const elevation = THREE.MathUtils.radToDeg(Math.asin(from.y / from.length()));
    assert.ok(elevation > 20 && elevation < 60, `${id}: seen from ${elevation.toFixed(0)}° up`);
    const ground = [];
    view.scene.traverse((o) => { if (o.userData.ground) ground.push(o); });
    assert.ok(ground.length > 0, `${id}: no ground`);
    const pos = ground[0].geometry.attributes.position;
    assert.ok(Math.abs(pos.getY(0) - sim.terrain.heightAt(pos.getX(0), pos.getZ(0))) < 1e-3, `${id}: the ground is not its terrain`);
    view.dispose();
  }
});

test('a frame steps the show at most twice, however long it was', () => {
  const view = createShowView(options('dart'));
  view.frame(DT, W, H);
  const t0 = view.show.sim.time;
  view.frame(1, W, H);
  assert.ok(Math.abs(view.show.sim.time - t0 - 2 * DT) < 1e-9, `stepped ${((view.show.sim.time - t0) / DT).toFixed(2)} times`);
  view.dispose();
});

test('an ended show comes round again, staged afresh as the same scene', () => {
  const opts = options('carrier');
  const view = createShowView(opts);
  play(view, SHOW_LOOP + 0.5);
  const { sim } = view.show;
  assert.ok(sim.time < 1, `still at ${sim.time.toFixed(2)} s`);
  const fresh = stageShow(opts);
  while (fresh.sim.time < sim.time - 1e-9) fresh.step(DT);
  assert.ok(fresh.sim.player.flight.position.distanceTo(sim.player.flight.position) < 1e-9, 'not the same scene');
  let ships = 0;
  view.scene.traverse((o) => { if (o.userData.setEngines && o.visible) ships++; });
  assert.ok(ships > 1, 'the restaged ships are not drawn');
  view.dispose();
});

test('disposing a show leaves nothing in its scene and frees what it built', () => {
  for (const id of ['flak', 'derelict', 'carrier']) {
    const view = createShowView(options(id));
    play(view, 2);
    const freed = new Set(), built = new Set();
    view.scene.traverse((o) => {
      // A sprite's quad is three's own, shared by every sprite (see preview.js disposeTree): never freed.
      for (const r of [o.isSprite ? null : o.geometry, ...[o.material].flat()].filter(Boolean)) {
        built.add(r);
        r.addEventListener('dispose', () => freed.add(r));
      }
    });
    view.dispose();
    assert.deepEqual(view.scene.children, []);
    const kept = [...built].filter((r) => !freed.has(r));
    assert.deepEqual(kept.map((r) => r.type), [], `${id}: not freed`);
  }
});
