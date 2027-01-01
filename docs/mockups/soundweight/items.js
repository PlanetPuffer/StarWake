// What is heard side by side: each sound as the game has it (`was`: its name in src/audio/sounds.js and its arguments) and the baked
// one in its place, the twelve samples, and one fight of 20 seconds.
export const PAIRS = {
  pulse: ['blaster', 0], scatter: ['scatter', 0], rail: ['rail', 0], needle: ['needle', 0], launch: ['seeker', 0], passing: ['closeCall'],
  missileHit: ['explosion', 7], shield: ['hit', 'shield'], hullLight: ['hit', 'light'], hullHeavy: ['hit', 'light', 'strong'], youHull: ['hitYou', false],
  youShield: ['hitYou', true], smallBlast: ['explosion', 4], bigBlast: ['explosion', 40], greatCharge: ['rogueGreat', 2], greatShot: ['rogueGreatFires'],
  boom: ['explosion', 30], foeBolt: ['foe', 'energy'], foeSlug: ['foe', 'kinetic'],
};
/** Where the baked sound has another name. */
export const HEAVY_OF = { youShield: 'shield' };
const run = (n, from, gap, name, place) => Array.from({ length: n }, (_, i) => [+(from + i * gap).toFixed(4), name, place]);

/** [id, its title on the film, seconds of the old, seconds of the new, its events]. */
export const SAMPLES = [
  ['pulse', 'PULSE GUN', 1.5, 1.8, [[0, 'pulse'], ...run(8, 0.5, 0.1, 'pulse')]],
  ['scatter', 'SCATTER CANNON', 0.8, 1.3, [[0, 'scatter']]],
  ['rail', 'RAIL GUN', 0.9, 1.7, [[0, 'rail']]],
  ['needle', 'NEEDLE STREAM', 1, 1.3, run(15, 0, 0.06, 'needle')],
  ['missile', 'MISSILE: LAUNCH, PASSING', 2.1, 2.6, [[0, 'launch'], [1.15, 'passing']]],
  ['missileHit', 'MISSILE HIT', 1, 1.7, [[0, 'missileHit']]],
  ['shield', 'HIT ON A SHIELD', 0.8, 1, [[0, 'shield'], [0.3, 'shield']]],
  ['hull', 'HIT ON A HULL: LIGHT, HEAVY', 1.1, 1.6, [[0, 'hullLight'], [0.15, 'hullLight'], [0.3, 'hullLight'], [0.7, 'hullHeavy']]],
  ['youHull', 'YOU ARE HIT', 0.8, 1.2, [[0, 'youHull']]],
  ['smallBlast', 'SMALL SHIP EXPLODES', 1, 1.7, [[0, 'smallBlast']]],
  ['bigBlast', 'LARGE SHIP EXPLODES', 2.5, 3.6, [[0, 'bigBlast']]],
  ['great', "A BOSS'S GREAT GUN", 4.6, 5.2, [[0, 'greatCharge'], [2, 'greatShot'], [2.95, 'boom']]],
];

const at = (near, side) => ({ near, side, theirs: true });
/** The fight: your guns, two wings of foes and a boss. `missileWarn` and `tell` are the game's own in both. */
export const FIGHT = [
  ...run(9, 0.3, 0.1, 'pulse'), [0.62, 'shield', at(0.6, 0.1)], [0.82, 'shield', at(0.6, 0.1)], [1.02, 'shield', at(0.6, 0.15)], [1.2, 'hullLight', at(0.6, 0.15)],
  ...run(4, 0.9, 0.22, 'foeBolt', at(0.5, -0.7)), [1.75, 'youShield'],
  ...run(8, 2, 0.1, 'pulse'), [2.3, 'hullLight', at(0.6, 0.2)], [2.5, 'hullLight', at(0.6, 0.2)], [2.7, 'hullLight', at(0.6, 0.2)], [2.85, 'smallBlast', at(0.65, 0.2)],
  ...run(6, 3, 0.14, 'foeSlug', at(0.45, 0.8)), [3.5, 'youShield'], [3.75, 'youHull'],
  [4.4, 'scatter'], [4.5, 'hullHeavy', at(0.85, -0.1)], [5.1, 'scatter'], [5.2, 'smallBlast', at(0.9, -0.1)],
  [6, 'launch'], [6.1, 'launch'], ...run(3, 6.2, 0.25, 'foeBolt', at(0.4, 0.5)), [7.5, 'missileHit', at(0.55, 0.4)], [7.72, 'missileHit', at(0.5, 0.45)],
  ...run(6, 8, 0.22, 'missileWarn'), ...run(7, 9.35, 0.09, 'missileWarn', true), ...run(20, 8.1, 0.06, 'needle'), ...run(3, 8.3, 0.3, 'foeBolt', at(0.5, -0.4)), [9.8, 'passing', { near: 0.95, side: -0.5 }],
  [10.5, 'rail'], [10.62, 'hullHeavy', at(0.7, 0)], [10.8, 'smallBlast', at(0.6, 0.05)],
  [11.4, 'tell', 1.4], ...run(9, 11.5, 0.1, 'pulse'), ...run(5, 11.6, 0.14, 'foeSlug', at(0.5, 0.7)), [11.9, 'hullLight', at(0.6, -0.2)], [12.1, 'hullLight', at(0.6, -0.2)], [12.8, 'youHull'],
  [13.4, 'greatCharge', at(0.9, 0)], ...run(8, 13.6, 0.1, 'pulse'), [14, 'shield', at(0.7, 0)], [14.3, 'shield', at(0.7, 0)], [14.7, 'rail'], [14.82, 'hullHeavy', at(0.7, 0)],
  [15.4, 'greatShot', at(0.9, 0)], [16.3, 'boom', at(0.8, -0.2)], [16.35, 'youHull'],
  [17, 'launch'], [17.6, 'missileHit', at(0.7, 0)], [17.9, 'bigBlast', at(0.9, 0)],
].sort((a, b) => a[0] - b[0]);
export const FIGHT_LONG = 20.5;
