import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePixelRatio } from '../src/render/renderer.js';

test('high quality caps the pixel ratio at 2', () => {
  assert.equal(computePixelRatio(3, 'high'), 2);
  assert.equal(computePixelRatio(1.5, 'high'), 1.5);
});

test('low quality renders at 1x', () => {
  assert.equal(computePixelRatio(3, 'low'), 1);
  assert.equal(computePixelRatio(1, 'low'), 1);
});

test("a mimic's rock fills its collision sphere: no invisible walls, little poking out", async () => {
  const { rockGeometry } = await import('../src/render/mimicrock.js');
  const { ROCK_EXTENT } = await import('../src/gen/scene.js');
  for (const seed of [1, 7, 11, 157, 2024]) {
    const pos = rockGeometry(seed).attributes.position;
    const r = [];
    for (let i = 0; i < pos.count; i++) r.push(Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i)));
    r.sort((a, b) => a - b);
    const median = r[Math.floor(r.length / 2)];
    assert.ok(median >= 0.88, `seed ${seed}: median surface at ${median.toFixed(2)} of the collider`);
    assert.ok(r[0] >= 0.68, `seed ${seed}: deepest point at ${r[0].toFixed(2)}`);
    assert.ok(r.at(-1) <= ROCK_EXTENT, `seed ${seed}: a bump reaches ${r.at(-1).toFixed(2)}, past the planner's ${ROCK_EXTENT}`);
  }
});

test('bolt shapes by kind: bolts as before, short pellets, long violet slugs', async () => {
  const { boltShape } = await import('../src/render/effects.js');
  const player = boltShape('bolt', 'player'), enemy = boltShape('bolt', 'enemy');
  assert.deepEqual(player.scale, [1, 1, 7]);
  assert.deepEqual(enemy.scale, [1, 1, 7]);
  const { Color } = await import('three');
  assert.deepEqual(player.color.toArray(), new Color(0x7fe6ff).multiplyScalar(3).toArray(), 'the player bolt colour is unchanged');
  assert.deepEqual(enemy.color.toArray(), new Color(0xff6a3a).multiplyScalar(3).toArray(), 'the enemy bolt colour is unchanged');
  assert.deepEqual(boltShape('pellet', 'player').scale, [0.8, 0.8, 4]);
  const slug = boltShape('slug', 'player');
  assert.deepEqual(slug.scale, [1.6, 1.6, 22]);
  assert.ok(slug.color.b > slug.color.g && slug.color.r > slug.color.g, 'violet-white');
  assert.equal(boltShape('pellet', 'player'), boltShape('pellet', 'player'), 'one shared record per look: nothing is built per bolt each frame');
});

test('the cloak shimmer stays faint', async () => {
  const { cloakOpacity } = await import('../src/render/ships.js');
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 200; i++) {
    const o = cloakOpacity(i * 0.037);
    lo = Math.min(lo, o);
    hi = Math.max(hi, o);
  }
  assert.ok(lo >= 0.08 && hi <= 0.2, `${lo}..${hi}`);
  assert.ok(hi - lo > 0.05, 'it shimmers');
});

test('each kind of pickup has its own colour: a hull patch, a credit chip and a consumable', async () => {
  const { createPickups } = await import('../src/render/pickups.js');
  const { Vector3 } = await import('three');
  const colours = ['hull', 'credits', 'consumable'].map((kind) => {
    const pickups = createPickups(1);
    pickups.sync([{ alive: true, kind, item: kind === 'consumable' ? 'scanner' : null, life: 20, pos: new Vector3() }], 0);
    return pickups.object.children[0].userData.core.material.color.getHexString();
  });
  assert.equal(new Set(colours).size, 3, colours.join(' '));
});

test('each kind of pickup has its own shape, in the same shell: a canister taller than wide, a flat chip, a cell drawn in at its waist', async () => {
  const { createPickups } = await import('../src/render/pickups.js');
  const { Vector3 } = await import('three');
  const pickups = createPickups(4), kinds = ['hull', 'credits', 'consumable', 'seed'];
  pickups.sync(kinds.map((kind) => ({ alive: true, kind, life: 20, pos: new Vector3() })), 0);
  const [hull, credits, consumable, seed] = pickups.object.children.map(({ userData: { core } }) => { core.geometry.computeBoundingBox(); return { g: core.geometry, size: core.geometry.boundingBox.getSize(new Vector3()) }; });
  assert.equal(new Set([hull, credits, consumable, seed].map(({ g }) => g)).size, 4);
  assert.ok(hull.size.y > 1.6 * hull.size.x, `${hull.size.toArray()}`);
  assert.ok(credits.size.z < 0.3 * credits.size.y);
  const wide = (g, y0, y1) => { const p = g.attributes.position, c = g.attributes.color; let r = 0; for (let i = 0; i < p.count; i++) if (c.getX(i) === 1 && p.getY(i) >= y0 && p.getY(i) <= y1) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); return r; };
  assert.ok(wide(consumable.g, -0.1, 0.1) < 0.5 * wide(consumable.g, 0.8, 1));
  for (const { g } of [hull, credits, consumable]) { // none larger than its glow, whose corners are 2.47 out
    g.computeBoundingSphere();
    assert.ok(g.boundingSphere.radius < 1.9);
  }
  const shells = pickups.object.children.map((m) => m.userData.shell);
  assert.ok(shells[0].geometry === shells[1].geometry && shells[1].geometry === shells[2].geometry && shells[0].scale.x === 1.9);
});

test('a pickup is lit from whichever side you see it', async () => {
  const { Mesh, MeshBasicMaterial, Raycaster, Vector3 } = await import('three');
  const { SHAPES } = await import('../src/render/pickups.js'), ray = new Raycaster(), STEP = 0.22;
  for (const [kind, draw] of Object.entries(SHAPES)) {
    const mesh = new Mesh(draw(), new MeshBasicMaterial()), share = mesh.geometry.attributes.color;
    for (const from of [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x, y, z)))).filter((d) => d.lengthSq())) {
      const eye = from.normalize(), u = new Vector3(0.3, 0.5, 0.8).cross(eye).normalize(), v = eye.clone().cross(u), along = eye.clone().negate();
      let lit = 0;
      for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
        ray.set(eye.clone().multiplyScalar(9).addScaledVector(u, i * STEP).addScaledVector(v, j * STEP), along);
        const [hit] = ray.intersectObject(mesh);
        if (hit) lit += share.getX(hit.face.a) * STEP * STEP;
      }
      assert.ok(lit > (kind === 'hull' ? 1 : 0.35), `${kind} from ${eye.toArray().map((n) => n.toFixed(1))}: ${lit.toFixed(2)} of it lit`);
    }
  }
});

