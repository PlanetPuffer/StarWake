// Ships out of sight passed over whole as a frame is drawn (src/render/outofsight.js): just what three alone would draw
// is drawn, each piece in the same place, however the camera turns and whatever moves; and it is what saves the work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { buildShipMesh } = await import('../src/render/ships.js');
const { passOver } = await import('../src/render/outofsight.js');
const { planShip } = await import('../src/gen/shipplan.js');
const { createRng } = await import('../src/core/rng.js');
const { SHIP_IDS } = await import('../src/sim/progress.js');
const { PREY_ROLES, QUARRY_ROLES } = await import('../src/sim/ai.js');
const { BENCH_BOSSES, bossFight, capitalRaid, citySurface } = await import('./benchkit.js');
const { squadronSim } = await import('./handskit.js');
const { pilot } = await import('./bosskit.js');
const { DT, arena, controls } = await import('./simkit.js');

/** The objects three's renderer draws of `scene` through `camera`, each with its place: its render() up to the drawing (WebGLRenderer.js, r170). */
function drawn(scene, camera) {
  scene.updateMatrixWorld();
  if (camera.parent === null) camera.updateMatrixWorld();
  scene.onBeforeRender(null, scene, camera, null);
  const sight = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const out = new Map();
  const project = (o) => {
    if (!o.visible) return;
    const seen = o.isSprite ? !o.frustumCulled || sight.intersectsSprite(o) : (o.isMesh || o.isLine || o.isPoints) && (!o.frustumCulled || sight.intersectsObject(o));
    if (seen || o.isLight) out.set(o, o.matrixWorld.toArray().map((v) => v + 0)); // no −0;
    for (const child of o.children) project(child);
  };
  project(scene);
  scene.onAfterRender(null, scene, camera);
  return out;
}

/** What three alone draws of `scene`: every object placed, every one asked for. */
function drawnByThree(scene, camera) {
  const { onBeforeRender, onAfterRender } = scene, own = [];
  scene.onBeforeRender = scene.onAfterRender = () => {};
  scene.traverse((o) => {
    if (!Object.hasOwn(o, 'updateMatrixWorld') || o.isMesh) return;
    own.push([o, o.updateMatrixWorld]);
    delete o.updateMatrixWorld;
  });
  const out = drawn(scene, camera);
  for (const [o, f] of own) o.updateMatrixWorld = f;
  Object.assign(scene, { onBeforeRender, onAfterRender });
  return out;
}

/** Fails unless `scene` is drawn through `camera` just as three alone draws it; how many things are. */
function sameAsThree(scene, camera, what) {
  const ours = drawn(scene, camera), shown = []; // ours first: three alone would leave every piece placed
  scene.traverse((o) => shown.push(o.visible));
  const threes = drawnByThree(scene, camera);
  assert.deepEqual([...ours.keys()].map((o) => o.id), [...threes.keys()].map((o) => o.id), `${what}: not the same things`);
  for (const [o, at] of threes) assert.deepEqual(ours.get(o), at, `${what}: ${o.name || o.type} not in the same place`);
  let i = 0;
  scene.traverse((o) => assert.equal(o.visible, shown[i++], `${what}: left hidden`));
  return ours.size;
}

/** `sim` drawn in a scene of its own as the game draws it, seen from the player's ship: `step()` flies it a step, `look(turn, tilt)` turns the camera. */
function staged(sim) {
  const scene = new THREE.Scene(), root = new THREE.Group(), camera = new THREE.PerspectiveCamera(70, 1.728, 0.5, 20000);
  scene.add(root);
  const actors = createActors(sim, root), drain = sim.drainEvents;
  sim.drainEvents = () => { // those already flying come as if they spawned now
    sim.drainEvents = drain;
    return [...[...sim.enemies, ...sim.wing].filter((ship) => ship.alive).map((ship) => ({ type: 'spawn', ship })), ...drain.call(sim).filter((ev) => ev.type !== 'spawn')];
  };
  passOver(scene, actors.ships);
  scene.add(camera); // after the root, as the view has it: the ships are placed before the camera is
  let time = 0;
  return {
    scene, camera, actors,
    step(fly = pilot) {
      actors.beforeStep();
      sim.step(DT, fly(sim));
      actors.sync(DT, 1, (time += DT));
      actors.draw(DT, camera, 1000);
    },
    look(turn, tilt = 0, fov = 70) {
      camera.position.copy(sim.player.flight.position);
      camera.rotation.set(tilt, turn, 0, 'YXZ');
      camera.fov = fov;
      camera.updateProjectionMatrix();
    },
  };
}

