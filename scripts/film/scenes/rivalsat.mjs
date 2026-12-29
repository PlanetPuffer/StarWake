// A navy's satellite over the planet you attack (src/sim/rivalsat.js): you arrive, its dish turns on you, you break it in time and a lighter
// wave comes; another is left to call, and mends a raider; a great one comes apart.
//
//   npm run film -- rivalsat <out>
import { engage, f, inShip, nose, point, sector, sim, steer, sw, v } from '../kit.js';

const CLEAR = 4245; // a sector with no gas in it, over a blue planet
let c;
/** A point of the satellite's own frame ([right, up, back]; its front is to where you arrive), in the world. */
const its = (x, y, z) => v(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
const part = (name) => c.parts.find((p) => p.of === name);
const frames = (seconds, till = () => false) => { for (let i = 0; i < seconds * 60 && !till(); i++) sw.advance(1 / 60); };
/** Sector `n` as you come to it, over a planet of `side`'s, `seconds` after you arrive. */
function stage(n, side, seconds) {
  inShip('wayfarer', { side: side === 'compact' ? 'hegemony' : 'compact' });
  sector(n, { territory: { kind: 'rival', sides: [side] }, mix: { kind: 'solo', wing: 0 }, planet: true, spaceWaves: 2, boss: null, sectorSeed: CLEAR });
  c = sim.rivalSat;
  if (!c) throw new Error('no satellite');
  frames(seconds);
}
/** You at `p` of its frame, flying at `to`. */
function put(p, to, speed = 40) {
  f.position.copy(its(...p));
  point(to);
  f.velocity.copy(nose()).multiplyScalar(speed);
}
const raiders = () => sim.enemies.filter((e) => e.alive && !e.mount);
const still = () => { sw.input.fire = false; f.throttle = 0; };
let hurt = null;

export const SCENES = {
  arrive: {
    seconds: 6, seat: true, words: 'A planet of theirs has a satellite over it before the first wave',
    set() { stage(8, 'hegemony', 0.2); }, fly() { sw.input.fire = false; f.throttle = 0.5; steer(c.flight.position, 0.03); },
  },
  seen: {
    seconds: 6, words: 'Its dish turns on you. It calls 14 seconds after you arrive',
    set() { stage(8, 'hegemony', 0.1); }, fly() { f.throttle = 0.3; steer(c.flight.position, 0.03); },
    eye: (u) => its(-150 + 50 * u, 105 - 10 * u, -150), at: () => part('dish').flight.position,
  },
  broken: {
    seconds: 7, seat: true, words: 'Break the dish first and it never calls',
    set() { stage(8, 'hegemony', 4); put([60, 90, -420], part('dish').flight.position); },
    fly() { const dish = part('dish'); if (dish.alive) engage(dish); else { sw.input.fire = false; f.throttle = 0.2; steer(dish.flight.position, 0.02); } },
  },
  lighter: {
    seconds: 7, seat: true, words: 'Their first wave then comes later, and a third smaller',
    set() { stage(8, 'hegemony', 3); part('dish').dmg.hull = 1; put([60, 90, -330], part('dish').flight.position); frames(4, () => { engage(part('dish')); return !part('dish').alive; }); still(); if (part('dish').alive) throw new Error('its dish stands'); frames(30, () => raiders().length); point(raiders()[0].flight.position); },
    fly() { const [e] = raiders(); if (e) engage(e); else still(); },
  },
  calls: {
    seconds: 7, words: 'Left alone, it calls them',
    set() { stage(5, 'compact', 10.6); }, fly() { still(); steer(c.flight.position, 0.02); },
    eye: (u) => its(-130 + 50 * u, 60, -200 + 10 * u), at: () => its(0, 25, 0),
  },
  mends: {
    seconds: 8, words: 'While its dish stands it mends their hurt ships',
    set() {
      stage(8, 'compact', 15);
      f.position.copy(its(0, 700, -1500));
      [hurt] = sim.spawnGroup('strafer', c.berths[0].off.clone(), 1, undefined, undefined, { side: 'compact' });
      frames(3);
      hurt.flight.position.copy(c.berths[0].off);
      hurt.dmg.shield = 0; hurt.dmg.hull = 0.2 * hurt.dmg.hullMax;
      f.position.copy(its(0, 700, -1500)); f.velocity.set(0, 0, 0);
      frames(12, () => hurt.satBerth?.held);
      if (!hurt.satBerth?.held) throw new Error(`not held: ${hurt.role} alive ${hurt.alive}, ${Math.round(hurt.dmg.hull)} of ${hurt.dmg.hullMax}, berth ${Boolean(hurt.satBerth)} ${hurt.satSeen}, ${Math.round(hurt.flight.position.distanceTo(c.berths[0].pos))} off, calls ${c.calls}`);
    },
    fly() { still(); f.velocity.set(0, 0, 0); },
    eye: (u) => c.berths[0].pos.clone().addScaledVector(c.berths[0].out, 95).add(v(30 * u, 42, 0)), at: () => c.berths[0].pos,
  },
  apart: {
    seconds: 9, words: 'A great one has three parts to break',
    set() { stage(12, 'hegemony', 5); for (const p of c.vital) p.dmg.hull = p === c.vital[0] ? 60 : 1; for (const p of c.vital.slice(1)) shoot(p); frames(0.3); put([110, 40, -420], its(0, 10, 0)); still(); },
    fly(u) { if (u > 0.15 && c.vital[0].alive) shoot(c.vital[0]); still(); },
    eye: (u) => its(-230 + 90 * u, 110 - 30 * u, -270), at: () => its(0, -5, 0),
  },
};
/** A shot of yours that breaks part `p`. */
function shoot(p) { sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 4), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 }); }