test('pickups blink only in their last 4 seconds', async () => {
  const { pickupAlpha } = await import('../src/render/pickups.js');
  assert.equal(pickupAlpha(20), 1);
  assert.equal(pickupAlpha(10), 1);
  assert.equal(pickupAlpha(4), 1);
  let lo = 1, hi = 0;
  for (let i = 1; i <= 240; i++) {
    const a = pickupAlpha(4 - i / 240);
    assert.ok(a >= 0.25 - 1e-9 && a <= 1 + 1e-9, `alpha ${a}`);
    lo = Math.min(lo, a);
    hi = Math.max(hi, a);
  }
  assert.ok(lo < 0.26 && hi > 0.99, `blinks between ${lo} and ${hi}`);
});

test('the gate is hidden until it opens, then sits at its spot facing along its normal', async () => {
  const { createGate } = await import('../src/render/gate.js');
  const { Vector3 } = await import('three');
  const gate = createGate();
  assert.equal(gate.object.visible, false);
  gate.show({ pos: new Vector3(1, 2, 3), normal: new Vector3(1, 0, 0), radius: 30 });
  assert.equal(gate.object.visible, true);
  assert.deepEqual(gate.object.position.toArray(), [1, 2, 3]);
  const axis = new Vector3(0, 0, 1).applyQuaternion(gate.object.quaternion);
  assert.ok(axis.distanceTo(new Vector3(1, 0, 0)) < 1e-9, `faces ${axis.toArray()}`);
  assert.doesNotThrow(() => gate.update(1.5));
});

test('a gate is drawn once, too small to see, as its sector is made ready, and then not till it opens', async () => {
  const { createGate } = await import('../src/render/gate.js');
  const { Vector3 } = await import('three');
  const gate = createGate(), at = { pos: new Vector3(), normal: new Vector3(0, 0, 1), radius: 30 };
  gate.ready();
  gate.update(0);
  assert.ok(gate.object.visible && gate.object.scale.x < 1e-3);
  gate.update(0.1);
  assert.equal(gate.object.visible, false);
  gate.show(at, 1);
  gate.update(1);
  assert.ok(gate.object.visible && gate.object.scale.x === 1);
  gate.stand(at);
  gate.ready();
  gate.update(2);
  gate.update(3);
  assert.ok(gate.object.visible, 'one that stands dead stays');
});

test('a lit gate has a light run once round its ring and stay; any other has none', async () => {
  const { createGate } = await import('../src/render/gate.js');
  const { Color, Vector3 } = await import('three');
  const at = { pos: new Vector3(), normal: new Vector3(0, 0, 1), radius: 30 }, gate = createGate();
  gate.show({ ...at, lit: true }, 5);
  const c = new Color(), warm = () => [0, 1, 2, 3, 4, 5].filter((i) => { gate.lamps.getColorAt(i, c); return c.r > c.b; }).length;
  const seen = [5, 6.1, 9, 60].map((t) => { for (let k = 0; k < 9; k++) gate.update(t - 0.01 * (8 - k)); return [gate.round, warm()]; });
  assert.ok(seen[0][1] === 0 && seen[1][0] > 0.4 && seen[1][0] < 0.6 && seen[1][1] >= 2 && seen[1][1] <= 4, `${seen}`);
  assert.ok(seen[2][0] > 1 && seen[2][1] === 6 && seen[3][1] === 6, `every coil it went by stays warm: ${seen}`);
  assert.equal(gate.object.children.length, 3, 'nothing beside it');
  for (const other of [{ ...at, lit: false }, { ...at, hole: true, lit: false }]) {
    gate.show(other, 61);
    gate.update(62);
    assert.equal(gate.round, -1);
    assert.equal(warm(), 0);
  }
});

test("a fleet battle's warp hole is drawn apart from a gate: another colour, no built ring round it", async () => {
  const { createGate } = await import('../src/render/gate.js');
  const { Vector3 } = await import('three');
  const look = (hole) => {
    const gate = createGate();
    gate.show({ pos: new Vector3(), normal: new Vector3(0, 0, 1), radius: 30, hole });
    gate.update(1);
    const [ring, , frame] = gate.object.children;
    return { color: ring.material.color.getHex(), built: frame.visible };
  };
  const gate = look(false), hole = look(true);
  assert.equal(gate.built, true);
  assert.equal(hole.built, false);
  assert.notEqual(hole.color, gate.color);
});

test('the pickup view shows live pickups only, in their colours', async () => {
  const { createPickups } = await import('../src/render/pickups.js');
  const { Vector3 } = await import('three');
  const view = createPickups(3);
  const pool = [
    { id: 0, kind: 'hull', pos: new Vector3(5, 0, 0), life: 10, alive: true },
    { id: 1, kind: 'credits', pos: new Vector3(0, 5, 0), life: 1, alive: true },
    { id: 2, kind: 'hull', pos: new Vector3(), life: 0, alive: false },
  ];
  view.sync(pool, 0);
  const meshes = view.object.children;
  assert.deepEqual(meshes.map((m) => m.visible), [true, true, false]);
  assert.ok(meshes[0].position.distanceTo(pool[0].pos) < 1, 'drawn where it floats (bobbing a little)');
  assert.notDeepEqual(meshes[0].userData.core.material.color.toArray(), meshes[1].userData.core.material.color.toArray(), 'hull and credits differ');
});

test('every ship builds into clean geometry that stays near its collision sphere', async () => {
  const { shipGeometries } = await import('../src/render/ships.js');
  const { planBuilt } = await import('./shipkit.js');
  const { createRng } = await import('../src/core/rng.js');
  for (const role of ['wayfarer', 'interceptor', 'gunship', 'dart', 'strafer', 'rammer', 'sniper', 'minelayer', 'frigate', 'shielder', 'gunboat', 'leech', 'jelly', 'spore', 'mimic']) for (let seed = 0; seed < 12; seed++) {
    const plan = planBuilt(createRng(seed), role);
    const geos = shipGeometries(plan);
    assert.ok(Object.keys(geos).length >= (role === 'mimic' ? 2 : 3), `${role}: ${Object.keys(geos)}`); // a mimic is rock and glow
    let reach = 0;
    for (const [mat, g] of Object.entries(geos)) {
      const pos = g.attributes.position.array;
      assert.ok(g.attributes.normal && g.attributes.uv, `${role} ${mat}: missing normals or uvs`);
      for (const v of pos) assert.ok(Number.isFinite(v), `${role} ${mat}: NaN`);
      for (let i = 0; i < pos.length; i += 3) reach = Math.max(reach, Math.hypot(pos[i], pos[i + 1], pos[i + 2]));
    }
    assert.ok(reach <= plan.radius * 1.08, `${role} seed ${seed}: drawn out to ${(reach / plan.radius).toFixed(2)} of its radius`);
  }
});

