// What breaks the lava country's plain up (see lava.js), two or three of four kinds by seed: ridges where the crust was pushed and its slabs
// stand tilted, heaps of cinder, tubes the lava ran out of with their roofs fallen in, and flows of dark glass, which are paint alone
// (`uGlass` in lavapaint.js). All of it is lower than TOP: nothing in the sim stops at it, and nothing here changes the land.
import * as THREE from 'three';
import { strewn } from './lavaland.js';

const TOP = 5.8, TAU = Math.PI * 2, NEAR = 130, FAR = 1500; // how high, and how near and far from the start
const RIDGES = [11, 16], HEAPS = [12, 18], TUBES = [3, 4], GLASS = [0.022, 0.034]; // how many of each, and how wide the glass runs (of the noise it winds through)
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** What the plain of `region` has, by seed: `{ slabs, heaps, tubes, glass }`, each true or false. */
function kindsOf(region, r) {
  const left = ['slabs', 'heaps', 'tubes', 'glass'], has = {};
  for (let many = region === 'rivers' || region === 'vents' ? 3 : 2; many > 0; many--) has[left.splice(r.int(0, left.length - 1), 1)[0]] = true;
  return has;
}

/** A way of `many` points `step` apart over open level ground, bending as it goes, or null where there is none to be had. */
function wayOver(open, r, many, step, bend) {
  for (let tries = 0; tries < 60; tries++) {
    const a = r.range(0, TAU), d = NEAR + (FAR - NEAR) * r.next() ** 1.5, out = [];
    let x = Math.sin(a) * d, z = Math.cos(a) * d, turn = r.range(0, TAU), by = 0;
    for (let k = 0; k < many; k++) {
      if (!open(x, z) || Math.hypot(x, z) < NEAR * 0.6) break;
      out.push([x, z, turn]);
      by = by * 0.8 + r.range(-bend, bend); turn += by; x += Math.sin(turn) * step; z += Math.cos(turn) * step;
    }
    if (out.length > many * 0.6) return out;
  }
  return null;
}

