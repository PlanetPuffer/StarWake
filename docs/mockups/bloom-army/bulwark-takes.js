// The bulwark drawn to move, two takes for the owner after he turned down how it moved in the game (30 December): A, afloat, its slabs standing apart and closing in a wave from gate to stern; B, carried
// on its own four walls, which it plants and draws past. Neither has a loose piece. Its slabs are units.js's; its trench is closed by three pairs of lapped lids. Nothing of it is in the game.
//
// Their state (drawing units and radians): `lift` how far over where it is drawn, `lean` (nose up) and `roll` of the body; `opens` ([gate, lap, shield, shield] by side, 0 to 1) how far each slab stands out;
// `shut` (0 to 1) the gate clapped to; `lids` (0 to 1: they lift one after the other), `full` (0 to 1) its flares, `ready` (how many of its four small missiles are in their cells); `glow` how full its light is, `jet` its fires.
// B's `walls` ([{ off: [x, y, z], yaw, tip }] in the thing's own frame): where each stands.
import * as THREE from 'three';
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, along, mix, round, turnAbout, work, coat } from './shellwork.js';
import { turned } from './bells.js';
import { ACID, HEART } from './beast.js';
import { MAGENTA, PALE } from './sky.js';
import { frame, hinged, point } from './rig.js';
import { CUPS, DEEP, HIGH, SHIELDS, SCALE as K, cup, flare, hoop, hoopPose, slab, vent } from './units.js';

const { PI, sin, cos, abs, max, min } = Math, both = (f) => [1, -1].forEach(f);
export { K };
export const HANG = 1.9, LOOK = { inner: ACID, second: HEART, fill: 0.24, size: 6, crease: 0.25 };

/** As rig.js's, but each part may wear its own light: `pose` gives `[part, frame, how full its light is]`. */
function rigged(name, size, parts, pose, look = LOOK) {
  const drawn = new Map(), skins = new Map();
  const part = (id) => { if (!drawn.has(id)) { const s = work(); parts[id](s); drawn.set(id, s.finish(look)); } return drawn.get(id); };
  const skin = (glow = 1.25) => { const beat = Math.round(glow * 10) / 10; if (!skins.has(beat)) skins.set(beat, coat({ ...look, beat })); return skins.get(beat); };
  return {
    name, size, unit: 1, ground: 0, pieces: { body: { object: () => new THREE.Group() } },
    stood: (state) => pose(state).map(([id, at]) => ({ name: id, p: part(id).geometry.attributes.position.array, at })),
    cost: () => { const p = pose({}); return { bodies: p.length, triangles: p.reduce((n, [id]) => n + part(id).userData.triangles, 0) }; },
    pose(state, { body }) { const own = body.children[0]; own.clear(); own.add(...pose(state).map(([id, m, glow]) => { const mesh = part(id).clone(); mesh.material = skin(glow); mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); return mesh; })); },
  };
}

