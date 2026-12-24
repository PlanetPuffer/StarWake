// The two navies' cruisers stood ahead of you to look at, by a debug key: drawn only, nothing meets them. Gone once a
// battle brings them (the cruisers design, build 2).
import { Quaternion, Vector3 } from 'three';
import { CRUISER_PLANS } from '../gen/cruiserplan.js';
import { restOf } from './cruiser.js';

const AHEAD = 330;   // this far ahead of you, broadside
const SWEEP = 0.6;   // its guns look this far round to either side (radians), slowly
const SHOWN = Object.values(CRUISER_PLANS).flatMap(({ design, name }) => [[design, 'whole', name], [design, 'hurt', `${name} HURT`], [design, 'broken', `${name} BREAKING UP`]]);

/** Steps the show of `cruisers` (cruiser.js createCruisers): `next(flight)` ahead of your ship, returning what it shows. */
export function createCruiserShow(cruisers) {
  let step = -1, clock = 0;
  return {
    next({ position, quaternion }) {
      step = (step + 1) % (SHOWN.length + 1);
      const [design, how, said] = SHOWN[step] ?? [];
      if (!design || how === 'whole') cruisers.clear();
      if (!design) return 'NO CRUISER';
      if (how === 'whole') cruisers.add(design, { position: new Vector3(0, 0, -AHEAD).applyQuaternion(quaternion).add(position), quaternion: quaternion.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -1.2)) });
      const [ship] = cruisers.ships, vital = ship.plan.parts.filter((p) => p.vital);
      if (how === 'hurt') for (const p of [...vital.filter((_, i) => i % 2 === 0), ...ship.plan.parts.filter((q) => !q.vital).slice(0, 1)]) ship.hurt(p.name);
      if (how === 'broken') { for (const p of vital) ship.hurt(p.name); ship.breakUp(); }
      return said.toUpperCase();
    },
    update(dt) {
      clock += dt;
      for (const { plan, state, pose } of cruisers.ships) {
        const rest = restOf(plan);
        for (const kind of ['lamps', 'guns']) state[kind].forEach((m, i) => { m.yaw = rest[kind][i].yaw + SWEEP * Math.sin(clock * 0.4 + i); });
        pose();
      }
    },
  };
}
