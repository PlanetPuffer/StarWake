// Draft only (see index.js): the sector of wrecks. One battle stopped in time: a Compact capital ship driven into a Hegemony
// one's flank as both died, the plates peeled back in a flower of torn metal round its bow, the decks laid open, and what
// was blown out of them frozen in a great plume of ice. Round both, lanterns set there since by either side.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { BASTION, MERIDIAN } from '../../gen/capitalplan.js';
import { buildCapitalMesh } from '../capital.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW, gasWalk, paintedSky, sunPicture } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), glsl = (v) => `vec3(${v.toArray().map((x) => x.toFixed(5)).join(', ')})`;
const SUN = V(0.62, 0.17, -0.77).normalize();
const WAY = V(0.6, 0.3, -0.74).normalize(), LENGTH = V(0.84, -0.42, 0.34).normalize(); // which way the one flew, and the other's length, bow last
const HOLE = 150, BURIED = 150; // the wound's half width, and how deep the bow is in it
const PLUME = V(0.2, 0.9, -0.38).normalize(), LOW = V(-650, -200, -1050), SIZE = V(1350, 1400, 1250);

const clamp = THREE.MathUtils.clamp, ease = THREE.MathUtils.smoothstep;
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { // 0 to 1, smooth
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i, 0, 1), v = ease(y - j, 0, 1), w = ease(z - k, 0, 1), m = THREE.MathUtils.lerp;
  return m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}

