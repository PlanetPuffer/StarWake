// The sheet of design C: npm run round -- docs/mockups/leviathan-look/c-breacher.mjs <out folder>
import { BREACHER } from './breacher.js';
import { FX } from './fx.js';
import { breach, ram, still } from './leviathan-film.mjs';
import { SKY, near, seat } from './shots.js';

const N = BREACHER.name, H = Math.PI / 2;
export const MODELS = [BREACHER, FX];
export const ROUND = {
  place: 'space', sky: SKY,
  pictures: [
    { title: 'C. The Breacher: an armoured whale that goes through what is in its way', tall: 560, cells: [{ says: 'Beside your ship', shot: near(N, [0.5, 0.3, 1], 450, { bend: 0.15 }, { yaw: Math.PI + 0.95, look: [0, -8, 0], ship: [50, -24, 190] }) }] },
    { title: 'From your seat', tall: 330, cells: [{ says: '300 off', shot: seat(N, 300, {}, { yaw: Math.PI + 0.9 }) }, { says: '800 off', shot: seat(N, 800, { bend: 0.3 }, { yaw: Math.PI + 1.1 }) }] },
    { tall: 300, cells: [{ says: 'Front', shot: near(N, [0.12, 0.08, 1], 420) }, { says: 'Side', shot: near(N, [0.02, 0.12, 1], 560, {}, { yaw: H, look: [45, 0, 0] }) }, { says: 'Above', shot: near(N, [0, 1, 0.35], 600, {}, { yaw: H, look: [45, 0, 0] }) }] },
    { title: 'Its bow and gills', tall: 340, cells: [{ says: 'Bow split, the pile driven out', shot: near(N, [0.75, 0.12, 1], 400, { split: 1, drive: 0.8, heat: 0.35 }, { yaw: Math.PI + 0.2, look: [-10, 0, 40] }) }, { says: 'Gills open down its flank', shot: near(N, [0.05, 0.12, 1], 400, { act: 1, heat: 0.45 }, { yaw: H - 0.62 }) }, { says: 'Flukes raised to slap', shot: near(N, [0.5, 0.45, 1], 480, { bend: -1.5, heat: 0.2 }, { yaw: 0.75, look: [20, 10, 0] }) }] },
    { title: 'Nearly dead: the jaw and a flipper torn off', tall: 400, cells: [{ says: 'Stage 3', shot: near(N, [0.4, 0.3, 1], 400, { hurt: 0.95, lost: ['jaw', 'flipR'], heat: 0.4, act: 0.7 }, { yaw: Math.PI + 0.9, look: [0, 4, 0] }) }] },
    { title: 'Two of its attacks', tall: 460, cells: [{ says: 'The ram: through the rocks, at you', shot: still(ram, 4.75) }, { says: 'The breach: up from under you', shot: still(breach, 4.35) }] },
  ],
};
