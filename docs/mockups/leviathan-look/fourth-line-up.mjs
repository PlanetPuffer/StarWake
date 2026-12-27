// The first round's Ray, D1 and the fourth round's side by side at one scale, and the fourth's other reading:
//   npm run round -- docs/mockups/leviathan-look/fourth-line-up.mjs <out>
import { RAY1 } from './d1-ray.js';
import { RAY } from './ray.js';
import { RAY4, SHORT } from './ray4.js';
import { SKY, view } from './shots.js';

export const MODELS = [RAY, RAY1, RAY4, SHORT];
const from = (name, eye, look, fov, turn = {}, state = {}) => ({ ...view([{ name, at: [0, 0, 0], yaw: Math.PI, state, ...turn }], eye, look, fov), fill: 0.9 });
const row = (eye, look, fov, says) => [[RAY.name, 'The first Ray'], [RAY1.name, 'D1'], [RAY4.name, 'Now']].map(([name, title]) => ({ says: says ? title : undefined, shot: from(name, eye, look, fov) }));
export const ROUND = { place: 'space', sky: SKY, pictures: [
  { title: 'At one scale', tall: 330, cells: row([620, 380, 860], [0, 0, 20], 23, true) },
  { tall: 330, cells: row([0, 1150, -39], [0, 0, -40], 32, false) },
  { title: 'The other way to read it: shorter horns, darker paint, as the first had', tall: 400, cells: [{ says: 'Not my pick', shot: from(SHORT.name, [330, 185, 440], [0, 0, 0], 38, {}, { open: 0.1 }) }] },
] };
