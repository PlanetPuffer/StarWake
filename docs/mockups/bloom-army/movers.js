// Army A made to move: each of its beasts in jointed parts (rig.js), and how it goes. A beast stands on the ground at its own nothing, -z ahead.
// `far` is how far it has come: every foot is planted by it, so none slides at any speed.
import { BONE, DARK, FIRE, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, along, each, mix, round, stuff } from './shellwork.js';
import { AMBER, add, ahead, barrel, bell, body, both, cyl, joint, lames, leaf, leg, maw, piston } from './beast.js';
import { MORTAR_FOOT, MORTAR_TILT, bulwarkBody, mortarBody, mortarThroat, quillsBody, quillsFan } from './army-a.js';
import { frame, hinged, limb, point, rig } from './rig.js';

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
function step(beat, duty, stride, lift, reach = 0.12) {
  const p = frac(beat), back = duty * stride;
  if (p < duty) return [0, back * (p / duty - 0.5)];
  const q = (p - duty) / (1 - duty);
  return [lift * Math.sin(Math.PI * q) ** 0.8, mix(back / 2, -back / 2, ease(q)) + reach * back * Math.sin(TURN * q)];
}

// ---------- the runner: a long low bound, hind pair, air, fore pair, gathered, again ----------
export const BOUND = 17, HOUND = { l1: 2.3, l2: 2.75, duty: 0.24 };
const WAIST = [0, 4.1, 0.4];
const houndParts = {
  fore(s) {
    body(s, [[0, 4.05, 1.1], [0, 4.25, -0.8], [0, 4.4, -2.2], [0, 4.0, -3.4]], { r: [1.15, 1.45, 1.75, 1.2], h: [1.05, 1.3, 1.55, 1.0], n: 4, t: 0.16, keel: 0.3, flare: 0.2 });
    for (const [z, y, l] of [[-2.6, 5.4, 1.5], [-1.0, 5.2, 1.3]]) s.horn([[0, y, z], [0, y + l * 0.45, z + 0.8], [0, y + l * 0.7, z + 2.2]], [[0.34, 0.75], [0.27, 0.6], [0.03, 0.04]], { n: 5, rows: 4 });
    maw(s, [0, 3.9, -3.5], { w: 1.3, long: 4.2, tip: 0.1, open: 0.4, high: 0.8, fangs: 4, hook: 0.16 });
  },
  hind(s) {
    body(s, [[0, 3.3, 4.2], [0, 3.95, 2.6], [0, 4.1, 0.3]], { r: [0.85, 1.3, 1.2], h: [0.75, 1.2, 1.1], n: 3, t: 0.16, keel: 0.3, flare: 0.2 });
    both((k) => bell(s, [k * 0.7, 3.9, 3.3], [k * 0.2, 0.25, 1], 0.4, 0.9, { petals: 3 }));
    s.horn([[0, 3.4, 3.8], [0, 3.4, 5.0], [0, 3.8, 6.0]], [[0.5, 0.45], [0.36, 0.4], [0.02, 0.05]], { n: 6, rows: 4 });
  },
  arm: thigh(HOUND.l1, 0.72), paw: shin(HOUND.l2, 0.6), ham: thigh(HOUND.l1, 0.86), hock: shin(HOUND.l2, 0.62),
};
export function houndPose({ far = null }) {
  const f = far === null ? null : far / BOUND, ext = f === null ? 0.2 : Math.cos(TURN * (f - 0.4)), up = f === null ? -0.2 : 0.15 + 0.95 * ext, tip = f === null ? 0 : 0.13 * Math.cos(TURN * (f - 0.22)), tuck = 0.3 * (0.5 - 0.5 * ext);
  const own = hinged(frame([0, up, 0]), WAIST, [tip, 0, 0]), hind = hinged(own, WAIST, [tuck, 0, 0]), fore = hinged(own, WAIST, [-0.4 * tuck, 0, 0]), out = [['fore', fore], ['hind', hind]];
  both((k) => {
    for (const [m, hip, at, way, a, b] of [[fore, [k * 1.4, 3.6, -2.2], 0.55, [0, 0.2, 1], 'arm', 'paw'], [hind, [k * 1.1, 3.5, 2.5], 0, [0, 0.2, -1], 'ham', 'hock']]) {
      const [y, z] = f === null ? [0, 0] : step(f - at - (k > 0 ? 0.035 : 0), HOUND.duty, BOUND, 1.7, 0.3), h = point(m, hip), l = limb(h, [k * 1.75, y, hip[2] + z - 0.2], HOUND.l1, HOUND.l2, way);
      out.push([a, l.upper], [b, l.lower]);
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
      const hip = hips[id], [y, z] = f === null ? [0, 0] : step(f - ORDER[id + (k > 0 ? 'r' : 'l')], duty, stride, lift), ankle = [k * hip.out, y + foot, hip.at[2] + z + hip.lead];
      const l = limb(point(own, [k * hip.at[0], hip.at[1], hip.at[2]]), ankle, l1, l2, [k * 0.25, 0, -1]);
      out.push([`${id}thigh`, l.upper], [`${id}shin`, l.lower], ['pad', frame(l.foot)]);
    } });
    return { own, out };
  };
}
export const BULWARK = { stride: 9 };
const bulwarkWalk = heavy({ stride: BULWARK.stride, lift: 1.5, sink: 0.22, l1: 3.3, l2: 3.0, foot: 1.35, hips: { f: { at: [4.3, 6.0, -1.8], out: 5.2, lead: -0.2 }, h: { at: [3.4, 5.5, 4.8], out: 4.7, lead: 0.2 } } });
export const bulwarkPose = ({ far = null }) => { const { own, out } = bulwarkWalk(far); return [['body', own], ...out]; };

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

