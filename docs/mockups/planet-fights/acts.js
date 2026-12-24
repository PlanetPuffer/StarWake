// The attacks, drawn: each walker's guns turned on you, and what they throw. Everything is in the game's own units and
// works on a walker (./walkers.js) already posed; the film uses the same pieces.
import * as THREE from 'three';
import { flare, plume, puffs, streak } from './fx.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const add = (color, k) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const bead = new THREE.SphereGeometry(1, 12, 10);
/** A tracer from `a` to `b`, `r` thick, tapered at both ends: the colour itself, a paler thread in it. (fx.js's streaks are white-hot, too much for many.) */
export function tracer(a, b, r, color, k = 1) {
  const g = new THREE.Group(), d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(l));
  for (const [w, c, o] of [[1, new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45).multiplyScalar(k * 1.2), 1], [2.5, new THREE.Color(color).multiplyScalar(k * 0.9), 0.55]]) { const m = new THREE.Mesh(bead, add(c, o)); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.copy(q); m.scale.set(r * w, l * 0.5, r * w); g.add(m); }
  return g;
}
/** Turns `part` (its barrels at -Z) toward `target`; `tilt` how much of the climb it can take. */
export function aimPart(part, target, tilt = 1) {
  part.parent.updateWorldMatrix(true, false);
  const d = part.parent.worldToLocal(target.clone()).sub(part.position);
  part.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)) * tilt, Math.atan2(-d.x, -d.z), 0, 'YXZ');
  part.updateWorldMatrix(true, true);
}
/** Where (`x`, `y`, `z`) of `part` is in the world, and which way its barrels look. */
export const mouth = (part, x, y, z) => ({ p: V(x, y, z).applyMatrix4(part.matrixWorld), d: V(0, 0, -1).transformDirection(part.matrixWorld) });

