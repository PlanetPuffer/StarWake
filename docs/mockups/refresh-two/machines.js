// The machines the refresh missed, two directions of each beside today's: the station you hold (stations.js), the relay (relay.js)
// and the wingman drone (wingman.js). `npm run round -- docs/mockups/refresh-two/machines.js <out>` makes their three sheets.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { DRONE_GLOW, DRONE_PALETTE, planDrone } from '../../../src/gen/droneplan.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { planShip, planStation } from '../../../src/gen/shipplan.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { glowTexture } from '../../../src/render/textures.js';
import { RELAYS } from './relay.js';
import { STATIONS } from './stations.js';
import { WINGMEN } from './wingman.js';

/** What the game has today, as it is. */
const asIs = (name, wide, object) => ({ name, origin: true, size: [wide, wide, wide], pose() {}, pieces: { it: { object } } });
const navy = (side) => asIs(`${side} today`, 92, () => buildShipMesh(planStation(createRng(3), side), wornPalette(createRng(3), side, true)));
/** Today's drone in its cloud (render/drone.js). */
function drone() {
  const plan = planDrone(), craft = buildShipMesh(plan, DRONE_PALETTE);
  const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(DRONE_GLOW).multiplyScalar(0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  cloud.scale.setScalar(plan.radius * 2);
  return new THREE.Group().add(craft, cloud);
}
const carrying = (modules) => ({ primary: { id: 'pulse', level: 5 }, secondaries: [], moduleSlots: 1, modules });
const yours = (name, modules) => asIs(name, 5, () => buildShipMesh(planShip(createRng(3), 'wayfarer', null, carrying(modules)), wornPalette(createRng(3), 'compact')));

export const MODELS = [...STATIONS, ...RELAYS, ...WINGMEN, navy('compact'), navy('hegemony'), asIs('drone today', 2.4, drone), yours('ship', []), yours('ship, drone today', [{ id: 'drone' }]),
  ...['compact', 'hegemony'].map((side) => ({ name: `${side} relay today`, show: { kind: 'raider', role: 'relay', side } }))];

const EYE = [-0.5, 0.36, -0.79], from = (way, far) => way.map((v) => v * far);
const seen = (model, label, way, far) => ({ label, model, eye: from(way, far), look: [0, 0, 0], fov: 40, state: { burn: 0.6 } });
const three = (title, height, models, labels, way, far) => ({ title, height, font: 34, shots: models.map((m, i) => seen(m, labels[i], way, far)) });
const side = (s, what, far, height, labels, title, way = EYE) => three(title, height, [`${s}${what} today`, `${s}${what} A`, `${s}${what} B`], ['Today', ...labels], way, far);

const DRONES = ['drone today', 'wingman A', 'wingman B'], WORDS = ['Today', 'A: the same, finished', 'B: flat, two guns'];
/** As you see it in flight: behind your ship, the drone off its wing. */
const wing = { title: 'Beside your ship, as you fly', height: 420, font: 34, shots: DRONES.map((model, i) => ({ label: WORDS[i], things: [{ model: 'ship', at: [-1.6, 0, 0], yaw: 0, state: {} }, { model, at: [3.4, 0.5, -0.6], yaw: 0, state: { burn: 0.6 } }], eye: [0.9, 3.4, 11], look: [0.9, 0.4, 0], fov: 36 })) };
/** On its cradle, on your ship's back. */
const AT = [-0.57, 0.275, -0.22], close = { eye: [-2.3, 1.55, -2.1], look: [-0.55, 0.24, -0.2], fov: 17 };
const cradle = { title: 'Docked on your ship', height: 420, font: 34, shots: [
  { label: WORDS[0], things: [{ model: 'ship, drone today', at: [0, 0, 0], yaw: 0, state: {} }], ...close },
  ...['A', 'B'].map((l, i) => ({ label: WORDS[i + 1], things: [{ model: 'ship', at: [0, 0, 0], yaw: 0, state: {} }, { model: `docked ${l}`, at: AT, yaw: 0, scale: 0.18, state: { burn: 0 } }], ...close }))] };

export const ROUND = { place: 'space', sky: ['blue', 1], wide: 1900,
  rows: [side('compact', '', 104, 600, ['A: a wheel port', 'B: six round houses'], 'The Compact’s station', [-0.7, 0.36, -0.62]), side('hegemony', '', 122, 600, ['A: four hangar towers', 'B: one great gate'], 'The Hegemony’s station')],
  alone: {
    relay: [side('compact', ' relay', 48, 600, ['A: one great dish', 'B: a signal tower'], 'The Compact’s relay'), side('hegemony', ' relay', 48, 600, ['A: one great dish', 'B: a signal tower'], 'The Hegemony’s relay')],
    wingman: [three('The wingman drone, close', 470, DRONES, WORDS, [-0.7, 0.5, -0.66], 3.5), three('From behind', 400, DRONES, WORDS, [0.5, 0.5, 0.75], 3.5), wing, cradle],
  } };
