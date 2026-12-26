// Day and night at Cairn: a whole day sped up, a sunset at its own speed, then the attack by night, on the ground and in the air.
import { attackBase, chase, engage, eye, f, fight, follow, from, hour, park, tough, until, v } from '../kit.js';

const FROM = 5, GAME = 24 / 720; // the hour the day's film begins; hours a second of play
let foe;
const eased = (u) => u * u * (3 - 2 * u);
const between = (a, b, u) => v(...a).lerp(v(...b), eased(u));
/** Your ship at `find`'s enemy at `at` o'clock, flown at it. */
const night = (words, seconds, at, find) => ({
  words, seconds,
  set() { attackBase(); hour(at); foe = find(); tough(foe, 5); eye.copy(f.position).add(v(0, 14, 40)); },
  fly(u) { hour(at + u * seconds * GAME); engage(foe); f.position.y = Math.max(f.position.y, 240); },
  eye: () => follow(17, 6), at: () => f.position.clone().lerp(foe.flight.position, 0.45),
});
const clear = (w) => w.lane.left[w.next] > 200;

export const SCENES = {
  day: {
    words: 'A whole day on Cairn, sped up: 12 minutes in the game, 7 of them daylight', seconds: 15, rigid: true, fov: 50,
    set: () => { attackBase(); park(v(0, 900, 1900)); hour(FROM); },
    fly: (u) => { park(v(0, 900, 1900)); hour(FROM + 24 * u); },
    eye: (u) => between([420, 318, 640], [-150, 330, 690], u), at: () => v(20, 262, 0),
  },
  sunset: {
    words: 'Sunset at its own speed', seconds: 6, rigid: true, fov: 62,
    set: () => { attackBase(); park(v(0, 900, 1900)); hour(18.55); },
    fly: (u) => { park(v(0, 900, 1900)); hour(18.55 + 6 * u * GAME); },
    eye: (u) => between([330, 262, 210], [300, 256, 236], u), at: () => v(-60, 250, 40),
  },
  ground: night('An attack by night', 8, 22.5, () => {
    until(() => fight.vehicles.filter(clear).length >= 3, 260);
    const { ship } = fight.vehicles.filter(clear).at(-1);
    from(ship.flight.position, 230, 80, 30);
    return ship;
  }),
  air: night('Their fighters by night', 8, 0.5, () => {
    let e;
    until(() => (e = fight.fliers.find((x) => x.alive && x.flight.position.y > 240 && Math.hypot(x.flight.position.x, x.flight.position.z) < 700)), 260);
    chase(e, 80);
    return e;
  }),
};
