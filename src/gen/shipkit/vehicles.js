// The attackers' ground vehicles, as ground.js GROUND has a defence: each navy's own make, a hull and the mount on it
// (breakers.js, lances.js), and its stalker, which has none (stalkers.js), by `<side> <kind>`. The first `main` of its `guns` are its big gun's, `abreast` of them kicking as one, the rest its light one's, which stands on the hull itself if it is `fast`; its side's colour lies on the hull in two `bands`, over the stern and over the bow ([middle along z, half width] of each); a walker's `rig` and `jets` are its legs' and what it leaps on. Their numbers are game units: a vehicle is drawn as big as it is.
import { BREAKERS } from './breakers.js';
import { CRAWLERS } from './crawlers.js';
import { LANCES } from './lances.js';
import { BUNKER } from './posts.js';
import { STALKERS } from './stalkers.js';
import { bench } from './vehicleparts.js';

/** Radians the guns of each kind can be laid down and up. */
const LAID = { tank: [-0.12, 0.55], siegegun: [0, 0], flaktank: [-0.05, 1.1], rack: [0, 0.8], shield: [0, 0], greatrockets: [0, 0], arcgun: [-0.1, 1.0], bunker: [-0.2, 0.9], crawler: null, stalker: [-0.12, 0.45] };
function vehicle(side, kind, { draw, abreast = 1, gun, turns = gun[2], muzzles, light = null, lift = 0, tip = 0, plates = 0, foot, reach, swings = 1, rig = null, jets = null, fast = false, bands = null }) {
  // A siege gun fires as it stands set, its barrel up and run out: that is where its plan has its muzzle.
  const out = gun[2] - tip, guns = muzzles ?? [[0, gun[1] + out * Math.sin(lift), gun[2] - out * Math.cos(lift)]];
  return Object.freeze({ foot, reach, swings, draw, vehicle: true, side, kind, hinge: gun, turnsAt: turns, guns: [...guns, ...(light?.muzzles ?? [])], main: guns.length, abreast, light, fast, laid: LAID[kind], rest: 0, plates, hovers: side === 'compact' && !rig, rig, jets, bands });
}
/** A command crawler, which has `turrets` of its own (crawlers.js) in place of a mount: `boxes` how shots meet it, `parts` what can be shot off it. */
const crawler = (side, { draw, turrets, boxes, parts, ...hull }) => ({ ...vehicle(side, 'crawler', { ...hull, draw: (k) => draw(bench(k)), gun: turrets[0].at, muzzles: turrets.flatMap((t) => t.muzzles) }), main: turrets[0].muzzles.length, laid: turrets[0].pitch, turrets, boxes, parts });
/** What stands on a hull has paints of its own beside the hull's (palettes.js WEAPONS), in slots no vehicle is drawn in. */
export const MOUNT = Object.freeze({ body: 'primer', patch: 'mark', accent: 'iron', vein: 'fibre' });
/** Mount `mount` on hull `hull`, as one drawing. */
const mounted = ({ draw, ...hull }, { hull: _, ...mount }) => ({ ...mount, ...hull, fast: Boolean(hull.light), draw(k) { const b = bench(k); draw(b); b.repainted(MOUNT, () => mount.draw(b)); } });
/**
 * A battle's own form of a kind (`field-<kind>`): the ground war's design, section 7d. `hull`: the hull it stands on there, drawn `size` times as large; its mount (its kind's, or one of its own; `draws`: its drawing, where only that is) `by` times as large and moved `to` ([y, z]), so what of
 * it the fight goes by (its hinge, its muzzles) is moved with it. `long`, `wide`: half its hull's length and width, which who drives behind it goes by, and it itself as it turns where it stands; `boxes`: what shots meet of a long one, the last of them moving with its gun (`moves`: sim/hullboxes.js); `ahead`: how much further on its wall of light stands; `rails`: so
 * many times as long its rockets lie.
 */
function fielded(side, kind, mounts, { hull, size = 1, by, to = [0, 0], mount = mounts[kind], draws = mount.draw, reach, long, wide, boxes = null, moves = null, ahead = 0, rails = 1 }) {
  const at = ([x, y, z]) => [x * by[0], y * by[1] + to[0], z * by[2] + to[1]], on = (z) => z * by[2] + to[1], { light = null } = hull;
  const made = { ...mount, gun: at(mount.gun), turns: on(mount.turns ?? mount.gun[2]), ...(mount.muzzles && { muzzles: mount.muzzles.map(at) }), ...(mount.tip !== undefined && { tip: on(mount.tip) }) };
  const drawn = { draw(k) { const b = bench(k); b.sized([size, size, size], [0, 0], () => hull.draw(b)); b.sized(by, to, () => b.repainted(MOUNT, () => draws(b))); }, foot: hull.foot * size, swings: hull.swings ?? 1, light, fast: Boolean(light), bands: hull.bands.map((v) => v * size) };
  return Object.freeze({ ...vehicle(side, kind, { ...made, ...drawn, reach }), long, wide, boxes, moves, ahead, rails });
}
/** The kind `side`'s army has in a battle for `kind`: its own form of it where there is one. */
export const onField = (side, kind) => (ATTACKERS[`${side} field-${kind}`] ? `field-${kind}` : kind);
const makes = (side, { hulls, mounts, fields }) => [
  ...Object.entries(mounts).map(([kind, mount]) => [`${side} ${kind}`, vehicle(side, kind, mounted(hulls[mount.hull ?? 'light'], mount))]),
  ...Object.entries(fields).map(([kind, form]) => [`${side} field-${kind}`, fielded(side, kind, mounts, form)]),
  [`${side} stalker`, vehicle(side, 'stalker', STALKERS[side])],
  [`${side} bunker`, { ...vehicle(side, 'bunker', { ...BUNKER, draw: (k) => BUNKER.draw(bench(k)) }), hovers: false }],
  [`${side} crawler`, crawler(side, CRAWLERS[side])],
];

export const ATTACKERS = Object.freeze(Object.fromEntries([...makes('hegemony', BREAKERS), ...makes('compact', LANCES)]));