/** Triangles gathered into one mesh: `aPaint` its paint and, above 0, how much light it gives; `aHome` where on its ship it was, and how burnt it is. */
function gathering() {
  const position = [], normal = [], paint = [], home = [], n = V(), a = V(), b = V();
  return {
    tri(p, q, r, color, glow = 0, h = [p, q, r], burnt = [0, 0, 0], ns = null) {
      if (!ns) n.crossVectors(a.subVectors(q, p), b.subVectors(r, p)).normalize();
      [p, q, r].forEach((v, i) => { position.push(v.x, v.y, v.z); normal.push(...(ns ? ns[i] : n).toArray()); paint.push(color[0], color[1], color[2], glow); home.push(h[i].x, h[i].y, h[i].z, burnt[i]); });
    },
    mesh(material) {
      const g = new THREE.BufferGeometry();
      for (const [name, all, size] of [['position', position, 3], ['normal', normal, 3], ['aPaint', paint, 4], ['aHome', home, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(all, size));
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      return mesh;
    },
  };
}
const SIDES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
/** A box in a ship's own frame, put by `put(point)`; its faces' middles must pass `keep`. */
function box(out, [x, y, z], [w, h, d], color, put, glow = 0, burnt = 0) {
  const c = Array.from({ length: 8 }, (_, i) => V(x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2)), p = c.map((v) => put(v.clone()));
  for (const [i, j, k, l] of SIDES) { out.tri(p[i], p[k], p[j], color, glow, [c[i], c[k], c[j]], [burnt, burnt, burnt]); out.tri(p[i], p[l], p[k], color, glow, [c[i], c[l], c[k]], [burnt, burnt, burnt]); }
}

/** A capital ship's own plates as they lie now: cut finer near the wound, `gone(home, world)` left out, each corner put by `put`. */
function takeHull(out, mesh, { put, gone, burnt, wound, lamps, tint = (v, c) => c }) {
  const turned = (n, at) => put(at.clone().addScaledVector(n, 0.5)).sub(put(at.clone())).normalize();
  const give = (c, ns, color, glow, depth) => {
    const mid = c[0].clone().add(c[1]).add(c[2]).divideScalar(3), far = wound(mid);
    const edges = [0, 1, 2].map((i) => c[i].distanceToSquared(c[(i + 1) % 3])), e = edges.indexOf(Math.max(...edges));
    if (depth < 12 && far < 150 && edges[e] > (far < 40 ? 8 ** 2 : 22 ** 2)) {
      const i = e, j = (e + 1) % 3, k = (e + 2) % 3, m = c[i].clone().lerp(c[j], 0.5), nm = ns[i].clone().add(ns[j]).normalize();
      give([c[i], m, c[k]], [ns[i], nm, ns[k]], color, glow, depth + 1); give([m, c[j], c[k]], [nm, ns[j], ns[k]], color, glow, depth + 1);
      return;
    }
    if (gone(mid)) return;
    out.tri(...c.map((v) => put(v.clone())), glow ? color : tint(mid, color), glow, c, c.map(burnt), ns.map((n, i) => turned(n, c[i])));
  };
  mesh.updateMatrixWorld(true);
  mesh.traverse((o) => {
    if (!['hull', 'lights', 'shutters', 'bays'].includes(o.name)) return;
    const { index, attributes: { position, normal, color } } = o.geometry, count = index ? index.count : position.count, at = (i) => (index ? index.getX(i) : i), lit = o.name === 'lights';
    for (let i = 0; i < count; i += 3) {
      if ((o.userData.gunCorners?.[0] ?? [0, 0])[1] > i) continue; // its guns as seen from afar
      const ks = [at(i), at(i + 1), at(i + 2)], c = ks.map((k) => V().fromBufferAttribute(position, k)), col = [color.getX(ks[0]), color.getY(ks[0]), color.getZ(ks[0])], alive = lit ? lamps(c[0]) : 0;
      give(c, ks.map((k) => V().fromBufferAttribute(normal, k)), lit && !alive ? col.map((x) => x * 0.08) : col, alive, 0);
    }
  });
}

// Where the two lie. The rammed one's back is broken: its stern half hangs bent from the wound.
const frameOf = (z, up) => { const x = V().crossVectors(up, z).normalize(); return new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x).normalize(), z); };
const ram = frameOf(WAY.clone().negate(), V(0.1, 0.97, 0.25)).setPosition(WAY.clone().multiplyScalar(BURIED - 450)); // its nose, at z -450, is BURIED past the wound's middle
const flank = WAY.clone().negate().addScaledVector(LENGTH, WAY.dot(LENGTH)).normalize(); // the struck flank looks this way: its own -x
const struck = new THREE.Matrix4().makeBasis(flank.clone().negate(), V().crossVectors(LENGTH.clone().negate(), flank.clone().negate()), LENGTH.clone().negate()).setPosition(flank.clone().multiplyScalar(-118));
const unstruck = struck.clone().invert(), IN = WAY.clone().transformDirection(unstruck), HIT = V(0, 0, 0).applyMatrix4(unstruck);
const BEND = new THREE.Matrix4().makeRotationAxis(V(0.35, 0.93, 0.1).normalize(), 0.24), HINGE = V(120, 0, HIT.z);
const bent = (v) => { const t = ease(v.z - HINGE.z, -40, 130); if (t > 0) v.lerp(v.clone().sub(HINGE).applyMatrix4(BEND).add(HINGE), t); return v; };
const putStruck = (v) => bent(v).applyMatrix4(struck);
const putRam = (v) => { const into = ease(-v.z, 270, 450); v.x += into * 16 * (noise(v.x * 0.05, v.y * 0.05, v.z * 0.03) - 0.5); v.y += into * 14 * (noise(v.z * 0.04, v.x * 0.05, 3) - 0.5); return v.applyMatrix4(ram); };
const _d = V();
/** How far outside the wound a place of the struck one's is (below 0: in it): round the line the other came by, ragged, closing with depth. */
function woundOf(v, size = 1) {
  _d.subVectors(v, HIT);
  const deep = _d.dot(IN), off = _d.addScaledVector(IN, -deep), r = off.length(), turn = Math.atan2(off.y, off.z);
  const rag = 0.8 + 0.3 * noise(turn * 2.2 + 9, 1, 1) + 0.34 * Math.abs(((turn * 2.39 + 20) % 1) - 0.5) + 0.14 * noise(v.x * 0.07, v.y * 0.07, v.z * 0.07);
  const crack = Math.abs(off.z + 18 * Math.sin(v.y * 0.05) + 10 * Math.sin(v.y * 0.13)) - 20 - 26 * ease(v.y, 0, 130); // and the back broken through, over and under it
  return Math.min(r - HOLE * size * rag * (1 - 0.55 * ease(deep, 60, 250)), crack * 1.2 + 60 * ease(deep, 120, 250));
}

