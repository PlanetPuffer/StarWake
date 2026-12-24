// How the Switchblade carries its weapons: laid in the thickness of its blades, not stood on them. The blade is thin, so
// each is pressed flat (or drawn again lying down) and let in to about half its height; the ship-looks kit draws the rest.
import { COWL, PRIMARIES, SEATS, SECONDARIES, WELL, bare, missile } from '../ship-looks/arsenal.js';

/** Guns drawn again, lying down. Each from its mouth (the origin) back along +Z, as in arsenal.js. */
const LAID = {
  /** The rail driver on its side: two rails abreast with the lit gap between, a flat block of capacitors, its slits in a row behind. */
  rail(k) {
    k.move([0, 0, 1], (s) => ({ slide: [0, 0, 0.16 * s.kick] }), () => {
      k.box([0.13, 0.13, 1.5], [0.15, 0, 0.75], { paint: 'metal', cut: 0.02 });
      k.box([0.05, 0.06, 1.4], [0, 0.02, 0.76], { paint: 'lamp', both: false, cut: 0 });
      for (const z of [0.08, 0.5]) k.box([0.5, 0.19, 0.1], [0, 0, z], { paint: 'dark', both: false, cut: 0.03 });
    });
    k.box([0.8, 0.28, 0.72], [0, 0, 1.42], { paint: 'accent', both: false, nose: [0.7, 0.7], tail: [0.96, 0.9] });
    k.box([0.24, 0.06, 0.5], [0, 0.15, 1.42], { paint: 'dark', both: false, nose: [1, 0.4] });
    for (const x of [0, 0.25]) k.box([0.2, 0.12, 0.05], [x, 0.03, 1.78], { paint: 'lamp', both: x > 0, cut: 0 });
  },
  /** The mass driver with its box of slugs laid flat beside the barrels. */
  massdriver(k, side) {
    k.move([0, 0, 0.6], (s) => ({ turn: [0, 0, s.spin] }), () => {
      for (let i = 0; i < 6; i++) { const a = i * 1.047; k.rod([0.14 * Math.cos(a), 0.14 * Math.sin(a), 0.2], [0.14 * Math.cos(a), 0.14 * Math.sin(a), 1.05], 0.055, { paint: 'metal', seg: 7 }); }
      for (const z of [0.3, 0.66]) k.drum([0, 0], [[z, 0.08, 0.08, 'dark'], [z, 0.215, 0.215, 'dark'], [z + 0.1, 0.215, 0.215, 'dark'], [z + 0.1, 0.08, 0.08, 'dark']], { both: false, seg: 12 });
    });
    k.drum([0, 0], [[1.0, 0.16, 0.16, 'dark'], [1.0, 0.24, 0.24, 'dark'], [1.5, 0.24, 0.24, 'dark'], [1.6, 0.14, 0.14, 'metal'], [1.6, 0.001, 0.001, 'metal']], { both: false, seg: 14 });
    k.box([0.4, 0.2, 0.86], [0.36 * side, -0.05, 1.27], { both: false, nose: [0.6, 0.4], tail: [0.6, 0.4] });
    k.box([0.24, 0.05, 0.4], [0.36 * side, 0.06, 1.27], { paint: 'accent', both: false });
  },
};
/** The cowls that differ from arsenal.js's: longer hoods, so a gun shows its barrels and its back and not a block on the wing, and tails that end within the blade. */
const LAID_COWL = {
  pulse: { ...COWL.pulse, hood: 0.62 }, needlegun: { ...COWL.needlegun, hood: 0.5 }, scatter: { ...COWL.scatter, hood: 0.42 }, acidsprayer: { ...COWL.acidsprayer, z1: 1.2 }, beamcarbine: { ...COWL.beamcarbine, z1: 1.25 },
  rail: { z0: 1.02, z1: 1.5, w: 0.42, top: 0.17, hood: 0.56 }, massdriver: { z0: 0.95, z1: 1.45, w: 0.27, top: 0.25, hood: 0.36 },
};
const LAID_AT = 0.66; // the length of a gun's unit here
/** How high each gun's axis lies over the blade's middle, how flat it is pressed, and how narrow. */
const GUN = {
  pulse: [0.13, 1], needlegun: [0.1, 0.8, 0.82], rail: [0.085, 1, 0.9], scatter: [0.1, 0.56, 0.84], arccaster: [0.1, 0.62], ricochet: [0.06, 0.58], beamcarbine: [0.1, 0.62], massdriver: [0.11, 0.95], acidsprayer: [0.1, 0.62],
};
const DEEP = 0.03; // how far under the blade's middle a gun's nacelle reaches: over the rounds let in from below

