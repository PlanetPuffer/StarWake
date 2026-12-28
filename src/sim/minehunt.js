// Mines that hunt, one rule for every mine, yours and theirs (the owner's of 2026-12-23): once armed, a mine sleeps
// until a foe it can see comes within its `reach`, says so (`mineWake`), and goes after it, gathering way at its
// `accel` up to its `speed`. So it can be outrun by a boost, turned inside of, led into a rock or shot. It lets go of a
// ship that gets LOSE times its reach away, hides or dies, and has `chase` seconds of thrust in all: then it is an
// ordinary mine again, lying where it stops. Asleep or awake, it blows for a foe within its fuse.
import { Vector3 } from 'three';
import { leadTarget, targetable } from './ai.js';
import { eachNear } from './broadphase.js';

/** A mine after a ship keeps after it out to this many times the reach that woke it. */
export const LOSE = 1.5;

/** What of a mine's numbers `m` (an item's, an enemy's) it hunts by, for its spawn. */
export const hunting = ({ reach, speed, accel, chase }) => ({ reach, speed, accel, chase });

const _aim = new Vector3();
const _want = new Vector3();

/** One step of a chase (ordnance.js): `o` gathers way toward where its target will be, and its thrust runs down. */
export function pursue(o, dt) {
  const { position, velocity } = o.target.flight;
  o.chase -= dt;
  if (!leadTarget(o.pos, position, velocity, o.speed, _aim)) _aim.copy(position);
  _want.copy(_aim).sub(o.pos).setLength(o.speed).sub(o.vel);
  o.vel.add(_want.clampLength(0, o.accel * dt));
}

/**
 * `meet(mine)` for `sim`, each step once the mines have moved. The world hands in `foesFor` (whom a mine can hurt, see
 * broadphase.js), `passes` (whom your side's fire leaves alone: see passes.js), `sheltered(shot, at, ship)` (behind a dome or a wall from there), `hitsTerrain`, `burst`, `emit` and
 * `scale`, the share of a ship's radius a hit reaches.
 */
export function createMineHunt(sim, { foesFor, passes, sheltered, hitsTerrain, burst, emit, scale }) {
  const at = new Vector3();
  let mine = null, near = null, gap = 0, kept = false; // the mine being asked about, the nearest foe it may chase, and whether it still may its target
  /**
   * A ship the mine leaves alone: one there is nothing to see of; for your side's, one its owner would not fire on; and
   * for an ally's, one fenced off (a boss, its parts and adds: yours to fight).
   */
  const spares = (e) => (mine.owner === 'enemy' ? !targetable(e) || Boolean(e.unseen) : passes(mine, mine.pos, e) || (mine.owner === 'wing' && Boolean(e.fenced)));
  const within = (e, d) => {
    if (d < mine.fuse && !sheltered(mine, mine.pos, e)) return true;
    if (mine.chase <= 0 || d > (e === mine.target ? mine.reach * LOSE : mine.reach) || spares(e)) return false;
    if (e === mine.target && e.id === mine.targetId) kept = true;
    if (d < gap) {
      near = e;
      gap = d;
    }
    return false;
  };
  const letGo = (o) => {
    o.target = null;
    o.targetId = -1;
  };

  return function meet(o) {
    if (o.justArmed) emit({ type: 'mineArm', pos: o.pos.clone() });
    if (o.arm > 0) return;
    if (o.target && hitsTerrain(o.prev, o.pos, at)) return burst(o, at, 'mine'); // led into a rock
    const decoy = o.target !== null && o.target === sim.decoy && o.chase > 0; // pulled to it (see the world's pullMissiles)
    if (decoy && o.pos.distanceTo(o.target.flight.position) < o.fuse) return burst(o, o.pos, 'mine');
    mine = o;
    near = null;
    gap = Infinity;
    kept = false;
    if (eachNear(foesFor(o.owner, o.side), o.pos, Math.max(o.fuse, o.chase > 0 ? o.reach * LOSE : 0), scale, within)) return burst(o, o.pos, 'mine');
    if (decoy || kept) return;
    if (!near) return letGo(o);
    emit({ type: 'mineWake', pos: o.pos.clone(), owner: o.owner, on: near.id });
    o.target = near;
    o.targetId = near.id;
  };
}