// ---------- what both are made of ----------
const GATE = frame([0, 0, 5.6]), LEAF = { 1: 8.8, [-1]: 10.6 };
/** A plate at `P(u, v, how deep in it)`, shell on its back too, for that is seen. */
const backed = (s, P, o) => { s.plate((u, v) => P(u, v, 0), o); s.plate((u, v) => P(mix(0.05, 0.95, u), mix(0.05, 0.95, v), 0.85 * o.t), { nu: 2, nv: 3, thin: true, out: o.out.map((x) => -x), paint: HORN }); };
/** A slab of the gate on side `k`, as units.js draws it, and its back. */
const leafOf = (k, a, w, r, h, o) => (s) => { slab(s, k * a, w, r, h, { skew: k, ...o }); s.plate((u, v) => { const x = (2 * u - 1) * 0.92, y = mix(0.05, 0.95, v), off = (x * k + 1) / 2; return round(k * a + x * w, r + o.ridge * (1 - abs(x)) - 2.3 * y * y - 0.9 * (1 - y) ** 3 - 1.45, mix(2.0 + 1.6 * off, h - o.fall * off ** 1.4, y)); }, { nu: 2, nv: 3, thin: true, out: round(k * a, -1, 0), paint: HORN }); };
const HEMMED = (tone) => (u, v) => (v < 0.22 ? MAGENTA : tone);
const cleft = (s) => s.within(GATE, () => {
  s.plate((u, v) => { const [r, y] = along([[8.3, 2.4], [8.4, 3.4], [7.7, 4.6], [6.6, 5.6]], v); return round((2 * u - 1) * 0.8, r, y); }, { nu: 10, nv: 3, t: 0.5, out: [0, 0.2, -1], paint: LIGHT, rim: DARK });
  s.core([0, 4.6, -9.6], [0.9, 3.0, 0.9], { nu: 9, nv: 7, flow: 1 });
});
/** The dark keel, lit across in three bands under its lids, a line of light low down its sides, which stand `wide` as far out; its fire bare behind. */
const trunk = (wide) => (s) => {
  s.plate((u, v) => [mix(-3.8, 3.8, u) * mix(1, 0.85, v), HIGH(v) - 1.3 + 0.3 * cos((u - 0.5) * PI), mix(-3.2, 9.6, v)], { t: 1.2, nu: 5, nv: 12, out: [0, 1, 0], paint: (u, v) => ([0.2, 0.48, 0.75].some((x) => abs(v - x) < 0.06) ? LIGHT : DARK), rim: DARK });
  both((k) => s.plate((u, v) => { const [x, y] = along([[2.3, 4.7], [4.9, 4.6], [5.7, 2.8], [4.2, 1.5]], u); return [k * x * wide * mix(1, 0.85, v), y, mix(-2.4, 11.0, v)]; }, { t: 0.4, nu: 4, nv: 6, out: [k, 0.4, 0], paint: (u) => (u < 0.72 ? DARK : LIGHT), rim: DARK }));
  s.core([0, 2.7, 9.2], [2.2, 1.1, 1.4], { nu: 12, nv: 7, flow: 1 });
};
const belly = (s) => s.plate((u, v) => { const x = 2 * u - 1; return [x * 4.6 * mix(1, 0.8, v), 1.3 + 0.8 * x * x + 0.5 * v, mix(-2.6, 9.6, v)]; }, { t: 0.8, nu: 5, nv: 6, out: [0, -1, 0], paint: (u) => (abs(u - 0.5) > 0.36 ? BONE : PLUM) });
/** What joins the gate to the back behind it: one broad plate, so that nobody sees down into it from above. */
const nape = (s) => s.plate((u, v) => { const x = 2 * u - 1; return [x * mix(4.6, 3.9, v), mix(6.7, 5.9, v) - 1.2 * x * x, mix(-3.7, -0.5, v)]; }, { t: 0.7, nu: 4, nv: 2, out: [0, 1, 0], paint: (u, v) => (v > 0.7 ? MAGENTA : BONE) });
/** Its lids: four slabs of unlike size, hinged at their outer edges and closing the trench from shield to shield, flat on top; they meet off the middle, and not in rows (that read as an insect's back).
 *  [side, how far in it reaches, from, to (along the back, 0 to 1), tone, edged in plum]. */
const WIDE = 4.5, LIDS = [[1, -0.75, 0.0, 0.6, PALE, 0], [1, 0.35, 0.63, 1.03, BONE, 1], [-1, 0.85, 0.0, 0.4, BONE, 1], [-1, -0.2, 0.43, 1.03, PALE, 0]];
const lid = ([k, to, a, b, tone, edged]) => (s) => s.plate((u, v) => { const x = mix(WIDE, to, u), q = min(1, (WIDE - x) / 2.7), at = mix(a, b, v); return [k * x * (1 - 0.1 * at), HIGH(at) - 0.25 + 1.95 * q ** 0.8, DEEP(at) + 0.2]; }, { t: 0.6, nu: 3, nv: 2, bevel: 0.07, out: [0, 1, 0], paint: (u, v) => (edged && v > 0.5 ? MAGENTA : tone) });
/** The four cells its small missiles stand in, outside the flares' cups and lower; and one of them. */
export const CELLS = [[1, 0], [-1, 1], [1, 2], [-1, 0]].map(([k, r]) => { const v = 0.16 + 0.32 * r; return [k * 2.6, HIGH(v) - 0.7, DEEP(v)]; });
const cell = (s) => { turned(s, [[0.3, 0.1], [0.42, 0.55], [0.62, 0.6], [0.66, -0.4]], { n: 7, paint: [DARK, IVORY, HORN] }); turned(s, [[0.02, 0.05], [0.34, 0.12]], { n: 7, paint: DARK }); };
const dart = (s) => s.core([0, 0.45, 0], [0.33, 0.62, 0.33], { nu: 7, nv: 5, flow: 1 }); // (the flare's own shape, 0.6 of its size)
const COMMON = { cleft, belly, nape, cup, flare, cell, dart, ...Object.fromEntries(LIDS.map((a, i) => [`lid ${i}`, lid(a)])) };

