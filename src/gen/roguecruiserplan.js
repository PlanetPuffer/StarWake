// The rogues' cruiser, the sheath: its plan (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md). What the sim and the picture both
// read: where each part stands however far open it is, how big and how solid it is, which share of its hull it holds, where a fin's jet
// leaves it, where a shot leaves a gun, and whether that shot clears the ship's own hull. Lengths here are its drawing's, UNIT of the
// world's to one; forward is -z, up +y. How it is drawn: gen/shipkit/roguecruiser.js, render/roguecruiser.js. Nothing here makes anything
// new when it is given an `out` to write in.
import { Quaternion, Vector3 } from 'three';

/** World units to one of the drawing's; and how long it is, in the world's. */
export const UNIT = 3, LENGTH = 360;
/** The skin: its mouth and its rear edge when it is shut, and how far it slides back. */
export const SKIN = Object.freeze({ mouth: -39, tail: -3, back: 36 });
/** The steel point, and the short prongs it parts into: where its tip and its foot are, how far it draws in as she opens so that no gun fires across it, where the prongs hinge and how far each swings out (radians). */
export const PROW = Object.freeze({ tip: -55, foot: -33, in: 10, hinge: -46.4, parts: 0.27 });
/** Open, every gun is clear of her at whoever stands within this off her prow (radians). The flight's own tests hold it to 6 degrees, bar one step in twenty; past it a gun asks `clear`. */
export const HOLDS = (8 * Math.PI) / 180;
/** A gun's barrels swing this far off straight ahead and no further (radians): past it she does not fire that gun. */
export const SWINGS = 0.85;
/** Broken, she comes apart in three: her skin, her neck and her stern. Where those part, along her as she lies shut, in the world's units. */
export const BREAKS = Object.freeze([-60, 60]);
/** The charge's two beams meet this far ahead of her middle (360 in the world). */
export const MEETS = 120;

const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 0 before `a`, 1 after `b`, eased between. */
export const ease = (t, a = 0, b = 1) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const _v = new Vector3(), _q = new Quaternion(), _w = new Vector3(), _u = new Vector3(), _t = new Vector3();

/** How far the skin has slid back, and the point has drawn in, on a ship open by `act` (0 shut, 1 open). */
export const slid = (act) => SKIN.back * ease(act, 0, 0.85) ** 1.2;
export const drawnIn = (act) => PROW.in * ease(act, 0.25, 0.85);

// ---------- the fins ----------
const OPEN = Math.atan2(1, 0.16), TUCK = 0.03, AFT = 0.27; // how far out from straight aft a fin stands, open; how far its end is tucked in, shut; how far aft it can lean before it meets an engine (radians)
/** The three fins, folded back round the engines when she is shut: how far round from the top, how long, half as wide at the end and at the root, half as thick, its hinge; `mouth`, its jet's, half as wide and half as high, and how far past the fin's own length its lip is. */
export const FINS = freeze([[1.02, 35, 7.6], [-1.08, 38, 8], [3.1, 29, 7]].map(([a, long, wide], i) => ({
  name: `fin ${i + 1}`, a, long, wide, root: wide * 0.7, thick: 2.4, at: [Math.sin(a) * 8.4, Math.cos(a) * 8, SKIN.tail], out: [Math.sin(a), Math.cos(a), 0], mouth: { wide: wide * 0.5, high: 1.1, lip: 1.4 },
})));
/** How far round its hinge a fin has swung from shut (radians): its end stays where it met the engines while its hinge comes on. `lean`: on past that as far as it is out, ahead to brake or (minus) aft. */
export const folded = (act, lean = 0) => { const s = slid(act) / SKIN.back; return Math.acos(1 - s * (1 - Math.cos(OPEN))) + (TUCK + Math.max(lean, -AFT)) * s; };
export const frame = () => ({ hinge: new Vector3(), way: new Vector3(), face: new Vector3(), across: new Vector3(), mouth: new Vector3() });
/**
 * Fin `i` of a ship open by `act`, its fins leaning by `lean`, into `out` (`frame()`): its `hinge`; `way`, along it and out, `face`, its outer
 * face's, and `across` it, each of length one; and `mouth`, the middle of its jet's mouth. The jet leaves there, along `way`, whatever way it is folded.
 */
