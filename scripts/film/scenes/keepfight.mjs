// The Keep as it is met and fought (src/sim/walkerkeep.js): walking its beat, its guns on every side, its flak and its crown's
// missiles from your seat, two of its guns shot out and the leg between them with them, the side that leaves blind, its wheel of
// fire, down on its knees, its core and its fall. For a change to how that fight looks. `--biome desert` for another ground.
//
//   npm run film -- keepfight <out> [--stills] [--biome desert]
import { engage, f, nose, point, sim, sw, tough, v } from '../kit.js';
import { a, by, fly, held, lame, lift, meet, mid, stand, unarm, w } from '../walkerset.js';

const deg = (r) => (r * 180) / Math.PI;
/** Degrees round to its gun `i`, and to the middle between its guns 0 and 1, whose side is the one shot quiet. */
const gun = (i) => deg(w.plan.guns[i].rest), side = () => deg(w.plan.guns[0].rest + Math.atan2(Math.sin(w.plan.guns[1].rest - w.plan.guns[0].rest), Math.cos(w.plan.guns[1].rest - w.plan.guns[0].rest)) / 2);
const next = () => (w.guns[0].alive ? w.guns[0] : w.guns[1]);
const keep = { id: 'keep' };
/** Your ship on its way at `speed`, as it points. */
const on = (speed) => f.velocity.copy(nose()).multiplyScalar(speed);

export const SCENES = ({ biome = 'ice' } = {}) => ({
  work: {
    words: 'The Keep: a tower that walks, busy with its own war', seconds: 5,
    set: () => { meet(biome, { ...keep, works: true }); stand(700, 62, 150); held(() => sim.time > 6, 8); },
    fly: () => fly(mid().add(v(0, 60, 0)), 0.02, 0.2),
    eye: (u) => lift(by(300 - 40 * u, 24 + 26 * u, 40 + 30 * u), 14), at: () => mid().add(v(0, 25, 0)),
  },
  guns: {
    words: 'Guns on every side: two of them on you wherever you go', seconds: 4.5,
    set: () => { meet(biome, keep); stand(300, 40, 120); held(() => a.lit.guns > 0.35); on(70); },
    fly: (u) => fly(by(320, 40 + 60 * u + 40, 125), 0.09, 0.8),
    eye: () => lift(f.position.clone().sub(mid()).setY(0).normalize().multiplyScalar(385).add(mid()).add(v(0, 95, 0)), 14), at: () => mid().add(v(0, 30, 0)),
  },
  flak: {
    words: 'Its flak bursts where you are heading: change your turn', seconds: 5, seat: true,
    set: () => { meet(biome, keep); stand(520, 80, 130); held(() => a.lit.flak > 0.02 && a.lit.flak < 0.1); on(75); },
    fly: (u) => fly(u < 0.42 ? mid().add(v(0, 70, 0)) : by(420, 160, 330), 0.05, 0.8),
  },
  crown: {
    words: 'Missiles leave its crown, and come round after you', seconds: 4.5, seat: true,
    set: () => { meet(biome, keep); stand(520, 120, 170); held(() => a.lit.salvo > 1); on(60); },
    fly: (u) => fly(u < 0.45 ? mid().add(v(0, 70, 0)) : by(520, 185, 330), 0.05, u < 0.45 ? 0.45 : 1),
  },
  out: {
    words: 'Shoot out two guns side by side, and the leg between goes too', seconds: 8, seat: true,
    set: () => { meet(biome, keep); f.position.copy(by(560, gun(0), 130)); point(w.guns[0].flight.position); tough(w.guns[0], 0.5); tough(w.guns[1], 0.5); on(40); },
    fly: (u) => {
      if (u > 0.4) unarm(0);
      if (u > 0.78) unarm(1);
      if (w.guns[1].alive) { engage(next()); f.throttle = 0.42; } else fly(mid().add(v(0, 30, 0)), 0.04, 0.4);
    },
  },
  quiet: {
    words: 'That side is blind until it has turned: come in there', seconds: 6.5, seat: true,
    set: () => { meet(biome, { ...keep, out: [0, 1] }); stand(480, side(), 130); on(40); tough(w.knees[2], 3); },
    fly: () => { engage(w.knees[2]); f.throttle = 0.4; },
  },
  wheel: {
    words: 'A knee gone, it swings every gun round at once', seconds: 4.5,
    set: () => { meet(biome, { ...keep, gone: [3] }); stand(330, 30, 150); held(() => a.lit.wheel > 0.7); on(20); },
    fly: (u) => fly(u < 0.3 ? by(330, 32, 150) : by(420, 60, 420), 0.06, u < 0.3 ? 0.1 : 1),
    eye: (u) => lift(by(360 - 30 * u, 95 + 25 * u, 205), 14), at: () => mid().add(v(0, 15, 0)),
  },
  over: {
    words: 'Get over it, or be where a gun is gone', seconds: 5, seat: true,
    set: () => { meet(biome, { ...keep, gone: [3] }); stand(420, 60, 130); held(() => a.lit.wheel > 0.9); on(40); },
    fly: (u) => fly(u < 0.12 ? mid().add(v(0, 60, 0)) : mid().add(v(0, 330 - 200 * u, 0)), 0.05, u < 0.12 ? 0.2 : 0.9),
  },
  knees: {
    words: 'Three knees gone, and it is down', seconds: 4.5,
    set: () => { meet(biome, { ...keep, out: [0, 1] }); lame(3); f.position.copy(by(360, 175, 120)); point(w.knees[2].flight.position); on(50); },
    fly: (u) => { if (u > 0.18) lame(2); fly(by(560, 215, 220), 0.05); },
    eye: (u) => lift(by(265 - 15 * u, 150 - 14 * u, 85), 12), at: () => mid().add(v(0, 15, 0)),
  },
  core: {
    words: 'Its core is open. White hot: pull off', seconds: 5, seat: true,
    set: () => { meet(biome, { ...keep, gone: [0, 2, 3] }); stand(170, 95, 110); held(() => w.gait.legs[3].fold >= 1 && a.lit.vents > 0.05); stand(300, 95, 140); point(w.core.flight.position); on(50); },
    fly: () => { engage(w.core); f.throttle = 0.12; },
  },
  fall: {
    words: 'Its fall', seconds: 7.5,
    set: () => { meet(biome, { ...keep, gone: [0, 2, 3] }); f.position.copy(by(330, 100, 110)); point(w.core.flight.position); held(() => w.gait.legs[3].fold >= 1, 20); w.core.dmg.hull = 6; on(40); },
    fly: (u) => { if (w.core.alive) { engage(w.core); if (u > 0.2) sim.projectiles.spawn({ pos: w.core.flight.position.clone().add(v(0, 60, 0)), vel: v(0, -300, 0), damage: 1e4, owner: 'player', life: 0.5, radius: 0.8 }); } else fly(by(700, 130, 300), 0.05); },
    eye: (u) => lift(by(275 - 20 * u, 62 - 22 * u, 100 - 20 * u), 12), at: () => mid().add(v(0, 20, 0)),
  },
});
