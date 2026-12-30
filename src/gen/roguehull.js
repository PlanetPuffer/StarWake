// The hulls the rogues' space is littered with (see roguespace.js): a capital's outline, and of each piece it was cut
// into where its plating, its frames and its decks are. Its drawing (shipkit/litter.js) and its solids
// (roguesolids.js) both read them here, so what is seen is what is hit. Bow at -z.

const TAU = Math.PI * 2;
const power = (v, e) => Math.sign(v) * Math.abs(v) ** e;

/** The outline of a capital at `a` (0 the crown, clockwise round to 1), its half width 1 and half height 1: a flat keel, full bilges, sides that lean in to a narrow back. */
export function outline(a) {
  const t = a * TAU, s = Math.sin(t), c = Math.cos(t);
  return [power(s, 0.62) * (c > 0 ? 1 - 0.34 * c * c : 1), power(c, 0.55)];
}
/** How far over its keel a place on the outline is, 0 to 1. */
export const over = (a) => (outline(a)[1] + 1) / 2;
/** How wide and how high a capital is at `z` (-0.5 its bow, 0.5 its stern), of 1 amidships. */
export function girth(z) {
  const q = z + 0.5;
  return [
    (q < 0.3 ? 0.34 + 0.66 * Math.sin((q / 0.3) * 1.57) : 1) * (q > 0.86 ? 1 - (q - 0.86) * 1.3 : 1),
    (q < 0.24 ? 0.55 + 0.45 * Math.sin((q / 0.24) * 1.57) : 1) * (q > 0.8 ? 1 - (q - 0.8) * 0.7 : 1),
  ];
}
/** The place on hull `h` (a HULLS row) at `a` round it and `z` along it, `inner` in from its skin; its keel on y = 0, in the kit's units. */
export function onHull({ long, wide, high }, a, z, inner = 0) {
  const [gw, gh] = girth(z), [x, y] = outline(a), w = (wide / 2) * gw - inner, half = (high / 2) * gh - inner;
  return [x * w, high * 0.5 * gh + y * half, z * long];
}
/** How far from the middle a deck at `share` of the height reaches at `z`, and how wide a ledge is left of it in row `i` on side `s`, in the kit's units. */
export function ledge({ wide }, share, z, i, s) {
  const reach = (wide / 2) * girth(z)[0] * Math.min(1, Math.sqrt(Math.max(0, 1 - ((share - 0.5) * 2) ** 6))) - 1.4;
  return { reach, wide: reach * (0.34 + 0.1 * Math.sin(i * 2.1 + s + share * 9)) };
}

const wave = (a, z, n = 1) => 0.5 * Math.sin(z * 31 * n + a * 9) + 0.3 * Math.sin(z * 67 * n - a * 21) + 0.2 * Math.sin(a * 53 + z * 13);
/** Whether there is plating at `z`, up to a torn edge at `end`. */
const rag = (z, end, a, n) => Math.abs(z - end) > 0.018 + 0.03 * Math.abs(wave(a, n));
/** Where the rogues have had the plates off a ring's back and its keel: only its frames are left there, to see and shoot through. */
const stripped = (a, z) => Math.abs(a - (a > 0.5 ? 1 : 0)) < 0.1 + 0.02 * Math.sin(z * 90) || Math.abs(a - 0.5) < 0.09 + 0.02 * Math.sin(z * 70 + 2);
/** Where the open hull's side is broken out (+x). */
const broken = (a, z) => a > 0.1 && a < 0.42 && Math.abs(z + 0.13) < 0.1 + 0.02 * Math.sin(a * 40);

const NONE = () => [], ALL = () => true;
const hull = (spec) => Object.freeze({ from: -0.5, to: 0.5, step: 4, engines: false, skin: ALL, rib: ALL, deck: NONE, gap: () => false, ...spec });
const CUT = { long: 60, wide: 20, high: 18, step: 3, unit: 9 }, BIG = { long: 88, wide: 21, high: 22, unit: 10 };

/**
 * Each hull: `long`, `wide` and `high` whole, in the kit's units, `unit` world units each; the part of it there is, `from`
 * to `to`; `skin(a, z)` whether its plating is on, `rib(a, z)` the same of its frames, one every `step`; `deck(z)` the
 * heights of its decks (shares of its own), none on side `s` where `gap(s, z)`.
 */
