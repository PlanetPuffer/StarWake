// The attackers' ground vehicles, as ground.js GROUND has a defence: each navy's own make, a hull and the mount on it
// (breakers.js, lances.js), and its stalker, which has none (stalkers.js), by `<side> <kind>`. The first `main` of its `guns` are its big gun's, `abreast` of them kicking as one, the rest its light one's; a walker's `rig` and `jets` are its legs' and what it leaps on. Their numbers are game units: a vehicle is drawn as big as it is.
import { BREAKERS } from './breakers.js';
import { LANCES } from './lances.js';
import { BUNKER } from './posts.js';
import { STALKERS } from './stalkers.js';
import { bench } from './vehicleparts.js';

/** Radians the guns of each kind can be laid down and up. */
const LAID = { tank: [-0.12, 0.55], siegegun: [0, 0], flaktank: [-0.05, 1.1], bunker: [-0.2, 0.9], stalker: [-0.12, 0.45] };
function vehicle(side, kind, { draw, abreast = 1, gun, turns = gun[2], muzzles, light = null, lift = 0, tip = 0, plates = 0, foot, reach, rig = null, jets = null }) {
  // A siege gun fires as it stands set, its barrel up and run out: that is where its plan has its muzzle.
  const out = gun[2] - tip, guns = muzzles ?? [[0, gun[1] + out * Math.sin(lift), gun[2] - out * Math.cos(lift)]];
  return Object.freeze({ foot, reach, draw, vehicle: true, side, kind, hinge: gun, turnsAt: turns, guns: [...guns, ...(light?.muzzles ?? [])], main: guns.length, abreast, light, laid: LAID[kind], rest: 0, plates, hovers: side === 'compact' && !rig, rig, jets });
}
/** Mount `mount` on hull `hull`, as one drawing; `back`: where a hull made longer for it ends. */
const mounted = ({ foot, reach, draw }, { back, ...mount }) => ({ ...mount, foot, reach, draw(k) { const b = bench(k); draw(b, back); mount.draw(b); } });
const makes = (side, { hulls, mounts }) => [
  ...Object.entries(mounts).map(([kind, mount]) => [`${side} ${kind}`, vehicle(side, kind, mounted(hulls.light, mount))]),
  [`${side} stalker`, vehicle(side, 'stalker', STALKERS[side])],
  [`${side} bunker`, { ...vehicle(side, 'bunker', { ...BUNKER, draw: (k) => BUNKER.draw(bench(k)) }), hovers: false }],
];

export const ATTACKERS = Object.freeze(Object.fromEntries([...makes('hegemony', BREAKERS), ...makes('compact', LANCES)]));
