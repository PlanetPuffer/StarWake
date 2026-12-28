// A surface's convoy on screen (the ground sites design, §3): its road drawn on the ground so you can see where the
// column is going and cut it off (a road of steel plates between kerbs, one thick rail held in clamps, or on the alien
// world a glowing root-vein trail), its bridges (a deck on piers over a gap; a city's viaduct is its own, see
// gen/city.js), and its shelter (a hangar with a dark door, or on living ground a burrow). All built once, when the
// surface's view is made: two meshes, the road and what stands, nothing done a frame. The vehicles themselves are ground
// targets, drawn as ships are.
//
// Every part of a road is one cross-section run along one bed (see bedOf): the line its vehicles drive on, and how far
// it leans there. Nothing asks the ground for its own height, so no edge drops into a crevasse or climbs a cliff beside
// the road, and road meets bridge without a step.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from './props.js';
import { paint } from './sites.js';
import { radialFog } from './fog.js';
import { CONVOYS, ROAD_STEP } from '../gen/convoys.js';
import { GROUND_SINK } from '../gen/sites.js';
import { RAIL } from '../gen/shipkit/convoy.js';
import { GROUND } from '../gen/shipkit/ground.js';

const SHADE = 0.06; // each corner's colour is up to this share lighter or darker
/** By biome, a road's plates and its kerbs: pale plates between dark kerbs, so what drives on it stands out from it (tests/tools/groundlit.mjs). */
const TRACKS = {
  rocky: [0xb0b0ab, 0x3a3d40], forest: [0xb0a68c, 0x4a4236], ice: [0xcfd8e0, 0x4a5563], desert: [0xcdb588, 0x4c453c], lava: [0xa8a4a0, 0x3c3b3a],
};
const KERB = 5.5, PLATE = 2; // a road's half width, its kerbs in it; a plate is this many points long
const STEEL = { crown: 0xa9aeb3, side: 0x5b6167, clamp: 0x4b4f55, foot: 0x95928a }; // the rail's
/** The rail over its bed where its wagons are drawn `size` times over: what their shoes clasp (gen/shipkit/convoy.js RAIL), sunk as they are. */
const railAt = (size) => ({ half: RAIL.half * size, web: RAIL.web * size, top: RAIL.top * size - GROUND_SINK, neck: RAIL.neck * size - GROUND_SINK });
/**
 * Each road's faces, left to right across it, `[off, lift, off, lift, colour, plated]`: from one line along the bed to the next,
 * each `off` its middle and `lift` over it. A lift of null is the ground's own there, or a deck's top (its shoulder's foot).
 */
const FACES = {
  track: (biome) => {
    const [plate, kerb] = TRACKS[biome];
    return [
      [-KERB - 1.2, null, -KERB, 0.5, kerb], [-KERB, 0.5, -KERB + 0.7, 0.32, kerb],
      [-KERB + 0.7, 0.32, -0.16, 0.32, plate, true], [-0.16, 0.32, 0.16, 0.32, kerb], [0.16, 0.32, KERB - 0.7, 0.32, plate, true],
      [KERB - 0.7, 0.32, KERB, 0.5, kerb], [KERB, 0.5, KERB + 1.2, null, kerb],
    ];
  },
  rail: (biome, size) => {
    const { half, web, top, neck } = railAt(size);
    return [
      [-web, null, -web, neck, STEEL.side], [-half, neck, -half, top, STEEL.side],
      [-half, top, half, top, STEEL.crown],
      [half, top, half, neck, STEEL.side], [web, neck, web, null, STEEL.side],
    ];
  },
  vein: () => [[-1.8, 0.4, 1.8, 0.4, 0x7be0c8], [-4.3, 0.35, -2.9, 0.35, 0x4fb8a4], [2.9, 0.35, 4.3, 0.35, 0x4fb8a4]],
};
const DEEP = [1, 14]; // a shoulder's foot is sunk this far in the ground, and reaches down for it at most this far
const DECK = { half: { track: 6.8, rail: 2.6, vein: 6.5 }, depth: 2.4, pier: 1.4, every: 20, color: 0x6d7177, alien: 0xc8bca0 }; // a bridge's, under the road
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