const STEEL = [0.16, 0.17, 0.19], DARK = [0.07, 0.075, 0.09], ORANGE = [0.62, 0.2, 0.05], RUST = [0.3, 0.13, 0.07], WARM = [1, 0.5, 0.18], COLD = [0.55, 0.8, 1];
/** The decks the wound lays open: floors, walls and ribs, the torn edge of each its own, a few lamps still failing. */
function decks(out, r) {
  for (let y = -132, floor = 0; y < 118; y += 17, floor++) for (let z = HIT.z - 250; z < HIT.z + 250; z += 11) for (let x = -118; x < 118; x += 11) {
    const at = V(x, y, z), d = woundOf(at, 0.66 + 0.26 * hash(floor, 3)), narrow = y < -95 || y > 95 ? 78 : 112;
    if (d < 0 || d > 74 || Math.abs(x) > narrow) continue;
    box(out, [x, y, z], [11, 1.6, 11], hash(floor, 9) > 0.75 ? RUST : STEEL, putStruck, 0, 0.5);
    if (hash(x, y, z) > 0.5 || d < 12) box(out, [x, y - 1.8, z + 3], [11, 2, 1.4], DARK, putStruck);
    const room = Math.floor((z + 500) / 33), cut = (z + 500) % 33 < 11;
    if (cut && hash(room, floor, Math.floor(x / 33)) > 0.3) box(out, [x, y + 8, z], [11, 15, 1.2], hash(room, floor) > 0.6 ? [0.3, 0.3, 0.3] : STEEL, putStruck, 0, 0.2);
    if (Math.floor((x + 118) / 11) % 5 === 2 && hash(room, floor, 5) > 0.35) box(out, [x, y + 8, z], [1.2, 15, 11], STEEL, putStruck, 0, 0.2);
    if (d < 34 && hash(x, z, y) > 0.72) box(out, [x + 3, y + 5, z], [4, 8, 4], hash(z, x) > 0.6 ? ORANGE : STEEL, putStruck);
    if (hash(room, floor, 21) > 0.74 && hash(x, z) > 0.45) box(out, [x, y + 15, z], [6, 0.7, 1.6], hash(room, 4) > 0.3 ? WARM : COLD, putStruck, 3.5 + 5 * hash(room, floor, 7));
  }
  for (let i = 0; i < 90; i++) { // pipes and ribs that hang out of it
    const turn = r.range(0, 6.283), up = V(0, Math.cos(turn), Math.sin(turn)), from = HIT.clone().addScaledVector(up, HOLE * r.range(0.75, 1.1)).addScaledVector(IN, r.range(0, 120));
    let p = from; const go = up.clone().multiplyScalar(-1).addScaledVector(IN, -r.range(0.2, 1.3)).normalize();
    for (let k = 0; k < 5; k++) { const q = p.clone().addScaledVector(go, r.range(6, 15)); go.add(V(r.range(-0.4, 0.4), r.range(-0.4, 0.4), r.range(-0.4, 0.4))).normalize(); bar(out, putStruck(p.clone()), putStruck(q.clone()), r.range(0.7, 2), hash(i) > 0.7 ? RUST : STEEL); p = q; }
  }
}
function bar(out, a, b, w, color, glow = 0) {
  const d = b.clone().sub(a).normalize(), s = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), t = V().crossVectors(d, s), c = (p, i) => p.clone().addScaledVector(s, w * Math.cos(i * 2.094)).addScaledVector(t, w * Math.sin(i * 2.094));
  for (let i = 0; i < 3; i++) { out.tri(c(a, i), c(b, i), c(b, i + 1), color, glow); out.tri(c(a, i), c(b, i + 1), c(a, i + 1), color, glow); }
}
/** One plate peeled back from the wound's rim at `turn` round it: `long`, `wide` at its root, curling outward by `curl`; painted outside, ribbed within. */
function petal(out, turn, long, wide, curl, root, lean, color) {
  const up = V(0, Math.cos(turn), Math.sin(turn)).addScaledVector(IN, -V(0, Math.cos(turn), Math.sin(turn)).dot(IN)).normalize(), side = V().crossVectors(up, IN).normalize(), N = 22, M = 12, rows = [];
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * long, a = lean + (s / long) * curl, rad = long / curl, row = [];
    // It starts standing out from the skin and rolls over, away from the wound.
    const out_ = rad * (Math.sin(a) - Math.sin(lean)), up_ = rad * (Math.cos(lean) - Math.cos(a));
    for (let j = 0; j <= M; j++) {
      const u = j / M * 2 - 1, jag = ease(i, N * 0.45, N) * 0.5 * hash(j, turn * 9) + 0.1 * hash(i, turn * 5, Math.sign(u)), w = wide * (1 - 0.5 * (s / long) ** 2) * (1 - 0.35 * jag), cup = (u * u) * w * 0.34;
      row.push(HIT.clone().addScaledVector(up, root + up_ * (1 - 0.1 * jag)).addScaledVector(IN, -(out_ * (1 - 0.35 * jag * ease(i, N * 0.6, N)) + 6 - cup * 0.5)).addScaledVector(side, u * w).add(V(hash(i, j, turn), hash(j, i, turn), hash(i + j, turn)).subScalar(0.5).multiplyScalar(wide * 0.09)));
    }
    rows.push(row);
  }
  const put = (v) => v.clone().applyMatrix4(struck), nrm = (i, j) => { const a = rows[Math.min(i + 1, N)][j], b = rows[Math.max(i - 1, 0)][j], c = rows[i][Math.min(j + 1, M)], d = rows[i][Math.max(j - 1, 0)]; return V().crossVectors(a.clone().sub(b), c.clone().sub(d)).normalize().transformDirection(struck); };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    if (i > N * 0.5 && hash(i, j, turn * 3) < 0.13 * (i / N)) continue; // torn through
    if (i > N * 0.72 && hash(j, turn * 7) < (i / N - 0.72) * 2.6) continue; // a ragged tip
    const q = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]], n = [nrm(i, j), nrm(i + 1, j), nrm(i + 1, j + 1), nrm(i, j + 1)], p = q.map(put), thick = n.map((v) => v.clone().multiplyScalar(-2.2)), back = p.map((v, k) => v.clone().add(thick[k])), minus = n.map((v) => v.clone().negate()), burn = ease(i, N * 0.2, N) * 0.55 + 0.2, bs = [burn, burn, burn];
    const c = Math.abs(j / M - 0.5) < 0.12 && hash(turn) > 0.35 ? ORANGE : color;
    out.tri(p[0], p[1], p[2], c, 0, [q[0], q[1], q[2]], bs, [n[0], n[1], n[2]]); out.tri(p[0], p[2], p[3], c, 0, [q[0], q[2], q[3]], bs, [n[0], n[2], n[3]]);
    out.tri(back[0], back[2], back[1], DARK, 0, [q[0], q[2], q[1]], bs, [minus[0], minus[2], minus[1]]); out.tri(back[0], back[3], back[2], DARK, 0, [q[0], q[3], q[2]], bs, [minus[0], minus[3], minus[2]]);
    if (j === 0 || j === M - 1) { const e = j === 0 ? [0, 1] : [3, 2]; out.tri(p[e[0]], p[e[1]], back[e[1]], STEEL); out.tri(p[e[0]], back[e[1]], back[e[0]], STEEL); }
    if (i % 3 === 1) bar(out, back[0].clone().addScaledVector(n[0], -1.5), back[3].clone().addScaledVector(n[3], -1.5), 1.9, STEEL);
    if (j % 4 === 2) bar(out, back[0].clone().addScaledVector(n[0], -1), back[1].clone().addScaledVector(n[1], -1), 1.3, RUST);
  }
}
/** What was torn loose: bent plates, girders and blocks, thick about the wound and along the plume, thin far out. */
function adrift(out, r) {
  const plate = (at, size, color) => {
    const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(0, 6.28), r.range(0, 6.28), r.range(0, 6.28))), V(1, 1, 1)), n = 4 + Math.floor(size / 9), bend = r.range(-0.9, 0.9), seed = r.range(0, 99), grid = [];
    for (let i = 0; i <= n; i++) { grid.push([]); for (let j = 0; j <= n; j++) { const x = (i / n - 0.5) * size * 2, z = (j / n - 0.5) * size * 1.3; grid[i].push(V(x + size * 0.16 * hash(i, j, seed), bend * x * x / size * 0.6 + size * 0.07 * hash(j, i, seed), z + size * 0.16 * hash(i + 7, j, seed)).applyMatrix4(m)); } }
    const t = V(0, 1, 0).transformDirection(m).multiplyScalar(-Math.max(0.5, size * 0.045));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if ((i === 0 || j === 0 || i === n - 1 || j === n - 1) && hash(i, j, seed) < 0.42) continue; const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]], b = q.map((v) => v.clone().add(t)); out.tri(q[0], q[2], q[1], color); out.tri(q[0], q[3], q[2], color); out.tri(b[0], b[1], b[2], DARK); out.tri(b[0], b[2], b[3], DARK); for (let k = 0; k < 4; k++) { out.tri(q[k], q[(k + 1) % 4], b[(k + 1) % 4], STEEL); out.tri(q[k], b[(k + 1) % 4], b[k], STEEL); } if (size > 16 && i % 2) bar(out, b[0], b[3], size * 0.05, STEEL); }
  };
  const colors = [[0.32, 0.33, 0.36], [0.24, 0.25, 0.28], ORANGE, [0.72, 0.74, 0.78], [0.08, 0.2, 0.5], [0.72, 0.74, 0.78], STEEL];
  const any = () => V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize();
  for (let i = 0; i < 560; i++) { const s = 60 + 900 * r.range(0, 1) ** 1.5; plate(PLUME.clone().multiplyScalar(s).addScaledVector(any(), (60 + s * 0.42) * r.range(0.2, 1)), 1.5 + 11 * r.range(0, 1) ** 3, r.pick(colors)); }
  for (let i = 0; i < 300; i++) plate(any().multiplyScalar(r.range(190, 620)), 1.5 + 13 * r.range(0, 1) ** 4, r.pick(colors));
  for (let i = 0; i < 150; i++) plate(V(r.range(-1, 1), r.range(-0.5, 0.6), r.range(-1, 1)).normalize().multiplyScalar(r.range(1300, 3600)), r.range(8, 46), r.pick(colors));
  for (const [x, y, z, s] of [[-250, 330, 40, 44], [-120, 430, -60, 34], [-330, 560, -260, 48], [330, -230, 260, 38], [250, -330, -120, 46], [-60, -260, 300, 30], [520, 60, 330, 26], [180, 420, 60, 24]]) for (let k = 0; k < 7; k++) { const at = V(x, y, z).addScaledVector(any(), s * 0.7); if (k < 4) plate(at, s * r.range(0.5, 1), colors[k % 2 ? 2 : 0]); bar(out, at, V(x, y, z).addScaledVector(any(), s * 1.5), s * 0.05, STEEL); }
}
/** The lanterns: `[at, size, of the one side or the other]`, in slow rows that ring the two. */
function rows(r) {
  const all = [], put = (wide, n, tilt, lean, size) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, lean)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r.range(-0.006, 0.006); all.push([V(Math.cos(a) * wide, 16 * Math.sin(a * 5) + r.range(-5, 5), Math.sin(a) * wide * 0.92).applyQuaternion(q).add(V(0, -60, 0)), size * r.range(0.85, 1.15), i % 2]); } };
  put(760, 64, 0.16, 0.13, 7); put(900, 82, 0.13, 0.15, 7); put(1075, 104, 0.1, 0.17, 7);
  return all;
}
function lanterns(out, list) {
  for (const [at, s, side] of list) {
    const put = (v) => v.multiplyScalar(s).add(at), ring = (y, w, n = 6) => Array.from({ length: n }, (_, i) => V(Math.cos(i * 6.2832 / n) * w, y, Math.sin(i * 6.2832 / n) * w)), cloth = side ? [0.75, 0.25, 0.05] : [0.1, 0.3, 0.75];
    const wall = (a, b, color, glow) => a.forEach((_, i) => { const j = (i + 1) % a.length, p = [a[i], b[i], b[j], a[j]].map((v) => put(v.clone())); out.tri(p[0], p[1], p[2], color, glow); out.tri(p[0], p[2], p[3], color, glow); });
    const levels = [[-0.62, 0.34], [-0.35, 0.52], [0.2, 0.55], [0.6, 0.36]].map(([y, w]) => ring(y, w));
    wall(levels[0], levels[1], [1, 0.42, 0.11], 1.6); wall(levels[1], levels[2], [1, 0.5, 0.16], 2.6); wall(levels[2], levels[3], [1, 0.4, 0.1], 1.5);
    wall(ring(0.6, 0.44), ring(0.72, 0.44), DARK, 0); wall(ring(0.72, 0.44), ring(1, 0.06), DARK, 0); wall(ring(-0.74, 0.3), ring(-0.6, 0.4), DARK, 0);
    for (const v of ring(0, 0.57)) bar(out, put(v.clone().setY(-0.66)), put(v.clone().setY(0.66)), s * 0.03, DARK);
    box(out, [0, -1.35, 0.02], [0.34, 1.2, 0.03], cloth, (v) => put(v), 0.25);
    bar(out, put(V(0, 1, 0)), put(V(0, 1.5, 0)), s * 0.03, STEEL);
  }
}

