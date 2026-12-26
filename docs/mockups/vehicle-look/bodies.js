// The three directions for the vehicles that attack Cairn: `twin` (A: two hulls with the gun between them), `lift` (B: a
// hull carried on four small lift engines, as the dropship is) and `splay` (C: a narrow hull on four arms that swing out,
// each with its own track). `kind`: tank, siege or flak. All stand with the ground at 0, forward -z; `act` 0 packed, 1 out.
import { hullGun, lobber, pair, rack } from './arms.js';

const NAVY = { compact: true, hegemony: false };
/** A body through `keys` in the navy's make: the Compact's smooth and folded, the Hegemony's a belt of armour under lapped plates. */
function shell(k, side, keys, { both = false, laps = 2, from = keys[0][0], to = keys.at(-1)[0], belly = 4, ...o } = {}) {
  const c = NAVY[side], h = k.hull(keys, { section: c ? 'fold' : 'belt', smooth: c, steps: 2, both, paint: (z, s) => (s > belly ? 'dark' : 'body'), ...o });
  if (!c && laps) { const d = (to - from) / laps; for (let i = 0; i < laps; i++) k.plate(h, [from + i * d, from + (i + 0.9) * d], [0.5, 3], { rise: 0.06, lift: 0.16, both: true }); }
  return h;
}
/** A belt of track `w` wide at x, from `a` to `b`, `h` high: dark, its ends raked, a few bright cleats to show it runs. */
function tread(k, x, a, b, w, h, both = true) {
  const m = (a + b) / 2, l = b - a;
  k.hull([[a, w / 2, h * 0.22, h * 0.2, x, h * 0.62], [a + h * 0.75, w / 2, h / 2, h / 2, x, h / 2], [b - h * 0.75, w / 2, h / 2, h / 2, x, h / 2], [b, w / 2, h * 0.22, h * 0.2, x, h * 0.62]], { section: 'block', paint: 'dark', both, ends: ['dark', 'dark'] });
  k.detail(() => { for (const f of [-0.3, 0, 0.3]) k.box([w + 0.12, h * 0.42, h * 0.42], [x, h * 0.46, m + f * l], { paint: 'metal', both, cut: h * 0.1 }); });
}

/** A siege gun's two legs, folded along its tail, let down and spread behind it to take the kick; hinged at [x, y, z], `long`. */
function spades(k, [x, y, z], long = 3) {
  k.move([x, y, z], (s) => ({ turn: [0.4 * s.act, 0.55 * s.act, 0] }), () => {
    k.box([0.5, 0.5, long], [x, y, z + long / 2 - 0.2], { paint: 'dark', cut: 0.1 });
    k.box([1.1, 1.1, 0.35], [x, y - 0.25, z + long - 0.3], { paint: 'accent', cut: 0.08, nose: [0.8, 0.8] });
  }, { far: true });
}

