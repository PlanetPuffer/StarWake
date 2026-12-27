// The sheet of the fourth round's Ray: npm run round -- docs/mockups/leviathan-look/ray4-sheet.mjs <out folder>
import { FX } from './fx.js';
import { attacks, beside, cell, near, seat } from './look3.js';
import { MODELS4, READY, WIDE, cross, drill, ripple, shears, tail, whip } from './ray4-scenes.js';
import { RAY4 } from './ray4.js';
import { SKY } from './shots.js';

const N = RAY4.name, low = (scene, by = 48) => (t) => { const s = scene(t); return { ...s, look: s.look.map((v, i) => v - (i === 1 ? by : 0)) }; }; // (a wide picture shows less above and below than the screen: turned down to keep your ship in it)
export const MODELS = [...MODELS4, FX];
export const ROUND = { place: 'space', sky: SKY, pictures: [
  { title: 'The Ray: the first one, carried further', tall: 500, cells: [cell('Beside your ship', beside(N, [0.75, 0.42, 1], 430, { open: 0.2, flap: 0.3 }, [74, -38], { look: [6, -12, 6] }))] },
  { title: 'From your seat', tall: 275, cells: [cell('300 off', seat(N, 300, { open: 0.3, bend: 0.3 }, { roll: -0.6, pitch: -0.15, yaw: Math.PI + 0.5 })), cell('800 off', seat(N, 800, {}, { roll: -0.8, pitch: -0.2, yaw: Math.PI + 0.6 }))] },
  { tall: 225, cells: [cell('Front', near(N, [0, 0.14, 1], 400)), cell('Side', near(N, [0.02, 0.16, 1], 560, {}, { yaw: Math.PI / 2, look: [40, 0, 0] })), cell('Above', near(N, [0, 1, 0.3], 820, {}, { yaw: Math.PI / 2, look: [50, 0, 0] }))] },
  { title: 'What moves', tall: 300, cells: [cell('Its horns open', near(N, [0.4, 0.75, 1], 440, { ...WIDE, flap: 0.1 }, { look: [0, 0, 40] })), cell('Its tail comes over its back', near(N, [0.9, 0.35, 1], 440, { cock: 1, spread: 1, flap: 0, lift: 0.3, heat: 0.4 }, { look: [0, 30, 0] }))] },
  { title: 'Hurt', tall: 285, cells: [cell('A horn and an outer wing gone', near(N, [0.7, 0.5, 1], 400, { ...READY, hurt: 0.9, lost: ['foreL', 'midR', 'tipR'], heat: 0.4 }, { roll: 0.15 })), cell('Both horns and its tail gone', near(N, [0.6, 0.7, 1], 400, { hurt: 0.95, lost: ['hornR', 'foreR', 'hornL', 'foreL', 'tail2', 'tail3', 'head', 'finT', 'finR', 'finL', 'tipL'], heat: 0.5 }, { roll: -0.25 }))] },
  ...attacks([['The ripple: one gun stays dark, go there', low(ripple, 20), 3.75], ['The drill: it rolls as it fires', low(drill, 10), 2.4], ['The tail: a beam at whoever is behind', low(tail), 1.95], ['The whip: over its back, and it weaves', low(whip, 24), 3.25], ['The cross: two walls, slip through a hole', low(cross, 30), 2.4], ['The shears: a beam from each horn, closing', low(shears), 2.55]], 295),
] };
