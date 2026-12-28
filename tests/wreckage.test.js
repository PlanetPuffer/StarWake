// A wreck as drawn (src/render/wreckage.js): chunks cut from the ship's own hull, flying off and fading within a
// bound, and a big wreck's hulk chunks riding the sim's hulks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { buildShipMesh } = await import('../src/render/ships.js');
const { MAX_CHUNKS, createWreckage, cutMesh } = await import('../src/render/wreckage.js');
const { createFallen } = await import('../src/render/fallen.js');
const { createEffects } = await import('../src/render/effects.js');
const { createDamageLook } = await import('../src/render/damagelook.js');
const { createActors } = await import('../src/render/actors.js');
const { cutPlan } = await import('../src/sim/wreck.js');
const { createRng } = await import('../src/core/rng.js');
const { planVehicle } = await import('../src/gen/shipplan.js');
const { planBuilt } = await import('./shipkit.js');
const { VEHICLE_PAINTS, broodPaint, pickPalette } = await import('../src/gen/palettes.js');
const { arena, DT, controls } = await import('./simkit.js');
const { buildSlices } = await import('../src/render/kitbuild.js');
const { baseSim, baseWith } = await import('./basefightkit.js');
const { tornFrom } = await import('../src/sim/lander.js');

const SUN = new THREE.Vector3(0, 0, 9000);

/** A coordinate as a matching key: to a thousandth, no negative zero. */
const key = (x) => (Math.round(x * 1000) / 1000 || 0).toFixed(3);

/** Every hull triangle of ship mesh `root`, in its frame, as sorted strings of rounded corners (for matching). */
function hullTriangles(root) {
  const out = [];
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    if (!o.isMesh || o.material.blending === THREE.AdditiveBlending) return;
    const m = inv.clone().multiply(o.matrixWorld), p = o.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      out.push([0, 1, 2].map((k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m).toArray().map(key).join(',')).join('|'));
    }
  });
  return out;
}

test("a wreck's chunks are its own hull: every triangle in exactly one chunk, nothing added", () => {
  const plan = planBuilt(createRng(2), 'gunboat');
  const mesh = buildShipMesh(plan, pickPalette(createRng(2), 'raider', 'gunboat'));
  mesh.position.set(10, 20, 30); // where it was drawn does not matter: the cut is in its own frame
  mesh.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1);
  const cells = cutPlan(plan, createRng(5), 4);
  const chunks = cutMesh(mesh, cells);
  const theirs = [];
  chunks.forEach((g, k) => {
    if (!g) return;
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      theirs.push([0, 1, 2].map((j) => v.fromBufferAttribute(p, i + j).add(cells[k].center).toArray().map(key).join(',')).join('|'));
    }
  });
  const own = hullTriangles(mesh);
  assert.equal(theirs.length, own.length, 'the chunks hold a different number of triangles than the hull');
  assert.deepEqual([...theirs].sort(), [...own].sort());
  assert.ok(chunks.filter(Boolean).length >= 3, 'the hull did not break into pieces');
  mesh.userData.dispose();
});

/** An `explode` event's wreck for a ship drawn as `mesh` at `pos`, its cells from `plan`. */
function wreckOf(plan, pos, count = 3, hulks = []) {
  const cells = cutPlan(plan, createRng(1), count).map((c, k) => ({ ...c, hulk: hulks[k] ?? null }));
  return { type: 'explode', pos: pos.clone(), size: plan.radius, wreck: { quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(60, 0, 0), cells } };
}

test('visual chunks fly off, shrink and go; never more than the bound at once', () => {
  const group = new THREE.Group(), fx = createEffects(group), wrecks = createWreckage(group, fx, SUN);
  const plan = planBuilt(createRng(3), 'dart');
  const palette = pickPalette(createRng(3), 'raider', 'dart'), mesh = buildShipMesh(plan, palette);
  for (let i = 0; i < 40; i++) wrecks.break({ mesh, ship: { palette } }, wreckOf(plan, new THREE.Vector3(i * 10, 0, 0)));
  assert.equal(wrecks.visual, MAX_CHUNKS);
  const chunk = group.children.find((o) => o.name === 'chunk');
  const at = chunk.position.clone();
  wrecks.update(0.5, null);
  assert.ok(chunk.position.x > at.x + 10, 'a chunk keeps none of its ship\'s momentum');
  for (let t = 0; t < 4; t += DT) wrecks.update(DT, null);
  assert.equal(wrecks.visual, 0);
  assert.equal(group.children.filter((o) => o.name === 'chunk').length, 0, 'a spent chunk stays in the scene');
  wrecks.dispose();
  mesh.userData.dispose();
});

