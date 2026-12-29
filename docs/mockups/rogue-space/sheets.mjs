// What is on the two sheets: rows of [label, picture] (main.js `shot`, or `film`: a moment of the film).
const from = { at: [0, 0, 620], to: [0, 0, 0] };
export const SHEETS = {
  'rogue-space': { title: 'Rogue space: what is left when everything has been cut up', rows: [
    [['A. Thin: a few big pieces, wide open room', { place: 'thin', ...from }]],
    [['B. Thick: drifts to weave and hide in, lanes between', { place: 'thick', ...from }]],
    [['A, among the pieces', { place: 'thin', at: [-60, -20, 240], to: [-215, -30, 40], roll: -0.35 }], ['B, among the pieces', { place: 'thick', at: [-60, -20, 240], to: [-215, -30, 40], roll: -0.35 }]],
    [['A rogue ship at work, cutting a hull', { place: 'thin', at: [158, 38, 6], to: [214, 10, -92], roll: 0.1 }], ['They come out from behind the pieces (rough)', { place: 'thick', at: [60, -16, 210], to: [190, 10, -130], roll: -0.3, foes: true }]],
  ] },
  'breaking-shore': { title: 'The Breaking Shore: where ships are brought down and cut up', rows: [
    [['Dusk, coming down through the smoke', { at: [560, 330, 1720], to: [120, 40, 700] }], ['Night, from high up', { night: 1, at: [-345, 306, -570], to: [-120, 170, -140] }]],
    [['Along the shore, past ships run aground', { film: 10.6 }], ['In through a hull, the slums on its walls', { film: 13.9 }]],
    [['The same hull by night', { night: 1, at: [40, 84, 190], to: [37, 88, 0] }], ['Out of its broken side, over the sea', { film: 16.7 }]],
    [['A fight among the ribs', { film: 24.2 }], ['Slag, torches and chimneys', { night: 1, at: [-250, 92, 420], to: [-470, 40, 60], roll: 0.2 }]],
  ] },
};