const TURNS = 24;
/** Every way round from `stage`, up and down too, drawn the same as by three alone. */
function lookRound(stage, what) {
  let most = 0, least = Infinity;
  for (let i = 0; i < TURNS; i++) {
    stage.look((i / TURNS) * Math.PI * 2, 0.5 * Math.sin(i * 2.1), i % 2 ? 70 : 96);
    const n = sameAsThree(stage.scene, stage.camera, `${what}, turned ${i} of ${TURNS}`);
    most = Math.max(most, n);
    least = Math.min(least, n);
  }
  return { most, least };
}

test('every ship that flies on its own is drawn just as three alone draws it, all round you', () => {
  const sim = arena();
  sim.invincible = true;
  const stage = staged(sim), roles = [...QUARRY_ROLES.filter((r) => r !== 'rival'), ...PREY_ROLES, 'sniper', 'minelayer', 'courier', 'shielder', 'aegis', 'scavenger', 'buzzsaw'];
  let k = 0;
  for (const role of roles) {
    const at = new THREE.Vector3().setFromSphericalCoords(40 + 12 * (k % 7), 0.6 + 0.5 * (k % 5), k * 2.4).add(sim.player.flight.position);
    k++;
    const ship = sim.spawnEnemy(role, at);
    assert.ok(ship, `no ${role} came`);
    ship.arrival = 0;
    stage.step(controls);
    lookRound(stage, role);
    sim.killAllEnemies(); // room for the next
    stage.step(controls);
  }
});

for (const boss of BENCH_BOSSES) test(`the ${boss} and its parts are drawn just as three alone draws them`, () => {
  const stage = staged(bossFight(boss));
  for (let i = 0; i < 6; i++) {
    for (let n = 0; n < 40; n++) stage.step();
    lookRound(stage, `${boss} at ${i}`);
  }
});

for (const [what, make, fly] of [
  ['a raid on a capital ship', () => capitalRaid(), (sim) => sim.benchPilot(sim)],
  ['a city, its ground targets lit', () => citySurface(), (sim) => sim.benchPilot?.(sim) ?? pilot(sim)],
  ['a squadron sector', () => squadronSim({ number: 12, wing: 4, level: 5 }), pilot],
  ['a Shepherd in a squadron sector', () => squadronSim({ number: 8, wing: 2, hull: 'shepherd' }), pilot],
  ['an Ironclad in a squadron sector', () => squadronSim({ side: 'hegemony', number: 8, wing: 2, hull: 'ironclad' }), pilot],
  ['a Bloom pilot with a brood', () => squadronSim({ side: 'bloom', number: 8, wing: 0, brood: 3, tier: ['rookie', 'regular', 'veteran'] }), pilot],
]) test(`${what} is drawn just as three alone draws it`, () => {
  const sim = make(), stage = staged(sim);
  sim.invincible = true;
  if (what.includes('brood')) assert.equal(sim.wing.filter((ship) => ship.brood).length, 3, 'no brood came');
  for (let i = 0; i < 6; i++) {
    for (let n = 0; n < 60; n++) stage.step(fly);
    lookRound(stage, `${what} at ${i}`);
  }
});

