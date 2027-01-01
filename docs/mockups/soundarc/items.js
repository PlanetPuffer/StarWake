// What the film plays: each electric sound as it is used, and one fight of 10 seconds with all three in it.
const run = (n, from, gap, name, arg) => Array.from({ length: n }, (_, i) => [+(from + i * gap).toFixed(4), name, arg]);
const at = (near, side) => ({ near, side, theirs: true });

/** `[id, title, [seconds, the weapon's level 0 to 1]]`: the arc gun at its own six shots a second, and at eight, as its strongest fires. */
export const SHOWN = [
  ['arc', 'ARC GUN', [...Array.from({ length: 6 }, (_, i) => [i / 6, 0]), ...Array.from({ length: 6 }, (_, i) => [1.55 + i / 8, 1])]],
  ['arcburst', 'ARC BURST', [[0, 0], [1.7, 0]]],
  ['emp', 'EMP', [[0, 0], [2.5, 1]]],
];

/** Everything but the three is the game's own of today, in every way. */
export const FIGHT = [
  ...run(9, 0.2, 1 / 7, 'arc', 0.5), [0.5, 'shield', at(0.6, 0.1)], [0.9, 'shield', at(0.6, 0.15)], [1.25, 'hullLight', at(0.6, 0.15)], ...run(4, 0.6, 0.22, 'foeBolt', at(0.5, -0.7)), [1.6, 'youShield'],
  ...run(7, 2, 1 / 7, 'arc', 0.5), [2.35, 'hullLight', at(0.6, 0.2)], [2.75, 'smallBlast', at(0.65, 0.2)], ...run(5, 2.5, 0.14, 'foeSlug', at(0.45, 0.8)),
  [3.6, 'arcburst'], [3.65, 'hullHeavy', at(0.7, -0.3)], [3.95, 'smallBlast', at(0.7, -0.3)],
  ...run(5, 4.6, 0.2, 'missileWarn'), ...run(8, 4.7, 1 / 7, 'arc', 0.5), [5.3, 'hullLight', at(0.6, 0)], [5.7, 'passing', { near: 0.95, side: -0.5 }], ...run(4, 5.5, 0.2, 'foeBolt', at(0.5, 0.4)),
  [6.4, 'emp', 0.5],
  ...run(8, 8.1, 1 / 7, 'arc', 0.5), [8.5, 'hullLight', at(0.6, 0.1)], [8.9, 'hullHeavy', at(0.7, 0.1)], [9.15, 'missileHit', at(0.7, 0.1)],
].sort((a, b) => a[0] - b[0]);
export const FIGHT_LONG = 10.4;
