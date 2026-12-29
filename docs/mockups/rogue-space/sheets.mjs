// What is on the two sheets: rows of [label, picture] (main.js `shot`; `film`: a moment of the film; `file`: a picture kept here, of the round before).
const space = (o) => ({ place: 'space', light: 'world', t: 6, ...o });
const SEAT = { at: [0, 20, 690], to: [0, 10, 0] }, AFAR = { at: [760, 430, 1050], to: [0, -40, -560] }, THICK = { at: [40, 14, -920], to: [110, 24, -1200] };
export const SHEETS = {
  'rogue-space': { title: 'Rogue space B, filled up: 1 a little, 2 clearly (my pick)', rows: [
    [['Before, from your seat', { file: 'before-seat.jpg' }]], [['1. A little fuller', space({ full: 1, ...SEAT })]], [['2. Clearly fuller (my pick): each wreck is one ship, lying in line', space({ full: 2, ...SEAT })]],
    [['Before, from afar', { file: 'before-afar.jpg' }], ['1, from afar', space({ full: 1, ...AFAR })]], [['2, from afar: four ships in pieces, open lanes between', space({ full: 2, ...AFAR })]],
    [['Before, a thick place', { file: 'before-thick.jpg' }], ['1, a thick place', space({ full: 1, ...THICK })]], [['2, a thick place: you fly through its rings', space({ full: 2, ...THICK })]],
    [['Cutting a ship apart', space({ t: 4.6, at: [-215, 88, 176], to: [-345, 82, -20], roll: 0.1 })], ['A crane loading a hauler', space({ t: 6.2, at: [60, 60, -330], to: [300, 16, -520], roll: -0.1 })]],
    [['Two tugs hauling a ring of hull', space({ t: 9, at: [-190, 150, -660], to: [-30, 152, -880], roll: 0.1 })], ['Shoot at a crew and it fights back', { film: 12.95 }]],
  ] },
  'breaking-shore': { title: 'The Breaking Shore at sunrise (C, finished)', rows: [
    [['Coming in over the row of hulls', { light: 'early', at: [545, 330, 1620], to: [60, 40, 500] }]], [['Against the sun: hulls, cranes and cutters', { light: 'early', t: 4, at: [-420, 190, 470], to: [60, 120, -60] }]],
    [['Cutters at work on the open hull', { light: 'early', t: 4, at: [250, 130, 420], to: [70, 120, 170] }], ['Inside it, the sun coming in', { light: 'early', at: [40, 84, 190], to: [37, 88, 0] }]],
    [['Rogues coming at you', { film: 25.1 }], ['After them, into the sun', { film: 39.6 }]], [['The row in the first light, the moon still up', { film: 46.6 }]],
  ] },
};