test('a mirrored part is a true reflection, still facing outward', async () => {
  const { partGeometries } = await import('../src/render/ships.js');
  const plate = { kind: 'wing', shape: 'plate', size: [1, 0.1, 1], pos: [2, 0, 0], rot: [0, 0.3, 0], mirror: true, material: 'body',
    outline: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]] };
  const [left, right] = partGeometries(plate);
  const key = (x, y, z) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
  const a = left.attributes.position, b = right.attributes.position;
  const mirrored = new Set();
  for (let i = 0; i < a.count; i++) mirrored.add(key(-a.getX(i), a.getY(i), a.getZ(i)));
  for (let i = 0; i < b.count; i++) assert.ok(mirrored.has(key(b.getX(i), b.getY(i), b.getZ(i))), 'not a reflection');
  // every triangle winds the way its normal points (counter-clockwise seen from outside), on both sides
  for (const g of [left, right]) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let t = 0; t < p.count; t += 3) {
      const e1 = [p.getX(t + 1) - p.getX(t), p.getY(t + 1) - p.getY(t), p.getZ(t + 1) - p.getZ(t)];
      const e2 = [p.getX(t + 2) - p.getX(t), p.getY(t + 2) - p.getY(t), p.getZ(t + 2) - p.getZ(t)];
      const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const area = Math.hypot(...c);
      if (area < 1e-9) continue;
      const dot = (c[0] * n.getX(t) + c[1] * n.getY(t) + c[2] * n.getZ(t)) / area;
      assert.ok(dot > 0, 'a triangle faces inward');
    }
  }
});

/** Plans of every design of every role with designs of its own: the first `per` seeds that land on each design. */
async function plansByDesign(per = 2) {
  const { planShip } = await import('../src/gen/shipplan.js');
  const { createRng } = await import('../src/core/rng.js');
  const out = [];
  for (const role of ['wayfarer', 'interceptor', 'gunship', 'leech', 'jelly', 'spore', 'mimic', 'devilfish']) {
    const seen = {};
    for (let seed = 0; seed < 80; seed++) {
      const plan = planShip(createRng(seed), role);
      if ((seen[plan.design] = (seen[plan.design] ?? 0) + 1) <= per) out.push({ seed, plan });
    }
  }
  return out;
}

test('no part floats: every part of every design touches the rest of the ship', async () => {
  const { looseParts } = await import('./shipkit.js');
  for (const { seed, plan } of await plansByDesign(4)) {
    const loose = looseParts(plan);
    assert.deepEqual(loose, [], `${plan.role}/${plan.design} seed ${seed}: ${[...new Set(loose)]} float free`);
  }
});

test('a tapered hull stays smooth: no crease where its faces meet', async () => {
  const { partGeometries } = await import('../src/render/ships.js');
  const hull = { kind: 'hull', shape: 'chamfer', size: [1.3, 0.9, 6], pos: [0, 0, 0], rot: [0, 0, 0], mirror: false, material: 'body', taper: [0.32, 0.45] };
  const [g] = partGeometries(hull);
  const p = g.attributes.position, n = g.attributes.normal;
  const at = new Map();
  let worst = 0;
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join();
    const v = [n.getX(i), n.getY(i), n.getZ(i)];
    assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-4, 'a normal is not unit length');
    for (const u of at.get(key) ?? []) worst = Math.max(worst, Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
    at.set(key, [...(at.get(key) ?? []), v]);
  }
  assert.ok(worst < Math.PI / 6, `normals jump ${(worst * 180 / Math.PI).toFixed(0)}° where faces meet`);
  // and every normal still leans out of its own triangle
  for (let t = 0; t < p.count; t += 3) {
    const e1 = [p.getX(t + 1) - p.getX(t), p.getY(t + 1) - p.getY(t), p.getZ(t + 1) - p.getZ(t)];
    const e2 = [p.getX(t + 2) - p.getX(t), p.getY(t + 2) - p.getY(t), p.getZ(t + 2) - p.getZ(t)];
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const area = Math.hypot(...c);
    if (area < 1e-9) continue;
    for (let k = 0; k < 3; k++) assert.ok((c[0] * n.getX(t + k) + c[1] * n.getY(t + k) + c[2] * n.getZ(t + k)) / area > 0.3, 'a normal leans into its triangle');
  }
});

test('panels project per triangle: each triangle takes its texture from the side it faces', async () => {
  const { shipGeometries } = await import('../src/render/ships.js');
  const { planBuilt } = await import('./shipkit.js');
  const { createRng } = await import('../src/core/rng.js');
  const strafer = { seed: 0, plan: planBuilt(createRng(0), 'strafer') }; // a side's look: a strafer has no design of its own
  for (const { seed, plan } of [...(await plansByDesign(1)).filter((x) => x.plan.role === 'wayfarer'), strafer]) {
    for (const [mat, g] of Object.entries(shipGeometries(plan))) {
      const p = g.attributes.position, uv = g.attributes.uv;
      let smeared = 0;
      for (let t = 0; t < p.count; t += 3) {
        const v = [0, 1, 2].map((k) => [p.getX(t + k), p.getY(t + k), p.getZ(t + k)]);
        const e1 = v[1].map((x, k) => x - v[0][k]), e2 = v[2].map((x, k) => x - v[0][k]);
        const c = [Math.abs(e1[1] * e2[2] - e1[2] * e2[1]), Math.abs(e1[2] * e2[0] - e1[0] * e2[2]), Math.abs(e1[0] * e2[1] - e1[1] * e2[0])];
        if (Math.max(...c) < 1e-9) continue;
        const axis = c[0] >= c[1] && c[0] >= c[2] ? 0 : c[1] >= c[2] ? 1 : 2;
        const [ui, vi] = [[2, 1], [0, 2], [0, 1]][axis];
        // the uvs are the positions seen from that side, times one panel scale: find it from the widest
        // spread, then every vertex must sit where that scale puts it
        const proj = v.map((q) => [q[ui], q[vi]]), uvs = [0, 1, 2].map((k) => [uv.getX(t + k), uv.getY(t + k)]);
        let s = 0, spread = 0;
        for (const k of [1, 2]) for (const j of [0, 1]) {
          const d = proj[k][j] - proj[0][j];
          if (Math.abs(d) > spread) { spread = Math.abs(d); s = (uvs[k][j] - uvs[0][j]) / d; }
        }
        if (s <= 0 || proj.some((q, k) => Math.abs(uvs[k][0] - q[0] * s) > 1e-4 || Math.abs(uvs[k][1] - q[1] * s) > 1e-4)) smeared++;
      }
      assert.equal(smeared, 0, `${plan.role}/${plan.design} seed ${seed} ${mat}: ${smeared} triangles mix projections`);
    }
  }
});

