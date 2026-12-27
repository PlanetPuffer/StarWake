// What a city's traffic (sim/citytraffic.js) does when it is hit, in fire and smoke: its events, and the trails of what comes down or limps on.
import { Vector3 } from 'three';
import { fallen } from '../sim/citytraffic.js';
import { emitAlong } from './effects.js';

/** For each kind: how big the hit that ends it bursts, how big it bursts where it comes down, and its trail's puffs' size (0: none) and how far apart they are. */
const FIRE = {
  car: { burst: 0.55, lands: 0.3, puff: 0.9, apart: 5 }, hauler: { burst: 0.9, lands: 0.8, puff: 1.8, apart: 4 }, shuttle: { burst: 1.7, lands: 1.9, puff: 3, apart: 4 },
  liner: { burst: 2.2, lands: 3, puff: 5, apart: 4 }, airship: { burst: 2, lands: 2.2, puff: 4.5, apart: 4 },
};
const LIMP = 9; // puffs a second from a big one that is hurt and flies on

export function createTrafficFalls(sim, effects) {
  const trails = new Map(), at = new Vector3(), place = {};
  let due = 0;
  return {
    /** One `traffic` event. */
    told({ what, kind, pos }) {
      const { burst, lands, puff } = FIRE[kind];
      if (what === 'hit') effects.hullHit(pos);
      else if (what === 'land') {
        effects.explosion(pos, lands);
        effects.debris(pos, 3 + 4 * lands);
      } else {
        effects.explosion(pos, burst);
        if (puff > 2) effects.sparks(pos, false, 'strong');
      }
    },
    /** A frame's trails: `seen` is the sim's time as the frame shows it. */
    sync(dt, seen) {
      const { falling, smoking } = sim.traffic;
      for (const { craft, fall } of falling) {
        const { puff, apart } = FIRE[craft.kind];
        fallen(fall, seen, at);
        const last = trails.get(fall);
        if (!last) {
          trails.set(fall, { pos: at.clone(), carry: 0 });
          continue;
        }
        last.carry = emitAlong(last.pos, at, apart, last.carry, (p) => {
          effects.damageSmoke(p, puff, 1.6, 'black');
          effects.damageFlame(p, puff * 0.8);
        });
        last.pos.copy(at);
      }
      if (trails.size > falling.length) for (const f of trails.keys()) if (!falling.some(({ fall }) => fall === f)) trails.delete(f);
      if (!smoking.length) return;
      for (due += dt * LIMP; due >= 1; due--) for (const c of smoking) {
        sim.traffic.whereIs(c, seen, place);
        const back = -6 + Math.random() * 12;
        at.set(place.x + place.ax * back, place.y + 3, place.z + place.az * back);
        effects.damageSmoke(at, 3.2, 1.8, 'dark');
        effects.damageFlame(at, 1.6);
      }
    },
  };
}
