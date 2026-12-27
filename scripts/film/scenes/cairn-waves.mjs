// An assault on Cairn from its first wave to its last (src/sim/waves.js, basefight.js), and what a siege brings: for a
// change to when the waves come, how many or where.
import { attackBase, engage, eye, f, fight, follow, from, keep, nose, past, point, steer, tough, until, v } from '../kit.js';

let one, two, tank;
const live = () => fight.landings.filter((k) => k.ship.alive);
const near = (k, y = 330) => k.phase === 'glide' && k.ship.flight.position.y < y;
/** The attack flown on to its wave `w` (from 0), the ones before slain as they stand, until `done()`. */
const wave = (w, done, how = {}) => {
  attackBase(how);
  keep();
  let first = null;
  until(() => {
    if (fight.wave < w) for (const e of [...live().map((k) => k.ship), ...fight.vehicles.map((x) => x.ship)]) e.alive = false;
    first ??= fight.wave === w ? fight.landings.length : null;
    return first !== null && done(fight.landings.slice(first));
  }, 700);
  return fight.landings.slice(first);
};
const behind = (k, far, up, off) => past(k.ship.flight.position, v(0, 230, 0), far, up, off);
const wallOf = (x) => { const p = x.lane.points[x.lane.breach]; return v(p.x, 215, p.z); };

export const SCENES = {
  first: {
    words: 'An assault comes in three waves. The first: two dropships', seconds: 7.5,
    set: () => { [one] = wave(0, ([k]) => k && near(k)); },
    eye: (u) => behind(one, 95 - 20 * u, 34, 30 - 12 * u), at: () => one.ship.flight.position.clone().lerp(v(0, 235, 0), 0.25),
  },
  wall: {
    words: 'Their squads make for the wall', seconds: 7,
    set: () => { wave(0, () => fight.vehicles.some((x) => x.kind === 'tank' && x.ship.flight.position.distanceTo(wallOf(x)) < 60)); tank = fight.vehicles.find((x) => x.kind === 'tank' && x.ship.flight.position.distanceTo(wallOf(x)) < 60); for (const x of fight.vehicles) tough(x.ship, 8); from(tank.ship.flight.position, 250, 90, 60); eye.copy(f.position).add(v(0, 20, 60)); },
    fly: () => engage(tank.ship), eye: () => follow(20, 8), at: () => f.position.clone().lerp(tank.ship.flight.position, 0.42),
  },
  breath: {
    words: 'Then a breath, and word of the next', seconds: 7, hud: 'comms',
    set: () => { wave(0, ([, k]) => k?.squad); for (const e of [...live().map((k) => k.ship), ...fight.vehicles.map((x) => x.ship), ...fight.fliers]) e.alive = false; f.position.set(120, 380, 420); point(v(60, 300, -200)); f.velocity.copy(nose()).multiplyScalar(45); eye.copy(f.position).add(v(0, 14, 46)); },
    fly: () => steer(v(60, 330, -500), 0.3), eye: () => follow(16, 7), at: () => f.position.clone().addScaledVector(nose(), 80),
  },
  second: {
    words: 'The second: one on the hot side, one behind, where few guns reach', seconds: 9,
    set: () => { [one, two] = wave(1, ([a, b]) => a && b && near(b, 380)); },
    eye: (u) => behind(two, 110 - 25 * u, 46, 40 - 20 * u), at: () => two.ship.flight.position.clone().lerp(v(0, 235, 0), 0.3),
  },
  hunt: {
    words: 'Fly out and meet it, or stay and hold: both win', seconds: 7.5,
    set: () => { [, two] = wave(1, ([, b]) => b?.squad); tank = two.squad.at(-1); for (const x of two.squad) tough(x.ship, 3); from(tank.ship.flight.position, 280, 90, 50); eye.copy(f.position).add(v(0, 20, 60)); },
    fly: () => (tank.ship.alive ? engage(tank.ship) : steer(v(0, 420, 0), 0.4)), eye: () => follow(20, 8), at: () => f.position.clone().lerp(tank.ship.flight.position, 0.4),
  },
  third: {
    words: 'The third is the last. Drive it off, and Cairn stands', seconds: 7,
    set: () => {
      wave(2, (all) => all.length > 1 && all.every((k) => k.squad));
      tank = fight.vehicles.find((x) => x.kind === 'tank');
      for (const e of [...live().map((k) => k.ship), ...fight.vehicles.map((x) => x.ship)]) if (e !== tank.ship) e.alive = false;
      from(tank.ship.flight.position, 230, 80, 40); eye.copy(f.position).add(v(0, 20, 60));
    },
    fly: () => (tank.ship.alive ? engage(tank.ship) : steer(v(0, 420, 0), 0.5)), eye: () => follow(20, 8), at: () => (tank.ship.alive ? f.position.clone().lerp(tank.ship.flight.position, 0.45) : v(0, 270, 0)),
  },
  siege: {
    words: 'A siege, from sector 8: five waves, nine dropships', seconds: 7, cut: true,
    set: () => { [one, two] = wave(3, (all) => all.length >= 2 && near(all[1], 400), { size: 'siege', how: 'full' }); },
    eye: (u) => past(...(u < 0.5 ? [one, two] : [two, one]).map((k) => k.ship.flight.position), 80 - 14 * u, 30 + 8 * u, 24), at: (u) => (u < 0.5 ? one : two).ship.flight.position.clone().lerp(v(0, 235, 0), 0.22),
  },
};
