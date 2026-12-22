// A surface's convoy on screen (the ground sites design, §3): its road drawn on the ground so you can see where the
// column is going and cut it off (a dirt track with its ruts, a rail on its sleepers, or on the alien world a glowing
// root-vein trail), its bridges (a deck on piers over a gap; a city's viaduct is its own, see gen/city.js), and its shelter (a hangar with a dark door, or on living
// ground a burrow). All built once, when the surface's view is made: two meshes, the road and what stands, nothing
// done a frame. The vehicles themselves are ground targets, drawn as ships are.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from './props.js';
import { paint } from './sites.js';
import { radialFog } from './fog.js';
import { CONVOYS } from '../gen/convoys.js';

const SHADE = 0.06; // each corner's colour is up to this share lighter or darker
/**
 * Each road's strips, `[across, half, lift, colour]` (its middle `across` from the road's, `half` its half width, `lift`
 * over the ground), by biome: a track's bed and ruts, a rail's two rails (its sleepers apart, see SLEEPERS), a vein.
 */
const TRACKS = {
  rocky: [0x8d8474, 0x5f584c], ice: [0x3a4650, 0x242c33], desert: [0x5a4c39, 0x3e3427], lava: [0x8f877b, 0x5c564e], // each standing out from its ground
};
const STRIPS = {
  track: (biome) => [[0, 5.5, 0.35, TRACKS[biome][0]], [-3, 0.8, 0.45, TRACKS[biome][1]], [3, 0.8, 0.45, TRACKS[biome][1]]],
  rail: () => [[-2.6, 0.5, 0.9, 0xc8ccd0], [2.6, 0.5, 0.9, 0xc8ccd0]],
  vein: () => [[0, 1.8, 0.4, 0x7be0c8], [-3.6, 0.7, 0.35, 0x4fb8a4], [3.6, 0.7, 0.35, 0x4fb8a4]],
};
const SLEEPERS = { half: 4.6, depth: 0.9, lift: 0.4, color: 0x4a3c30 }; // a rail's, across it at each of its points
const DECK = { half: 6.5, depth: 2.4, pier: 1.4, every: 20, color: 0x77736a, alien: 0xc8bca0 }; // a bridge's, under the road
const PAINT = {
  hangar: { body: 0x6f7266, frame: 0xc9a23a, door: 0x0b0b0c },
  burrow: { body: 0x4a3550, frame: 0x8a5a7a, door: 0x07050a },
};

const WAY_SPAN = 3; // a road's way at a point is taken across this many points each side, so a sharp turn's inside corners never cross
/** The road's way at each of `points` (a unit, along it). */
const waysOf = (points) => points.map((p, i) => {
  const a = points[Math.max(0, i - WAY_SPAN)], b = points[Math.min(points.length - 1, i + WAY_SPAN)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
});

/** A ribbon's corners pushed in `position`, `color` and `index`: along `points` (with their `ways`), `across` off the middle. */
function strip(out, points, ways, heightOf, [across, half, lift, hex]) {
  const c = new THREE.Color(hex), base = out.position.length / 3;
  points.forEach((p, i) => {
    const w = ways[i];
    for (const side of [-1, 1]) {
      const off = across + half * side, x = p.x - w.z * off, z = p.z + w.x * off;
      out.position.push(x, heightOf(p, x, z) + lift, z);
      const shade = 1 + SHADE * (hash(x, 0, z) * 2 - 1);
      out.color.push(c.r * shade, c.g * shade, c.b * shade);
    }
    if (i < points.length - 1) {
      const k = base + i * 2;
      out.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); // facing up
    }
  });
}

/**
 * The road of `plan` (a convoy's, see gen/convoys.js) on `terrain`, as one geometry with position, normal and colour: its
 * strips (see STRIPS) following the ground under each corner, or a bridge's deck where the road has one (a point's `y`).
 */
export function roadGeometry(plan, terrain, road, biome) {
  const { points } = plan, ways = waysOf(points), out = { position: [], color: [], index: [] };
  const heightOf = (p, x, z) => p.y ?? terrain.surfaceAt(x, z);
  for (const s of STRIPS[road](biome)) strip(out, points, ways, heightOf, s);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.color, 3));
  geo.setIndex(out.index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * What stands of `plan`'s road, as one flat-shaded geometry: a rail's sleepers, each bridge's deck (a beam under its
 * road) and piers down to the ground, and the shelter.
 */
