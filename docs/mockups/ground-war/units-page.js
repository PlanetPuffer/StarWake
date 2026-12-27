// The page side of draw.mjs for the second round of units (`units-2`): its scenes, beside those of page.js.
import { PI, SCENES, guns, put } from './page.js';

/** `name` by itself, so that `r` units fill half the height, seen from `up` (radians over the ground) with its nose turned `way` from you. */
const view = (name, r, { up = 0.41, way = 0.68, state = { act: 1, shields: 1, charge: 0 } } = {}) => ({ field: [560, 330], draw() {
  put(name, 330, 0, { way: PI - way, state: { ...guns(), ...state } });
  const far = r * 3.6;
  return { eye: [330 - far * Math.cos(up), 0, far * Math.sin(up)], look: [330, 0, r * 0.24], fov: 24, clear: true, over: true };
} });
const WAYS = { seat: {}, over: { up: 1.35, way: 0.5 }, side: { up: 0.12, way: PI / 2 } };
for (const id of 'ABC') for (const what of ['light', 'heavy', 'cannon', 'rack', 'wall']) for (const [from, how] of Object.entries(WAYS)) SCENES[`pale ${id} ${what}, ${from}`] = view(`pale ${id} ${what}`, 17, how);
for (const [name, r] of [['compact tank', 17], ['compact stalker', 24], ['compact lander', 40]]) SCENES[`ref ${name}`] = view(name === 'compact lander' ? 'lander compact' : `attacker ${name}`, r);
SCENES['pale crawler'] = view('pale crawler', 46, { state: { act: 1, turretPitch: 0.45, turretYaw: 0 } });
SCENES['pale crawler, over'] = view('pale crawler', 46, WAYS.over);
