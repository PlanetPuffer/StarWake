// The Hive-ark drawn (see gen/hiveplan.js): what capital.js draws of a design's own, for a living one. Its flesh is
// folded and lumped over the plan's cylinders, never past them by more than a few units, in a muted violet with dark
// creases; it swells round the old warship it grew on (see hivewreck.js) and creeps over it, roots its parts in dark
// sockets, and gapes at the bow in an uneven toothed mouth. Dim aqua veins run over it. It breathes, slowly (on the
// GPU), and its tendrils sway. Besides: its maw's breath in its finisher. Show only.
import * as THREE from 'three';
import { BREATH, columnState } from '../sim/finisher.js';
import { HEART } from '../gen/hiveplan.js';
import { ROLE_RADIUS } from '../gen/shipplan.js';
import { planHivePart } from '../gen/hiveparts.js';
import { createRng } from '../core/rng.js';
import { SEAT, createMount } from '../sim/boss.js';
import { partGeometries } from './ships.js';
import { SKIN_NORMAL, SKIN_PARS, cells, noise } from './flesh.js';
import { WINDOW_DROP, WINDOW_RUNS, bridgePieces, deckPieces, hash, painted } from './hivewreck.js';

/** How far out and in the flesh's surface goes from its solid's, as shares of its radius: the bulges and the creases. */
const BULGE = 0.028, CREASE = 0.032, FURROW = 0.05, DEEPEST = 0.06;
/** The size of its folds, and the muscle furrows' spacing along the ship. */
const CELL = 27, FURROW_EVERY = 56;
/** The flesh tapers over this at each of its ends, to the share of its radius its solid gives that end (`ends`, fore and aft). */
const END = 40;
/** Its breathing: how far the flesh rises and falls, and how fast. */
const BREATHE = 1.7, BREATHE_RATE = 0.8;
/** Its veins and glows are drawn at these shares of their colour: the lights' material burns them up again. */
const VEIN = 0.12, THROAT = 0.3, SPOT = 0.4;
/** The mouth's middle. */
const MOUTH_Y = -30;

/** The flesh of cylinder `spec` at `angle` round it and `z` along the ship: its radius there and what marks it. */
function fleshAt(spec, angle, z) {
  const [cx, , mid] = spec.center, from = mid - spec.half, to = mid + spec.half;
  const taper = Math.min(...[z - from, to - z].map((gap, end) => {
    const near = Math.min(1, Math.max(0, gap / END)), share = spec.ends[end];
    return share + (1 - share) * Math.sqrt(near * (2 - near));
  }));
  const around = Math.max(8, Math.round((Math.PI * 2 * spec.radius) / CELL)), turn = angle / (Math.PI * 2);
  const warp = noise(turn * 9, z / 47 + cx, 9) - 0.5;
  const fold = cells(turn * around + warp * 1.3, z / (CELL * 1.25) + cx * 0.31 + warp, around);
  const phase = Math.cos(((z + 26 * warp) / FURROW_EVERY) * Math.PI * 2), furrow = Math.max(0, phase) ** 10;
  const swell = Math.max(-DEEPEST, BULGE * fold.dome - CREASE * fold.crease - FURROW * furrow);
  return { radius: spec.radius * taper * (1 + swell), crease: Math.max(0.9 * fold.crease, furrow), band: 0.5 - 0.5 * phase, own: fold.own, turn };
}

/** A point on the flesh of `spec` at `angle` and `z`, `proud` off it. */
function onSkin(spec, angle, z, proud = 0) {
  const r = fleshAt(spec, angle, z).radius + proud;
  return new THREE.Vector3(spec.center[0] + Math.cos(angle) * r, spec.center[1] + Math.sin(angle) * r, z);
}

