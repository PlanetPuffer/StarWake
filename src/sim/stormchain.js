// A Storm Fort's chain lightning (docs/superpowers/specs/2026-12-25-storm-fort-design.md, §8): gas laid after a ship, as a
// bolt's is, that then feels its way on from where it ends to whatever is near: a ship, the next, a rock. It hangs there for all
// to see, and lightning runs the whole of it at once. Well off its end there is nothing for it to catch; with nobody near you it
// stops at you; a rock in its way, or a big one nearer than the next ship, takes it into the ground. The rules only: whom
// it is for is stormfortfight.js's, how it is drawn render/stormlight.js's.
import { Vector3 } from 'three';

/**
 * Its gas follows them for `grow` and holds still for `hold` (by phase); then it runs into whoever is within `catches` of its end, and on from each to the
 * nearest within `jump` that it has not run through, `most` in all. It does `damage` to the first ship, and `more` to each after than to the one
 * before. A rock `earths` or more across its half takes all of it; a smaller one passes it on.
 */
export const CHAIN = Object.freeze({ grow: 1.2, hold: [1.05, 1.05, 0.95], reach: 1100, catches: 42, jump: 135, most: 6, damage: 14, more: 4, earths: 13, fades: 0.7 });

const _hit = new Vector3(), _way = new Vector3();

/** A chain from coil `part` (null: the spire) at `from`, begun at `who`, in `phase`; its lightning comes at `t` 0, down to `to`. As a bolt, but for where it runs on to. */
export function layChain(part, who, from, phase, serial) {
  const hold = CHAIN.hold[phase - 1];
  return { of: CHAIN, part, who, t: -(CHAIN.grow + hold), hold, from, mark: who.flight.position.clone(), end: new Vector3(), earthed: false, to: null, links: [], n: 0, serial };
}

/** Whether `c`'s gas still follows whom it is for. */
export const chainFollows = (c) => c.t < -c.hold;
/** Whether `c` has yet to be over, or cut off with its coil before it struck. */
export const chainStands = (c) => c.t < CHAIN.fades && (c.to || c.part === null || c.part.alive);

const met = (c, x) => { for (let i = 0; i < c.n; i++) if (c.links[i].who === x || c.links[i].rock === x) return true; return false; };

/** Lays the first `n` of `c`'s `links`, what it would run through now: `{ at, who: a ship, or null for a rock }`; `end`: where its gas ends, `earthed` in what stands in the way. */
function trace(c, { each, radius, rocks, stopped }) {
  c.n = 0;
  c.earthed = stopped(c.from, c.mark, _hit);
  c.end.copy(c.earthed ? _hit : c.mark);
  if (c.earthed) return;
  for (let from = c.end, reach = CHAIN.catches; c.n < CHAIN.most; reach = CHAIN.jump) {
    let near = reach, who = null, rock = null;
    each((o) => {
      const d = o.flight.position.distanceTo(from) - radius(o);
      if (d < near && !met(c, o)) [near, who] = [d, o];
    });
    rocks(from, reach, (r) => {
      const d = r.pos.distanceTo(from) - r.radius;
      if (d < near && !met(c, r)) [near, who, rock] = [d, null, r];
    });
    if (!who && !rock) return;
    const link = (c.links[c.n++] ??= { at: new Vector3(), who: null, rock: null });
    link.who = who;
    link.rock = rock;
    if (who) link.at.copy(who.flight.position);
    else link.at.copy(rock.pos).addScaledVector(_way.copy(from).sub(rock.pos).normalize(), rock.radius); // on its near side
    if (rock?.radius >= CHAIN.earths) return;
    from = link.at;
  }
}

/** Chain `c` a step on: feeling its way while it hangs, then its lightning through all it has found, once. `io`: stormfortfight.js stepStorm's. */
export function stepChain(ship, c, dt, io) {
  c.t += dt;
  if (c.to) return;
  trace(c, io);
  if (c.t < 0) return;
  c.to = c.end.clone();
  io.emit('chain', c.from.clone(), null, (c.n ? c.links[c.n - 1].at : c.end).clone());
  let from = c.from, harm = CHAIN.damage;
  for (let i = 0; i < c.n && ship.alive; i++) {
    const { at, who } = c.links[i];
    if (who) {
      io.damage(who, harm, at.clone(), _way.copy(from).sub(at).normalize().clone(), ship);
      harm += CHAIN.more;
    }
    from = at;
  }
}