/** A scene with one ship in it, `pieces` its pieces. */
function lone(...pieces) {
  const scene = new THREE.Scene(), mesh = new THREE.Group(), camera = new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000);
  mesh.add(...pieces);
  scene.add(mesh, camera);
  passOver(scene, new Map([[1, { mesh }]]));
  return { scene, mesh, camera };
}
const block = () => new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
const EDGE = Math.tan(THREE.MathUtils.degToRad(35)) * 1.5 * 100; // the side of the view, 100 ahead

test('a ship out of sight is passed over whole, its pieces not placed, and is as it was once the frame is drawn', () => {
  const piece = block(), { scene, mesh, camera } = lone(piece);
  mesh.position.set(EDGE - 5, 0, -100);
  assert.ok(drawn(scene, camera).has(piece), 'in sight');
  const seen = piece.matrixWorld.clone();
  mesh.position.set(0, 0, 100);
  assert.ok(!drawn(scene, camera).has(piece), 'behind');
  assert.ok(piece.matrixWorld.equals(seen), 'placed though unseen');
  assert.equal(mesh.visible, true);
  camera.rotation.y = Math.PI; // turned about at once: it is there in the same frame, where it is now
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(drawn(scene, camera).get(piece))).toArray(), [0, 0, 100]);
});

test('with a squadron round you, turning about, not a third of the matrices three alone works out are worked out', (t) => {
  const stage = staged(squadronSim({ number: 12, wing: 4, level: 5 })), { compose } = THREE.Matrix4.prototype;
  for (let n = 0; n < 600; n++) stage.step();
  let made = 0;
  THREE.Matrix4.prototype.compose = function (...a) { made++; return compose.apply(this, a); };
  const count = (draw) => {
    made = 0;
    for (let i = 0; i < TURNS; i++) {
      stage.look((i / TURNS) * Math.PI * 2);
      draw(stage.scene, stage.camera);
    }
    return made;
  };
  try {
    const ours = count(drawn), threes = count(drawnByThree);
    for (const { mesh } of stage.actors.ships.values()) mesh.removeFromParent();
    const others = count(drawnByThree); // what is no ship's is placed either way
    t.diagnostic(`${ours - others} of ${threes - others}`);
    assert.ok(ours - others < (threes - others) / 3, `${ours - others} of ${threes - others}`);
  } finally {
    THREE.Matrix4.prototype.compose = compose;
  }
});

test('a ship passed over by a drawing that failed part way is drawn by the next that sees it', () => {
  const piece = block(), { scene, mesh, camera } = lone(piece);
  mesh.position.set(EDGE + 30, 0, -100);
  scene.updateMatrixWorld();
  scene.onBeforeRender(null, scene, camera, null); // and never ends
  mesh.position.x = 0;
  assert.ok(drawn(scene, camera).has(piece));
});

test('a ship you can fly is passed over out of sight with its engines burning at their longest', () => {
  for (const id of SHIP_IDS) {
    const plan = planShip(createRng(3), id), ship = buildShipMesh(plan, { finish: 'clean', glare: 0.45, body: 0x808890, accent: 0x445566, dark: 0x16191d, glow: 0x8ff0ff, rim: 0x334455 });
    const { scene, mesh, camera } = lone();
    mesh.add(ship);
    ship.userData.setEngines(7.4);
    let flame = null;
    ship.traverse((o) => { if (o.name === 'flame') flame = o; });
    mesh.position.set(0, 0, -100);
    assert.ok(sameAsThree(scene, camera, id) >= 2 && drawn(scene, camera).has(flame), `${id} in sight`);
    mesh.position.set(0, 0, 100);
    assert.equal(drawn(scene, camera).size, 0, `${id} behind you`);
    mesh.position.set(EDGE + 9 * plan.radius, 0, -100);
    assert.equal(drawn(scene, camera).size, 0, `${id} off to the side`);
  }
});

