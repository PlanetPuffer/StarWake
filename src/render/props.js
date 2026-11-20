// Props on screen: a chunk's props merged into one flat-shaded, vertex-coloured geometry, drawn with the ground's
// material. Each prop's shape is built from its own fields (shape, size, height, yaw, position) and jittered by a
// hash of where its corners fall, so the same prop always looks the same and the drawn shape follows its spheres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const JITTER = 0.1;          // corners move in or out from the prop's axis by up to this share…
const SHADE = 0.06;          // …and each corner's colour is up to this share lighter or darker
const SIDES = 7;             // a column's sides
const SEGMENT = 15;          // a column has a ring of corners at least this often up its height…
const LEAN = 0.15;           // …and a spire, blade or tower leans by this share of its base radius at the top
const LEANING = new Set(['spire', 'blade', 'tower']);
const ARCH_SEGMENTS = 28;    // an arch's tube runs in this many segments…
const ARCH_SIDES = 7;        // …each a ring of this many corners
const SHRUB_TILT = 0.35;     // a shrub's three stems lean out this far (radians)
const PLANT = new THREE.Color(0x4a5a2a); // a plant is its ground's low colour halfway to this muted green-brown

/** Which of the ground's colours a kind of prop takes: rock the steep colour, ice the high one, plants a green. */
const TONE = {
  shard: 'high', pillar: 'high', blade: 'high',
  shrub: 'plant', growth: 'plant', scrub: 'plant',
  'reef head': 'low',
};

/** A fixed pseudo-random number in [0, 1) for a point: the same point always gives the same number. */
export function hash(x, y, z) {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Moves each corner of `geo` (in the prop's own frame, axis up its y) in or out from the axis by its hash. */
function jitter(geo, seed) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 1 + JITTER * (hash(x * 3.1 + seed, y * 3.1, z * 3.1 - seed) * 2 - 1);
    pos.setXYZ(i, x * k, y, z * k);
  }
  return geo;
}

/** A copy of the unit shape `key` (non-indexed, no uv or normals), built by `make` the first time it is asked for. */
const units = new Map();
function unit(key, make) {
  if (!units.has(key)) {
    let g = make();
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    units.set(key, g);
  }
  return units.get(key).clone();
}

/** A column: a tapered, jittered cylinder from its base up past its top sphere's centre, leaning if its kind does. */
function columnShape(p, seed) {
  const top = p.spheres.at(-1).radius, height = p.height + top * 0.5, rings = Math.max(2, Math.round(height / SEGMENT)), taper = top / p.size;
  const geo = jitter(unit(`column ${rings} ${taper.toFixed(3)}`, () => new THREE.CylinderGeometry(taper, 1, 1, SIDES, rings).translate(0, 0.5, 0)), seed)
    .scale(p.size, height, p.size);
  if (LEANING.has(p.kind)) {
    const pos = geo.attributes.position, lean = LEAN * p.size;
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + lean * (pos.getY(i) / height) ** 2);
  }
  return [geo.rotateY(-p.yaw).translate(p.x, p.y, p.z)];
}

/** An arch: a tube up one leg, over a half circle and down the other, as thick as its spheres. */
function archShape(p) {
  const r = p.spheres[0].radius, half = p.size, legTop = p.height - half;
  const dx = Math.cos(p.yaw), dz = Math.sin(p.yaw);
  const at = (along, up) => new THREE.Vector3(p.x + dx * along, p.y + up, p.z + dz * along);
  const points = [at(-half, 0), at(-half, legTop * 0.5)];
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI * (k / 12);
    points.push(at(-half * Math.cos(a), legTop + half * Math.sin(a)));
  }
  points.push(at(half, legTop * 0.5), at(half, 0));
  return [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), ARCH_SEGMENTS, r, ARCH_SIDES, false)];
}

/** A lump: a jittered, squashed icosahedron, its top at the prop's height. */
function lumpShape(p, seed) {
  return [jitter(unit('lump', () => new THREE.IcosahedronGeometry(1, 0)), seed).scale(p.size, p.height * 0.6, p.size).translate(0, p.height * 0.4, 0)
    .rotateY(-p.yaw).translate(p.x, p.y, p.z)];
}

/** A cone: a jittered six-sided spike. */
function coneShape(p, seed) {
  return [jitter(unit('cone', () => new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0)), seed).scale(p.size * 0.6, p.height, p.size * 0.6)
    .rotateY(-p.yaw).translate(p.x, p.y, p.z)];
}

/** A shrub: three thin stems fanned out from its base. */
function shrubShape(p, seed) {
  return [0, 1, 2].map((k) => jitter(unit('stem', () => new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0)), seed + k)
    .scale(p.size * 0.3, p.height, p.size * 0.3).rotateZ(SHRUB_TILT).rotateY(-p.yaw + (k * Math.PI * 2) / 3).translate(p.x, p.y, p.z));
}

/** Each shape's builder: the prop's geometries (a shrub's are its stems), placed in the world. */
const SHAPES = { column: columnShape, arch: archShape, lump: lumpShape, cone: coneShape, shrub: shrubShape };

/**
 * One chunk's `props` as a single flat-shaded geometry with position, normal and colour (null for none), in the
 * surface's `colors` ({ low, high, steep }): each corner's colour shaded a little by where it is.
 */
export function propsGeometry(props, colors) {
  if (props.length === 0) return null;
  const plant = colors.low.clone().lerp(PLANT, 0.5);
  const tones = { low: colors.low, high: colors.high, steep: colors.steep, plant };
  const c = new THREE.Color();
  const parts = props.flatMap((p) => SHAPES[p.shape](p, hash(p.x, p.y, p.z) * 100).map((g) => {
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    geo.computeVertexNormals();
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), tone = tones[TONE[p.kind] ?? 'steep'];
    for (let i = 0; i < pos.count; i++) {
      c.copy(tone).multiplyScalar(1 + SHADE * (hash(pos.getX(i), pos.getY(i), pos.getZ(i)) * 2 - 1));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  }));
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}
