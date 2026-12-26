// The sheet of design E: npm run round -- docs/mockups/leviathan-look/e-sheet.mjs <out folder>
import { KRAKEN2, stances } from './e-kraken.js';
import { FX } from './fx.js';
import { closing, crush, lines, scissors, still } from './second-film.mjs';
import { SKY, near as lit, seat as litSeat } from './shots.js';

const N = KRAKEN2.name, game = (shot) => ({ ...shot, fill: 0 }), near = (...a) => game(lit(...a)), seat = (...a) => game(litSeat(...a)); // by the star alone, as in the game
const GUARD = { ...stances('guard', 'guard', 'guard'), act: 0.4, burn: 0.4 }, WIDE = { ...stances('wide', 'wide', 'wide'), act: 1, burn: 0.4 };
export const MODELS = [KRAKEN2, FX];
export const ROUND = {
  place: 'space', sky: SKY,
  pictures: [
    { title: 'E. The Kraken made heavy: two crushers, two batteries, two long lines', tall: 520, cells: [{ says: 'Its arms open: your ship in front of it', shot: near(N, [0.75, 0.3, 1], 640, GUARD, { yaw: 0, ship: [286, 63, 326], look: [0, -14, 60] }) }] },
    { title: 'From your seat', tall: 300, cells: [{ says: '300 off its hull', shot: seat(N, 420, GUARD, { yaw: 0.3 }) }, { says: '800 off, swimming', shot: seat(N, 800, {}, { yaw: Math.PI + 0.8, pitch: -0.15 }) }, { says: '800 off, fighting', shot: seat(N, 800, GUARD, { yaw: 0.35 }) }] },
    { title: 'Shut, as it swims', tall: 250, cells: [{ says: 'Front', shot: near(N, [0.3, 0.3, 1], 520, {}) }, { says: 'Side', shot: near(N, [0, 0.12, 1], 640, {}, { yaw: Math.PI / 2, look: [60, 0, 0] }) }, { says: 'Above', shot: near(N, [0, 1, 0.3], 660, {}, { yaw: Math.PI / 2, look: [60, 0, 0] }) }, { says: 'Below', shot: near(N, [0.5, -0.8, 1], 680, {}, { look: [0, 0, -30] }) }] },
    { title: 'Its arms', tall: 300, cells: [{ says: 'Ready', shot: near(N, [0.8, 0.25, 0.8], 640, GUARD, { yaw: 0, look: [0, 0, 80] }) }, { says: 'Wide, its beak bared', shot: near(N, [0.05, 0.05, 1], 740, WIDE, { yaw: 0 }) }, { says: 'Closing', shot: near(N, [0.8, 0.45, 0.9], 560, { ...stances('hug', 'hug', 'hug'), act: 1, burn: 0.4, heat: 0.5 }, { yaw: 0, look: [0, 0, 110] }) }] },
    { title: 'Broken, near its end', tall: 360, cells: [{ says: 'A crusher, a battery and a line gone', shot: near(N, [0.7, 0.35, 1], 560, { ...GUARD, crushL: stances('wide', 'guard', 'guard').crushL, hurt: 0.95, lost: ['crushR', 'gunL', 'lineL'], heat: 0.45 }, { yaw: 0, look: [0, 0, 70] }) }, { says: 'No arms: its jet, its beak and its speed', shot: near(N, [0.8, 0.3, 0.8], 460, { hurt: 0.95, lost: ['crushR', 'crushL', 'gunR', 'gunL', 'lineR', 'lineL'], act: 1, heat: 0.2, burn: 1 }, { yaw: 0.2 }) }] },
    { title: 'Four of its attacks', tall: 330, cells: [{ says: 'Its two batteries close like shears', shot: still(scissors, 4.7) }, { says: 'It crushes a rock, and throws the pieces', shot: still(crush, 3.5) }] },
    { tall: 330, cells: [{ says: 'The long lines come back from behind you', shot: still(lines, 4.7) }, { says: 'Its great move: the arms close round you', shot: still(closing, 5.3) }] },
  ],
};
