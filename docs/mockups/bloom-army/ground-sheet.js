// Three otherworldly armies for the ground, the same three roles in each, for the owner: all side by side, and a sheet of each.  npm run round -- docs/mockups/bloom-army/ground-sheet.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { ARCHES, WOUND, ROLLERS, RUTS } from './otherworld.js';
const TANK = 'attacker hegemony tank', HIGH = 115;
export const MODELS = [...ROLLERS, ...ARCHES, ...WOUND, ...RUTS, ...ALL.filter((m) => m.name === TANK)];
const one = (label, model, eye, look, state = {}, { with: more = [], ...o } = {}) => ({ label, things: [{ model, at: [0, 0, 0], state }, ...more], eye, look, fov: 40, ...o });
const rut = (model, x = 0, z = 0) => ({ model, at: [x, 0, z] });
// What each leaves in the sand, and how its runner takes hold of a tank.
const TRACKS = { 'A runner': [rut('rut')], 'A bulwark': [rut('wide rut', 0, 4)], 'A sky guard': [rut('rut of a guard', 0, 1)], 'C runner': [rut('thin rut', 3.4, 5), rut('thin rut', -3.4, 5)], 'C sky guard': [rut('thin rut', 4.7, 6), rut('thin rut', -4.7, 6)], 'C bulwark': [rut('thin rut', 5.4, 8), rut('thin rut', -5.4, 8)] }, on = (id) => TRACKS[id] ?? [];
const TEARS = {
  A: { state: { open: 0.42, spin: 0.5, at: [0, 3.4, -2.2], tilt: 0 }, tank: { at: [0, 0, -14], yaw: Math.PI / 2, roll: 0.07 }, sparks: [[0, 9.4, -7.8], [1.4, 6.4, -8.2], [-1.2, 11.2, -9.4]], eye: [-25, 12, 11], look: [0, 6, -7] },
  B: { state: { open: 0.62, stride: 0.1, at: [0, 3.4, 0], turn: [-0.22, 0, 0] }, tank: { at: [0, 0, 3], yaw: 0.0, roll: -0.06 }, sparks: [[5.4, 5.0, -2.4], [-5.4, 5.0, -2.0], [5.8, 6.2, 0]], eye: [-22, 13, -25], look: [0, 7, -2] },
  C: { state: { open: 0.5, twist: 0.5, at: [0, 1.6, 0], turn: [0.03, 0, 0] }, tank: { at: [0, 0, -16], yaw: Math.PI / 2, roll: 0.07 }, sparks: [[0, 10.4, -9.6], [3.2, 4.4, -9.6], [-3.0, 4.6, -9.4]], eye: [-24, 13, 12], look: [0, 6, -7] },
};
const tears = (id, label) => { const { state, tank, sparks, eye, look } = TEARS[id]; return one(label, `${id} runner`, eye, look, { charge: 0.6, ...state }, { fov: 44, with: [{ model: TANK, ...tank }], effects: [...sparks.flatMap((at, i) => [{ do: 'spray', at, color: 0xffc070, light: 1.6, ago: 0.1 + 0.04 * i }, { do: 'flame', at, color: 0xffb060, size: 1.1, life: 0.4, light: 1, ago: 0.12 }]), { do: 'debris', at: sparks[0], size: 5, ago: 0.22 }], fresh: true }); };
const EYES = { runner: [[-17, 10, -22], [0, 5.6, 0]], bulwark: [[-20, 12, -33], [0, 7.4, -1]], guard: [[-24, 12, -31], [0, 8.4, -2]] }, HERO = (id, role, label, state = {}) => { const model = `${id} ${role === 'guard' ? 'sky guard' : role}`; return one(label, model, ...EYES[role], state, { with: on(model) }); };
const NAMES = { A: 'A. The rollers: great shells that turn round a lit core (beside the flyers)', B: 'B. The arches: two pillars, and what hangs between them', C: 'C. The wound: long shells twisted round a light, on blades' };
const row = (id) => ['runner', 'bulwark', 'sky guard'].map((r) => `${id} ${r}`), AT = [0, 25, 53, 84], line = (id) => [TANK, ...row(id)].map((model, i) => ({ model, at: [42 - AT[i], HIGH, 0], yaw: 0.62, state: {} })), side = { eye: [0, HIGH + 14, -150], look: [0, HIGH + 8.4, 0], fov: 23.5, clear: true };
const sheet = (id) => [
  { title: NAMES[id], height: 470, font: 26, shots: [HERO(id, 'runner', 'The runner'), tears(id, { A: 'It rolls up, lays its shells open and tears', B: 'It steps over, hooks in and pulls apart', C: 'It shuts its three shells, and twists' }[id])] },
  { height: 470, font: 26, shots: [HERO(id, 'bulwark', 'The bulwark: one great shield'), one('From behind: its flares ready', `${id} bulwark`, [19, 20, 29], [0, 7, 0], { lids: 1 }, { with: on(`${id} bulwark`) })] },
  { height: 470, font: 26, shots: [HERO(id, 'guard', 'The sky guard: level, for the ground', { charge: 0.4 }), one('Swung up, for the sky', `${id} sky guard`, [-27, 12, -29], [0, 11.5, 0], { lift: 1, charge: 0.4 }, { with: on(`${id} sky guard`), fov: 44 })] },
  { title: 'Beside a navy\'s tank, at one scale, and in outline', height: 265, shots: [{ label: '', things: line(id), ...side }] }, { height: 265, shots: [{ label: '', things: line(id), ...side, outline: true }] },
];
export const ROUND = { place: 'desert', wide: 1500, rows: [
  ...['A', 'B', 'C'].map((id) => ({ title: NAMES[id], height: 400, font: 26, shots: [HERO(id, 'runner', 'Runner'), HERO(id, 'bulwark', 'Bulwark'), HERO(id, 'guard', 'Sky guard')] })),
  ...['A', 'B', 'C'].map((id) => ({ title: `${id} in outline: a navy's tank, runner, bulwark, sky guard`, height: 265, shots: [{ label: '', things: line(id), ...side, outline: true }] })),
], alone: Object.fromEntries(['A', 'B', 'C'].map((id) => [id.toLowerCase(), sheet(id)])) };
