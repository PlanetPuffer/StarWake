import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AT_A_TIME, READY, WAIT, createReadiness, unculled, warmUp, warmWaiting, workOn } from '../src/render/warmup.js';
import { createSim } from '../src/sim/world.js';
import { inOneGo } from '../src/core/steps.js';
import { ENVIRONMENTS, seedFor } from '../src/gen/scene.js';
import { handsOff } from '../src/input/input.js';
import { flying } from './battlekit.js';

// Enough of a 2D canvas for the cloud and glow textures (see showview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { buildView, createView } = await import('../src/render/view.js');

/** A gfx with no GL that keeps what it was asked: `ready` is whether its programs are, `drawnWith` the parts it has drawn. */
function stubGfx() {
  const gfx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: { height: 400 } }, quality: 'high',
    ready: true, compiled: () => gfx.ready, asked: [], draws: [], drawnWith: new Set(), renders: 0,
    fresh: () => 0, // how many programs of its own a part needs
    compile(scene = gfx.scene, part = scene) { gfx.asked.push([scene, part]); return gfx.fresh(part); },
    unmet: 0, meet: () => gfx.unmet > 0 && gfx.unmet-- > 0,
    tried: (part) => gfx.drawnWith.has(part),
    warm(scene, parts) {
      const seen = [];
      scene.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isLine) seen.push(o); });
      gfx.draws.push({ parts, seen });
      for (const part of parts) gfx.drawnWith.add(part);
    },
    render() { gfx.renders++; }, bake: () => () => {},
  };
  return gfx;
}

/** A scene as a view's: lights, things of its own and a group of actors. */
function stage() {
  const scene = new THREE.Scene(), root = new THREE.Group(), actors = new THREE.Group();
  const thing = (name) => { const m = new THREE.Mesh(); m.name = name; return m; };
  const hidden = thing('hidden');
  hidden.visible = false;
  for (let i = 0; i < 8; i++) actors.add(thing(`actor ${i}`));
  root.add(new THREE.AmbientLight(), thing('sky'), hidden, actors);
  scene.add(root);
  let settled = false;
  return { view: { scene, *settle() { settled = true; yield; } }, get settled() { return settled; }, all: [root.children[1], hidden, ...actors.children] };
}

test('everything is compiled for its own scene, part by part, the hidden and what rides the camera too, and no light', () => {
  const gfx = stubGfx(), { view, all } = stage();
  for (const steps = warmUp(gfx, view); !steps.next(true).done;);
  assert.deepEqual(new Set(gfx.asked.map(([, part]) => part)), new Set([...all, gfx.camera]));
  assert.ok(gfx.asked.every(([scene]) => scene === view.scene));
});

test('it draws once the programs are ready, each part once with the rest out of sight, and shows everything again', () => {
  const gfx = stubGfx(), set = stage(), { view, all } = set, shown = all.filter((o) => o.visible);
  for (const part of shown) gfx.drawnWith.add(part);
  gfx.ready = false;
  const steps = warmUp(gfx, view);
  let step = steps.next();
  while (step.value !== WAIT) step = steps.next();
  assert.ok(set.settled, 'compiled before the ships were there');
  assert.equal(steps.next().value, WAIT);
  assert.equal(gfx.draws.length, 0, 'drawn with programs that are not ready: the frame would wait for them');
  gfx.ready = true;
  for (let k = 0; k < 20; k++) assert.equal(steps.next().done, false);
  assert.equal(steps.next().value, READY);
  assert.ok(!gfx.asked.some(([, part]) => part === gfx.camera), 'what rides the camera is still being drawn by the view on screen, and would wait for its new program');
  while (!steps.next(true).done);
  assert.equal(gfx.asked.at(-1)[1], gfx.camera);
  assert.ok(gfx.draws.length > 1, 'all in one draw');
  assert.deepEqual(gfx.draws.flatMap((d) => d.parts), shown);
  for (const { parts, seen } of gfx.draws) assert.deepEqual(new Set(seen), new Set(parts));
  assert.deepEqual(all.filter((o) => o.visible), shown);
});