/** A cylinder of flesh: its side folded, its ends drawn in and closed. One geometry, in the ship's frame. */
export function fleshPieces(spec, sides, colors) {
  const [cx, cy, mid] = spec.center, length = 2 * spec.half, high = sides > 24;
  const step = high ? 5.5 : 12;
  const round = Math.max(16, Math.ceil((Math.PI * 2 * spec.radius) / step)), rows = Math.max(6, Math.round(length / step));
  const pos = [], col = [], idx = [];
  const skin = new THREE.Color(colors.flesh), deep = new THREE.Color(colors.fleshDeep), moss = new THREE.Color(colors.moss), bone = new THREE.Color(colors.bone), raw = new THREE.Color(colors.raw), c = new THREE.Color();
  for (let j = 0; j <= rows; j++) {
    const z = mid - spec.half + (length * j) / rows;
    for (let k = 0; k < round; k++) {
      const angle = (k / round) * Math.PI * 2, at = fleshAt(spec, angle, z);
      const x = cx + Math.cos(angle) * at.radius, y = cy + Math.sin(angle) * at.radius;
      pos.push(x, y, z);
      // Each segment of muscle pale on its crown, so its length is read from far off; the folds on it each their own.
      c.copy(skin).multiplyScalar(0.88 + 0.22 * at.own).lerp(bone, 0.45 * THREE.MathUtils.smoothstep(at.band, 0.55, 1));
      const bruise = noise(at.turn * 7, z / 90 + cx * 0.1, 7);
      c.lerp(moss, 0.7 * THREE.MathUtils.smoothstep(bruise, 0.55, 0.75));
      // Raw and red where it closes on the old hull.
      const hull = Math.max(Math.abs(x) - 50, y - 90, -20 - y);
      c.lerp(raw, 0.85 * (1 - THREE.MathUtils.smoothstep(hull, 0, 26)) * (z > -368 ? 1 : 0));
      c.lerp(deep, 0.78 * at.crease);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < rows; j++) for (let k = 0; k < round; k++) {
    const a = j * round + k, a1 = j * round + ((k + 1) % round), b = a + round, b1 = a1 + round;
    idx.push(a, a1, b, a1, b1, b);
  }
  for (const [j, z, way] of [[0, mid - spec.half, -1], [rows, mid + spec.half, 1]]) {
    const centre = pos.length / 3, first = j * round;
    pos.push(cx, cy, z + way * 6);
    col.push(deep.r, deep.g, deep.b);
    for (let k = 0; k < round; k++) idx.push(centre, first + ((way > 0 ? k : k + 1) % round), first + ((way > 0 ? k + 1 : k) % round));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return [g];
}

/**
 * The mouth's lips, as (how far out from its middle, how far along from the ring's, what paint): from behind, over the
 * outer lip, in over the wet edge and down into its folds. All within the ring it collides as.
 */
const LIP = [[68, 19, 'skin'], [78, 8, 'skin'], [79, -4, 'own'], [73, -14, 'skin'], [65, -19, 'wet'], [57, -18, 'wet'], [50, -11, 'deep'], [52, -5, 'wet'], [45, 0, 'deep'], [43, 8, 'wet'], [47, 12, 'deep'], [42, 18, 'deep']];
/** Its gullet, behind the lips down to the throat: as LIP, along from the maw's slot. */
const GULLET = [[45, -386, 'deep'], [39, -381, 'wet'], [41, -376, 'deep'], [33, -371, 'wet'], [34, -367, 'deep'], [26, -361, 'deep']];

/**
 * A surface turned through `rings` ([r, z, paint]) round the axis through `(x0, y0)`, its z from `z0`, pleated: `pleat`
 * the depth of its folds; `ragged`: its front lip pushed in and out too.
 */
function turned(rings, [x0, y0, z0], segments, pleat, colors, ragged = false) {
  const paint = { skin: new THREE.Color(colors.flesh), own: new THREE.Color(colors.flesh).multiplyScalar(0.8), wet: new THREE.Color(colors.lip), deep: new THREE.Color(colors.throat) };
  const pos = [], col = [], idx = [], c = new THREE.Color();
  rings.forEach(([r, z, name], j) => {
    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      // Uneven lobes round it, and pleats drawn in between them.
      const lobe = noise((k / segments) * 7, 3, 7) - 0.5, heavy = noise((k / segments) * 5, 8, 5);
      const groove = Math.abs(Math.sin(a * 5.5 + 9 * noise((k / segments) * 9, j * 0.17, 9))) ** 0.35;
      const out = Math.min(82, r + pleat * (groove - 0.8) * (0.4 + 1.2 * heavy) * (r > 55 ? 1 : 0.6) + (r > 46 ? 10 * lobe : 0));
      pos.push(x0 + Math.cos(a) * out, y0 + Math.sin(a) * out, z0 + z + (ragged && z < -6 ? 9 * lobe : 0));
      c.copy(paint[name]).multiplyScalar(0.55 + 0.45 * groove);
      col.push(c.r, c.g, c.b);
    }
  });
  for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < segments; k++) {
    const a = j * segments + k, a1 = j * segments + ((k + 1) % segments), b = a + segments, b1 = a1 + segments;
    idx.push(a, b, a1, a1, b, b1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The maw's ring, drawn as a mouth's lips: its teeth are its growth's (see HIVE_DETAIL.growth). */
export const lipsPieces = ({ center }, sides, colors) => [turned(LIP, center, sides > 24 ? 112 : 48, 6, colors, true)];

const flesh = (plan) => plan.solids.filter((s) => s.part === 'flesh');

/** A tube through `points`, thick `from` to `to`, in `color`. */
function cord(points, from, to, color, sides = 5, segments = points.length * 3) {
  const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, segments, 1, sides);
  const pos = g.attributes.position, at = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (sides + 1)) / segments;
    curve.getPointAt(t, at);
    const girth = (from + (to - from) * t) * (1 + 0.25 * Math.sin(t * points.length * 9));
    pos.setXYZ(i, at.x + (pos.getX(i) - at.x) * girth, at.y + (pos.getY(i) - at.y) * girth, at.z + (pos.getZ(i) - at.z) * girth);
  }
  return painted(g, color);
}

