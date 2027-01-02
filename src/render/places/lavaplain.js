// What breaks the lava country's plain up (see lava.js), two or three of four kinds by seed: ridges where the crust was pushed and its slabs
// stand tilted, heaps of cinder, tubes the lava ran out of with their roofs fallen in, and flows of dark glass, which are paint alone
// (`uGlass` in lavapaint.js). All of it is lower than TOP: nothing in the sim stops at it, and nothing here changes the land.
import * as THREE from 'three';
import { strewn } from './lavaland.js';

const TOP = 5.8, TAU = Math.PI * 2, NEAR = 130, FAR = 1500; // how high, and how near and far from the start
const RIDGES = [11, 16], HEAPS = [9, 14], TUBES = [3, 4], GLASS = [0.57, 0.6]; // how many of each, and how much glass (the more the nearer to half)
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

/** What is painted as the land is, gathered in one mesh: points with their own `aOn` (loose cinders, how rusty, how hot), faces by their numbers. */
function gathered() {
  const position = [], on = [], index = [];
  return {
    get count() { return position.length / 3; },
    point(x, y, z, a, b, c) { position.push(x, y, z); on.push(a, b, c, 1); },
    corner(a, b, c) { index.push(a, b, c); },
    face(a, b, c, d) { index.push(a, b, c, c, b, d); },
    mesh(material) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals();
      return new THREE.Mesh(g, material);
    },
  };
}

/** Heaps of cinder, a few together, some with a mouth still hot. */
function heaps(into, open, drawnAt, r) {
  const SIDES = 30, ringsOf = (m) => (m ? [0, 0.55 * m, 0.85 * m, m, m * 1.15] : [0, 0.09, 0.2, 0.3]).concat([0.38, 0.5, 0.62, 0.74, 0.87, 1]);
  for (let n = r.int(...HEAPS); n > 0; n--) {
    const way = wayOver(open, r, r.int(1, 4), 30, 0.9);
    for (const [cx, cz] of way ?? []) {
      const size = r.range(11, 19), high = TOP * (size / 19) ** 0.6 * r.range(0.85, 1), mouth = r.next() < 0.4 ? r.range(0.2, 0.3) : 0, rust = r.next() ** 2, rings = ringsOf(mouth), base = into.count, uneven = [r.range(0, TAU), r.range(0, TAU)];
      for (let k = 0; k < rings.length; k++) for (let i = 0; i < SIDES; i++) {
        const q = rings[k], a = i / SIDES * TAU, d = q * size * (1 + 0.13 * Math.sin(2 * a + uneven[0]) + 0.07 * Math.sin(5 * a + uneven[1])), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
        const top = mouth || 0.1, side = (1 - Math.max(q, top)) ** 1.15 / (1 - top) ** 1.15 * (1 + 0.09 * Math.sin(3 * a + uneven[1]) * ease(0, top, q) * (1 - q)), cup = mouth ? ease(mouth, 0.5 * mouth, q) : 0;
        into.point(x, drawnAt(x, z) - 0.6 * ease(0.8, 1, q) + high * Math.min(1, side) * (1 - 0.4 * cup) * (q > top && q < 1 ? r.range(0.8, 1) : 1), z, 1, Math.max(cup, 0.8 * rust * ease(0.95, 0.3, q)), 0.5 * cup);
        if (k < rings.length - 1) { const b = base + k * SIDES, j = (i + 1) % SIDES; into.face(b + i, b + SIDES + i, b + j, b + SIDES + j); }
      }
    }
  }
}