/** Gun `id` in the blade; `line` is how high over the blade's middle its seat puts it. */
export const gunIn = (line) => (k, id, side) => {
  const [y, flat, slim = 1] = GUN[id], u = LAID_AT;
  k.place([0, (y - line) / u, 0], [slim, flat, 1], () => {
    SEATS.nacelle(k, LAID_COWL[id] ?? COWL[id], { foot: (y + DEEP) / u / flat });
    (LAID[id] ?? PRIMARIES[id])(k, side);
  });
};

/** What is let in under the blade, but for the missiles and the swarm: how deep it is let in, how flat it is pressed, how narrow and how short. */
const HUNG = { lance: [0.3, 1, 1], flak: [0.14, 0.66, 0.9], mines: [0.14, 0.6, 0.8, 0.76], emp: [0.16, 0.55, 0.8], siegemortar: [0.12, 0.6, 0.9, 0.85], sporepod: [0.12, 0.62, 0.9], bare: [0.2, 0.6, 0.9] };
/** Missiles laid abreast, each half in a trough: its length, how thick, its fins, and how far apart they lie. */
const ROUND = { seeker: [1.15, 0.155, 0.58, { fins: 1.15 }], penetrator: [1.3, 0.165, 0.58, { fins: 1.08, spike: 0.5, nose: 'metal', skin: 'dark' }] };

/** A low swelling of the blade's underside, half `w` wide, from its front edge to its back, that rounds are let into. */
function swell(k, wide, a, b) {
  const w = Math.max(0.34, wide); // never narrower than the socket
  k.hull([[a - 0.2, w * 0.5, 0.01, 0.1, 0, -0.05], [a + 0.12, w + 0.1, 0.03, 0.12, 0, 0], [b - 0.12, w + 0.1, 0.03, 0.12, 0, 0], [b + 0.2, w * 0.55, 0.01, 0.1, 0, -0.05]], { section: [[0, 1], [0.8, 1], [1, 0.3], [1.12, -1], [0, -1]] });
}

/** Secondary `id` let into the blade's underside, whose skin is the origin. */
export function hungIn(k, id, rack) {
  if (ROUND[id]) {
    const [len, r, tail, o] = ROUND[id], n = rack.rounds, apart = Math.min(0.4, 0.86 / n);
    const w = (apart * (n - 1)) / 2 + r;
    swell(k, w, -0.42, 0.52);
    k.hull([[-0.38, w - 0.02, 0.02, 0.05], [-0.2, w + 0.03, r + 0.045, 0.05], [0.12, w + 0.03, r + 0.045, 0.05], [0.3, w - 0.02, 0.02, 0.05]], { section: [[0, 1], [0.78, 1], [1, 0.4], [1.12, -1], [0, -1]] }); // the skin closes over their middles: noses out in front, tails behind
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * apart;
      k.box([2 * r + 0.05, 0.03, len * 0.8], [x, 0.025, tail - len * 0.52], { paint: 'dark', both: false, cut: 0, nose: [0.7, 1] }); // the trough it lies in
      rack.one(i, () => {
        missile(k, [x, 0.01, tail], len, r, o);
        k.drum([x, 0.01], [[tail - 0.02, r * 0.5, r * 0.5, 'accent'], [tail - 0.02, r, r, 'accent'], [tail + 0.03, r * 0.95, r * 0.95, 'accent'], [tail + 0.03, r * 0.5, r * 0.5, 'accent']], { both: false, seg: 10 }); // a ring on its tail, seen from behind under the blade
      });
    }
    return;
  }
  if (id === 'swarm') { // its tubes in the swelling itself, their mouths in its two ends
    k.hull([[-0.6, 0.3, 0.1, 0.1], [-0.48, 0.4, 0.2, 0.1], [0.46, 0.4, 0.2, 0.1]], { section: [[0, 1], [0.8, 1], [1, 0.4], [1.2, -1], [0, -1]], ends: ['dark', 'dark'] });
    k.box([0.5, 0.02, 0.1], [0, 0.205, -0.2], { paint: 'accent', both: false, cut: 0 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.17, y = -0.01 + j * 0.13;
      rack.one(rack.rounds > 1 ? Math.floor((i * rack.rounds) / 4) : 0, () => k.drum([x, y], [[0.4, 0.055, 0.055, 'accent'], [0.51, 0.055, 0.055, 'accent'], [0.51, 0.001, 0.001, 'metal']], { both: false, seg: 8 }));
    }
    return;
  }
  const [deep, flat, slim, long = 1] = HUNG[id], w = WELL[id].w * slim;
  swell(k, w, -0.42, 0.52);
  k.box([2 * w, 0.03, 0.8], [0, 0.025, 0.05], { paint: 'dark', both: false, cut: 0, nose: [0.8, 1], tail: [0.8, 1] }); // its bay
  k.place([0, -deep, 0], [slim, flat, long], () => (id === 'bare' ? bare(k) : SECONDARIES[id](k, rack)));
}