const UP = new THREE.Vector3(0, 1, 0);

/** A tooth from `base` toward `way`, `long`, curving back into the mouth: ivory, brown at its root. */
function tooth(base, way, long, girth, colors) {
  const g = new THREE.ConeGeometry(girth, long, 7, 5).translate(0, long / 2, 0);
  const pos = g.attributes.position;
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize()));
  const color = new Float32Array(3 * pos.count), root = new THREE.Color(colors.root), tip = new THREE.Color(colors.bone), c = new THREE.Color(), at = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    at.fromBufferAttribute(pos, i);
    const t = Math.min(1, Math.max(0, at.dot(way) / way.length() / long));
    pos.setZ(i, at.z + long * 0.28 * t * t); // its point hooked back down the throat
    c.copy(root).lerp(tip, Math.min(1, t * 1.8)).toArray(color, 3 * i);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g.translate(base.x, base.y, base.z);
}

/** Its teeth: two rows, uneven in length, place and lean, none past its ring's face by more than a few units. */
function teeth(mouth, high, colors) {
  const out = [], row = (n, r, z, short, long, girth, seed) => {
    for (let k = 0; k < n; k++) {
      if (noise(k / 2.3, seed, 1000) < 0.3 || hash(k, seed) < 0.1) continue; // gaps where they broke out
      // Crowded and askew, a few far longer than the rest.
      const a = ((k + 1.3 * (hash(k, seed + 1) - 0.5)) / n) * Math.PI * 2, length = short + (long - short) * hash(k, seed + 2) ** 3;
      const lean = (hash(k, seed + 3) - 0.5) * 0.6;
      const deep = r + 9 * (hash(k, seed + 5) - 0.5);
      const base = new THREE.Vector3(Math.cos(a) * deep, MOUTH_Y + Math.sin(a) * deep, z + 5 * (hash(k, seed + 4) - 0.5));
      const way = new THREE.Vector3(-Math.cos(a) * 0.85 - Math.sin(a) * lean, -Math.sin(a) * 0.85 + Math.cos(a) * lean, -0.45);
      out.push(tooth(base, way, length, girth * (0.55 + 0.45 * (length / long)), colors));
    }
  };
  row(high ? 31 : 18, mouth.inner + 17, mouth.center[2] - 15, 6, 27, 4.2, 71);
  row(high ? 23 : 0, mouth.inner + 6, mouth.center[2] - 3, 3, 13, 2.4, 83);
  return out;
}

