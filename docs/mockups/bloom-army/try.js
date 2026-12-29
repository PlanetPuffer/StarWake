// What is being drawn, in tiles, to look at: the flyers.  npm run round -- docs/mockups/bloom-army/try.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { BELLS } from './bells.js';
import { SKY } from './sky.js';
const GUNBOAT = 'gunboat hegemony', H = 115, up = ([x, y, z]) => [x, y + H, z];
export const MODELS = [...BELLS, ...SKY, ...ALL.filter((m) => m.name === GUNBOAT)];
const one = (id, label, eye, state = {}) => ({ label, things: [{ model: id, at: [0, H, 0], state }, { model: 'your ship', at: up([-20, -9, -14]), yaw: 0.4, scale: 1.25, state: { burn: 10 } }], eye: up(eye), look: up([0, 0, 0]), fov: 38 });
const row = (id, b) => ({ height: 330, shots: [one(id, id, [-36, 12, -46]), one(id, 'side', [58, 5, 0]), one(id, 'behind', [28, 18, 48]), one(id, 'at work', [-36, 12, -46], b)] });
export const ROUND = { place: 'space', wide: 1900, rows: [row('shutter', { open: 1 }), row('striker', { draw: 1, charge: 0.8 }), row('gunner', { aim: [-40, -10, -60], kick: [1, 0, 0], charge: 0.4 })] };
if (typeof process !== 'undefined') for (const b of SKY) console.log(b.name, JSON.stringify(b.cost()));