const LEAN = 0.45; // a bed leans across its road at most this steeply…
const LEVEL = 2;   // …taken over this many points each side, and level on a bridge

/**
 * The bed `plan`'s road lies on: at each of its points the height its vehicles drive at (`y`), its way (`x` and `z` of
 * `ways`), how it leans across (`lean`, up to its right a unit out: about as its vehicles do) and whether it is a
 * bridge's `deck`. `at(i, off, lift)` is the place `off` its middle at point `i`, `lift` over it.
 */
function bedOf(plan, terrain) {
  const { points } = plan, ways = waysOf(points);
  const deck = points.map((p) => p.y !== undefined), y = points.map((p) => p.y ?? terrain.surfaceAt(p.x, p.z));
  const side = (p, w, off) => terrain.surfaceAt(p.x - w.z * off, p.z + w.x * off);
  const steep = points.map((p, i) => (deck[i] ? 0 : THREE.MathUtils.clamp((side(p, ways[i], KERB) - side(p, ways[i], -KERB)) / (2 * KERB), -LEAN, LEAN)));
  const lean = steep.map((_, i) => {
    let sum = 0;
    for (let k = -LEVEL; k <= LEVEL; k++) sum += steep[Math.min(points.length - 1, Math.max(0, i + k))];
    return deck[i] ? 0 : sum / (2 * LEVEL + 1);
  });
  return {
    points, ways, deck, y, lean,
    at: (i, off, lift) => [points[i].x - ways[i].z * off, y[i] + lean[i] * off + lift, points[i].z + ways[i].x * off],
  };
}

const CUT = { reach: 20, under: 0.5, most: 4 }; // the ground drawn this near a road's middle (a cell of its mesh past the road's edge) lies this far under its bed, cut down by at most this much
/**
 * The ground as drawn beside `plan`'s road: a function giving the height to draw at (x, z) for its own height `h` there.
 * The ground's mesh is far coarser than a road, so it would come up through the plates between its corners. Null for a
 * road off the ground (a city's).
 */
export function roadCutting(plan, terrain) {
  if (plan.viaduct) return null;
  const bed = bedOf(plan, terrain), cells = new Map(), key = (i, j) => i * 65536 + j, cell = (v) => Math.floor(v / CUT.reach);
  bed.points.forEach((p, i) => {
    const k = key(cell(p.x), cell(p.z));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  });
  const { liquid } = terrain.plan, dry = (h) => (liquid && h > liquid.level ? liquid.level + 0.05 : -Infinity); // a shore stays one: none of it is cut under its liquid
  return (x, z, h) => {
    let near = CUT.reach, y = h;
    for (let a = cell(x) - 1; a <= cell(x) + 1; a++) for (let b = cell(z) - 1; b <= cell(z) + 1; b++) for (const i of cells.get(key(a, b)) ?? []) {
      const dx = x - bed.points[i].x, dz = z - bed.points[i].z, off = dz * bed.ways[i].x - dx * bed.ways[i].z;
      if (Math.hypot(dx, dz) >= near) continue;
      near = Math.hypot(dx, dz);
      y = bed.y[i] + bed.lean[i] * off - CUT.under;
    }
    return Math.min(h, Math.max(y, h - CUT.most, dry(h)));
  };
}

/** How far under the bed the ground is `off` its middle at point `i` (a shoulder's foot, sunk in it), or a deck's top. */
function footLift(bed, terrain, i, off) {
  if (bed.deck[i]) return -0.1;
  const [x, y, z] = bed.at(i, off, 0);
  return -THREE.MathUtils.clamp(y - terrain.surfaceAt(x, z) + DEEP[0], DEEP[0], DEEP[1]);
}