test('chunksAround covers the radius once each, nearest first', async () => {
  const { chunksAround, chunkKey } = await import('../src/render/surface.js');
  const size = 320, radius = 1700, x = 130, z = -2210;
  const chunks = chunksAround(x, z, radius, size);
  const dist = ([i, j]) => Math.hypot((i + 0.5) * size - x, (j + 0.5) * size - z);
  assert.equal(new Set(chunks.map(([i, j]) => chunkKey(i, j))).size, chunks.length);
  for (let k = 1; k < chunks.length; k++) assert.ok(dist(chunks[k]) >= dist(chunks[k - 1]));
  assert.ok(chunks.every((c) => dist(c) <= radius));
  // every chunk centre inside the radius is there
  for (let i = -12; i < 12; i++) for (let j = -15; j < 9; j++) {
    if (dist([i, j]) <= radius) assert.ok(chunks.some(([a, b]) => a === i && b === j), `${i},${j}`);
  }
  assert.deepEqual(chunks[0], [Math.floor(x / size), Math.floor(z / size)]);
});

test("a ground patch is the surface's own chunks, on the terrain, covering its disc and no more", async () => {
  const { groundPatch } = await import('../src/render/surface.js');
  const { createSim } = await import('../src/sim/world.js');
  const { terrain } = createSim({ seed: 3, surface: { biome: 'ice' } });
  const x = 40, z = -25, radius = 270;
  const chunks = groundPatch(terrain, x, z, radius);
  assert.ok(chunks.length > 0);
  const boxes = chunks.map((g) => {
    g.computeBoundingBox();
    return g.boundingBox;
  });
  for (const g of chunks) {
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k += 37) {
      assert.ok(Math.abs(pos.getY(k) - terrain.heightAt(pos.getX(k), pos.getZ(k))) < 1e-3, 'a vertex off the terrain');
    }
    assert.ok(g.attributes.color && g.attributes.normal, 'not coloured and lit as the surface is');
  }
  for (let a = 0; a < 24; a++) for (const r of [0, radius * 0.5, radius * 0.99]) {
    const px = x + r * Math.cos((a / 24) * 2 * Math.PI), pz = z + r * Math.sin((a / 24) * 2 * Math.PI);
    assert.ok(boxes.some((b) => px >= b.min.x && px <= b.max.x && pz >= b.min.z && pz <= b.max.z), `${px.toFixed(0)}, ${pz.toFixed(0)} uncovered`);
  }
  for (const b of boxes) {
    const nx = Math.max(b.min.x, Math.min(x, b.max.x)), nz = Math.max(b.min.z, Math.min(z, b.max.z));
    assert.ok(Math.hypot(nx - x, nz - z) < radius, 'a chunk wholly outside the disc');
  }
});

test('radial fog fogs by distance from the camera, measured per pixel rather than interpolated', async () => {
  // A distance is not linear across a triangle: from a big one's far corners it would fog its near pixels too.
  const { radialFog } = await import('../src/render/fog.js');
  const material = radialFog({});
  const shader = {
    vertexShader: '#include <fog_pars_vertex>\nvoid main() {\n#include <fog_vertex>\n}',
    fragmentShader: '#include <fog_pars_fragment>\nvoid main() {\n#include <fog_fragment>\n}',
  };
  material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vFogPosition = mvPosition.xyz;'));
  assert.ok(!/vFogDepth|#include <fog_/.test(shader.vertexShader), 'a fog depth is still interpolated');
  assert.ok(shader.fragmentShader.includes('varying vec3 vFogPosition;') && !shader.fragmentShader.includes('varying float vFogDepth'));
  assert.ok(shader.fragmentShader.includes('float vFogDepth = length( vFogPosition );'));
  assert.ok(shader.fragmentShader.indexOf('length( vFogPosition )') < shader.fragmentShader.indexOf('#include <fog_fragment>'));
});

test('camera shake turns the camera a little, differently each moment, and not at all at rest', async () => {
  const THREE = await import('three');
  const { shakeCamera, SHAKE_ANGLE } = await import('../src/render/camera.js');
  const camera = new THREE.PerspectiveCamera();
  const rest = camera.quaternion.clone();
  shakeCamera(camera, 0, 1.3);
  assert.equal(camera.quaternion.angleTo(rest), 0);
  const turns = [0.4, 1.1, 2.7].map((t) => {
    camera.quaternion.copy(rest);
    shakeCamera(camera, 1, t);
    return camera.quaternion.clone();
  });
  for (const q of turns) assert.ok(q.angleTo(rest) > 0 && q.angleTo(rest) <= SHAKE_ANGLE * 1.8, `${q.angleTo(rest)}`);
  assert.ok(turns[0].angleTo(turns[1]) > 1e-4 && turns[1].angleTo(turns[2]) > 1e-4);
});

test("a fleet battle's opening shot: outside your capital on its far flank from the rival, looking at it, the rival framed beyond it", async () => {
  const THREE = await import('three');
  const { openingShot, BASE_FOV } = await import('../src/render/camera.js');
  const camera = new THREE.PerspectiveCamera(30);
  const cap = new THREE.Vector3(100, 20, -50), turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7), length = 500;
  const flank = new THREE.Vector3(1, 0, 0).applyQuaternion(turn), foe = cap.clone().addScaledVector(flank, 1800);
  openingShot(camera, cap, turn, length, foe);
  const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const toCap = cap.clone().sub(camera.position), toFoe = foe.clone().sub(camera.position);
  assert.ok(toCap.length() > length / 2, `outside it: ${toCap.length().toFixed(0)} off`);
  assert.ok(camera.position.clone().sub(cap).dot(flank) < 0, 'on its far flank from the rival');
  assert.ok(look.angleTo(toCap) < 0.35, 'looking at it');
  assert.ok(look.angleTo(toFoe) < THREE.MathUtils.degToRad(BASE_FOV / 2), 'the rival in the frame');
  assert.equal(camera.fov, BASE_FOV);
});

/** Props of each wild biome's surface (a city's buildings have their own tests), with the colours the surface world draws them in. */
async function biomeProps() {
  const THREE = await import('three');
  const { WILDS, createTerrain, planSurface } = await import('../src/gen/terrain.js');
  const { createProps, fieldChunks } = await import('../src/gen/props.js');
  return WILDS.map((biome) => {
    const terrain = createTerrain(planSurface(7, biome)), [low, high, steep] = terrain.plan.ground.map((c) => new THREE.Color(c));
    const props = createProps(terrain, 7, []);
    return { biome, colors: { low, high, steep, glow: new THREE.Color(0xff6a20) }, all: fieldChunks(2000).flatMap(([i, j]) => props.chunk(i, j)) };
  });
}

