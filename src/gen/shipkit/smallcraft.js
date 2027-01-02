// The small craft one throws or gets away in: the decoy your ship drops, a beacon whose four vanes fold out, and the escape pod, a lifeboat
// scorched by the wreck it left. Nose -z; 2 units are one of the game's.
import { TAU, loft, stand } from './groundparts.js';
import { ball } from './raiderparts.js';
import { createRig } from './satparts.js';

/** One of these drawings' units, in the game's. */
export const SMALL_UNIT = 0.5;
/** The escape pod's own colours, a rescue craft's: cream, orange straps, an amber lamp. */
export const RESCUE = Object.freeze({ finish: 'worn', glare: 0.45, rim: null, body: 0xdcd6c8, accent: 0xd07a26, patch: 0xb4b0a6, dark: 0x3d434b, glow: 0xffb04a });

/** A flat panel in the plane of x and y, `t` thick: a dark frame and, on both its faces, a sheet of `paint` in it; `line` its corners, `rim` how wide its frame is. */
export function sail(k, line, t, paint, rim = 0.86) {
  const c = [0, 1].map((i) => line.reduce((s, p) => s + p[i], 0) / line.length), inner = line.map((p) => p.map((v, i) => c[i] + (v - c[i]) * rim));
  loft(k, [[-t / 2, line], [t / 2, line]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (const s of [-1, 1]) loft(k, [[s * t * 0.4, inner], [s * t * 0.85, inner]].sort((a, b) => a[0] - b[0]), { paint, ends: [paint, paint] });
}
/** The decoy: a canister with its lamp behind a cage, and four vanes that lie along it as it is thrown and then fold out to a cross (`act` 1). */
export function drawBeacon(k) {
  const r = createRig(k), h = k.hull([[-2.3, 0.5, 0.5, 0.5, 0, 0], [-2.05, 0.72, 0.72, 0.72, 0, 0], [-1.35, 0.72, 0.72, 0.72, 0, 0]], { section: 'round', ends: ['dark', 'dark'], paint: 'body' });
  k.plate(h, [-1.9, -1.6], [-8, 8], { rise: 0.03, paint: 'accent' });
  k.drum([0, 0], [[-1.4, 0.44, 0.44, 'lamp'], [-0.2, 0.44, 0.44, 'lamp']], { seg: 16 }); // its lamp
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * TAU; stand(k, [0, 0, 0], [0, 0, a], () => k.box([0.2, 0.16, 1.3], [0, 0.66, -0.78], { paint: 'dark', both: false })); }
  const body = k.hull([[-0.25, 0.72, 0.72, 0.72, 0, 0], [0.1, 0.86, 0.86, 0.86, 0, 0], [1.5, 0.86, 0.86, 0.86, 0, 0], [1.95, 0.6, 0.6, 0.6, 0, 0]], { section: 'round', ends: ['dark', 'dark'], paint: (z) => (z > 1.5 ? 'dark' : 'body') });
  k.plate(body, [0.35, 0.62], [-8, 8], { rise: 0.03, paint: 'dark' });
  k.drum([0, 0], [[1.9, 0.34, 0.34, 'metal'], [2.3, 0.42, 0.42, 'metal'], [2.3, 0.32, 0.32, 'soot'], [1.98, 0.001, 0.001, 'soot']], { seg: 14 }); // the little push it was thrown with, spent
  for (let i = 0; i < 4; i++) r.stand([0, 0, 0], [0, 0, ((i + 0.5) / 4) * TAU], () => {
    k.box([0.9, 0.24, 0.34], [0, 0.9, 1.15], { paint: 'dark', both: false });
    r.hinge([0, 1.0, 1.15], [1, 0, 0], (s) => (1 - s.act) * -1.5 + s.act * 0.2, () => r.stand([0, 1.0, 1.15], [0, 0, 0], () => {
      k.box([0.5, 0.26, 0.2], [0, 0.1, 0], { paint: 'metal', both: false });
      sail(k, [[-0.5, 0.2], [0.5, 0.2], [0.95, 1.2], [0.95, 2.6], [0.6, 2.95], [-0.6, 2.95], [-0.95, 2.6], [-0.95, 1.2]], 0.12, 'patch');
      k.box([0.16, 2.3, 0.26], [0, 1.45, 0], { paint: 'body', both: false });
      k.box([0.8, 0.14, 0.24], [0, 2.72, 0], { paint: 'lamp', both: false });
    }));
  });
}

/** Soot on hull `h`, licked forward from `z`: each of `list` a strip of its skin and how `long` it is. */
export const scorch = (k, h, z, list) => { for (const [s0, s1, long] of list) k.plate(h, [z - long, z], [s0, s1], { rise: 0.012, paint: 'soot' }); };
/** A blinking light on `at`: a dark seat, its lens, and a guard over it. */
export function blinker(k, [x, y, z]) { k.box([0.6, 0.18, 0.6], [x, y + 0.05, z], { paint: 'dark', both: false }); ball(k, [x, y + 0.24, z], 0.2, 'lamp', { both: false }); }
/** The escape pod: a round hull one sits up in, a window over its nose, straps round it, four little thrusters at its tail. */
export function drawLifeboat(k) {
  const h = k.hull([[-3.9, 0.7, 0.5, 0.6, 0, -0.35], [-3.3, 1.3, 1.0, 1.05, 0, -0.2], [-2.2, 1.75, 1.6, 1.5, 0, 0], [-0.6, 1.95, 1.9, 1.75, 0, 0], [1.9, 1.95, 1.9, 1.75, 0, 0], [3.0, 1.5, 1.45, 1.35, 0, 0]], { section: 'round', smooth: true, ends: ['dark', 'dark'], cuts: [-3.2, 2.1], paint: (z) => (z < -3.2 || z > 2.1 ? 'dark' : 'body') });
  k.plate(h, [-2.9, -1.0], [-2.3, 2.3], { rise: 0.05, paint: 'dark' }); // the window's frame, and its three panes
  k.plate(h, [-2.72, -1.2], [-0.75, 0.75], { rise: 0.09, paint: 'glass' }); k.plate(h, [-2.66, -1.25], [0.95, 2.05], { rise: 0.09, paint: 'glass', both: true });
  for (const z of [-0.55, 1.35]) { k.plate(h, [z, z + 0.26], [-8, 8], { rise: 0.06, paint: 'dark' }); k.box([0.5, 0.42, 0.14], [1.98, 0.3, z + 0.13], { paint: 'metal', rot: [0, Math.PI / 2, 0] }); } // straps, a buckle each
  k.plate(h, [-0.1, 1.15], [-3, 3], { rise: 0.03, paint: 'accent' });
  k.plate(h, [0.0, 1.05], [3.3, 5.0], { rise: 0.06, paint: 'patch', both: true }); k.plate(h, [0.35, 0.7], [3.9, 4.4], { rise: 0.1, paint: 'dark', both: true }); // its hatch, and the handle in it
  scorch(k, h, 2.95, [[-7.6, -5.9, 1.3], [-5.7, -4.6, 0.8], [-3.1, -1.9, 1.15], [-1.3, 0.4, 0.75], [1.3, 2.6, 1.3], [5.2, 6.4, 1.2]]);
  for (const s of [-1, 1]) for (const y of [-1, 1]) {
    k.box([0.5, 0.5, 1.1], [s * 1.42, y * 1.35, 2.0], { paint: 'dark', both: false, nose: [0.6, 0.6] });
    k.drum([s * 1.42, y * 1.35], [[2.5, 0.2, 0.2, 'metal'], [2.85, 0.28, 0.28, 'metal'], [2.85, 0.2, 0.2, 'soot'], [2.6, 0.001, 0.001, 'soot']], { seg: 10, both: false });
  }
  k.drum([0, 0], [[2.95, 0.7, 0.7, 'metal'], [3.5, 0.9, 0.9, 'metal'], [3.5, 0.74, 0.74, 'soot'], [3.0, 0.001, 0.001, 'soot']], { seg: 16 });
  blinker(k, [0, 1.95, 0.55]);
}
