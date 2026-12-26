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
/** It in its second stage, you out abeam of it, and `over` seconds more held over its near gun row. */
function second(over = 0) {
  boss('dreadnought', { n: 8, ahead: 500 });
  ship = sim.boss;
  for (let t = 0; t < 6; t += 0.1) { hold([420, 30, 0], [0, 0, 0]); sw.advance(0.1); }
  mark(0.65);
  for (let t = 0; t < 7; t += 0.1) { hold([420, 30, 0], [0, 0, 0]); ship.ai.broadsides.right.rest = 3; sw.advance(0.1); }
  for (let t = 0; t < over; t += 0.1) { hold(OVER, RACKS); sw.advance(0.1); }
}
const OVER = [50, 190, 60], RACKS = [0, 36, -30];
const quiet = () => { ship.ai.salvo = Math.max(ship.ai.salvo, 3); };

export const SCENES = {
  outside: {
    seconds: 7.5, rigid: true, words: 'Fly over its guns, and it rolls to bring them up at you', set: () => second(),
    fly: () => { quiet(); ship.ai.broadsides.right.rest = 3; hold(OVER, RACKS); },
    eye: () => by(110, 85, -255), at: () => by(5, 22, 0),
  },
  seat: {
    seconds: 7.5, seat: true, words: 'The same from your seat, over its missile racks', set: () => { second(); hold(OVER, RACKS); run(0.3); },
    fly: () => { quiet(); ship.ai.broadsides.right.rest = 3; hold(OVER, RACKS); },
  },
  fires: {
    seconds: 6, rigid: true, words: 'Stay there, and the whole row fires', set: () => { second(7); ship.ai.broadsides.right.rest = 0.5; },
    fly: () => { quiet(); hold(OVER, RACKS); },
    eye: () => by(190, 70, -190), at: () => by(35, 60, 10),
  },
  beam: {
    seconds: 8, rigid: true, words: 'It rolls level again, and only then charges its beam', set: () => { second(7); mark(0.3); ship.ai.beam.timer = 3; },
    fly: () => hold([90, 60, -480], [0, 0, -200]),
    eye: () => by(120, 60, -370), at: () => by(0, 5, -130),
  },
};
