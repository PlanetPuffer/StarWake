// The gantry as it is met and fought (src/sim/walkergantry.js): at its work, its beam over the horizon; its sweep from your seat
// and from outside, climbed over; its rockets, its belly's fire, its beam gun shot out and the knees that go with it, its sweep
// and back again, down on its knees, its core and its fall. For a change to how that fight looks. `--biome rocky` for another ground.
//
//   npm run film -- gantryfight <out> [--stills] [--biome rocky]
import { engage, f, nose, point, sim, sw, tough, v } from '../kit.js';
import { a, by, fly, held, lame, lift, meet, mid, stand, unarm, w } from '../walkerset.js';

const gantry = { id: 'gantry' };
/** Your ship on its way at `speed`, as it points. */
const on = (speed) => f.velocity.copy(nose()).multiplyScalar(speed);
/** Up over where the beam will go, once `go` is so; until then on at it. */
const over = (go) => fly(go ? f.position.clone().add(nose().setY(0).normalize().multiplyScalar(200)).add(v(0, 95, 0)) : mid().add(v(0, 10, 0)), go ? 0.09 : 0.05, go ? 1 : 0.35);
const stopped = () => Boolean(a.lines[0]?.stopped);
let went = false;

export const SCENES = ({ biome = 'desert' } = {}) => ({
  work: {
    words: 'The gantry: a bridge that walks, firing over the horizon', seconds: 5.5,
    set: () => { meet(biome, { ...gantry, works: true }); stand(760, 100, 170); held(() => sim.time > 6 && w.aim[0].pitch > 0.3, 60); },
    fly: () => fly(mid().add(v(0, 60, 0)), 0.02, 0.2),
    eye: (u) => lift(by(330 - 40 * u, 38 + 14 * u, 40 + 35 * u), 14), at: () => mid().add(v(0, 10, 0)),
  },
  line: {
    words: 'A red line beside you: the dashes run the way its beam will go', seconds: 5.5, seat: true,
    set: () => { meet(biome, gantry); stand(430, 14, 110); held(() => a.lit.sweep > 0.1 && a.lit.sweep < 0.2); on(40); went = false; },
    fly: () => { if (stopped() && a.lines[0].t < 1.5) went = true; if (went && !a.sweep && !a.lines.length) fly(mid(), 0.04, 0.4); else over(went); },
  },
  over: {
    words: 'It comes across level with you: climb, or dive', seconds: 5,
    set: () => { meet(biome, gantry); stand(330, 30, 105); held(() => stopped()); on(55); },
    fly: () => over(true),
    eye: () => lift(f.position.clone().sub(mid()).setY(0).normalize().multiplyScalar(430).add(mid()).add(v(0, 60, 0)), 14), at: () => mid().lerp(f.position, 0.45),
  },
  rockets: {
    words: 'Before its brow: ten rockets. Cross their path', seconds: 4.5, seat: true,
    set: () => { meet(biome, gantry); stand(400, 8, 120); held(() => a.rockets > 0 && a.rockets < 0.25); on(60); },
    fly: (u) => fly(u < 0.06 ? mid() : by(430, 110, 170), 0.07, u < 0.06 ? 0.35 : 1),
  },
  belly: {
    words: 'Under its belly the red box means fire', seconds: 5,
    set: () => { meet(biome, gantry); stand(70, 180, 50); held(() => a.lit.curtain > 0.3 && a.lit.curtain < 0.4 && a.lit.sweep < 0); point(by(300, 180, 60)); on(20); },
    fly: () => fly(by(480, 172, 120), 0.08),
    eye: (u) => lift(by(190 - 10 * u, 205 + 14 * u, 34), 10), at: () => mid().add(v(0, -30, 0)),
  },
  gun: {
    words: 'Its beam gun can be shot out, low from the front or behind', seconds: 7, seat: true,
    set: () => { meet(biome, gantry); stand(520, 12, 75); point(w.guns[0].flight.position); tough(w.guns[0], 0.8); on(40); },
    fly: (u) => { if (u > 0.72) unarm(0); if (w.guns[0].alive) { engage(w.guns[0]); f.throttle = 0.4; } else fly(by(400, 120, 150), 0.05, 0.8); },
  },
  back: {
    words: 'A knee gone, it comes back again: over the first, under the next', seconds: 6.5, seat: true,
    set: () => { meet(biome, { ...gantry, gone: [3] }); stand(470, 12, 120); held(() => stopped() && a.lines[0].t < 1.4); on(45); went = false; },
    fly: () => { if (a.sweep && a.sweep.t > 0.7) went = true; if (went) fly(mid().add(v(0, -30, 0)), 0.07, 0.6); else over(true); },
  },
  knees: {
    words: 'Any three knees, and it is down', seconds: 4.5,
    set: () => { meet(biome, { ...gantry, gone: [0, 2] }); f.position.copy(by(330, 60, 110)); point(w.knees[1].flight.position); on(50); },
    fly: (u) => { if (u > 0.18) lame(1); fly(by(560, 215, 220), 0.05); },
    eye: (u) => lift(by(290 - 15 * u, 40 - 14 * u, 75), 12), at: () => mid().add(v(0, -10, 0)),
  },
  core: {
    words: 'Its core is open. White hot: pull off', seconds: 5, seat: true,
    set: () => { meet(biome, { ...gantry, gone: [0, 1, 2] }); stand(170, 40, 130); held(() => w.gait.settled !== false && a.lit.vents > 0.05); stand(300, 40, 150); point(w.core.flight.position); on(50); },
    fly: () => { engage(w.core); f.throttle = 0.12; },
  },
  fall: {
    words: 'Its fall', seconds: 7.5,
    set: () => { meet(biome, { ...gantry, gone: [0, 1, 2] }); f.position.copy(by(330, 100, 110)); point(w.core.flight.position); held(() => w.gait.legs[0].fold >= 1, 20); w.core.dmg.hull = 6; on(40); },
    fly: (u) => { if (w.core.alive) { engage(w.core); if (u > 0.2) sim.projectiles.spawn({ pos: w.core.flight.position.clone().add(v(0, 60, 0)), vel: v(0, -300, 0), damage: 1e4, owner: 'player', life: 0.5, radius: 0.8 }); } else fly(by(700, 160, 260), 0.04); },
    eye: (u) => lift(by(300 - 20 * u, 40 - 20 * u, 95 - 20 * u), 12), at: () => mid().add(v(0, 0, 0)),
  },
});
