// The two navies' cruisers stood ahead of you to look at, by a debug key: drawn only, nothing meets them. Gone once a
// battle brings them (the cruisers design, build 2).
import { Quaternion, Vector3 } from 'three';
import { CRUISER_PLANS } from '../gen/cruiserplan.js';

const AHEAD = 330;   // this far ahead of you, broadside
const EVERY = 10, CHARGING = 6, BACK = 1.5; // the great gun: a shot this often, charged over so long, run out again in so long (seconds)
const SWEEP = 0.6;   // its guns look this far round to either side (radians), slowly
const SHOWN = Object.values(CRUISER_PLANS).flatMap(({ design, name }) => [[design, 'whole', name], [design, 'hurt', `${name} HURT`], [design, 'broken', `${name} BREAKING UP`]]);

/** Steps the show of `cruisers` (cruiser.js createCruisers): `next(flight)` ahead of your ship, returning what it shows. */
export function createCruiserShow(cruisers) {
  let step = -1, clock = 2 * BACK; // no shot as it appears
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
        let lamp = 0, gun = 0;
        const since = clock % EVERY, works = SHOWN[step][1] === 'whole'; // from its last shot; hurt, its gun is broken
        state.charge = !works ? 0 : Math.max(0, 1 - (EVERY - since) / CHARGING);
        state.recoil = !works ? 0 : Math.max(0, 1 - since / BACK);
        for (const m of plan.mounts) (m.kind === 'lamp' ? state.lamps[lamp++] : state.guns[gun++]).yaw = m.rest + SWEEP * Math.sin(clock * 0.4 + lamp + gun);
        pose();
      }
    },
  };
}
