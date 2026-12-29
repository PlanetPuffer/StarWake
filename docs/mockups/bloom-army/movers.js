// Army A made to move: each of its beasts in jointed parts (rig.js), and how it goes. A beast stands on the ground at its own nothing, -z ahead.
// `far` is how far it has come: every foot is planted by it, so none slides at any speed.
import { BONE, DARK, FIRE, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, along, each, mix, round, stuff } from './shellwork.js';
import { AMBER, add, ahead, barrel, bell, body, both, cyl, joint, lames, leaf, leg, maw, piston } from './beast.js';
import { MORTAR_FOOT, MORTAR_TILT, bulwarkBody, mortarBody, mortarThroat } from './army-a.js';
import { frame, hinged, limb, point, rig } from './rig.js';
import { Vector3 } from 'three';

const look = (size, more) => ({ size, inner: AMBER, second: 0xffc070, ...more }), TURN = 2 * Math.PI;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); }, frac = (x) => x - Math.floor(x);

// ---------- limbs: a thigh and a shin, each one solid sleeve of shell, and nothing on them that swings ----------
const thigh = (L, w, { knee = true } = {}) => (s) => {
  joint(s, [0, 0, 0], w * 0.9, w * 0.8);
  s.horn([[0, w * 0.5, 0], [0, -L * 0.4, w * 0.08], [0, -L * 0.93, 0]], [[w * 1.05, w * 1.35], [w * 1.12, w * 1.4], [w * 0.66, w * 0.76]], { n: 8, rows: 5, tip: null });
  s.horn([[0, w * 0.3, -w * 0.5], [0, -L * 0.45, -w * 0.62], [0, -L * 0.9, -w * 0.3]], [[w * 0.8, w * 0.95], [w * 0.85, w * 1.0], [w * 0.4, w * 0.5]], { n: 6, rows: 4, paint: PLUM, tip: null });
  if (knee) joint(s, [0, -L, 0], w * 0.62, w * 0.74);
};
const shin = (L, w, { claws = 2, foot = true } = {}) => (s) => {
  s.horn([[0, -w * 0.1, 0], [0, -L * 0.35, w * 0.12], [0, -L * (foot ? 0.86 : 0.98), 0]], [[w * 0.72, w * 0.85], [w * 0.92, w * 1.1], [w * 0.58, w * 0.66]], { n: 8, rows: 5, tip: null });
  if (!foot) return;
  for (let i = 0; i < claws; i++) { const x = claws === 1 ? 0 : (2 * i) / (claws - 1) - 1; s.horn([[x * w * 0.35, -L + w * 0.75, 0], [x * w * 0.72, -L + w * 0.55, -w * 1.0], [x * w * 0.9, -L + w * 0.04, -w * 1.95]], [[w * 0.5, w * 0.55], [w * 0.46, w * 0.44], [0.03, 0.03]], { n: 6, rows: 4, tip: IVORY }); }
  s.horn([[0, -L + w * 0.75, 0], [0, -L + w * 0.35, w * 0.5], [0, -L + w * 0.06, w * 1.1]], [[w * 0.45, w * 0.5], [w * 0.36, w * 0.36], [0.03, 0.03]], { n: 6, rows: 3, tip: IVORY });
};
const pad = (w) => (s) => { // a broad foot, level on the ground: its top the ankle, its sole `w` below
  joint(s, [0, 0, 0], w * 0.62, w * 0.75);
  s.horn([[0, w * 0.1, 0.1 * w], [0, -w * 0.45, 0], [0, -w * 1.0, 0]], [[w * 0.75, w * 0.8], [w * 1.0, w * 1.05], [w * 1.12, w * 1.2]], { side: [1, 0, 0], n: 8, rows: 3, tip: null });
  for (const x of [-0.75, 0, 0.75]) s.horn([[x * w * 0.7, -w * 0.45, -w * 0.5], [x * w, -w * 0.6, -w * 1.25], [x * w * 1.15, -w * 0.98, -w * 1.95]], [[w * 0.4, w * 0.45], [w * 0.36, w * 0.36], [0.03, 0.03]], { n: 6, rows: 3, tip: IVORY });
};
/** Where a foot is, `beat` of the way through its round: on the ground for `duty` of it, going back under the beast by just what the beast goes on, then lifted `lift` and put down ahead. */
export function step(beat, duty, stride, lift, reach = 0.12) {
  const p = frac(beat), back = duty * stride;
  if (p < duty) return [0, back * (p / duty - 0.5)];
  const q = (p - duty) / (1 - duty);
  return [lift * Math.sin(Math.PI * q) ** 0.8, mix(back / 2, -back / 2, ease(q)) + reach * back * Math.sin(TURN * q)];
}