/** A run of flat faces, four corners each, for one geometry: `quad` adds one (its corners round it, facing out). */
function quads() {
  const position = [], color = [], index = [], c = new THREE.Color();
  return {
    quad(corners, hex, shade = 1) {
      const base = position.length / 3;
      c.set(hex);
      for (const [x, y, z] of corners) {
        const s = shade * (1 + SHADE * (hash(x, 0, z) * 2 - 1));
        position.push(x, y, z);
        color.push(c.r * s, c.g * s, c.b * s);
      }
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    },
    build() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geo.setIndex(index);
      geo.computeVertexNormals();
      return geo;
    },
  };
}

/** `geo` with no index, its faces apart, to be merged with what `paint` gives. */
const apart = (geo) => { const out = geo.toNonIndexed(); geo.dispose(); return out; };

/** How many times over `convoy`'s vehicles are drawn (a brood's sacs, not the kit's, 1). */
export const drawnSize = ({ ships: [{ plan }] }) => (GROUND[plan.design] ? plan.foot / GROUND[plan.design].foot : 1);

/**
 * The road of `plan` (a convoy's, see gen/convoys.js) on `terrain`, as one geometry with position, normal and colour: its
 * faces (see FACES) along its bed, each segment of it whole, its two ends, and a plated road's joints. `size`: how
 * many times over its vehicles are drawn, for the rail they clasp.
 */
export function roadGeometry(plan, terrain, road, biome, size) {
  const bed = bedOf(plan, terrain), out = quads(), n = bed.points.length;
  for (const [a, up, b, down, hex, plated] of FACES[road](biome, size)) {
    const edge = (off, lift) => Array.from({ length: n }, (_, i) => bed.at(i, off, lift ?? footLift(bed, terrain, i, off)));
    const left = edge(a, up), right = edge(b, down);
    for (let i = 0; i < n - 1; i++) out.quad([left[i], right[i], right[i + 1], left[i + 1]], hex, plated ? 1 + 0.16 * (hash(Math.floor(i / PLATE), 0, a) - 0.5) : 1);
  }
  if (road === 'track') {
    const [, kerb] = TRACKS[biome];
    for (let i = PLATE; i < n - 1; i += PLATE) {
      const { x, z } = bed.ways[i], along = ([px, py, pz], d) => [px + x * d, py + ((bed.y[i + 1] - bed.y[i - 1]) / (2 * ROAD_STEP)) * d, pz + z * d];
      const l = bed.at(i, -KERB + 0.7, 0.36), r = bed.at(i, KERB - 0.7, 0.36);
      out.quad([along(l, -0.18), along(r, -0.18), along(r, 0.18), along(l, 0.18)], kerb);
    }
  }
  // Its two ends, closed: what stands over the ground there is not hollow.
  const { half, web, top, neck } = railAt(size), wide = KERB + 1.2; // (only a rail has a size)
  const caps = {
    track: [[[-wide, null], [wide, null], [KERB, 0.5], [-KERB, 0.5]]],
    rail: [[[-web, null], [web, null], [web, neck], [-web, neck]], [[-half, neck], [half, neck], [half, top], [-half, top]]],
  }[road] ?? [];
  for (const cap of caps) for (const i of [0, n - 1]) {
    const ring = cap.map(([off, lift]) => bed.at(i, off, lift ?? footLift(bed, terrain, i, off)));
    out.quad(i ? ring.reverse() : ring, road === 'track' ? TRACKS[biome][1] : STEEL.side);
  }
  const geo = out.build();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * What stands of `plan`'s road, as one flat-shaded geometry: a rail's clamps, each bridge's deck (one beam under its
 * road, bank to bank) and piers down to the ground, and the shelter.
 */
