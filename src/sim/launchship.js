// How the Swarm arrives (docs/superpowers/specs/2026-12-24-swarm-design.md §6): a launch ship jumps in side-on, empties its
// racks from the bow to the stern, its three command drones lifting off its back over them, and jumps out. It is a hull that
// stops shots and ships while it is there (the world's solidHulls) and nothing more: it is no enemy, so nothing marks it,
// and nothing hurts it. The swarm steps it (droneswarm.js) and attacks nobody till it has gone.
import { Quaternion, Vector3 } from 'three';
import { CELLS, CRADLES, LAUNCH_SHIP, cellOf } from '../gen/warships/swarm.js';
import { hullOf } from './boss.js';

/** Its clock runs from the moment its jump in is over (hyperspace.js, 0.8 s): about six seconds, both jumps in them. */
export const LAUNCH = Object.freeze({
  first: 0.35, last: 3.6,    // the bow's cells empty at the first, the stern's by the last
  leaves: 4.35, gone: 5.15,  // it turns to its engines, and is gone
  crawl: 12,                 // how fast it makes way meanwhile
  out: 135, clear: 0.5,      // a drone leaves its cell at so many a second, straight, for so long…
  rank: 62, apart: 15,       // …and stands off the flank it left: the first rank so far out, five ranks so far apart
  lift: 74, lifts: 1.5,      // a command drone rises so far off its cradle, in about so long
});

const SOLIDS = Object.freeze([[0, 0, -8, 28, 31, 168], [0, 0, -183, 20, 20, 20], [0, 0, 170, 26, 28, 28], [0, 42, 150, 10, 12, 16]].map((b) => Object.freeze(b))); // its hull, as boxes: middle and half of each
/** A fourth command drone rides between the last two of the three it has cradles for. */
const FOURTH = Object.freeze([0, 48, (CRADLES[1][2] + CRADLES[2][2]) / 2]), cradleOf = (w) => CRADLES[w] ?? FOURTH;
const _p = new Vector3();

/** The launch ship of a swarm of `N` drones at `position`, its bow to `quaternion`'s forward. */
export function createLaunchShip(N, position, quaternion, side) {
  const hull = hullOf({ boxes: SOLIDS }), way = new Vector3(0, 0, -1).applyQuaternion(quaternion);
  const flight = { position: position.clone(), quaternion: quaternion.clone(), velocity: way.clone().multiplyScalar(LAUNCH.crawl) };
  const cells = Array.from({ length: N }, (_, i) => { // drone i hangs in rack i % 3 (with three command drones, its own one's), a rack's from its bow end
    const wing = i % 3, of = Math.ceil((N - wing) / 3), rack = CELLS / 3;
    return cellOf(wing * rack + Math.floor((Math.floor(i / 3) * rack) / of));
  });
  const over = (z) => (z - cells[0].at[2]) / (cellOf(CELLS - 1).at[2] - cells[0].at[2]); // how far along the racks, 0 to 1
  const at = (z) => LAUNCH.first + over(z) * (LAUNCH.last - LAUNCH.first);
  const turned = (out) => out.applyQuaternion(flight.quaternion).add(flight.position);

  return {
    id: null, design: LAUNCH_SHIP.id, side, alive: true, arrival: 0, hull, radius: hull.reach, flight, t: 0, // (its clock: under 0 it is still jumping in, when it comes back)
    /** Whether it is still there to run into: not once it is jumping out. */
    get solid() { return this.t >= 0 && this.t < LAUNCH.leaves; },
    get gone() { return this.t >= LAUNCH.gone; },
    /** Where drone `i` hangs in its cell now, into `out`, and which way it looks, into `nose`. */
    cell(i, out, nose = null) {
      nose?.set(cells[i].side, 0, 0).applyQuaternion(flight.quaternion);
      return turned(out.fromArray(cells[i].at));
    },
    /** When drone `i` leaves its cell, and where it goes to wait, into `out`: in ranks off the flank it left. */
    due: (i) => at(cells[i].at[2]),
    rank(i, out) {
      const { side: s, at: [x, y, z] } = cells[i];
      return turned(out.set(x + s * (LAUNCH.rank + LAUNCH.apart * (Math.floor(i / 3) % 5)), y * 1.7, z * 1.12));
    },
    /** Its racks, bow to stern: when each begins to empty and for how long it does (s). */
    racks: CRADLES.map((_, k) => {
      const from = at(cellOf((k * CELLS) / CRADLES.length).at[2]);
      return { from, lasts: at(cellOf(((k + 1) * CELLS) / CRADLES.length - 1).at[2]) - from };
    }),
    /** The middle of rack `k` now, into `out`. */
    rack: (k, out) => turned(out.set(0, 0, CRADLES[k][2])),
    /** Command drone `w`'s cradle, into `out`; when it lifts off, and where it rises to. */
    cradle: (w, out) => turned(out.fromArray(cradleOf(w))),
    lifts: (w) => at(cradleOf(w)[2]),
    aloft: (w, out) => turned(out.fromArray(cradleOf(w)).add(_p.set(0, LAUNCH.lift, 0))),
    step(dt) {
      this.t += dt;
      flight.position.addScaledVector(flight.velocity, dt);
    },
  };
}