// ---------- the runner: a long low bound, hind pair, air, fore pair, gathered, again ----------
export const BOUND = 17, HOUND = { l1: 2.3, l2: 2.75, duty: 0.24 };
const WAIST = [0, 4.1, 0.4], NECK = [0, 3.9, -3.5], MAW = { w: 1.3, long: 4.2, tip: 0.1, open: 0, high: 0.8, fangs: 4, hook: 0.16 };
const houndParts = {
  fore(s) {
    body(s, [[0, 4.05, 1.1], [0, 4.25, -0.8], [0, 4.4, -2.2], [0, 4.0, -3.4]], { r: [1.15, 1.45, 1.75, 1.2], h: [1.05, 1.3, 1.55, 1.0], n: 4, t: 0.16, keel: 0.3, flare: 0.2 });
    for (const [z, y, l] of [[-2.6, 5.4, 1.5], [-1.0, 5.2, 1.3]]) s.horn([[0, y, z], [0, y + l * 0.45, z + 0.8], [0, y + l * 0.7, z + 2.2]], [[0.34, 0.75], [0.27, 0.6], [0.03, 0.04]], { n: 5, rows: 4 });
  },
  skull(s) { maw(s, NECK, { ...MAW, only: 'skull' }); },
  jaw(s) { maw(s, NECK, { ...MAW, only: 'jaw' }); },
  hind(s) {
    body(s, [[0, 3.3, 4.2], [0, 3.95, 2.6], [0, 4.1, 0.3]], { r: [0.85, 1.3, 1.2], h: [0.75, 1.2, 1.1], n: 3, t: 0.16, keel: 0.3, flare: 0.2 });
    both((k) => bell(s, [k * 0.7, 3.9, 3.3], [k * 0.2, 0.25, 1], 0.4, 0.9, { petals: 3 }));
    s.horn([[0, 3.4, 3.8], [0, 3.4, 5.0], [0, 3.8, 6.0]], [[0.5, 0.45], [0.36, 0.4], [0.02, 0.05]], { n: 6, rows: 4 });
  },
  arm: thigh(HOUND.l1, 0.72), paw: shin(HOUND.l2, 0.6), ham: thigh(HOUND.l1, 0.86), hock: shin(HOUND.l2, 0.62),
};
/** Its trunk, head and jaw: `head` ([up, to its left, over]) on its neck, its mouth `open` (radians). */
const houndTrunk = (own, tuck, head, open) => { const fore = hinged(own, WAIST, [-0.4 * tuck, 0, 0]), hind = hinged(own, WAIST, [tuck, 0, 0]), skull = hinged(fore, NECK, head).multiply(hinged(frame(), NECK, [0.35 * open, 0, 0])); return { fore, hind, out: [['fore', fore], ['hind', hind], ['skull', skull], ['jaw', hinged(skull, NECK, [-0.9 * open, 0, 0])]] }; };
const houndLimb = (m, hip, foot, way, a, b) => { const l = limb(point(m, hip), foot, HOUND.l1, HOUND.l2, way); return [[a, l.upper], [b, l.lower]]; };
/** Running (`far`) or standing; or in `act`, its attack (biting.js): `{ at, turn, tuck, head, open, paws, hocks }`, its feet where they are in its own ground's frame, or `{ own }` in its trunk's. */
export function houndPose({ far = null, act = null }) {
  if (act) {
    const { at = [0, 0, 0], turn = [0, 0, 0], tuck = 0, head = [0, 0, 0], open = 0.4, paws, hocks } = act, own = hinged(frame(at), WAIST, turn), { fore, hind, out } = houndTrunk(own, tuck, head, open), put = (m, p) => (p.own ? point(m, p.own) : p);
    const o = point(own, [0, 0, 0]), dir = (v) => add(point(own, v), o, -1);
    [1, -1].forEach((k, i) => out.push(...houndLimb(fore, [k * 1.4, 3.6, -2.2], put(fore, paws[i]), dir([k * 0.2, 0.2, 1]), 'arm', 'paw'), ...houndLimb(hind, [k * 1.1, 3.5, 2.5], put(hind, hocks[i]), dir([0, 0.2, -1]), 'ham', 'hock')));
    return out;
  }
  const f = far === null ? null : far / BOUND, ext = f === null ? 0.2 : Math.cos(TURN * (f - 0.4)), up = f === null ? -0.2 : 0.15 + 0.95 * ext, tip = f === null ? 0 : 0.13 * Math.cos(TURN * (f - 0.22)), tuck = 0.3 * (0.5 - 0.5 * ext);
  const { fore, hind, out } = houndTrunk(hinged(frame([0, up, 0]), WAIST, [tip, 0, 0]), tuck, [0, 0, 0], 0.4);
  both((k) => {
    for (const [m, hip, at, way, a, b] of [[fore, [k * 1.4, 3.6, -2.2], 0.55, [0, 0.2, 1], 'arm', 'paw'], [hind, [k * 1.1, 3.5, 2.5], 0, [0, 0.2, -1], 'ham', 'hock']]) {
      const [y, z] = f === null ? [0, 0] : step(f - at - (k > 0 ? 0.035 : 0), HOUND.duty, BOUND, 1.7, 0.3);
      out.push(...houndLimb(m, hip, [k * 1.75, y, hip[2] + z - 0.2], way, a, b));
    }
  });
  return out;
}