// ---------- the two that stand to fire ----------
/** `kick`: its throat driven down into its back, its body squat under it. */
export const mortarPose = ({ kick = 0, tilt = MORTAR_TILT }) => { const own = frame([0, -0.55 * kick, 0.3 * kick]); return [['body', own], ['throat', own.clone().multiply(frame(MORTAR_FOOT, [-tilt, 0, 0])).multiply(frame([0, -1.9 * kick, 0]))]]; };
/** `turn`: its fan brought round to bear; `kick`: shaken back. */
export const quillsPose = ({ kick = 0, turn = 0 }) => { const own = frame([0, -0.35 * kick, 0]); return [['body', own], ['fan', own.clone().multiply(frame([0, -0.5 * kick, 0], [0.1 * kick, turn, 0]))]]; };

// ---------- the digger: a trunk along -z about nothing, a drill that turns, two spades, two short legs ----------
export const DIGGER = { a1: 4.8, a2: 6.9, l1: 3.0, l2: 3.6, tip: 14 };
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
  spade(s) { // a forearm and its hand in one: three broad blades side by side, hollow ahead
    s.horn([[0, -0.1, 0], [0, -1.7, 0.2], [0, -3.4, 0]], [[1.1, 1.2], [1.5, 1.5], [1.1, 0.95]], { n: 8, rows: 4, tip: null });
    joint(s, [0, -3.5, 0], 0.95, 1.25);
    for (const x of [-1.5, 0, 1.5]) s.horn([[x * 0.6, -3.3, 0], [x * 1.05, -5.0, 0.75], [x * 1.15, -6.9, -0.6]], [[0.8, 0.6], [0.95, 0.5], [0.12, 0.06]], { n: 6, rows: 6, tip: IVORY });
  },
  thigh: thigh(DIGGER.l1, 1.1), shin: shin(DIGGER.l2, 0.95, { claws: 3 }),
};
/** `at` its middle, `turn` its trunk ([nose up, to the left, over]); `hands` and `feet` (right, left) where each is on the ground, or `{ own }` in its trunk's frame; `spin` its drill's angle. */
export function diggerPose({ at = [0, 4.6, 0], turn = [0.12, 0, 0], spin = 0, hands = [[5, 0, -7], [-5, 0, -7]], feet = [[3.4, 0, 5.6], [-3.4, 0, 5.6]] }) {
  const own = frame(at, turn), place = (p) => (p.own ? point(own, p.own) : p), side = [1, 0, 0].map((_, i) => own.elements[i]), dir = (v) => { const o = point(own, [0, 0, 0]); return add(point(own, v), o, -1); };
  const out = [['body', own], ['drill', own.clone().multiply(frame([0, 0.2, -5.8], [0, 0, spin]))]];
  [1, -1].forEach((k, i) => {
    const a = limb(point(own, [k * 3.9, 0.4, -1.6]), place(hands[i]), DIGGER.a1, DIGGER.a2, dir([k * 1, 0.9, 0.5]), side), l = limb(point(own, [k * 2.7, -1.2, 5.4]), place(feet[i]), DIGGER.l1, DIGGER.l2, dir([k * 0.5, 0, -1]), side);
    out.push(['arm', a.upper], ['spade', a.lower], ['thigh', l.upper], ['shin', l.lower]);
  });
  return out;
}

// ---------- what they throw ----------
const shellParts = { shell(s) { s.core([0, 0, 0.4], [0.95, 0.95, 1.7], { nu: 8, nv: 5, flow: 1 }); each(3, (a) => { const r = (q, z) => { const [x, , y] = round(a, q, 0); return [x, -y, z]; }; s.horn([r(0.6, 2.2), r(1.25, 0.2), r(0.1, -3.0)], [[0.9, 0.4], [1.15, 0.5], [0.05, 0.05]], { side: [Math.cos(a), Math.sin(a), 0], n: 6, rows: 5 }); }); } };

const fours = (l1, w1, l2, w2, foot) => ({ fthigh: thigh(l1, w1), fshin: shin(l2, w2, { foot: false }), hthigh: thigh(l1, w1 * 0.94), hshin: shin(l2, w2 * 0.94, { foot: false }), pad: pad(foot) });
export const MOVERS = [
  rig('runner', [4.5, 6.8, 14], houndParts, houndPose, look(0.9)),
  rig('ram', [18, 15, 23], { body: bulwarkBody, ...fours(3.3, 1.75, 3.0, 1.55, 1.35) }, bulwarkPose, look(2.4)),
  rig('longhorn', [11, 12, 34], { ...longhornParts, ...fours(2.7, 1.3, 2.7, 1.1, 1.0) }, longhornPose, look(2.2)),
  rig('lobber', [18, 16, 22], { body: mortarBody, throat: mortarThroat }, mortarPose, look(2.2)),
  rig('sky guard', [16, 16.5, 16], { body: quillsBody, fan: quillsFan }, quillsPose, look(1.8)),
  rig('burrower', [20, 13, 24], diggerParts, diggerPose, look(2.6)),
  rig('shell', [3, 3, 6], shellParts, () => [['shell', frame()]], look(1, {})),
];
