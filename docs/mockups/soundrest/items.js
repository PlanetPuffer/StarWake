// What is heard side by side: the menus, messages and abilities as the game has them and baked, and one stretch of play of 15 seconds.
// As ../soundweight/items.js; `node docs/mockups/soundweight/render.mjs <out dir> ... --set soundrest`.
import { HEAVY_OF, PAIRS as WEAPONS } from '../soundweight/items.js';

export { HEAVY_OF };
/** The game has nothing here today: how loud the new one is beside the sound its pair names, dB. */
export const NONE = { menuMove: -7, menuChoose: -2, menuBack: -4, objective: -1 };
export const MINE = {
  menuMove: ['refused'], menuChoose: ['refused'], menuBack: ['refused'], levelUp: ['levelUp', 3], refused: ['refused'], engineStart: ['engineStart'],
  hailCompact: ['hail', 'compact'], hailHegemony: ['hail', 'hegemony'], objective: ['hail', 'compact'], missileWarn: ['missileWarn'], shieldDown: ['shieldDown'],
  nova: ['nova'], flares: ['flares'], cloak: ['cloak'], uncloak: ['uncloak'], phaseblink: ['phaseblink'], starfall: ['starfall'], starfallGo: ['starfallGo'], repair: ['repair'],
};
const guns = ['pulse', 'foeBolt', 'youShield', 'youHull', 'shield', 'hullLight', 'smallBlast'];
export const PAIRS = { ...MINE, ...Object.fromEntries(guns.map((n) => [n, WEAPONS[n]])) };
/** Seconds a sound is heard for, where it is over 2.6. */
export const LONG = { engineStart: 4.2, repair: 4.2, nova: 3.8, starfallGo: 3.8 };
const run = (n, from, gap, name, place) => Array.from({ length: n }, (_, i) => [+(from + i * gap).toFixed(4), name, place]);

/** As in ../soundweight; the last is how loud it is on the film, LUFS, where that is not -17. */
export const SAMPLES = [
  ['menu', 'MENU: MOVE, CHOOSE, BACK', 0.5, 2, [...run(4, 0, 0.13, 'menuMove'), [0.75, 'menuChoose'], [1.3, 'menuBack']], -23],
  ['levelUp', 'BUY AN UPGRADE', 1.3, 0.9, [[0, 'levelUp']], -20],
  ['refused', 'CANNOT AFFORD', 0.6, 0.6, [[0, 'refused']], -21],
  ['launch', 'LAUNCH', 3, 4, [[0, 'engineStart']]],
  ['hailCompact', 'A HAIL: THE COMPACT', 0.9, 1, [[0, 'hailCompact']], -20],
  ['hailHegemony', 'A HAIL: THE HEGEMONY', 0.9, 1, [[0, 'hailHegemony']], -20],
  ['objective', 'A NEW OBJECTIVE', 0.5, 0.9, [[0, 'objective']], -20],
  ['missileWarn', 'MISSILE WARNING', 1.6, 1.6, [...run(4, 0, 0.22, 'missileWarn'), ...run(7, 0.88, 0.09, 'missileWarn')]],
  ['shieldDown', 'YOUR SHIELD IS DOWN', 0.7, 0.9, [[0, 'shieldDown']]],
  ['cloak', 'CLOAK: ON, OFF', 2.2, 2.9, [[0, 'cloak'], [1.45, 'uncloak']]],
  ['phaseblink', 'PHASE BLINK', 0.8, 1.5, [[0, 'phaseblink']]],
  ['flares', 'FLARES', 1, 1.8, [[0, 'flares']]],
  ['nova', 'NOVA', 1, 3, [[0, 'nova']]],
  ['starfall', 'STARFALL', 2.6, 4.2, [[0, 'starfall'], [1.5, 'starfallGo']]],
  ['repair', 'REPAIR', 3.1, 3.8, [[0, 'repair']]],
];

const at = (near, side) => ({ near, side, theirs: true });
/** Everything else makes room for a warning, as the design's section 4 has it. */
export const GIVES_WAY = true;
export const FIGHT_TITLE = 'THE SAME STRETCH OF PLAY';
export const FIGHT = [
  [0.2, 'menuMove'], [0.36, 'menuMove'], [0.6, 'menuChoose'], [0.95, 'engineStart'], [3.5, 'hailHegemony'], [4.5, 'objective'],
  ...run(9, 5.2, 0.1, 'pulse'), [5.45, 'shield', at(0.6, 0.1)], [5.75, 'shield', at(0.6, 0.15)], ...run(5, 5.5, 0.22, 'foeBolt', at(0.5, -0.6)), [6.3, 'youShield'],
  ...run(5, 6.7, 0.22, 'missileWarn'), ...run(7, 7.8, 0.09, 'missileWarn'), ...run(9, 6.75, 0.1, 'pulse'), ...run(4, 6.9, 0.3, 'foeBolt', at(0.5, 0.5)), [6.95, 'hullLight', at(0.6, 0.1)], [7.35, 'hullLight', at(0.6, 0.1)],
  [8.1, 'flares'], ...run(3, 8.9, 0.16, 'foeBolt', at(0.7, 0.2)), [9.1, 'youShield'], [9.35, 'shieldDown'], [9.8, 'youHull'],
  [10.3, 'nova'], [10.5, 'smallBlast', at(0.7, -0.4)], [10.7, 'smallBlast', at(0.5, 0.6)], [11.9, 'repair'],
].sort((a, b) => a[0] - b[0]);
export const FIGHT_LONG = 15.5;
/** The warnings in it, [name, from, until]. */
export const WARNED = [['missileWarn', 6.65, 7.75], ['missileWarn urgent', 7.75, 8.45], ['shieldDown', 9.3, 9.75]];
