// What is on the two sheets: rows of [label, picture] (main.js `shot`, or `film`: a moment of the film).
const HIGH = { at: [545, 330, 1620], to: [60, 40, 500] }, WATER = { at: [640, 46, 560], to: [60, 70, -120] }, INSIDE = { at: [40, 84, 190], to: [37, 88, 0] };
const three = (letter, name, light, t) => [[[`${letter}. ${name}`, { light, t: t[0], ...HIGH }]], [[`${letter}, the row of hulls from the water`, { light, t: t[1], ...WATER }], [`${letter}, inside the cut hull`, { light, t: t[2], ...INSIDE }]]];
const WAY_IN = { place: 'space', t: 6, at: [0, 20, 690], to: [0, 10, 0] }, DRIFT = { place: 'space', at: [10, 10, -950], to: [110, 24, -1200] };
export const SHEETS = {
  'breaking-shore': { title: 'The Breaking Shore: three lights to pick from', rows: [
    ...three('A', 'A clear bright morning', 'morning', [3, 3, 3]), ...three('B', 'A fresh windy day, cloud shadows going over (my pick)', 'windy', [3, 3, 60]), ...three('C', 'Just after sunrise: rose and lilac, the moon still up', 'early', [3, 3, 3]),
    [['Night, the same for all three: clear, stars, warm lamps', { light: 'night', at: [-160, 150, 980], to: [-330, 70, 440] }]],
  ] },
  'rogue-space': { title: 'Rogue space: wide open room, two skies to pick from', rows: [
    [['A. Deep blue and teal', { light: 'teal', ...WAY_IN }]], [["B. Over the Breaking Shore's own world (my pick)", { light: 'world', ...WAY_IN }]],
    [['A, in a thick drift', { light: 'teal', ...DRIFT }], ['B, in a thick drift', { light: 'world', ...DRIFT }]],
    [['Two of them cutting a hull', { place: 'space', light: 'world', t: 4, at: [122, 30, -22], to: [206, 0, -108], roll: -0.1 }], ['Two of them hauling a piece on lines', { place: 'space', light: 'world', t: 8, at: [-60, 92, -330], to: [-70, 124, -500], roll: 0.1 }]],
    [['One welding a plate on to a bow', { place: 'space', light: 'teal', t: 4, at: [-20, 52, 322], to: [-136, 40, 262], roll: 0.1 }], ['A ship half stripped, a crane on its back', { place: 'space', light: 'teal', t: 4, at: [-70, 40, -540], to: [-215, 0, -770], roll: 0.15 }]],
  ] },
};