/** A: two long hulls side by side on tracks under their skirts, the gun in the gap. They close up to come out of the dropship. */
export function twin(k, side, kind) {
  const c = NAVY[side], x = 1.75, [a, b] = { tank: [-5, 3.8], siege: [-3.8, 5], flak: [-4, 3.9] }[kind];
  k.box([4.3, 0.55, 1.1], [0, 1.35, a + 3.6], { both: false, paint: 'dark' });
  k.box([4.3, 0.55, 1.1], [0, 1.35, b - 1.2], { both: false, paint: 'dark' });
  k.move([x, 1, 0], (s) => ({ slide: [1.1 * s.act, 0, 0] }), () => {
    if (c) {
      const h = shell(k, side, [[a, 0.42, 0.14, 0.2, x, 1.5], [a + 1.4, 0.78, 0.5, 0.45, x, 1.6], [a + 4.2, 0.94, 0.95, 0.5, x, 1.6], [b - 1.6, 0.9, 0.85, 0.5, x, 1.6], [b, 0.6, 0.35, 0.35, x, 1.6]], { both: true });
      for (const r of [[0, 4], [-4, 0]]) k.plate(h, [a + 2.4, a + 3.0], r, { rise: 0.05, paint: 'accent', both: true });
    } else {
      shell(k, side, [[a, 0.62, 0.35, 0.5, x, 1.3], [a + 1.4, 0.95, 0.85, 0.7, x, 1.4], [b - 0.8, 0.95, 0.85, 0.7, x, 1.4], [b, 0.8, 0.6, 0.6, x, 1.4]], { both: true, laps: 3, from: a + 1.5, to: b - 0.8 });
      k.box([0.95, 0.7, 1.1], [x, 1.3, a - 0.1], { paint: 'accent', nose: [0.6, 0.5], cut: 0.12 });
    }
    tread(k, x, a + 0.45, b - 0.1, 1.45, 1.4);
    k.box([0.22, 0.2, 0.5], [x + 0.72, 1.62, a + 2.1], { paint: 'lamp', cut: 0 });
  }, { far: true });
  // What sits in the gap.
  if (kind === 'tank') {
    shell(k, side, [[-1.6, 0.6, 0.45, 0.5, 0, 1.5], [0.2, 0.95, 0.85, 0.6, 0, 1.5], [2.6, 0.9, 0.75, 0.55, 0, 1.5], [3.4, 0.6, 0.4, 0.4, 0, 1.5]], { laps: 2, from: 0.3, to: 2.6 });
    k.box([0.9, 0.16, 0.5], [0, 2.2, -0.75], { both: false, paint: 'glass', rot: [0.45, 0, 0], cut: 0.04 });
    hullGun(k, side, 1.25, -1.6, 3.9);
  } else if (kind === 'siege') {
    shell(k, side, [[-2.2, 0.5, 0.25, 0.4, 0, 1.25], [-0.8, 0.9, 0.4, 0.5, 0, 1.25], [4.2, 0.9, 0.4, 0.5, 0, 1.25]], { laps: 0 });
    k.box([1.5, 1.2, 1.1], [0, 1.85, 3.5], { both: false, paint: 'dark', nose: [0.8, 0.9] });
    spades(k, [0.55, 1.7, 4.2], 2.6); lobber(k, side, 2.5, 3.4, 8.8, 0.52, 1.55);
  } else {
    k.box([3.0, 1.2, 4.4], [0, 2.05, 0.4], { both: false, nose: [0.8, 0.7], cut: 0.14 });
    k.box([2.0, 0.7, 1.0], [0, 1.95, -2.1], { both: false, nose: [0.7, 0.6] }); k.box([1.2, 0.14, 0.3], [0, 2.28, -2.3], { both: false, paint: 'glass', cut: 0.03 });
    rack(k, side, 2.95, 0.6);
  }
}

