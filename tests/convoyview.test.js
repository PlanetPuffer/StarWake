// A convoy on screen (src/render/convoy.js): its road drawn on the ground (or a bridge's deck) all along it, and what
// stands of it (a rail's clamps, bridges, the shelter) built once, two meshes. Node has no WebGL: the scene is checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOMES } from '../src/gen/terrain.js';
import { CONVOYS, convoyKind } from '../src/gen/convoys.js';
import { createConvoyView, drawnSize, roadCutting, roadGeometry, standingGeometry } from '../src/render/convoy.js';
import { GROUND_SINK } from '../src/gen/sites.js';
import { PROP_CHUNK } from '../src/gen/props.js';
import { buildShipMesh } from '../src/render/ships.js';
import { inRun } from './simkit.js';

/** The first run's surface of `biome` at sector 9 with a convoy (of `kind`, if given). */
function convoyRun(biome, kind = null) {
  for (let seed = 1; seed < 300; seed++) {
    if (!convoyKind(seed, 9, biome)) continue;
    const sim = inRun(biome, 9, seed);
    if (sim.convoy && (!kind || sim.convoy.plan.kind === kind)) return sim;
  }
  throw new Error(`no ${kind ?? 'convoy'} on ${biome}`);
}

/** Up to `most` runs of `biome` with a convoy, at sector 9. */
function convoyRuns(biome, most) {
  const out = [];
  for (let seed = 1; seed < 300 && out.length < most; seed++) if (convoyKind(seed, 9, biome)) out.push(inRun(biome, 9, seed));
  return out.filter((sim) => sim.convoy);
}

/** How far each corner of `sim`'s drawn road is from its middle at the point nearest it, and that point: `{ x, y, z, off, p, base }`, `base` the height its vehicles drive at there. */
function roadCorners(sim) {
  const { plan } = sim.convoy, geo = roadGeometry(plan, sim.terrain, CONVOYS[plan.kind].road, sim.terrain.plan.biome, drawnSize(sim.convoy)), pos = geo.attributes.position, out = [];
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
    let p = null, off = Infinity;
    for (const q of plan.points) if (Math.hypot(q.x - x, q.z - z) < off) { off = Math.hypot(q.x - x, q.z - z); p = q; }
    out.push({ x, y, z, off, p, base: p.y ?? sim.terrain.surfaceAt(p.x, p.z), up: geo.attributes.normal.getY(k) });
  }
  geo.dispose();
  return out;
}

test('a road is drawn all along its convoy\'s way as its vehicles drive it: no edge drops into a gap or climbs a cliff beside it', () => {
  for (const biome of BIOMES.filter((b) => b !== 'ocean')) {
    const sim = convoyRun(biome), corners = roadCorners(sim);
    assert.equal(new Set(corners.map((c) => c.p)).size, sim.convoy.plan.points.length, `${biome}: part of the road is not drawn`);
    // What it lies on is flat from side to side, at most its lean off its vehicles' height (its shoulders, further out, reach down to the ground).
    for (const c of corners) if (c.off < 5.6 && c.up > 0.6) assert.ok(Math.abs(c.y - c.base) < 0.45 * 5.6 + 1.2, `${biome}: a road corner ${(c.y - c.base).toFixed(1)} off its middle`);
    assert.ok(corners.every((c) => c.up > -0.05), `${biome}: a face of the road turned under`); // or it is not drawn from above
  }
});

test('a road meets its bridges with no step, and its deck reaches both banks', () => {
  const flat = { plan: { liquid: null }, heightAt: (at) => (at > 60 && at < 90 ? -30 : 0), liquidAt: () => null };
  flat.surfaceAt = flat.heightAt;
  const points = Array.from({ length: 31 }, (_, i) => (i * 5 > 55 && i * 5 < 95 ? { x: i * 5, z: 0, y: 0 } : { x: i * 5, z: 0 }));
  const plan = { points, shelter: { kind: 'station' } }, road = roadGeometry(plan, flat, 'track', 'ice'), stands = standingGeometry(plan, flat, 'track', 'ice');
  for (let i = 0; i < road.attributes.position.count; i++) {
    const at = [0, 1, 2].map((k) => road.attributes.position.getComponent(i, k));
    if (Math.abs(at[2]) < 5.6 && at[1] < 0.2) assert.ok(at[1] > -0.01 || Math.abs(at[2]) >= 5.5, `a step of ${at[1].toFixed(1)} at ${at[0]}`);
  }
  stands.computeBoundingBox();
  assert.ok(stands.boundingBox.min.x <= 55 && stands.boundingBox.max.x >= 95, 'the deck stops short of a bank');
  assert.ok(stands.boundingBox.min.y <= -29, 'no pier down to the bed of the gap');
  road.dispose(); stands.dispose();
});