export function standingGeometry(plan, terrain, road, biome) {
  const { points } = plan, bed = bedOf(plan, terrain), parts = [], basis = new THREE.Matrix4();
  /** A box `w` across the road, `h` high from `lift` and `d` along it at point `i`, lying on the bed. */
  const onBed = (i, w, h, d, lift, hex) => {
    const a = new THREE.Vector3(...bed.at(Math.max(0, i - 1), 0, 0)), b = new THREE.Vector3(...bed.at(Math.min(points.length - 1, i + 1), 0, 0));
    const along = b.sub(a).normalize(), right = new THREE.Vector3(...bed.at(i, 1, 0)).sub(new THREE.Vector3(...bed.at(i, 0, 0))).normalize(), up = new THREE.Vector3().crossVectors(right, along);
    basis.makeBasis(right, up, along.negate()).setPosition(...bed.at(i, 0, 0));
    parts.push(paint(new THREE.BoxGeometry(w, h, d).translate(0, lift + h / 2, 0).applyMatrix4(basis), new THREE.Color(hex)));
  };
  if (road === 'rail') {
    for (let i = 0; i < points.length; i += 2) {
      onBed(i, 4.6, 1.1, 2, -0.8, STEEL.foot);
      onBed(i, 2.9, 0.25, 1.1, 0.05, STEEL.clamp);
    }
  }
  // Each bridge: a run of points with a deck, its beam from the bank before it to the bank after.
  const color = biome === 'alien' ? DECK.alien : DECK.color, half = DECK.half[road];
  for (let i = plan.viaduct ? points.length : 0; i < points.length;) {
    if (!bed.deck[i]) { i++; continue; }
    let j = i;
    while (j + 1 < points.length && bed.deck[j + 1]) j++;
    const from = Math.max(0, i - 1), to = Math.min(points.length - 1, j + 1), beam = quads(), top = road === 'rail' ? 0.05 : 0.2;
    const line = (off, lift) => (k) => bed.at(k, off, lift), [tl, tr, br, bl] = [line(-half, top), line(half, top), line(half * 0.8, -DECK.depth), line(-half * 0.8, -DECK.depth)];
    for (let k = from; k < to; k++) for (const [a, b] of [[tl, tr], [tr, br], [br, bl], [bl, tl]]) beam.quad([a(k), b(k), b(k + 1), a(k + 1)], color);
    for (const [k, ring] of [[from, [bl, br, tr, tl]], [to, [tl, tr, br, bl]]]) beam.quad(ring.map((q) => q(k)), color);
    parts.push(apart(beam.build()));
    const piers = Math.floor(Math.hypot(points[to].x - points[from].x, points[to].z - points[from].z) / DECK.every);
    for (let n = 1; n <= piers; n++) {
      const k = Math.min(j, i + Math.round(((j - i) * n) / (piers + 1))), p = points[k];
      const floor = terrain.liquidAt(p.x, p.z) ? terrain.heightAt(p.x, p.z) : terrain.surfaceAt(p.x, p.z), under = p.y - DECK.depth;
      if (under - floor > 1) parts.push(paint(new THREE.BoxGeometry(DECK.pier * 2, under - floor, DECK.pier * 2).translate(p.x, (under + floor) / 2, p.z), new THREE.Color(color)));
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
 * where it has none. `standing` is the mesh of what stands of it; the road wears the ground's shadows (`shade`, see
 * groundshade.js). `dispose()` frees them.
 */
export function createConvoyView(sim, root, shade = null) {
  const convoy = sim.convoy;
  if (!convoy) return null;
  const biome = sim.terrain.plan.biome, { road } = CONVOYS[convoy.plan.kind];
  const glow = road === 'vein';
  const roadMaterial = radialFog(glow
    ? new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
    : new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  const standMaterial = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const roadMesh = new THREE.Mesh(roadGeometry(convoy.plan, sim.terrain, road, biome, drawnSize(convoy)), roadMaterial);
  const standMesh = new THREE.Mesh(standingGeometry(convoy.plan, sim.terrain, road, biome), standMaterial);
  roadMesh.name = 'convoyRoad';
  standMesh.name = 'convoyStanding';
  if (!glow) shade?.wear(roadMaterial);
  root.add(roadMesh, standMesh);
  return {
    standing: standMesh,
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
