// The page side of draw.mjs: the ground war's scenes, stood on the game's own planet (scripts/studio/yard.js takes the picture). A scene is laid out in a
// field's own terms: `u` along it, away from you, `v` across it, `up` over the ground there. What burns, smokes and is fired is drawn for the picture.
import '../../../scripts/studio/yard.js';
import * as THREE from 'three';
import { topAt } from '../../../src/gen/baseplan.js';
import { createDome } from '../../../src/render/base/smoke.js';
import { LAMPS, burn as sooted, createNoise, skinMaterial } from '../../../src/render/base/skin.js';
import { PLANS, buildTown, townHigh } from './town.js';

const BLUE = [0.45, 0.95, 2.6], ORANGE = [2.9, 1.05, 0.25], SMOKE = [0.09, 0.085, 0.08], GREY = [0.42, 0.4, 0.38];
let O = null, dir = null, extras = null, rnd = null;
const seeded = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const CAIRN = { surfaceAt: (x, z) => topAt(x, z), plan: { biome: 'cairn', wind: 0.6 } };
let cairn = false;
const terrain = () => (cairn ? CAIRN : starwake.sim.terrain);
const spot = (u, v) => [O[0] + u * dir[0] - v * dir[1], O[1] + u * dir[1] + v * dir[0]];
const high = (u, v) => terrain().surfaceAt(...spot(u, v));
const place = (u, v, up = 0) => { const [x, z] = spot(u, v); return new THREE.Vector3(x, terrain().surfaceAt(x, z) + heaped(u, v) + up, z); };
/** The field for a scene: the strip `long` by `wide` with the gentlest ground, looking the way the light flatters. */
function lay(long, wide, seed = 7) {
  const r = seeded(seed), t = terrain(), sun = t.plan.sunAzimuth;
  const kept = starwake.sim.clearings, domes = starwake.sim.domes;
  let best = null;
  const big = long >= 1000; // a town wants a clear place more than a gentle one
  for (let k = 0; k < (big ? 6000 : 900); k++) {
    const a = r() * Math.PI * 2, d = [Math.cos(a), Math.sin(a)], o = [(r() - 0.5) * 2200, (r() - 0.5) * 2200];
    if (Math.max(Math.abs(o[0] + d[0] * long), Math.abs(o[1] + d[1] * long)) > 1700) continue;
    const within = (c, r) => { const x = c.x - o[0], z = c.z - o[1], u = x * d[0] + z * d[1], v = z * d[0] - x * d[1]; return u > -r - 60 && u < long + 200 + r && Math.abs(v) < wide / 2 + r + 60; };
    let bad = kept.filter((c) => within(c, c.r)).length * (big ? 40 : 6) + domes.filter((m) => { const x = m.center.x - o[0], z = m.center.z - o[1], u = x * d[0] + z * d[1]; return u > -200 && u < 1700 && Math.abs(z * d[0] - x * d[1]) < 400 + u * 0.6; }).length * 60, lo = 1e9, hi = -1e9;
    for (let u = 0; u <= long; u += 45) for (let v = -wide / 2; v <= wide / 2; v += 45) {
      const x = o[0] + u * d[0] - v * d[1], z = o[1] + u * d[1] + v * d[0], h = t.surfaceAt(x, z);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      bad += Math.max(0, Math.hypot(t.surfaceAt(x + 12, z) - h, t.surfaceAt(x, z + 12) - h) / 12 - 0.16) + (t.liquidAt(x, z) ? 1 : 0);
    }
    const lit = Math.abs(Math.cos(Math.atan2(d[1], d[0]) - sun)); // the sun from the side
    const cost = bad + (hi - lo) * (big ? 0.8 : 0.06) + lit * 5;
    if (!best || cost < best.cost) best = { cost, o, d, hi: hi - lo };
  }
  O = best.o; dir = best.d;
}

// ---------- smoke, dust, fire and shot ----------
let soft = null;
const softly = () => (soft ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = seeded(5); for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = r() * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = 12 + r() * 18, f = g.createRadialGradient(x, y, 0, x, y, s), k = 205 + Math.round(r() * 50); f.addColorStop(0, `rgba(${k},${k},${k},.2)`); f.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = f; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })());
function puff(at, size, colour, alpha, add = false) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softly(), color: new THREE.Color(...colour), opacity: alpha, transparent: true, depthWrite: false, rotation: rnd() * 6.28, fog: !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.position.copy(at); m.scale.setScalar(size); m.renderOrder = add ? 7 : 6; extras.add(m);
}
const wind = () => { const w = terrain().plan.wind; return [Math.cos(w), Math.sin(w)]; };
function column(u, v, tall, wide, colour = SMOKE, alpha = 0.6) { plume(place(u, v, 2), tall, wide, colour, alpha); }
function plume(foot, tall, wide, colour = SMOKE, alpha = 0.6) {
  const [wx, wz] = wind(), n = Math.round(14 + tall / 9);
  for (let i = 0; i < n; i++) { const t = i / n, lean = tall * 0.6 * t ** 1.4; puff(new THREE.Vector3(foot.x + wx * lean + (rnd() - 0.5) * wide * t, foot.y + tall * t, foot.z + wz * lean + (rnd() - 0.5) * wide * t), wide * (0.45 + 1.5 * t) * (0.8 + rnd() * 0.5), colour.map((c) => c * (1 + 1.3 * t)), alpha * (1 - 0.75 * t)); }
}
function fire(u, v, size, up = 0) { blaze(place(u, v, up), size); }
function blaze(p, size) {
  for (let i = 0; i < 7; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * size * 1.3, size * (0.5 + rnd() * 1.6), (rnd() - 0.5) * size * 1.3)), size * (0.9 + rnd() * 0.9), [0.05, 0.045, 0.04], 0.62);
  puff(p.clone().setY(p.y + size * 0.4), size * 2, [0.7, 0.24, 0.05], 0.6, true); for (let i = 0; i < 12; i++) { const h = rnd(); puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * size * 1.2 * (1 - h * 0.6), h * size * 1.1, (rnd() - 0.5) * size * 1.2 * (1 - h * 0.6))), size * (1 - 0.6 * h) * (0.7 + rnd() * 0.6), h < 0.3 ? [1.5, 0.75, 0.2] : [1, 0.27, 0.05], 0.5, true); }
}
function burst(u, v, up, size = 14) { const p = place(u, v, up); for (let i = 0; i < 9; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * size, (rnd() - 0.5) * size, (rnd() - 0.5) * size)), size * (0.8 + rnd() * 0.6), [0.1, 0.095, 0.09], 0.7); if (rnd() < 0.36) puff(p, size * 0.5, [2, 1, 0.35], 0.8, true); }
/** The dust behind a vehicle at (u, v) that drives the way `way` (1 ahead). */
function dust(u, v, way, long = 60, size = 9) { const c = terrain().plan.biome === 'ice' ? [0.86, 0.9, 0.95] : [0.55, 0.41, 0.27]; for (let i = 0; i < 12; i++) { const t = i / 12; puff(place(u - way * (9 + long * t), v + (rnd() - 0.5) * 6 * (1 + t), 2 + 5 * t), size * (0.9 + 2.2 * t), c, 0.62 * (1 - t)); } }
const boxes = new THREE.BoxGeometry(1, 1, 1);
/** `n` rounds in the air on the way from `a` to `b` (places), `arc` high in the middle. */
function rounds(a, b, colour, n = 4, long = 9, thick = 0.8, arc = 0, [from, to] = [0.1, 0.95]) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...colour), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), at = (t) => a.clone().lerp(b, t).add(new THREE.Vector3(0, arc * 4 * t * (1 - t), 0));
  for (let i = 0; i < n; i++) { const t = from + ((to - from) * (i + rnd() * 0.5)) / n, m = new THREE.Mesh(boxes, mat), p = at(t); m.position.copy(p); m.lookAt(at(t + 0.01)); m.scale.set(thick, thick, long); m.renderOrder = 8; extras.add(m); puff(p, thick * 6, colour.map((c) => c * 0.5), 0.5, true); }
}
const flash = (at, colour, size) => puff(at, size, colour, 1, true);
/** Black ground where something burst. */
function burnt(u, v, r) {
  const [x, z] = spot(u, v), g = new THREE.PlaneGeometry(r * 2, r * 2, 8, 8).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, terrain().surfaceAt(x + p.getX(i), z + p.getZ(i)) + 0.5);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: softly(), color: 0x0c0a08, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, 0, z); m.renderOrder = 1; extras.add(m);
}
function dome(u, v, r) { const p = place(u, v), m = createDome([p.x, p.y - 2, p.z], r); extras.add(m); }

// ---------- what stands ----------
let things = [];
const facing = (way) => { const [dx, dz] = [dir[0] * Math.cos(way) - dir[1] * Math.sin(way), dir[1] * Math.cos(way) + dir[0] * Math.sin(way)]; return [Math.atan2(-dx, -dz), dx, dz]; };
/** Model `name` at (u, v), turned `way` radians from looking down the field; it lies along the ground when `tilts`. */
function put(name, u, v, { way = 0, up = 0, state, scale, tilts = false } = {}) {
  const [yaw] = facing(way), p = place(u, v, up);
  const c = Math.cos(way) * 7, s = Math.sin(way) * 7, h = (a, b) => place(u + a, v + b).y;
  const pitch = tilts ? Math.atan2(h(c, s) - h(-c, -s), 14) : 0, roll = tilts ? Math.atan2(h(s, -c) - h(-s, c), 14) * -1 : 0;
  things.push({ name, at: p.toArray(), yaw, pitch, roll, state: { burn: 0, ...state }, scale });
}
const PI = Math.PI;
const guns = (yaw = 0, pitch = 0.05) => ({ turretYaw: yaw, turretPitch: pitch });
/** A vehicle of an army on its way (`way` 1: yours). */
function drive(side, kind, u, v, way, { moving = true, aim = 0, fires = null, state } = {}) {
  put(`attacker ${side} ${kind}`, u, v, { way: way > 0 ? 0 : PI, tilts: true, state: { ...guns(aim), ...state } });
  if (moving) dust(u, v, way);
  if (fires) { const a = place(u + way * 12, v, 6), c = side === 'compact' ? BLUE : ORANGE; flash(a, c.map((x) => x * 0.7), 8); rounds(a, place(...fires), c, 3, 10, 1); }
}
function post(side, u, v, way, { broken = false } = {}) {
  const w = way > 0 ? 0 : PI;
  put(`${side} mast`, u, v + 40, { way: w });
  put(`${side} bunker`, u + way * 26, v - 120, { way: w }); put(`${side} flak`, u, v + 120, { way: w, scale: 3.2, state: guns(0.4, 0.7) });
  if (broken) { fire(u + way * 26, v - 120, 16); column(u + way * 26, v - 120, 150, 30); }
}

