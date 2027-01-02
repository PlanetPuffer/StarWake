// What the place itself does to be heard: the wind of a planet's air and of a comet's trail (one held sound, audio.js
// setWind), a battle on the ground (setGuns), and a dead ship's hull giving as you fly close to it.
import { Vector3 } from 'three';
import { hullGap, nearHull } from '../sim/boss.js';
import { gustStrength } from '../sim/hazards.js';
import { halfWidth, shows } from '../sim/spaceevents.js';

/** The rush of a comet's trail: how strong in it, of the wind a planet's air makes at full boost, and how far outside it (units) it is out of hearing. */
export const RUSH = 0.4;
const FAINT = 300;
const _to = new Vector3();

/** How near `pos` is to the trail of comet `e`, 0 (out of hearing) to 1 (in it). */
function trailNear(e, pos) {
  _to.subVectors(pos, e.from);
  const along = Math.min(e.length, Math.max(0, _to.dot(e.dir))), off = _to.addScaledVector(e.dir, -along).length();
  return Math.min(1, Math.max(0, 1 - (off - halfWidth(e, along / e.length)) / FAINT));
}

/** How hard the wind blows on you, 0 (none) to 1: your speed through a planet's air or its gust, or, in space, a comet's trail. */
export function windOn({ player, playerParams, terrain, hazards, space }) {
  if (!player.alive) return 0;
  if (terrain) return Math.max(Math.min(1, player.flight.velocity.length() / playerParams.boostSpeed), gustStrength(hazards)); // its gusts rise on the same wind
  return space?.kind === 'comet' && shows(space) ? RUSH * trailNear(space, player.flight.position) : 0;
}

const LINE = [90, 700]; // units from where two armies meet, along the ground and up: right in it, and out of its own noise
/** Over a battle on the ground (sim/groundwar.js) whose ground is not decided yet: how near you are to where the two armies meet, 0 to 1; null with none. */
export function lineNear({ player, groundFight: g, terrain }) {
  if (!player.alive || !g?.reckoning || g.ended) return null;
  const { x, y, z } = player.flight.position, off = Math.hypot(g.field.at.u(x, z) - g.front, y - terrain.surfaceAt(x, z));
  return 1 - Math.min(1, Math.max(0, (off - LINE[0]) / (LINE[1] - LINE[0])));
}

const CLOSE = 120, GROANS = 2, APART = 40; // units from its hull, how many times in all, and seconds between them
/** `listen(sim)`, asked every frame: whether the dead ship you are close to groans now. */
export function createGroaning() {
  let of = null, left = 0, next = 0; // the ship, the groans left in it, and when the next may come
  return (sim) => {
    const ship = sim.deadShip, p = sim.player;
    if (ship !== of) [of, left, next] = [ship, ship ? GROANS : 0, 0];
    if (left === 0 || sim.time < next || !p.alive || !nearHull(ship, p.flight.position, CLOSE) || hullGap(ship, p.flight.position) > CLOSE) return false;
    left--;
    next = sim.time + APART;
    return true;
  };
}