test("a chunk's props are drawn within PROP_REACH of its centre: what the surface builds a chunk for", async () => {
  const THREE = await import('three');
  const { propsGeometry } = await import('../src/render/props.js');
  const { buildingsGeometry } = await import('../src/render/buildings.js');
  const { BUILDING_SHAPES } = await import('../src/gen/formations.js');
  const { BIOMES, createTerrain, planSurface } = await import('../src/gen/terrain.js');
  const { PROP_CHUNK, PROP_REACH, createProps, fieldChunks } = await import('../src/gen/props.js');
  for (const biome of BIOMES) for (const seed of [7, 8]) {
    const terrain = createTerrain(planSurface(seed, biome)), [low, high, steep] = terrain.plan.ground.map((c) => new THREE.Color(c));
    const colors = { low, high, steep, glow: new THREE.Color(0xff6a20) }, props = createProps(terrain, seed, []);
    let worst = 0;
    for (const [i, j] of fieldChunks(2000)) {
      // A formation's pieces and rubble, and a city's buildings (the small scatter stands inside its chunk).
      const all = props.chunk(i, j).filter((p) => p.big || p.formation), cx = (i + 0.5) * PROP_CHUNK, cz = (j + 0.5) * PROP_CHUNK;
      for (const geo of [propsGeometry(all.filter((p) => !BUILDING_SHAPES.has(p.shape)), colors), buildingsGeometry(all.filter((p) => BUILDING_SHAPES.has(p.shape)))]) {
        const pos = geo?.attributes.position;
        for (let k = 0; k < (pos?.count ?? 0); k++) worst = Math.max(worst, Math.hypot(pos.getX(k) - cx, pos.getZ(k) - cz));
      }
    }
    assert.ok(worst <= PROP_REACH, `${biome} seed ${seed}: a prop is drawn ${worst.toFixed(1)} from its chunk's centre, past ${PROP_REACH.toFixed(1)}`);
  }
});

test("a big piece's spheres end where its drawn top does: no invisible rock over it, none drawn but not solid", async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  for (const { biome, colors, all } of await biomeProps()) {
    for (const p of all.filter((q) => q.big && q.shape !== 'arch')) {
      const geo = propsGeometry([p], colors);
      geo.computeBoundingBox();
      const drawn = geo.boundingBox.max.y, solid = Math.max(...p.spheres.map((s) => s.pos[1] + s.radius));
      assert.ok(Math.abs(solid - drawn) <= 0.05 * p.height + 1, `${biome}: a ${p.kind}'s spheres reach ${solid.toFixed(1)}, drawn to ${drawn.toFixed(1)}`);
    }
  }
});

test("a broken column's spheres stay under its broken top: no invisible rock over the break", async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  let broken = 0;
  for (const { biome, colors, all } of await biomeProps()) {
    for (const p of all.filter((q) => q.big && q.shape === 'column' && q.broken)) {
      broken++;
      const pos = propsGeometry([p], colors).attributes.position, [tx, tz] = p.tilt;
      let cap = -Infinity; // the break's middle: the top cap's centre, on the axis (roughening moves no corner there)
      for (let i = 0; i < pos.count; i++) {
        const up = pos.getY(i) - p.y;
        if (Math.hypot(pos.getX(i) - p.x - tx * up, pos.getZ(i) - p.z - tz * up) < 1e-3) cap = Math.max(cap, pos.getY(i));
      }
      const top = p.spheres.at(-1), solid = top.pos[1] + top.radius;
      assert.ok(solid <= cap + 0.05 * top.radius, `${biome}: a ${p.kind}'s spheres rise ${(solid - cap).toFixed(2)} over its break`);
    }
  }
  assert.ok(broken > 0, 'no broken column');
});

test("a column's drawn base stands on the ground all round: none of its rough foot floats", async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  const THREE = await import('three');
  const { WILDS, createTerrain, planSurface } = await import('../src/gen/terrain.js');
  const { createProps, fieldChunks } = await import('../src/gen/props.js');
  for (const biome of WILDS) for (const seed of [6, 7]) { // rocky seed 6 has a spire whose foot reached past the ground sampled under it
    const terrain = createTerrain(planSurface(seed, biome)), [low, high, steep] = terrain.plan.ground.map((c) => new THREE.Color(c));
    const colors = { low, high, steep }, props = createProps(terrain, seed, []);
    let worst = -Infinity, what = '';
    for (const p of fieldChunks(2000).flatMap(([i, j]) => props.chunk(i, j).filter((q) => q.big && q.shape === 'column'))) {
      const pos = propsGeometry([p], colors).attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - p.y) > 1e-3) continue; // the foot's ring
        const air = p.y - terrain.heightAt(pos.getX(i), pos.getZ(i));
        if (air > worst) { worst = air; what = p.kind; }
      }
    }
    assert.ok(worst <= 0.05, `${biome} seed ${seed}: a ${what}'s foot floats ${worst.toFixed(2)} over the ground`);
  }
});

test("a slab's drawn base stays on the rows of its spheres: within its roughening of the line through them", async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  const { ROUGH, feetOf } = await import('../src/gen/formations.js');
  for (const { biome, colors, all } of await biomeProps()) {
    for (const p of all.filter((q) => q.big && q.shape === 'slab')) {
      const pos = propsGeometry([p], colors).attributes.position, feet = feetOf(p), [ax, az, r] = feet[0], [bx, bz] = feet.at(-1);
      const len2 = (bx - ax) ** 2 + (bz - az) ** 2;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > p.y + 0.5) continue;
        const x = pos.getX(i), z = pos.getZ(i), t = len2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len2)) : 0;
        const off = Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) / r;
        assert.ok(off <= 1 + ROUGH + 0.01, `${biome}: a ${p.kind}'s base drawn ${off.toFixed(2)} row radii out`);
      }
    }
  }
});

test('a drawn big prop covers its spheres: the solid part is what you see', async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  for (const { biome, colors, all } of await biomeProps()) {
    const bigs = all.filter((p) => p.big);
    for (const kind of new Set(bigs.map((p) => p.kind))) {
      for (const p of bigs.filter((q) => q.kind === kind).slice(0, 3)) {
        const geo = propsGeometry([p], colors);
        geo.computeBoundingBox();
        const box = geo.boundingBox, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (const s of p.spheres) {
          for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], s.pos[a] - s.radius); hi[a] = Math.max(hi[a], s.pos[a] + s.radius); }
          const [x, y, z] = s.pos, e = 0.01; // a geometry holds its corners in 32-bit floats
          assert.ok(x >= box.min.x - e && x <= box.max.x + e && y >= box.min.y - e && y <= box.max.y + e && z >= box.min.z - e && z <= box.max.z + e, `${biome}: a ${kind}'s sphere is outside what is drawn`);
        }
        const drawn = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z];
        for (let a = 0; a < 3; a++) assert.ok(drawn[a] <= 1.6 * (hi[a] - lo[a]), `${biome}: a ${kind} is drawn ${(drawn[a] / (hi[a] - lo[a])).toFixed(2)}× its spheres along axis ${a}`);
      }
    }
  }
});