/** A gun just fired: its flash, `size` across, and the tongue of fire out of the barrel. */
export function flash({ p, d }, size, color = 0xff7a34) {
  const g = new THREE.Group();
  g.add(flare(p, size, color, 0.55), flare(p.clone().addScaledVector(d, size * 0.06), size * 0.3, 0xffe0b0, 0.9));
  for (let i = 0; i < 4; i++) g.add(flare(p.clone().addScaledVector(d, size * (0.12 + i * 0.09)), size * (0.26 - i * 0.045), color, 0.7));
  return g;
}
/** A burst of `n` rounds on their way from `p` to `to`, the first `from` of the way there and the last `till`, a little apart. */
export function stream(p, to, { n = 5, from = 0.1, till = 0.9, r = 0.32, long = 17, color = 0xff3a20, wander = 3, seed = 1 } = {}) {
  const g = new THREE.Group(), d = to.clone().sub(p), l = d.length(); d.divideScalar(l);
  for (let i = 0; i < n; i++) {
    const at = p.clone().addScaledVector(d, l * (from + ((till - from) * i) / Math.max(1, n - 1)) - long).add(V(Math.sin(i * 7.1 + seed) * wander, Math.sin(i * 4.3 + seed * 2) * wander, Math.cos(i * 5.9 + seed) * wander));
    g.add(tracer(at, at.clone().addScaledVector(d, long), r, color));
  }
  return g;
}
/** A shell and the hot air behind it, at `p` going `d`. */
export function shell(p, d, { size = 1, trail = 150 } = {}) {
  const g = new THREE.Group();
  g.add(tracer(p.clone().addScaledVector(d, -11 * size), p, 1.1 * size, 0xff7a30, 1), flare(p, 20 * size, 0xff8a40, 0.6));
  for (let i = 0, n = Math.max(12, Math.round(trail / 4)); i <= n; i++) { const k = i / n, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.22 * (1 - k), color: 0xb8aea2, rotation: i * 2.1 })); m.position.copy(p).addScaledVector(d, -16 * size - k * trail); m.scale.setScalar((6 + 12 * k) * size); g.add(m); }
  return g;
}
/** A flak round going off at `p`: a hard white heart, a black ball torn round it, splinters. */
export function flak(p, size = 26, seed = 1, age = 0.3) {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, r = size * 0.24 * (0.6 + age) * (0.4 + (i % 3) * 0.4), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.85 * (1 - age * 0.6), color: i % 3 ? 0x1c1a19 : 0x3a332e, rotation: a })); m.position.copy(p).add(V(Math.cos(a) * r, Math.sin(a * 1.7) * r, Math.sin(a) * r)); m.scale.setScalar(size * (0.45 + 0.3 * age)); g.add(m); }
  g.add(flare(p, size * 1.1 * (1 - age), 0xff8a40, 1.1 * (1 - age)));
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + seed, e = Math.sin(i * 3.1 + seed), d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); g.add(tracer(p.clone().addScaledVector(d, size * (0.3 + age * 0.4)), p.clone().addScaledVector(d, size * (0.38 + age * 0.45)), 0.1, 0xffa060, 0.8)); }
  return g;
}
/** A missile `t` of the way from `a` by `b` to `c`, its smoke behind it all the way it came. */
export function missile(a, b, c, t, { smoke = 0xc8c4be, wide = 6 } = {}) {
  const g = new THREE.Group(), at = (u) => a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u), p = at(t), d = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize();
  const n = Math.round(40 + 60 * t);
  for (let i = 0; i < n; i++) { const u = (t * i) / n, k = 1 - i / n, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.55 * (1 - k * 0.6), color: smoke, rotation: i * 1.9 })); m.position.copy(at(u)); m.scale.setScalar(wide * (0.8 + k * 1.9)); g.add(m); }
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 7, 10), new THREE.MeshBasicMaterial({ color: 0x8c8880 })); body.position.copy(p).addScaledVector(d, 3); body.quaternion.setFromUnitVectors(UP, d); g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2, 10), new THREE.MeshBasicMaterial({ color: 0x9a3a2c })); nose.position.copy(p).addScaledVector(d, 7.4); nose.quaternion.copy(body.quaternion); g.add(nose);
  g.add(flare(p, 9, 0xffa050, 0.9), tracer(p.clone().addScaledVector(d, -6), p, 0.45, 0xffa050, 1));
  return g;
}
/** A cutting beam from `a` to `b`: a white core in a hot sheath; where it meets the ground, `burn`. */
export function lance(a, b, { r = 1, color = 0xff5a24, burn = true } = {}) {
  const g = new THREE.Group();
  const sheath = streak(a, b, r, color, 0.9); sheath.children[0].material.color.set(color).lerp(new THREE.Color(0xffffff), 0.4).multiplyScalar(1.2); g.add(sheath, flare(a, 24, color, 0.8));
  if (burn) g.add(flare(b, 44, color, 0.8), plume(b, { high: 70, wide: 16, n: 14, color: 0x3a3028, opacity: 0.7, seed: 6 }));
  return g;
}
let sheetMap = null;
/** Fire that falls from the line `a`-`b` to the ground: bright at the top, torn at the foot. `t` how far along the line it has run. */
export function curtain(a, b, groundAt, { t = 0.6, color = 0xff7a34 } = {}) {
  if (!sheetMap) {
    const w = 256, h = 128, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), im = x.createImageData(w, h);
    for (let i = 0; i < w; i++) { const k = 0.45 + 0.3 * Math.sin(i * 0.31) + 0.25 * Math.sin(i * 0.83 + 1) + 0.2 * Math.sin(i * 1.7 + 2); for (let j = 0; j < h; j++) { const v = j / h, s = Math.max(0, k * (1.15 - v * 0.75) + 0.12 * Math.sin(j * 0.5 + i)); im.data.set([255, 200 + 55 * (1 - v), 170 + 60 * (1 - v), 255 * Math.min(1, s)], (j * w + i) * 4); } }
    x.putImageData(im, 0, 0); sheetMap = new THREE.CanvasTexture(c); sheetMap.colorSpace = THREE.SRGBColorSpace; sheetMap.wrapS = THREE.RepeatWrapping;
  }
  const g = new THREE.Group(), n = 28, across = b.clone().sub(a);
  for (const off of [-3, 0, 3]) {
    const pos = [], uv = [], ix = [], side = V(across.z, 0, -across.x).normalize().multiplyScalar(off);
    for (let i = 0; i <= n; i++) { const u = (i / n) * t, p = a.clone().addScaledVector(across, u).add(side), y = groundAt(p.x, p.z) - 2; pos.push(p.x, p.y, p.z, p.x + off * 1.4, y, p.z + off); uv.push(u * 5 + off, 1, u * 5 + off, 0); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); m.setIndex(ix);
    if (off === -3) { const back = new THREE.Mesh(m, new THREE.MeshBasicMaterial({ color: 0xa83a10, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, fog: false })); back.renderOrder = -1; g.add(back); } // so the sky does not show through it
    g.add(new THREE.Mesh(m, new THREE.MeshBasicMaterial({ map: sheetMap, color: new THREE.Color(color).multiplyScalar(1.25), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
  }
  for (let i = 0; i <= 7; i++) { const p = a.clone().addScaledVector(across, (i / 7) * t); p.y = groundAt(p.x, p.z) + 3; g.add(flare(p, 30, color, 0.45), plume(p, { high: 26, wide: 13, n: 7, color: 0x6a5240, opacity: 0.6, seed: i + 2 })); }
  const out = V(across.z, 0, -across.x).normalize();
  for (let i = 0; i < 90; i++) { // the fire itself, falling: long drops at every depth, thicker toward the foot
    const u = ((i * 0.618) % 1) * t * 1.02, p = a.clone().addScaledVector(across, u), y = groundAt(p.x, p.z), k = (i * 0.7549 + 0.3 * Math.sin(i * 5.1) + 1) % 1, top = p.y;
    p.addScaledVector(out, 16 * Math.sin(i * 2.4) * (0.4 + k)).setY(top + (y - top) * k);
    g.add(tracer(p, p.clone().add(V(0, -(9 + 10 * ((i * 0.27) % 1)), 0)), 0.35 + 0.35 * ((i * 0.77) % 1), i % 3 ? 0xff6a20 : 0xffb050, 0.7));
  }
  for (let i = 0; i < 14; i++) { const p = a.clone().addScaledVector(across, ((i + 0.5) / 14) * t).addScaledVector(out, 10 * Math.sin(i * 2.1)); p.y = groundAt(p.x, p.z) + 6 + 5 * Math.sin(i * 3.3); g.add(flare(p, 30 + 12 * Math.sin(i * 1.7), 0xff7020, 0.5)); }
  g.add(flare(a.clone().addScaledVector(across, t), 40, 0xffa060, 0.8));
  return g;
}
/** The ring of dust and thrown stone a stamped foot sends out, `r` across the ground from `at`. */
export function ring(at, r, groundAt, color = 0xc09468) {
  const g = new THREE.Group(), n = 34;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; g.add(plume(V(x, groundAt(x, z) - 3, z), { high: 24, wide: 11, n: 5, color, opacity: 0.8, seed: i + 1, spread: 1.6 })); }
  return g;
}
let sprayMap = null;
/** Thrown water: fine upright streaks that fade at every edge. */
function spray() {
  if (sprayMap) return sprayMap;
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), im = x.createImageData(n, n), hash = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return h - Math.floor(h); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = Math.hypot(i - 64, j - 64) / 64, k = 0.55 + 0.3 * hash(i >> 1, j >> 4) + 0.25 * hash(i, j >> 2); im.data.set([255, 255, 255, 255 * Math.max(0, 1 - r * r) ** 1.4 * k], (j * n + i) * 4); }
  x.putImageData(im, 0, 0);
  return sprayMap = new THREE.CanvasTexture(c);
}
/** White water thrown up at `p`, `high` tall: a wide foot, a narrow stem, a crown that breaks and falls outward. */
export function spout(p, high = 120, seed = 1) {
  const g = new THREE.Group(), s = high / 120, put = (x, y, z, w, h, o, turn, tint = 1) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: spray(), fog: false, transparent: true, depthWrite: false, opacity: o, color: new THREE.Color(0.5, 0.58, 0.63).multiplyScalar(tint), rotation: turn })); m.position.copy(p).add(V(x, y, z)); m.scale.set(w, h, 1); g.add(m); };
  for (let i = 0; i < 46; i++) { const k = i / 45, a = i * 2.4 + seed, r = s * (8 * (1 - k) ** 3 + 2 + 12 * Math.max(0, k - 0.65)); put(Math.cos(a) * r, s * 21 + k * (high * 0.95 - s * 21), Math.sin(a) * r, s * (15 + 12 * (1 - k) ** 2), s * 46, 0.62 - 0.35 * k, -Math.cos(a) * 0.16 * k, 0.6 + 0.6 * ((i * 0.618) % 1)); }
  for (let i = 0; i < 44; i++) { const a = i * 0.143 * 2.4, k = (i * 0.618) % 1, out = Math.cos(a), h = 12 + 12 * (1 - k); put(out * s * (8 + 20 * k), h * 0.46 * s, Math.sin(a) * s * (8 + 20 * k), 15 * s, h * s, 0.55 - 0.3 * k, -out * 0.35, 0.7 + 0.5 * ((i * 0.38) % 1)); }
  for (let i = 0; i < 40; i++) { const a = i * 2.4 + seed, k = (i * 0.38) % 1, out = Math.cos(a); put(out * s * (8 + 22 * k), high * (1.02 - 0.45 * k * k), Math.sin(a) * s * (8 + 22 * k), 7 * s, 26 * s, 0.34 - 0.2 * k, -out * 0.5); }
  return g;
}
/** Guns `list` (barrels ending at `muzzles`, at -Z) turned on `aim`, each barrel's shell on its way to it. */
export function volley(list, muzzles, aim, { gone = [0.45, 0.7, 0.58, 0.78], size = 1.0, spread = 16 } = {}) {
  const g = new THREE.Group(); let n = 0;
  for (const t of list) { aimPart(t, aim, 0.7); for (const at of muzzles) { const q = mouth(t, ...at), i = n++, to = aim.clone().add(V(Math.sin(i * 2.3) * spread, Math.cos(i * 1.7) * spread * 0.5, Math.cos(i * 2.9) * spread)), d = to.clone().sub(q.p), l = d.length(); g.add(flash(q, 30), plume(q.p, { high: 14, wide: 8, n: 6, color: 0xb8b8b4, opacity: 0.4, seed: i }), shell(q.p.clone().addScaledVector(d.divideScalar(l), l * gone[i % 4]), d, { size, trail: 90 })); } }
  return g;
}
/** Your own shots from `you`, stopped on `at` (a point on some armour) in sparks. */
export function stopped(you, at, seed = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const a = you.clone().add(V(i % 2 ? 2.4 : -2.4, -0.5, 0)), d = at.clone().sub(a), l = d.length(), p = a.addScaledVector(d.divideScalar(l), l * (0.2 + i * 0.15)); g.add(tracer(p, p.clone().addScaledVector(d, 5), 0.16, 0x50c8ff)); }
  g.add(flare(at, 9, 0x9ad8ff, 0.8));
  for (let i = 0; i < 12; i++) { const a = i * 0.52 + seed, back = you.clone().sub(at).normalize(), d = back.multiplyScalar(0.7).add(V(Math.cos(a), Math.sin(a), Math.sin(a * 2))).normalize(); g.add(tracer(at.clone().addScaledVector(d, 1 + (i % 3)), at.clone().addScaledVector(d, 3.5 + (i % 4)), 0.05, 0xffc890)); }
  return g;
}

