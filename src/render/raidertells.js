// What a raider's moving parts show of what it is about to do (gen/shipkit/raiders.js), by its role, read off what the sim
// already says of it: `act`, 0 at rest to 1 as it attacks, `spin`, and a kick that is not a gun's.
import { MINE_GAP, ROLE_STATS } from '../sim/ai.js';

const COMES = 0.8;     // a ship flying with no raider's mind (one of your wing) has its guns out this long after a shot (s)
const RESTS = ROLE_STATS.sniper.lance.rest[0] - 0.1; // only a shot has a sniper wait this long or more (s), a frame of it gone
const LIDS = 1.2;      // a frigate's lids lift over this long before it can launch (s)
const ROLL = 0.5;      // a minelayer's next mine rolls up at this share of the way a second once a pass is over
const LAND_FROM = 150, LANDED = 60; // a dropship's engines stand on end, its legs and ramp down, between these heights over the ground…
const LAND_TIME = 1.6; // …taking at least this long (s)
const share = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/**
 * By role, what the ship of an actor's entry shows (into `out`, as motion.js reads it), `since` the seconds since its last
 * shot, `dt` the frame's, `kick(age)` how far a gun is thrown back `age` after its shot. What must be remembered of it is
 * the entry's `own`.
 */
const TELLS = {
  dart(out, { ship }, sim, since) { out.act = ship.ai ? Number(ship.ai.mode === 'attack') : Number(since < COMES); }, // its wings lie back as it comes at you, and stand out as it breaks off
  strafer(out, { ship }, sim, since) { out.act = ship.ai ? Number(ship.ai.mode === 'run') : Number(since < COMES); }, // its guns run out for its run
  rammer(out, { ship }) { out.act = ship.ai?.charge ?? 0; },
  sniper(out, { ship, own }, sim, since, dt, kick) { // its barrel runs out as it charges, and is thrown back by the shot
    const { ai } = ship, aims = ai?.mode === 'aim';
    if (own.locked && !aims && ai.timer >= RESTS) own.loosed = sim.time; // stunned or blind, it lost its aim and did not shoot
    own.locked = aims && ai.locked;
    out.act = aims ? ai.charge : 0;
    out.kick = kick(sim.time - (own.loosed ?? -Infinity));
  },
  minelayer(out, { ship, own }, sim, since, dt) { // its mines move up as the next drop nears: `spin` a whole number more at each
    const { ai } = ship, lays = ai?.mode === 'lay';
    own.laid ??= 0;
    own.spun ??= 0;
    if (lays && ai.gap > own.gap) own.laid++;
    own.gap = lays ? ai.gap : 0;
    out.act = lays ? 1 - ai.gap / MINE_GAP : 0;
    out.spin = own.spun = lays ? own.laid + out.act : Math.min(Math.ceil(own.spun), own.spun + ROLL * dt); // between passes the next one rolls into place
  },
  frigate(out, { ship }, sim, since, dt, kick) { // its lids lift and its missiles run out; the rack kicks as they go
    out.act = ship.ai ? 1 - share(ship.ai.timer, 0, LIDS) : 0;
    out.kick = kick(sim.time - (ship.pivots[0]?.fired ?? -Infinity));
  },
  dropship(out, { ship, own }, sim, since, dt) {
    const { x, y, z } = ship.flight.position;
    const down = ship.landing && sim.terrain ? 1 - share(y - sim.terrain.surfaceAt(x, z), LANDED, LAND_FROM) : 0;
    const most = dt / LAND_TIME;
    out.act = own.down = Math.min(1, Math.max(0, (own.down ?? 0) + Math.min(most, Math.max(-most, down - (own.down ?? 0)))));
  },
};

/** What the ship of actor `entry` shows, into `out` (see TELLS); nothing if it is no raider. */
export function raiderTell(out, entry, sim, since, dt, kick) {
  TELLS[entry.mesh.userData.raider]?.(out, entry, sim, since, dt, kick);
}