test('small props draw under 8 units tall, coloured, and a chunk with no props draws nothing', async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  for (const { biome, colors, all } of await biomeProps()) {
    for (const p of all.filter((q) => !q.big).slice(0, 40)) {
      const geo = propsGeometry([p], colors);
      geo.computeBoundingBox();
      assert.ok(geo.boundingBox.max.y - p.y < 8, `${biome}: a ${p.kind} stands ${(geo.boundingBox.max.y - p.y).toFixed(1)} tall`);
    }
    const geo = propsGeometry(all.slice(0, 50), colors);
    for (const name of ['position', 'normal', 'color']) assert.equal(geo.attributes[name].count, geo.attributes.position.count, `${biome}: ${name}`);
    assert.equal(propsGeometry([], colors), null);
  }
});

test('a drawn structure is what the sim meets: nothing drawn past its spheres, no sphere far past what is drawn', async () => {
  const THREE = await import('three');
  const { createSites, sitesGeometry } = await import('../src/render/sites.js');
  const { STRUCTURES, structureSpheres } = await import('../src/gen/sites.js');
  const { createSim } = await import('../src/sim/world.js');
  const POKE = 1, COLLAR = 1.5; // how far a drawn point may stand outside every sphere, and the spheres outside what is drawn
  const near = new THREE.Vector3();
  for (const kind of Object.keys(STRUCTURES).filter((k) => !STRUCTURES[k].afloat)) for (const yaw of [0, 0.7, 2.2]) {
    const s = { kind, x: 10, y: 5, z: -20, yaw };
    const geo = sitesGeometry(s), pos = geo.attributes.position;
    for (const name of ['normal', 'color']) assert.equal(geo.attributes[name].count, pos.count, `${kind}: ${name}`);
    const spheres = structureSpheres(s, s.y).map((q) => ({ c: new THREE.Vector3(...q.pos), r: q.radius }));
    const tris = [];
    for (let i = 0; i < pos.count; i += 3) {
      tris.push(new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, i + k))));
    }
    for (const t of tris) for (const p of [t.a, t.b, t.c, t.getMidpoint(new THREE.Vector3())]) {
      const out = Math.min(...spheres.map((q) => p.distanceTo(q.c) - q.r));
      assert.ok(out <= POKE, `a ${kind} at yaw ${yaw} is drawn ${out.toFixed(2)} outside its spheres at ${p.toArray().map(Math.round)}`);
      assert.ok(p.y >= s.y - 0.01, `a ${kind} drawn into the ground`);
    }
    // Points spread over each sphere, those on the outside of them all and over the ground: each near what is drawn.
    for (const q of spheres) for (let k = 0; k < 120; k++) {
      const h = 1 - (2 * (k + 0.5)) / 120, ring = Math.sqrt(1 - h * h), a = k * 2.399963;
      const p = new THREE.Vector3(Math.cos(a) * ring, h, Math.sin(a) * ring).multiplyScalar(q.r).add(q.c);
      if (p.y < s.y || spheres.some((o) => o !== q && p.distanceTo(o.c) < o.r - 1e-6)) continue;
      const gap = Math.min(...tris.map((t) => t.closestPointToPoint(p, near).distanceTo(p)));
      assert.ok(gap <= COLLAR, `a ${kind} at yaw ${yaw} meets shots ${gap.toFixed(2)} out from what is drawn at ${p.toArray().map(Math.round)}`);
    }
  }
  const sim = createSim({ seed: 1, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 6, boss: 'dreadnought', hull: null, score: 0, slot: 0 } });
  assert.ok([0, 1, 2].every((i) => sim.structures.filter((s) => s.site === i).length >= 2), 'a site with too few structures for this test');
  const root = new THREE.Group(), sites = createSites(sim, root);
  // Every site's paving in one mesh, drawn in front of the levelled ground it lies on; each site's structures in one
  // of their own, with no such depth bias.
  const paving = root.children.find((c) => c.name === 'sitePaving'), standing = root.children.filter((c) => c.name === 'siteStructures');
  assert.equal(standing.length, sim.sites.length);
  assert.ok(paving.material.polygonOffset, 'the paving is not drawn in front of the ground under it');
  for (const m of standing) assert.equal(m.material.polygonOffset, false, "a site's structures share the paving's depth bias");
  const counts = () => standing.map((m) => m.geometry.attributes.position.count);
  const before = counts(), gone = sim.structures.find((s) => s.site === 1);
  gone.alive = false;
  sites.remove(gone.id);
  sites.sync();
  const after = counts();
  assert.equal(before[1] - after[1], sitesGeometry(gone).attributes.position.count, 'the fallen structure is still drawn');
  assert.deepEqual([after[0], after[2]], [before[0], before[2]], 'another site changed');
  // A chain of blasts in one frame: its site is rebuilt once, at sync, and not again while nothing else falls.
  const [a, b] = sim.structures.filter((s) => s.site === 0 && s.alive), mesh = standing[0], drawn = mesh.geometry;
  for (const s of [a, b]) { s.alive = false; sites.remove(s.id); }
  assert.equal(mesh.geometry, drawn, 'rebuilt before the frame drew it');
  sites.sync();
  const rebuilt = mesh.geometry;
  assert.notEqual(rebuilt, drawn);
  assert.equal(before[0] - rebuilt.attributes.position.count, sitesGeometry(a).attributes.position.count + sitesGeometry(b).attributes.position.count);
  sites.sync();
  assert.equal(mesh.geometry, rebuilt, 'rebuilt with nothing new down');
  for (const s of sim.structures.filter((q) => q.site === 0 && q.alive)) { s.alive = false; sites.remove(s.id); }
  sites.sync();
  assert.equal(mesh.geometry.attributes.position.count, 0, 'a site with nothing left standing still draws a structure');
  sites.dispose();
  assert.equal(root.children.length, 0);
});

test('a landmark bar is closed by its end domes alone: no end caps, no gap where a dome meets the body', async () => {
  const THREE = await import('three');
  const { landmarkGeometry } = await import('../src/render/landmarks.js');
  for (const bar of [
    { a: [0, 0, 0], b: [0, 30, 0], r0: 4, r1: 2, trim: 0 },     // upright, tapered
    { a: [5, 2, -3], b: [-12, 26, 9], r0: 7, r1: 2.5, trim: 0 }, // slanted, tapered
    { a: [0, 0, 0], b: [20, 8, 0], r0: 3, r1: 3, trim: 0 },      // slanted, even
  ]) {
    const geo = landmarkGeometry({ kind: 'rig', bars: [bar], orbs: [], pads: [], wreck: null });
    const pos = geo.attributes.position, idx = geo.index, v = new THREE.Vector3();
    const at = (i) => v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).toArray().map((c) => Math.round(c * 1e4)).join();
    const edges = new Map(), ends = [bar.a, bar.b].map((p) => new THREE.Vector3(...p)), axis = ends[1].clone().sub(ends[0]).normalize();
    let caps = 0;
    for (let i = 0; i < (idx ? idx.count : pos.count); i += 3) {
      const keys = [0, 1, 2].map((k) => at(i + k));
      for (let k = 0; k < 3; k++) {
        const e = [keys[k], keys[(k + 1) % 3]].sort().join('|');
        edges.set(e, (edges.get(e) ?? 0) + 1);
      }
      const pts = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k));
      if (ends.some((end) => pts.every((p) => Math.abs(p.clone().sub(end).dot(axis)) < 1e-6))) caps++;
    }
    assert.equal(caps, 0, `${bar.r0}→${bar.r1}: triangles in an end face, hidden inside its dome`);
    const open = [...edges.values()].filter((n) => n === 1).length;
    assert.equal(open, 0, `${bar.r0}→${bar.r1}: ${open} edges where a dome does not meet the body`);
  }
});

