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
const { ENCOUNTER_PAGES, entrySide } = await import('../src/sim/encounterpages.js');
const { encounterVariants } = await import('../src/sim/encountervariants.js');
const { BASE_SHIP } = await import('../src/sim/progress.js');
const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
const { DEFAULT_LOADOUT } = await import('../src/sim/loadout.js');
const { STRUCTURES } = await import('../src/gen/sites.js');
const { buildersOf } = await import('../src/gen/sidekits.js');
const { castOf, newWar } = await import('../src/sim/campaign.js');

const DT = 1 / 60;
const W = 640, H = 400; // the canvas, in device pixels
/** The show of `id` in `variant` (by default its first, as the first side that builds it does, if one does) at `phase`. */
const options = (id, variant = encounterVariants(id, {}, buildersOf(id)[0] ?? null)[0], phase = 1) => ({ id, variant, phase, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
/** Every entry of every Encounters page, as its page stages it: `[id, variant]`. */
const PAGE_SHOWS = ENCOUNTER_PAGES.flatMap((page) => page.sections.flatMap((s) => s.ids.map((id) => [id, encounterVariants(id, {}, entrySide(page.id, id))[0]])));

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

test("every encounter's show, on every page it is on, draws every ship it staged, where it flies", () => {
  for (const [id, variant] of PAGE_SHOWS) {
    const view = createShowView(options(id, variant));
    play(view, 6);
    const { position } = view.camera;
    assert.ok(Number.isFinite(position.x + position.y + position.z), `${id}: the camera is lost`);
    const drawn = [];
    view.scene.traverse((o) => { if (o.userData.setEngines && o.visible) drawn.push(o.position); });
    const { sim, staged } = view.show;
    // A needlefin shoal draws as one instanced school, not a mesh a fish.
    for (const e of [sim.player, ...staged.ships].filter((e) => e.alive && e.role !== 'needlefin')) {
      assert.ok(drawn.some((p) => p.distanceTo(e.flight.position) < e.radius + 10), `${id}: its ${e.role} is not drawn`);
    }
    view.dispose();
  }
});

test("a flier's lead is kept in view, close enough to see it whole, from the opening on", () => {
  for (const id of ['dart', 'sniper', 'veilwing', 'jelly', 'derelict', 'relay', 'shielder']) {
    const view = createShowView(options(id));
    let checked = 0, least = Infinity;
    play(view, 20, () => {
      const { sim, staged } = view.show;
      if (sim.time < 1) return; // settling from the first frame
      const lead = staged.ships.find((e) => e.alive) ?? null;
      const rock = staged.rocks.find((r) => r.alive && r.satellite);
      const thing = lead ? { at: lead.flight.position, r: lead.radius } : rock ? { at: rock.pos, r: rock.radius } : null;
      if (!thing) return;
      assert.ok(inView(onScreen(view.camera, thing.at), 1), `${id} at ${sim.time.toFixed(2)} s: its lead out of view`);
      // How much of the view's height the lead's radius takes: it must never shrink to a speck.
      const fill = thing.r / (view.camera.position.distanceTo(thing.at) * Math.tan(THREE.MathUtils.degToRad(view.camera.fov / 2)));
      least = Math.min(least, fill);
      checked++;
    });
    assert.ok(checked > 100, `${id}: hardly anything to check`);
    assert.ok(least > 0.04, `${id}: its lead shrank to ${least.toFixed(3)} of the view`);
    view.dispose();
  }
});

test("a boss is seen from the game's chase camera behind the stand-in, kept in its sights", () => {
  for (const id of ['carrier', 'devilfish', 'stormfort']) {
    const view = createShowView(options(id));
    let checked = 0;
    play(view, 20, () => {
      const { sim } = view.show;
      if (sim.time < OPENING + EASE + 0.5) return;
      const p = sim.player.flight.position, cam = view.camera;
      assert.ok(cam.position.distanceTo(p) < 20, `${id}: the camera is ${cam.position.distanceTo(p).toFixed(0)} from the stand-in`);
      assert.ok(Math.abs(cam.fov - 70) < 1, `${id}: fov ${cam.fov}`);
      assert.ok(inView(onScreen(cam, sim.boss.flight.position)), `${id} at ${sim.time.toFixed(2)} s: the boss is out of view`);
      checked++;
    });
    assert.ok(checked > 100, `${id}: hardly anything to check`);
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
    const shared = new Set(); // a kit ship's geometry is kept for the next one like it (see render/kitbuild.js)
    view.scene.traverse((o) => { if (o.userData.kit || o.name === 'carrier') o.traverse((m) => shared.add(m.geometry)); }); // and a warship's (render/warship.js)
    view.scene.traverse((o) => {
      // A sprite's quad is three's own, shared by every sprite (see preview.js disposeTree): never freed.
      for (const r of [o.isSprite || shared.has(o.geometry) ? null : o.geometry, ...[o.material].flat()].filter(Boolean)) {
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

test('the ground patch is drawn before everything see-through, so it never paints over a blast or a shot', () => {
  const view = createShowView(options('flak'));
  play(view, 5);
  const ground = [], seeThrough = [];
  view.scene.traverse((o) => {
    if (o.userData.ground) ground.push(o);
    else if ([o.material].flat().some((m) => m?.transparent)) seeThrough.push(o);
  });
  assert.ok(ground.length > 0 && seeThrough.length > 0);
  const first = Math.min(...seeThrough.map((o) => o.renderOrder));
  for (const g of ground) assert.ok(g.renderOrder < first, `the ground at ${g.renderOrder}, an effect at ${first}`);
  view.dispose();
});

test("a show compiles each stage's shaders as it stages, before the last stage's go, and leaves nothing of it", () => {
  const calls = [];
  let view = null, firstStage = null;
  const resources = (root) => {
    const out = new Set();
    root.traverse((o) => { for (const r of [o.isSprite ? null : o.geometry, ...[o.material].flat()].filter(Boolean)) out.add(r); });
    return out;
  };
  const freed = new Set();
  const compile = (scene, camera) => {
    if (calls.length === 0) {
      firstStage = resources(scene);
      for (const r of firstStage) r.addEventListener('dispose', () => freed.add(r));
    }
    calls.push({ scene, camera, freedSoFar: freed.size });
  };
  view = createShowView({ ...options('rammer'), compile }); // a rammer goes up within seconds, so its show ends soon
  assert.equal(calls.length, 1, 'not compiled as it stages');
  assert.equal(calls[0].scene, view.scene);
  assert.equal(calls[0].camera, view.camera);
  play(view, 10);
  assert.ok(calls.length >= 2, 'never restaged, or not compiled when it did');
  assert.equal(calls[1].freedSoFar, 0, "the last stage's shaders were let go before the new stage's compiled");
  const kept = resources(view.scene); // the view's own: its lights, swatches and ground, built once
  const left = [...firstStage].filter((r) => !kept.has(r) && !freed.has(r));
  assert.deepEqual(left.map((r) => r.type), [], 'the first stage left behind');
  view.dispose();
});

test('a boss show opens on its arrival framed where it arrives: the camera holds its spot, not its slide', () => {
  const view = createShowView(options('carrier'));
  const boss = view.show.sim.boss;
  const spots = [];
  play(view, 0.7, () => spots.push(onScreen(view.camera, boss.flight.position)));
  assert.ok(boss.arrival > 0, 'still arriving');
  assert.ok(spots.every((q) => inView(q)), 'its spot stays on screen the whole arrival');
  view.dispose();
});

test('a capital ship show draws the whole ship and frames all of it, not one of its parts', () => {
  for (const id of ['meridian', 'bastion']) {
    const view = createShowView(options(id));
    play(view, 8);
    const cap = view.show.sim.capitals[0];
    assert.ok(cap, `${id}: no capital staged`);
    const hulls = [];
    view.scene.traverse((o) => { if (o.name === 'section' || o.userData.uniforms) hulls.push(o); });
    assert.ok(hulls.length > 0, `${id}: its hull is not in the scene`);
    const half = cap.plan.length / 2, along = new THREE.Vector3(0, 0, 1).applyQuaternion(cap.flight.quaternion);
    for (const end of [half, -half]) {
      const q = onScreen(view.camera, new THREE.Vector3().copy(cap.flight.position).addScaledVector(along, end));
      assert.ok(inView(q), `${id}: an end of the ship is out of frame`);
    }
    view.dispose();
  }
});

// The preview's canvas at 1280x720 and at 1600x900, in pixels, and a narrow one.
const STAGES = [[518, 237], [660, 303], [360, 220]];

/** The box on screen (normalised device coordinates) of every vertex `view` draws of its capital ship. */
function capitalOnScreen(view) {
  let ship = null;
  view.scene.traverse((o) => { if (o.userData.uniforms) ship = o; });
  view.scene.updateMatrixWorld(true);
  view.camera.updateMatrixWorld();
  const box = new THREE.Box2(), p = new THREE.Vector3(), q = new THREE.Vector2();
  ship.traverseVisible((o) => {
    const at = o.isMesh && !o.isInstancedMesh ? o.geometry.attributes.position : null;
    for (let i = 0; i < (at?.count ?? 0); i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).project(view.camera);
      box.expandByPoint(q.set(p.x, p.y));
    }
  });
  return box;
}

test('a capital ship show, settled, holds the whole ship in the middle of the preview, filling most of it', () => {
  for (const id of ['meridian', 'bastion']) {
    for (const [width, height] of STAGES) {
      const view = createShowView(options(id));
      for (let frame = 1; frame <= 20 / DT; frame++) {
        view.frame(DT, width, height);
        if (frame * DT < OPENING + 2 || frame % 30) continue; // settled, then every half second of its turn
        const box = capitalOnScreen(view), where = `${id} at ${width}x${height}, ${(frame * DT).toFixed(1)} s`;
        const mid = box.getCenter(new THREE.Vector2()), size = box.getSize(new THREE.Vector2()).multiplyScalar(0.5);
        assert.ok(box.min.x >= -1 && box.min.y >= -1 && box.max.x <= 1 && box.max.y <= 1, `${where}: not whole`);
        assert.ok(Math.abs(mid.x) < 0.03 && Math.abs(mid.y) < 0.03, `${where}: off centre by ${mid.x.toFixed(2)}, ${mid.y.toFixed(2)}`);
        const fill = Math.max(size.x * width, size.y * height) / Math.min(width, height);
        assert.ok(fill > 0.6, `${where}: fills only ${fill.toFixed(2)} of the preview's shorter dimension`);
      }
      view.dispose();
    }
  }
});

test("a named pilot's show draws their ship, where it flies", () => {
  for (const pilot of newWar(1).campaign.rosters.hegemony.map(castOf)) {
    const view = createShowView({ pilot, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    play(view, 6);
    const [e] = view.show.staged.ships;
    assert.ok(inView(onScreen(view.camera, e.flight.position)), `${pilot.callsign}: out of view`);
    view.dispose();
  }
});

test("a mimic's show has its stone drawn: the field does not do it there", () => {
  let asked = 0;
  const view = createShowView({ ...options('mimic'), bake: () => { asked++; return () => {}; } });
  play(view, 1);
  assert.ok(asked > 0, 'its stone is left a ball');
  view.dispose();
});
