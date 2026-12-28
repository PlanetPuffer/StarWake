// The sky fortress, three looks side by side: `npm run round -- docs/mockups/sky-fortress/sheet.js <out>`.
import { MODELS, STATES, glow, yours } from './models.js';

export { MODELS };
const LOOKS = [{ id: 'blades', says: 'A. Flies on four fans' }, { id: 'fire', says: 'B. Hangs on six jets' }, { id: 'gas', says: 'C. Floats on six gas cells' }];
/** One look at `up` in `place`, from `eye` (off its middle), with what else is there. */
const seen = (id, how, place, up, eye, { label, look = [0, 0, 0], fov = 40, turn = {}, more = [], says } = {}) => {
  const state = STATES[how](id);
  return { label: says ?? label, place, things: [{ model: id, at: [0, up, 0], state, ...turn }, ...more], eye: [eye[0], up + eye[1], eye[2]], look: [look[0], up + look[1], look[2]], fov, lights: glow(id, state) };
};
const LIST = { blades: { roll: -0.3, pitch: 0.06 }, fire: { roll: -0.3, pitch: 0.05 }, gas: { roll: -0.12, pitch: 0.2 } };
const HURT = { blades: [330, 75, -210], fire: [330, -30, -240], gas: [390, 70, -170] };
const TURN = { fire: { yaw: 0.42 } }; // (its prow toward you, not a fin)
const NEAR = { blades: [-225, 105, -300], fire: [-215, 60, -330], gas: [-300, 80, -330] };
export const ROUND = {
  place: 'space',
  rows: [
    { height: 440, shots: LOOKS.map(({ id, says }) => seen(id, 'whole', 'gas', 260, NEAR[id], { says, fov: 46, turn: TURN[id], look: [0, id === 'fire' ? -10 : 0, 0] })) },
    { title: 'From the side, at one scale', height: 330, shots: LOOKS.map(({ id }) => seen(id, 'whole', 'gas', 260, [-620, 0, 0], { says: '', fov: 34 })) },
    { title: 'Broken: it lists, and its core hangs bare', height: 440, shots: LOOKS.map(({ id }) => seen(id, 'broken', 'lava', 260, HURT[id], { says: { blades: 'Two fans shot out', fire: 'Three jets shot off', gas: 'Three cells burnt out' }[id], fov: 46, turn: LIST[id] })) },
    { title: 'Over a city, from behind your ship', height: 440, shots: LOOKS.map(({ id }) => { const eye = [-215, 85, -300], look = [0, -32, 0], up = 215; return seen(id, 'working', 'city', up, eye, { says: '', fov: 60, look, turn: TURN[id], more: [yours([eye[0], up + eye[1], eye[2]], [0, up + look[1], 0], { ahead: 46, under: 17, roll: 0.2 })] }); }) },
  ],
};
