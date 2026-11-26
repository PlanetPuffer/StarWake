// Props on screen: a chunk's props merged into one flat-shaded, vertex-coloured geometry, drawn with the ground's
// material. Each prop's shape is built from its own fields and placed as its spheres are (src/gen/formations.js), so
// the drawn shape follows what the sim meets. A small prop is jittered by a hash of where its corners fall; a big piece
// is roughened by a smooth noise field, so no piece reads as a clean cylinder, box or hoop. The same prop always looks
// the same.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { createNoise3D } from '../core/noise.js';
import { ARCH_LEG, BREAK, CONE_TOP, ROUGH } from '../gen/formations.js';
import { SMALL_JITTER } from '../gen/props.js';

// A small prop's corners move in or out from its axis by up to SMALL_JITTER of its size…
const SHADE = 0.06;          // …and each corner's colour is up to this share lighter or darker
const SEGMENT = 8;           // a big piece has a ring of corners at least this often up its height, and its surface
const ROUGH_SCALE = 7;       // moves in or out by up to ROUGH of its radius over features about this many units across
const CRISP = { basalt: 0.06, 'ruin wall': 0.05, 'ruin column': 0.04, 'tower stump': 0.04, 'tower block': 0.06 }; // kinds smoother than ROUGH: basalt and worked stone stay crisp
const ARCH_SEGMENTS = 40;    // an arch's tube runs in this many segments…
const ARCH_SIDES = 9;        // …each a ring of this many corners
export const BAND = 7;       // layered stone changes colour in bands this tall
const SHRUB_TILT = 0.35;     // a shrub's three stems lean out this far (radians)
const PLANT = new THREE.Color(0x4a5a2a); // a plant is its ground's low colour halfway to this muted green-brown…
const GROWTH = new THREE.Color(0x3e6a26); // …and growth most of the way to this fresher green
const STONE = new THREE.Color(0xcfc6b4); // worked stone is its ground's steep colour weathered toward this pale stone

/** Which of the ground's colours a kind of prop takes: rock the steep colour, ice the high one, plants a green, ruins worked stone. */
const TONE = {
  shard: 'high', blade: 'high', 'ice slab': 'high',
  shrub: 'plant', scrub: 'plant', moss: 'growth', fern: 'growth',
  'ruin wall': 'stone', 'ruin column': 'stone', 'tower stump': 'stone', 'tower block': 'stone',
  'reef head': 'low', 'cinder cone': 'low',
  stalk: 'high', frond: 'high', polyp: 'low', blister: 'low', // an alien world's growths: green stalks and fronds, violet flesh
};
/**
 * Per biome, how far its ruins' worked stone is overgrown: over GROWN_SHARE of it, in patches GROWN_PATCH across, the
 * stone gives way to the ground's high colour by this share (an alien world's living ground creeps over its ruins).
 */
export const OVERGROWN = { alien: 0.85 };
const GROWN_PATCH = 2.5;
const GROWN_SHARE = 0.55;
/** Kinds drawn in layers of stone: bands between the steep colour and the high one. */
const LAYERED = new Set(['hoodoo', 'great arch', 'sandstone slab']);

const noise = createNoise3D(createRng(0x70f5).fork('rough'));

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
    const k = 1 + SMALL_JITTER * (hash(x * 3.1 + seed, y * 3.1, z * 3.1 - seed) * 2 - 1);
    pos.setXYZ(i, x * k, y, z * k);
  }
  return geo;
}

/**
 * Roughens `geo` (in the piece's own frame): each corner moves away from (or toward) `centre(x, y, z)` (the nearest
 * point of the piece's core, written into the vector given) by up to `amount` of the noise field, sampled where the
 * corner is plus `seed`, so corners that share a place move together and faces stay joined.
 */
const _c = new THREE.Vector3(), _d = new THREE.Vector3();
function roughen(geo, amount, seed, centre) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    centre(x, y, z, _c);
    _d.set(x - _c.x, y - _c.y, z - _c.z);
    const len = _d.length();
    if (len < 1e-6) continue;
    const n = noise(x / ROUGH_SCALE + seed, y / ROUGH_SCALE, z / ROUGH_SCALE - seed);
    _d.multiplyScalar((amount * n) / len);
    pos.setXYZ(i, x + _d.x, y + _d.y, z + _d.z);
  }
  return geo;
}
/** The core of a piece standing up its own y axis. */
const axis = (x, y, z, out) => out.set(0, y, 0);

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