test("a hulk's chunk rides its sim hulk, scales with its sphere and goes with it", () => {
  const group = new THREE.Group(), fx = createEffects(group), wrecks = createWreckage(group, fx, SUN);
  const plan = planBuilt(createRng(3), 'frigate');
  const palette = pickPalette(createRng(3), 'raider', 'frigate'), mesh = buildShipMesh(plan, palette);
  // Already shrinking when it is first drawn (its fade begun the step it was born): it is drawn at its sphere's share.
  const hulk = { pos: new THREE.Vector3(5, 5, 5), radius: 3, base: 6, alive: true };
  wrecks.break({ mesh, ship: { palette } }, wreckOf(plan, new THREE.Vector3(), 3, [hulk]));
  assert.equal(wrecks.hulks, 1);
  hulk.pos.set(50, 0, 0);
  wrecks.update(DT, null);
  const chunk = group.children.find((o) => o.name === 'chunk' && o.position.equals(hulk.pos));
  assert.ok(chunk, 'the hulk chunk is not on its hulk');
  assert.ok(Math.abs(chunk.scale.x - 0.5) < 1e-9, `drawn at ${chunk.scale.x} of its size, its sphere at 0.5`);
  hulk.radius = 1.5;
  wrecks.update(DT, null);
  assert.ok(Math.abs(chunk.scale.x - 0.25) < 1e-9);
  hulk.alive = false;
  wrecks.update(DT, null);
  assert.equal(wrecks.hulks, 0);
  wrecks.dispose();
  mesh.userData.dispose();
});

test("a destroyed ship breaks in the actors' scene before it is taken away; the player's own mesh stays whole", () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root), read = actors.read('high');
  sim.waves = [[{ role: 'frigate', count: 1 }]]; // known, so built in the jump
  while (!read.next().done);
  sim.spawnGroup('frigate', new THREE.Vector3(0, 0, -300), 1);
  const events = actors.sync(DT, 1, 0); // its spawn, never drawn before it dies
  assert.ok(events.some((e) => e.type === 'spawn'));
  sim.killAllEnemies();
  actors.sync(DT, 1, DT);
  const chunks = [];
  root.traverse((o) => { if (o.name === 'chunk') chunks.push(o); });
  assert.ok(chunks.length >= 3, `${chunks.length} chunks`);
  // The player's wreck breaks too, and its own mesh (hidden, kept for the run's end) is left whole.
  const own = actors.meshOf(sim.player), parts = [];
  own.traverse((o) => { if (o.isMesh) parts.push(o.geometry.attributes.position.count); });
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 1;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new THREE.Vector3(0, 0, -3)), vel: new THREE.Vector3(0, 0, 300), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  for (let i = 0; i < 3 && sim.player.alive; i++) {
    actors.beforeStep();
    sim.step(DT, controls(sim));
  }
  assert.equal(sim.player.alive, false, 'the shot missed the player');
  actors.sync(DT, 1, 2 * DT);
  const after = [];
  own.traverse((o) => { if (o.isMesh) after.push(o.geometry.attributes.position.count); });
  assert.deepEqual(after, parts);
  let n = 0;
  root.traverse((o) => { if (o.name === 'chunk') n++; });
  assert.ok(n > chunks.length, "the player's ship did not break");
  actors.dispose();
});

/** Effects that count what a wreck asks of them. */
function countingEffects() {
  const asked = { smoke: 0, ichor: 0, sparks: 0 };
  return {
    asked,
    room: () => true,
    smoke() { asked.smoke++; },
    damageSmoke(p, sz, life, shade) { asked[shade === 'ichor' ? 'ichor' : 'smoke']++; },
    sparks() { asked.sparks++; },
  };
}