// ---------- a heavy walk, one foot at a time ----------
/** Four feet in turn, each down for `duty` of the round; the weight is felt as each comes down (`sink`), and all else is still. */
function heavy({ stride, duty = 0.8, lift, sink, l1, l2, foot, hips }) {
  const ORDER = { hr: 0, fr: 0.25, hl: 0.5, fl: 0.75 }; // hind right, fore right, hind left, fore left
  return (far, trunk = frame()) => {
    const f = far === null ? null : far / stride, down = f === null ? 0 : Object.values(ORDER).reduce((n, at) => { const q = frac(f - at) * 4; return n + (q < 1.6 ? Math.sin(Math.PI * Math.min(1, q / 1.6)) ** 2 * Math.exp(-q) * 2 : 0); }, 0);
    const lean = f === null ? 0 : 0.012 * Math.sin(TURN * f), own = frame([0.18 * Math.sin(TURN * f), -sink * down, 0], [0, 0, lean]).multiply(trunk), out = [];
    both((k) => { for (const [e, id] of [[-1, 'f'], [1, 'h']]) {
      const hip = hips[id], tall = hip.foot ?? foot, [y, z] = f === null ? [0, 0] : step(f - ORDER[id + (k > 0 ? 'r' : 'l')], duty, stride, lift), ankle = [k * hip.out, y + tall, hip.at[2] + z + hip.lead];
      const l = limb(point(own, [k * hip.at[0], hip.at[1], hip.at[2]]), ankle, hip.l1 ?? l1, hip.l2 ?? l2, hip.way ? [k * hip.way[0], hip.way[1], hip.way[2]] : [k * 0.25, 0, -1]);
      out.push([`${id}thigh`, l.upper], [`${id}shin`, l.lower], [hip.pad ?? 'pad', frame(l.foot)]);
    } });
    return { own, out };
  };
}
export const BULWARK = { stride: 9 };
const bulwarkWalk = heavy({ stride: BULWARK.stride, lift: 1.5, sink: 0.22, l1: 3.3, l2: 3.0, foot: 1.35, hips: { f: { at: [4.3, 6.0, -1.8], out: 5.2, lead: -0.2 }, h: { at: [3.4, 5.5, 4.8], out: 4.7, lead: 0.2 } } });
/** Where its six flare pods stand in the shell of its back, each looking up and outward along its own y. */
export const FLARES = [[-2.6, 10.0], [0.5, 9.95], [3.5, 9.1]].flatMap(([z, y]) => [1, -1].map((k) => [[k * 2.0, y, z], [0, 0, -0.45 * k]]));
const flareParts = {
  cup(s) { // a socket sunk in its shell: a lip of bone, steel under it, dark inside
    cyl(s, [0, -1.0, 0], [0, 0.35, 0], 1.25, 1.35, { n: 12, paint: IRON, caps: [true, false] }); cyl(s, [0, 0.1, 0], [0, 0.55, 0], 1.6, 1.45, { n: 12, paint: BONE, caps: [false, false] }); cyl(s, [0, -0.3, 0], [0, -0.25, 0], 1.25, 1.25, { n: 12, paint: DARK });
    cyl(s, [0, 0.45, 0], [0, 0.6, 0], 1.62, 1.5, { n: 12, paint: IVORY, caps: [false, false] });
  },
  lid(s) { s.plate((u, v) => { const a = (2 * u - 1) * 1.5, r = 2.75 * v; return [-r * Math.cos(a * (1 - 0.55 * v)) , 0.15 + 0.75 * Math.sin(Math.PI * Math.min(1, v * 1.02)) * Math.cos(a * 0.8), 1.35 * Math.sin(a) * Math.sin(Math.PI * (0.14 + 0.72 * v))]; }, { t: 0.32, nu: 5, nv: 5, out: [0, 1, 0], paint: (u, v) => (v < 0.3 ? PLUM : BONE) }); joint(s, [0.05, 0.1, 0], 0.32, 0.8, [0, 0, 1]); },
  seeds(s) { for (let i = 0; i < 4; i++) { const p = i ? round((i / 3) * TURN, 0.62, 0) : [0, 0.35, 0]; s.core([p[0], p[1], p[2]], [0.6, 0.85, 0.6], { nu: 7, nv: 5, flow: 1 }); } },
};
export const REFILL = 20; // seconds its pods take to fill again (the owner's)
/** `lids` (0 to 1): how far its flare pods stand open; `full` (0 to 1): how much is in them. */
export const bulwarkPose = ({ far = null, lids = 0, full = 1 }) => {
  const { own, out } = bulwarkWalk(far);
  for (const [i, [at, turn]] of FLARES.entries()) { const m = own.clone().multiply(frame(at, turn)), k = i % 2 ? -1 : 1; out.push(['cup', m], ['lid', m.clone().multiply(frame([1.4 * k, 0.5, 0], [0, k > 0 ? 0 : Math.PI, 0])).multiply(frame([0, 0, 0], [0, 0, -2.0 * lids]))]); if (full > 0.04) out.push(['seeds', m.clone().multiply(frame([0, 0.25 - 1.1 * (1 - full), 0])).scale(new Vector3(full, full, full))]); }
  return [['body', own], ...out];
};