/** The body, all but its slabs, in the frame `own`. */
function trunkOf(own, { lids = 0, full = 1, ready = 4, glow = 1.25 }) {
  return [['cleft', own, glow + 0.2], ['trunk', own, glow], ['belly', own, glow], ['nape', own, glow],
    ...LIDS.map(([k, , a], i) => [`lid ${i}`, hinged(own, [k * WIDE, HIGH(a) - 0.2, 0], [0, 0, -k * 1.35 * max(0, min(1, 1.6 * lids - 0.2 * i))]), glow]),
    ...CUPS.flatMap(([p, turn]) => { const m = own.clone().multiply(frame(p, turn)); return [['cup', m, glow], ...(full > 0.05 ? [['flare', m.clone().scale({ x: full, y: full, z: full }), 1.4]] : [])]; }),
    ...CELLS.flatMap((p, i) => { const m = own.clone().multiply(frame(p)); return [['cell', m, glow], ...(i >= 4 - ready ? [['dart', m, 1.5]] : [])]; })];
}
/** The frame of the body of either in its thing's. */
export const bodyAt = ({ lift = HANG, lean = 0, roll = 0 }) => hinged(frame([0, lift, 0]), [0, 4, 3], [lean, 0, roll]);

// ---------- A: afloat ----------
const shield = ([k, z0, z1, h, x, tone]) => (s) => backed(s, (u, v, deep) => { const [r, y] = along([[x - 0.7, 1.6], [x, 3.2], [x - 0.7, 0.72 * h], [x - 3.6, h]], v); return [k * (r - deep + 1.0 * (1 - abs(2 * u - 1)) + 0.9 * (0.5 - u)), y - (v > 0.5 ? 1.3 * (1 - u) * (2 * v - 1) : -0.9 * u * (1 - 2 * v)), mix(z0, z1, u) + 1.7 * v * v]; }, { t: 1.2, nu: 2, nv: 4, bevel: 0.07, out: [k, 0.4, 0], paint: (u, v) => (v < 0.24 ? MAGENTA : tone) });
const jet = (s) => s.core([0, -0.55, 0], [1.15, 0.85, 1.15], { nu: 9, nv: 6, flow: 1 });
export const VENTS = [[2.7, 1.1, -0.6], [-2.7, 1.1, -0.6], [0, 1.6, 6.4]];
const partsA = { ...COMMON, trunk: trunk(1), vent, jet, ...Object.fromEntries(SHIELDS.map((a, i) => [`shield ${i}`, shield(a)])),
  ...Object.fromEntries([1, -1].flatMap((k) => [[`gate ${k}`, (s) => s.within(GATE, () => leafOf(k, 0.35, 0.27, 11.9, LEAF[k], { fall: 1.7, ridge: 1.1, back: 2.3, t: 1.7, paint: HEMMED(PALE) })(s))], [`lap ${k}`, (s) => s.within(GATE, () => leafOf(k, 0.74, 0.23, 10.6, LEAF[k] - 2.6, { fall: 2.2, ridge: 0.9, paint: HEMMED(BONE) })(s))]])) };
const poseA = (st) => {
  const { opens = { 1: [0.2, 0.2, 0.2, 0.2], [-1]: [0.2, 0.2, 0.2, 0.2] }, shut = 0, glow = 1.25, jet: j = 1 } = st, own = bodyAt(st);
  const slabs = [1, -1].flatMap((k) => { const [g, l] = opens[k]; return [
    [`gate ${k}`, hinged(own.clone().multiply(frame([0, 0.25 * g, -1.0 * g - 0.5 * shut])), [0, 0, 5.6], [0, -k * (0.06 * g - 0.09 * shut), 0]), glow],
    [`lap ${k}`, hinged(own.clone().multiply(frame([k * 1.1 * l, 0.35 * l, -0.5 * l])), [0, 0, 5.6], [0, -k * (0.07 * l - 0.11 * shut), 0]), glow]]; });
  const sides = SHIELDS.map(([k, z0, z1, , x], i) => { const o = opens[k][2 + (i % 2)]; return [`shield ${i}`, hinged(own.clone().multiply(frame([k * 1.5 * o, 0.7 * o, 0.3 * o])), [k * x, 2, (z0 + z1) / 2], [0, 0, -k * 0.13 * o]), glow]; });
  return [...trunkOf(own, st), ...slabs, ...sides, ...VENTS.flatMap((p) => { const m = own.clone().multiply(frame(p)); return [['vent', m, 1.6], ['jet', m.clone().scale({ x: 1, y: j, z: 1 }), 1.9]]; })];
};