export function finFrame(i, act, lean = 0, out = frame()) {
  const f = FINS[i], x = f.out[0], y = f.out[1], t = folded(act, lean) - TUCK, c = Math.cos(t), s = Math.sin(t);
  out.hinge.set(f.at[0], f.at[1], f.at[2] + slid(act));
  out.way.set(x * s, y * s, c);
  out.face.set(x * c, y * c, -s);
  out.across.crossVectors(out.face, out.way);
  out.mouth.copy(out.hinge).addScaledVector(out.way, f.long + f.mouth.lip);
  return out;
}
/** That swing as the kit takes it (kit.js `move`): an axis as long as the angle. */
export const finTurn = (i, act, lean = 0) => { const [x, y] = FINS[i].out, t = folded(act, lean); return [-y * t, x * t, 0]; };

// ---------- the guns ----------
/** Where the fire leaves each kind of gun, in the gun's own lengths (across, up from its foot, ahead), how wide its bore is; the pins its barrels swing on; and the capsule its barrels and house fill (from, to, half as thick). */
export const MUZZLE = freeze({
  compact: { at: [[0, 1.05, 7.35]], r: 0.24, pins: [0, 1.05, 2.4], body: [[0, 1, -2.4], [0, 1.05, 7.35], 0.9] },
  hegemony: { at: [[-0.62, 1.05, 5.35], [0.62, 1.05, 5.35]], r: 0.3, pins: [0, 1.05, 1.7], body: [[0, 1, -2], [0, 1.05, 5.35], 1.3] },
  bloom: { at: [[0, 1.1, 4.5]], r: 0.42, pins: [0, 1.1, 1.4], body: [[0, 1.1, -2], [0, 1.1, 4.5], 1.45] },
});
const SIZE = { compact: 2.35, hegemony: 2.35, bloom: 2.15 };
/** Her six stolen guns, two out of each navy, round the neck: what kind, how far round from the top; where its foot lies under the skin and where it stands run out on its raking arm (`r` from the middle line, `z` along); it begins to run out when she is `rise` open. */
export const GUNS = freeze([['compact', 0.72, -15, -29], ['hegemony', 2.35, -15.5, -32], ['compact', -2.35, -15.5, -29], ['hegemony', -0.72, -15.5, -32], ['bloom', 1.6, -9.5, -34], ['bloom', -1.58, -9.5, -34]]
  .map(([kind, a, z0, z1], i) => ({ name: `gun ${i + 1}`, kind, a, size: SIZE[kind], up: [Math.sin(a), Math.cos(a), 0], stowed: { r: 3.4, z: z0 }, out: { r: 10.3, z: z1 }, rise: (kind === 'bloom' ? 0.72 : 0.56) + 0.02 * (i % 4) })));
/** How far gun `i` has run out (0 to 1) on a ship open by `act`. */
export const runOut = (i, act) => ease(act, GUNS[i].rise, GUNS[i].rise + 0.2);
/** Gun `i`'s foot into `out`. */
export function footOf(i, act, out = new Vector3()) {
  const g = GUNS[i], t = runOut(i, act), r = g.stowed.r + (g.out.r - g.stowed.r) * t;
  return out.set(g.up[0] * r, g.up[1] * r, g.stowed.z + (g.out.z - g.stowed.z) * t);
}
const turnOf = (aim) => { const a = Math.sqrt(aim.pitch * aim.pitch + aim.yaw * aim.yaw); return a < 1e-9 ? _q.identity() : _q.setFromAxisAngle(_w.set(aim.pitch / a, -aim.yaw / a, 0), a); };
const AHEAD = Object.freeze({ yaw: 0, pitch: 0 });
/** Offset [across, up, ahead] of gun `i`'s own lengths in the ship's drawing, into `out`. */
const laid = (g, x, y, z, out) => out.set((g.up[1] * x + g.up[0] * y) * g.size, (-g.up[0] * x + g.up[1] * y) * g.size, -z * g.size); // (its right is up × aft)
/** Point `p` of gun `i`'s barrels where they stand turned by `aim` about their pins, into `out`. */
function onGun(i, p, act, aim, out) {
  const g = GUNS[i], pins = MUZZLE[g.kind].pins;
  laid(g, p[0] - pins[0], p[1] - pins[1], p[2] - pins[2], _v).applyQuaternion(turnOf(aim));
  return footOf(i, act, out).add(_v).add(laid(g, pins[0], pins[1], pins[2], _v));
}
/** The pins gun `i`'s barrels swing on, into `out`. */
export const pinsOf = (i, act = 1, out = new Vector3()) => onGun(i, MUZZLE[GUNS[i].kind].pins, act, AHEAD, out);
/** Muzzle `m` of gun `i`, turned by `aim` ({ yaw to her right, pitch up }, radians), into `out`. */
export const muzzleAt = (i, m, act = 1, aim = AHEAD, out = new Vector3()) => onGun(i, MUZZLE[GUNS[i].kind].at[m], act, aim, out);
/** Half as wide as what gun `i` throws: its bore. */
export const boreOf = (i) => MUZZLE[GUNS[i].kind].r * GUNS[i].size;
/** How gun `i` has to turn for its barrels to point at `target` (in her own drawing's lengths), into `out`. */
export function aimOf(i, target, act = 1, out = { yaw: 0, pitch: 0 }) {
  _t.subVectors(target, pinsOf(i, act, _t)).normalize();
  const off = Math.acos(clamp(-_t.z, -1, 1)), flat = Math.sqrt(_t.x * _t.x + _t.y * _t.y) || 1; // (hypot makes an object a call)
  out.yaw = (_t.x / flat) * off; out.pitch = (_t.y / flat) * off;
  return out;
}