// ---------- the line shooter: low and long, one great horn of a gun from its tail out past its head ----------
export const LONGHORN = { stride: 8, muzzle: [0, 8.6, -20.5] };
const longhornParts = {
  body(s) {
    body(s, [[0, 4.4, 9.5], [0, 5.2, 6], [0, 5.4, 0], [0, 4.8, -5.6]], { r: [2.4, 3.3, 3.3, 2.2], h: [1.7, 2.1, 2.1, 1.6], n: 5, t: 0.38, keel: 0.1, flare: 0.16 });
    maw(s, [0, 4.4, -5.6], { w: 1.7, long: 4.2, tip: 0.18, open: 0.2, fangs: 3, high: 0.7, brow: false });
    both((k) => { // two cheeks of shell the gun lies between, and what stops its kick
      s.plate((u, v) => [k * (2.7 + 0.5 * Math.sin(Math.PI * v)), mix(5.8, 10.4 - 2.2 * (2 * v - 1) ** 2, u), mix(6.6, -4.4, v)], { t: 0.6, nu: 4, nv: 5, out: [k, 0, 0], paint: (u) => (u < 0.22 ? PLUM : BONE) });
      s.horn([[k * 2.8, 5.6, 7.6], [k * 3.6, 6.6, 10.4], [k * 3.0, 9.0, 13.4]], [[1.0, 1.3], [0.85, 1.0], [0.04, 0.04]], { n: 6, rows: 5 });
      bell(s, [k * 1.5, 4.0, 9.2], [k * 0.12, 0.05, 1], 0.95, 1.8, { petals: 4 });
    });
  },
  gun(s) { // its foot at nothing, its muzzle ahead
    s.horn([[0, 0, 9.0], [0, 0, 0], [0, 0, -13]], [[1.3, 1.3], [1.35, 1.35], [0.95, 0.95]], { n: 8, rows: 7, paint: LIGHT, tip: null, flow: [0, 1] });
    for (const e of [1, -1]) lames(s, [[0, 0, 9.6], [0, 0, 2.5], [0, 0, -6], [0, 0, -14]], [0.0, 0.27, 0.52, 0.76, 0.97], { r: (q) => mix(2.35, 1.6, q), h: (q) => mix(2.3, 1.6, q), back: [0, e, 0], span: 1.38, t: 0.36, nu: 6, nv: 3, keel: e > 0 ? 0.35 : 0.1, flare: 0.16, paint: e > 0 ? BONE : PLUM });
    cyl(s, [0, 0, -13], [0, 0, -17.4], 1.55, 1.75, { n: 9, paint: BONE, caps: [false, false] }); cyl(s, [0, 0, -13.6], [0, 0, -16.2], 1.3, 1.3, { n: 9, paint: DARK }); cyl(s, [0, 0, -16.0], [0, 0, -16.35], 0.8, 0.6, { n: 9, paint: LIGHT, flow: 1 });
    each(3, (a) => { const r = (q, z) => { const [x, , y] = round(a, q, 0); return [x, -y, z]; }; s.horn([r(1.7, -13.0), r(2.3, -16.4), r(1.9, -20.2)], [[0.95, 0.7], [0.8, 0.6], [0.04, 0.04]], { side: [Math.cos(a), Math.sin(a), 0], n: 6, rows: 5, tip: IVORY }); }); // three tusks about the muzzle
    s.horn([[0, 1.2, 9.0], [0, 1.2, 11.6], [0, 0.6, 13.4]], [[1.9, 1.7], [1.7, 1.5], [0.9, 0.8]], { n: 8, rows: 4, tip: null, paint: PLUM }); // what it is weighted with behind
    for (const x of [-0.8, 0.8]) cyl(s, [x, 1.8, 10.4], [x * 1.3, 3.6, 12.2], 0.42, 0.5, { paint: IRON, caps: [true, false] });
  },
};
const longhornWalk = heavy({ stride: LONGHORN.stride, lift: 1.3, sink: 0.14, l1: 2.7, l2: 2.7, foot: 1.0, hips: { f: { at: [3.2, 4.9, -3.0], out: 4.3, lead: -0.2 }, h: { at: [3.2, 4.8, 5.2], out: 4.3, lead: 0.2 } } });
/** `kick` (0 to 1): how far its gun has run back; `aim`: its gun laid up or down (radians). */
export const longhornPose = ({ far = null, kick = 0, aim = 0 }) => { const { own, out } = longhornWalk(far, hinged(frame([0, -0.5 * kick, 0.7 * kick]), [0, 0, 6], [0.03 * kick, 0, 0])); return [['body', own], ['gun', own.clone().multiply(frame([0, 8.6, 0], [aim, 0, 0])).multiply(frame([0, 0, 3.4 * kick]))], ...out]; };

