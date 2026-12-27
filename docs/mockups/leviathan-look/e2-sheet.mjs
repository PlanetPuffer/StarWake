// The sheet of E2: npm run round -- docs/mockups/leviathan-look/e2-sheet.mjs <out folder>
import { CRUSH, KRAKEN3, LONG } from './e2-kraken.js';
import { MODELS3, clap, ink, reach, theClosing, thrownHand, wheel } from './e2-scenes.js';
import { FX } from './fx.js';
import { attacks, beside, cell, near, seat } from './look3.js';
import { SKY } from './shots.js';

const N = KRAKEN3.name, E = (crush, long, more) => ({ crush: CRUSH[crush], long: LONG[long], ...more }), AFT = { yaw: 0 };
export const MODELS = [...MODELS3, FX];
export const ROUND = { place: 'space', sky: SKY, pictures: [
  { title: 'E2. The Kraken: two great hands, two long arms', tall: 470, cells: [cell('Beside your ship, its arms to you', beside(N, [0.62, 0.32, 1], 600, E('ready', 'ready', { heat: 0.6 }), [96, -62], { ...AFT, look: [10, 0, 70] }, 0.42))] },
  { title: 'From your seat', tall: 275, cells: [cell('300 off its hull', seat(N, 340, E('ready', 'ready', { heat: 0.6 }), { roll: 0.3, yaw: 0.35 })), cell('800 off, swimming', seat(N, 800, {}, { roll: -0.7, pitch: -0.2, yaw: Math.PI + 0.7 }))] },
  { title: 'Shut, as it swims', tall: 225, cells: [cell('Front', near(N, [0.25, 0.25, 1], 460)), cell('Side', near(N, [0.02, 0.12, 1], 520, {}, { yaw: Math.PI / 2, look: [40, 0, 0] })), cell('Above', near(N, [0, 1, 0.3], 700, {}, { yaw: Math.PI / 2, look: [40, 0, 0] }))] },
  { title: 'Its arms open', tall: 300, cells: [cell('Wide', near(N, [0.2, 0.12, 1], 620, E('wide', 'wide', { heat: 0.8 }), { ...AFT, roll: 0.4, look: [0, 0, 80] })), cell('Closing', near(N, [0.8, 0.3, 1], 520, E('hug', 'hug', { heat: 0.8 }), { ...AFT, look: [0, 0, 110] }))] },
  { title: 'Hurt', tall: 285, cells: [cell('A hand and a long arm gone', near(N, [0.7, 0.35, 1], 500, E('ready', 'ready', { hurt: 0.95, lost: ['handR', 'longB', 'tipB'], heat: 0.5 }), { ...AFT, roll: 0.2, look: [0, 0, 70] })), cell('No arms: its jet and its weight', near(N, [0.8, 0.4, 1], 440, { hurt: 0.95, lost: ['armR', 'armL', 'handR', 'handL', 'longT', 'tipT', 'longB', 'tipB'], heat: 0.5 }, { roll: -0.25 }))] },
  ...attacks([['The clap: a ring of force, flat', clap, 2.35], ['The wheel: go through between its arms', wheel, 2.3], ['The thrown hand: it hunts you', thrownHand, 3.35], ['The long reach: back from behind you', reach, 2.3], ['The ink: your fire sets it alight', ink, 2.7], ['Its great move: the closing', theClosing, 2.45]]),
] };
