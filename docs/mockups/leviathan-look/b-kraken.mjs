// The sheet of design B: npm run round -- docs/mockups/leviathan-look/b-kraken.mjs <out folder>
import { FX } from './fx.js';
import { KRAKEN } from './kraken.js';
import { closing, fling, still } from './leviathan-film.mjs';
import { SKY, near, seat } from './shots.js';

const N = KRAKEN.name, H = Math.PI / 2;
export const MODELS = [KRAKEN, FX];
export const ROUND = {
  place: 'space', sky: SKY,
  pictures: [
    { title: 'B. The Kraken: a spear of a hull, and six arms that each carry an attack', tall: 560, cells: [{ says: 'Its arms open, beside your ship', shot: near(N, [0.35, 0.4, 1], 660, { open: 0.72, grip: 0.8, heat: 0.3, act: 0.6 }, { yaw: 0.95, look: [60, 0, 0], ship: [70, 40, 300] }) }] },
    { title: 'From your seat', tall: 330, cells: [{ says: '300 off', shot: seat(N, 300, { open: 0.7, grip: 0.8, heat: 0.3 }, { yaw: 0.55 }) }, { says: '800 off', shot: seat(N, 800, { open: 0.8, grip: 0.8 }, { yaw: 0.9, pitch: 0.2 }) }] },
    { title: 'Shut, as it swims', tall: 300, cells: [{ says: 'Front', shot: near(N, [0.25, 0.2, 1], 420) }, { says: 'Side', shot: near(N, [0.02, 0.14, 1], 560, {}, { yaw: H, look: [50, 0, 0] }) }, { says: 'Above', shot: near(N, [0, 1, 0.35], 560, {}, { yaw: H, look: [50, 0, 0] }) }] },
    { title: 'Its arms', tall: 340, cells: [{ says: 'Folded behind it', shot: near(N, [0.5, 0.45, 1], 470, {}, { yaw: H + 0.5, look: [30, 0, 0] }) }, { says: 'Half open to brake', shot: near(N, [0, 0.35, 1], 560, { open: 0.45, grip: 0.4 }, { yaw: H, look: [40, 0, 0] }) }, { says: 'Wide, its beak bared', shot: near(N, [0.1, 0.1, 1], 720, { open: 1, act: 1, grip: 1, barb: 1, heat: 0.45 }, { yaw: 0.25 }) }] },
    { title: 'Nearly dead: three arms gone, stumps left', tall: 400, cells: [{ says: 'Stage 3', shot: near(N, [0.25, 0.4, 1], 500, { hurt: 0.95, lost: [1, 3, 5], open: 0.75, grip: 0.8, heat: 0.4 }, { yaw: 1.0, look: [40, -8, 0] }) }] },
    { title: 'Two of its attacks', tall: 460, cells: [{ says: 'It throws what floats by', shot: still(fling, 3.27) }, { says: 'It closes round you', shot: still(closing, 5.5) }] },
  ],
};