/** The dark sockets its parts are rooted in, a thick uneven collar round each: they stand out pale against it. */
function sockets(plan, color) {
  const role = { pd: 'pdturret', pdturret: 'pdturret', bay: 'bay', emitter: 'emitter', firenode: 'firenode' }, out = [];
  for (const m of plan.partMounts) {
    if (!role[m.kind]) continue;
    const size = ROLE_RADIUS[role[m.kind]][0], n = new THREE.Vector3(...m.normal);
    const g = new THREE.TorusGeometry(size * 1.06, size * 0.22, 6, 20);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lump = 1 + 0.55 * (noise((Math.atan2(pos.getY(i), pos.getX(i)) / (Math.PI * 2)) * 9, size + m.pos[2], 9) - 0.5);
      pos.setXYZ(i, pos.getX(i) * lump, pos.getY(i) * lump, pos.getZ(i));
    }
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
    g.translate(m.pos[0] - n.x * size * 0.1, m.pos[1] - n.y * size * 0.1, m.pos[2] - n.z * size * 0.1);
    g.computeVertexNormals();
    out.push(painted(g, color));
  }
  return out;
}

/** What has crept over the old hull: a swollen raw seam along each flank, veined cords over its back, and sinews at its neck. */
function creepers(plan, high, colors) {
  const hull = plan.solids.find((s) => s.part === 'oldhull'), [, cy] = hull.center, [hx, hy, hz] = hull.half, top = cy + hy, out = [];
  const front = hull.center[2] - hz;
  for (const side of [1, -1]) {
    const seam = [];
    for (let z = front + 42; z <= 380; z += 24) seam.push(new THREE.Vector3(side * (hx - 1 + 2 * hash(z, side)), 72 + 9 * noise(z / 50, side + 4, 1000), z));
    out.push(cord(seam, 4.5, 3.5, colors.raw, high ? 9 : 5, high ? seam.length * 5 : seam.length * 2));
  }
  const n = high ? 22 : 10;
  for (let k = 0; k < n; k++) {
    const side = k % 2 ? 1 : -1, z = front + 16 + (2 * hz - 40) * ((k + hash(k, 90)) / n);
    const far = 0.15 + 0.85 * hash(k, 91) ** 1.4, drift = (hash(k, 92) - 0.5) * 90; // how far across the back it has got
    const points = [
      new THREE.Vector3(side * hx, 66, z),
      new THREE.Vector3(side * (hx + 0.5), top - 4, z + drift * 0.2),
      new THREE.Vector3(side * (hx - 6), top + 1.5, z + drift * 0.45),
      new THREE.Vector3(side * hx * (1 - far), top + 1, z + drift * 0.75),
      new THREE.Vector3(side * hx * (1 - far * 1.3), top + 0.5, z + drift),
    ];
    out.push(cord(points, 2.4 + 2 * hash(k, 93), 0.4, k % 3 ? colors.flesh : colors.raw, high ? 6 : 4));
  }
  for (let k = 0; k < (high ? 20 : 8); k++) { // mats of it spreading on the back, none standing over a step
    const g = new THREE.SphereGeometry(1, 14, 8), pos = g.attributes.position, wide = 5 + 9 * hash(k, 101);
    for (let i = 0; i < pos.count; i++) {
      const lump = 0.35 + 1.3 * noise(pos.getX(i) * 2.6 + k, pos.getZ(i) * 2.6, 1000);
      pos.setXYZ(i, pos.getX(i) * wide * lump, pos.getY(i) * 1.8 * lump, pos.getZ(i) * wide * 1.5 * lump);
    }
    g.computeVertexNormals();
    const x = (k % 2 ? 1 : -1) * (hx - 14 - 26 * hash(k, 102) ** 2);
    out.push(painted(g.translate(x, top, front + 30 + (2 * hz - 60) * hash(k, 103)), k % 4 ? colors.socket : colors.raw));
  }
  const lips = plan.solids.find((s) => s.part === 'lips');
  for (let k = 0; k < (high ? 16 : 8); k++) {
    const a = (k / (high ? 16 : 8)) * Math.PI * 2 + 0.4 * hash(k, 95), twist = (hash(k, 96) - 0.5) * 0.7;
    const at = (r, turn, z) => new THREE.Vector3(Math.cos(a + turn) * r, MOUTH_Y + Math.sin(a + turn) * r, z);
    out.push(cord([at(70, 0, lips.center[2] + 14), at(62 + 6 * hash(k, 97), twist, -374), at(76, twist * 1.6, -350)], 4.5, 3.5, k % 4 ? colors.flesh : colors.raw, 6));
  }
  return out;
}