/** Walker `w` (design `id`) turned on `you`, firing its own attack: the pieces to add. `o.act` may name another. */
export function attack(w, id, you, terrain, o = {}) {
  const g = new THREE.Group(), m = w.parts, ground = (x, z) => terrain.surfaceAt(x, z), by = o.by ?? [16, 5, 0];
  const to = w.body.getWorldPosition(V(0, 0, 0)).sub(you).setY(0).normalize(), side = V(-to.z, 0, to.x), beside = (x, y, z = 0) => you.clone().addScaledVector(side, x).addScaledVector(to, z).add(V(0, y, 0));
  const guns = (list, w_, so = {}) => { // the turrets that bear on you, their bursts on the way
    const all = list.map((t) => ({ t, d: t.getWorldPosition(V(0, 0, 0)).distanceTo(you) })).sort((a, b) => a.d - b.d).slice(0, o.bear ?? 2);
    all.forEach(({ t }, i) => { aimPart(t, beside([-9, 12, -3, 8][i], [7, -4, 11, 2][i]), 0.9); for (const x of [-0.18, 0.18]) { const q = mouth(t, x * w_, 0.28 * w_, -2.2 * w_); g.add(flash(q, 13)); g.add(stream(q.p, beside([-9, 12, -3, 8][i] + x * 6, [7, -4, 11, 2][i]), { n: 6, from: 0.08 + i * 0.05, till: 0.72 + i * 0.03, seed: i * 3 + x, ...so })); } });
  };
  const act = o.act ?? id;
  if (act === 'siege') {
    const aim = beside(...by); aimPart(m.gun, aim);
    const q = mouth(m.gun, 0, 0, -15.4), l = aim.distanceTo(q.p), d = aim.clone().sub(q.p).normalize();
    g.add(flash(q, 90), plume(q.p.clone().addScaledVector(d, 10), { high: 26, wide: 18, n: 9, color: 0x9a9086, opacity: 0.35, seed: 3 }));
    for (const s of [-1, 1]) for (let k = 1; k < 5; k++) g.add(flare(q.p.clone().addScaledVector(d, -14).add(V(d.z * s * k * 6, k, -d.x * s * k * 6)), 22 - k * 3.4, 0xff7a34, 0.6)); // the brake at its muzzle throws fire to both sides
    g.add(shell(q.p.clone().addScaledVector(d, l * (o.gone ?? 0.72)), d, { trail: l * 0.5 }));
    if (o.guns !== false) guns(m.turrets, 0.8);
  }
  if (act === 'canister') { // the same barrel, loaded for close work: a cone of small rounds
    const aim = beside(...by); aimPart(m.gun, aim);
    const q = mouth(m.gun, 0, 0, -15.4), l = aim.distanceTo(q.p);
    g.add(flash(q, 80));
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 6 + 30 * Math.sqrt(i / 22), to_ = aim.clone().addScaledVector(side, Math.cos(a) * r).add(V(0, Math.sin(a) * r * 0.7, 0)), d = to_.clone().sub(q.p).normalize(), p = q.p.clone().addScaledVector(d, l * (0.3 + 0.42 * ((i * 0.618) % 1))); g.add(tracer(p, p.clone().addScaledVector(d, 13), 0.42, 0xff8a30)); }
    guns(m.turrets, 0.8);
  }
  if (act === 'keep') {
    guns(m.turrets, 1.15, { r: 0.6 });
    const c = w.body.localToWorld(V(0, 9.5, 0));
    (o.salvo ?? [[-70, 20, 0.6], [60, 30, 0.72], [110, 10, 0.5], [-34, 40, 0.8]]).forEach(([x, y, t], i) => { const a = c.clone().add(V(Math.sin(i * 1.6) * 12, 4, Math.cos(i * 1.6) * 12)); g.add(missile(a, a.clone().addScaledVector(side, x * 1.7).add(V(0, 24 + y, 0)), beside(x * 0.3, 10), t), flare(a, 14, 0xffb060, 0.5)); });
  }
  if (act === 'gantry') {
    const aim = beside(...by), q0 = m.gun.getWorldPosition(V(0, 0, 0)); aim.y = Math.min(aim.y, q0.y - 10);
    aimPart(m.gun, aim, 0); m.gun.rotation.x = 0; m.gun.updateWorldMatrix(true, true);
    for (const x of [-0.4, 0.4]) { const q = mouth(m.gun, x, -1.75, -7.5), d = aim.clone().sub(q.p).normalize(), e = q.p.clone(); let n = 0; while (n++ < 400 && e.y > ground(e.x, e.z)) e.addScaledVector(d, 4); g.add(lance(q.p, e, { r: 0.75, burn: x > 0 && n < 400 })); }
    if (o.scar) for (let i = 1; i < 12; i++) { const p = beside(by[0] + o.scar * i * 0.09, 0, -40 + i * 7); p.y = ground(p.x, p.z) + 1; g.add(flare(p, 14, 0xff7a30, 0.6 - i * 0.04), plume(p, { high: 34, wide: 8, n: 7, color: 0x4a3c30, opacity: 0.6 - i * 0.03, seed: i })); }
    guns(m.turrets, 0.9);
  }
  if (act === 'curtain') { const a = w.body.localToWorld(V(-5.6, -1.0, 0)), b = w.body.localToWorld(V(5.6, -1.0, 0)); g.add(curtain(a, b, ground, { t: o.t ?? 0.62 })); guns(m.turrets, 0.9); }
  for (const [x, y, z, size = 26, age = 0.3] of o.flak ?? []) g.add(flak(beside(x, y, z), size, x + y, age));
  if (o.stamp) g.add(ring(w.body.getWorldPosition(V(0, 0, 0)), o.stamp, ground));
  return g;
}