// ---------- the lobber: legs braced wide, a gun that looks up from the middle of its back ----------
export const LOBBER = { stride: 7 };
const lobberWalk = heavy({ stride: LOBBER.stride, lift: 1.4, sink: 0.16, l1: 3.9, l2: 4.1, foot: 1.0, hips: { f: { at: [3.4, 4.5, -3.2], out: 7.0, lead: -2.6, way: [1, 1.3, -0.5] }, h: { at: [3.4, 4.5, 3.8], out: 7.0, lead: 2.6, way: [1, 1.3, 0.5] } } });
/** `kick`: its throat driven down into its back, its body squat under it. */
export const mortarPose = ({ far = null, kick = 0, tilt = MORTAR_TILT }) => { const { own, out } = lobberWalk(far, frame([0, -0.55 * kick, 0.3 * kick])); return [['body', own], ['throat', own.clone().multiply(frame(MORTAR_FOOT, [-tilt, 0, 0])).multiply(frame([0, -1.9 * kick, 0]))], ...out]; };

// ---------- the sky guard: high in the shoulder, two pairs of guns on one axle across them, level or straight up ----------
export const GUARD = { stride: 8, axle: [0, 12.4, 0.6], pods: 6.7, high: 1.3, muzzle: 11.6 };
const guardParts = {
  body(s) { // great before and low behind, its head slung under its guns
    body(s, [[0, 3.9, 8.2], [0, 5.2, 5.2], [0, 7.3, 1.0], [0, 7.6, -3.2]], { r: [1.5, 2.8, 3.7, 3.2], h: [1.3, 2.0, 2.4, 2.4], n: 5, t: 0.4, keel: 0.12, flare: 0.16 });
    maw(s, [0, 6.4, -4.4], { w: 1.6, long: 3.9, tip: 0.28, open: 0.22, fangs: 3, high: 0.75, brow: false });
    cyl(s, [0, 9.4, 0.6], [0, 10.5, 0.6], 3.3, 3.0, { n: 16, paint: IRON }); cyl(s, [0, 9.9, 0.6], [0, 10.25, 0.6], 3.55, 3.55, { n: 16 });
    both((k) => {
      s.plate((u, v) => { const a = mix(-0.9, 1.0, u); return [k * (3.5 + 1.5 * Math.cos(a) * (0.55 + 0.45 * v)), mix(5.6, 9.3 - 0.9 * a * a, v), -2.0 + 3.6 * Math.sin(a)]; }, { t: 0.45, nu: 5, nv: 4, out: [k, 0, 0], paint: (u, v) => (v < 0.25 ? PLUM : BONE) }); // its shoulders
      bell(s, [k * 1.0, 4.0, 8.0], [k * 0.15, 0.1, 1], 0.8, 1.5, { petals: 4 });
    });
  },
  yoke(s) { // turns on the ring: two cheeks that carry the axle
    cyl(s, [0, 10.4, 0.6], [0, 10.9, 0.6], 2.9, 2.7, { n: 16 });
    both((k) => { s.horn([[k * 2.6, 10.3, 0.6], [k * 3.0, 11.6, 0.6], [k * 3.0, 14.1, 0.6]], [[0.75, 2.6], [0.72, 2.0], [0.6, 1.1]], { n: 6, rows: 4, tip: null }); cyl(s, [k * 2.1, 12.4, 0.6], [k * 4.0, 12.4, 0.6], 1.75, 1.75, { n: 14, paint: STEEL }); });
  },
  cradle(s) { // about its axle, -z the way it shoots
    cyl(s, [-5.4, 0, 0], [5.4, 0, 0], 1.15, 1.15, { n: 12, paint: IRON }); cyl(s, [-1.6, 0, 0], [1.6, 0, 0], 1.45, 1.45, { n: 12, paint: STEEL });
    s.plate((u, v) => { const k = 2 * u - 1; return [k * 4.5 * (1 - 0.18 * (2 * v - 1) ** 2), mix(-0.9, 3.5 - 0.9 * k * k, v), -2.5 + 0.7 * k * k + 0.5 * (v - 0.4) ** 2]; }, { t: 0.55, nu: 6, nv: 5, out: [0, 0, -1], paint: (u, v) => (v < 0.2 ? PLUM : BONE) }); // the shield between them, and what it aims with
    s.plate((u, v) => [mix(-2.3, 2.3, u), mix(1.0, 1.75, v), -3.1 + 0.18 * (2 * u - 1) ** 2], { t: 0.25, nu: 4, nv: 1, out: [0, 0, -1], paint: LIGHT, rim: IVORY, flow: 1 });
    both((k) => { const x = k * GUARD.pods; cyl(s, [k * 3.8, 1.2, -1.9], [x, 1.0, -1.0], 0.5, 0.5, { n: 8, paint: IRON });
      s.horn([[x, 0, 3.4], [x, 0, -1], [x, 0, -5.4]], [[1.25, 1.9], [1.35, 2.1], [1.1, 1.75]], { n: 8, rows: 5, paint: LIGHT, tip: null, flow: [0, 1] });
      for (const e of [1, -1]) lames(s, [[x, 0, 3.8], [x, 0, -1], [x, 0, -5.8]], [0, 0.34, 0.67, 1], { r: () => 1.7, h: (q) => mix(2.5, 2.2, q), back: [0, e, 0], span: 1.36, t: 0.34, nu: 6, nv: 3, keel: 0.1, flare: 0.14, paint: e > 0 ? BONE : PLUM });
      cyl(s, [x + k * 1.2, 0, 0], [x + k * 2.15, 0, 0], 2.5, 2.35, { n: 18, paint: STEEL }); cyl(s, [x + k * 2.1, 0, 0], [x + k * 2.45, 0, 0], 1.2, 1.1, { n: 12, paint: IRON }); // the wheel it swings on
      each(8, (a) => s.horn([[x + k * 1.65, Math.cos(a) * 2.3, Math.sin(a) * 2.3], [x + k * 1.65, Math.cos(a) * 2.95, Math.sin(a) * 2.95]], [[0.42, 0.42], [0.26, 0.3]], { n: 4, rows: 1, paint: IRON, tip: null }));
      s.horn([[x, -0.1, 3.6], [x, -0.2, 5.2], [x, -0.4, 6.8]], [[1.7, 2.3], [1.75, 2.4], [1.0, 1.3]], { n: 8, rows: 5, paint: PLUM, tip: null }); cyl(s, [x, -0.2, 4.7], [x, -0.2, 5.1], 2.1, 2.1, { n: 10, paint: FIRE }); for (const y of [-1.3, 1.1]) s.horn([[x, y, 5.6], [x, y * 1.3, 7.0], [x, y * 1.2 + 0.4, 8.2]], [[0.7, 0.6], [0.55, 0.5], [0.03, 0.03]], { n: 6, rows: 4 });
    });
  },
  guns(s) { // one pair, one over the other, their mouths wide
    for (const y of [1.05, -1.05]) {
      cyl(s, [0, y, -4.2], [0, y, -9.4], 0.78, 0.66, { n: 10, paint: STEEL }); cyl(s, [0, y, -6.4], [0, y, -6.9], 0.95, 0.95, { n: 10, paint: IRON });
      cyl(s, [0, y, -9.0], [0, y, -11.6], 0.86, 1.12, { n: 10, paint: BONE, caps: [true, false] }); cyl(s, [0, y, -11.2], [0, y, -11.7], 1.24, 1.2, { n: 10, paint: IVORY, caps: [false, false] }); cyl(s, [0, y, -9.5], [0, y, -9.6], 0.88, 0.88, { n: 10, paint: DARK }); cyl(s, [0, y, -9.6], [0, y, -10.0], 0.5, 0.36, { n: 8, paint: LIGHT, flow: 1 });
    }
    s.horn([[0, 0, -7.4], [0, 0, -8.2], [0, 0, -9.0]], [[0.5, 1.9], [0.62, 2.1], [0.45, 1.7]], { n: 6, rows: 3, paint: PLUM, tip: null });
    s.horn([[0, 2.0, -5.0], [0, 2.25, -7.6], [0, 1.95, -10.4]], [[0.95, 0.4], [0.8, 0.36], [0.05, 0.05]], { n: 6, rows: 5 });
  },
};
const guardWalk = heavy({ stride: GUARD.stride, lift: 1.4, sink: 0.18, l1: 3.6, l2: 3.6, foot: 1.35, hips: { f: { at: [3.9, 7.5, -2.4], out: 4.8, lead: -0.2 }, h: { at: [2.8, 4.9, 5.4], out: 4.2, lead: 0.2, l1: 2.5, l2: 2.4, foot: 1.0, pad: 'hpad' } } });
/** `lift`: how far its guns are swung up (0 level, 1 at the sky); `turn` to its left on its ring; `kicks` (left pair, right pair; 0 to 1) how far each has run back. */
export const guardPose = ({ far = null, lift = 0, turn = 0, kicks = [0, 0] }) => {
  const hit = kicks[0] + kicks[1], level = Math.cos(GUARD.high * lift), { own, out } = guardWalk(far, frame([0, -0.22 * hit, 0.3 * hit * level], [0.02 * hit * level, 0, 0])), [, y, z] = GUARD.axle;
  const cradle = own.clone().multiply(frame([0, 0, z], [0, turn, 0])).multiply(frame([0, y, 0], [GUARD.high * lift, 0, 0]));
  return [['body', own], ['yoke', own.clone().multiply(frame([0, 0, z], [0, turn, 0])).multiply(frame([0, 0, -z]))], ['cradle', cradle], ...kicks.map((q, i) => ['guns', cradle.clone().multiply(frame([(i ? 1 : -1) * GUARD.pods, 0, 1.9 * q]))]), ...out];
};
/** Where shot `n` of pair `i` leaves it, in its drawing. */
export const guardMouth = ({ lift = 0, turn = 0 }, i, n = 0) => point(frame([0, 0, GUARD.axle[2]], [0, turn, 0]).multiply(frame([0, GUARD.axle[1], 0], [GUARD.high * lift, 0, 0])), [(i ? 1 : -1) * GUARD.pods, n % 2 ? 1.05 : -1.05, -GUARD.muzzle]);

