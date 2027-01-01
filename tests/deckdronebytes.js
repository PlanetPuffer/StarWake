// The heap bytes a step of the Compact destroyer's racks leaves with all six drones out (`step`), or a frame of their picture (`frame`).
// Run by deckdrones.test.js in its own process, with --no-concurrent-recompilation (why: salvobytes.js).
import { Object3D, Vector3 } from 'three';
import { createDestroyers } from '../src/render/destroyerview.js';
import { stepRacks } from '../src/sim/deckdrones.js';
import { sixOut } from './deckdronekit.js';
import { DT } from './simkit.js';

const GOES = 4000, { ship, io, out } = sixOut();
/** The least a go `each()` leaves, warmed up. */
function bytes(each) {
  for (let i = 0; i < 3 * GOES; i++) each();
  let least = Infinity;
  for (let k = 0; k < 8; k++) {
    gc();
    const was = process.memoryUsage().heapUsed;
    for (let i = 0; i < GOES; i++) each();
    least = Math.min(least, (process.memoryUsage().heapUsed - was) / GOES);
  }
  return least;
}
if (process.argv[2] === 'step') {
  const each = bytes(() => stepRacks(ship, DT, io));
  console.log(JSON.stringify({ each, out: out.length, there: out.filter((e) => e.deck.there).length, shots: io.shots }));
} else {
  const view = createDestroyers(new Object3D(), new Vector3(1, 0, 0)), eye = new Vector3(0, 0, 200);
  ship.attacks.racks.list[1].full = true;
  view.stand(ship);
  const poses = out.slice(0, 4).map((e) => view.drone(e)), frame = () => view.drones.update(1e-6, eye);
  view.droneEnds(poses[3], false);
  stepRacks(ship, DT, io);
  frame();
  const { drawn } = view.drones;
  console.log(JSON.stringify({ each: bytes(frame), drawn }));
}