// ---------- the peaks ----------
/** The two Bloom peaks, laid flat along the skin's shoulders and riding on it: where each one's back end is, the mouth at its front its beam leaves by, and half as wide a beam. */
export const PEAKS = freeze([1, -1].map((s, i) => ({ name: `peak ${i + 1}`, a: s * 0.785, foot: [s * 7.9, 7.4, -9], at: [s * 5.6, 7.1, -42], r: 0.45 })));
export const peakAt = (i, act = 0, out = new Vector3()) => { const { at } = PEAKS[i]; return out.set(at[0], at[1], at[2] + slid(act)); } // (taken apart, a list makes an iterator each time);

/** Her three engines, each off another ship: its middle line, its mouth and its bell, half as wide. */
export const ENGINES = freeze([{ name: 'engine 1', at: [-0.8, 10.6], z: [34, 62], r: 9.2 }, { name: 'engine 2', at: [10.8, -6.6], z: [36, 60], r: 7.4 }, { name: 'engine 3', at: [-11, -6.4], z: [36, 65], r: 7.8 }]);

// ---------- clear of herself ----------
/** The steel point as capsules, tall and thin as it is: from, to, half as thick. It rides as it draws in. */
const POINT = freeze([[-46.4, -42.5, 1.4, 2.7], [-42.5, -39, 2, 3.7], [-39, -33, 1.4, 3.7]].flatMap(([z0, z1, high, r]) => [-1, 0, 1].map((y) => [[0, y * high - 0.6, z0], [0, y * high, z1], r])));
/** The prongs its tip parts into: which way each swings, and where its hinge and its end are. */
export const PRONGS = freeze([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, y]) => ({ side: [x, y], out: [x * 0.36, y * 0.93, 0], at: [x * 0.8, y * 1.8 - 0.8, PROW.hinge], tip: [x * 0.15, y * 0.6 - 1, PROW.tip], r: 1.15, thins: 0.35 })));
/** The end of prong `p`, `parted` so far, before the point draws in, into `out`. */
export const prongEnd = (p, parted, out) => { _v.set(p.tip[0] - p.at[0], p.tip[1] - p.at[1], p.tip[2] - p.at[2]).applyAxisAngle(_w.set(p.out[1], -p.out[0], 0), PROW.parts * parted); return out.set(p.at[0], p.at[1], p.at[2]).add(_v); };
/** How near the line from `a` to `b` comes to the line from `c` to `d`, or to a cone about that: `thins`, how much less thick it is at `d`. */
function between(a, b, c, d, thins = 0) {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z, wx = a.x - c.x, wy = a.y - c.y, wz = a.z - c.z;
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz, det = uu * vv - uv * uv;
  let s = det > 1e-9 ? clamp((uv * vw - vv * uw) / det) : 0;
  const t = clamp((uv * s + vw) / vv);
  s = clamp((uv * t - uw) / uu);
  const x = wx + s * ux - t * vx, y = wy + s * uy - t * vy, z = wz + s * uz - t * vz;
  return Math.sqrt(x * x + y * y + z * z) + thins * t; // (hypot makes an object a call)
}
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _aim = { yaw: 0, pitch: 0 }, ONWARD = Object.freeze(new Vector3(0, 0, -1)), WHOLE = Object.freeze({ act: 1, parted: 0, gone: Object.freeze([]) });
const past = (from, target, half, c, d, r, thins) => between(from, target, c, d, thins) > r + half;
/** Whether what leaves `from` for `target`, `half` as wide, misses her steel point. */
function missesPoint(from, target, half, act, parted = 0, gone = WHOLE.gone) {
  if (gone.includes('prow')) return true;
  const back = drawnIn(act);
  for (let k = 0; k < POINT.length; k++) {
    const c = POINT[k][0], d = POINT[k][1];
    if (!past(from, target, half, _c.set(c[0], c[1], c[2] + back), _d.set(d[0], d[1], d[2] + back), POINT[k][2])) return false;
  }
  for (let k = 0; k < PRONGS.length; k++) {
    const p = PRONGS[k];
    prongEnd(p, parted, _d).z += back;
    if (!past(from, target, half, _c.set(p.at[0], p.at[1], p.at[2] + back), _d, p.r, p.thins)) return false;
  }
  return true;
}
/** Each gun's barrels and house as they stand run out and straight ahead: from, to, half as thick. */
const STRAIGHT = freeze(GUNS.map((g, j) => { const body = MUZZLE[g.kind].body; return { from: onGun(j, body[0], 1, AHEAD), to: onGun(j, body[1], 1, AHEAD), r: body[2] * g.size }; }));
/**
 * Whether gun `i` can fire at `target` (in her own drawing's lengths) and its shot go clear of every part of her: her point, whole or
 * parted, and the other guns, laid as it is or straight ahead. `state`: { act, parted (0 to 1), gone (the names of the parts shot off) }. One that says no is not to be fired.
 */