export function standingGeometry(plan, terrain, road, biome) {
  const { points } = plan, ways = waysOf(points), parts = [];
  const box = (w, h, d, x, y, z, yaw, hex) => parts.push(paint(new THREE.BoxGeometry(w, h, d).rotateY(-yaw).translate(x, y, z), new THREE.Color(hex)));
  if (road === 'rail') {
    points.forEach((p, i) => {
      const yaw = Math.atan2(ways[i].x, -ways[i].z); // its length across the road
      box(SLEEPERS.half * 2, 0.3, SLEEPERS.depth, p.x, (p.y ?? terrain.surfaceAt(p.x, p.z)) + SLEEPERS.lift, p.z, yaw, SLEEPERS.color);
    });
  }
  // Each bridge: a run of points with a deck.
  const deck = biome === 'alien' ? DECK.alien : DECK.color;
  for (let i = plan.viaduct ? points.length : 0; i < points.length;) {
    if (points[i].y === undefined) { i++; continue; }
    let j = i;
    while (j + 1 < points.length && points[j + 1].y !== undefined) j++;
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, j + 1)];
    for (let k = i; k <= j; k++) {
      const p = points[k], q = points[Math.min(points.length - 1, k + 1)], len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      box(len + 0.2, DECK.depth, DECK.half * 2, (p.x + q.x) / 2, (p.y + (q.y ?? p.y)) / 2 - DECK.depth / 2, (p.z + q.z) / 2, Math.atan2(q.z - p.z, q.x - p.x), deck);
    }
    const span = Math.hypot(b.x - a.x, b.z - a.z), piers = Math.floor(span / DECK.every);
    for (let n = 1; n <= piers; n++) {
      const k = Math.min(j, i + Math.round(((j - i) * n) / (piers + 1))), p = points[k];
      const floor = terrain.liquidAt(p.x, p.z) ? terrain.heightAt(p.x, p.z) : terrain.surfaceAt(p.x, p.z), top = p.y - DECK.depth;
      if (top - floor > 1) box(DECK.pier * 2, top - floor, DECK.pier * 2, p.x, (top + floor) / 2, p.z, 0, deck);
    }
    i = j + 1;
  }
  if (plan.shelter.kind !== 'station') parts.push(...shelterParts(plan.shelter)); // a city's station is one of its buildings
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** A shelter's parts (see gen/convoys.js shelterAt), in the world: its length along its yaw, its door at its near end. */
function shelterParts({ kind, x, z, yaw, level, half, length, height }) {
  const colors = PAINT[kind], place = (geo, hex) => paint(geo.rotateY(-yaw).translate(x, level, z), new THREE.Color(hex));
  if (kind === 'burrow') {
    return [
      place(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(length / 2 + 4, height, half + 6), colors.body),
      place(new THREE.TorusGeometry(half * 0.8, 1.6, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(-length / 2 + 1, 0, 0), colors.frame),
      place(new THREE.CircleGeometry(half * 0.8, 14, 0, Math.PI).rotateY(-Math.PI / 2).translate(-length / 2 + 2.5, 0, 0), colors.door), // facing out, toward its road
    ];
  }
  const vault = new THREE.CylinderGeometry(half, half, length, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, height / half, 1); // along x, its open side down
  return [
    place(vault, colors.body),
    place(new THREE.CircleGeometry(half, 14, 0, Math.PI).rotateY(-Math.PI / 2).scale(1, height / half, 1).translate(length / 2, 0, 0), colors.body), // its back
    place(new THREE.TorusGeometry(half, 1.2, 6, 14, Math.PI).rotateY(Math.PI / 2).scale(1, height / half, 1).translate(-length / 2, 0, 0), colors.frame),
    place(new THREE.CircleGeometry(half - 1, 14, 0, Math.PI).rotateY(-Math.PI / 2).scale(1, height / half, 1).translate(-length / 2 + 3, 0, 0), colors.door), // facing out
  ];
}

/**
 * `sim`'s convoy (on a surface, see sim/world.js placeConvoy) under `root`: its road and what stands of it, or null
 * where it has none. `dispose()` frees them.
 */
export function createConvoyView(sim, root) {
  const convoy = sim.convoy;
  if (!convoy) return null;
  const biome = sim.terrain.plan.biome, { road } = CONVOYS[convoy.plan.kind];
  const glow = road === 'vein';
  const roadMaterial = radialFog(glow
    ? new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
    : new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  const standMaterial = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const roadMesh = new THREE.Mesh(roadGeometry(convoy.plan, sim.terrain, road, biome), roadMaterial);
  const standMesh = new THREE.Mesh(standingGeometry(convoy.plan, sim.terrain, road, biome), standMaterial);
  roadMesh.name = 'convoyRoad';
  standMesh.name = 'convoyStanding';
  root.add(roadMesh, standMesh);
  return {
    dispose() {
      for (const mesh of [roadMesh, standMesh]) {
        root.remove(mesh);
        mesh.geometry.dispose();
      }
      roadMaterial.dispose();
      standMaterial.dispose();
    },
  };
}