export const HULLS = Object.freeze({
  /** A ring of a capital's hull, sawn off at both ends: open through the middle, a ledge of each deck left down its walls. */
  slice: hull({ ...CUT, from: -0.13, to: 0.13, skin: (a, z) => !stripped(a, z) && rag(z, -0.13, a, 1) && rag(z, 0.13, a, 2) && wave(a, z) < 0.74, deck: () => [0.24, 0.76] }),
  /** A bow, sawn off behind. */
  bow: hull({ ...CUT, from: -0.5, to: -0.24, skin: (a, z) => rag(z, -0.24, a, 3), deck: () => [0.4, 0.66] }),
  /** One flank, its frames still on it. */
  flank: hull({ ...CUT, from: -0.2, to: 0.16, skin: (a, z) => a > 0.1 && a < 0.42 && rag(z, -0.2, a, 4) && rag(z, 0.16, a, 5) && wave(a, z) < 0.6, rib: (a) => a > 0.05 && a < 0.47 }),
  /** Frames with nothing on them. */
  cage: hull({ ...CUT, from: -0.16, to: 0.14, skin: () => false, rib: (a, z) => a > 0.2 - 0.1 * Math.sin(z * 30) && a < 0.92 }),
  /** The great wreck: its back and one side taken off, its decks bare. */
  half: hull({ ...BIG, engines: true, skin: (a, z) => (over(a) < 0.42 + 0.2 * wave(a, z) + (a > 0.5 ? 0.3 * Math.sin(z * 9 + 1) : 0) || z > Math.max(0.3, 0.33 + 0.05 * wave(a, z))) && wave(a, z, 2) < 0.8, rib: (a, z) => over(a) < 0.86 + 0.24 * Math.sin(z * 23) || z > 0.36, deck: (z) => (z < -0.4 || z > 0.42 ? [] : [0.2, 0.44, 0.66]) }),
  // Far off in the space, and aground on the shore (shore.js): one whole but for a few plates, one of ribs, one open from end to end.
  whole: hull({ ...BIG, engines: true, skin: (a, z) => !(z < -0.12 && z > -0.2 && a > 0.6 && a < 0.82) && wave(a, z) < 0.78, rib: (a, z) => Math.abs(z + 0.16) < 0.07 }),
  ribs: hull({ ...BIG, from: -0.42, to: 0.4, skin: (a, z) => over(a) < 0.16 + 0.22 * Math.max(0, wave(a, z)), rib(a, z) {
    const h = over(a), side = a > 0.5 ? 1 : 0;
    if (z < -0.15) return h < 0.5 + 0.1 * Math.sin(z * 40 + side);
    return h < 0.98 - 0.42 * Math.max(0, Math.sin(z * 19 + side * 2)) || (Math.sin(z * 19) < -0.2 && Math.sin(z * 19 + 2) < 0.1);
  } }),
  nave: hull({ ...BIG, from: -0.46, to: 0.42, skin: (a, z) => !broken(a, z) && over(a) > 0.02 && wave(a, z) < (over(a) > 0.8 ? -0.42 : over(a) > 0.5 ? 0.02 : 0.42), rib: (a, z) => !broken(a, z), deck: (z) => (Math.abs(z) > 0.4 ? [] : [0.3, 0.52]), gap: (s, z) => s > 0 && Math.abs(z + 0.13) < 0.13 }),
});

/** Where the bells of a stern's engines are, [x, y] in shares of the hull's width and height. */
export const BELLS = Object.freeze([[-0.25, 0.288], [0.25, 0.288], [0, 0.496], [0, 0.176]]);
/** The towers on the back of a hull that is still whole: each `[z, wide, high]`, its foot at TOWER_FOOT, in the kit's units. */
export const TOWERS = Object.freeze({ whole: Object.freeze([[8, 9, 6], [-14, 5, 3], [24, 6, 3.4]]) }), TOWER_FOOT = 20.8;

/** Where the middle of hull `h`'s piece lies on it, in the kit's units: a piece is drawn, and its solids stand, about this. */
export const middleOf = (h) => [0, h.high / 2, ((h.from + h.to) / 2) * h.long];
/** The `z` (-0.5 to 0.5) of each of hull `h`'s frames. */
export function framesOf(h) {
  const out = [];
  for (let z = Math.ceil((h.from * h.long) / h.step) * h.step; z <= h.to * h.long; z += h.step) out.push(z / h.long);
  return out;
}
