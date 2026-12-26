// The sheet of design A: npm run round -- docs/mockups/leviathan-look/a-ray.mjs <out folder>
import { AMBER, FX, HOT } from './fx.js';
import { carpet, still } from './leviathan-film.mjs';
import { RAY } from './ray.js';
import { rig } from './shapes.js';
import { SHIP, SKY, near, seat, view } from './shots.js';

const N = RAY.name, where = rig(RAY);
export const MODELS = [RAY, FX];

/** The tail's strike at a ship behind it. */
function spear() {
  const state = { cock: 0.14, thrust: 1, sway: -0.1, lift: -0.25, heat: 0.3, burn: 1.8 }, thing = { at: [-110, 0, -40], yaw: -2.0, pitch: 0.06, roll: -0.42, state };
  const tip = where('spear', [0, 0, 10], thing), root = where('sheath', [0, 0, 6], thing), fx = { glow: [[tip, 24, HOT, 0.9], [root, 16, AMBER, 0.9]] };
  return view([{ name: N, ...thing }, { name: SHIP, at: [tip[0] + 8, tip[1] - 26, tip[2] + 70], yaw: 1.2, roll: 0.7 }], [-60, 120, 300], [-120, 14, 0], 58, fx);
}

export const ROUND = {
  place: 'space', sky: SKY,
  pictures: [
    { title: 'A. The Ray: it passes over you like a bomber, and its tail guards its back', tall: 560, cells: [{ says: 'Beside your ship', shot: near(N, [0.75, 0.42, 1], 400, {}, { ship: [90, 20, 190], look: [0, -6, 10] }) }] },
    { title: 'From your seat', tall: 330, cells: [{ says: '300 off', shot: seat(N, 300, {}, { roll: -0.5, yaw: Math.PI + 0.5 }) }, { says: '800 off', shot: seat(N, 800, {}, { roll: -0.8, pitch: -0.25, yaw: Math.PI + 0.4 }) }] },
    { tall: 300, cells: [{ says: 'Front', shot: near(N, [0, 0.12, 1], 400) }, { says: 'Side', shot: near(N, [0.02, 0.14, 1], 470, {}, { yaw: Math.PI / 2, look: [50, 0, 0] }) }, { says: 'Above', shot: near(N, [0, 1, 0.35], 640, {}, { yaw: Math.PI / 2, look: [60, 0, 0] }) }] },
    { title: 'Its wings and tail', tall: 330, cells: [{ says: 'Wells open under it', shot: near(N, [0.5, -0.75, 1], 430, { act: 1, heat: 0.4 }) }, { says: 'Folded to fall on you', shot: near(N, [0.8, 0.5, 1], 400, { fold: 1, flap: 0 }) }, { says: 'Tail drawn to strike', shot: near(N, [1, 0.3, 0.7], 470, { cock: 1, thrust: 0.1, lift: 0.5 }, { yaw: 0.7, look: [0, 40, 0] }) }] },
    { title: 'Nearly dead: a wing tip and the other outer wing gone', tall: 400, cells: [{ says: 'Stage 3', shot: near(N, [0.8, 0.4, 1], 360, { hurt: 0.95, lost: ['tipR', 'midL'], heat: 0.35, lift: 0.1 }, { roll: 0.18 }) }] },
    { title: 'Two of its attacks', tall: 460, cells: [{ says: 'The carpet: a lane is left under its keel', shot: still(carpet, 2.72) }, { says: 'The tail strikes behind it', shot: spear() }] },
  ],
};
