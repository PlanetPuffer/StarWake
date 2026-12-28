// The Dreadnought's roll (src/sim/dreadnought.js ROLL): in its second stage, from sector 4 on, it brings the gun row nearer
// you up, from outside and from the pilot's seat over its racks, that row fires, and it is level again before its beam.
//
//   npm run film -- dreadnought-roll <out>
import { boss, f, point, run, sim, sw, v } from '../kit.js';

let ship, right, ahead; // the Dreadnought; its own right and its way, as it would lie level
const level = () => { ahead = v(0, 0, -1).applyQuaternion(ship.flight.quaternion).setY(0).normalize(); right = v(-ahead.z, 0, ahead.x); };
/** `[right, up, aft]` of it, were it level, in the world. */
const off = (x, y, z) => ship.flight.position.clone().addScaledVector(right, x).addScaledVector(ahead, -z).add(v(0, y, 0));
/** The same place, climbing and diving with it but not rolling: a camera's. */
const by = (x, y, z) => {
  const way = v(0, 0, -1).applyQuaternion(ship.flight.quaternion);
  return ship.flight.position.clone().addScaledVector(right, x).addScaledVector(way, -z).addScaledVector(right.clone().cross(way), y);
};
/** You held there, your nose on `at` (its own `[right, up, aft]`). */
function hold(where, at) {
  level();
  for (const e of sim.enemies) if (e !== ship && e.mount?.host !== ship) e.alive = false;
  f.position.copy(off(...where));
  f.velocity.copy(ship.flight.velocity);
  point(off(...at));
}
/** Its hull taken to the mark `share`, and one shot past it, as you do it. */
function mark(share) {
  ship.dmg.staying.seal = 0;
  ship.dmg.shield = 0;
  ship.dmg.hull = (share + 0.001) * ship.dmg.hullMax;
  sim.projectiles.spawn({ pos: ship.flight.position.clone().add(v(0, 0, 0.5)), vel: v(0, 0, -60), damage: 500, owner: 'player', life: 1, radius: 0.6 });
  run(0.2);
}
/** It in its second stage by a bright star, you out abeam of it on the side in the light, and `over` seconds more held over its gun row there. */
function second(over = 0) {
  boss('dreadnought', { n: 8, ahead: 500, sectorSeed: 29 });
  ship = sim.boss;
  level();
  lit = Math.sign(v(...sim.plan.star.pos).sub(ship.flight.position).dot(right));
  for (let t = 0; t < 6; t += 0.1) { hold(ABEAM(), [0, 0, 0]); quiet(); sw.advance(0.1); }
  mark(0.65);
  for (let t = 0; t < 7; t += 0.1) { hold(ABEAM(), [0, 0, 0]); quiet(); rests(3); sw.advance(0.1); }
  for (let t = 0; t < over; t += 0.1) { hold(OVER(), RACKS()); quiet(); rests(3); sw.advance(0.1); }
}
let lit; // 1: its right side is the one in the light, -1: its left
const ABEAM = () => [lit * 420, 90, 0], OVER = () => [lit * 50, 190, 60], RACKS = () => [0, 36, -30];
const rests = (seconds) => { for (const side of ['right', 'left']) ship.ai.broadsides[side].rest = seconds; };
const quiet = () => { ship.ai.salvo = Math.max(ship.ai.salvo, 3); };
/** You flying up over its row in the light, from astern to its bow, your nose down on its deck ahead. */
const along = (u) => { const aft = 210 - 200 * u; hold([lit * 62, 140, aft], [lit * 14, 30, aft - 150]); };

export const SCENES = {
  outside: {
    seconds: 7.5, rigid: true, words: 'Fly over its guns, and it rolls to bring them up at you', set: () => second(),
    fly: () => { quiet(); rests(3); hold(OVER(), RACKS()); },
    eye: () => by(lit * 170, 55, -270), at: () => by(0, -25, -40),
  },
  seat: {
    seconds: 8.5, seat: true, words: 'The same from your seat, flying up over its deck', set: () => { second(); along(0); run(0.3); },
    fly: (u) => { quiet(); rests(3); along(u); },
  },
  fires: {
    seconds: 5.5, rigid: true, words: 'Stay there, and the whole row fires', set: () => { second(8); rests(0.6); },
    fly: () => { quiet(); hold(OVER(), RACKS()); },
    eye: () => by(lit * 230, 95, -150), at: () => by(lit * 20, 25, 10),
  },
  beam: {
    seconds: 8, rigid: true, words: 'It rolls level again, and only then charges its beam', set: () => { second(7); mark(0.3); ship.ai.beam.timer = 3; },
    fly: () => hold([lit * 90, 60, -480], [0, 0, -200]),
    eye: () => by(lit * 190, 60, -330), at: () => by(0, -25, -90),
  },
};