/** B: one hull off the ground on four lift engines like the dropship's own. They draw in against it to be carried. */
export function lift(k, side, kind) {
  const c = NAVY[side], [a, b] = { tank: [-4.3, 4.1], siege: [-3.6, 4.7], flak: [-3.9, 3.7] }[kind], y = 2.3, wide = kind === 'flak' ? 1.75 : 1.5;
  if (c) {
    const h = shell(k, side, [[a, 0.3, 0.15, 0.25, 0, y - 0.1], [a + 1.6, wide * 0.8, 0.55, 0.6, 0, y], [0, wide, 0.8, 0.8, 0, y], [b - 1.2, wide * 0.85, 0.65, 0.6, 0, y], [b, 0.7, 0.35, 0.3, 0, y + 0.1]], { steps: 3 });
    k.plate(h, [a + 1.5, a + 2.0], [-4, 4], { rise: 0.05, paint: 'accent' });
  } else {
    shell(k, side, [[a, wide * 0.6, 0.2, 0.45, 0, y], [a + 1.1, wide, 0.7, 0.75, 0, y], [b - 0.9, wide, 0.75, 0.8, 0, y], [b, wide * 0.7, 0.5, 0.5, 0, y]], { laps: 3, from: a + 1.2, to: b - 0.9 });
    k.box([0.5, 0.6, 1.2], [wide * 0.55, y - 0.15, a - 0.1], { paint: 'accent', nose: [0.5, 0.5] });
  }
  k.box([1.3, 0.16, 0.45], [0, y + (c ? 0.52 : 0.55), a + (c ? 1.25 : 0.75)], { both: false, paint: 'glass', rot: [0.5, 0, 0], cut: 0.04 });
  for (const z of [a + 2.1, b - 1.7]) k.box([2 * wide + 0.5, 0.62, 1.15], [0, y + 0.05, z], { both: false, paint: 'dark', cut: 0.12 }); // what each pair of arms runs out of
  for (const z of [a + 2.1, b - 1.7]) k.move([wide, y, z], (s) => ({ slide: [1.5 * s.act, 0, 0] }), (id) => pair(k, id, (s) => {
    const x = s * (wide + 0.35), m = { both: false };
    k.box([wide + 0.3, 0.42, 0.9], [s * (wide / 2 + 0.17), y + 0.05, z], { ...m, paint: 'dark', cut: 0.1 });
    // A nacelle lying fore and aft, its fire let out under it.
    if (c) { k.hull([[z - 1.6, 0.3, 0.2, 0.25, x, y + 0.1], [z - 0.7, 0.75, 0.55, 0.5, x, y + 0.1], [z + 0.7, 0.75, 0.55, 0.5, x, y + 0.1], [z + 1.7, 0.25, 0.15, 0.2, x, y + 0.2]], { section: 'fold', smooth: true, steps: 3, cuts: [z - 1.05], paint: (t) => (t < z - 1.05 ? 'accent' : 'body') }); }
    else { k.box([1.5, 1.05, 2.9], [x, y + 0.1, z], { ...m, cut: 0.24, nose: [0.85, 0.7], tail: [0.85, 0.7] }); k.box([1.0, 0.3, 1.3], [x, y + 0.58, z + 0.2], { ...m, paint: 'dark', cut: 0.05 }); k.box([1.2, 0.55, 0.4], [x, y + 0.08, z - 1.4], { ...m, paint: 'accent', cut: 0.1 }); }
    k.turned(([px, py, pz]) => [px, y + 0.35 - pz, z + py], () => k.bell([x, 0, 1.2], 0.62, 0.95, { ...m, ring: c ? 'slot' : 'square', still: true, long: 0.9 }));
  }), { far: true });
  if (kind === 'tank') { hullGun(k, side, y - 0.55, a + 1.0, 3.6); k.box([1.5, 0.45, 2.4], [0, y + (c ? 0.75 : 0.8), 1.2], { both: false, nose: [0.7, 0.5], paint: c ? 'body' : 'dark' }); }
  if (kind === 'siege') { k.box([1.5, 1.0, 1.3], [0, y + 0.95, 3.0], { both: false, paint: 'dark', nose: [0.8, 0.9] }); spades(k, [0.55, y, 4.4], 3.2); lobber(k, side, y + 1.6, 2.9, 8.6, 0.52, y + 0.55); }
  if (kind === 'flak') { k.box([2.6, 0.35, 3.4], [0, y + 0.78, 0.2], { both: false, paint: 'dark' }); rack(k, side, y + 1.1, 0.2); }
}

