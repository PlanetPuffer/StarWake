// The first sheet: the pod, and the runner, the ram and the burrower in two makes.  npm run round -- docs/mockups/bloom-army/sheet-1.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { ARMY_A } from './army-a.js';
import { ARMY_B } from './army-b.js';
import { PODS } from './pod.js';
const TANK = 'attacker hegemony tank', EARTH = 0xd9a070;
export const MODELS = [...ARMY_A, ...ARMY_B, ...PODS, ...ALL.filter((m) => m.name === TANK)];
const one = (label, model, state, eye, look, more) => ({ label, things: [{ model, at: [0, 0, 0], state }], eye, look, fov: 38, ...more });
const pod = (label, state, more = {}) => ({ label, things: [{ model: 'crater', at: [0, 0, 0], state: { earth: EARTH } }, { model: 'pod', at: [0, 0, 0], state }, ...(more.with ?? [])], eye: [-62, 34, -68], look: [0, 16, 0], fov: 44, ...more.how });
const ROW = [[TANK, 0], ['hound', 17], ['hound', 25], ['bulwark', 42], ['digger', 68], ['pod', 105], ['leaper', 140], ['leaper', 150], ['breaker', 168], ['fin', 196]], line = ROW.map(([model, x], i) => ({ model, at: [102 - x, 115, 0], yaw: 0.75, state: { earth: EARTH, ...(model === 'hound' && { step: i * 4 }) } })), side = { eye: [0, 134, -300], look: [0, 133, 0], fov: 23.5 };
export const ROUND = { place: 'desert', wide: 1500, rows: [
  { title: 'The shell pod: it falls blunt end first, digs in, stands glowing, then bursts open', height: 440, font: 26, shots: [
    { label: 'Falling', things: [{ model: 'pod', at: [0, 70, 0], pitch: -0.35, state: { hot: 1 } }], eye: [-62, 74, -76], look: [0, 90, -6], fov: 46, lights: Array.from({ length: 7 }, (_, i) => ({ at: [(i % 2 ? 9 : -9) * (i < 5 ? 1 : 0), 70 + i * 9, 12 - i * 5], size: 50 - i * 3, color: [0xffe0a8, 0xffb050, 0xff8a30, 0xf26018][Math.min(3, i >> 1)] })) },
    pod('Down', {}, { how: { look: [0, 21, 0] } }), pod('Bursting', { open: 0.4 }, { how: { look: [0, 18, 0] } }),
    pod('Open: a ram and runners', { open: 1 }, { with: [{ model: 'bulwark', at: [-13, 3.5, -9], yaw: 1.0, state: { step: 3 } }, { model: 'hound', at: [-37, 0, -24], yaw: 1.0, state: { step: 2 } }, { model: 'hound', at: [-19, 0, -41], yaw: 0.6, state: { step: 8 } }], how: { eye: [-66, 48, -78], look: [-10, 0, -11] } })] },
  { title: 'The runner: half a tank long, hunts in packs, bounds', height: 520, font: 28, shots: [one('A. The hound: four legs, all jaw', 'hound', { step: 9 }, [-10.5, 4.6, -10.5], [0, 3.6, -0.8]), one('B. The leaper: two legs, a scythe of a skull, jump jets', 'leaper', {}, [-15.5, 6.2, -10.5], [0, 4.6, 1.2])] },
  { title: 'The ram: a tank\'s weight behind a shield; its engines are bare behind', height: 520, font: 28, shots: [one('A. The bulwark: one wall of shell, tusks under it', 'bulwark', { step: 2 }, [-13, 9, -29], [0, 6.6, -1.5]), one('B. The breaker: a door on each arm', 'breaker', {}, [-12, 11, -29], [0, 7.4, -1.5])] },
  { height: 360, font: 26, shots: [one('A from behind', 'bulwark', { step: 2 }, [17, 14, 24], [0, 6, 0]), one('B strikes: its doors open', 'breaker', { open: 1 }, [-14, 11, -32], [0, 7.4, -1]), one('B from behind', 'breaker', {}, [17, 14, 24], [0, 6, 0])] },
  { title: 'The burrower: a mound that runs under the ground, then this', height: 520, font: 28, shots: [one('A. The digger: a drill and two spades', 'digger', { earth: EARTH }, [-14, 9.5, -30], [0, 5.4, -1.5]), one('B. The fin: a plough with two scythes', 'fin', { earth: EARTH }, [-19, 17, -26], [0, 6.2, 0])] },
  { height: 330, font: 26, shots: [one('A under the ground', 'digger', { under: 1, earth: EARTH }, [-20, 12, -22], [0, 1.5, 4]), one('B under the ground: only its fin shows', 'fin', { under: 1, earth: EARTH }, [-20, 12, -22], [0, 2.5, 4])] },
  { title: 'At one scale: a navy\'s tank, army A, the pod, army B', height: 330, shots: [{ label: '', clear: true, things: line, ...side }] },
  { title: 'The same in outline', height: 330, shots: [{ label: '', things: line, ...side, outline: true }] },
] };
