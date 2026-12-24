// Scratch: the dead ship drawn from its plan (gen/deadshipplan.js): every solid plated, ribbed and torn at its open edges, the
// sun's light and the sky's share worked out once a face against those same solids, a few pale lamps, one amber mark.
import * as THREE from 'three';
import { createKit, glowMaterial } from './kit.js';
import { HIGH, MODULE, WALL, WIDE, deadShip } from '../../gen/deadshipplan.js';
import { createCapital } from '../../sim/capital.js';
import { shipHit } from '../../sim/boss.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const OUT = 0x7d858e, IN = 0x6d747d, DECK = 0x5c636c, RIB = 0x3e434b, RUST = 0x6e5a4a, PIPE = 0x6a7077, PALE = 0x9ba3ab;

/** `sun`: the way to the sun, in the ship's own frame. */
export function createDeadShip(seed, sun, { quick = true } = {}) {
  const lampsAt = [], t0 = performance.now(), plan = deadShip(seed), k = createKit(seed * 31 + 7), rng = k.rng, object = new THREE.Group();
  const sunDir = sun.clone().normalize();
  for (const s of plan.solids) {
    const q = s.turn ?? new THREE.Quaternion(), c = V(...s.center), h = s.half, room = plan.rooms[s.module], rc = room.center;
    const ax = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map((a) => a.applyQuaternion(q));
    const inward = rc.clone().sub(c).applyQuaternion(q.clone().invert()); // toward the middle of its room
    if (['tower', 'pod', 'prow'].includes(s.part)) continue; // lofted below, over these
    if (s.part === 'rib' || s.part === 'girder' || s.part === 'keel') { k.box(c, h, s.part === 'girder' ? RIB : OUT, q, { lo: 0.7, hi: 1.05 });
      const long = h.indexOf(Math.max(...h)); for (const i of [-0.94, 0, 0.94]) k.box(c.clone().addScaledVector(ax[long], i * h[long]), h.map((v, j) => (j === long ? 1.3 : v + 0.7)), IN, q); continue; }
    k.box(c, h, s.part === 'reactor' ? RIB : IN, q, { lo: 0.55, hi: 0.75 });
    // each big face plated, the ones inside darker, a tenth of the plates gone or rusted
    for (let a = 0; a < 3; a++) for (const sg of [1, -1]) {
      const u = ax[(a + 1) % 3], v = ax[(a + 2) % 3], hu = h[(a + 1) % 3], hv = h[(a + 2) % 3];
      if (hu < 8 || hv < 8) continue;
      const inside = Math.sign(inward.getComponent(a)) === sg && Math.abs(inward.getComponent(a)) > h[a];
      const o = c.clone().addScaledVector(ax[a], sg * h[a]).addScaledVector(u, -hu).addScaledVector(v, sg > 0 ? -hv : hv);
      k.plates(o, u, v.clone().multiplyScalar(sg), 2 * hu, 2 * hv, { hex: s.part === 'decks' ? DECK : inside ? IN : OUT, du: inside ? 13 : 19, dv: inside ? 10 : 13, rise: inside ? 0.8 : 1.3, miss: s.part === 'reactor' ? 0 : 0.1, lo: s.part === 'reactor' ? 0.82 : 0.7, hi: s.part === 'reactor' ? 0.98 : 1.2 });
      if (s.part !== 'reactor' && rng.chance(0.5)) k.plates(o.clone().addScaledVector(u, hu * rng.range(0.2, 1)).addScaledVector(v, sg * hv * rng.range(0.2, 1)), u, v.clone().multiplyScalar(sg), hu * 0.6, hv * 0.5, { hex: RUST, du: 9, dv: 7, rise: 1.7, miss: 0.55, lo: 0.7, hi: 1 });
      if (inside && s.part !== 'reactor') { // frames along the wall every quarter, and a run of pipes
        const longU = a === 1 ? 0 : 1; // the wall's own way along the ship is z
        const z = a === 0 ? v : u, w = a === 0 ? u : v, hz = a === 0 ? hv : hu, hw = a === 0 ? hu : hv; void longU;
        const face = c.clone().addScaledVector(ax[a], sg * h[a]), out = ax[a].clone().multiplyScalar(sg);
        for (const f of [-0.75, -0.25, 0.25, 0.75]) k.bar(face.clone().addScaledVector(z, f * hz).addScaledVector(w, -hw).addScaledVector(out, 1.2), face.clone().addScaledVector(z, f * hz).addScaledVector(w, hw).addScaledVector(out, 1.2), 3.6, 3, RIB, { up: out });
        for (let i = 0; i < 3; i++) { const y = (rng.range(-0.8, 0.8)) * hw, sag = rng.range(0.4, 2); k.pipe([-1, -0.4, 0.2, 1].map((f, j) => face.clone().addScaledVector(z, f * hz).addScaledVector(w, y + (j % 2) * sag).addScaledVector(out, 2.2)), rng.range(0.5, 1.2), PIPE); }
      }
    }
    // torn edges: where a plate ends short of the hull's corner, struts and strips stand out of it
    if (['roof', 'side', 'corner'].includes(s.part)) for (const e of [0, 1, 2]) for (const sg of [1, -1]) {
      const p = c.clone().addScaledVector(ax[e], sg * (h[e] + 1.5));
      if (h[e] < 10 || shipHitLocal(plan, p)) continue;
      const o1 = ax[(e + 1) % 3], o2 = ax[(e + 2) % 3], h1 = h[(e + 1) % 3], h2 = h[(e + 2) % 3], along = h1 > h2 ? o1 : o2, hl = Math.max(h1, h2), thin = h1 > h2 ? o2 : o1, ht = Math.min(h1, h2);
      if (ht > 20) continue;
      for (let i = 0; i < hl / 7; i++) {
        const at = c.clone().addScaledVector(ax[e], sg * (h[e] - 1)).addScaledVector(along, rng.range(-1, 1) * hl).addScaledVector(thin, rng.range(-0.8, 0.8) * ht), L = rng.range(3, 14);
        const tip = at.clone().addScaledVector(ax[e], sg * L).addScaledVector(thin, rng.range(-3, 3)).addScaledVector(along, rng.range(-3, 3));
        if (rng.chance(0.88)) k.bar(at, tip, rng.range(0.7, 1.6), rng.range(0.7, 1.6), RIB, { up: along });
        else { const w = along.clone().multiplyScalar(rng.range(2, 6)); k.quad(at.clone().sub(w), at.clone().add(w), tip.clone().add(w.multiplyScalar(0.3)), tip, k.shade(OUT, 0.6, 1.1)); }
      }
    }
  }
  plan.rooms.forEach((r, i) => {
    const q = r.turn ?? new THREE.Quaternion(), at = (x, y, z) => V(x, y, z).applyQuaternion(q).add(r.center), [X, Y, C] = r.size;
    const oct = (g2, z) => [[X + g2, Y - C], [X - C, Y + g2], [-X + C, Y + g2], [-X - g2, Y - C], [-X - g2, -Y + C], [-X + C, -Y - g2], [X - C, -Y - g2], [X + g2, -Y + C]].map(([x, y]) => at(x, y, z));
    // which of its eight sides stand, so nothing hangs in the open
    const open = { roofless: r.flip > 0 ? [2, 1] : [0, 1], heart: [1], sideless: r.flip > 0 ? [3] : [7] }[r.kind] ?? [];
    if (r.kind !== 'ribs') for (const z of [-41, 41]) { const o = oct(1.5, z); for (let j = 0; j < 8; j++) if (!open.includes(j)) k.bar(o[j], o[(j + 1) % 8], 7, 5, RIB, { up: V(0, 0, 1).applyQuaternion(q), split: 3 }); }
    // long belts of armour down its flanks, an old pale stripe on them, and a field of small housings on its back
    if (['hall', 'way', 'twin', 'heart', 'roofless'].includes(r.kind)) for (const sx of [1, -1]) {
      const o = at(sx * (X + 1.2), sx > 0 ? -24 : 8, -38);
      k.plates(o, V(0, 0, 1).applyQuaternion(q), V(0, sx, 0), 76, 32, { hex: OUT, du: 38, dv: 16, rise: 4, gap: 0.6, miss: 0.2, lo: 0.85, hi: 1.05 });
      k.plates(at(sx * (X + 4.6), sx > 0 ? -2 : 3, -38), V(0, 0, 1).applyQuaternion(q), V(0, sx, 0), 76, 5, { hex: PALE, du: 19, dv: 5, rise: 1.2, miss: 0.35, lo: 0.8, hi: 1.05 });
    }
    if (['hall', 'way', 'twin', 'sideless'].includes(r.kind)) for (let j = 0; j < 16; j++) { const w = rng.range(2, 9), d = rng.range(2, 10), hgt = rng.range(1.5, 5), x = rng.range(-X + C + 8, X - C - 8), z = rng.range(-32, 32); if (r.kind === 'hall' && Math.abs(x) < 34) continue; k.box(at(x, Y + hgt, z), [w, hgt, d], rng.chance(0.3) ? RIB : OUT, q, { lo: 0.7, hi: 1.1 }); }
    if (r.kind === 'hall') { // its tower: a stepped bridge with dead windows, its mast bent
      k.loft([{ p: at(0, Y + 1, 2), w: 54, h: 66, c: 12 }, { p: at(0, Y + 26, 2), w: 46, h: 58, c: 10 }, { p: at(0, Y + 36, 4), w: 36, h: 40, c: 8 }], OUT, { up: V(0, 0, 1).applyQuaternion(q), split: 3 });
      k.loft([{ p: at(0, Y + 34, 8), w: 36, h: 36, c: 8 }, { p: at(0, Y + 52, 8), w: 38, h: 36, c: 9 }, { p: at(0, Y + 64, 9), w: 28, h: 24, c: 7 }], OUT, { up: V(0, 0, 1).applyQuaternion(q), split: 2 });
      for (let j = -3; j <= 3; j++) k.box(at(j * 4.4, Y + 50, -10.6), [1.8, 1.6, 0.6], 0x14171b, q); 
      k.bar(at(9, Y + 62, 14), at(12, Y + 92, 16), 1.6, 1.6, RIB, { up: V(0, 0, 1) }); k.bar(at(12, Y + 92, 16), at(24, Y + 104, 11), 1.2, 1.2, RIB, { up: V(0, 0, 1) }); k.bar(at(4, Y + 82, 15), at(19, Y + 84, 16), 1, 1, RIB);
    }
    if (i === 0) { // the prow: a long lower jaw under its open mouth
      k.loft([{ p: at(0, -Y + 13, -42), w: 92, h: 32, c: 9 }, { p: at(0, -Y + 13, -92), w: 64, h: 27, c: 8 }, { p: at(0, -Y + 9, -140), w: 36, h: 17, c: 5 }, { p: at(0, -Y + 5, -172), w: 8, h: 6, c: 2 }], IN, { split: 5, lo: 0.7, hi: 1.05 });
      for (const sx of [1, -1]) k.loft([{ p: at(sx * 34, -Y + 28, -40), w: 7, h: 10 }, { p: at(sx * 22, -Y + 24, -100), w: 6, h: 7 }, { p: at(sx * 10, -Y + 15, -146), w: 4, h: 4 }], RIB, { split: 3 });
    }
    if (i === plan.rooms.length - 1) for (const sx of [1, -1]) { // its engine pods, cold
      const px = sx * (X + 24), face = (z, w, hh, c2) => ({ p: at(px, -8, z), w, h: hh, c: c2 });
      k.loft([face(-70, 20, 26, 7), face(-54, 44, 56, 14), face(40, 52, 66, 17), face(74, 50, 64, 17), face(96, 38, 48, 13)], OUT, { split: 3 });
      for (const z of [-30, 6, 58]) k.loft([face(z, 56, 70, 18), face(z + 6, 56, 70, 18)], RIB);
      for (const y of [-22, 6]) { const c3 = (z, w) => ({ p: at(px, y, z), w, h: w, c: w * 0.3 }); k.loft([c3(94, 18), c3(102, 20), c3(122, 30)], RIB, { cap: false }); k.loft([c3(100, 15), c3(121, 27)], 0x1a1d21, { cap: false }); }
      k.bar(at(sx * (X - 4), 4, -20), at(px, 4, -20), 12, 22, RIB); k.bar(at(sx * (X - 4), 4, 30), at(px, 4, 30), 12, 22, RIB);
    }
  });
  // cables across the rooms, close to the walls' tops; a few pale lamps still lit, one amber mark deep inside
  for (const r of plan.rooms) {
    const q = r.turn ?? new THREE.Quaternion(), at = (x, y, z) => V(x, y, z).applyQuaternion(q).add(r.center);
    if (['hall', 'heart', 'roofless', 'sideless'].includes(r.kind)) {
      for (let i = 0; i < 3; i++) { const x0 = rng.range(-90, 90), z0 = rng.range(-36, 36); k.pipe([at(x0, 61, z0), at(x0 + rng.range(-8, 8), 50, z0 + 5), at(x0 + rng.range(-14, 14), rng.range(34, 46), z0 + 9)], 0.5, RIB, 5); }
      for (const z of [-26, 26]) { const c = at(-r.flip * (r.size[0] - WALL - 2.4), 14, z); lampsAt.push(c); k.lamp(c, V(0, 0, 3.4).applyQuaternion(q), V(0, 0.7, 0), 0xcfe0ea, 1.5); }
    }
    if (r.kind === 'way' || r.kind === 'twin') for (const n of r.nodes) for (const z of [-30, 0, 30]) { const c = n.clone().add(V(0, r.kind === 'way' ? 24.8 : 28.8, z).applyQuaternion(q)); lampsAt.push(c); k.lamp(c, V(2.6, 0, 0).applyQuaternion(q), V(0, 0, 0.7).applyQuaternion(q), 0xcfe0ea, 1.5); }
    if (r.find) { // the dead reactor, and the strongbox on it
      const b = r.find.clone();
      for (let i = 0; i < 5; i++) { const y = -52 + i * 15; k.loft([{ p: at(r.flip * 48, y, 0), w: 37, h: 37, c: 11 }, { p: at(r.flip * 48, y + 6, 0), w: 37, h: 37, c: 11 }], i % 2 ? RIB : OUT, { up: V(0, 0, 1) }); }
      k.box(b.clone().add(V(0, -13, 0)), [8, 4.5, 5.5], 0x8b9096, q, { lo: 0.9, hi: 1.1 }); k.box(b.clone().add(V(0, -8.2, 0)), [8.4, 0.9, 5.9], 0x3a3f47, q);
      for (const s of [1, -1]) k.lamp(b.clone().add(V(0, -13, s * 5.65).applyQuaternion(q)), V(5, 0, 0).applyQuaternion(q), V(0, 0.8, 0), 0xffa63c, 3.2);
      for (const s of [1, -1]) k.lamp(b.clone().add(V(s * 8.15, -13, 0).applyQuaternion(q)), V(0, 0, 3).applyQuaternion(q), V(0, 0.8, 0), 0xffa63c, 3.2);
      object.userData.find = b;
    }
  }
  // light, once: each face's sight of the sun and its share of open sky, by the sim's own solids
  const built = performance.now() - t0;
  const g = k.geometry(), p = g.attributes.position, n = g.attributes.normal, tris = p.count / 3, aSun = new Float32Array(p.count), aSky = new Float32Array(p.count);
  const cap = { ...createCapital(0, plan, V(0, 0, 0), new THREE.Quaternion(), 'compact'), arrival: 0 }, a = V(0, 0, 0), b = V(0, 0, 0), nn = V(0, 0, 0), d = V(0, 0, 0);
  const cache = new Map(), G = quick ? 9 : 3, rays = quick ? 8 : 14, dirs = Array.from({ length: rays }, (_, j) => { const u = -1 + (2 * (j + 0.5)) / rays, w = j * 2.39996; return V(Math.sqrt(1 - u * u) * Math.cos(w), u, Math.sqrt(1 - u * u) * Math.sin(w)); });
  let shot = 0;
  const lit = new Float32Array(p.count * 3), find = object.userData.find, mid = V(0, 0, 0);
  for (let t = 0; t < tris; t++) {
    mid.set(0, 0, 0); for (let i = 0; i < 3; i++) mid.add(b.fromBufferAttribute(p, t * 3 + i)); mid.multiplyScalar(1 / 3); nn.fromBufferAttribute(n, t * 3);
    for (let i = 0; i < 3; i++) { // each corner's own, a little in from it, so a shadow's edge crosses a plate and does not follow its triangles
      const j = t * 3 + i; a.fromBufferAttribute(p, j).lerp(mid, 0.12);
      const key = `${Math.round(a.x / G)},${Math.round(a.y / G)},${Math.round(a.z / G)},${Math.round(nn.x * 1.4)},${Math.round(nn.y * 1.4)},${Math.round(nn.z * 1.4)}`;
      let l = cache.get(key);
      if (!l) {
        const from = a.clone().addScaledVector(nn, 5.5);
        const up = nn.dot(sunDir) > -0.1 && shipHit(cap, from, d.copy(from).addScaledVector(sunDir, 1100), 0, 1) === null ? 1 : 0;
        let open = 0; for (const dir of dirs) { const sg = dir.dot(nn) < 0 ? -1 : 1; if (shipHit(cap, from, d.copy(from).addScaledVector(dir, 900 * sg), 0, 1) === null) open++; shot++; }
        cache.set(key, l = [up, open / rays]);
      }
      aSun[j] = l[0]; aSky[j] = l[1];
      const falls = (at, reach) => { d.copy(at).sub(a); const r = d.length(); return r > reach ? 0 : (1 - r / reach) ** 2 * (0.35 + 0.65 * Math.max(0, d.dot(nn) / (r + 1e-6))); };
      let lamp = 0; for (const at of lampsAt) lamp += falls(at, 62);
      const amber = find ? falls(find, 105) * 1.5 : 0;
      lit[j * 3] = lamp * 0.62 + amber * 1.9; lit[j * 3 + 1] = lamp * 0.72 + amber * 0.92; lit[j * 3 + 2] = lamp * 0.82 + amber * 0.26;
    }
  }
  g.setAttribute('aLit', new THREE.BufferAttribute(lit, 3));
  g.setAttribute('aSun', new THREE.BufferAttribute(aSun, 1));
  g.setAttribute('aSky', new THREE.BufferAttribute(aSky, 1));
  const mesh = new THREE.Mesh(g, glowMaterial([1.9, 0.95, 0.28], { fill: 0.55, sun: true })), lamps = k.lamps();
  object.add(mesh, lamps);
  object.userData = { ...object.userData, plan, cap, triangles: k.triangles(), solids: plan.solids.length, ms: performance.now() - t0, built, rays: shot };
  return object;
}
const _cap = new WeakMap();
function shipHitLocal(plan, p) {
  if (!_cap.has(plan)) _cap.set(plan, { ...createCapital(0, plan, V(0, 0, 0), new THREE.Quaternion(), 'compact'), arrival: 0 });
  return shipHit(_cap.get(plan), p, p.clone().add(V(0, 0.1, 0)), 0.2, 1) !== null;
}
void HIGH; void MODULE; void WALL; void WIDE;