test('what draws with a program never drawn with waits to be hurried: the first draw of one can stall', () => {
  const gfx = stubGfx(), { view, all } = stage(), fresh = all[0];
  for (const part of all.slice(1)) gfx.drawnWith.add(part);
  const steps = warmUp(gfx, view);
  let step = steps.next();
  while (step.value !== READY) step = steps.next();
  assert.ok(!gfx.draws.some((d) => d.parts.includes(fresh)));
  assert.equal(steps.next().value, READY);
  while (!steps.next(true).done);
  assert.deepEqual(gfx.draws.at(-1).parts, [fresh]);
});

test('the GPU is sent no more than a few new programs a frame: its own time for them is not in ours, and holds up what the frame draws', () => {
  for (const [each, most] of [[1], [2], [3], [1, 4]]) { // (`most`: as the caller asks, where nothing on screen moves)
    const gfx = stubGfx(), { view, all } = stage(), steps = warmUp(gfx, view, most), limit = most ?? AT_A_TIME;
    gfx.fresh = (part) => (part === gfx.camera ? 0 : each);
    let sent = 0, frames = 0;
    while (gfx.asked.length < all.length) {
      const had = gfx.asked.length, { value } = steps.next();
      sent += each * (gfx.asked.length - had);
      assert.ok(sent < limit + each, `${sent} in a frame`);
      if (value === WAIT) { sent = 0; frames++; }
    }
    assert.ok(frames >= Math.floor((all.length * each) / (limit + each - 1)) - 1, `${frames} frames`);
    if (most) assert.ok(frames <= Math.ceil((all.length * each) / most), `${frames} frames`);
  }
});

test('what comes last can be taken a part at a time too, its programs waited for, where nothing moves for longer than a frame', () => {
  const gfx = stubGfx(), { view, all } = stage(), steps = warmUp(gfx, view), shown = all.filter((o) => o.visible);
  while (steps.next().value !== READY);
  gfx.ready = false;
  assert.equal(steps.next(true).value, WAIT);
  assert.equal(gfx.asked.at(-1)[1], gfx.camera);
  assert.equal(steps.next().value, WAIT);
  assert.equal(gfx.draws.length, 0, 'drawn before they were ready');
  gfx.ready = true;
  while (!steps.next().done) assert.ok(gfx.draws.length <= shown.length);
  assert.deepEqual(gfx.draws.map((d) => d.parts), shown.map((part) => [part]));
});

test('work goes on for its time, a wait ends the frame, and what comes last is held back or taken at the same pace', () => {
  const log = [], steps = function* () { for (const s of [1, 2, WAIT, 3]) { log.push(s); yield s === WAIT ? s : undefined; } while (!(yield READY)) log.push('held'); for (const s of [4, WAIT, 5]) { log.push(s); yield s === WAIT ? s : undefined; } return 'made'; };
  const work = steps(), frame = (o) => { log.length = 0; const step = workOn(work, 1000, o); return [...log, step.done ? step.value : step.value === READY ? 'ready' : '']; };
  assert.deepEqual(frame({ last: false }), [1, 2, WAIT, '']);
  assert.deepEqual(frame({ last: false }), [3, 'ready']);
  assert.deepEqual(frame({ last: false }), ['held', 'ready']);
  assert.deepEqual(frame(), ['held', 4, WAIT, ''], 'all of what comes last in one frame');
  assert.deepEqual(frame(), [5, 'made']);
  log.length = 0;
  assert.equal(workOn(steps(), 0).done, false);
  assert.deepEqual(log, [1], 'no time, and more than a step');
  log.length = 0;
  assert.equal(workOn(steps(), 0, { hurry: true, last: false }).value, 'made');
});

