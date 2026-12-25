// The Switchblade (docs/superpowers/specs/2026-12-23-switchblade-design.md, §7), drawn into the ship kit as ships.js draws
// the rest. Its own motion (`act`) is how far open its wings stand, 0 folded to 1 open, as the sim has them (sim/swing.js).
import { gunIn, hungIn } from './bladeguns.js';

const ease = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

/** How far each moving thing has come, for the wings' `act`: the fins stand up, the wings swing (a hair past, then home), the guns run forward on them. */
export const SWING = {
  fin: (act) => ease(act, 0, 0.45),
  wing: (act) => ease(act, 0.08, 0.82) + 0.035 * Math.sin(Math.PI * ease(act, 0.7, 1)),
  gun: (act) => ease(act, 0.5, 1),
};

const PIN = [0.74, 0, -0.42];   // the bolt a wing turns on
const LEAN = 0.15;              // the bolt leans out by this (radians), so an open blade droops to its tip and a folded one lies along the hull
const FOLD = -1.6;             // radians it turns back by, folded: its edge outward along the flank
const CRANK = [0.06, 0.34];    // the crank on the bolt's head the ram pushes, from the bolt, wings open
const RAM = [0.42, 0.8];      // the ram's own pin on the spine

/** The bolt's crank for a wing turned by `a`, and the ram from its pin to it: its heading and its length. */
function ram(a) {
  const c = Math.cos(a), s = Math.sin(a), x = PIN[0] + CRANK[0] * c + CRANK[1] * s, z = PIN[2] - CRANK[0] * s + CRANK[1] * c;
  const dx = x - RAM[0], dz = z - RAM[1];
  return { x, z, yaw: Math.atan2(-dx, -dz), long: Math.hypot(dx, dz) };
}
const TABLE = [1.12, -0.2];    // the gun's socket, out along the blade from its bolt, and forward
const REACH = 0.92;            // how far ahead of its socket the gun's mouth stands, open
const GUN_IN = 0.28;           // how far the gun is drawn back, folded, clear of the bolt
const GUN_OUT = 0.03;          // and moved out, clear of the hull's side
const SUNK = 0.13;             // the gun's line over the blade's middle
const BELLY = 0.115;           // the blade's underside there, under its middle
const WELL = 1.36;             // the middle of the well in the spine
const swung = (s) => FOLD * (1 - SWING.wing(s.act));
const sag = (d) => -Math.tan(LEAN) * d; // how far an open blade has drooped, `d` out from its bolt

/** Where a shot leaves its right gun with the wings `act` open, in the kit's units: the left one's is its mirror image. */
export function mouthAt(act) {
  const a = FOLD * (1 - SWING.wing(act)), [along, fore] = TABLE, home = 1 - SWING.gun(act);
  return [PIN[0] + along * Math.cos(a) + fore * Math.sin(a) + GUN_OUT * home, sag(along) * Math.cos(a) + SUNK, PIN[2] - along * Math.sin(a) + fore * Math.cos(a) - REACH + GUN_IN * home];
}

/**
 * The Switchblade: a knife. Its hull is the handle, two long scales pinned over a dark core with a slot between them down
 * each flank, and its wings are the blades, each turning on a bolt through the shoulder: laid back in the slot with the
 * edge out as it runs, swung square to the hull as it slows. A turntable goes through each blade, the primary on top of it
 * and the first secondary under it, and turns back as far as the blade turns, so both always look ahead; as the wings
 * open the gun runs forward on it. The second secondary sits on the spine. Two tall fires at the stern.
 */