/** Tubes: a low vault of crust along a way, its ends sunk, its roof fallen in here and there over what still glows inside. */
function tubes(into, open, drawnAt, r) {
  const STEP = 2.5, ROUND = 20;
  for (let n = r.int(...TUBES); n > 0; n--) {
    const way = wayOver(open, r, r.int(100, 180), STEP, 0.012); if (!way) continue;
    const wide = r.range(8.5, 11.5), high = TOP * r.range(0.86, 0.96), rows = way.length, falls = [], uneven = [r.range(0, TAU), r.range(0, TAU)];
    for (let k = r.int(12, 24); k < rows - 16; k += r.int(28, 56)) falls.push([k, r.range(3.5, 9)]); // where the roof is down, and how far along
    const gone = (k, i) => falls.some(([at, long]) => ((k - at) / long) ** 2 + ((i - ROUND / 2) / (ROUND * 0.27)) ** 2 < 0.85 + 0.3 * Math.sin(k * 0.9 + i * 1.3 + uneven[0]) + 0.2 * Math.sin(k * 2.3 - i * 1.9));
    const near = (k) => Math.max(0, ...falls.map(([at, long]) => ease(long + 7, long * 0.4, Math.abs(k - at))));
    for (const inside of [false, true]) { // the same skin from both sides, the inner one lit by what lies under it
      const base = into.count;
      way.forEach(([x, z, yaw], k) => {
        const end = ease(-1, 18, k) * ease(-1, 18, rows - 1 - k), ground = drawnAt(x, z);
        for (let i = 0; i <= ROUND; i++) {
          const a = (i / ROUND - 0.5) * Math.PI, s = wide * (1 + 0.1 * Math.sin(k * 0.2 + uneven[1])) * (i === 0 || i === ROUND ? 1.22 : 1), off = Math.sin(a) * s * (0.7 + 0.3 * end), rise = Math.max(Math.cos(a), 0) ** 0.8 * high * end * (0.9 + 0.1 * Math.sin(k * 0.45 + i * 0.6));
          const px = x + Math.cos(yaw) * off, pz = z - Math.sin(yaw) * off; into.point(px, (i === 0 || i === ROUND ? drawnAt(px, pz) - 1.5 : ground + rise - 0.4), pz, 0.55, 0.1, inside ? 0.3 * near(k) * (1 - 0.5 * Math.max(Math.cos(a), 0)) : 0);
          if (k < rows - 1 && i < ROUND) { // (half a square at a time, so that the broken edge is ragged)
            const p = base + k * (ROUND + 1) + i, q = p + ROUND + 1;
            if (!gone(k + 1 / 3, i + 1 / 3)) into.corner(p, inside ? p + 1 : q, inside ? q : p + 1);
            if (!gone(k + 2 / 3, i + 2 / 3)) into.corner(q + 1, inside ? q : p + 1, inside ? p + 1 : q);
          }
        }
      });
    }
    const base = into.count; // what glows along its floor
    way.forEach(([x, z, yaw], k) => { for (const e of [-1, 1]) { const px = x + Math.cos(yaw) * e * wide * 0.66, pz = z - Math.sin(yaw) * e * wide * 0.66, lit = near(k); into.point(px, drawnAt(px, pz) - 0.5 + 1.1 * lit, pz, 1, 1, 0.5 * lit); } if (k < rows - 1) { const p = base + k * 2; into.face(p, p + 2, p + 1, p + 3); } });
  }
}

/** The plain's own kinds by `r`, over ground `{ step, half, n, high, drawn }` (buildGround's): `{ glass (uGlass's), make(land, rock) }`, the last yielding its meshes painted with the land's paint and the scree's. `circles`: what of the country is taken ({ x, z, r }). */
export function plainOf(region, { step, half, n, high, drawn }, drawnAt, level, circles, r) {
  const has = kindsOf(region, r), glass = has.glass ? [r.range(...GLASS), r.range(0, 30), r.range(0, 30)] : [1, 0, 0];
  /** Dry, no cliff and near enough to level for some way about. */
  const open = (x, z) => {
    const a = Math.round((x + half) / step), b = Math.round((z + half) / step), k = b * n + a;
    if (a < 4 || b < 4 || a > n - 5 || b > n - 5 || high[k] - drawn[k] > 0.5) return false;
    for (const q of [3, -3, 3 * n, -3 * n, 0]) if (high[k + q] < level + 5 || Math.abs(high[k + q] - high[k]) > 9) return false;
    return circles.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 14);
  };
  return {
    glass,
    *make(land, rock) {
      const out = has.slabs ? yield* ridges(open, drawnAt, r, rock) : [], into = gathered();
      if (has.heaps) heaps(into, open, drawnAt, r);
      yield;
      if (has.tubes) tubes(into, open, drawnAt, r);
      yield;
      if (into.count) out.push(into.mesh(land));
      return out;
    },
  };
}