const SKYWARD = /* glsl */ `
varying vec3 vDir;
${PARS}
void main() {
  vec3 d = normalize(vDir), across = normalize(vec3(0.34, 0.9, 0.12));
  float sun = max(dot(d, ${glsl(SUN)}), 0.0), high = dot(d, across);
  vec3 q = d * 1.6 + 3.0, w = vec3(fbm(q), fbm(q + 7.0), fbm(q + 13.0)) - 0.47;
  float f = fbm(q * 1.5 + w * 2.6), g = fbm(q * 4.2 + w * 4.0), fine = fbm(q * 11.0 + w * 6.0), band = exp(-pow(max(abs(high - 0.06 + w.x * 0.9) / 0.34, 0.0), 2.0));
  float gas = band * smoothstep(0.34, 0.66, f * 0.6 + g * 0.42), lane = smoothstep(0.5, 0.66, fbm(q * 2.6 + w * 5.0 + 4.0)) * band;
  vec3 c = vec3(0.004, 0.009, 0.024) + vec3(0.005, 0.013, 0.034) * (0.3 + f);
  c += 0.5 * gas * mix(vec3(0.04, 0.16, 0.3), vec3(0.3, 0.16, 0.34), smoothstep(0.42, 0.62, g)) * (0.5 + 1.1 * fine) * 0.95;
  c *= 1.0 - 0.72 * lane;
  c += vec3(0.018, 0.055, 0.14) * pow(max(sun, 0.0), 7.0) * (0.2 + 1.1 * f) + vec3(0.12, 0.3, 0.66) * pow(max(sun, 0.0), 110.0) * (0.5 + 0.5 * g) + vec3(0.7, 0.88, 1.0) * 1.3 * pow(max(sun, 0.0), 900.0);
  vec2 star = vec2(n3(floor(d * 330.0)), n3(floor(d * 330.0) + 50.0));
  c += vec3(0.85, 0.92, 1.0) * step(0.9965, star.x) * (0.4 + 2.6 * star.y * star.y * star.y) * smoothstep(0.45, 0.05, length(fract(d * 330.0) - 0.5)) * (1.0 - 0.8 * lane);
  gl_FragColor = vec4(held(c), 0.0);
}`;
/** The plume: what froze as it left the wound, in long feathered jets. `deepAt`: how thick it is at a place. */
const SHAPE = /* glsl */ `
float deepAt(vec3 p) {
  vec3 way = ${glsl(PLUME)}, q = p - vec3(-8.0, 30.0, -8.0) + way * 60.0;
  q += vec3(-0.3, 0.0, 0.3) * pow(max(max(dot(q, way), 0.0) / 1000.0, 0.0), 2.0) * 620.0;
  float l = length(q); vec3 d = q / max(l, 1.0);
  float along = dot(d, way);
  if (along < 0.45 || l < 20.0) return 0.0;
  float jet = fbm(d * 2.6 + 3.0), thin = fbm(d * 7.0 + jet * 2.0), hair = fbm(vec3(d * 21.0 + thin * 2.0 + l * 0.0016));
  float reach = 260.0 + 1750.0 * pow(max(jet * 0.62 + thin * 0.42 - 0.2, 0.0), 1.35) * smoothstep(0.58, 0.92, along);
  float edge = smoothstep(0.62 + 0.24 * jet, 0.97, along) * smoothstep(reach, reach * 0.5, l) * smoothstep(20.0, 110.0, l);
  float puff = fbm(p * 0.011 + d * 2.0);
  return edge * smoothstep(0.37, 0.64, hair * 0.6 + thin * 0.3 + puff * 0.3 - 0.1 * l / 1000.0) * (1.25 - 0.7 * l / 1100.0);
}`;
const BAKE = /* glsl */ `
varying vec2 vUv; uniform float uLayer;
${PARS}
${SHAPE}
void main() {
  vec3 p = ${glsl(LOW)} + vec3(vUv, uLayer) * ${glsl(SIZE)};
  float d = deepAt(p), s = 0.0, o = 0.0;
  if (d > 0.0) {
    for (int i = 1; i <= 18; i++) s += deepAt(p + ${glsl(SUN)} * float(i * i) * 1.5) * float(i) * 3.0;
    for (int i = 1; i <= 5; i++) o += deepAt(p + vec3(-0.3, 0.5, 0.8) * float(i) * 26.0);
  }
  gl_FragColor = vec4(d, exp(-s / 60.0), exp(-o * 0.5), 1.0);
}`;
const WALK = /* glsl */ `
varying vec2 vUv;
uniform sampler3D uGas; uniform sampler2D uSeen; uniform mat4 uBack; uniform vec3 uEye;
${PARS}
void main() {
  vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0), b = uBack * vec4(vUv * 2.0 - 1.0, texture2D(uSeen, vUv).r * 2.0 - 1.0, 1.0);
  vec3 d = normalize(a.xyz / a.w - uEye), lo = (${glsl(LOW)} - uEye) / d, hi = (${glsl(LOW.clone().add(SIZE))} - uEye) / d, near = min(lo, hi), far = max(lo, hi);
  float t = max(max(near.x, max(near.y, near.z)), 0.0), end = min(min(far.x, min(far.y, far.z)), length(b.xyz / b.w - uEye)), clear = 1.0, toSun = max(dot(d, uSunWay), 0.0);
  vec3 c = vec3(0.0);
  float forward = 0.5 + 1.5 * pow(max(toSun, 0.0), 3.0) + 2.4 * pow(max(toSun, 0.0), 14.0);
  t += 8.0 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 150; i++) {
    if (t >= end || clear < 0.02) break;
    vec3 p = uEye + d * t;
    vec4 g = textureLod(uGas, (p - ${glsl(LOW)}) / ${glsl(SIZE)}, 0.0);
    if (g.r > 0.004) {
      float fine = fbm(p * 0.05), l = length(p), dense = g.r * smoothstep(0.25, 0.62, fine + g.r * 0.4);
      vec3 light = vec3(0.6, 0.92, 1.35) * g.g * forward * 0.3 * (0.3 + 1.2 * fine) + mix(vec3(0.01, 0.03, 0.08), vec3(0.06, 0.12, 0.24), g.b) * (0.4 + 0.9 * fine) + vec3(1.0, 0.45, 0.2) * 0.5 * exp(-l * l / 15000.0);
      float took = 1.0 - exp(-dense * 9.0 / 40.0);
      c += light * took * clear; clear *= 1.0 - took;
      t += 9.0;
    } else t += 15.0;
  }
  gl_FragColor = vec4(held(c), clear);
}`;
const HULL = /* glsl */ `
varying vec4 vPaint, vHome; varying vec3 vAt, vFace;
${PARS}
${SHADOW}
void main() {
  vec3 look = vAt - cameraPosition, f = normalize(vFace), d = normalize(look), h = vHome.xyz, c = vPaint.rgb;
  if (!gl_FrontFacing) f = -f;
  vec3 hf = abs(normalize(cross(dFdx(h), dFdy(h)) + 1e-9));
  vec2 on = hf.y > 0.6 ? h.xz : hf.x > 0.6 ? h.zy : h.xy, cell = on / vec2(31.0, 15.0); cell.x += 0.5 * floor(mod(cell.y, 2.0));
  vec2 line = abs(fract(cell) - 0.5), w = fwidth(cell) * 1.2;
  float seam = max(smoothstep(0.5 - w.x - 0.012, 0.5, line.x), smoothstep(0.5 - w.y - 0.02, 0.5, line.y)) * smoothstep(0.4, 0.06, max(w.x, w.y)), plate = n3(vec3(floor(cell), 3.0));
  float wear = fbm(h * 0.045), fine = fbm(h * 0.3), scorch = clamp(vHome.w + smoothstep(0.52, 0.66, fbm(h * 0.011 + 4.0)) * 0.55, 0.0, 1.0) * (0.6 + 0.7 * wear);
  c *= 0.84 + 0.2 * plate + 0.5 * (wear - 0.5);
  c *= 1.0 - 0.5 * seam;
  c = mix(c, vec3(0.035, 0.032, 0.036) * (0.6 + fine), clamp(scorch, 0.0, 0.93));
  float cold = smoothstep(0.42, 0.9, wear * 0.5 + fbm(vec3(h.xy * 0.12, h.z * 0.012)) * 0.5 + 0.24 * f.y + 0.2 * exp(-dot(vAt, vAt) / 60000.0)) * (1.0 - smoothstep(0.3, 0.5, vHome.w));
  c = mix(c, vec3(0.5, 0.64, 0.8), cold * 0.55); // frost
  float sun = max(dot(f, uSunWay), 0.0), lit = sun > 0.0 ? sunAt(vAt + f * 1.6) : 0.0, edge = pow(1.0 - clamp(abs(dot(f, d)), 0.0, 1.0), 4.0), toSun = max(dot(d, uSunWay), 0.0);
  vec3 sky = textureLod(uSky, reflect(d, f), 5.0).rgb, wide = mix(vec3(0.02, 0.03, 0.06), vec3(0.1, 0.125, 0.21), 0.5 + 0.5 * dot(f, normalize(vec3(-0.45, 0.7, 0.55))));
  vec3 plume = vec3(0.16, 0.3, 0.5) * max(dot(f, normalize(${glsl(PLUME)} * 330.0 - vAt)), 0.0) * exp(-length(vAt - ${glsl(PLUME)} * 330.0) / 420.0) * 1.6;
  vec3 all = c * (vec3(1.9, 2.4, 3.1) * sun * lit * 1.9 + wide * 1.6 + plume * 1.6 + sky * 0.8);
  all += vec3(0.5, 0.8, 1.25) * edge * (0.1 + 1.5 * pow(max(toSun, 0.0), 2.0)) * (0.25 + 0.75 * lit) * smoothstep(-0.55, 0.15, dot(f, uSunWay)); // the light round every edge
  all += vec3(0.7, 0.9, 1.2) * lit * pow(max(dot(reflect(d, f), uSunWay), 0.0), 24.0) * 1.1 * (1.0 - 0.7 * scorch);
  all += c * vec3(1.0, 0.45, 0.18) * (3.2 * exp(-dot(vAt, vAt) / 11000.0));
  all = mix(all, textureLod(uSky, d, 4.0).rgb, 1.0 - exp(-length(look) / 9000.0));
  gl_FragColor = vec4(held(vPaint.a > 0.0 ? vPaint.rgb * vPaint.a : all), 1.0);
  ${OUT}
}`;