/** C: a narrow hull carried between four arms, folded along it in the dropship, swung out on the ground: a cross from the air, a track at each tip. */
export function splay(k, side, kind) {
  const c = NAVY[side], y = 1.9, [a, b] = { tank: [-4.4, 4.0], siege: [-3.9, 4.6], flak: [-4.0, 4.0] }[kind], w = 1.15;
  if (c) {
    const h = shell(k, side, [[a, 0.15, 0.1, 0.2, 0, y - 0.1], [a + 2, w * 0.8, 0.55, 0.6, 0, y], [0.2, w, 0.75, 0.7, 0, y], [b, 0.55, 0.35, 0.35, 0, y + 0.1]], { steps: 3 });
    k.plate(h, [a + 1.9, a + 2.4], [-4, 4], { rise: 0.05, paint: 'accent' });
  } else {
    shell(k, side, [[a, w * 0.55, 0.2, 0.5, 0, y], [a + 1.3, w, 0.65, 0.7, 0, y], [b - 0.7, w, 0.75, 0.7, 0, y], [b, w * 0.7, 0.5, 0.5, 0, y]], { laps: 3, from: a + 1.4, to: b - 0.7 });
    k.box([1.3, 0.6, 0.8], [0, y - 0.15, a - 0.05], { both: false, paint: 'accent', nose: [0.6, 0.5] });
  }
  k.box([1.0, 0.16, 0.45], [0, y + 0.45, a + (c ? 1.45 : 0.85)], { both: false, paint: 'glass', rot: [0.45, 0, 0], cut: 0.04 });
  const L = 3.1, X = 1.35; // an arm's length, and where it is hinged
  for (const f of [-1, 1]) { // the front pair reach forward, the back pair back
    const z = f < 0 ? -0.55 : 0.75, turn = (s) => f * 0.95 * s.act;
    k.move([X, y, z], (s) => ({ turn: [0, turn(s), 0] }), () => {
      k.rod([X, y - 0.5, z], [X, y + 0.5, z], 0.42, { paint: 'dark', both: true, seg: 8 });
      const tip = z + f * L;
      if (c) k.hull([[Math.min(z, tip) - 0.2, 0.3, 0.3, 0.3, X, y + 0.05], [(z + tip) / 2, 0.36, 0.42, 0.34, X, y + 0.15], [Math.max(z, tip) + 0.2, 0.3, 0.3, 0.3, X, y + 0.05]], { section: 'fold', smooth: true, steps: 2, both: true });
      else { k.box([0.62, 0.62, L + 0.5], [X, y + 0.08, (z + tip) / 2], { cut: 0.12 }); k.box([0.3, 0.3, L - 0.6], [X, y - 0.38, (z + tip) / 2], { paint: 'metal', cut: 0.06 }); }
      k.move([X, y, tip], (s) => ({ turn: [0, -turn(s), 0] }), () => {
        const x = X + 0.62, m = tip - f * 0.35;
        k.rod([X - 0.05, y, tip], [x + 0.2, y - 0.35, tip], 0.34, { paint: 'dark', both: true, seg: 6 });
        tread(k, x, m - 1.45, m + 1.45, 0.95, 1.15);
        if (c) { k.hull([[m - 1.55, 0.3, 0.2, 0.25, x, 1.1], [m - 0.7, 0.62, 0.42, 0.45, x, 1.2], [m + 0.8, 0.62, 0.42, 0.45, x, 1.2], [m + 1.55, 0.3, 0.2, 0.25, x, 1.1]], { section: 'fold', smooth: true, steps: 2, both: true }); if (f < 0) k.box([0.7, 0.12, 0.5], [x, 1.62, m], { paint: 'accent' }); }
        else { k.box([1.2, 0.75, 2.5], [x, 1.25, m], { cut: 0.18, nose: [0.9, 0.75], tail: [0.9, 0.75] }); if (f < 0) k.box([1.28, 0.3, 0.5], [x, 1.4, m - 0.7], { paint: 'accent', cut: 0.08 }); }
      }, { far: true });
    }, { far: true });
  }
  if (kind === 'tank') { hullGun(k, side, y - 0.75, a + 1.3, 3.6); k.box([1.3, 0.5, 2.2], [0, y + 0.8, 1.6], { both: false, nose: [0.7, 0.5], paint: c ? 'body' : 'dark' }); }
  if (kind === 'siege') { k.box([1.4, 1.0, 1.3], [0, y + 0.95, 3.1], { both: false, paint: 'dark', nose: [0.8, 0.9] }); spades(k, [0.55, y, 4.3], 3); lobber(k, side, y + 1.6, 3.0, 8.6, 0.52, y + 0.5); }
  if (kind === 'flak') { k.box([1.9, 0.4, 3.0], [0, y + 0.72, 0.2], { both: false, paint: 'dark' }); rack(k, side, y + 1.05, 0.2); }
}