export function clear(i, target, state = WHOLE) {
  const act = state.act ?? 1, gone = state.gone ?? WHOLE.gone, g = GUNS[i];
  if (act < 1 || gone.includes(g.name)) return false;
  const aim = aimOf(i, target, act, _aim);
  if (Math.sqrt(aim.yaw * aim.yaw + aim.pitch * aim.pitch) > SWINGS) return false;
  const half = boreOf(i), muzzles = MUZZLE[g.kind].at.length, body = MUZZLE[g.kind].body;
  for (let m = 0; m < muzzles; m++) { // (the cheapest first: the guns that stand straight are laid once for good)
    muzzleAt(i, m, act, aim, _a);
    for (let j = 0; j < GUNS.length; j++) if (j !== i && !gone.includes(GUNS[j].name) && !past(_a, target, half, STRAIGHT[j].from, STRAIGHT[j].to, STRAIGHT[j].r)) return false;
  }
  for (let m = 0; m < muzzles; m++) {
    muzzleAt(i, m, act, aim, _a);
    if (!missesPoint(_a, target, half, act, state.parted, gone) || !missesPoint(onGun(i, body[0], act, aim, _b), _a, body[2] * 0.6 * g.size, act, state.parted, gone)) return false; // (nor may its own barrels lie across it)
    for (let j = 0; j < GUNS.length; j++) {
      if (j === i || gone.includes(GUNS[j].name)) continue;
      const other = MUZZLE[GUNS[j].kind].body;
      if (!past(_a, target, half, onGun(j, other[0], act, aim, _c), onGun(j, other[1], act, aim, _d), STRAIGHT[j].r)) return false;
    }
  }
  return true;
}
/** The same of peak `i`'s beam, which she fires shut. */
export const peakClear = (i, target, state = WHOLE) => !(state.gone ?? WHOLE.gone).includes(PEAKS[i].name) && missesPoint(peakAt(i, 0, _a), target, PEAKS[i].r, 0, state.parted, state.gone);
/** A peak's beam swings this far off straight ahead and no further (radians): whether those of the peaks she has all reach `target` so. They burn as one, or not. */
export const PEAK_SWINGS = 0.4;
export function peaksReach(target, gone) {
  for (let i = 0; i < PEAKS.length; i++) if (!gone.includes(PEAKS[i].name) && _b.copy(target).sub(peakAt(i, 0, _a)).angleTo(ONWARD) > PEAK_SWINGS) return false;
  return true;
}

