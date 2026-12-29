// The flares an improved capital throws in a battle, and a command crawler of the ground war (warcrawler.js, which hands in its own racks and numbers) (docs/superpowers/specs/2026-12-23-capital-tab-design.md, "A third
// improvement for each part"): as the enemy's missiles come at it, a handful out of the racks on that flank, ahead of
// them, each burning a moment and setting off any that passes near. Its decoys are for bombers (see capitalguard.js).
// What burns is listed in `cap.crew` for the view (render/capitalguards.js). It draws from no stream.
import { Quaternion, Vector3 } from 'three';
import { hullPoint, toLocal } from './boss.js';
import { segmentSphereHit } from './collision.js';
import { hostile } from './sides.js';

/** Where its racks stand on each design, one at each of `zs` on both flanks (drawn by render/capitallook.js). */
export const FLARE_RACKS = Object.freeze({ meridian: { x: 82, y: 0, zs: [-137, 135] }, bastion: { x: 126.5, y: 0, zs: [-48, 42] } });
/** It throws them this many times a battle, so many at once… */
export const FLARE_THROWS = 4;
export const FLARES = 6;
/** …when this many missiles are on their way to it, one of them this near what it goes for, and not again for so long. */
export const FLARES_FOR = 3;
export const FLARE_NEAR = 220;
export const FLARE_GAP = 25;
/** One burns this long, this fast, and sets off a missile that passes this near it. */
export const FLARE_TIME = 2.5;
export const FLARE_SPEED = 130;
export const FLARE_REACH = 16;

/** Whether `shot` is an enemy's of `cap`'s, yours or one you left (oldship.js). */
export const firedAt = (cap, sim, shot) => (shot.owner === 'enemy' ? Boolean(shot.side) && hostile(shot.side, cap.side) : cap.side !== sim.ship.side);

const _at = new Vector3(), _local = new Vector3(), UPRIGHT = Object.freeze(new Quaternion());

/** The mouth of the rack of capital `cap` nearest to where `first` comes from, on that side. */
function rackOf(cap, first) {
  const { x, y, zs } = FLARE_RACKS[cap.design], s = Math.sign(toLocal(cap, first.pos, _local).x) || 1, z = zs.reduce((a, b) => (Math.abs(b - _local.z) < Math.abs(a - _local.z) ? b : a));
  return hullPoint(cap, new Vector3(s * (x + 9), y, z), new Vector3());
}

/**
 * `cap`'s flares in `sim`, `emit` its events: `step(dt)` each step. It throws `throws` times, with `from` missiles on their way to it, `gap` s apart. What else than a capital throws them says which are `theirs`, which are `aimed` at it,
 * and the `mouth` they leave by toward missile `first`, or null with no rack there.
 */
export function createFlares(cap, { sim, emit, newId }, {
  throws = FLARE_THROWS, from = FLARES_FOR, gap = FLARE_GAP, mouth: mouthFor = (first) => rackOf(cap, first), aimed = (o) => o.target?.mount?.host === cap,
  theirs = (o) => o.kind === 'missile' && firedAt(cap, sim, o),
} = {}) {
  const burning = [], coming = [];
  let wait = 0;
  const note = (o) => { if (theirs(o) && aimed(o)) coming.push({ o, d: o.pos.distanceTo(o.target.flight.position) }); };

  /** Thrown at `missiles`, nearest first, from the racks on the side the first comes from (…that has one): each to where it meets one of them. */
  function toss(missiles) {
    let mouth = null;
    for (let i = 0; !mouth && i < missiles.length && coming[i].d < FLARE_NEAR; i++) mouth = mouthFor(missiles[i]);
    if (!mouth) return;
    for (let i = 0; i < FLARES; i++) {
      const o = missiles[i % missiles.length], flown = Math.min(FLARE_TIME, o.pos.distanceTo(mouth) / (FLARE_SPEED + o.speed));
      const way = _at.copy(o.pos).addScaledVector(o.vel, flown).sub(mouth).normalize();
      const velocity = way.clone().multiplyScalar(FLARE_SPEED).add(cap.flight.velocity);
      burning.push({ id: newId(), kind: 'flare', alive: true, left: FLARE_TIME, flight: { position: mouth.clone(), quaternion: UPRIGHT.clone(), velocity } });
    }
    cap.crew.push(...burning);
    wait = gap;
    emit({ type: 'flaresOut', id: cap.id, pos: mouth, first: throws-- === FLARE_THROWS });
  }

  return {
    step(dt) {
      wait -= dt;
      if (throws > 0 && wait <= 0) {
        coming.length = 0;
        sim.ordnance.forEachActive(note);
        coming.sort((a, b) => a.d - b.d || a.o.index - b.o.index);
        if (coming.length >= from && coming[0].d < FLARE_NEAR) toss(coming.map((c) => c.o));
      }
      if (burning.length === 0) return;
      for (const g of burning) {
        g.flight.position.addScaledVector(g.flight.velocity, dt);
        if ((g.left -= dt) <= 0) g.alive = false;
      }
      sim.ordnance.forEachActive((o) => {
        if (!theirs(o)) return;
        const g = burning.find((f) => f.alive && segmentSphereHit(o.prev, o.pos, f.flight.position, FLARE_REACH) !== null);
        if (!g) return;
        g.alive = false;
        emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone() });
        sim.ordnance.kill(o);
      });
      if (burning.every((g) => !g.alive)) burning.length = 0;
    },
  };
}
