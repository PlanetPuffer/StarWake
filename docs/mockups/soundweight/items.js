// What is heard side by side: each sound as the game has it (its name in src/audio/sounds.js and its arguments) and the baked
// one in its place, every gun of yours for the film, and one fight of 20 seconds.
export const PAIRS = {
  pulse: ['blaster', 0], scatter: ['scatter', 0], rail: ['rail', 0], needle: ['needle', 0], launch: ['seeker', 0], passing: ['closeCall'],
  missileHit: ['explosion', 7], shield: ['hit', 'shield'], hullLight: ['hit', 'light'], hullHeavy: ['hit', 'light', 'strong'], youHull: ['hitYou', false],
  youShield: ['hitYou', true], smallBlast: ['explosion', 4], bigBlast: ['explosion', 40], greatCharge: ['rogueGreat', 2], greatShot: ['rogueGreatFires'],
  boom: ['explosion', 30], foeBolt: ['foe', 'energy'], foeSlug: ['foe', 'kinetic'],
};
/** Where the baked sound has another name. */
export const HEAVY_OF = { youShield: 'shield' };
const run = (n, from, gap, name, place) => Array.from({ length: n }, (_, i) => [+(from + i * gap).toFixed(4), name, place]);

/** The film: every sound of yours the game bakes (src/audio/baked/users.js) as [name, its title, the seconds at which it is fired]. */
const again = (n, gap) => Array.from({ length: n }, (_, i) => +(i * gap).toFixed(4));
export const GUNS = [
  ['blaster', 'PULSE GUN', [0, ...again(8, 0.1).map((t) => t + 0.5)]], ['turretShot', 'TURRET', again(3, 0.4)], ['twinShot', 'TWIN GUNS', again(4, 0.25)],
  ['scatter', 'SCATTER CANNON', again(2, 0.6)], ['rail', 'RAIL GUN', [0]], ['needle', 'NEEDLE STREAM', again(15, 0.06)], ['spray', 'SPRAY', again(8, 0.12)],
  ['seeker', 'SEEKER MISSILE', [0]], ['penetrator', 'PENETRATOR', [0]], ['swarm', 'SWARM', [0]], ['pod', 'MISSILE POD', [0]],
  ['massdriver', 'MASS DRIVER', again(3, 0.35)], ['ricochetFire', 'RICOCHET', again(3, 0.35)], ['flak', 'FLAK CANNON', again(2, 0.7)], ['stolenShot', 'STOLEN GUN', again(4, 0.18)],
  ['mortar', 'MORTAR', [0]], ['mortarstrike', 'MORTAR STRIKE', [0]], ['beam', 'LANCE', [0]], ['beamsurge', 'BEAM SURGE', [0]],
  ['arc', 'ARC GUN', again(3, 0.4)], ['arcburst', 'ARC BURST', [0]], ['emp', 'EMP', [0]], ['acidspit', 'ACID SPIT', [0]], ['tendril', 'TENDRIL', again(3, 0.35)],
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
export const FIGHT_LONG = 20;