test('every program is asked what three asks at its first draw before it draws, one a step, and once it is ready', () => {
  const gfx = stubGfx(), { view } = stage(), steps = warmUp(gfx, view);
  Object.assign(gfx, { ready: false, unmet: 5 });
  while (steps.next().value !== WAIT);
  assert.equal(gfx.unmet, 5, 'asked before it was ready: the question waits');
  gfx.ready = true;
  for (let left = 4; left >= 0; left--) {
    assert.equal(steps.next().done, false);
    assert.equal(gfx.unmet, left);
    assert.equal(gfx.draws.length, 0);
  }
  while (steps.next().value !== READY);
  gfx.unmet = 2; // what rides the camera, for this scene
  while (!steps.next(true).done) if (gfx.draws.length) assert.equal(gfx.unmet, 0);
});

test('each noise a sector keeps is drawn in a frame of its own: the GPU has all of it to work out at once', () => {
  for (const environment of ENVIRONMENTS) {
    const gfx = stubGfx(), steps = buildView(createSim({ seed: seedFor(environment, 1) }), gfx);
    let bakes = 0, step;
    gfx.bake = () => { bakes++; return () => {}; };
    while (!(step = steps.next()).done) {
      assert.ok(bakes <= 1, `${environment}: ${bakes} in one`);
      if (bakes) assert.equal(step.value, WAIT, environment);
      bakes = 0;
    }
    step.value.dispose();
  }
});

test('a sector is made in steps while the last one is on screen, which it leaves alone until it enters', () => {
  const gfx = stubGfx(), first = createView(createSim({ seed: seedFor('ringed', 1) }), gfx), { scene } = gfx;
  assert.equal(scene, first.scene);
  first.frame(1 / 60, 1, new THREE.Quaternion());
  const sim = createSim({ seed: seedFor('nebula', 2) }), steps = buildView(sim, gfx), riders = gfx.camera.children.length;
  let step, n = 0;
  while (!(step = steps.next()).done) {
    n++;
    assert.deepEqual([gfx.scene, gfx.camera.parent, gfx.camera.children.length, scene.fog.density], [scene, scene, riders, 0], `step ${n} shows`);
  }
  assert.ok(n > 8, `only ${n} steps`);
  const next = step.value;
  assert.ok(next.scene.fog.density > 0, 'the nebula has no fog');
  assert.equal(next.scene.fog.isFogExp2, scene.fog.isFogExp2, 'another kind of fog: every program is compiled again, the tunnel still on screen waiting for its own');
  next.enter();
  assert.deepEqual([gfx.scene, gfx.camera.parent], [next.scene, next.scene]);
  first.dispose();
  assert.ok(next.scene.fog, 'the last sector took the fog of the next with it');
  next.dispose();
});

test('a view settled before it is seen hands the events it read to its first frame, once and in order', () => {
  const seen = (settle) => {
    const gfx = stubGfx(), sim = createSim({ seed: 5 });
    sim.spawnGroup('dart', new THREE.Vector3(0, 0, -200));
    const view = inOneGo(buildView(sim, gfx));
    if (settle) inOneGo(view.settle());
    view.enter();
    const frame = () => view.frame(1 / 60, 1, new THREE.Quaternion()).map((e) => e.type);
    return [frame(), frame(), sim.enemies.filter((e) => view.poseOf(e) !== e.flight).length];
  };
  const [plain, settled] = [seen(false), seen(true)];
  assert.ok(plain[0].includes('spawn') && plain[2] > 0);
  assert.deepEqual(settled, plain);
});

test('a sector is drawn with the ships out of sight passed over, and shows them all again', () => {
  const gfx = stubGfx(), sim = createSim({ seed: 5 }), view = createView(sim, gfx), { flight } = sim.player, { scene, camera } = gfx;
  sim.spawnGroup('dart', new THREE.Vector3(0, 0, -200).applyQuaternion(flight.quaternion).add(flight.position));
  view.frame(1 / 60, 1, flight.quaternion);
  const shown = () => { let n = 0; scene.traverseVisible(() => { n++; }); return n; }, all = shown();
  camera.quaternion.multiply(new THREE.Quaternion(0, 1, 0, 0)); // looking back, away from them
  scene.updateMatrixWorld();
  scene.onBeforeRender(gfx.renderer, scene, camera, null);
  assert.ok(shown() < all, 'none was passed over');
  scene.onAfterRender(gfx.renderer, scene, camera);
  assert.equal(shown(), all);
  view.dispose();
});