test("a brood's crawler bleeds ichor as it is hurt and comes apart as flesh: no panels, smoke of fire or embers", () => {
  const plan = planBuilt(createRng(4), 'crawler'), palette = broodPaint('rogue'), mesh = buildShipMesh(plan, palette, { ground: true });
  const fx = countingEffects(), shed = [];
  Object.assign(fx, { panel: () => shed.push('panel'), damageFlame: () => shed.push('flame'), pop: () => shed.push('pop') });
  const ship = { id: 1, plan, palette, radius: plan.radius, alive: true, dmg: { hull: 5, hullMax: 100 } };
  const entry = { ship, mesh }, look = createDamageLook(fx);
  for (let t = 0; t < 2; t += DT) look.update(entry, DT);
  assert.ok(fx.asked.ichor > 0 && fx.asked.smoke === 0 && fx.asked.sparks === 0 && !shed.length, `${JSON.stringify(fx.asked)} ${shed}`);
  const group = new THREE.Group(), wrecks = createWreckage(group, fx, SUN);
  fx.asked.ichor = 0;
  wrecks.break(entry, wreckOf(plan, new THREE.Vector3()));
  for (let t = 0; t < 1; t += DT) wrecks.update(DT, null);
  assert.ok(fx.asked.ichor > 0 && fx.asked.smoke === 0 && fx.asked.sparks === 0, JSON.stringify(fx.asked));
  wrecks.dispose();
  mesh.userData.dispose();
});

/** The brightest channel of the hull's own colours (clamped as a chunk's are), and of its wreck's chunks. */
function brightest(mesh, group) {
  let hull = 0, chunks = 0;
  mesh.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && o.material.blending !== THREE.AdditiveBlending) hull = Math.max(hull, ...o.material.color.toArray().map((c) => Math.min(1, c)));
  });
  for (const o of group.children) if (o.name === 'chunk') chunks = Math.max(chunks, ...o.geometry.attributes.color.array);
  return { hull, chunks };
}

test("a creature's wreck is flesh, unscorched and bleeding ichor; a machine's is scorched, smokes and throws embers", () => {
  for (const [faction, role, flesh] of [['raider', 'frigate', false], ['creature', 'ovarch', true]]) {
    const group = new THREE.Group(), fx = countingEffects(), wrecks = createWreckage(group, fx, SUN);
    const plan = planBuilt(createRng(4), role), palette = pickPalette(createRng(4), faction, role), mesh = buildShipMesh(plan, palette);
    assert.equal(palette.finish === 'flesh', flesh);
    wrecks.break({ mesh, ship: { palette } }, wreckOf(plan, new THREE.Vector3()));
    for (let t = 0; t < 1; t += DT) wrecks.update(DT, null);
    const { hull, chunks } = brightest(mesh, group);
    if (flesh) {
      assert.ok(chunks >= 0.75 * hull, `a creature's chunks are scorched: ${chunks} of ${hull}`);
      assert.ok(fx.asked.ichor > 0 && fx.asked.smoke === 0 && fx.asked.sparks === 0, JSON.stringify(fx.asked));
    } else {
      assert.ok(chunks <= 0.61 * hull, `a machine's chunks are not scorched: ${chunks} of ${hull}`);
      assert.ok(fx.asked.smoke > 0 && fx.asked.ichor === 0 && fx.asked.sparks > 0, JSON.stringify(fx.asked));
    }
    wrecks.dispose();
    mesh.userData.dispose();
  }
});