// ---------- the ground after weeks of it: one mesh, dug and heaped ----------
const CELL = 3.4, DEEP = 5.5, FROM = 40;
let WIDE = 300, bed = null; // `bed`: a town's own ground, { u: its gate, side, y }
let dug = null, holes = [], cuts = [], roads = [];
const noise = (x, y) => { const f = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return n - Math.floor(n); }, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b); return (f(i, j) * (1 - p) + f(i + 1, j) * p) * (1 - q) + (f(i, j + 1) * (1 - p) + f(i + 1, j + 1) * p) * q; };
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const crater = (u, v, r) => holes.push([u, v, r]);
/** A zigzag trench from v0 to v1 at `u`; its parapet is higher toward the enemy (`way`). */
function trench(u, v0, v1, way) { const pts = []; for (let v = v0, i = 0; v <= v1; v += 13, i++) pts.push([u + (i % 4 < 2 ? 0 : 10) + (rnd() - 0.5) * 3, v]); cuts.push([pts, way]); }
const ruts = (pts) => roads.push(pts);
/** How far (u, v) is from the line through `pts`, and on which side. */
function off(pts, u, v) { let best = 1e9, side = 1; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], x = c - a, y = d - b, t = Math.max(0, Math.min(1, ((u - a) * x + (v - b) * y) / (x * x + y * y))), m = Math.hypot(u - a - x * t, v - b - y * t); if (m < best) { best = m; side = Math.sign((u - a) * y - (v - b) * x) || 1; } } return [best, side]; }
/** Works the field out: height over the land and colour of each point. */
function dig(line, long) {
  const nu = Math.round(long / CELL), nv = Math.round((WIDE * 2) / CELL), up = new Float32Array((nu + 1) * (nv + 1)), tone = new Float32Array(up.length * 4);
  const mix = (c, d, t) => c.map((q, n) => q + (d[n] - q) * t);
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = FROM + i * CELL, v = -WIDE + j * CELL, k = i * (nv + 1) + j, ragged = (noise(u / 21, v / 21) - 0.5) * 70, edge = smooth(0, 60, Math.min(u - FROM, FROM + long - u, WIDE - Math.abs(v)) - 12 + ragged * 0.7);
    let h = 0, black = 0, turned = 0, rut = 0;
    for (const [cu, cv, r] of holes) {
      const x = u - cu, y = v - cv, d2 = x * x + y * y;
      if (d2 > r * r * 6.5) continue;
      const a = Math.atan2(y, x), t = Math.sqrt(d2) / (r * (0.88 + 0.24 * noise(a * 2.2 + cu, cv)));
      if (t < 1) h -= Math.min(DEEP, r * 0.5) * (1 - t * t);
      h += r * 0.17 * Math.exp(-(((t - 1.08) / 0.24) ** 2)); black = Math.max(black, 1 - smooth(0.25, 1.05, t)); turned = Math.max(turned, 1 - smooth(1, 2.4, t * (0.75 + 0.6 * noise(a * 5 + cv, cu))));
    }
    for (const [pts, way] of cuts) { const [d, s] = off(pts, u, v); if (d > 16) continue; h += (d < 3.4 ? -DEEP : 0) + (s * way > 0 ? 3.6 : 2) * Math.exp(-(((d - 7) / 3) ** 2)); black = Math.max(black, 1 - smooth(2.6, 4.6, d)); turned = Math.max(turned, 1 - smooth(8, 15, d)); }
    for (const pts of roads) { const [d] = off(pts, u, v); rut = Math.max(rut, Math.exp(-(((d - 3.4) / 1.5) ** 2))); }
    h -= rut * 0.7;
    const near = Math.exp(-(((u - line) / 190) ** 2)), grime = Math.min(1, 0.32 + 0.6 * near + (noise(u / 34, v / 34) - 0.5) * 0.7 + (noise(u / 9, v / 9) - 0.5) * 0.35), fine = 0.8 + 0.4 * noise(u / 3.1, v / 3.1);
    up[k] = edge * (DEEP + 1 + Math.max(-DEEP, h) + (noise(u / 13, v / 13) - 0.5) * 2.4 * near);
    let c = mix([0.47, 0.3, 0.17], [0.2, 0.125, 0.075], grime); c = mix(c, [0.36, 0.22, 0.125], turned * 0.55); c = mix(c, [0.13, 0.08, 0.05], rut * 0.75); c = mix(c, [0.035, 0.027, 0.022], black * 0.92);
    tone.set([...c.map((q) => q * fine), edge * Math.min(1, 0.35 + 0.65 * smooth(-0.1, 0.45, grime + black + turned + rut * 0.6))], k * 4);
  }
  if (bed) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = FROM + i * CELL, v = -WIDE + j * CELL, k = i * (nv + 1) + j, k1 = smooth(bed.u - 330, bed.u - 130, u) * (1 - smooth(WIDE - 110, WIDE - 8, Math.abs(v))) * (1 - smooth(FROM + long - 90, FROM + long - 6, u)); up[k] += k1 * (bed.y - high(u, v) - (DEEP + 1) * 0.9); }
  dug = { nu, nv, up, tone };
}
/** How far the dug ground stands over the land at (u, v). */
function heaped(u, v, bare = false) {
  if (!dug) return 0;
  if (bed && !bare && u - bed.u > 6 && u - bed.u < 330 && Math.abs(v) < 262) { const y = townHigh(bed.side, -v, u - bed.u); if (y || u - bed.u > 22) return bed.y + Math.max(1.8, y) + 0.4 - high(u, v); }
  const i = (u - FROM) / CELL, j = (v + WIDE) / CELL, a = Math.floor(i), b = Math.floor(j), at = (p, q) => dug.up[p * (dug.nv + 1) + q], x = i - a, y = j - b;
  return a < 0 || b < 0 || a >= dug.nu || b >= dug.nv ? 0 : (at(a, b) * (1 - x) + at(a + 1, b) * x) * (1 - y) + (at(a, b + 1) * (1 - x) + at(a + 1, b + 1) * x) * y;
}
/** Clods and stones, for close by. */
let grit = null;
function gritty() {
  if (grit) return grit;
  const c = document.createElement('canvas'), n = c.width = c.height = 512, g = c.getContext('2d'), r = seeded(3); g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9000; i++) { const x = r() * n, y = r() * n, q = 0.6 + r() ** 5 * 5, d = r() > 0.5, a = 0.05 + r() * 0.13; for (const [ox, oy] of [[0, 0], [n, 0], [0, n], [-n, 0], [0, -n]]) { g.fillStyle = d ? `rgba(255,250,240,${a})` : `rgba(10,5,0,${a * 1.5})`; g.beginPath(); g.ellipse(x + ox, y + oy, q, q * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill(); } }
  grit = new THREE.CanvasTexture(c); grit.wrapS = grit.wrapT = THREE.RepeatWrapping; grit.anisotropy = 8; grit.colorSpace = THREE.SRGBColorSpace; return grit;
}
function showDug() {
  const { nu, nv, tone } = dug, pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = FROM + i * CELL, v = -WIDE + j * CELL, [x, z] = spot(u, v); pos.push(x, high(u, v) + heaped(u, v, true) + 0.9, z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = i * (nv + 1) + j; if (tone[p * 4 + 3] + tone[(p + 1) * 4 + 3] + tone[(p + nv + 1) * 4 + 3] > 0.01) idx.push(p, p + 1, p + nv + 1, p + 1, p + nv + 2, p + nv + 1); }
  const g = new THREE.BufferGeometry(), uv = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) uv.push((i * CELL) / 46, (j * CELL) / 46);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 4)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(Math.floor(pos.length / 6)) < 0) { g.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, map: gritty() })); m.renderOrder = 1; m.receiveShadow = true; extras.add(m);
}
// Beams of steel and timber, all one draw: traps, stakes, wire, stumps.
let beams = null;
const lineUp = new THREE.Vector3(0, 1, 0);
function bar(a, b, w, shade = 0.12) { const m = new THREE.Matrix4(), d = b.clone().sub(a); m.compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(lineUp, d.clone().normalize()), new THREE.Vector3(w, d.length(), w)); beams.push([m, shade]); }
const stake = (p, w, h, lean) => bar(p, p.clone().add(new THREE.Vector3((rnd() - 0.5) * h * lean * 4, h, (rnd() - 0.5) * h * lean * 4)), w, 0.07 + rnd() * 0.05);
function trap(u, v, l = 7) { const p = place(u, v, l * 0.34), a = rnd() * 6; for (let i = 0; i < 3; i++) { const b = a + (i * Math.PI * 2) / 3, d = new THREE.Vector3(Math.cos(b) * 0.8, 0.6, Math.sin(b) * 0.8).multiplyScalar(l / 2); bar(p.clone().sub(d), p.clone().add(d), 0.75, 0.13 + rnd() * 0.08); } }
function wire(u, v0, v1) { let last = null; for (let v = v0; v < v1; v += 9) { const p = place(u + (rnd() - 0.5) * 5, v), top = p.clone().add(new THREE.Vector3(rnd() - 0.5, 3.2, rnd() - 0.5)); bar(p, top, 0.35, 0.08); if (last && rnd() > 0.45) { bar(last, top, 0.16, 0.1); bar(last.clone().setY(last.y - 1.6), top, 0.14, 0.1); bar(last, top.clone().setY(top.y - 2.2), 0.14, 0.1); } last = top; } }
function settle() {
  if (dug) showDug();
  const many = new THREE.InstancedMesh(boxes, new THREE.MeshLambertMaterial({ color: 0xffffff }), beams.length); beams.forEach(([q, w], i) => { many.setMatrixAt(i, q); many.setColorAt(i, new THREE.Color(w, w * 0.92, w * 0.85)); }); many.castShadow = true; many.frustumCulled = false; extras.add(many);
}

