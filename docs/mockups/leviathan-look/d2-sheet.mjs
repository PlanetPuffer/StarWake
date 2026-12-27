// The sheet of D2: npm run round -- docs/mockups/leviathan-look/d2-sheet.mjs <out folder>
import { RAY2B } from './d2-ray.js';
import { MODELS2, REACH, SPREAD, backCut, longCut, reap, shears, theCross, thrownBlade } from './d2-scenes.js';
import { FX } from './fx.js';
import { attacks, beside, cell, near, seat } from './look3.js';
import { SKY } from './shots.js';

const N = RAY2B.name;
export const MODELS = [...MODELS2, FX];
export const ROUND = { place: 'space', sky: SKY, pictures: [
  { title: 'D2. The Ray: the front edges of its wings are its arms', tall: 470, cells: [cell('Beside your ship, one blade out', beside(N, [0.6, 0.42, 1], 580, { openR: 0.1, openL: REACH }, [-70, -56], { look: [20, -10, 60] }))] },
  { title: 'From your seat', tall: 275, cells: [cell('300 off', seat(N, 300, { open: 0.55 }, { roll: -0.6, pitch: -0.15, yaw: Math.PI + 0.5 })), cell('800 off', seat(N, 800, {}, { roll: -0.8, pitch: -0.2, yaw: Math.PI + 0.6 }))] },
  { title: 'Shut: nothing shows but a seam', tall: 225, cells: [cell('Front', near(N, [0, 0.14, 1], 540)), cell('Side', near(N, [0.02, 0.16, 1], 420, {}, { yaw: Math.PI / 2 })), cell('Above', near(N, [0, 1, 0.3], 1060, {}, { yaw: Math.PI / 2 }))] },
  { title: 'Its blades open', tall: 300, cells: [cell('Out to the sides', near(N, [0.35, 0.95, 0.9], 660, { open: SPREAD })), cell('Closing', near(N, [0.5, 0.5, 1], 640, { open: 0.85, heat: 0.7 }))] },
  { title: 'Hurt', tall: 285, cells: [cell('A blade gone: it cuts from one side only', near(N, [0.6, 0.5, 1], 520, { hurt: 0.95, lost: ['bladeR'], openL: 0.55, heat: 0.4 }, { roll: 0.2 })), cell('Both blades and a wing tip gone', near(N, [0.6, 0.75, 1], 540, { hurt: 0.95, lost: ['bladeR', 'bladeL', 'outR'], heat: 0.5 }, { roll: -0.25 }))] },
  ...attacks([['The long cut: a line that splits open', longCut, 2.85], ['The thrown blade: round you, and home', thrownBlade, 2.1], ['The cross: your own fire, flung back', theCross, 2.85], ['The reap: a blade swung as it goes by', reap, 1.75], ['The heel: its wake shuts on who follows', backCut, 2.1], ['Its great move: the shears', shears, 2.3]]),
] };