test('on a surface the chunks fall to the ground and come to rest on it', () => {
  const group = new THREE.Group(), wrecks = createWreckage(group, countingEffects(), SUN);
  const plan = planBuilt(createRng(3), 'gunboat'), palette = pickPalette(createRng(3), 'raider', 'gunboat'), mesh = buildShipMesh(plan, palette);
  wrecks.break({ mesh, ship: { palette } }, wreckOf(plan, new THREE.Vector3(0, 30, 0), 4));
  const ground = (x, z) => 25 + 0.01 * x - 0.02 * z; // a gentle slope
  for (let t = 0; t < 2.4; t += DT) wrecks.update(DT, ground); // within the shortest chunk's life
  const chunks = group.children.filter((o) => o.name === 'chunk');
  assert.equal(chunks.length, 4);
  const at = chunks.map((c) => c.position.clone());
  wrecks.update(DT, ground);
  chunks.forEach((c, k) => {
    assert.ok(Math.abs(c.position.y - ground(c.position.x, c.position.z)) < 1e-6, `a chunk at ${c.position.y.toFixed(2)} is not on the ground`);
    assert.ok(c.position.distanceTo(at[k]) < 0.05, 'a chunk on the ground keeps sliding');
  });
  wrecks.dispose();
  mesh.userData.dispose();
});

test('a dropship shot down in the air strikes the ground once, wherever it comes down and however it flew, and lies level on it; one shot where it stands does not', () => {
  const ground = (x, z) => 9.75 + 6 * Math.sin(x / 37) + 0.1 * z, group = new THREE.Group(), fallen = createFallen(group, SUN), turn = new THREE.Quaternion();
  const falls = (pos, vel) => {
    const geometry = new THREE.BoxGeometry(20, 20, 20).toNonIndexed();
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3));
    fallen.add(1, [{ geometry, center: new THREE.Vector3(), reach: 20 }], { velocity: vel, quaternion: turn, lies: 17, stays: true }, pos, 45);
    const mesh = group.children.filter((o) => o.name === 'fallen').at(-1);
    let times = 0;
    for (let i = 0; i < 60 * 12; i++) { fallen.update(1 / 60, [], 'high', ground); times += fallen.struck.length; }
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion).y, over = mesh.position.y - 17 - ground(mesh.position.x, mesh.position.z);
    fallen.raise(1);
    return { times, up, over };
  };
  for (let n = 0; n < 60; n++) {
    turn.setFromAxisAngle(new THREE.Vector3(Math.cos(n), 0, Math.sin(n)), 0.5);
    const { times, up, over } = falls(new THREE.Vector3(31 * n, 90 + 3 * n, -17 * n), new THREE.Vector3(60 * Math.cos(2 * n), 0, 60 * Math.sin(2 * n)));
    assert.equal(times, 1, `wreck ${n} strikes ${times} times`);
    assert.ok(up > 0.9999 && Math.abs(over) < 1e-6, `wreck ${n}: ${up} ${over}`);
  }
  assert.equal(falls(new THREE.Vector3(0, ground(0, 0) + 17, 0), new THREE.Vector3()).times, 0);
  fallen.dispose();
});

test('a flier shot down over a battle goes down nose first along its way, burning, strikes once, lies there, and is gone in time', () => {
  const ground = (x, z) => 4 + 5 * Math.sin(x / 41) + 0.05 * z, group = new THREE.Group(), fallen = createFallen(group, SUN), nose = new THREE.Vector3(), was = new THREE.Vector3();
  for (let n = 0; n < 24; n++) {
    const geometry = new THREE.BoxGeometry(8, 3, 12).toNonIndexed(), velocity = new THREE.Vector3(70 * Math.cos(n), 0, 70 * Math.sin(n));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3));
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), velocity.clone().normalize());
    fallen.add(n + 1, [{ geometry, center: new THREE.Vector3(), reach: 8 }], { velocity, quaternion, lies: 2, falls: true }, new THREE.Vector3(20 * n, 70 + 8 * n, -9 * n), 6);
    const mesh = group.children.filter((o) => o.name === 'fallen').at(-1);
    let times = 0, down = false;
    for (let i = 0; i < 60 * 14; i++) {
      was.copy(mesh.position);
      fallen.update(1 / 60, [], 'high', ground);
      times += fallen.struck.length;
      down ||= times > 0;
      if (down || i < 90) continue;
      nose.set(0, 0, -1).applyQuaternion(mesh.quaternion);
      const along = mesh.position.clone().sub(was).normalize().dot(nose);
      assert.ok(along > 0.8, `wreck ${n} falls with its nose ${along.toFixed(2)} along its way`);
    }
    assert.equal(times, 1, `wreck ${n} strikes ${times} times`);
    assert.ok(Math.abs(mesh.position.y - 2 - ground(mesh.position.x, mesh.position.z)) < 0.05, `wreck ${n} lies ${mesh.position.y} on ground ${ground(mesh.position.x, mesh.position.z)}`);
  }
  for (let i = 0; i < 60 * 50; i++) fallen.update(1 / 60, [], 'high', ground);
  assert.equal(group.children.filter((o) => o.name === 'fallen').length, 0, 'a flier shot down lies there for ever');
  fallen.dispose();
});