/** Ice let go by the wound: grains that catch the sun as they turn. And each lantern's glow. */
function glints(r, lamps, uniforms) {
  const at = [], kind = [];
  for (let i = 0; i < 9000; i++) { const s = 40 + 1150 * r.range(0, 1) ** 1.3, v = V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)); at.push(...PLUME.clone().multiplyScalar(s).addScaledVector(v, 45 + s * 0.5).add(V(0.3, 0, -0.3).multiplyScalar(0.62 * s * s / 1000)).toArray()); kind.push(0.5 + 1.1 * r.range(0, 1) ** 4, r.range(0, 1), 0); }
  for (let i = 0; i < 5000; i++) { at.push(r.range(-1700, 1700), r.range(-900, 1100), r.range(-1700, 1700)); kind.push(0.35 + 0.7 * r.range(0, 1) ** 4, r.range(0, 1), 0); }
  for (const [p, s] of lamps) { at.push(...p.toArray()); kind.push(s * 5, 0.5, 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 3));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aKind; uniform float uTime; varying vec3 vTint; varying float vLamp; void main() { vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float wide = aKind.x * 2.0 * 640.0 / max(-p.z, 1.0), turn = abs(sin(uTime * (0.4 + aKind.y) + aKind.y * 90.0)); vLamp = aKind.z; vTint = aKind.z > 0.5 ? vec3(1.0, 0.44, 0.13) * 0.2 : mix(vec3(0.5, 0.75, 1.0), vec3(1.0), aKind.y) * (0.1 + 2.0 * pow(max(turn, 0.0), 8.0)) * min(wide / 1.6, 1.0) * smoothstep(3.0, 30.0, -p.z); gl_PointSize = clamp(wide, 1.6, aKind.z > 0.5 ? 150.0 : 9.0); }',
    fragmentShader: `varying vec3 vTint; varying float vLamp; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float l = length(q), s = vLamp > 0.5 ? pow(max(1.0 - l, 0.0), 2.4) : max(1.0 - l, 0.0); gl_FragColor = vec4(vTint * s, 1.0); ${OUT} }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 60;
  return points;
}

export function createWrecks() {
  const r = createRng(11).fork('wrecks'), object = new THREE.Group(), sky = paintedSky(SKYWARD, {}, `float sun = max(dot(d, ${glsl(SUN)}), 0.0); c += vec3(0.8, 0.93, 1.0) * 7.0 * smoothstep(0.99975, 0.99985, sun);`), sun = sunPicture(SUN, V(0, 0, 0), 820);
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime: { value: 0 }, ...sun.uniforms };
  const ships = gathering(), loose = gathering();
  takeHull(ships, buildCapitalMesh(BASTION, 'high', true), { put: putStruck, wound: woundOf, gone: (v) => woundOf(v) < 0, tint: (v, c) => { const k = [[-322, 26], [-150, 12], [196, 30], [262, 10]].some(([z, w]) => Math.abs(v.z - z) < w) && v.y > -70; return k ? ORANGE : c.map((x) => x * 0.62); }, burnt: (v) => 0.95 * (1 - ease(woundOf(v), 0, 90)), lamps: (v) => (hash(Math.floor(v.z / 60), Math.floor(v.y / 50), 2) > 0.86 ? 2.5 : 0) });
  takeHull(ships, buildCapitalMesh(MERIDIAN, 'high', true), { put: putRam, wound: (v) => Math.abs(v.z + 330) - 60, gone: (v) => v.z < -400 && noise(v.x * 0.06, v.y * 0.06, v.z * 0.05) > 0.62, burnt: (v) => 0.9 * (1 - ease(v.z, -390, -190)), lamps: (v) => (hash(Math.floor(v.z / 60), Math.floor(v.y / 50), 5) > 0.8 ? 2 : 0) });
  decks(ships, r);
  for (let i = 0; i < 13; i++) petal(ships, (i / 13) * 6.283 + r.range(-0.12, 0.12), r.range(120, 200), r.range(36, 52), r.range(1.1, 2.3), HOLE * r.range(0.96, 1.08), r.range(0.1, 0.5), i % 3 ? [0.28, 0.29, 0.32] : [0.2, 0.21, 0.24]);
  for (let i = 0; i < 12; i++) petal(ships, ((i + 0.5) / 12) * 6.283 + r.range(-0.15, 0.15), r.range(55, 110), r.range(16, 26), r.range(1, 2.2), HOLE * r.range(0.84, 0.95), r.range(0, 0.4), STEEL);
  adrift(loose, r);
  const lamps = rows(r);
  lanterns(loose, lamps);
  const material = new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, fragmentShader: HULL, vertexShader: 'attribute vec4 aPaint, aHome; varying vec4 vPaint, vHome; varying vec3 vAt, vFace; void main() { vPaint = aPaint; vHome = aHome; vAt = position; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }' });
  const both = ships.mesh(material), rest = loose.mesh(material), gas = gasWalk({ bake: BAKE, walk: WALK, side: 160, uniforms });
  object.add(sky.mesh, both, rest, gas.mesh, glints(r, lamps, uniforms));
  return {
    object, sun: SUN,
    bake(renderer) { sky.bake(renderer); sun.draw(renderer, [both, rest]); gas.bake(renderer); },
    update(time, camera, renderer) { uniforms.uTime.value = time; gas.update(camera, renderer, [both]); },
  };
}