test('a drawn landmark is what the sim meets: nothing drawn past its spheres, no sphere above the ground far past what is drawn', async () => {
  const THREE = await import('three');
  const { landmarkGeometry, createLandmark } = await import('../src/render/landmarks.js');
  const { hulkGeometry, standHulk } = await import('../src/render/wrecks.js');
  const { LANDMARKS, planLandmark } = await import('../src/gen/landmarks.js');
  const { BIOMES, createTerrain, planSurface } = await import('../src/gen/terrain.js');
  const { createSim } = await import('../src/sim/world.js');
  const POKE = 1; // how far a drawn point may stand outside every sphere…
  const collar = (r) => Math.max(1.5, 0.25 * r); // …and a sphere's point outside what is drawn
  const near = new THREE.Vector3(), box = new THREE.Box3(), probe = new THREE.Vector3();
  const crashed = (wreck) => { const mesh = standHulk(new THREE.Mesh(hulkGeometry(wreck)), wreck); mesh.updateMatrix(); return mesh.geometry.applyMatrix4(mesh.matrix); };
  for (const biome of BIOMES) for (const seed of [1, 2, 3]) {
    // Those built of bars, balls or a hulk, each biome's first kind; a city's and an alien world's are all of the ship kit (tests/relics.test.js).
    const terrain = createTerrain(planSurface(seed, biome)), l = planLandmark(terrain, seed, { start: { x: 0, z: 0 }, sites: [], kinds: LANDMARKS[biome].slice(0, 1) });
    if (l.relic) continue;
    // A helipad is drawn on the deck but is not solid (a disc that thin has no fair sphere fit), so it is left out here.
    const geo = l.wreck ? crashed(l.wreck) : landmarkGeometry({ ...l, pads: [] }), where = `${biome} seed ${seed} (${l.kind})`;
    const pos = geo.attributes.position;
    for (const name of l.wreck ? [] : ['normal', 'color']) assert.equal(geo.attributes[name].count, pos.count, `${where}: ${name}`);
    const spheres = l.spheres.map((q) => ({ c: new THREE.Vector3(...q.pos), r: q.radius }));
    const tris = [];
    for (let i = 0; i < pos.count; i += 3) {
      const t = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, i + k)));
      if (t.getArea() > 1e-9) tris.push(t); // a hull's lathe closes on its axis in triangles with no area, seen by no one
    }
    for (const t of tris) for (const p of [t.a, t.b, t.c, t.getMidpoint(new THREE.Vector3())]) {
      let out = Infinity;
      for (const q of spheres) { out = Math.min(out, p.distanceTo(q.c) - q.r); if (out <= 0) break; }
      assert.ok(out <= POKE, `${where}: drawn ${out.toFixed(2)} outside its spheres at ${p.toArray().map(Math.round)}`);
    }
    // Points spread over each sphere, those over the ground (or liquid) and outside every other: each near what is drawn.
    for (const q of spheres) {
      const reach = q.r + collar(q.r), nearby = tris.filter((t) => box.setFromPoints([t.a, t.b, t.c]).distanceToPoint(q.c) <= reach);
      for (let k = 0; k < 48; k++) {
        const h = 1 - (2 * (k + 0.5)) / 48, ring = Math.sqrt(1 - h * h), a = k * 2.399963;
        probe.set(Math.cos(a) * ring, h, Math.sin(a) * ring).multiplyScalar(q.r).add(q.c);
        if (probe.y < terrain.surfaceAt(probe.x, probe.z) || spheres.some((o) => o !== q && probe.distanceTo(o.c) < o.r - 1e-6)) continue;
        const gap = Math.min(...nearby.map((t) => t.closestPointToPoint(probe, near).distanceTo(probe)));
        assert.ok(gap <= collar(q.r), `${where}: meets shots ${gap.toFixed(2)} out from what is drawn at ${probe.toArray().map(Math.round)} (radius ${q.r.toFixed(1)})`);
      }
    }
  }
  // The view's landmark is one flat-shaded mesh, and goes with dispose.
  const sim = createSim({ seed: 3, surface: { biome: 'ice' } }), root = new THREE.Group(), drawn = createLandmark(sim, root);
  assert.equal(sim.landmark.kind, 'ribcage');
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0].material.flatShading, true);
  drawn.dispose();
  assert.equal(root.children.length, 0);
});

test("a platform's helipad is drawn: a disc and its ring on the deck", async () => {
  const { landmarkGeometry } = await import('../src/render/landmarks.js');
  const base = { kind: 'platform', bars: [{ a: [0, 0, 0], b: [0, 30, 0], r0: 4, r1: 4, trim: 0 }], orbs: [], wreck: null };
  const bare = landmarkGeometry({ ...base, pads: [] }), padded = landmarkGeometry({ ...base, pads: [{ c: [0, 31, 0], r: 20, trim: 1 }] });
  assert.ok(padded.attributes.position.count > bare.attributes.position.count, 'the pad is not drawn');
  padded.computeBoundingBox();
  assert.ok(padded.boundingBox.max.x >= 19.9 && padded.boundingBox.max.x <= 20.1, 'the pad is not 20 across its radius');
  // The ring is painted over the disc in one material: it stands clear of the disc's top by more than a 24-bit depth
  // buffer tells apart where the fog closes (past it all is fog; the view's near plane is 0.5), so it never flickers.
  const pos = padded.attributes.position;
  let ring = -Infinity; // the ring's height: its corners are 0.62 to 0.78 of the pad's radius out
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(Math.hypot(pos.getX(i), pos.getZ(i)) - 14) < 1.7) ring = Math.max(ring, pos.getY(i));
  }
  const { SURFACE } = await import('../src/gen/terrain.js');
  const lift = ring - (31 + 1.2 / 2), resolution = SURFACE.fog[1] ** 2 / (0.5 * 2 ** 24);
  assert.ok(lift > resolution, `the ring is ${lift.toFixed(2)} over the disc, under ${resolution.toFixed(2)}`);
  assert.ok(lift < 1, `the ring floats ${lift.toFixed(2)} over the disc`);
});