/** Rows of horny thorns and clusters of small blisters over the broad flesh: the small things its size is read by. */
function thorns(plan, high, colors) {
  const out = [], way = new THREE.Vector3(), turn = new THREE.Quaternion();
  flesh(plan).forEach((spec, f) => {
    const outer = spec.center[0] !== 0 ? (spec.center[0] > 0 ? 0 : Math.PI) : null;
    const rows = outer === null ? [0.62, 2.52, 3.95, 5.47] : [outer + 0.75, outer - 0.75];
    const from = spec.center[2] - spec.half + 26, to = spec.center[2] + spec.half - 26;
    rows.forEach((angle, row) => {
      for (let z = from; z < to; z += high ? 17 : 34) {
        const k = f * 101 + row * 37 + Math.round(z);
        if (noise(z / 80, row + f * 5, 1000) < 0.42) continue; // in runs, not end to end
        const a = angle + 0.09 * (hash(k, 1) - 0.5), long = 4.5 + 3 * hash(k, 2);
        way.set(Math.cos(a), Math.sin(a), 0.75).normalize(); // raked aft
        const g = new THREE.ConeGeometry(1.5 + 1.2 * hash(k, 3), long, 5).translate(0, long * 0.3, 0);
        g.applyQuaternion(turn.setFromUnitVectors(UP, way));
        const p = onSkin(spec, a, z, -1);
        out.push(painted(g.translate(p.x, p.y, p.z), colors.horn));
      }
    });
    for (let k = 0; k < (high ? 14 : 5); k++) {
      const z = from + (to - from) * hash(k, f + 20), a = outer === null ? Math.PI * 2 * hash(k, f + 21) : outer + 2 * (hash(k, f + 21) - 0.5);
      for (let n = 0; n < (high ? 5 : 3); n++) {
        const r = 1.6 + 2.6 * hash(k * 7 + n, 22), p = onSkin(spec, a + 0.09 * (hash(n, k) - 0.5), z + 13 * (hash(k, n + 23) - 0.5), r * 0.2);
        out.push(painted(new THREE.IcosahedronGeometry(r, 1).translate(p.x, p.y, p.z), n % 3 ? colors.blister : colors.raw));
      }
    }
  });
  return out;
}

/** The veins: a few wandering along each of the broad cylinders of flesh. */
function veins(plan, high) {
  const out = [], color = new THREE.Color(plan.colors.vein).multiplyScalar(VEIN), step = high ? 7 : 16;
  flesh(plan).forEach((spec, f) => {
    if (spec.radius < 90) return;
    for (let v = 0; v < 5; v++) {
      const points = [], base = (v / 5) * Math.PI * 2 + hash(f, v);
      for (let z = spec.center[2] - spec.half + 30; z <= spec.center[2] + spec.half - 30; z += step) {
        points.push(onSkin(spec, base + 0.5 * (noise(z / 40, f * 7 + v, 1000) - 0.5) * 2, z, 0.7));
      }
      if (points.length > 2) out.push(cord(points, 0.7, 0.35, color, 4, points.length * (high ? 2 : 1)));
    }
  });
  return out;
}


/** Its grown parts' seeds, so the ark beside you looks alike every time (a raid's takes its own draws: see the sim). */
const GROWN_SEED = 0x61726b;
const GROWN_GLOW = 0.6; // its grown parts' lights, of their colour

/**
 * The ark without its parts (your capital: nothing on it breaks, see sim/hivehome.js) still wears them: its sacs,
 * spitters, bladders, glands and knots where the raid's stand, at rest in its hull's own geometry, so they cost no draw.
 * `{ hull, lights }`, painted geometries in the ship's frame; spitter `i`'s head and gullet are coded `code(i)` for the
 * hull's shader to turn (see pointguns.js).
 */