// ---------- B: on its own walls ----------
/** Its four walls: [side, where along it, how high, how far out, half as long as it is, its tone]; the hind pair stands inside the fore pair, so that they pass. */
export const WALLS = [[1, 2.9, 8.8, 7.7, 3.4, BONE], [-1, 2.9, 10.0, 7.7, 3.5, PALE], [1, 10.0, 9.2, 6.0, 3.2, PALE], [-1, 10.0, 8.2, 6.0, 3.2, BONE]];
const wall = ([k, , h, x, half, tone]) => (s) => backed(s, (u, v, deep) => { const e = 2 * u - 1, [r, y] = along([[0, 0], [0.25, 1.8], [0.1, 0.6 * h], [-1.5, h]], v); return [k * (r - deep + 0.8 * (1 - abs(e))), y + 0.22 * e * e * (1 - v) - (v > 0.5 ? 1.5 * (1 - u) * (2 * v - 1) : 0), half * e * mix(1, 0.8, v) + 1.5 * v * v]; }, { t: 1.6, nu: 2, nv: 4, bevel: 0.07, out: [k, 0.3, 0], paint: (u, v) => (v < 0.24 ? MAGENTA : tone) });
const partsB = { ...COMMON, trunk: trunk(0.86), ...Object.fromEntries(WALLS.map((a, i) => [`wall ${i}`, wall(a)])),
  ...Object.fromEntries([1, -1].map((k) => [`gate ${k}`, (s) => s.within(GATE, () => leafOf(k, 0.37, 0.3, 11.9, LEAF[k] + 0.2, { fall: 1.9, ridge: 1.1, back: 2.3, t: 1.8, foot: 1.2, paint: HEMMED(PALE) })(s))])) };
const poseB = (st) => {
  const { walls = WALLS.map(([k, z, , x]) => ({ off: [k * x, 0, z], yaw: 0, tip: 0 })), shut = 0, glow = 1.25 } = st, own = bodyAt({ lift: 1.5, ...st });
  return [...trunkOf(own, st), ...[1, -1].map((k) => [`gate ${k}`, hinged(own, [0, 0, 5.6], [0, k * 0.09 * shut, 0]), glow]), ...walls.map(({ off, yaw, tip }, i) => [`wall ${i}`, frame(off, [tip, yaw, 0]), glow])];
};

// ---------- a soldier with no loose pieces, a missile, and grass pressed flat ----------
const bare = rigged('soldier bare', [10, 10.8, 10], hoop, (st) => hoopPose(st).filter(([id]) => !id.startsWith('chip')).map(([id, m]) => [id, m, st.glow ?? 1.4]), { ...LOOK, size: 2.2 });
const missile = rigged('small missile', [1, 1.4, 1], { dart: (s) => s.core([0, 0, 0], [0.33, 0.62, 0.33], { nu: 8, nv: 6, flow: 1 }) }, () => [['dart', frame(), 2]], { ...LOOK, size: 1 });
/** Blades laid outward from the middle, pale side up and dark between; `state.a` how plain (0 to 1). */
const pressed = { name: 'pressed', size: [2, 0.1, 2], unit: 1, ground: 0, pieces: { body: { object() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = (n) => { const x = sin(n * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };
  for (let i = 0; i < 900; i++) { const a = i * 2.39996, d = 118 * Math.sqrt(r(i)), long = 10 + 16 * r(i + 7), f = max(0, 1 - (d / 122) ** 2); g.strokeStyle = `rgba(${i % 2 ? '176,190,110' : '34,48,16'},${0.55 * f})`; g.lineWidth = 1.5 + 2 * r(i + 3); g.beginPath(); g.moveTo(128 + cos(a) * d, 128 + sin(a) * d); g.lineTo(128 + cos(a + 0.12) * (d + long), 128 + sin(a + 0.12) * (d + long)); g.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -2500 }));
} } }, pose({ a = 1 }, { body }) { body.children[0].material.opacity = a; body.children[0].material.color.setScalar(0.55); } };

export const TAKES = [rigged('take A', [16, 12, 18], partsA, poseA), rigged('take B', [18, 12, 18], partsB, poseB), bare, missile, pressed];
export { point, turnAbout };