test('a big piece is rough: its corners stray from a clean shape', async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  for (const { biome, colors, all } of await biomeProps()) {
    const p = all.find((q) => q.big && q.shape === 'column' && q.kind !== 'basalt') ?? all.find((q) => q.big && q.shape !== 'arch');
    const geo = propsGeometry([{ ...p, tilt: [0, 0] }], colors), pos = geo.attributes.position;
    const rings = new Map(); // corner distance from the axis, by height
    for (let i = 0; i < pos.count; i++) {
      const y = Math.round(pos.getY(i) - p.y), d = Math.hypot(pos.getX(i) - p.x, pos.getZ(i) - p.z);
      if (y <= 1 || d < 0.5) continue;
      if (!rings.has(y)) rings.set(y, []);
      rings.get(y).push(d);
    }
    const spreads = [...rings.values()].filter((d) => d.length >= 6).map((d) => (Math.max(...d) - Math.min(...d)) / Math.max(...d));
    assert.ok(spreads.length > 0 && Math.max(...spreads) > 0.1, `${biome}: a ${p.kind} is a clean shape`);
  }
});

test("desert's stacks, slabs and arches are layered in colour: their bands differ, as an unlayered piece's do not", async () => {
  const { BAND, propsGeometry } = await import('../src/render/props.js');
  const { colors, all } = (await biomeProps()).find((b) => b.biome === 'desert');
  /** How far apart the colours of `p`'s bands are, each band's colour the mean of its corners'. */
  const bandSpread = (p) => {
    const { color: col, position: pos } = propsGeometry([p], colors).attributes, bands = new Map();
    for (let i = 0; i < col.count; i++) {
      const b = Math.floor((pos.getY(i) - p.y) / BAND), m = bands.get(b) ?? [0, 0, 0, 0];
      m[0] += col.getX(i); m[1] += col.getY(i); m[2] += col.getZ(i); m[3]++;
      bands.set(b, m);
    }
    const means = [...bands.values()].filter((m) => m[3] >= 12).map(([r, g, b, n]) => [r / n, g / n, b / n]);
    let far = 0;
    for (const a of means) for (const b of means) far = Math.max(far, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    return far;
  };
  const kinds = new Set();
  for (const p of all.filter((q) => q.big && ['hoodoo', 'sandstone slab', 'great arch'].includes(q.kind)).slice(0, 12)) {
    kinds.add(p.kind);
    const layered = bandSpread(p), plain = bandSpread({ ...p, kind: 'plain stone' });
    assert.ok(layered >= 0.05 && layered >= 3 * plain, `a ${p.kind}'s bands differ by ${layered.toFixed(3)}, an unlayered one's by ${plain.toFixed(3)}`);
  }
  assert.ok(kinds.has('hoodoo') && kinds.has('sandstone slab'), [...kinds].join(', '));
});

test("a city's buildings are drawn inside their spheres: a tower or a dome within 1, a slab block within half its depth's radius; each as tall as it stands", async () => {
  const THREE = await import('three');
  const { buildingsGeometry } = await import('../src/render/buildings.js');
  const { BUILDING_SHAPES } = await import('../src/gen/formations.js');
  const { createCity } = await import('../src/gen/city.js');
  const { createTerrain, planSurface } = await import('../src/gen/terrain.js');
  const { fieldChunks } = await import('../src/gen/props.js');
  // Every shape, a few of every kind from a few seeds.
  const seen = new Map(), buildings = [];
  for (const seed of [1, 2, 7]) {
    const city = createCity(createTerrain(planSurface(seed, 'city')), seed, []);
    for (const p of fieldChunks(2000).flatMap(([i, j]) => city.chunk(i, j))) {
      seen.set(p.kind, (seen.get(p.kind) ?? 0) + 1);
      if (seen.get(p.kind) <= 6) buildings.push(p);
    }
  }
  assert.deepEqual([...new Set(buildings.map((p) => p.shape))].sort(), [...BUILDING_SHAPES].sort());
  const slab = (depth) => 0.55 * (depth / 2); // a slab's flat faces over its grid of spheres
  const POKE = { tower: 1, spire: 1, bridge: 1, vault: 1, hull: 1, dome: 1, block: (p) => slab(p.depth), wedge: (p) => slab(p.depth), beam: (p) => slab(p.depth), stepped: (p) => slab(p.depth) };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
  for (const p of buildings) {
    const geo = buildingsGeometry([p], { detail: false }), pos = geo.attributes.position; // small detail is drawn, not solid
    for (const name of ['normal', 'color', 'facade', 'glow']) assert.equal(geo.attributes[name].count, pos.count, `${p.kind}: ${name}`);
    const poke = typeof POKE[p.shape] === 'function' ? POKE[p.shape](p) : POKE[p.shape];
    const outside = (v) => Math.min(...p.spheres.map((s) => Math.hypot(v.x - s.pos[0], v.y - s.pos[1], v.z - s.pos[2]) - s.radius));
    let worst = -Infinity, at = null;
    for (let t = 0; t < pos.count; t += 3) { // each face sampled on a grid across it
      a.fromBufferAttribute(pos, t); b.fromBufferAttribute(pos, t + 1); c.fromBufferAttribute(pos, t + 2);
      for (let i = 0; i <= 4; i++) for (let j = 0; i + j <= 4; j++) {
        q.copy(a).multiplyScalar(1 - (i + j) / 4).addScaledVector(b, i / 4).addScaledVector(c, j / 4);
        if (q.y < p.y) continue; // under its foot, in the ground
        const out = outside(q);
        if (out > worst) { worst = out; at = q.clone(); }
      }
    }
    assert.ok(worst <= poke, `a ${p.kind} drawn ${worst.toFixed(2)} outside its spheres (of ${poke.toFixed(1)}) at ${at.toArray().map(Math.round)}`);
    const top = new THREE.Box3().setFromBufferAttribute(pos).max.y;
    assert.ok(Math.abs(top - (p.y + p.height)) <= 1, `a ${p.kind} drawn to ${(top - p.y).toFixed(1)} of its ${p.height.toFixed(1)}`);
  }
});

test('only a city has streets in its ground, on its blocks and as wide as its avenues', async () => {
  const { detailUniforms } = await import('../src/render/grounddetail.js');
  const { AVENUE, CITY_BLOCK } = await import('../src/gen/city.js');
  const { BIOMES, createTerrain, planSurface } = await import('../src/gen/terrain.js');
  for (const biome of BIOMES) {
    const u = detailUniforms(createTerrain(planSurface(3, biome))).uStreet.value;
    if (biome === 'city') assert.deepEqual([u.x, u.y, u.z], [CITY_BLOCK, AVENUE, 1]);
    else assert.equal(u.z, 0, biome);
  }
});