function grown(plan, code) {
  const rng = createRng(GROWN_SEED), hull = [], lights = [];
  const paint = plan.partColors, matrix = new THREE.Matrix4(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let spitter = 0;
  for (const spec of plan.partMounts) {
    const part = planHivePart(rng.fork(`${spec.kind} ${hull.length}`), spec.kind);
    const mount = createMount(null, spec);
    at.copy(mount.offset).addScaledVector(mount.normal, part.radius * SEAT[spec.kind]);
    matrix.compose(at, mount.rest, one);
    const turns = spec.kind === 'pdturret' ? code(spitter++) : 0;
    for (const p of part.parts) {
      const color = p.material === 'chitin' ? paint.horn : paint[p.material] ?? paint.body;
      const lit = p.material === 'glow' && p.pivot === undefined;
      for (const g of partGeometries(p)) {
        g.applyMatrix4(matrix);
        const piece = painted(g, lit ? new THREE.Color(color).multiplyScalar(GROWN_GLOW) : color);
        if (lit) lights.push(piece);
        else {
          if (turns && p.pivot !== undefined) piece.setAttribute('aGun', new THREE.BufferAttribute(new Float32Array(piece.attributes.position.count).fill(turns), 1));
          hull.push(piece);
        }
      }
    }
  }
  return { hull, lights };
}
export const HIVE_DETAIL = {
  grown,
  markings: () => [], // its old paint is its plates' own (see hivewreck.js)

  /** The old warship's back and bridge. */
  structure(plan, quality, sides, colors) {
    const bridge = bridgePieces(plan.solids.find((s) => s.part === 'bridge'), colors);
    return [...deckPieces(plan.solids.find((s) => s.part === 'oldhull'), colors), ...bridge.pieces];
  },

  /** What grows on it besides its cylinders and lips: gullet, teeth, sockets, creepers, thorns and blisters. */
  growth(plan, quality, colors) {
    const high = quality === 'high', lips = plan.solids.find((s) => s.part === 'lips');
    return [
      turned(GULLET, [0, MOUTH_Y, 0], high ? 64 : 32, 4, colors),
      ...teeth(lips, high, colors),
      ...sockets(plan, colors.socket),
      ...creepers(plan, high, colors),
      ...thorns(plan, high, colors),
    ];
  },

  /** Its veins, the glow down its throat, a few lit windows on its bridge and a few glowing spots along its flanks. */
  lights(plan, sides, colors) {
    const out = veins(plan, sides > 24);
    const glow = (share) => new THREE.Color(colors.vein).multiplyScalar(share);
    out.push(painted(new THREE.RingGeometry(10, 26, sides).rotateY(Math.PI).translate(HEART[0], HEART[1], -361), glow(THROAT)));
    out.push(painted(new THREE.TorusGeometry(34, 1.2, 6, sides).translate(HEART[0], HEART[1], -370), glow(THROAT)));
    for (const spec of flesh(plan).filter((s) => s.center[0] !== 0)) {
      const side = Math.sign(spec.center[0]), angle = side > 0 ? 0.55 : Math.PI - 0.55;
      for (const z of [-150, 0, 150]) out.push(painted(new THREE.SphereGeometry(2.2, 8, 6).translate(...onSkin(spec, angle, z, -0.8).toArray()), glow(SPOT)));
    }
    for (const g of bridgePieces(plan.solids.find((s) => s.part === 'bridge'), colors).lit) {
      const a = g.attributes.color;
      for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * 0.3, a.getY(i) * 0.24, a.getZ(i) * 0.15);
      out.push(g);
    }
    return out;
  },

  /** A marker each on its snapped mast and its stern. */
  lamps(plan) {
    const hull = plan.solids.find((s) => s.part === 'oldhull');
    const { mast } = bridgePieces(plan.solids.find((s) => s.part === 'bridge'), plan.colors);
    return [mast.toArray(), [0, hull.center[1] + hull.half[1] + 2, hull.center[2] + hull.half[2] - 3]];
  },

  /** Its old windows, along the upper flanks of the old hull (see capitallife.js). */
  windows(plan, flat) {
    const hull = plan.solids.find((s) => s.part === 'oldhull'), y = hull.center[1] + hull.half[1] - WINDOW_DROP;
    for (const side of [1, -1]) for (const [z, length] of WINDOW_RUNS) flat(side * (hull.half[0] + 0.3), y, z, side, 0, length, 1, true);
  },
};

