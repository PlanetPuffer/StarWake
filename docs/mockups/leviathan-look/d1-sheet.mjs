// The sheet of D1: npm run round -- docs/mockups/leviathan-look/d1-sheet.mjs <out folder>
import { RAY1 } from './d1-ray.js';
import { ARMED, MODELS1, WIDE, breach, drill, noose, tail, wingCut, wrap } from './d1-scenes.js';
import { FX } from './fx.js';
import { attacks, beside, cell, near, seat } from './look3.js';
import { SKY } from './shots.js';

const N = RAY1.name;
export const MODELS = [...MODELS1, FX];
export const ROUND = { place: 'space', sky: SKY, pictures: [
  { title: 'D1. The Ray: its two horns are its only arms', tall: 470, cells: [cell('Beside your ship', beside(N, [0.72, 0.4, 1], 520, { ...ARMED, flap: 0.1 }, [62, -52], { look: [10, 0, 30] }))] },
  { title: 'From your seat', tall: 275, cells: [cell('300 off', seat(N, 300, { open: 0.5, bend: 0.3 }, { roll: -0.6, pitch: -0.15, yaw: Math.PI + 0.5 })), cell('800 off', seat(N, 800, {}, { roll: -0.8, pitch: -0.2, yaw: Math.PI + 0.6 }))] },
  { title: 'Shut: long, low and wide', tall: 225, cells: [cell('Front', near(N, [0, 0.14, 1], 500)), cell('Side', near(N, [0.02, 0.16, 1], 470, {}, { yaw: Math.PI / 2 })), cell('Above', near(N, [0, 1, 0.3], 980, {}, { yaw: Math.PI / 2 }))] },
  { title: 'Its horns open, level with its wings', tall: 300, cells: [cell('Wide', near(N, [0.35, 0.95, 0.9], 600, WIDE)), cell('Its belly: nothing under it', near(N, [0.4, -0.85, 1], 560, { ...ARMED, lift: 0.3 }))] },
  { title: 'Hurt', tall: 285, cells: [cell('A wing tip and a horn gone: it turns wide', near(N, [0.6, 0.5, 1], 480, { hurt: 0.95, lost: ['outR', 'foreL'], openR: 0.6, heat: 0.4 }, { roll: 0.2 })), cell('Both horns and its tail gone', near(N, [0.6, 0.75, 1], 520, { hurt: 0.95, lost: ['hornR', 'foreR', 'hornL', 'foreL', 'tail2', 'spear'], heat: 0.5 }, { roll: -0.25 }))] },
  ...attacks([['The drill: its fire turns as it rolls', drill, 2.75], ['The wing cut: steep, go round it', wingCut, 3.75], ['The noose: a line round you, pulled tight', noose, 3.25], ['The breach: up from under you', breach, 2.12], ['The tail: its head breaks off and hunts', tail, 1.95], ['Its great move: it shuts round you, going by', wrap, 2.3]]),
] };
