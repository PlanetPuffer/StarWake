// What a city's traffic (sim/citytraffic.js) does when it is hit, in fire and smoke: its events, and the trails of what comes down or limps on.
import { Vector3 } from 'three';
import { fallen } from '../sim/citytraffic.js';
import { emitAlong } from './effects.js';

/** For each kind: how big the hit that ends it bursts, how big it bursts where it comes down, and its trail's puffs' size (0: none) and how far apart they are, over how much of its length (0 or none: from its middle). */
const FIRE = {
  car: { burst: 0.55, lands: 0.3, puff: 1.1, apart: 4 }, hauler: { burst: 0.9, lands: 0.8, puff: 2.2, apart: 3 }, shuttle: { burst: 1.7, lands: 1.9, puff: 4, apart: 3 },
  liner: { burst: 2.4, lands: 3.4, puff: 9, apart: 1.6, long: 34 }, airship: { burst: 2.2, lands: 2.6, puff: 7, apart: 1.6, long: 20 },
};
const LIMP = 14; // puffs a second from a big one that is hurt and flies on, and from what burns where it came down…
const PYRE = 8;  // …for so long

export function createTrafficFalls(sim, effects) {
  const trails = new Map(), pyres = [], at = new Vector3(), place = {};
  let due = 0;
  return {
    /** One `traffic` event. */
    told({ what, kind, pos }) {
      const { burst, lands, puff } = FIRE[kind];
      if (what === 'hit') effects.hullHit(pos);
      else if (what === 'land') {
        effects.explosion(pos, lands);
        effects.debris(pos, 3 + 4 * lands);
        if (puff > 3) pyres.push({ pos: new Vector3(pos.x, pos.y + 1, pos.z), puff, left: PYRE });
      } else {
        effects.explosion(pos, burst);
        if (puff > 2) effects.sparks(pos, false, 'strong');
      }
    },
    /** A frame's trails: `seen` is the sim's time as the frame shows it. */
    sync(dt, seen) {
      const { falling, smoking } = sim.traffic;
      for (const { craft, fall } of falling) {
        const { puff, apart, long = 0 } = FIRE[craft.kind];
        fallen(fall, seen, at);
        const last = trails.get(fall);
        if (!last) {
          trails.set(fall, { pos: at.clone(), carry: 0 });
          continue;
        }
        sim.traffic.whereIs(craft, craft.gone, place); // (the way it lay)
        last.carry = emitAlong(last.pos, at, apart, last.carry, (p) => {
          const on = (Math.random() - 0.5) * long * (fall.halves ? 1 : 0.4);
          p.x += place.ax * on; p.z += place.az * on;
          effects.damageSmoke(p, puff, 2.6, 'black');
          effects.damageFlame(p, puff * 0.9);
        });
        last.pos.copy(at);
      }
      if (trails.size > falling.length) for (const f of trails.keys()) if (!falling.some(({ fall }) => fall === f)) trails.delete(f);
      for (let i = pyres.length - 1; i >= 0; i--) if ((pyres[i].left -= dt) <= 0) pyres.splice(i, 1);
      if (!smoking.length && !pyres.length) return;
      for (due += dt * LIMP; due >= 1; due--) {
        for (const c of smoking) {
          sim.traffic.whereIs(c, seen, place);
          const back = -10 + Math.random() * 16;
          at.set(place.x + place.ax * back, place.y + 4, place.z + place.az * back);
          effects.damageSmoke(at, 5.5, 2.6, 'black');
          effects.damageFlame(at, 3.5);
        }
        for (const { pos, puff, left } of pyres) {
          at.set(pos.x + (Math.random() - 0.5) * puff, pos.y + Math.random() * 2, pos.z + (Math.random() - 0.5) * puff);
          effects.damageFlame(at, puff * 0.6 * Math.min(1, left / 3));
          effects.pyre(at, puff * 0.8);
        }
      }
    },
  };
}