test('the ground drawn round a road does not come up through it', () => {
  const STEP = PROP_CHUNK / 32; // the drawn ground's mesh, a cell (render/surface.js)
  for (const biome of ['rocky', 'forest', 'ice', 'desert', 'lava']) {
    let over = 0, all = 0;
    for (const sim of convoyRuns(biome, 3)) {
      const { terrain } = sim, cut = roadCutting(sim.convoy.plan, terrain);
      const at = (i, j) => { const y = terrain.heightAt(i * STEP, j * STEP), low = cut(i * STEP, j * STEP, y); assert.ok(low <= y && low >= y - 4.01, 'cut too deep: a ship would crash on ground it does not see'); return low; };
      for (const c of roadCorners(sim)) {
        if (c.off > 5.4 || c.up < 0.6 || c.p.y !== undefined) continue;
        const i = Math.floor(c.x / STEP), j = Math.floor(c.z / STEP), u = c.x / STEP - i, v = c.z / STEP - j;
        const ground = u + v < 1 ? at(i, j) * (1 - u - v) + at(i + 1, j) * u + at(i, j + 1) * v : at(i + 1, j + 1) * (u + v - 1) + at(i, j + 1) * (1 - u) + at(i + 1, j) * (1 - v);
        all++;
        if (ground > c.y) over++;
      }
    }
    assert.ok(all > 1000 && over / all < 0.015, `${biome}: ${((100 * over) / all).toFixed(1)}% of the road under the ground drawn`); // 6% to 12% with no cutting
  }
  const far = convoyRun('ice'), cut = roadCutting(far.convoy.plan, far.terrain);
  assert.equal(cut(5000, 5000, 12), 12, 'ground far from the road left as it is');
  assert.equal(roadCutting(convoyRun('city').convoy.plan, far.terrain), null, 'a city\'s rail is off the ground');
});

test('what stands of a convoy\'s road is one geometry: a rail\'s clamps, its bridges, and its shelter at the road\'s end', () => {
  const train = convoyRun('city'), trucks = convoyRun('ice', 'trucks');
  const stood = (sim) => standingGeometry(sim.convoy.plan, sim.terrain, CONVOYS[sim.convoy.plan.kind].road, sim.terrain.plan.biome);
  const rail = stood(train), track = stood(trucks);
  // A city's rail is on its viaduct (see gen/city.js), solid and drawn there: only its clamps and their feet stand here.
  assert.equal(rail.attributes.position.count, Math.ceil(train.convoy.plan.points.length / 2) * 2 * 36, 'not clamps alone (two boxes to each, 36 corners a box)');
  rail.dispose();
  for (const [sim, geo] of [[trucks, track]]) {
    const { shelter } = sim.convoy.plan;
    const near = [];
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i) - shelter.x, pos.getZ(i) - shelter.z) <= shelter.length / 2 + shelter.half) near.push(pos.getY(i));
    assert.ok(near.length > 50 && Math.max(...near) - shelter.level >= shelter.height * 0.9, 'no shelter at the road\'s end');
    geo.dispose();
  }
});

test('the view adds the road and what stands as two meshes, built once, and takes them away', () => {
  const sim = convoyRun('desert'), root = new THREE.Group();
  const view = createConvoyView(sim, root);
  assert.deepEqual(root.children.map((m) => m.name).sort(), ['convoyRoad', 'convoyStanding']);
  view.dispose();
  assert.equal(root.children.length, 0);
  assert.equal(createConvoyView(inRun('rocky', 3, 1), root), null, 'none without a convoy');
});

test("a train's wagons ride their rail: its head under their pad and between their jaws, in a city as on open ground", () => {
  for (const biome of ['desert', 'city']) {
    const sim = convoyRun(biome, 'train'), { plan, palette } = sim.convoy.ships[1], size = drawnSize(sim.convoy);
    const corners = roadCorners(sim).filter((c) => c.off < 2 * size && c.up > 0.9 && Math.abs(c.y - c.base) < 3); // the crown's
    const top = corners.reduce((n, c) => n + c.y - c.base, 0) / corners.length, half = Math.max(...corners.map((c) => c.off));
    const mesh = buildShipMesh(plan, palette, { ground: true }), over = plan.foot - GROUND_SINK; // its middle, over the bed
    mesh.updateMatrixWorld(true);
    const hit = (from, way) => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way)).intersectObject(mesh, true)[0];
    let pad = 0;
    while (pad < 3 && !(hit([0, pad - over, 0], [0, 0, 1])?.distance < 2.2 * size)) pad += 0.01; // seen from between its shoes, the lowest over the rail
    const jaw = hit([0, top - 0.1 - over, 3.3 * size], [1, 0, 0]).distance;
    assert.ok(pad >= top && pad < top + 0.1, `${biome}: its pad ${pad.toFixed(2)} over the bed, the rail's top ${top.toFixed(2)}`);
    assert.ok(jaw >= half - 0.05 && jaw < half + 0.2, `${biome}: its jaw ${jaw.toFixed(2)} out, the rail's side ${half.toFixed(2)}`);
  }
});