test('what a dropship carried falls away one by one, a cut a frame, each let go of once cut', () => {
  const group = new THREE.Group(), wrecks = createWreckage(group, createEffects(group), SUN), at = new THREE.Vector3(30, 200, -40);
  const flight = { position: at, quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7), velocity: new THREE.Vector3(12, 0, 0) }, ship = new THREE.Group();
  ship.position.copy(at);
  ship.quaternion.copy(flight.quaternion);
  group.add(ship);
  let gone = 0;
  const load = [-13, 0, 13].map((x) => {
    const mesh = buildShipMesh(planVehicle(createRng(1), 'compact', 'tank'), { ...VEHICLE_PAINTS.compact }, { ground: true }), { dispose } = mesh.userData;
    mesh.userData.dispose = () => { gone++; dispose(); };
    mesh.position.set(x, -8, 1.6);
    ship.add(mesh);
    return mesh;
  });
  ship.updateMatrixWorld(true);
  const stood = load.map((m) => m.getWorldPosition(new THREE.Vector3()));
  for (const m of load) wrecks.spill({ flight }, m, 2);
  group.remove(ship);
  assert.equal(group.children.filter((o) => load.includes(o)).length, 3, 'drawn till they are cut');
  for (let n = 1; n <= 3; n++) {
    wrecks.update(DT, null);
    assert.equal(wrecks.visual, n);
    assert.equal(gone, n);
  }
  group.children.filter((o) => o.name === 'chunk').forEach((c, i) => assert.ok(c.position.distanceTo(stood[i]) < 5, `${i}: from where it stood`));
  wrecks.dispose();
});

test("a dropship's deck shot off, and it shot down in the same frame: its wreck is without the deck that fell", () => {
  const sim = baseSim({ side: 'hegemony', by: 'compact', base: baseWith({}, { free: false }) }), actors = createActors(sim, new THREE.Group()), { landings } = sim.baseFight, step = () => { sim.player.flight.position.set(0, 800, 0); sim.step(DT, controls(sim)); };
  for (let i = 0; i < 80 / DT && landings[0]?.phase !== 'glide'; i++) step();
  const { ship } = landings[0], camera = new THREE.PerspectiveCamera();
  actors.sync(DT, 1, 0);
  const mesh = actors.meshOf(ship), hull = [], c = new THREE.Color();
  camera.position.copy(ship.flight.position).add(new THREE.Vector3(0, 0, 90));
  for (let i = 0; i < 1000 && mesh.userData.version !== 'near'; i++) { buildSlices(0); mesh.userData.lod(camera, 1000); }
  mesh.children[0].children.forEach((v) => v.traverseVisible((o) => { if (o.isMesh && o.userData.paintOf) hull.push(o); }));
  const deck = hull.map((o) => { const on = mesh.userData.piece(['deck']); return Array.from({ length: o.geometry.attributes.position.count / 3 }, (_, t) => t).filter((t) => on(o.geometry, t)); });
  const drawn = () => hull.reduce((n, o, i) => n + deck[i].filter((t) => o.userData.paintOf(t, c)).length, 0);
  assert.ok(drawn() > 100);
  sim.drainEvents = () => [{ type: 'landerTorn', id: ship.id, part: 'deck', ...tornFrom(ship, 'deck') }];
  actors.read('high').next(); // told, and no frame drawn since
  assert.equal(drawn(), 0);
});