/** A plate of broken crust, its edge of six uneven corners, radius 1 and half as thick as it is high: flat faces, y from 0 to -1. */
function slab(r) {
  const at = Array.from({ length: 6 }, (_, k) => { const a = (k + r.range(-0.3, 0.3)) / 6 * TAU, d = r.range(0.68, 1); return [Math.sin(a) * d, Math.cos(a) * d]; }), out = [];
  for (let k = 0; k < 6; k++) { const [a, b] = at[k], [c, d] = at[(k + 1) % 6], e = 0.9; out.push(0, 0, 0, a, 0, b, c, 0, d, a, 0, b, a * e, -1, b * e, c * e, -1, d * e, a, 0, b, c * e, -1, d * e, c, 0, d, 0, -1, 0, c * e, -1, d * e, a * e, -1, b * e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeVertexNormals();
  return g;
}

/** Ridges: two rows of slabs leaning up against each other along a way, thrown about. */
function* ridges(open, drawnAt, r, material) {
  const by = [[], []], turn = new THREE.Quaternion(), tip = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(0, 0, 1);
  for (let n = r.int(...RIDGES); n > 0; n--) {
    const big = r.range(0.75, 1.15), way = wayOver(open, r, r.int(14, 34), 9 * big, 0.12);
    yield;
    for (const [k, [x, z, yaw]] of (way ?? []).entries()) for (const e of [-1, 1]) {
      const end = ease(0, 4, k) * ease(0, 4, way.length - 1 - k);
      if (r.next() > 0.6 + 0.35 * end) continue;
      const wide = r.range(6, 10.5) * big, lean = e * r.range(0.12, 0.5) * (0.4 + 0.6 * end), out = e * wide * r.range(0.62, 0.95), px = x + Math.cos(yaw) * out, pz = z - Math.sin(yaw) * out;
      if (!open(px, pz)) continue;
      const high = Math.min(TOP - wide * Math.sin(Math.abs(lean)), 0.4 + wide * Math.sin(Math.abs(lean)) * 0.8);
      turn.setFromAxisAngle(UP, yaw + r.range(-0.35, 0.35)).multiply(tip.setFromAxisAngle(ACROSS, -lean)).multiply(tip.setFromAxisAngle(UP, r.range(0, TAU)));
      by[r.int(0, 1)].push([px, pz, new THREE.Matrix4().compose(new THREE.Vector3(px, drawnAt(px, pz) + high, pz), turn, new THREE.Vector3(wide, r.range(1.6, 2.8), wide * r.range(0.75, 1)))]);
    }
  }
  const out = []; for (const list of by) out.push(...yield* strewn(slab(r), list, material));
  return out;
}

/** What is painted as the land is, gathered in one mesh: points with their own `aOn` (loose cinders, how rusty, how hot, and of a tube how near its broken roof: see LAND), faces by their numbers. */
function gathered() {
  const position = [], on = [], index = [];
  return {
    get count() { return position.length / 3; },
    point(x, y, z, a, b, c, d = 0) { position.push(x, y, z); on.push(a, b, c, d); },
    face(a, b, c, d) { index.push(a, b, c, c, b, d); },
    mesh(material) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals();
      return new THREE.Mesh(g, material);
    },
  };
}

/** Small steep cones of loose scoria, a few thrown up together, each with a dent or a mouth still hot at its top. What has rolled off them, [x, z, matrix] each, is returned for the scree. */
function heaps(into, open, drawnAt, r) {
  const SIDES = 36, RINGS = 13, loose = [], turn = new THREE.Quaternion(), way = new THREE.Euler();
  for (let n = r.int(...HEAPS); n > 0; n--) {
    for (const [cx, cz] of wayOver(open, r, r.int(1, 4), 19, 0.9) ?? []) {
      const high = TOP * r.range(0.62, 1), size = high * r.range(1.45, 1.75), mouth = r.range(0.16, 0.27), hot = r.next() < 0.35 ? 1 : 0, rust = r.next() ** 2, base = into.count, uneven = [r.range(0, TAU), r.range(0, TAU)], low = r.range(0, TAU);
      for (let k = 0; k <= RINGS; k++) for (let i = 0; i < SIDES; i++) {
        const q = k / RINGS, a = i / SIDES * TAU, rough = q > 0 && q < 1 ? r.range(-1, 1) : 0, d = q * size * (1 + 0.11 * Math.sin(2 * a + uneven[0]) + 0.08 * Math.sin(5 * a + uneven[1]) + 0.03 * rough), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
        const lip = 1 - 0.2 * Math.max(0, Math.cos(a - low)) ** 3, up = q < mouth ? lip - 0.34 * ease(mouth, 0.3 * mouth, q) : lip * (0.72 * (1 - q) / (1 - mouth) + 0.28 * ((1 - q) / (1 - mouth)) ** 2.4);
        const y = drawnAt(x, z) - 0.8 * ease(0.85, 1, q) + high * 0.96 * up + 0.1 * rough * ease(1, 0.8, q);
        into.point(x, y, z, 1, 0.9 * rust * ease(0.9, 0.3, q), hot * 0.55 * ease(mouth, 0.3 * mouth, q));
        if (k < RINGS) { const b = base + k * SIDES, j = (i + 1) % SIDES; into.face(b + i, b + SIDES + i, b + j, b + SIDES + j); }
      }
      for (let k = r.int(10, 18); k > 0; k--) {
        const a = r.range(0, TAU), d = size * r.range(0.9, 1.35), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, big = 0.25 + 0.75 * r.next() ** 2;
        way.set(r.range(0, 6), r.range(0, 6), r.range(0, 6));
        loose.push([x, z, new THREE.Matrix4().compose(new THREE.Vector3(x, drawnAt(x, z) + high * 0.8 * Math.max(0, 1 - d / size) + big * 0.15, z), turn.setFromEuler(way), new THREE.Vector3(big * r.range(0.8, 1.5), big * 0.75, big))]);
      }
    }
  }
  return loose;
}

/** Tubes: a low vault of crust along a way, its foot and ends run out into the ground, its roof fallen in here and there over what still glows inside (LAND cuts the holes). */
function tubes(into, open, drawnAt, r) {
  const STEP = 2.5, ROUND = 20, BED = 6;
  for (let n = r.int(...TUBES); n > 0; n--) {
    const way = wayOver(open, r, r.int(100, 180), STEP, 0.012); if (!way) continue;
    const wide = r.range(9.5, 12.5), high = TOP * r.range(0.9, 0.98), rows = way.length, falls = [], uneven = r.range(0, TAU);
    for (let k = r.int(12, 24); k < rows - 16; k += r.int(28, 56)) falls.push([k, r.range(3, 7)]); // where the roof is down, and how far along
    const near = (k) => Math.max(0, ...falls.map(([at, long]) => ease(long + 7, long * 0.4, Math.abs(k - at))));
    const skin = into.count;
    way.forEach(([x, z, yaw], k) => {
      const end = ease(-1, 18, k) * ease(-1, 18, rows - 1 - k), s = wide * (1 + 0.1 * Math.sin(k * 0.2 + uneven)) * (0.7 + 0.3 * end), lit = near(k), up = high * end * (0.92 + 0.08 * Math.sin(k * 0.37 + uneven));
      for (let i = 0; i <= ROUND; i++) {
        const u = i / ROUND * 2 - 1, px = x + Math.cos(yaw) * u * s, pz = z - Math.sin(yaw) * u * s, hole = Math.max(-1, ...falls.map(([at, long]) => 1 - Math.hypot((k - at) / long, u / 0.46)));
        into.point(px, drawnAt(px, pz) - 0.7 + (up + 0.5) * (1 - Math.abs(u) ** 2.4) ** 1.25, pz, 0.55, 0.1, lit, 2 + hole);
        if (k < rows - 1 && i < ROUND) { const p = skin + k * (ROUND + 1) + i, q = p + ROUND + 1; into.face(p, q, p + 1, q + 1); }
      }
    });
    const bed = into.count; // what runs along its floor, as good as level with the ground and so well under the roof's broken edge
    way.forEach(([x, z, yaw], k) => {
      for (let i = 0; i <= BED; i++) { const u = (i / BED * 2 - 1) * 0.66, px = x + Math.cos(yaw) * u * wide, pz = z - Math.sin(yaw) * u * wide, lit = near(k); into.point(px, drawnAt(px, pz) - 0.6 + 0.9 * lit, pz, 1, Math.abs(u) / 0.66, lit, 5); }
      if (k < rows - 1) for (let i = 0; i < BED; i++) { const p = bed + k * (BED + 1) + i, q = p + BED + 1; into.face(p, q, p + 1, q + 1); }
    });
  }
}

/** The plain's own kinds by `r`, over ground `{ step, half, n, high, drawn }` (buildGround's): `{ glass (uGlass's), make(land, holed, rock) }`, the last yielding its meshes painted with the land's paint (`holed`: the one that cuts a tube's roof open) and the scree's. `circles`: what of the country is taken ({ x, z, r }). */
export function plainOf(region, { step, half, n, high, drawn }, drawnAt, level, circles, r) {
  const has = kindsOf(region, r), glass = has.glass ? [r.range(...GLASS), r.range(0, 30), r.range(0, 30)] : [0, 0, 0];
  /** Dry, no cliff and near enough to level for some way about. */
  const open = (x, z) => {
    const a = Math.round((x + half) / step), b = Math.round((z + half) / step), k = b * n + a;
    if (a < 4 || b < 4 || a > n - 5 || b > n - 5 || high[k] - drawn[k] > 0.5) return false;
    for (const q of [3, -3, 3 * n, -3 * n, 0]) if (high[k + q] < level + 5 || Math.abs(high[k + q] - high[k]) > 9) return false;
    return circles.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 14);
  };
  return {
    glass,
    *make(land, holed, rock) {
      const out = has.slabs ? yield* ridges(open, drawnAt, r, rock) : [], heaped = gathered(), vaults = gathered();
      if (has.heaps) out.push(...yield* strewn(new THREE.IcosahedronGeometry(1, 0), heaps(heaped, open, drawnAt, r), rock));
      yield;
      if (has.tubes) tubes(vaults, open, drawnAt, r);
      yield;
      if (heaped.count) out.push(heaped.mesh(land));
      if (vaults.count) out.push(vaults.mesh(holed));
      return out;
    },
  };
}
