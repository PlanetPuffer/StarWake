// Way A, the owner's pick, on every ship that can wear it (README.md): from behind, from ahead, and as you see it when you fly.
//   npm run round -- docs/mockups/bolt-on-armour/ships.js <out folder>
//   node tests/tools/modelcheck.mjs --from docs/mockups/bolt-on-armour/ships.js
import { ship } from './design.js';

/** Each ship's name, and how wide it is looked at. */
export const FLEET = Object.freeze({
  wayfarer: ['Wayfarer', 32], interceptor: ['Interceptor', 30], nightjar: ['Nightjar', 26], gunship: ['Gunship', 36], tendership: ['Tender', 34], mattock: ['Mattock', 41],
  shepherd: ['Shepherd', 38], switchblade: ['Switchblade', 46], ironclad: ['Ironclad', 43], grafter: ['Grafter', 39], starwake: ['Starwake', 44],
});
const ids = Object.keys(FLEET);
export const MODELS = ids.map((id) => ship(id, 'clamped'));
const state = { speed: 0.5, burn: 8, act: 1 };
const shot = (id, eye, look, by) => ({ label: FLEET[id][0], model: `${id} clamped`, state, eye: id === 'starwake' ? eye.map((v) => v * FAR) : eye, look, fov: FLEET[id][1] * by });
const row = (title, some, eye, look, by, height) => ({ title, height, shots: some.map((id) => shot(id, eye, look, by)) });
const behind = [[0, 5.4, 7.4], [0, 0, -0.2], 1], ahead = [[-4.6, 3, -7], [0, -0.1, -0.7], 0.92], FAR = 2.6; // the Starwake is that much the larger
export const ROUND = {
  place: 'space', sky: ['rose', 4.2],
  rows: [0, 4, 8].flatMap((n) => [row(n ? '' : 'Bolt-on armour, on every ship', ids.slice(n, n + 4), ...behind, 300), row('', ids.slice(n, n + 4), ...ahead, 250)]),
};
