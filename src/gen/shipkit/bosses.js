// The Ironmaw (docs/superpowers/specs/2026-12-23-enemy-looks-design.md), drawn with the ships' kit a
// part at a time: what the sim breaks off each is a ship of its own to it, pinned on its host's mount (sim/boss.js
// `pin`), so each is drawn apart from its host, in its own frame: its top (+Y) faces out along the mount, or its front
// (-Z) for a pulser and a vent. All in the world's units, at the sizes of DRAWN; how big each stands is `unitOf`'s, from
// what the sim hits and turns (gen/warships/ironmaw.js). `state.act` is its tell (render/raidertells.js).
import { REACH, drawIronmaw, gunMount, ironmawSoot } from '../warships/ironmaw.js';
import { capacitorBank } from './shelf.js';

const TAU = 2 * Math.PI;

// ---------- the Ironmaw ----------

const U = 120 / REACH;            // its own drawing's unit (gen/warships/ironmaw.js) in the drawn ones
const PART = 9.0533;              // what its saws and gears are measured in
const heat = 'vein', lit = 'lamp'; // its furnace always burns; its lamps are its tells

/** The Ironmaw itself, drawn by its own file. */
const ironmaw = (k) => drawIronmaw(k, U);

/** A saw on its cheek: a wheel, its axis its top, hooks round it leaning back from the way it turns. */
function saw(k) {
  const R = 2.7 * U, at = (d, a) => [Math.cos(a) * d, 0, -Math.sin(a) * d], disc = (r, h, paint, seg) => k.rod([0, -h * U, 0], [0, h * U, 0], r, { paint, seg });
  disc(R, 0.13, 'metal', 24);
  disc(R * 0.66, 0.19, 'dark', 18);
  for (let i = 0; i < 5; i++) { const a = ((i + 0.5) * TAU) / 5; k.box([0.16 * U, 0.44 * U, 0.9 * U], at(1.05 * U, a), { both: false, rot: [0, a, 0], paint: lit, cut: 0 }); }
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9;
    k.rod(at(R - 0.5 * U, a), at(R + 0.25 * U, a - 0.12), 0.42 * U, { r1: 0.3 * U, paint: 'accent', seg: 5 });
    k.rod(at(R + 0.2 * U, a - 0.1), at(R + 0.92 * U, a - 0.34), 0.32 * U, { r1: 0.03 * U, paint: 'accent', seg: 5 });
  }
}

/** One of the banks down its back: the shelf's cans stood in their well, their caps lit in their turn as the railgun charges. */
function capacitor(k) {
  k.place([0, -2.4, 0], 5.2, () => k.turned(([x, y, z]) => [z, x, y], () => capacitorBank(k, { x: 0, y: -0.54, z: -0.54, d: 0.54 })));
  for (const z of [-4.3, 4.3]) k.box([7.6, 2.4, 1], [0, -1.8, z], { both: false, paint: 'metal', cut: 0.2 }); // its well's coaming
  for (const x of [-3.8, 0, 3.8]) k.box([0.4, 0.3, 1.6], [x * 0.75, 2.45, 0], { both: false, paint: lit, cut: 0 });
}

/** A shock machine: a horn on a stub, the lit core in its dark mouth, and the small engine it flies free on. */
function pulser(k) {
  k.rod([0, 0, 2.7], [0, 0, 0.3], 3.2, { paint: 'dark', seg: 10 });
  k.rod([0, 0, 0.3], [0, 0, -2.05], 2.6, { r1: 3.6, paint: 'body', seg: 12 });
  k.rod([0, 0, -1.87], [0, 0, -2.2], 3.0, { paint: 'dark', seg: 12 });
  k.rod([0, 0, -2.1], [0, 0, -2.4], 1.3, { paint: lit, seg: 10 });
  k.bell([0, 0, 3.9], 1.2, 1.2, { long: 1, seg: 8, both: false });
}

/** A gear on its flank, its hub lit while it is jammed. */
function gear(k) {
  const y = 1.97, wheel = (h, r, paint, seg) => k.rod([0, y - h * U, 0], [0, y + h * U, 0], r * U, { paint, seg });
  wheel(0.1, 0.46, 'dark', 14);
  wheel(0.16, 0.2, 'metal', 8);
  wheel(0.18, 0.1, lit, 8);
  for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10; k.box([0.22 * U, 0.18 * U, 0.16 * U], [Math.cos(a) * 0.5 * U, y, -Math.sin(a) * 0.5 * U], { both: false, rot: [0, a, 0], paint: 'dark', cut: 0 }); }
}

/** One of the furnace's two vents, in its belly. */
function mawvent(k) {
  k.box([11.3, 9, 3.8], [0, 0, 1.98], { both: false, paint: 'dark', cut: 1.1 });
  for (const y of [-2.6, 0, 2.6]) k.box([9.2, 1.4, 0.54], [0, y, 0], { both: false, paint: heat, cut: 0 });
}

/** What draws each (raiders.js drawRaider). */
export const BOSS_DRAW = { ironmaw, saw, capacitor, pulser, gear, mawvent };
/** Each one's radius, as it is drawn. */
export const DRAWN = Object.freeze({ ironmaw: 120, saw: 33.6, capacitor: 6.5, pulser: 3.9, gear: 5.5, mawvent: 6.9 });
/** The parts of each host that are drawn here under another name than their role's: other bosses carry them too, drawn as they were. */
export const HOSTED = Object.freeze({ ironmaw: { vent: 'mawvent' } });
/** Where each one's gun mounts stand, in its plan's order. */
export const BOSS_MOUNTS = { ironmaw: [gunMount(U)] };
/** How many of the world's units one drawn unit of `plan` is: a host's by where its gun turns, whatever its look reaches to besides. */
const UNIT = {
  ironmaw: (plan) => plan.pivots[0].at[1] / gunMount(U)[1],
};
export const unitOf = (role, plan) => UNIT[role]?.(plan) ?? plan.radius / DRAWN[role];
/** A boss worn hard (render/worn.js): how hard, and where it is blackened, in its drawn lengths. */
export const BOSS_WEAR = Object.freeze({ ironmaw: { worn: 1, soot: ironmawSoot(U) } });
/** What each boss is drawn from, itself first, so it is all built before it comes (render/kitbuild.js wantBoss). */
export const BOSS_PARTS = Object.freeze({ ironmaw: ['ironmaw', 'saw', 'capacitor', 'pulser', 'gear', 'mawvent'] });