test('dropping out of the jump, the ship is drawn short of its spot along the way it came, the camera behind it; the sim knows nothing of it', () => {
  const gfx = stubGfx(), sim = createSim({ seed: 5 }), view = createView(sim, gfx), { flight } = sim.player;
  const at = flight.position.clone(), ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(flight.quaternion);
  const frame = (back) => { view.frame(1 / 60, 1, flight.quaternion, 0, { cover: 0, rush: 0, pull: 0, back }); return [view.poseOf(sim.player).position, gfx.camera.position].map((p) => p.clone().sub(at).dot(ahead)); };
  const [ship, camera] = frame(0), [back, cameraBack] = frame(120);
  assert.ok(Math.abs(ship) < 1e-6);
  assert.ok(Math.abs(back + 120) < 1e-6 && Math.abs(camera - cameraBack - 120) < 1e-3);
  assert.deepEqual(flight.position, at);
  view.dispose();
});

test('flown out of a sector, its sim stands still and the ship flies on, until the tunnel hides all but the ship and the lights', () => {
  const gfx = stubGfx(), sim = createSim({ seed: 5 }), view = createView(sim, gfx), { flight } = sim.player, at = flight.position.clone();
  view.frame(1 / 60, 1, flight.quaternion);
  const drawn = () => { let n = 0; gfx.scene.traverseVisible((o) => { if (o.isMesh || o.isPoints) n++; }); return n; };
  view.setWarp();
  const all = drawn();
  view.frame(1 / 60, 1, flight.quaternion, 0, { cover: 0.5, rush: 1, pull: 50, back: 0 });
  assert.equal(drawn(), all, 'the sector went before the tunnel was there');
  assert.ok(Math.abs(view.poseOf(sim.player).position.distanceTo(at) - 50) < 1e-6);
  assert.deepEqual(flight.position, at);
  view.frame(1 / 60, 1, flight.quaternion, 0, { cover: 1, rush: 1, pull: 500, back: 0 });
  assert.ok(drawn() < all / 2 && view.poseOf(sim.player).visible, 'the sector is still drawn behind the tunnel');
  view.dispose();
});

test('the view widens as the ship flies into the tunnel, and holds still for someone who asked for less motion', () => {
  const widens = (calm) => {
    const gfx = stubGfx(), sim = createSim({ seed: 5 }), view = createView(sim, gfx), aim = sim.player.flight.quaternion;
    view.frame(1 / 60, 1, aim);
    view.setWarp();
    const from = gfx.camera.fov;
    for (let i = 0; i < 30; i++) view.frame(1 / 60, 1, aim, 0, { calm, cover: 0.5, rush: 0, pull: 0, back: 0 });
    view.dispose();
    return gfx.camera.fov - from;
  };
  assert.ok(widens(false) > 5);
  assert.ok(Math.abs(widens(true)) < 0.1, `by ${widens(true)} degrees`);
});

test('a fleet battle opens in its first step, and both its capital ships are made before it is seen, in steps', () => {
  const gfx = stubGfx(), sim = createSim({ seed: 6, ship: flying('compact'), sector: { number: 9, battle: { rival: 'hegemony' }, hull: null, score: 0 } });
  const view = inOneGo(buildView(sim, gfx));
  const capitals = () => { let n = 0; view.scene.traverse((o) => { if (o.name === 'capital') n++; }); return n; };
  view.beforeStep();
  sim.step(1 / 60, handsOff(sim.player.flight));
  let steps = 0;
  for (const settling = view.settle(); !settling.next().done;) steps++;
  assert.equal(capitals(), 2);
  assert.ok(steps > 20, `in ${steps} steps`);
  view.enter();
  assert.ok(view.frame(1 / 60, 1, sim.player.flight.quaternion).some((e) => e.type === 'battleOpen'), 'its opening goes unannounced');
  view.dispose();
});