/** Places a geometry built in a piece's own frame: turned to its yaw, leant along its tilt, stood at its base. */
function stand(geo, p) {
  geo.rotateY(-p.yaw);
  const [tx, tz] = p.tilt ?? [0, 0];
  if (tx || tz) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + tx * pos.getY(i), pos.getY(i), pos.getZ(i) + tz * pos.getY(i));
  }
  return geo.translate(p.x, p.y, p.z);
}

const rough = (p) => (CRISP[p.kind] ?? ROUGH) * p.size;

/** A column: a tapered cylinder of its sides from its base to its height, rough, its top broken if it is. */
function columnShape(p, seed) {
  const top = p.spheres.at(-1).radius, height = p.height, rings = Math.max(2, Math.round(height / SEGMENT));
  const geo = unit(`column ${p.sides} ${rings} ${p.taper.toFixed(3)}`, () => new THREE.CylinderGeometry(p.taper, 1, 1, p.sides, rings).translate(0, 0.5, 0))
    .scale(p.size, height, p.size);
  if (p.broken) { // the top ring slants down across the piece
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > height - 1e-3) pos.setY(i, height - BREAK * top * (1 + pos.getX(i) / (top || 1)) * 0.5);
  }
  return [stand(roughen(geo, rough(p), seed, axis), p)];
}

/**
 * A slab: a thick rough board standing on its edge, the shape its row of spheres makes: as deep as one, rounded at
 * its ends, as wide as the row, and roughened out from the row's line.
 */
function slabShape(p, seed) {
  const r = p.depth / 2, half = p.size - r, along = Math.max(1, Math.round((2 * half) / SEGMENT));
  const outline = new THREE.Shape().moveTo(-half, -r);
  for (let k = 1; k <= along; k++) outline.lineTo(-half + (2 * half * k) / along, -r);
  outline.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  for (let k = 1; k <= along; k++) outline.lineTo(half - (2 * half * k) / along, r);
  outline.absarc(-half, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  const geo = new THREE.ExtrudeGeometry(outline, { depth: p.height, steps: Math.max(2, Math.round(p.height / SEGMENT)), bevelEnabled: false, curveSegments: 4 })
    .rotateX(-Math.PI / 2).toNonIndexed();
  const line = (x, y, z, out) => out.set(Math.max(-half, Math.min(half, x)), y, 0);
  return [stand(roughen(geo, (CRISP[p.kind] ?? ROUGH) * r, seed, line), p)];
}

/** A hoodoo: its tiers of rough rock up its axis, and a flat cap stone on top. */
function stackShape(p, seed) {
  let h = 0;
  return p.tiers.map(([r, th], k) => {
    const cap = k === p.tiers.length - 1;
    const geo = unit(`tier ${cap}`, () => new THREE.CylinderGeometry(cap ? 1 : 0.85, cap ? 0.9 : 1, 1, 9, 2).translate(0, 0.5, 0))
      .scale(r, th + (cap ? 0 : r * 0.3), r).translate(0, h, 0);
    h += th;
    return stand(roughen(geo, ROUGH * r, seed + k, axis), p);
  });
}

/** A cinder cone: a rough wide frustum with a small top for its crater. */
function coneShape(p, seed) {
  const geo = unit('cinder', () => new THREE.CylinderGeometry(CONE_TOP, 1, 1, 12, 4).translate(0, 0.5, 0)).scale(p.size, p.height, p.size);
  return [stand(roughen(geo, ROUGH * 0.5 * p.size, seed, axis), p)];
}

/** A great arch: a thick rough tube up one leg, over a half circle and down the other, as thick as its spheres. */
function archShape(p, seed) {
  const r = 2 * p.size * ARCH_LEG, half = p.size, legTop = p.height - half;
  const points = [new THREE.Vector3(-half, 0, 0), new THREE.Vector3(-half, legTop * 0.5, 0)];
  for (let k = 0; k <= 16; k++) {
    const a = Math.PI * (k / 16);
    points.push(new THREE.Vector3(-half * Math.cos(a), legTop + half * Math.sin(a), 0));
  }
  points.push(new THREE.Vector3(half, legTop * 0.5, 0), new THREE.Vector3(half, 0, 0));
  let geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), ARCH_SEGMENTS, r, ARCH_SIDES, false);
  geo = geo.toNonIndexed();
  /** The nearest point of the arch's centre line: a leg below its top, the half circle above. */
  const core = (x, y, z, out) => {
    if (y <= legTop) return out.set(Math.sign(x) * half, Math.max(0, y), 0);
    const a = Math.atan2(y - legTop, x);
    return out.set(Math.cos(a) * half, legTop + Math.sin(a) * half, 0);
  };
  return [stand(roughen(geo, ROUGH * r, seed, core), { ...p, tilt: null })];
}

