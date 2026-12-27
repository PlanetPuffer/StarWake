// The old guard's ship: the design round (docs/superpowers/specs/2026-12-27-old-guard-design.md).
//   npm run round -- docs/mockups/old-guard/old-guard.js <out folder> [--stills | --film]
import { createRng } from '../../../src/core/rng.js';
import { starwakePalette, tenderPalette, wornPalette } from '../../../src/gen/palettes.js';
import { arm } from '../../../src/gen/shipkit/arsenal.js';
import { DRAW } from '../../../src/gen/shipkit/ships.js';
import { ROLE_RADIUS, planShip } from '../../../src/gen/shipplan.js';
import { hardware, specOf } from '../../../src/render/kitbuild.js';
import { compass } from './compass.js';
import { eagle } from './eagle.js';
import { visor } from './visor.js';

// The beacon road's paint, no navy's: old ivory, midnight, brass and amber. What has hold of him is the Bloom's: plum, with its cold light.
const { rim, ...ROAD } = { ...tenderPalette(), body: 0xe9dfc4, accent: 0xc79a3e, patch: 0x33496a, glow: 0xffc070 };
const PAINTS = { flesh: 0x5c2a5c, vein: 0x9fe86a, skin: 0x93849a, fibre: 0x9fe86a };
/** Each at its size in the game, so that the three reach as far, between the Interceptor and a little over the Gunship. */
const SIZE = { eagle: 0.85, compass: 0.82, visor: 0.86 };
const LOOKS = { eagle, compass, visor };
const guard = (id, grown) => ({ name: `${id} ${grown ? 'held' : 'in'}`, palette: ROAD, paints: PAINTS, radius: 3.4, flame: 1.15, unit: SIZE[id], draw: (k) => LOOKS[id](k, grown) });
const IDS = Object.keys(LOOKS);

/** A ship you fly, armed as the game arms it, for beside his. */
const item = (id) => ({ id, level: 5 });
const FIT = {
  starwake: { primary: item('rail'), secondarySlots: 4, secondaries: ['seeker', 'penetrator', 'swarm', 'lance'].map(item), shield: item('bulwark'), moduleSlots: 3, modules: ['drone', 'coolant', 'repair'].map(item) },
  gunship: { primary: item('scatter'), secondarySlots: 3, secondaries: ['seeker', 'flak', 'mines'].map(item) },
  interceptor: { primary: item('needlegun'), secondarySlots: 2, secondaries: ['seeker', 'emp'].map(item) },
  switchblade: { primary: item('pulse'), secondarySlots: 2, secondaries: ['seeker', 'flak'].map(item) },
  wayfarer: { primary: item('pulse'), secondarySlots: 1, secondaries: [item('seeker')] },
};
const yours = (id, palette) => {
  const spec = specOf(planShip(createRng(3), id, null, FIT[id]));
  return { name: id, palette, radius: ROLE_RADIUS[id][0], flame: id === 'starwake' ? 1.8 : 1.3, draw(k) { const made = DRAW[id](k, { turrets: spec.turrets, mounts: spec.mounts }); arm(k, made, spec); hardware(k, made, spec, (slot, draw) => draw()); } };
};
const worn = (side) => wornPalette(createRng(3), side);

// His shots, for the film: a slug of the rail driver, a long bright bolt, and the flash at the mouth.
const slug = (long, r) => (k) => { k.rod([0, 0, -long / 2], [0, 0, long / 2], r, { r1: r * 0.3, paint: 'lamp', seg: 6 }); k.rod([0, 0, -long * 0.56], [0, 0, -long / 2], r * 0.2, { r1: r, paint: 'lamp', seg: 6 }); };
const flash = (k) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * Math.PI + 0.4; k.rod([0, 0, 0], [Math.cos(a) * 0.42, Math.sin(a) * 0.42, -0.36], 0.05, { r1: 0.004, paint: 'lamp', seg: 5 }); } k.rod([0, 0, 0.1], [0, 0, -1.1], 0.1, { r1: 0.004, paint: 'lamp', seg: 6 }); };
/** Where each one's gun ends. */
const MOUTH = { eagle: [0, -0.09, -3.8], compass: [0, -0.31, -3.9], visor: [0, -0.27, -3.72] };
/** What flies off him in state `s`: `shot` runs 0 to 1 as a slug goes, 0 for none. */
const flying = (id) => (s) => { const [x, y, z] = MOUTH[id], t = s.shot ?? 0; return t > 0 && t < 1 ? [{ model: 'slug', at: [x, y, z - 2.4 - 24 * t] }, ...(t < 0.22 ? [{ model: 'flash', at: [x, y, z] }] : [])] : []; };

export const MODELS = [
  ...IDS.flatMap((id) => [false, true].map((grown) => ({ ...guard(id, grown), load: flying(id) }))),
  { name: 'slug', palette: ROAD, radius: 1, unit: 0.85, draw: slug(4.6, 0.085) }, { name: 'flash', palette: ROAD, radius: 1, unit: 0.85, draw: flash },
  yours('starwake', starwakePalette('compact')), yours('interceptor', worn('hegemony')), yours('gunship', worn('hegemony')), yours('switchblade', worn('compact')), yours('wayfarer', worn('compact')),
];