test('what waits unseen is drawn as the rest is made ready, and is unseen again; and can be made ready alone, with the rest on screen left as it was', () => {
  for (const alone of [false, true]) {
    const scene = new THREE.Scene(), part = (on) => { const o = new THREE.Mesh(); o.visible = on; scene.add(o); return o; }, seen = part(true), hidden = part(false), waits = part(false), drawn = [];
    waits.userData.waits = true;
    const gfx = { compile: () => 1, compiled: () => true, meet: () => false, tried: () => false, warm: (_, some) => drawn.push(...some, scene.children.filter((o) => o.visible).length) };
    const steps = alone ? warmWaiting(gfx, scene) : warmUp(gfx, { scene, *settle() {} });
    for (let s = steps.next(); !s.done; s = steps.next(true)) assert.ok(seen.visible && !waits.visible && !hidden.visible);
    assert.deepEqual(drawn, alone ? [waits, 1] : [seen, 1, waits, 1]);
  }
});

test('what the game hides or shows while the rest is being made ready stays as the game has it, and a warming draw shows nothing it hid', () => {
  const scene = new THREE.Scene(), part = (on) => { const o = new THREE.Mesh(); o.visible = on; scene.add(o); return o; };
  const seen = part(true), hidden = part(false), comes = part(false), waits = part(false), drawnHidden = [];
  comes.userData.waits = waits.userData.waits = true;
  let changed = false;
  const gfx = { compile: () => 1, compiled: () => true, meet: () => false, tried: () => false, warm: () => { if (changed && seen.visible) drawnHidden.push(seen); } };
  const steps = warmUp(gfx, { scene, *settle() {} });
  while (steps.next().value !== READY);
  [seen.visible, hidden.visible, comes.visible] = [false, true, true]; // it came into the fight while the rest waited
  comes.userData.waits = false;
  changed = true;
  for (let s = steps.next(true); !s.done; s = steps.next(true)) assert.deepEqual([seen, hidden, comes, waits].map((o) => o.visible), [false, true, true, false]);
  assert.deepEqual(drawnHidden, []);
});

test('what is in a hidden group is compiled, and is not taken for drawn', () => {
  const gfx = stubGfx(), { view } = stage(), box = new THREE.Group(), inside = new THREE.Mesh();
  box.add(inside);
  box.visible = false;
  view.scene.children[0].add(box);
  for (const steps = warmUp(gfx, view); !steps.next(true).done;);
  assert.ok(gfx.asked.some(([, part]) => part === inside));
  assert.ok(!gfx.drawnWith.has(inside), 'its first real draw will be thought of as a second');
  assert.deepEqual([box.visible, inside.visible], [false, true]);
});

test('a warming draw leaves nothing out for where the camera is, and puts back what may be', () => {
  const group = new THREE.Group(), [far, always, hidden] = [new THREE.Mesh(), new THREE.Mesh(), new THREE.Mesh()];
  group.add(far, always, hidden);
  always.frustumCulled = false;
  hidden.visible = false;
  let drawn = null;
  unculled([group], () => { drawn = [group, far, always].map((o) => o.frustumCulled); });
  assert.deepEqual(drawn, [false, false, false]);
  assert.deepEqual([group, far, always, hidden].map((o) => o.frustumCulled), [true, true, false, true]);
});

test('the programs are asked whether they are ready only once the GPU has taken in all it was sent, for the question waits', () => {
  let signalled = false, questions = 0, fences = 0;
  const gl = { SIGNALED: 1, fenceSync: () => ({ id: ++fences }), flush() {}, deleteSync() {}, isSync: (fence) => Boolean(fence), getSyncParameter: () => (signalled ? 1 : 0) };
  const ready = createReadiness(gl, () => [{ isReady() { questions++; return true; } }]);
  assert.equal(ready.now(), true, 'nothing was sent');
  questions = 0;
  ready.sent();
  assert.deepEqual([ready.now(), ready.now(), questions, fences], [false, false, 0, 1]);
  ready.sent(); // more, before the first was taken in
  signalled = true;
  assert.deepEqual([ready.now(), questions, fences], [false, 0, 2]);
  assert.deepEqual([ready.now(), questions], [true, 1]);
});