// ---------- what goes off ----------
/** Earth in the air: jets of clods out of one spot, drawn once and stood up wherever a shell goes in (four of them, so no two alike side by side). */
const jets = [], JETS = [[0.4, 1, 0], [1.35, 0.72, 0.1], [0.7, 0.95, 0.42], [0.95, 0.85, -0.3]]; // [how wide it opens, how high, which way it leans]
function jet(i) {
  if (jets[i]) return jets[i];
  const c = document.createElement('canvas'), n = c.width = c.height = 512, g = c.getContext('2d'), r = seeded(40 + i * 7), [open, tall, lean] = JETS[i], blob = (x, y, w, l, a) => { const f = g.createRadialGradient(x, y, 0, x, y, w); f.addColorStop(0, `rgba(${l * 1.45 | 0},${l | 0},${l * 0.64 | 0},${a})`); f.addColorStop(0.55, `rgba(${l * 1.45 | 0},${l | 0},${l * 0.64 | 0},${a * 0.7})`); f.addColorStop(1, 'rgba(40,28,18,0)'); g.fillStyle = f; g.fillRect(x - w, y - w, w * 2, w * 2); };
  const fly = (a, v, t) => [n / 2 + Math.sin(a) * v * t * n * 0.9, n * 0.98 - (Math.cos(a) * v * t * 2.3 - 1.25 * t * t * v) * n * 0.98 * tall];
  for (let k = 0; k < 520; k++) { const a = lean + (r() + r() + r() - 1.5) * open, v = 0.35 + 0.65 * r(), t = r() ** 0.8, [x, y] = fly(a, v, t); blob(x, y, (30 - 19 * t) * (0.5 + r()), 14 + r() * 30 + 14 * t, 0.95 * (1 - 0.5 * t)); } // the body of it: soft, lighter where it thins
  for (let k = 0; k < 420; k++) { const a = lean + (r() - 0.5) * open * 2.3, v = 0.5 + 0.6 * r(), t = 0.35 + 0.65 * r(), [x, y] = fly(a, v, t), w = 2 + r() ** 2 * 9; g.fillStyle = `rgba(${26 + r() * 40 | 0},${18 + r() * 24 | 0},${12 + r() * 10 | 0},${0.6 + r() * 0.4})`; g.save(); g.translate(x, y); g.rotate(r() * 6); g.fillRect(-w / 2, -w / 3, w, w * 0.66); g.restore(); } // clods
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (jets[i] = t);
}
let gone = 0;
/** A shell gone into the ground, `t` of the way through its rise and fall: earth thrown up, its flash at first, its dust at the end. */
function spout(u, v, size = 1, t = 0.4) {
  if (gone % 3 === 2) { gone++; const q = place(u, v, 4); for (let i = 0; i < 16; i++) puff(q.clone().add(new THREE.Vector3((rnd() - 0.5) * 24 * size, rnd() * 34 * size, (rnd() - 0.5) * 24 * size)), size * (14 + rnd() * 16), [0.07, 0.055, 0.045], 0.75); fire(u, v, 9 * size); return; }
  const p = place(u, v), high = 58 * size * Math.sin(Math.min(1, 0.25 + t) * Math.PI * 0.55);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: jet(gone++ % 4), transparent: true, depthWrite: false, opacity: 1 - Math.max(0, t - 0.5), rotation: (rnd() - 0.5) * 0.6 })); m.center.set(0.5, 0.03); m.position.copy(p); m.scale.set(high * (0.6 + t * 0.4 + rnd() * 0.7) * (rnd() > 0.5 ? 1 : -1), high * (0.7 + rnd() * 0.5), 1); m.renderOrder = 6; extras.add(m);
  for (let i = 0; i < 7; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * 26 * size, 3 + rnd() * 7, (rnd() - 0.5) * 26 * size)), size * (17 + rnd() * 16), [0.17, 0.115, 0.075], 0.62 * (0.5 + t));
  if (t < 0.35) { puff(p.clone().setY(p.y + 4), 15 * size, [2, 1, 0.35], 1, true); puff(p.clone().setY(p.y + 3), 34 * size, [0.5, 0.2, 0.06], 0.5, true); }
}
/** A trail of smoke from `a` to `b`, thin and new at `b`, wide and old at `a`; bowed `sag` down. */
function trail(a, b, size, colour = SMOKE, alpha = 0.6, sag = 0, n = 34) { for (let i = 0; i < n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t) - (1 - t) * 6; puff(p.add(new THREE.Vector3((rnd() - 0.5) * size * (1 - t), (rnd() - 0.5) * size * (1 - t), (rnd() - 0.5) * size * (1 - t))), size * (0.35 + 1.3 * (1 - t)), colour, alpha * (0.35 + 0.65 * t)); } }
/** A light that hangs in the air on its smoke. */
function flare(u, v, up) { const p = place(u, v, up); puff(p, 5, [2.6, 2.3, 1.9], 1, true); puff(p, 20, [0.6, 0.48, 0.34], 0.5, true); trail(p.clone().add(new THREE.Vector3(8, 46, 4)), p.clone().setY(p.y + 3), 3.4, [0.75, 0.72, 0.7], 0.5, 0, 14); }
/** A bank of smoke that lies and drifts, `long` across. */
function bank(u, v, long, high = 16, colour = [0.24, 0.18, 0.13], alpha = 0.15) { for (let i = 0; i < long / 7; i++) puff(place(u + (rnd() - 0.5) * long * 0.5, v + (rnd() - 0.5) * long, 5 + rnd() * high), 40 + rnd() * 46, colour, alpha * (0.6 + rnd() * 0.6)); }
/** `n` rounds of a gun that goes on firing: a broken line a little astray. */
function burstOf(a, b, colour, n = 7, thick = 0.55, span = [0.08, 0.96], stray = 5) { for (let i = 0; i < n; i++) { const lot = Math.floor(i / 3), lots = Math.ceil(n / 3), t = span[0] + (span[1] - span[0]) * ((lot + 0.15 + rnd() * 0.12) / lots) + (i % 3) * 9 / a.distanceTo(b); rounds(a, b.clone().add(new THREE.Vector3((rnd() - 0.5) * stray, (rnd() - 0.5) * stray, (rnd() - 0.5) * stray)), colour, 1, 5.5, thick, 0, [t, t + 0.001]); } }
/** A ship in the air at `up`: nose `way` round from ahead, `pitch` up, `roll` over. */
function wingOf(name, u, v, up, { way = 0, pitch = 0, roll = 0, burn = 2 } = {}) { const [yaw] = facing(way); things.push({ name, at: place(u, v, up).toArray(), yaw, pitch, roll, state: { burn } }); }
/** Where one that flies so is `far` ahead of itself. */
const ahead = (u, v, up, way, far, climb = 0) => place(u, v, up).add(new THREE.Vector3(facing(way)[1] * far, climb * far, facing(way)[2] * far));
/** One shot down: burning, going in, its smoke behind it. */
function falls(name, u, v, up, way, size = 1) { const nose = ahead(u, v, up, way, 0); wingOf(name, u, v, up, { way, pitch: -0.5, roll: 1.1, burn: 3 }); const from = ahead(u, v, up, way, -150 * size, 0.42); trail(from, nose, 9 * size, SMOKE, 0.75, -12, 46); for (let i = 0; i < 9; i++) puff(ahead(u, v, up, way, -i * 3 * size, 0.42), (9 - i * 0.6) * size, [2.8, 1.2 - i * 0.07, 0.3], 0.9, true); }
/** A missile on its way from `a` to `b`. */
function missile(a, b, t = 0.7, sag = -14) { const at = (q) => { const p = a.clone().lerp(b, q); p.y -= sag * 4 * q * (1 - q); return p; }; for (let i = 0; i < 110; i++) { const q = (i / 110) * t; puff(at(q).add(new THREE.Vector3((rnd() - 0.5) * 3, (rnd() - 0.5) * 3, (rnd() - 0.5) * 3)), (2.2 + 6 * (1 - i / 110)) * (0.6 + rnd() * 0.8), [0.62, 0.6, 0.58], 0.3 * (0.2 + (0.8 * i) / 110)); } puff(at(t), 8, [3, 1.8, 0.8], 1, true); bar(at(t), at(t + 0.02), 0.9, 0.5); }
/** The sheet of light a shield vehicle at (u, v) going `way` holds up before it. */
function sheet(u, v, way, colour, wide = 60, tall = 30, on = 16.6) {
  const n = 24, g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const t = i / n - 0.5, q = u + way * (on - 14 * (2 * t) ** 2 * 0.5), w = v + t * wide, foot = place(q, w); for (const k of [0, 1]) { pos.push(foot.x, foot.y + k * tall * (1 - 0.14 * (2 * t) ** 6), foot.z); uv.push(i / n, k); } if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Vector3(...colour) }, s: { value: new THREE.Vector2(wide / 5, tall / 5) } },
    vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; uniform vec3 c; uniform vec2 s; void main(){ vec2 p = q * s * .8, k = vec2(1., 1.732), a1 = mod(p, k) - k * .5, b1 = mod(p - k * .5, k) - k * .5, g = abs(dot(a1, a1) < dot(b1, b1) ? a1 : b1); float line = smoothstep(.43, .5, max(g.x, dot(g, normalize(k)))) * .8; float e = min(min(q.x, 1. - q.x) * s.x, min(1. - q.y, q.y + .1) * s.y); float rim = exp(-e * 2.6); float a = .1 + .13 * line + .7 * rim + .12 * (1. - q.y); gl_FragColor = vec4(c * a, 1.); }' }));
  m.renderOrder = 7; extras.add(m);
}
// ---------- a town (town.js), stood on the field ----------
let noiseMap = null;
const noises = () => { if (noiseMap) return noiseMap; const { map, fragment } = createNoise(), scene = new THREE.Scene(), { renderer } = starwake.gfx, was = renderer.getRenderTarget(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vAt; ${fragment}` }))); renderer.setRenderTarget(map); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(was); return (noiseMap = map.texture); };
/** What a town wears: Cairn's skin; the Compact's lamps are cool. */
const skins = {};
const skinOf = (side) => (skins[side] ??= (() => { const m = skinMaterial(noises()), was = m.onBeforeCompile, now = (sh, a, b) => { if (!sh.fragmentShader.includes(a)) throw new Error(`the skin has no ${a}`); sh.fragmentShader = sh.fragmentShader.replace(a, b); };
  m.onBeforeCompile = (sh) => { was(sh); now(sh, 'step(0.42 - 0.12 * uLamps', 'step(0.84'); now(sh, 'mix(lit, 0.58,', 'mix(lit, 0.15,'); now(sh, ': vec2(8.5, 3.6);', ': k == 1.0 ? vec2(21.0, 9.5) : vec2(8.5, 3.6);'); now(sh, '// rain has run down it', 'c *= (1.0 - 0.34 * smoothstep(0.47, 0.72, fbm(m * vec2(0.33, 0.045), w * 0.33))) * (0.7 + 0.6 * fbm(vWorld.xz * 0.05 + vWorld.y * 0.06, W * 0.06));'); now(sh, 'vec3(0.2, 0.27, 0.09), 0.85', 'vec3(0.5, 0.33, 0.19), 0.7'); if (side === 'compact') now(sh, 'vec3(1.0, 0.62, 0.3)', 'vec3(0.72, 0.84, 1.0)'); }; m.customProgramCacheKey = () => `town ${side}`; return m; })());
const built = {};
let town = null;
/** A point of the town's own frame in the world, `at` [x, y, z]. */
const inTown = ([x, y, z]) => { const [a, b] = spot(bed.u + z, -x); return new THREE.Vector3(a, bed.y + y, b); };
/** `side`'s town with its gate at `u`, its guns manned and what burns in it burning. */
function settleTown(side, how) {
  LAMPS.value = 0.75;
  const t = (built[side + JSON.stringify(how)] ??= buildTown(side, how)), at = inTown([0, 0, 0]);
  for (const g of t.geometry) { if (!g.attributes.soot) sooted(g, t.burns.length ? t.burns : [[0, -999, 0, 1]]); const m = new THREE.Mesh(g, skinOf(side)); m.position.copy(at); m.rotation.y = Math.atan2(dir[0], dir[1]); m.castShadow = m.receiveShadow = true; extras.add(m); }
  for (const g of t.guns) things.push({ name: `${side} ${g.id}`, at: inTown(g.at).toArray(), yaw: facing(PI - g.yaw + PI)[0], state: { ...guns(rnd() * 0.8 - 0.4, 0.3 + rnd() * 0.5) }, scale: g.size });
  for (const f of t.fires) blaze(inTown(f), f[3]);
  for (const [x, y, z, k] of t.smoke) plume(inTown([x, y, z]), 90 + 150 * k, 10 + 17 * k, k > 0.85 ? SMOKE : [0.2, 0.19, 0.18], k > 0.85 ? 0.62 : 0.4);
  for (const l of t.lamps) { // a shaft of the holder's light stands over each of the four, seen past roofs and smoke
    const tall = 130, m = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 2.2, tall, 16, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Vector3(...(side === 'compact' ? [0.12, 0.5, 1.7] : [1.9, 0.42, 0.05])) } }, vertexShader: 'varying vec3 n, e; varying float y; void main(){ n = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); e = normalize(v.xyz); y = uv.y; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec3 n, e; varying float y; uniform vec3 c; void main(){ gl_FragColor = vec4(c * pow(abs(dot(n, e)), 2.) * pow(1. - y, 1.6) * .85, 1.); }' }));
    m.position.copy(inTown(l)).y += tall / 2; m.renderOrder = 10; extras.add(m); puff(inTown(l), 16, side === 'compact' ? [0.1, 0.5, 1.6] : [1.7, 0.4, 0.05], 0.8, true);
  }
  town = t; return t;
}
/** A town whose gate stands at `W` under attack at its height: `att` at the breach and the gate, `def` on the walls and roofs, both in the air. `open`: whether the wall is breached; `calm`: the town and its ground alone. */
function assault(att, def, W, { open = true, calm = false } = {}) {
  const plan = PLANS[def], mine = att === 'compact' ? BLUE : ORANGE, its = def === 'compact' ? BLUE : ORANGE, on = (u, v, up = 5) => place(u, v, up), mid = (i) => [W + (plan.wall[i][1] + plan.wall[i + 1][1]) / 2, -(plan.wall[i][0] + plan.wall[i + 1][0]) / 2], [bu, bv] = ((i) => [W + mix(plan.wall[i][1], plan.wall[i + 1][1], 0.44), -mix(plan.wall[i][0], plan.wall[i + 1][0], 0.44)])(plan.breach), [gu, gv] = mid(plan.gate - 1), s = Math.sign(bv);
  WIDE = 440; bed = { u: W, side: def, y: 0 }; { const list = []; for (let a = -130; a <= 60; a += 20) for (let v = -260; v <= 260; v += 26) list.push(high(W + a, v)); list.sort((a, b) => a - b); bed.y = list[Math.floor(list.length * 0.97)]; }
  // The outer belt: pits and trenches in two lines, yours of last night farther out; the worst of the ground before the breach.
  for (let i = 0; i < 90; i++) crater(W - 24 - (rnd() + rnd() * 0.7) * 190, i % 3 ? (rnd() - 0.5) * 600 : bv + (rnd() - 0.5) * 170, 4.5 + rnd() ** 2 * 14);
  trench(W - 86, -250, gv * 0.5 - 60, -1); trench(W - 100, gv * 0.5 + 10, 236, -1); trench(W - 164, -200, -40, -1); trench(W - 156, 40, 250, -1); trench(W - 300, -210, 10, 1); trench(W - 286, 60, 214, 1);
  for (const [a, b] of [[gv * 0.4, gv], [bv * 0.4 + 30, bv], [-150, bv - 30], [170, gv + 50]]) ruts(Array.from({ length: 30 }, (_, i) => [W - 430 + i * 14, a + (b - a) * (i / 29) + Math.sin(i * 0.42 + a) * 7]));
  dig(W - 90, W + 380);
  const t = settleTown(def, { breached: open }), core = inTown([plan.hall[0], 0, 240]), R = 190;
  for (const [u, v, n] of [[-52, -196, 9], [-60, -130, 5], [-66, 6, 9], [-48, 196, 9], [-128, -120, 9], [-134, 20, 8], [-120, 150, 9]]) for (let i = 0; i < n; i++) if (rnd() > 0.3) trap(W + u + (rnd() - 0.5) * 36, v + (rnd() - 0.5) * n * 12, 5 + rnd() * 4.5);
  for (const [u, a, b] of [[-70, -240, -150], [-74, -60, 60], [-68, 110, 236], [-140, -210, -90], [-146, -30, 90], [-138, 130, 240]]) { wire(W + u, a, b); wire(W + u + 7, a + 9, b - 12); }
  for (let i = 0; i < 40; i++) stake(place(W - 30 - rnd() * 280, (rnd() - 0.5) * 520), 0.5 + rnd() * 0.7, 2 + rnd() ** 2 * 9, 0.2);
  for (const [u, v, id, a] of [[-112, -214, 'bunker', 0.2], [-122, 34, 'bunker', -0.1], [-108, 214, 'bunker', -0.3]]) put(`${def} ${id}`, W + u, v, { way: PI + a }); for (const [u, v, id] of [[-92, -176, 'fieldgun'], [-104, 80, 'flak'], [-96, 168, 'fieldgun']]) put(`${def} ${id}`, W + u, v, { way: PI, scale: 2.8, up: -1, state: guns(rnd() - 0.5, id === 'flak' ? 0.8 : 0.1) });
  { const a = inTown([plan.generator[0], 109, plan.generator[1]]), b = core.clone().add(a.clone().sub(core).setY(R * 0.62).normalize().multiplyScalar(R)); if (!calm) { rounds(a, b, [0.4, 1, 2.2], 1, a.distanceTo(b), 1.1, 0, [0.5, 0.5]); rounds(a, b, [0.2, 0.5, 1.1], 1, a.distanceTo(b), 3.4, 0, [0.5, 0.5]); puff(b, 34, [0.3, 0.7, 1.5], 0.7, true); puff(a, 20, [0.4, 0.9, 2], 0.8, true); } }
  if (!calm) { const m = createDome(core.toArray(), R); extras.add(m); }
  if (calm) return { bu, bv, gu, gv, core };
  // Yours: into the breach one behind another, a second lot at the gate, others down the line, the great guns behind.
  const go = (u, v, a, aim, target, kind = 'tank', state) => unit(att, kind, u, v, a, 1, { aim, target, state }), wall = (v, up = 20) => on(W - 4, v, up), way = (v, u) => Math.atan2(bv - v, bu - u);
  if (open) { go(bu + 40, bv - s * 12, -s * 0.3, 0.4, inTown([-bv + 34, 40, 110])); go(bu + 26, bv + s * 14, s * 0.2, -0.3, inTown([-bv - 30, 34, 120])); go(bu + 2, bv - s * 3, 0.1, 0); go(bu - 26, bv + s * 8, 0.1, 0.1, inTown([-bv, 24, 100])); }
  go(bu - 52, bv - s * 6, 0.1, 0, open ? null : wall(bv, 14)); go(bu - 78, bv + s * 9, -0.14, 0); go(bu - 106, bv - s * 8, way(bv - s * 8, bu - 106), 0); go(bu - 96, bv + s * 52, -0.3, 0.2, wall(bv + s * 58, 26)); go(bu - 116, bv - s * 48, 0.4, -0.3, wall(bv - s * 60, 24));
  go(gu - 92, gv + 24, 0.1, 0, on(gu - 8, gv, 12)); go(gu - 118, gv - 22, 0.2, 0.1, on(gu - 6, gv - 8, 16)); go(gu - 84, gv + 66, -0.4, 0.2, wall(gv + 70, 22)); go(W - 136, gv + 6, 0.1, 0, null, 'flaktank', { turretPitch: 0.8 });
  go(W - 150, s * 176, 0.3, -0.4, wall(s * 190, 30)); go(W - 214, bv - s * 60, 0, 0.5, null, 'flaktank', { turretPitch: 0.7 }); for (const [u, v] of [[-262, 24], [-280, -58]]) go(W + u, v, 0.05, 0, null, 'siegegun', { act: 1 });
  for (const [side, kind, u, v, a, roll] of [[att, 'tank', bu - 62, bv - s * 38, 0.9, 0.2], [att, 'tank', bu - 128, bv + s * 40, -0.4, -0.3], [att, 'flaktank', gu - 70, gv + 52, 1.3, 0.1], [att, 'tank', gu - 62, gv - 34, 0.4, 0.8], [def, 'tank', W - 70, 20, 2.6, 0], [def, 'siegegun', W - 142, -150, 3.6, 0.2], [att, 'siegegun', W - 180, 90, 0.4, 0], [def, 'tank', W - 118, 116, 4, 0.7]]) { put(`burnt ${side} ${kind}`, u, v, { way: a, tilts: true, up: -0.6 }); things.at(-1).roll = roll; }
  for (const [u, v, k] of [[bu - 62, bv - s * 38, 9], [gu - 62, gv - 34, 8], [W - 142, -150, 0], [W - 118, 116, 0]]) { if (k) fire(u, v, k); column(u, v, 110 + rnd() * 110, 20 + rnd() * 18, SMOKE, 0.6); }
  // Theirs: a last knot behind the breach, one lot come out by the flank; every gun on the walls and roofs at it.
  const hold = (x, z, a, aim, target, kind = 'tank') => unit(def, kind, W + z, -x, PI + a, -1, { aim, target }); hold(-bv + s * 14, 66, 0.2, 0, [bu + 30, bv, 5]); hold(-bv - s * 28, 58, -0.3, 0.1, [bu + 5, bv, 5]); hold(-gv, 44, 0.1, 0, null); unit(def, 'tank', W - 46, -s * 40, PI + 0.4, -1, { target: [bu - 112, bv - s * 30, 5] }); unit(def, 'tank', W - 58, -s * 4, PI + 0.2, -1, { target: [W - 150, bv, 6] }); unit(def, 'flaktank', W - 40, s * 206, PI - 0.3, -1, { state: { turretPitch: 0.8 } });
  const marks = [[bu - 52, bv + s * 14, 5], [bu - 84, bv, 5], [gu - 92, gv + 24, 5], [gu - 118, gv - 22, 5], [W - 150, s * 176, 5], [bu - 112, bv - s * 30, 5], [gu - 84, gv + 66, 5]];
  for (const [i, g] of t.guns.entries()) { const a = inTown([g.at[0], g.at[1] + 5, g.at[2]]); if (g.id === 'battery') continue; if (g.id === 'fieldgun' || i % 2 === 0) { flash(a.clone().add(new THREE.Vector3(-dir[0] * 9, 0, -dir[1] * 9)), its, 8); burstOf(a, on(...marks[i % marks.length]), its, 3, 0.8, [0.05, 0.32 + rnd() * 0.3], 4); } else burstOf(a, on(W - 130 - rnd() * 90, (rnd() - 0.5) * 380, 110 + rnd() * 70), its, 3, 0.7, [0.05, 0.3], 3); }
  for (const [x, k, m] of [[-bv + s * 78, 5, marks[1]], [-gv - 60, 4, marks[3]], [s * 6, 4, marks[5]]]) for (let i = 0; i < k; i++) { const a = on(W - 2, -(x + i * 11 + rnd() * 9), 27), t = rnd() * 0.7; if (rnd() > 0.5) flash(a, its, 3 + rnd() * 4); rounds(a, on(m[0], m[1] + (i - 2) * 6, 5), its, 1, 5, 0.5, 0, [t, t + 0.01]); }
  for (const [u, v, tv] of [[-262, 24, -60], [-280, -58, 40]]) { flash(on(W + u + 16, v, 16), mine, 14); }
  // Shells on the dome, in the streets, before the wall.
  const V = (x, y, z) => new THREE.Vector3(-dir[0] * z + dir[1] * x, y, -dir[1] * z - dir[0] * x); // x across, y up, z toward the attack
  for (const [x, y, z, q] of [[-0.35, 0.62, 0.7, 0.15], [0.3, 0.5, 0.8, 0.55], [0.05, 0.9, 0.42, 0.3], [0.62, 0.44, 0.62, 0.8], [-0.66, 0.5, 0.55, 0.65]]) ripple(core, R, V(x, y, z), q);
  rounds(on(W - 262, 24, 14), core.clone().add(V(-0.35, 0.62, 0.7).normalize().multiplyScalar(R)), mine, 3, 7, 1, 60, [0.3, 0.9]); rounds(on(W - 280, -58, 14), core.clone().add(V(0.05, 0.9, 0.42).normalize().multiplyScalar(R)), mine, 3, 7, 1, 70, [0.35, 0.95]);
  for (const [u, v, k, q] of [[bu - 40, bv + s * 74, 1.2, 0.3], [bu - 130, bv + s * 34, 1.1, 0.5], [gu - 54, gv + 8, 1.2, 0.3], [W - 44, 10, 1.3, 0.5], [W - 128, gv + 90, 1, 0.25], [W - 186, bv - s * 60, 1.1, 0.45], [W - 30, s * 150, 1.2, 0.35], [W - 210, -20, 0.9, 0.55], [W - 96, -s * 190, 1.1, 0.4], [W - 236, s * 110, 1, 0.3], [W + 26, -30, 1.1, 0.4]]) spout(u, v, k, q);
  bank(W - 90, gv, 130, 14); bank(W - 200, 0, 260, 12);
  // The air: strafers on the breach, bombers and their hunters over the roofs, a dogfight on each side, the big ones high, two going down.
  const sh = (name, side, u, v, up, o) => wingOf(`${name} ${side}`, W + u, v, up, o), shoot = (side, a, b, n = 6, w = 0.5) => burstOf(on(W + a[0], a[1], a[2]), on(W + b[0], b[1], b[2]), side === att ? mine : its, n, w, [0.08, 0.95], 5);
  sh('strafer', def, -40, bv + s * 44, 66, { way: PI + 0.2, pitch: -0.2, roll: 0.3 }); sh('dart', att, -4, bv + s * 56, 80, { way: PI + 0.24, pitch: -0.14, roll: -0.4 }); shoot(att, [-10, bv + s * 56, 79], [-36, bv + s * 45, 68], 4);
  sh('strafer', att, -120, gv + 40, 74, { way: -0.3, pitch: -0.12, roll: -0.4 }); shoot(att, [-112, gv + 38, 72], [-6, gv + 4, 40], 8, 0.6); sh('strafer', att, -150, gv + 64, 82, { way: -0.26, pitch: -0.1, roll: -0.2 }); for (let i = 0; i < 3; i++) bar(on(W - 104 + i * 9, gv + 38 - i * 2, 62 - i * 10), on(W - 101 + i * 9, gv + 38 - i * 2, 60 - i * 10), 0.7, 0.06);
  sh('gunboat', def, 30, -10, 118, { way: PI + 0.5, roll: 0.2 }); shoot(def, [22, -8, 115], [-150, -s * 60, 8], 6, 0.7); sh('gunboat', att, -90, s * 120, 128, { way: 0.3, roll: -0.15 }); shoot(att, [-80, s * 118, 125], [60, s * 170, 60], 7, 0.7);
  sh('dart', def, -96, -20, 96, { way: PI * 0.62, roll: 1.1, pitch: 0.12 }); sh('dart', att, -124, -62, 88, { way: PI * 0.5, roll: 0.9, pitch: 0.18 }); shoot(att, [-124, -56, 89], [-98, -24, 97], 5, 0.4); sh('dart', def, 24, 150, 132, { way: 0.7, roll: -0.8, pitch: 0.3 }); sh('dart', att, -10, 124, 120, { way: 0.5, roll: -0.6, pitch: 0.24 }); shoot(att, [-4, 126, 121], [22, 148, 131], 3, 0.4);
  sh('rammer', def, -70, 70, 104, { way: PI - 0.4, roll: 0.5 }); sh('dart', def, -30, -150, 86, { way: PI + 0.4, roll: 0.6 }); sh('dart', def, -14, -170, 94, { way: PI + 0.34, roll: 0.5 }); sh('frigate', def, 160, -200, 190, { way: PI - 0.3 }); sh('frigate', att, -170, 150, 176, { way: 0.15 }); missile(on(W - 164, 146, 172), on(W - 10, 60, 30), 0.62, -20);
  falls(`gunboat ${def}`, W - 66, s * 10 - 40, 70, PI * 0.8, 1.2); falls(`strafer ${att}`, W + 40, -s * 120, 104, 0.5, 1.2); put(`lander ${def}`, W + 190, -230, { up: 150, way: PI + 0.5, state: { act: 0.4 } });
  for (const [u, v, up] of [[-60, 30, 120], [-30, 64, 134], [-100, -34, 112], [-118, 110, 124], [-10, -80, 128], [30, 40, 150], [-140, -80, 106], [-84, 160, 138], [10, 180, 116], [-20, -190, 122], [-160, 40, 132]]) burst(W + u, v, up, 9 + rnd() * 8);
  for (const [u, v, h, w] of [[W + 330, -430, 380, 80], [W + 420, 390, 420, 90], [W + 90, 460, 260, 52]]) column(u, v, h, w, SMOKE, 0.5);
  return { bu, bv, gu, gv, core };
}

/** A vehicle in the fight: side, kind, where, turned `a`, its army going `on` (1 away from you), firing at `target`; the lit panel on its back is its side's. */
function unit(side, kind, u, v, a, on, { aim = 0, target = null, state, rounds: n = 4 } = {}) {
  const pale = side === 'compact', c = pale ? BLUE : ORANGE; put(`attacker ${side} ${kind}`, u, v, { way: a, tilts: true, scale: town ? 1.3 : 1, state: { ...guns(aim), ...state } }); dust(u, v, on, 46, 6);
  const m = new THREE.Mesh(boxes, new THREE.MeshBasicMaterial({ color: new THREE.Color(...(pale ? [0.5, 1.2, 2.6] : [2.9, 0.75, 0.12])) })); m.position.copy(place(u, v, pale ? 5.6 : 6.2)); m.rotation.y = facing(a)[0]; m.scale.set(2.6, 0.25, 2.6); m.translateZ(5.6); if (town) { m.position.y += 1.7; m.scale.multiplyScalar(1.4); } extras.add(m);
  if (target) { const from = place(u + on * 11, v, 6); flash(from, c.map((x) => x * 0.6), 8); burstOf(from, target.isVector3 ? target : place(...target), c, n, 0.8, [0.12, 0.92], 7); }
}
/** A shell gone off on a dome: its fire, and light that runs out over it in patches, `t` of the way. */
function ripple(centre, R, way, t = 0.4) {
  const w = way.clone().normalize(), at = centre.clone().add(w.clone().multiplyScalar(R));
  const m = new THREE.Mesh(new THREE.SphereGeometry(R + 0.8, 40, 12, 0, Math.PI * 2, 0, (22 + 40 * t) / R), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: t }, r: { value: 22 + 40 * t }, R: { value: R }, s: { value: rnd() * 90 } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 p; uniform float t, r, R, s; void main(){ float d = length(p.xz) / r; vec2 q = p.xz / 7., k = vec2(1., 1.732), a = mod(q, k) - k * .5, b = mod(q - k * .5, k) - k * .5; bool n = dot(a, a) < dot(b, b); vec2 g = abs(n ? a : b), id = floor(n ? (q - a) * 2. : (q - b) * 2. + 7.); float line = smoothstep(.42, .5, max(g.x, dot(g, normalize(k)))), h = fract(sin(dot(id, vec2(12.9, 78.2)) + s) * 43758.5); float wave = exp(-pow((d - .35 - .5 * t) * 4., 2.)); float e = 1. - smoothstep(.55, 1., d + (h - .5) * .5); gl_FragColor = vec4(vec3(.34, .85, 1.9) * e * (line * .75 + step(.55, h) * .34) * (wave + .3) * (1.35 - t), 1.); }' }));
  m.position.copy(centre); m.quaternion.setFromUnitVectors(lineUp, w); m.renderOrder = 9; extras.add(m); puff(at, 30, [0.2, 0.45, 0.9], 0.5 * (1 - t), true); if (t < 0.4) { puff(at, 11, [2.6, 1.8, 1.1], 1, true); for (let i = 0; i < 6; i++) puff(at.clone().add(new THREE.Vector3((rnd() - 0.5) * 20, (rnd() - 0.5) * 20, (rnd() - 0.5) * 20)), 12 + rnd() * 10, [0.12, 0.11, 0.1], 0.6); }
}

const HEAT = [1.7, 0.72, 0.2], COOL = [0.35, 0.85, 1.9];

/** The battle at 3:00: 12 vehicles a side that truly fight, the crawler, 8 and 6 ships; the far columns, far guns and far fliers are only drawn. */
function battlefield() {
  const me = 'compact', it = 'hegemony', on = (u, v, up = 5) => place(u, v, up);
  // The ground: weeks of it behind the line, the worst of it between the two.
  for (let i = 0; i < 74; i++) { const u = 330 + (rnd() + rnd() + rnd() - 1.5) * 260; crater(u, (rnd() - 0.5) * 500, 5 + rnd() ** 2.2 * 17); }
  trench(182, -230, -46, 1); trench(196, 24, 226, 1); trench(146, -80, 60, 1); trench(455, -236, -70, -1); trench(470, -12, 190, -1); trench(528, 40, 210, -1);
  for (const [a, b] of [[-150, -96], [-60, -20], [18, 44], [90, 60], [168, 150]]) ruts(Array.from({ length: 26 }, (_, i) => [20 + i * 15, a + (b - a) * (i / 25) + Math.sin(i * 0.5 + a) * 7])); for (const [a, b] of [[-120, -90], [30, 8], [130, 116], [-40, -30]]) ruts(Array.from({ length: 30 }, (_, i) => [420 + i * 14, a + (b - a) * (i / 25) + Math.sin(i * 0.4 + a) * 8]));
  dig(335, 560);
  for (const [u, v, n] of [[232, -150, 9], [246, -40, 7], [240, 110, 9], [262, 196, 6], [414, -170, 8], [404, -50, 7], [420, 60, 8], [408, 178, 7]]) for (let i = 0; i < n; i++) if (rnd() > 0.5) trap(u + (rnd() - 0.5) * 46, v + (rnd() - 0.5) * n * 13, 5 + rnd() * 4);
  for (const [u, a, b] of [[218, -226, -120], [224, -70, 30], [221, 80, 220], [434, -220, -110], [440, -60, 40], [436, 90, 210]]) { wire(u, a, b); wire(u + 7, a + 8, b - 10); }
  for (let i = 0; i < 46; i++) stake(place(160 + rnd() * 380, (rnd() - 0.5) * 500), 0.5 + rnd() * 0.7, 2 + rnd() ** 2 * 9, 0.2);
  // Wrecks of the days before, and three of this hour still burning.
  for (const [side, kind, u, v, way, roll] of [[it, 'tank', 268, -118, 2.4, 0.2], [me, 'tank', 352, -30, 0.5, 0], [it, 'flaktank', 300, 74, 3.6, -0.3], [me, 'siegegun', 236, 20, 1.2, 0], [it, 'tank', 372, 132, 2.2, 0.9], [me, 'tank', 390, -128, -0.4, 0], [it, 'siegegun', 330, -196, 4, 0.2], [me, 'flaktank', 288, 158, 0.9, -0.2], [it, 'tank', 420, 10, 2.9, 0]]) { put(`burnt ${side} ${kind}`, u, v, { way, tilts: true, up: roll > 2 ? 7 : -0.6 }); things.at(-1).roll = roll; }
  // Yours: a knot in the middle going in, one to the right behind the shield, one on the left giving ground, guns behind.
  const go = (u0, v, a, aim = 0, target = null, side = me, kind = 'tank', state) => unit(side, kind, side === me ? u0 : u0 - 44, v, side === me ? a : PI + a, side === me ? 1 : -1, { aim, target, state });
  go(258, -34, 0.25, -0.1, [306, -38, 4]); go(238, 4, -0.35, 0.3, [312, -10, 4]); go(270, 30, 0.5, -0.45, [324, 40, 5]); go(212, -24, -0.1, 0.1);
  go(216, 118, 0.1, 0, [420, 110, 5]); go(204, 146, -0.12); go(232, 178, 0.3, -0.1, [398, 152, 5]); go(238, -158, 0.5, -0.4, [396, -150, 5]);
  put(`attacker ${me} tank`, 212, -188, { way: 0.2 + PI * 0.92, tilts: true, state: guns(PI) }); dust(212, -188, -1, 40); burstOf(on(222, -188, 6), on(388, -170, 6), BLUE, 3, 1);
  go(148, 62, 0, 0.4, null, me, 'flaktank', { turretPitch: 0.8 }); go(126, -112, 0.1, 0, null, me, 'siegegun', { act: 1 }); go(118, 98, -0.1, 0, null, me, 'siegegun', { act: 1 }); go(172, -96, 0.2, -0.3, null, me, 'flaktank', { turretPitch: 0.7 });
  // Theirs: a wedge down the middle behind the sheet of light, racks firing over it, the arc gun on the left, the crawler far back.
  put('shield sheet', 348, 74, { way: PI + 0.08, tilts: true, state: { act: 1 } }); sheet(348, 74, -1, HEAT); dust(348, 74, -1);
  go(352, -6, 0.14, 0, [276, 28, 5], it); go(366, 26, -0.25, 0.1, [252, 8, 5], it); go(344, -46, 0.35, 0.1, [264, -30, 5], it); go(384, -30, 0.05, 0, null, it); go(396, 12, -0.1, 0, null, it); go(362, 128, -0.3, 0, [250, 150, 5], it); go(424, 84, 0, 0, null, it); go(396, -104, 0.4, 0.2, [244, -150, 5], it); go(418, -140, 0.2, 0, [224, -180, 5], it);
  go(410, 148, -0.3, 0, [236, 172, 5], it); go(436, 176, -0.1, 0.1, [220, 122, 5], it); go(478, 96, 0.3, 0.4, null, it, 'flaktank', { turretPitch: 0.7 }); go(492, -60, 0, -0.3, null, it, 'flaktank', { turretPitch: 0.9 });
  put('rocket rack', 440, 64, { way: PI, tilts: true, state: { act: 1, ...guns(0.05) } }); put('arc gun', 372, -78, { way: PI - 0.1, tilts: true, state: { shields: 1, charge: 1, ...guns(0, 0.02) } }); put('great rockets', 486, -128, { way: PI, tilts: true, state: { act: 1 } }); put('hegemony crawler', 560, 84, { way: PI + 0.1, tilts: true });
  for (let i = 0; i < 9; i++) { const a = on(436, 64 + (i % 3) * 3 - 3, 16), b = on(250 + (i % 3) * 26, 60 + i * 13, 4), t = 0.2 + i * 0.075, at = (q) => { const p = a.clone().lerp(b, q); p.y += 74 * 4 * q * (1 - q); return p; }; for (let k = 0; k < 16; k++) puff(at(t * (k / 16) * 0.98), 3 + (1 - k / 16) * 6, [0.72, 0.66, 0.6], 0.4); puff(at(t), 8, [3, 1.5, 0.5], 1, true); }
  { let p = on(356, -78, 9); const to = on(268, -138, 7); for (let i = 1; i <= 14; i++) { const q = on(356, -78, 9).lerp(to, i / 14).add(new THREE.Vector3((rnd() - 0.5) * 9, (rnd() - 0.5) * 9, (rnd() - 0.5) * 9)); rounds(p, q, [3, 1.9, 0.9], 1, p.distanceTo(q) * 1.05, 0.4, 0, [0.5, 0.5]); p = q; } flash(to, ORANGE, 14); }
  post(it, 548, 6, -1, { broken: true }); post(me, 96, 0, 1);
  // Going off now: earth thrown up along the whole line, at every age.
  for (const [u, v, s, t] of [[286, -88, 1.2, 0.3], [262, 74, 1, 0.5], [372, 18, 1.5, 0.45], [356, 88, 1.1, 0.2], [392, -64, 1.2, 0.35], [226, 66, 0.9, 0.3], [318, 142, 1.3, 0.55], [270, 206, 1, 0.3], [388, 196, 1.1, 0.5], [344, -160, 1.2, 0.3], [276, -210, 1, 0.5], [458, -34, 1.1, 0.25], [500, 130, 1.2, 0.4], [176, -34, 0.9, 0.5]]) spout(u, v, s, t);
  for (const [u, v, s] of [[352, -30, 13], [300, 74, 10], [390, -128, 12]]) { fire(u, v, s * 0.7); column(u, v, 120 + rnd() * 130, 24 + rnd() * 22, SMOKE, 0.7); } column(236, 20, 120, 22, SMOKE, 0.35); column(372, 132, 150, 26, SMOKE, 0.5); column(330, -196, 170, 30, SMOKE, 0.55);
  fire(560, 150, 18); column(560, 150, 260, 50, SMOKE, 0.7); fire(80, -150, 12); column(80, -150, 210, 34, SMOKE, 0.6);
  bank(330, -150, 120, 14); bank(320, 200, 120, 14); bank(470, 10, 220, 26, [0.2, 0.16, 0.13], 0.2); bank(200, 190, 120, 12); bank(560, -60, 260, 30, [0.24, 0.2, 0.17], 0.18);
  // Guns that go on firing, both ways, low.
  for (const [a, b, c] of [[[204, 60, 5], [380, 96, 7], BLUE], [[426, 160, 6], [196, 210, 5], ORANGE], [[410, -110, 6], [180, -60, 6], ORANGE]]) burstOf(on(...a), on(...b), c, 6, 0.5, [0.04, 0.97], 6);
  rounds(on(126, -112, 12), on(590, 40, 6), BLUE, 2, 8, 1.3, 90, [0.45, 0.95]); rounds(on(118, 98, 12), on(540, -40, 6), BLUE, 2, 8, 1.3, 100, [0.4, 0.9]); rounds(on(640, 150, 12), on(150, 60, 4), ORANGE, 3, 8, 1.7, 110);
  // The air, in three layers. Low: bombers on the armour. In the middle: the fight for it. High: the big ones.
  wingOf(`strafer ${it}`, 300, 104, 40, { way: PI + 0.3, pitch: -0.2, roll: 0.3 }); for (let i = 0; i < 3; i++) bar(on(290 - i * 16, 100 - i * 4, 32 - i * 9), on(287 - i * 16, 100 - i * 4, 29 - i * 9), 1.1, 0.06); wingOf(`strafer ${it}`, 338, 128, 52, { way: PI + 0.35, pitch: -0.16, roll: 0.2 });
  wingOf(`dart ${me}`, 372, 150, 62, { way: PI + 0.32, pitch: -0.1, roll: -0.4 }); burstOf(ahead(372, 150, 62, PI + 0.32, 6), ahead(338, 128, 54, PI + 0.35, 0), BLUE, 6, 0.4, [0.1, 0.9], 3);
  wingOf(`dart ${it}`, 236, -66, 92, { way: PI * 0.62, roll: 1.1, pitch: 0.12 }); wingOf(`dart ${me}`, 214, -104, 84, { way: PI * 0.5, roll: 0.9, pitch: 0.18 }); burstOf(ahead(214, -104, 84, PI * 0.5, 6), on(238, -62, 93), BLUE, 7, 0.4, [0.1, 1.1], 3);
  wingOf(`dart ${it}`, 352, -120, 118, { way: 0.7, roll: -0.8, pitch: 0.3 }); wingOf(`rammer ${it}`, 420, -52, 96, { way: PI - 0.4, roll: 0.5 }); wingOf(`dart ${me}`, 398, 72, 128, { way: 0.2, roll: 0.7, pitch: 0.25 }); wingOf(`strafer ${me}`, 268, -168, 70, { way: 0.4, pitch: -0.1, roll: -0.3 });
  wingOf(`gunboat ${it}`, 398, 30, 116, { way: PI + 0.5, roll: 0.15 }); wingOf(`frigate ${it}`, 600, -170, 176, { way: PI - 0.3 }); wingOf(`strafer ${me}`, 238, 96, 112, { way: 0.5, roll: -0.1 }); burstOf(on(244, 94, 110), on(392, 36, 114), BLUE, 6, 0.6, [0.1, 0.95], 6); burstOf(on(392, 30, 113), on(270, 24, 6), ORANGE, 8, 0.8, [0.05, 0.98], 14);
  put(`lander ${it}`, 640, 184, { up: 96, way: PI - 0.4, state: { act: 0.4 } }); wingOf(`dart ${it}`, 606, 150, 124, { way: PI - 0.4 }); wingOf(`dart ${it}`, 660, 228, 120, { way: PI - 0.4 }); fire(634, 176, 7, 92); trail(on(720, 250, 150), on(640, 186, 98), 9, SMOKE, 0.6);
  falls(`gunboat ${it}`, 256, 92, 66, PI * 0.8, 1.2); falls(`strafer ${me}`, 470, -150, 84, 0.5, 1.2);
  missile(on(96, 0, 10), on(500, 44, 148), 0.72); missile(on(560, -40, 12), on(250, -160, 74), 0.55);
  for (const [u, v, up] of [[356, 60, 132], [380, 94, 120], [340, 24, 140], [300, -120, 104], [262, -140, 88], [410, 98, 142], [450, 60, 160], [232, -92, 110], [286, 132, 98], [318, 168, 116], [500, -90, 150]]) burst(u, v, up, 10 + rnd() * 7);
  burstOf(on(478, 96, 9), on(396, 74, 130), ORANGE, 6, 0.6, [0.03, 0.95], 6); burstOf(on(492, -60, 9), on(270, -168, 74), ORANGE, 6, 0.6, [0.03, 0.95], 6); burstOf(on(148, 62, 9), on(334, 124, 54), BLUE, 6, 0.6, [0.03, 0.95], 6); burstOf(on(172, -96, 9), on(352, -118, 118), BLUE, 6, 0.6, [0.03, 0.95], 6);
  wingOf(`strafer ${me}`, 196, -46, 84, { way: 0.25, pitch: -0.12, roll: -0.5 }); wingOf(`dart ${it}`, 246, -30, 66, { way: PI + 0.5, roll: 0.9 }); wingOf(`dart ${it}`, 228, -8, 74, { way: PI + 0.42, roll: 0.7, pitch: 0.1 }); wingOf(`frigate ${me}`, 250, -128, 142, { way: 0.15 }); burstOf(on(256, -126, 139), on(420, -80, 8), BLUE, 7, 0.7, [0.05, 0.95], 10);
  wingOf(`gunboat ${it}`, 246, -62, 88, { way: PI + 0.7, roll: 0.35, pitch: -0.06 }); burstOf(on(240, -58, 85), on(212, -24, 7), ORANGE, 6, 0.7, [0.05, 0.9], 3); wingOf(`dart ${me}`, 232, -92, 96, { way: 0.95, roll: -0.7 }); burstOf(ahead(232, -92, 96, 0.95, 5), on(247, -64, 89), BLUE, 3, 0.5, [0.1, 0.8], 2);
  wingOf(`rammer ${it}`, 214, 58, 76, { way: PI * 0.86, roll: 0.8, pitch: 0.1 }); wingOf(`dart ${me}`, 194, 82, 70, { way: PI * 1.7, roll: 0.7, pitch: 0.1 });
  flare(470, -120, 170); flare(350, 220, 150); flare(700, 30, 210);
  // Only drawn: columns on the road, burning far ground, great guns in the haze, a fight high and far.
  for (let i = 0; i < 11; i++) { const u = 800 + i * 34 + rnd() * 14, v = -210 + i * 9 + rnd() * 16; put(`attacker ${it} ${['tank', 'tank', 'siegegun', 'flaktank'][i % 4]}`, u, v, { way: PI + (rnd() - 0.5) * 0.3, tilts: true }); dust(u, v, -1, 60, 10); }
  for (const [u, v, h, w] of [[880, -330, 420, 90], [1010, 300, 460, 100], [760, 420, 300, 64], [1250, -60, 520, 120], [640, -420, 260, 54], [1100, -480, 440, 100]]) column(u, v, h, w, SMOKE, 0.55);
  for (const [u, v] of [[1180, -260], [1240, 120], [1130, 330], [1300, -30], [980, -400]]) { const p = place(u, v, 14); puff(p, 90, [2.4, 1.1, 0.35], 0.8, true); puff(p, 34, [3.4, 2.2, 1], 0.9, true); }
  for (const [a, b] of [[[1180, -260, 30], [860, -60, 330]], [[1130, 330, 30], [820, 160, 300]]]) rounds(on(...a), on(...b), ORANGE, 3, 26, 3.4, 0, [0.2, 0.9]);
  for (let i = 0; i < 9; i++) wingOf(`dart ${i % 2 ? me : it}`, 760 + rnd() * 260, (rnd() - 0.5) * 520, 210 + rnd() * 130, { way: rnd() * 6.28, roll: (rnd() - 0.5) * 2, pitch: (rnd() - 0.5) * 0.5 });
}

/** One vehicle by itself, so that `r` units fill half the height. */
function solo(name, r, state = { act: 1 }) { return { field: [560, 330], draw() { put(name, 330, 0, { way: PI - 0.68, state: { ...guns(), ...state } }); const far = r * 3.5; return { eye: [330 - far * 0.92, 0, far * 0.4], look: [330, 0, r * 0.26], fov: 24, clear: true, over: true }; } }; }
/** A glow close round a vehicle at (u, v). */
function shell(u, v, r) { const p = place(u, v, 3), m = createDome([p.x, p.y, p.z], r); m.scale.y *= 0.72; extras.add(m); }
/** A shield vehicle at work, three tanks behind it. */
function guarded(name, draw) { return { field: [560, 330], draw() { put(name, 330, 0, { way: PI, tilts: true, state: { act: 1, ...guns() } }); for (const [u, v] of [[366, -19], [370, 14], [352, 34]]) put('attacker hegemony tank', u, v, { way: PI, tilts: true, state: guns() }); draw(); return { eye: [256, -78, 58], look: [343, 2, 8], fov: 29, clear: true, over: true }; } }; }

const SCENES = {
  /** (a) The front line as it is meant: from the seat at 60 up over your own trenches, and at 150. */
  front60: { field: [900, 520], draw() { battlefield(); return { you: [164, -22, 52, 0.3], eye: [126, 2, 60], look: [330, 6, 16], fov: 60, over: true }; } },
  front150: { field: [900, 520], draw() { battlefield(); return { you: [160, 18, 136, -0.3], eye: [122, 12, 150], look: [370, 0, 4], fov: 58, over: true }; } },
  /** (b) The siege: their iron town under your army from the seat at 60 up and from 150; the pale one; your own held; wall and gate from near, whole and broken. */
  siege60: { field: [1000, 700], draw() { assault('compact', 'hegemony', 470); return { you: [270, 12, 47, 0.3], eye: [232, 34, 60], look: [540, 26, 40], fov: 62, over: true }; } },
  siege150: { field: [1000, 700], draw() { assault('compact', 'hegemony', 470); return { you: [276, 24, 128, -0.3], eye: [238, 40, 150], look: [600, 16, 14], fov: 60, over: true }; } },
  pale150: { field: [1000, 700], draw() { assault('hegemony', 'compact', 470); return { eye: [226, -60, 118], look: [600, 4, 52], fov: 64, over: true }; } },
  held: { field: [1000, 700], draw() { assault('hegemony', 'compact', 470, { open: false }); put('walker siege', 206, -196, { way: PI + 0.2 });
    // The next wave, set down behind their line: one down and unloading, one on its way.
    put('lander hegemony', 318, -40, { up: 19, way: PI - 0.5, scale: 2.1, state: { act: 1 } }); for (const [a, b] of [[-14, -12], [-14, 12], [14, -12], [14, 12]]) { const p = place(318 + a, -40 + b, 10); puff(p, 9, [1.6, 1.1, 0.6], 1, true); puff(p.setY(p.y - 5), 13, [0.8, 0.4, 0.15], 0.7, true); } for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, d = 24 + rnd() * 34; puff(place(318 + Math.cos(a) * d, -40 + Math.sin(a) * d, 3 + rnd() * 5), 16 + rnd() * 18, [0.5, 0.38, 0.26], 0.34); }
    for (const [u, v, a] of [[352, -44, 0.1], [356, -18, -0.1], [342, -72, 0.2]]) unit('hegemony', 'tank', u, v, PI + a, -1); put('lander hegemony', 216, -86, { up: 78, way: PI - 0.2, scale: 2.1, state: { act: 0.3 } }); return { eye: [606, -164, 104], look: [396, -62, 36], fov: 64, over: true }; } },
  gate: { field: [1000, 700], draw() { assault('compact', 'hegemony', 470, { calm: true, open: false }); return { eye: [334, -40, 48], look: [482, -108, 26], fov: 62, over: true }; } },
  whole: { field: [1000, 700], draw() { assault('compact', 'hegemony', 470, { calm: true, open: false }); return { eye: [362, 128, 62], look: [500, 78, 14], fov: 56, over: true }; } },
  broken: { field: [1000, 700], draw() { const { bu, bv } = assault('compact', 'hegemony', 470, { calm: true }); for (const [u, v, a] of [[bu + 12, bv - 5, 0.2], [bu - 26, bv + 7, -0.1], [bu - 58, bv + 2, 0.1]]) unit('compact', 'tank', u, v, a, 1); spout(bu - 20, bv + 46, 1, 0.4); column(bu + 30, bv + 34, 150, 30); return { eye: [362, 128, 62], look: [500, 78, 14], fov: 56, over: true }; } },
  /** (c) The walker yard from the seat, coming in at 45 up. */
  yard: { field: [900, 640], draw() {
    const it = 'hegemony', C = 420;
    put(`${it} yard hall`, C + 40, -128, { way: PI - 0.16 }); put(`${it} yard hall`, C + 60, 138, { way: PI + 0.16 }); put(`${it} crane`, C + 96, 6, { way: 0.04, scale: 1.12 });
    put('walker siege body', C + 90, -10, { up: 74, way: PI / 2 });
    put('walker siege', C - 20, 8, { way: PI, up: -44, scale: 0.8 });
    for (const [u, v] of [[-44, -196], [-26, -212], [-8, -196], [-44, 204], [-26, 220]]) put(`${it} fuel`, C + u, v, { scale: 2 });
    put(`${it} radar`, C - 120, -176, { scale: 4.4, up: 14, state: { turn: 0.6 } });
    for (const [u, v, a] of [[-215, -84, 0.1], [-190, 130, -0.3], [-90, -250, 0.3]]) put(`${it} flak`, C + u, v, { way: PI, scale: 3.2, state: guns(a, 0.3) });
    put(`${it} battery`, C - 180, 44, { way: PI, scale: 3.2, state: guns(0, 0.6) });
    drive(it, 'flaktank', C - 236, 12, -1, { state: guns(-0.1, 0.25) }); drive(it, 'flaktank', C - 150, 196, -1, { state: guns(0.3, 0.3) });
    rounds(place(C - 215, -84, 12), place(70, 40, 74), ORANGE, 7, 7, 0.7); rounds(place(C - 190, 130, 12), place(100, 64, 78), ORANGE, 6, 7, 0.7);
    burst(120, 44, 64, 9); burst(150, -52, 60, 9); burst(180, 74, 76, 10); burst(140, 8, 82, 8);
    column(C + 60, -140, 230, 44); fire(C - 26, -204, 18); column(C - 26, -204, 210, 36);
    for (const [u, v, up] of [[70, -52, 96], [74, 40, 78]]) { const p = place(C + u, v, up); for (let i = 0; i < 26; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * 9, -rnd() * rnd() * 52, (rnd() - 0.5) * 9)), 1.4 + rnd() * 1.6, [3, 2, 0.9], 1, true); flash(p, [2.2, 2, 1.6], 16); }
    for (const v of [-46, 46, 0]) { const p = place(C - 40, v, 4); for (let i = 0; i < 5; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * 30, rnd() * 20, (rnd() - 0.5) * 30)), 22 + rnd() * 20, [0.8, 0.82, 0.86], 0.22); }
    return { you: [44, 13, 43, 0.1], eye: [6, -6, 50], look: [C, 2, 38], fov: 52 };
  } },
  // ---------- the vehicles, each on a clear patch, all of a row at one scale ----------
  ...Object.fromEntries([['hegemony light', 20], ['hegemony heavy', 20], ['compact light', 20], ['compact heavy', 20]].map(([name, r]) => [name, solo(name, r)])),
  ...Object.fromEntries([['attacker hegemony tank', 23], ['attacker hegemony flaktank', 23], ['attacker hegemony siegegun', 23], ['rocket rack', 23], ['great rockets', 23], ['arc gun', 23]].map(([name, r]) => [name, solo(name, r, { act: 1, shields: 1, charge: 1, ...guns(0.12, name.includes('flak') ? 0.5 : 0.1) })])),
  'shield sheet': guarded('shield sheet', () => { sheet(330, 0, -1, HEAT, 60, 30); for (const [v, up] of [[-9, 9], [7, 13], [16, 7]]) { flash(place(312, v, up), BLUE, 9); burstOf(place(236, v * 3 - 20, up + 8), place(312, v, up), BLUE, 3, 0.7, [0.3, 0.9], 2); } }),
  'shield links': guarded('shield links', () => { for (const [i, u, v] of [[0, 366, -19], [1, 370, 14], [2, 352, 34]]) { const [x, y] = [[0, 14], [2.4, 11.6], [-2.4, 11.6]][i], a = place(329, x, y), b = place(u, v, 6); for (let k = 0; k < 2; k++) rounds(a, b, [2.4, 1.1, 0.35], 1, a.distanceTo(b), k ? 0.35 : 0.9, 0, [0.5, 0.5]); shell(u, v, 10); } }),
  'shield plates': guarded('shield plates', () => { for (const [u, v, up, w] of [[340, -34, 24, 0.7], [326, -22, 30, 0.5], [346, 30, 26, -0.7]]) { put('plate', u, v, { way: w, up }); flash(place(u - 4, v, up), BLUE, 8); burstOf(place(u - 80, v * 2.4, up + 26), place(u - 4, v, up), BLUE, 3, 0.7, [0.3, 0.9], 2); } }),
  /** The crawler, its flares and guns at work against missiles, its guard about it. */
  crawler: { field: [560, 330], draw() {
    const it = 'hegemony', C = 330;
    put('hegemony crawler', C, 0, { way: PI + 0.55, tilts: true, state: guns(-0.5, 0.7) }); put('shield sheet', C - 34, 74, { way: PI, tilts: true, state: { act: 1 } }); sheet(C - 34, 74, -1, HEAT, 56, 28);
    put(`attacker ${it} tank`, C + 8, 92, { way: PI - 0.2, tilts: true, state: guns(0.2) }); put(`attacker ${it} flaktank`, C - 22, -54, { way: PI + 0.2, tilts: true, state: guns(-0.5, 0.8) }); put(`attacker ${it} tank`, C + 36, -80, { way: PI + 0.2, tilts: true });
    // Six flares off either flank, each falling on its smoke; one missile gone for them, one through.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const u = C + 6 + i * 5, a = place(u, s * 14, 20), b = place(u - 14 + i * 12, s * (44 + i * 9), 46 + i * 11 - s * 6); trail(a, b, 3.6, [0.82, 0.79, 0.75], 0.6, -7, 22); puff(b, 4.6, [3.4, 2.4, 1.4], 1, true); puff(b, 15, [1, 0.5, 0.18], 0.7, true); }
    missile(place(150, 40, 92), place(C - 6, 62, 58), 0.94, -6); burst(C - 6, 62, 58, 12); missile(place(140, -70, 100), place(C, -4, 26), 0.8, -8); burstOf(place(C - 14, 6, 27), place(C - 90, -34, 62), ORANGE, 9, 0.5, [0.05, 0.95], 5); burst(C - 96, -40, 66, 8); burst(C - 80, -20, 74, 8);
    wingOf(`dart ${it}`, C + 44, -40, 74, { way: PI + 0.5, roll: 0.6 }); wingOf(`dart ${it}`, C + 70, -10, 82, { way: PI + 0.4, roll: 0.5 });
    return { eye: [186, -44, 58], look: [C + 2, 12, 28], fov: 41, clear: true, over: true };
  } },
  'compact crawler': solo('compact crawler', 52, { act: 1, ...guns(-0.4, 0.4) }),
  /** Yours at Cairn: on the ground outside the wall, firing on what a dropship has set down. */
  cairn: { cairn: true, draw() {
    const me = 'compact', it = 'hegemony';
    const at = (side, kind, u, v, way, aim, hit, state) => { put(`attacker ${side} ${kind}`, u, v, { way, tilts: true, state: { ...guns(aim), ...state } }); if (hit) { const c = side === me ? BLUE : ORANGE, m = place(u + (side === me ? 11 : -11), v, 6); flash(m, c.map((x) => x * 0.6), 8); burstOf(m, place(...hit), c, 4, 0.8, [0.12, 0.92], 6); } };
    at(me, 'tank', 74, -26, 0.1, 0, [196, -22, 6]); at(me, 'tank', 88, 14, -0.1, 0, [190, 34, 6]); at(me, 'tank', 66, 52, 0.05, 0, [204, 60, 6]); at(me, 'flaktank', 40, 20, 0, 0.3, null, { turretPitch: 0.8 }); at(me, 'siegegun', 24, -44, 0.1, 0, null, { act: 1 });
    at(it, 'tank', 200, -20, PI, 0, [92, -24, 6]); at(it, 'tank', 214, 60, PI, 0, [80, 50, 6]); put('shield sheet', 184, 28, { way: PI, tilts: true, state: { act: 1 } }); sheet(184, 28, -1, HEAT, 56, 28); at(it, 'tank', 216, 24, PI); put('rocket rack', 250, -40, { way: PI, tilts: true, state: { act: 1, ...guns() } });
    put(`lander ${it}`, 300, 60, { up: 44, way: PI - 0.3, state: { act: 0.8 } }); spout(150, -40, 0.8, 0.3); spout(120, 40, 0.8, 0.5); spout(166, 70, 0.7, 0.35); column(214, 92, 120, 22); fire(214, 92, 8);
    burstOf(place(44, 20, 9), place(196, 30, 92), BLUE, 7, 0.6, [0.05, 0.95], 5); wingOf(`strafer ${it}`, 200, 30, 94, { way: PI + 0.4, roll: 0.5 }); burst(180, 40, 88, 10); burst(210, 10, 104, 10);
    return { eye: [-14, -30, 50], look: [150, 14, 6], fov: 50, over: true };
  } },
};

window.war = (name, size, aside = {}) => {
  const { field, draw, cairn: base = false } = SCENES[name], { gfx } = starwake;
  if (base && !cairn) window.yard.onCairn();
  cairn = base;
  if (extras) gfx.scene.remove(extras);
  gfx.scene.traverse((o) => { if (['weather', 'domes', 'domeLines'].includes(o.name)) o.visible = false; });
  for (const s of starwake.sim?.hazards?.storms ?? []) { s.x = 1e6; s.z = 1e6; } // no wall of dust over the picture
  extras = new THREE.Group(); things = []; rnd = seeded(11); dug = null; holes = []; cuts = []; roads = []; beams = []; WIDE = 300; bed = town = null; LAMPS.value = 0;
  if (cairn) [O, dir] = [[322, -34], [1, 0]]; else lay(...field, aside.seed);
  gfx.scene.add(extras);
  const cam = { ...draw(), ...aside }; if (dug || beams.length) settle();
  const from = cairn ? new THREE.Vector3(420, topAt(420, -10), -10) : window.studio.at([0, 0, 0]), rel = (p) => p.toArray().map((c, i) => c - from.toArray()[i]);
  for (const t of things) t.at = rel(new THREE.Vector3(...t.at));
  const see = ([u, v, up]) => { const p = place(u, v); const y = high(0, 0); return rel(new THREE.Vector3(p.x, cam.over ? p.y + up : Math.max(y + up, name === 'yard' ? p.y + 6 : 0), p.z)); };
  if (cam.you) { const [u, v, up, roll] = cam.you; const p = place(u, v), [yaw] = facing(0); if (cam.over) p.y = place(cam.eye[0], cam.eye[1]).y; things.push({ name: 'your ship', at: rel(new THREE.Vector3(p.x, (cam.over ? p.y : high(0, 0)) + up, p.z)), roll: cam.over ? roll : 0, yaw: yaw + roll, pitch: -0.12, state: { burn: 14 } }); }
  return window.yard.shot({ things, eye: see(cam.eye), look: see(cam.look), fov: cam.fov, clear: cam.clear, near: cairn ? cam.near ?? [[20, 0], 220] : null }, size);
};

/**
 * What a frame of the scene that stands now costs on the GPU (a timer query each, as tests/tools/framesplit.mjs), whole and with a part left out, the ways
 * in turn so that a busy machine slows them alike: `{ way: [the least, the middle] }` in ms, and the draws and triangles of the scene itself.
 */
window.warCost = async (rounds = 12) => {
  const { gfx } = starwake, { renderer } = gfx, gl = renderer.getContext(), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), pixel = new Uint8Array(4), isTown = (o) => town?.geometry.includes(o.geometry);
  const ways = { whole: () => false, 'no town': isTown, 'no smoke or fire': (o) => o.isSprite, 'nothing of the war': (o) => o === extras }, times = Object.fromEntries(Object.keys(ways).map((w) => [w, []]));
  for (let k = 0; k < rounds; k++) for (const way of Object.keys(ways).sort(() => Math.random() - 0.5)) {
    const off = []; gfx.scene.traverse((o) => { if (o.visible && ways[way](o)) { o.visible = false; off.push(o); } });
    const asked = Array.from({ length: 4 }, () => { const q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); gfx.render(); gl.endQuery(timer.TIME_ELAPSED_EXT); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return q; });
    for (const o of off) o.visible = true;
    for (const q of asked.slice(1)) { while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await new Promise((f) => setTimeout(f, 2)); times[way].push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); }
  }
  let calls = 0, triangles = 0; gfx.scene.traverseVisible((o) => { if (!o.geometry) return; calls++; const g = o.geometry; triangles += ((g.index?.count ?? g.attributes.position.count) / 3) * (o.count ?? 1); });
  return { ...Object.fromEntries(Object.entries(times).map(([w, t]) => (t.sort((a, b) => a - b), [w, [t[Math.floor(t.length / 20)], t[t.length >> 1]].map((v) => +v.toFixed(1))]))), calls, triangles: Math.round(triangles), sprites: extras.children.filter((o) => o.isSprite).length };
};

/** For more scenes beside these (units-page.js). */
export { SCENES, BLUE, bank, crater, dig, stake, trap, trench, wire, HEAT, ORANGE, PI, SMOKE, burst, burstOf, column, drive, dust, fire, flash, extras, facing, guns, noises, place, puff, put, rounds, sheet, spout, things, trail, wingOf };