test('a ship hidden by its owner stays hidden, and one hidden while out of sight is not brought back', () => {
  const piece = block(), { scene, mesh, camera } = lone(piece);
  mesh.position.set(0, 0, -100);
  mesh.visible = false;
  assert.equal(drawn(scene, camera).has(piece), false);
  assert.equal(mesh.visible, false);
  mesh.position.set(0, 0, 100);
  drawn(scene, camera);
  assert.equal(mesh.visible, false);
});

test('a piece that has never moved and then does is drawn where it has gone, the ship in sight for it alone', () => {
  const flap = block(), arm = new THREE.Group().add(flap), { scene, mesh, camera } = lone(block(), arm);
  mesh.position.set(EDGE + 30, 0, -100);
  for (let i = 0; i < 3; i++) assert.ok(!drawn(scene, camera).has(flap), 'out of sight at rest');
  const moves = {
    'its place written': () => { flap.position.x = -40; },
    'back at rest, its ship then moved': () => { flap.position.x = 0; mesh.position.x = EDGE - 1; },
    'its group turned, its ship out again': () => { mesh.position.x = EDGE + 30; arm.rotation.y = Math.PI; flap.position.x = 40; },
    'grown': () => { flap.position.x = 0; flap.scale.setScalar(40); },
    'its group grown': () => { flap.scale.setScalar(1); arm.scale.set(40, 1, 1); },
    'a piece added': () => { arm.scale.setScalar(1); const late = block(); late.position.x = -40; mesh.add(late); },
    'a sprite flaring': () => { mesh.children.at(-1).position.x = 0; const flare = new THREE.Sprite(); flare.scale.setScalar(80); mesh.add(flare); },
    'the whole ship grown': () => { mesh.children.at(-1).scale.setScalar(1); mesh.scale.setScalar(40); },
  };
  for (const [what, move] of Object.entries(moves)) {
    move();
    assert.ok(sameAsThree(scene, camera, what) > 0, `${what}: not drawn`);
  }
});

test('a piece three never leaves out, or that lights others, keeps its ship from being passed over', () => {
  const shaped = block(), many = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2), lamp = new THREE.PointLight(), held = block(), self = block();
  shaped.frustumCulled = false; // its shader moves it past its box, as a kit ship's flaps
  many.setMatrixAt(0, new THREE.Matrix4());
  many.setMatrixAt(1, new THREE.Matrix4().makeTranslation(-EDGE - 40, 0, 0));
  held.matrixAutoUpdate = false; // placed by a matrix of its own
  held.matrix.makeTranslation(-EDGE - 40, 0, 0);
  self.updateMatrixWorld = function () { this.matrixWorld.makeTranslation(-10, 0, -100); }; // it places itself
  for (const [what, piece] of Object.entries({ shaped, many, lamp, held, self })) {
    const { scene, mesh, camera } = lone(block(), new THREE.Group().add(piece));
    mesh.position.set(EDGE + 30, 0, -100);
    for (let i = 0; i < 2; i++) assert.ok(drawn(scene, camera).has(piece), `${what}: left out`); // the first frame three places all of a new ship itself
    sameAsThree(scene, camera, what);
  }
});

test('the choice is made with the camera and the window the frame is drawn with, however late they change', () => {
  const piece = block(), { scene, mesh, camera } = lone(piece);
  mesh.position.set(EDGE + 20, 0, -100);
  assert.ok(!drawn(scene, camera).has(piece));
  camera.aspect = 3; // the window widened while the game is paused: nothing but the drawing runs
  camera.updateProjectionMatrix();
  assert.ok(drawn(scene, camera).has(piece));
});

test('what a world draws for itself first is asked for once a frame, with the renderer and the camera', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), renderer = {}, asked = [];
  passOver(scene, new Map(), (...with_) => asked.push(with_));
  scene.onBeforeRender(renderer, scene, camera);
  scene.onAfterRender?.(renderer, scene, camera);
  assert.deepEqual(asked.map(([r, c, ...rest]) => [r === renderer, c === camera, rest.length]), [[true, true, 0]]);
});