/** A lump: a jittered, squashed icosahedron, its top at the prop's height. */
function lumpShape(p, seed) {
  return [jitter(unit('lump', () => new THREE.IcosahedronGeometry(1, 0)), seed).scale(p.size, p.height * 0.6, p.size).translate(0, p.height * 0.4, 0)
    .rotateY(-p.yaw).translate(p.x, p.y, p.z)];
}

/** A small cone: a jittered six-sided spike. */
function spikeShape(p, seed) {
  return [jitter(unit('cone', () => new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0)), seed).scale(p.size * 0.6, p.height, p.size * 0.6)
    .rotateY(-p.yaw).translate(p.x, p.y, p.z)];
}

/** A shrub: three thin stems fanned out from its base. */
function shrubShape(p, seed) {
  return [0, 1, 2].map((k) => jitter(unit('stem', () => new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0)), seed + k)
    .scale(p.size * 0.3, p.height, p.size * 0.3).rotateZ(SHRUB_TILT).rotateY(-p.yaw + (k * Math.PI * 2) / 3).translate(p.x, p.y, p.z));
}

/** Each shape's builder: the prop's geometries (a shrub's are its stems, a hoodoo's its tiers), placed in the world. */
const SHAPES = { column: columnShape, slab: slabShape, stack: stackShape, arch: archShape, lump: lumpShape, shrub: shrubShape };
const shapeOf = (p) => (p.shape === 'cone' ? (p.big ? coneShape : spikeShape) : SHAPES[p.shape]);

/**
 * One chunk's `props` as a single flat-shaded geometry with position, normal and colour (null for none), in the
 * surface's `colors` ({ low, high, steep }): each corner's colour shaded a little by where it is, and layered stone
 * banded by its height. `overgrown` (see OVERGROWN) patches its worked stone with the ground's high colour.
 */
export function propsGeometry(props, colors, { overgrown = 0 } = {}) {
  if (props.length === 0) return null;
  const plant = colors.low.clone().lerp(PLANT, 0.5), growth = colors.low.clone().lerp(GROWTH, 0.75);
  const tones = { low: colors.low, high: colors.high, steep: colors.steep, plant, growth, stone: colors.steep.clone().lerp(STONE, 0.45) };
  const c = new THREE.Color();
  const parts = props.flatMap((p) => {
    const seed = hash(p.x, p.y, p.z) * 100, layered = LAYERED.has(p.kind), toneOf = TONE[p.kind] ?? 'steep', tone = tones[toneOf];
    const grown = toneOf === 'stone' ? overgrown : 0;
    return shapeOf(p)(p, seed).map((g) => {
      const geo = g.index ? g.toNonIndexed() : g;
      if (geo.attributes.uv) geo.deleteAttribute('uv');
      geo.computeVertexNormals();
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        c.copy(tone);
        if (layered) c.lerp(colors.high, 0.6 * hash(Math.floor((y - p.y) / BAND), seed, 0.5));
        if (grown && hash(Math.floor(x / GROWN_PATCH), Math.floor(y / GROWN_PATCH), Math.floor(z / GROWN_PATCH) + seed) < GROWN_SHARE) c.lerp(colors.high, grown);
        c.multiplyScalar(1 + SHADE * (hash(x, y, z) * 2 - 1));
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    });
  });
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}
