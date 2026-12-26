// The sheet of design D: npm run round -- docs/mockups/leviathan-look/d-sheet.mjs <out folder>
import { BARREL, CLAW, RAY2, arms } from './d-ray.js';
import { FX } from './fx.js';
import { fall, rake, shield, stay, still } from './second-film.mjs';
import { SKY, near as lit, seat as litSeat } from './shots.js';

const N = RAY2.name, game = (shot) => ({ ...shot, fill: 0 }), near = (...a) => game(lit(...a)), seat = (...a) => game(litSeat(...a)); // by the star alone, as in the game
const FIGHT = { ...arms(CLAW.guard, BARREL.level), lift: 0.5, flap: 0, burn: 0.9 }, UP = { yaw: Math.PI, pitch: 1.12 };
export const MODELS = [RAY2, FX];
export const ROUND = {
  place: 'space', sky: SKY,
  pictures: [
    { title: 'D. The Ray with arms: far off a bomber, close by a thing that takes hold of you', tall: 520, cells: [{ says: 'It stays to fight: your ship in front of it', shot: near(N, [0.42, 0.02, 1], 560, FIGHT, { ...UP, ship: [6, -14, 330], look: [0, 0, 0] }) }] },
    { title: 'From your seat', tall: 300, cells: [{ says: '300 off', shot: seat(N, 300, FIGHT, { yaw: Math.PI + 0.35, pitch: 1.1 }) }, { says: '800 off, flying', shot: seat(N, 800, {}, { roll: -0.7, pitch: -0.2, yaw: Math.PI + 0.4 }) }, { says: '800 off, fighting', shot: seat(N, 800, FIGHT, { yaw: Math.PI + 0.3, pitch: 1.1 }) }] },
    { title: 'Flying: its arms folded in under it', tall: 250, cells: [{ says: 'Front', shot: near(N, [0, 0.12, 1], 480) }, { says: 'Side', shot: near(N, [0.02, 0.14, 1], 480, {}, { yaw: Math.PI / 2, look: [50, 0, 0] }) }, { says: 'Above', shot: near(N, [0, 1, 0.35], 640, {}, { yaw: Math.PI / 2, look: [60, 0, 0] }) }, { says: 'Below', shot: near(N, [0.35, -0.8, 1], 520) }] },
    { title: 'Its wings and arms', tall: 300, cells: [{ says: 'A wing for a shield', shot: near(N, [0.15, 0.02, 1], 520, { ...FIGHT, ...arms([CLAW.folded, CLAW.wide], [BARREL.folded, BARREL.level]), shieldR: 1, heat: 0.5 }, { yaw: Math.PI, pitch: 1.35 }) }, { says: 'Shut, to fall on you', shot: near(N, [0.5, 0.45, 1], 470, { shut: 1, flap: 0, heat: 0.4 }) }, { says: 'The arms close', shot: near(N, [0.75, 0.1, 1], 520, { ...FIGHT, ...arms(CLAW.hug, BARREL.hug), lift: 0.9 }, { yaw: Math.PI, pitch: 1.2 }) }, { says: 'Its tail drawn to strike', shot: near(N, [1, 0.3, 0.7], 500, { cock: 1, thrust: 0.1, lift: 0.5 }, { yaw: 0.7, look: [0, 50, 0] }) }] },
    { title: 'Broken, near its end', tall: 360, cells: [{ says: 'A wing and a claw gone: it fights with what arms it has', shot: near(N, [0.4, 0.05, 1], 480, { ...FIGHT, crushL: CLAW.wide, hurt: 0.95, lost: ['midR', 'crushR', 'tipL'], heat: 0.45 }, { ...UP, roll: 0.16 }) }, { says: 'All its arms gone: it bombs again', shot: near(N, [0.75, 0.3, 1], 400, { hurt: 0.95, lost: ['crushR', 'crushL', 'gunR', 'gunL', 'tipR'], heat: 0.4, act: 1 }, { roll: 0.3 }) }] },
    { title: 'Four of its attacks', tall: 330, cells: [{ says: 'Its wings rake two lanes', shot: still(rake, 3.5) }, { says: 'It throws a rock', shot: still(stay, 4.75) }] },
    { tall: 330, cells: [{ says: 'The shield, nearly full', shot: still(shield, 5.9) }, { says: 'Its great move: it falls, opens, and closes on you', shot: still(fall, 5.2) }] },
  ],
};