// ---------- the digger: a trunk along -z about nothing, a drill that turns, two spades, two short legs ----------
export const DIGGER = { a1: 4.8, a2: 6.9, wrist: 3.5, knuckle: 4.4, l1: 3.0, l2: 3.6, tip: 14 };
const diggerParts = {
  body(s) {
    body(s, [[0, -0.7, 8.6], [0, 0, 5], [0, 0.5, 0.5], [0, 0.2, -4]], { r: [1.7, 3.2, 4.0, 2.9], h: [1.4, 2.6, 3.0, 2.5], n: 5, t: 0.42, keel: 0.24 });
    ahead(s, [0, 0.2, -3.6], 0, () => {
      cyl(s, [0, 0.2, 0], [0, 1.7, 0], 2.5, 2.8, { n: 14, paint: STEEL }); cyl(s, [0, 1.7, 0], [0, 2.1, 0], 2.35, 2.35, { n: 14, paint: LIGHT });
      each(3, (a) => leaf(s, a, [[2.9, -1.0], [3.3, 0.4], [3.1, 1.8], [2.7, 3.0]], [0.6, 0.72, 0.6, 0.1], { t: 0.3, nu: 3, nv: 3 }), 0.5);
    });
    both((k) => { joint(s, [k * 3.8, 0.4, -1.6], 1.7, 1.3); bell(s, [k * 1.2, -0.6, 7.9], [k * 0.2, 0.05, 1], 0.9, 1.8, { petals: 3 }); s.horn([[k * 2.2, 2.4, 1.5], [k * 2.7, 3.9, 3.4], [k * 2.5, 4.5, 6.4]], [[0.8, 1.2], [0.65, 0.95], [0.04, 0.04]], { n: 6, rows: 4 }); });
  },
  drill(s) { ahead(s, [0, 0, 0], 0, () => s.horn([[0, 0, 0], [0, 2.8, 0], [0, 5.2, 0], [0, 7.6, 0]], [[2.35, 2.35], [2.1, 2.1], [1.25, 1.25], [0.05, 0.05]], { n: 18, rows: 16, twist: 4.4, section: (u) => 1 + 0.2 * Math.max(-0.7, Math.cos(u * 6 * Math.PI)), paint: (u) => (Math.cos((u + 0.03) * 6 * Math.PI) < -0.45 ? STEEL : BONE) })); },
  arm: thigh(DIGGER.a1, 1.35),
  forearm(s) { s.horn([[0, -0.1, 0], [0, -1.7, 0.2], [0, -3.4, 0]], [[1.1, 1.2], [1.5, 1.5], [1.1, 0.95]], { n: 8, rows: 4, tip: null }); s.horn([[0, -3.0, -0.5], [0, -3.9, -0.5], [0, -4.35, 0.1]], [[1.35, 0.8], [1.5, 0.95], [1.1, 0.7]], { n: 8, rows: 3, tip: null, paint: PLUM }); }, // it ends in the knuckles it walks on
  claws(s) { // its hand, about its wrist: three broad blades side by side, hollow ahead
    joint(s, [0, 0, 0], 0.95, 1.25);
    for (const x of [-1.5, 0, 1.5]) s.horn([[x * 0.6, 0.2, 0], [x * 1.05, -1.5, 0.75], [x * 1.15, -3.4, -0.6]], [[0.8, 0.6], [0.95, 0.5], [0.12, 0.06]], { n: 6, rows: 6, tip: IVORY });
  },
  thigh: thigh(DIGGER.l1, 1.1), shin: shin(DIGGER.l2, 0.95, { claws: 3 }),
};
/** `at` its middle, `turn` its trunk ([nose up, to the left, over]); `hands` and `feet` (right, left) where each is on the ground, or `{ own }` in its trunk's frame, or `by` of the way from there to the ground (`{ own, to, by }`); `spin` its drill's angle; `fold` (0 to 1): its claws folded up behind its arms, so that `hands` are its knuckles. */
export function diggerPose({ at = [0, 4.6, 0], turn = [0.12, 0, 0], spin = 0, hands = [[5, 0, -7], [-5, 0, -7]], feet = [[3.4, 0, 5.6], [-3.4, 0, 5.6]], fold = 0 }) {
  const own = frame(at, turn), place = (p) => (p.to ? mix(point(own, p.own), p.to, p.by) : p.own ? point(own, p.own) : p), side = [1, 0, 0].map((_, i) => own.elements[i]), dir = (v) => { const o = point(own, [0, 0, 0]); return add(point(own, v), o, -1); };
  const out = [['body', own], ['drill', own.clone().multiply(frame([0, 0.2, -5.8], [0, 0, spin]))]];
  [1, -1].forEach((k, i) => {
    const a = limb(point(own, [k * 3.9, 0.4, -1.6]), place(hands[i]), DIGGER.a1, mix(DIGGER.a2, DIGGER.knuckle, fold), dir([k * 1, 0.9, 0.5]), side), l = limb(point(own, [k * 2.7, -1.2, 5.4]), place(feet[i]), DIGGER.l1, DIGGER.l2, dir([k * 0.5, 0, -1]), side);
    out.push(['arm', a.upper], ['forearm', a.lower], ['claws', a.lower.clone().multiply(frame([0, -DIGGER.wrist, 0], [-2.5 * fold, 0, 0]))], ['thigh', l.upper], ['shin', l.lower]);
  });
  return out;
}