export function switchblade(k) {
  // The nose: a chisel, dark under.
  const nose = k.hull([[-3.62, 0.05, 0.04, 0.05, 0, -0.11], [-3.2, 0.16, 0.1, 0.13, 0, -0.09], [-2.0, 0.33, 0.26, 0.26, 0, -0.03], [-1.2, 0.46, 0.37, 0.33, 0, 0], [-0.98, 0.46, 0.38, 0.33, 0, 0]],
    { section: 'fold', paint: (z, s) => (s > 3.6 || z < -3.2 ? 'dark' : 'body'), cuts: [-2.9, -2.72], ends: ['dark', 'dark'] });
  k.plate(nose, [-2.92, -2.7], [-3.2, 3.2], { rise: 0.014, paint: 'accent' });
  const glass = k.hull([[-2.3, 0.07, 0.03, 0.1, 0, 0.17], [-1.85, 0.2, 0.2, 0.12, 0, 0.21], [-1.3, 0.24, 0.27, 0.12, 0, 0.28], [-0.7, 0.16, 0.15, 0.12, 0, 0.37]], { section: 'round', smooth: true, paint: 'glass', steps: 4 }), g = glass.n / 2;
  for (const z of [-1.9, -1.35]) k.plate(glass, [z, z + 0.05], [-g, g], { rise: 0.012, paint: 'dark' });
  k.plate(glass, [-2.18, -0.75], [-0.22, 0.22], { rise: 0.012, paint: 'dark' });

  // The core, dark, and the two scales over and under it; the blades lie in the slot between.
  k.box([0.74, 0.44, 3.3], [0, 0, 0.6], { paint: 'dark', both: false, cut: 0.05 });
  const top = k.hull([[-1.15, 0.42, 0.16, 0.05, 0, 0.21], [-0.62, 0.57, 0.2, 0.06, 0, 0.21], [0.4, 0.57, 0.2, 0.06, 0, 0.21], [1.5, 0.52, 0.19, 0.06, 0, 0.21], [2.2, 0.46, 0.13, 0.06, 0, 0.2]], { section: 'block' });
  const low = k.hull([[-1.15, 0.42, 0.05, 0.14, 0, -0.21], [-0.72, 0.56, 0.05, 0.2, 0, -0.21], [1.3, 0.52, 0.05, 0.2, 0, -0.21], [2.15, 0.44, 0.05, 0.13, 0, -0.2]], { section: 'block', paint: (z, s) => (s > 3.4 ? 'dark' : 'body') });
  // The spine down the top scale: a raised rib in the side's colour, and the scale's pins.
  k.hull([[-0.74, 0.1, 0.05, 0.05, 0, 0.42], [-0.4, 0.13, 0.09, 0.05, 0, 0.42], [0.5, 0.12, 0.08, 0.05, 0, 0.41], [WELL - 0.46, 0.115, 0.07, 0.05, 0, 0.41]], { section: 'block', paint: 'accent' });
  k.detail(() => {
    for (const z of [0.05, 0.98]) k.drum([0.27, 0], [[0.36, 0.055, 0.055, 'metal'], [0.425, 0.055, 0.055, 'metal'], [0.425, 0.001, 0.001, 'metal']], { seg: 10, stand: [0, z] });
    k.rod([0.12, 0.37, 1.657], [0.14, 0.8, 1.92], 0.012, { r1: 0.005, paint: 'metal' });
  });

  // The shoulders: a lug over and under each blade's root, the bolt through them.
  k.drum([PIN[0], 0], [[0.12, 0.001, 0.001, 'body'], [0.12, 0.39, 0.39, 'body'], [0.26, 0.39, 0.39, 'body'], [0.31, 0.34, 0.34, 'body'], [0.31, 0.001, 0.001, 'body']], { seg: 18, stand: [0, PIN[2]] });
  k.box([0.46, 0.19, 0.76], [0.46, 0.215, PIN[2]], { cut: 0.03 });

  // The intakes under them, a dark mouth and a splitter in each.
  k.hull([[-1.4, 0.2, 0.13, 0.18, 0.78, -0.33], [-1.16, 0.235, 0.17, 0.21, 0.78, -0.33], [-0.1, 0.22, 0.17, 0.2, 0.76, -0.33], [0.6, 0.12, 0.1, 0.09, 0.62, -0.28]], { section: 'block', both: true, paint: (z) => (z < -1.16 ? 'accent' : 'body'), ends: ['soot', 'body'] });
  k.detail(() => {
    k.box([0.3, 0.03, 0.16], [0.78, -0.35, -1.39], { paint: 'dark', cut: 0 });
    for (let i = 0; i < 4; i++) k.box([0.03, 0.17, 0.07], [1.01, -0.35, -0.72 + i * 0.14], { paint: 'soot', rot: [0.4, 0, 0] });
  });

  let gun, hung; // what turns in the blades
  // The blades: a long tapered plate cut off at a slant, ground to a bare edge in front, a dark back, the side's colour in
  // a stripe before the tip. Drawn open; folded, each turns back on its bolt.
  k.move(PIN, (s) => { const a = swung(s); return { turn: [a * Math.sin(LEAN), a * Math.cos(LEAN), 0] }; }, () => {
    const [px, , pz] = PIN, down = (x) => -Math.tan(LEAN) * (x - px);
    const keys = [[-0.18, 0.28, 0.3, 0.15], [0.42, 0.44, 0.4, 0.18], [1.8, 0.52, 0.24, 0.15], [2.04, 0.535, 0.21, 0.14], [2.42, 0.55, 0.16, 0.12], [3.11, 0.55, -0.34, 0.05]].map(([x, fore, aft, t]) => [px + x, down(px + x), pz - fore, pz + aft, t]);
    k.wing(keys, { section: [[0, 0], [0.17, 0.7], [0.3, 1], [0.8, 0.86], [1, 0.3], [1, -0.3], [0.8, -0.8], [0.3, -0.9], [0.17, -0.62], [0, 0]], paint: (i, c) => (c < 0.17 ? 'metal' : i === 2 ? 'accent' : c > 0.86 ? 'dark' : 'body') });
    // Its flap, on the back edge; it droops as the wing stands open.
    k.move([px + 1.1, down(px + 1.1), pz + 0.34], (s) => ({ turn: [-0.14 * s.act - 0.45 * s.roll - 0.2 * s.pitch, 0, 0] }), () => k.wing([[px + 0.5, down(px + 0.5), pz + 0.28, pz + 0.62, 0.1], [px + 1.72, down(px + 1.72), pz + 0.15, pz + 0.45, 0.08]], { paint: 'dark' }));
    // The gun's socket, through the blade: the skin swells round it over and under, and the nacelle in it turns back as far
    // as the blade turns, running forward as the wings open. The slot it lies in, folded, runs in along the blade.
    const x = px + TABLE[0], z = pz + TABLE[1], y = down(x), back = (s) => { const a = -swung(s); return [a * Math.sin(LEAN), a * Math.cos(LEAN), 0]; };
    k.drum([x, 0], [[y + 0.02, 0.38, 0.38, 'body'], [y + 0.1, 0.36, 0.36, 'body'], [y + 0.125, 0.29, 0.29, 'body'], [y + 0.125, 0.001, 0.001, 'dark']], { seg: 20, stand: [0, z] });
    k.detail(() => {
      const m = 1.14, tilt = { rot: [0, 0, -LEAN], cut: 0 }, up = 0.045; // in its upper face only
      k.box([1.5, 0.104, 0.3], [px + m, down(px + m) + up, z], { ...tilt, paint: 'dark' });
      for (const d of [-1, 1]) k.box([1.56, 0.122, 0.045], [px + m, down(px + m) + up, z + 0.17 * d], tilt);
      for (const d of [-1, 1]) k.box([0.045, 0.122, 0.38], [px + m + 0.76 * d, down(px + m + 0.76 * d) + up, z], tilt);
    });
    k.move([x, y, z], (s) => ({ turn: back(s), slide: [GUN_OUT * (1 - SWING.gun(s.act)), 0, GUN_IN * (1 - SWING.gun(s.act))] }), (on) => { gun = on; }, { far: true });
    // The first secondary in the same socket from below, turned back the same way.
    k.move([x, y, z], (s) => ({ turn: back(s) }), (on) => {
      hung = on;
      k.drum([x, 0], [[y - 0.115, 0.001, 0.001, 'body'], [y - 0.115, 0.25, 0.25, 'body'], [y - 0.09, 0.3, 0.3, 'body'], [y - 0.02, 0.33, 0.33, 'body']], { seg: 20, stand: [0, z] });
    }, { far: true });
    // The bolt's head, standing over the lug, and the crank the ram pushes.
    k.drum([px, 0], [[0.3, 0.3, 0.3, 'dark'], [0.36, 0.3, 0.3, 'dark'], [0.36, 0.23, 0.23, 'metal'], [0.41, 0.2, 0.2, 'metal'], [0.41, 0.001, 0.001, 'metal']], { seg: 16, stand: [0, pz] });
    k.box([0.09, 0.03, 0.32], [px, 0.42, pz], { paint: 'dark' }); // its slot
    k.box([0.13, 0.05, 0.4], [px + CRANK[0] * 0.5, 0.385, pz + CRANK[1] * 0.62], { paint: 'dark' });
    k.drum([px + CRANK[0], 0], [[0.38, 0.06, 0.06, 'metal'], [0.46, 0.06, 0.06, 'metal'], [0.46, 0.001, 0.001, 'metal']], { seg: 10, stand: [0, pz + CRANK[1]] });
  }, { far: true });

  // The rams that drive them: a cylinder pinned to the spine, its bright rod out to the crank.
  const open = ram(0), y = 0.44, dir = [(open.x - RAM[0]) / open.long, (open.z - RAM[1]) / open.long], on = (d) => [RAM[0] + dir[0] * d, y, RAM[1] + dir[1] * d];
  k.detail(() => {
    k.move([RAM[0], y, RAM[1]], (s) => ({ turn: [0, ram(swung(s)).yaw - open.yaw, 0] }), () => {
      k.rod(on(-0.08), on(0.56), 0.075, { paint: 'dark', both: true, seg: 10 });
      k.rod(on(0.5), on(0.58), 0.09, { paint: 'accent', both: true, seg: 10 });
      k.move([RAM[0], y, RAM[1]], (s) => { const d = ram(swung(s)).long - open.long; return { slide: [dir[0] * d, 0, dir[1] * d] }; }, () => k.rod(on(0.3), on(open.long), 0.04, { paint: 'metal', both: true, seg: 8 }));
    });
    k.box([0.2, 0.14, 0.18], [RAM[0], 0.42, RAM[1] + 0.04], { paint: 'dark' });
  });

  // The fins: lids over the guns' radiators. Up as the blades stand open, the slats under them alight; folded, leaned out over slats and guns.
  k.box([0.17, 0.03, 0.66], [0.49, 0.4, 1.72], { paint: 'soot' });
  k.detail(() => { for (let i = 0; i < 4; i++) k.box([0.13, 0.025, 0.06], [0.49, 0.42, 1.5 + i * 0.145], { paint: 'lamp' }); });
  k.move([0.38, 0.4, 1.5], (s) => ({ turn: [0, 0, -0.5 * (1 - SWING.fin(s.act))] }), () => {
    k.fin([[0, -0.2], [0.34, 0.1], [0.82, 0.62], [0.82, 0.88], [0.3, 0.86], [0, 0.72]], 0.06, [0.38, 0.4, 1.35], 0.32, { paint: 'body' });
    k.fin([[0.66, 0.42], [0.85, 0.63], [0.85, 0.91], [0.66, 0.89]], 0.075, [0.38, 0.4, 1.35], 0.32, { paint: 'accent' });
  }, { far: true });

  // The stern: a dark block, and two tall fires in it.
  k.box([1.06, 0.62, 0.5], [0, 0, 2.2], { paint: 'dark', both: false, tail: [0.92, 0.9] });
  k.bell([0.27, 0, 2.86], 0.25, 0.33, { ring: 'square', long: 1.0, depth: 1.05, lean: 0.12 });
  return {
    band: { z: 0.75, len: 2.4 },
    bar: (n) => k.box([0.22, 0.03, 0.05], [-0.31, 0.42, -0.58 + n * 0.09], { paint: 'bar', both: false, cut: 0 }),
    act: 1, // drawn open where nothing flies it: the dock's
    mouthAt,
    flame: 1.2, guns: [{ at: [PIN[0] + TABLE[0], sag(TABLE[0]) + SUNK, PIN[2] + TABLE[1] - REACH], u: 0.66, on: gun, hold: gunIn(SUNK) }],
    secondary: [{ at: [PIN[0] + TABLE[0], sag(TABLE[0]) - BELLY, PIN[2] + TABLE[1]], u: 0.68, dir: -1, pair: true, on: hung, hold: hungIn }, { at: [0, 0.42, WELL], u: 0.58, seat: 'well', flare: 0 }],
    clear: [{ at: [PIN[0], 0, PIN[2]], u: 0.85 }, { at: [0.55, 0, 0.35], u: 0.6 }, { at: [0.4, 0, 1.9], u: 0.7 }, { at: [3.6, 0, -0.9], u: 0.7 }], // its bolts, its rams, its fins and the tips of its blades: no flesh grows there
    hardpoints: {
      unit: 0.75, shield: { tip: [0.6, 0.41, 0.2], edge: [[0.5, 0.41, -0.2], [0.5, 0.41, 1.0]], flank: { at: [0.44, 0, 2.2], h: 0.3, d: 0.4, yaw: 0 }, collar: { at: [0, 0, 1.95], hw: 0.55, hh: 0.36 } },
      module: [0.3, 1.3].map((z) => ({ at: [0, -0.41, z], dir: -1 })),
    },
  };
}