const FLY = { speed: 0.5, burn: 12 }, POST = { ...FLY, act: 1 }, SLOW = { speed: 0.3, burn: 3 };
const NAMES = { eagle: 'A. The Eagle', compass: 'B. The Compass', visor: 'C. The Visor' };
const SHIELD = { eagle: 'his wings are his shield', compass: 'four blades that open into a star', visor: "his wing's armour lifts and drops before him" };
const FRONT = [-6.9, 3.6, -7.7], BEHIND = [-3.2, 4.4, 9.2];
/** How near each is stood to fill its picture, and what is in the middle of it. */
const NEAR = { eagle: 0.86, compass: 0.84, visor: 0.82 }, MID = { eagle: [0, 0, -0.1], compass: [0, 0, 0], visor: [0, 0, -0.1] }, MIDPOST = { eagle: [0, 0.15, -0.6], compass: [0, 0, -0.4], visor: [0, 0.45, -0.7] };
const seen = (label, id, state, eye, look, near = 1, grown = false) => ({ label, model: `${id} ${grown ? 'held' : 'in'}`, state, eye: eye.map((v) => v * NEAR[id] * near), look, fov: 30 });
/** Models stood in a row at one scale: [name, how far on from the last]. */
const line = (label, names, eye, fov, look = [0, 0, 1]) => { let x = 0; const at = names.map(([, gap]) => (x += gap)); return { label, things: names.map(([model], i) => ({ model, at: [at[i] - x / 2, 0, 0], yaw: 0.35 })), state: { ...FLY, burn: 6 }, eye, look, fov }; };
const ROW = [['eagle in', 0], ['compass in', 7], ['visor in', 6.6], ['interceptor', 6], ['gunship', 6.5], ['starwake', 12]];

// ---------- the film ----------
const BANK = (to) => [[0, FLY], [0.7, FLY], [1.1, { ...FLY, roll: 1, yaw: 0.8, pitch: 0.3 }], [1.9, { ...FLY, roll: 1, yaw: 0.8, pitch: 0.3 }], [2.4, { ...FLY, roll: -1, yaw: -0.8 }], [3.1, { ...FLY, roll: -1, yaw: -0.8 }], [3.5, { speed: 1, boost: 1, burn: 40 }], [to, { speed: 1, boost: 1, burn: 40 }]];
/** Keys of `n` slugs from `from` on, one every `gap` seconds, over state `base`: his rails run back with each. */
const volley = (base, from, n, gap) => Array.from({ length: n }, (_, i) => from + i * gap).flatMap((t) => [[t, { ...base, shot: 0, kick: 0 }], [t + 0.02, { ...base, shot: 0.004, kick: 1 }], [t + 0.52, { ...base, shot: 1, kick: 0 }], [t + 0.54, { ...base, shot: 0, kick: 0 }]]);
const scenes = (id) => {
  const name = `${id} in`, eye = (v) => v.map((c) => c * NEAR[id]);
  return [
    { words: [NAMES[id], 'he turns, banks and boosts'], model: name, seconds: 4.4, eye: [eye([-8.6, 3.4, -7.6]), eye([-6.4, 4.4, 9.4])], look: MID[id], fov: 34, keys: BANK(4.4) },
    { words: ['His rail driver', 'one heavy shot at a time, straight through every ship in its line'], model: name, seconds: 3, eye: [eye([-10, 3.6, -8]), eye([-10, 3.2, -10])], look: [0, 0, -5.4], fov: 52, keys: [[0, FLY], ...volley(FLY, 0.4, 3, 0.8), [3, FLY]] },
    { words: ['His mines', 'three, laid behind him one by one'], model: name, seconds: 3, eye: [eye([-6.6, 4.8, 9.2]), eye([-7.4, 4.4, 9])], look: [0, -0.1, 3], fov: 40, keys: [[0, { ...SLOW, drop: 0 }], [0.3, { ...SLOW, drop: 0 }], [2.8, { ...SLOW, drop: 3 }], [3, { ...SLOW, drop: 3 }]] },
    { words: ['Hold the post', 'his shield comes round, his lamp stands up, and he goes on firing'], model: name, seconds: 4.6, eye: [eye([-6.6, 3.2, -9.6]), eye([-3.4, 2.6, -11.6])], look: MIDPOST[id], fov: 34, keys: [[0, FLY], [0.6, FLY], [1.9, POST], ...volley(POST, 2.5, 1, 1), [3.6, POST], [4.6, POST]] },
    { words: ['Half grown over', 'as you duel him in chapter 4'], model: `${id} held`, seconds: 2.8, eye: [eye([-7.4, 4.6, -6.6]), eye([-8.4, 4.6, 3.4])], look: MID[id], fov: 32, keys: [[0, FLY], [2.8, FLY]] },
  ];
};

export const ROUND = {
  place: 'space', sky: ['blue', 1],
  rows: [
    ...IDS.flatMap((id) => [
      { title: `${NAMES[id]}: ${SHIELD[id]}`, height: 395, shots: [seen('From the front', id, FLY, FRONT, MID[id]), seen('In flight, from behind', id, FLY, BEHIND, [0, 0.1, 0.4])] },
      { height: 335, shots: [seen('Holding the post', id, POST, [-5.2, 3, -9.6], MIDPOST[id], 1.02), seen('Half grown over, as you duel him', id, FLY, [-6.4, 5, -5.8], MID[id], 0.98, true)] },
    ]),
    { title: 'At one scale: A, B, C, then the Interceptor, the Gunship and the Starwake', height: 350, shots: [line('', ROW, [3, 31, 40], 32.5, [3, 0, 0])] },
  ],
  scenes: [
    ...IDS.flatMap(scenes),
    { words: ['All three', 'beside the Interceptor, the Gunship and the Starwake'], ...line(undefined, ROW, 0, 0), seconds: 4, eye: [[1, 17, 41], [7, 19, 41]], look: [3.4, 0, 0], fov: 39, keys: [[0, FLY], [4, FLY]] },
  ],
};