test('a graphics context lost with a fence in it holds nothing up once it is back', () => {
  let live = new Set();
  const gl = {
    SIGNALED: 1, flush() {}, deleteSync: (fence) => live.delete(fence), isSync: (fence) => live.has(fence),
    fenceSync() { const fence = {}; live.add(fence); return fence; },
    getSyncParameter: (fence) => (live.has(fence) ? 0 : null),
  };
  const ready = createReadiness(gl, () => []);
  ready.sent();
  assert.deepEqual([ready.now(), ready.now()], [false, false]);
  live = new Set(); // lost, and made anew
  assert.equal(ready.now(), true, 'it waits for a fence no context has');
});

test('over the base the camera takes no wall for one till it has once been clear of them all, and then keeps out of every one', () => {
  const gfx = stubGfx(), sim = createSim({ seed: 1 }), base = { object: new THREE.Group(), fog: null, view: { eye: [0, 0, 0], look: [0, 0, 1], fov: 60 }, update() {}, react() {}, raise() {} };
  const view = inOneGo(buildView(sim, gfx, base)), { position } = sim.player.flight;
  let wall = Infinity; // how far behind the ship something stands
  const far = () => { view.frame(1 / 60, 1, new THREE.Quaternion()); return gfx.camera.position.distanceTo(position); };
  view.enter();
  view.fly(true);
  const open = far();
  view.mind({ clear: (x, y, z) => Math.hypot(x - position.x, y - position.y, z - position.z) < wall });
  wall = open * 0.6; // the deck it lifts from
  assert.ok(Math.abs(far() - open) < open * 0.05, 'the deck drew it in');
  wall = Infinity;
  far();
  wall = open * 0.6;
  assert.ok(far() < open * 0.65, 'a wall it was over for once was no wall after');
  view.land();
  for (let i = 0; i < 240; i++) far();
  assert.ok(Math.abs(far() - open) < open * 0.05, 'the deck it comes down on drew it in');
  view.fly(true);
  assert.ok(Math.abs(far() - open) < open * 0.05, 'and as it lifts off it again');
  wall = Infinity;
  far();
  wall = open * 0.6;
  assert.ok(far() < open * 0.65, 'and no wall was one after that');
  view.dispose();
});

test('a cruiser asked for before it comes is made ready once: a call while it is being made is left to the first, and none warms it again, ready or already come', () => {
  const stand = () => {
    const gfx = stubGfx(), sim = createSim({ seed: 5 }), view = createView(sim, gfx), later = [], came = [];
    view.frame(1 / 60, 1, new THREE.Quaternion());
    const ask = () => view.whenReady('sheath', () => came.push(view.scene.getObjectByName('cruiser sheath')), (more) => later.push(more));
    const run = () => { for (let i = 0; i < 5000 && later.length; i++) later.shift()(); };
    return { gfx, sim, view, later, came, ask, run };
  };
  const first = stand();
  first.ask();
  first.ask();
  assert.ok(first.later.length <= 1, 'two loops of it');
  first.run();
  assert.equal(first.came.length, 1);
  const draws = first.gfx.draws.length;
  first.ask();
  assert.deepEqual([first.came.length, first.later.length, first.gfx.draws.length], [2, 0, draws]);
  first.view.dispose();

  const alive = stand();
  assert.ok(alive.sim.callRogueCruiser(11));
  alive.view.frame(1 / 60, 1, new THREE.Quaternion());
  alive.ask();
  assert.deepEqual([alive.came.length, alive.later.length, alive.gfx.draws.length], [1, 0, 0]);
  assert.ok(alive.came[0].visible, 'it is hidden');
  alive.view.dispose();
});