/** Her point's own shot leaves from between its parted prongs, this far ahead of their ends (so that it never starts inside them), and swings this far off straight ahead and no further (radians). */
const BEFORE = 0.4, LEANS = 0.6;
/** Where that is, on a ship open by `act`, into `out`. */
export function noseAt(act = 1, out = new Vector3()) {
  out.set(0, 0, 0);
  for (const p of PRONGS) out.addScaledVector(prongEnd(p, 1, _u), 1 / PRONGS.length);
  out.z += drawnIn(act) - BEFORE;
  return out;
}
/** Half as wide as it may be: no wider than the gap between two of the prongs' ends. */
export const NOSE_BORE = Math.min(...PRONGS.flatMap((p, i) => PRONGS.slice(i + 1).map((q) => prongEnd(p, 1, new Vector3()).distanceTo(prongEnd(q, 1, new Vector3()))))) / 2;
/** Whether her point can fire at `target` (in her own drawing's lengths), clear of her prongs and her guns; `state` as `clear`'s. */
export function noseClear(target, state = WHOLE) {
  const { act = 1, gone = WHOLE.gone } = state;
  if (act < 1 || gone.includes('prow')) return false;
  noseAt(act, _a);
  _t.subVectors(target, _a).normalize();
  if (-_t.z < Math.cos(LEANS)) return false;
  for (let j = 0; j < GUNS.length; j++) {
    if (gone.includes(GUNS[j].name)) continue;
    const { body } = MUZZLE[GUNS[j].kind];
    if (!past(_a, target, NOSE_BORE, onGun(j, body[0], act, AHEAD, _c), onGun(j, body[1], act, AHEAD, _d), body[2] * GUNS[j].size)) return false;
  }
  return true;
}

// ---------- her parts ----------
/**
 * What of her can be shot off, and what is only hit: each part's `share` of her hull; `takes`, how much of a hit there tells; and the box it
 * fills (`half` its half lengths, `mid` its middle) in its own frame, which `standing` stands. `off`: it comes away, leaving a stump.
 * `round`: how wide and high the boxes are that fill one with no corners, as the skin is: the peaks lie on its shoulders.
 */
export const PARTS = freeze([
  ...FINS.map((f) => ({ name: f.name, kind: 'fin', off: true, share: 0.07, takes: 1, half: [f.wide * 0.9, f.thick, f.long / 2], mid: [0, 0, f.long / 2] })),
  ...GUNS.map((g) => ({ name: g.name, kind: g.kind, off: true, share: 0.04, takes: 1, half: [1.4 * g.size, 1.2 * g.size, 4 * g.size], mid: [0, 1.1 * g.size, -1.8 * g.size] })),
  { name: 'prow', kind: 'prow', off: true, share: 0.07, takes: 1, half: [3.2, 4.6, 11], mid: [0, -0.4, -44] },
  ...PEAKS.map((p) => ({ name: p.name, kind: 'peak', off: true, share: 0.025, takes: 1, half: [2.5, 1.7, 15.9], mid: [Math.sign(p.at[0]) * 6.6, 7.1, -25.4] })),
  ...ENGINES.map((e) => ({ name: e.name, kind: 'engine', off: true, share: 0.09, takes: 1.5, half: [e.r, e.r, (e.z[1] - e.z[0]) / 2], mid: [...e.at, (e.z[0] + e.z[1]) / 2] })),
  { name: 'neck', kind: 'neck', off: false, share: 0, takes: 1.5, half: [3.6, 4.6, 34], mid: [0, 0, 0] },
  { name: 'skin', kind: 'skin', off: false, share: 0, takes: 0.6, half: [8.6, 8.2, 18], round: [[8.6, 3.1], [6.1, 5.8], [3.3, 8.2]], mid: [0, 0, -21] },
]);
export const PART = Object.freeze(Object.fromEntries(PARTS.map((p) => [p.name, p])));
const _f = frame(), Z = new Vector3(0, 0, 1), MIDDLE = [0, 1.1, 1.8]; // (the last: of a gun, in its own lengths)
/** Where the box of part `p` (PARTS) stands on a ship open by `act`, its fins leaning by `lean`: its middle into `pos`, how it is turned into `turn`, in her own drawing. */
export function standing(p, act, lean, pos, turn) {
  turn.identity();
  pos.set(p.mid[0], p.mid[1], p.mid[2]);
  if (p.kind === 'fin') {
    const i = PARTS.indexOf(p);
    finFrame(i, act, lean, _f);
    turn.setFromAxisAngle(_u.set(-FINS[i].out[1], FINS[i].out[0], 0), folded(act, lean) - TUCK).multiply(_q.setFromAxisAngle(Z, -FINS[i].a));
    pos.copy(_f.hinge).addScaledVector(_f.way, p.mid[2]);
  } else if (MUZZLE[p.kind]) {
    const i = PARTS.indexOf(p) - FINS.length;
    onGun(i, MIDDLE, act, AHEAD, pos);
    turn.setFromAxisAngle(Z, -GUNS[i].a);
  } else if (p.kind === 'prow') pos.z += drawnIn(act);
  else if (p.kind === 'peak' || p.kind === 'skin') {
    pos.z += slid(act);
    if (p.kind === 'peak') turn.setFromAxisAngle(Z, p.name === PEAKS[0].name ? -PEAKS[0].a : -PEAKS[1].a);
  }
  return pos;
}