// ---------- what they throw ----------
const shellParts = { shell(s) { s.core([0, 0, 0.4], [0.95, 0.95, 1.7], { nu: 8, nv: 5, flow: 1 }); each(3, (a) => { const r = (q, z) => { const [x, , y] = round(a, q, 0); return [x, -y, z]; }; s.horn([r(0.6, 2.2), r(1.25, 0.2), r(0.1, -3.0)], [[0.9, 0.4], [1.15, 0.5], [0.05, 0.05]], { side: [Math.cos(a), Math.sin(a), 0], n: 6, rows: 5 }); }); } };

const fours = (l1, w1, l2, w2, foot) => ({ fthigh: thigh(l1, w1), fshin: shin(l2, w2, { foot: false }), hthigh: thigh(l1, w1 * 0.94), hshin: shin(l2, w2 * 0.94, { foot: false }), pad: pad(foot) });
export const MOVERS = [
  rig('runner', [4.5, 6.8, 14], houndParts, houndPose, look(0.9)),
  rig('ram', [18, 15, 23], { body: bulwarkBody, ...flareParts, ...fours(3.3, 1.75, 3.0, 1.55, 1.35) }, bulwarkPose, look(2.4)),
  rig('longhorn', [11, 12, 34], { ...longhornParts, ...fours(2.7, 1.3, 2.7, 1.1, 1.0) }, longhornPose, look(2.2)),
  rig('lobber', [18, 16, 22], { body: mortarBody, throat: mortarThroat, ...fours(3.9, 1.3, 4.1, 1.15, 1.0) }, mortarPose, look(2.2)),
  rig('sky guard', [18, 16, 21], { ...guardParts, ...fours(3.6, 1.7, 3.6, 1.5, 1.35), hthigh: thigh(2.5, 1.35), hshin: shin(2.4, 1.15, { foot: false }), hpad: pad(1.0) }, guardPose, look(2.0)),
  rig('burrower', [20, 13, 24], diggerParts, diggerPose, look(2.6)),
  rig('shell', [3, 3, 6], shellParts, () => [['shell', frame()]], look(1, {})),
];