// --- What moves ------------------------------------------------------------------------------------------------------

/**
 * The breath: each point moved in and out from the ship's length, a slow swell running down it. One piece of shader for
 * the flesh and for what lies on it, so a vein never sinks under its skin.
 */
const BREATH_VERTEX = `#include <begin_vertex>
  {
    vec2 off = transformed.xy - vec2( 0.0, ${MOUTH_Y.toFixed(1)} );
    float out_ = length( off );
    transformed.xy += off / max( out_, 1.0 ) * ${BREATHE.toFixed(2)} * sin( uBreathe * ${BREATHE_RATE.toFixed(2)} - transformed.z * 0.013 ) * smoothstep( 45.0, 75.0, out_ );
  }`;

/** Add the breath (its time in `uniform`) to a material's `shader`. */
function breathe(shader, uniform) {
  shader.uniforms.uBreathe = uniform;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uBreathe;')
    .replace('#include <begin_vertex>', BREATH_VERTEX);
}

const SKIN_COLOR = `
  {
    float near = 1.0 - smoothstep( 0.35, 1.3, length( fwidth( vShipAt ) ) );
    float broad = hiveNoise( vShipAt * 0.11 ), fine = hiveNoise( vShipAt * 0.42 );
    float pore = smoothstep( 0.7, 0.9, hiveNoise( vShipAt * 0.8 + broad * 3.0 ) ) * smoothstep( 0.4, 0.7, broad );
    diffuseColor.rgb *= ( 0.8 + 0.4 * broad ) * mix( 1.0, ( 0.82 + 0.36 * fine ) * ( 1.0 - 0.28 * pore ), near );
    hiveRidge = ( 0.34 * fine - 0.25 * pore ) * near;
  }`;
/** Wet round the mouth and down it: glossy there, leathery elsewhere. */
const WET = `#include <roughnessmap_fragment>
  roughnessFactor = 0.78;
  roughnessFactor = mix( roughnessFactor, 0.45, ( 1.0 - smoothstep( -395.0, -362.0, vShipAt.z ) ) * ( 1.0 - smoothstep( 66.0, 80.0, length( vShipAt.xy - vec2( 0.0, ${MOUTH_Y.toFixed(1)} ) ) ) ) );`;

/**
 * The flesh's material over `material` (a painted hull's, see capital.js, which dulls a dead section): breathing, and at
 * high quality its skin's fine grain.
 */
export function fleshMaterial(material, uniform, quality) {
  const paint = material.onBeforeCompile, fine = quality === 'high';
  material.onBeforeCompile = function hiveFlesh(shader) {
    paint.call(this, shader);
    breathe(shader, uniform);
    // The mouth still works when every section is down (its finisher): it keeps most of its colour.
    shader.fragmentShader = shader.fragmentShader.replace('float dead = sectionDead( vShipAt.z );', 'float dead = sectionDead( vShipAt.z ) * mix( 0.3, 1.0, smoothstep( -385.0, -355.0, vShipAt.z ) );');
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', WET);
    if (!fine) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nfloat hiveRidge = 0.0;\n${SKIN_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${SKIN_COLOR}`)
      .replace('#include <normal_fragment_maps>', SKIN_NORMAL);
  };
  material.customProgramCacheKey = () => `hiveflesh-${quality}`;
  return material;
}

/** The lights' material (see capitallife.js sectionLit) breathing with the flesh its veins lie on. */
export function breathing(material, uniform) {
  const lit = material.onBeforeCompile;
  material.onBeforeCompile = function hiveLights(shader) {
    lit.call(this, shader);
    breathe(shader, uniform);
  };
  material.customProgramCacheKey = () => 'hivelights';
  return material;
}

/** Long tendrils trail aft and short ones hang under its belly: how many, how long (from and to), how thick, how far their tips sway. */
const TRAILING = { high: 15, low: 8, long: [90, 200], girth: 6.5, sway: 16 };
const HANGING = { high: 34, low: 10, long: [20, 48], girth: 2.6, sway: 7 };

/** Its tendrils, one mesh of its own, swaying from their roots out (on the GPU): `uniforms.uSway` its time. */
export function buildTendrils(plan, quality) {
  const violet = new THREE.Color(plan.colors.flesh), dark = new THREE.Color(plan.colors.lip), high = quality === 'high';
  const pieces = [], round = 5;
  const add = (curve, segments, girth, sway, phase, color) => {
    const g = new THREE.TubeGeometry(curve, segments, 1, round);
    const pos = g.attributes.position, along = new Float32Array(3 * pos.count), at = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.floor(i / (round + 1)) / segments;
      curve.getPointAt(t, at);
      const wide = girth * (1 - t) * (1 + 0.3 * Math.sin(t * 40 + phase)) + 0.6;
      pos.setXYZ(i, at.x + (pos.getX(i) - at.x) * wide, at.y + (pos.getY(i) - at.y) * wide, at.z + (pos.getZ(i) - at.z) * wide);
      along.set([t, phase, sway], 3 * i);
    }
    g.setAttribute('aAlong', new THREE.BufferAttribute(along, 3));
    pieces.push(painted(g, color));
  };
  const length = ({ long }, k, seed) => long[0] + (long[1] - long[0]) * hash(k, seed);
  const n = high ? TRAILING.high : TRAILING.low;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + hash(k, 20) * 0.5, r = 24 + 44 * hash(k, 21), long = length(TRAILING, k, 22);
    const from = new THREE.Vector3(Math.cos(a) * r, -10 + Math.sin(a) * r, 385);
    const points = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(from.x * (1 + 0.3 * t), from.y - 30 * t * t, from.z + long * t));
    add(new THREE.CatmullRomCurve3(points), high ? 22 : 10, TRAILING.girth, TRAILING.sway, k * 1.7, k % 2 ? violet : dark);
  }
  const belly = flesh(plan).filter((s) => s.center[0] === 0 && s.radius >= 90), m = high ? HANGING.high : HANGING.low;
  for (let k = 0; k < m; k++) {
    const spec = belly[k % belly.length], z = spec.center[2] + (hash(k, 25) - 0.5) * 2 * (spec.half - 30);
    const from = onSkin(spec, -Math.PI / 2 + (hash(k, 26) - 0.5) * 1.7, z, -2), long = length(HANGING, k, 27);
    const points = [0, 0.35, 0.7, 1].map((t) => new THREE.Vector3(from.x * (1 + 0.12 * t), from.y - long * t, from.z + long * 0.5 * t * t));
    add(new THREE.CatmullRomCurve3(points), high ? 9 : 5, HANGING.girth, HANGING.sway, k * 2.3, k % 3 ? dark : violet);
  }
  return pieces;
}

/** The tendrils' material: the flesh's, swayed from `uSway`, its time. */
export function tendrilMaterial(uSway = { value: 0 }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, emissive: new THREE.Color(0x34222e) });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSway = uSway;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aAlong;\nuniform float uSway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float swung = aAlong.x * aAlong.x * aAlong.z;
  transformed.x += swung * sin( uSway * 0.55 + aAlong.y - aAlong.x * 3.0 );
  transformed.y += swung * 0.4 * sin( uSway * 0.43 + aAlong.y * 1.9 - aAlong.x * 2.4 );
  transformed.z += swung * 0.3 * sin( uSway * 0.31 + aAlong.y * 2.7 );`);
  };
  return material;
}

/** The maw's breath, seen: a cone of murk out of its mouth, faint as it gathers. `set(time)` by the finisher's clock (null: none). */
export function createBreath(color) {
  const geometry = new THREE.CylinderGeometry(BREATH.radius * 0.55, BREATH.radius, BREATH.long, 20, 1, true).rotateX(Math.PI / 2);
  geometry.translate(HEART[0], HEART[1], BREATH.lips - BREATH.long / 2);
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); // its near side only: from inside it, nothing
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'breath';
  mesh.visible = false;
  return {
    mesh,
    set(time) {
      const state = time === null ? null : columnState(0, time);
      mesh.visible = state !== null;
      material.opacity = state === 'fire' ? 0.11 : state === 'glow' ? 0.03 : 0;
    },
  };
}
