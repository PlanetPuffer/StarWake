// What a raider's moving parts show of what it is about to do (gen/shipkit/raiders.js, oddraiders.js), by its role, read off what the sim
// already says of it: `act`, 0 at rest to 1 as it attacks, `spin`, and a kick that is not a gun's.
import { woundClosed } from '../sim/wound.js';
import { BLADES } from '../sim/ironmawfight.js';
import { landerTell } from './landerlook.js';
import { MINE_GAP, ROLE_STATS, TENDER_TELL, emitterTell, sawRevs, spitTell, stripSpot } from '../sim/ai.js';

const COMES = 0.8;     // a ship flying with no raider's mind (one of your wing) has its guns out this long after a shot (s)
const RESTS = ROLE_STATS.sniper.lance.rest[0] - 0.1; // only a shot has a sniper wait this long or more (s), a frame of it gone
const LIDS = 1.2;      // a frigate's lids lift over this long before it can launch (s)
const ROLL = 0.5;      // a minelayer's next mine rolls up at this share of the way a second once a pass is over
const LAND_FROM = 150, LANDED = 60; // a dropship's engines stand on end, its legs and ramp down, between these heights over the ground…
const LAND_TIME = 1.6; // …taking at least this long (s)
const RING = [0.5, 3];  // a shield drone's ring turns this fast at rest, and while it wards another (radians a second)
const FANS = [16, 26];  // a grazer's lift fans: as it runs, and as it pops up
const LIFT_FANS = [9, 14], RUN_OUT = 0.6; // a warden's lift fans: as it waits, and once it has risen; and its guns take this long to run out (s)
const COIL = [1, 9];    // a rogue pulse drone's coil: at rest, and as its pulse is due
const CHEW = 0.18, CHEW_RATE = 9; // a scavenger's jaws work this far (a share of their gape) and this fast (radians a second) on what it has caught
const BLADE_RATE = 24; // a launcher's blade spins up to this (radians a second)
const TURNS_BEFORE = 1; // a courier's load turns to its next mine over this long before it can drop it (s)
const LIDS_FOR = 1.1, LIDS_TAKE = 0.22; // the old guard's launchers stay open this long after a swarm has left them, and take this long to open or shut (s)
const share = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** A wheel of mines: `spin`, a whole number more for each one laid (told by its `clock`, which jumps up as it is), the next coming round over the clock's last `over` seconds. */
function wheel(out, own, clock, over) {
  own.laid ??= 0;
  if (clock > own.clock) own.laid++;
  own.clock = clock;
  out.spin = own.laid + 1 - share(clock, 0, over);
}

/**
 * By role, what the ship of an actor's entry shows (into `out`, as motion.js reads it), `since` the seconds since its last
 * shot, `dt` the frame's, `kick(age)` how far a gun is thrown back `age` after its shot. What must be remembered of it is
 * the entry's `own`.
 */
const TELLS = {
  dart(out, { ship }, sim, since) { out.act = ship.ai ? Number(ship.ai.mode === 'attack') : Number(since < COMES); }, // its wings lie back as it comes at you, and stand out as it breaks off
  strafer(out, { ship }, sim, since) { out.act = ship.ai ? Number(ship.ai.mode === 'run') : Number(since < COMES); }, // its guns run out for its run
  grazer(out, { ship, own }, sim, since, dt) { // its tips lift and its guns run out as it pops up; its fans turn all the while, faster then
    const up = ship.ai ? Number(ship.ai.charge > 0) : Number(since < COMES); // (its lamps, till its burst is fired)
    out.act = up;
    out.spin = own.spun = ((own.spun ?? 0) + (FANS[0] + (FANS[1] - FANS[0]) * up) * dt) % (Math.PI * 2);
  },
  warden(out, { ship, own }, sim, since, dt) { // its guns run out as it rises, its fans turning faster
    const up = ship.ai ? Number(ship.ai.up) : Number(since < COMES), was = own.out ?? up;
    out.act = own.out = Math.max(0, Math.min(1, was + Math.sign(up - was) * (dt / RUN_OUT)));
    out.spin = own.spun = ((own.spun ?? 0) + (LIFT_FANS[0] + (LIFT_FANS[1] - LIFT_FANS[0]) * out.act) * dt) % (Math.PI * 2);
  },
  rammer(out, { ship }) { out.act = ship.ai?.charge ?? 0; },
  striker(out, { ship, own }, sim, since, dt, kick) { // its collars draw apart as it fills, clap shut as it fires, and its bore is thrown back
    const { ai } = ship;
    if (ai && ai.shots !== own.shots) { if (own.shots !== undefined) own.loosed = sim.time; own.shots = ai.shots; }
    out.act = ai?.mode === 'line' ? ai.charge : 0;
    out.kick = kick(sim.time - (own.loosed ?? -Infinity));
  },
  shutter(out, { ship }) { // the fuller it is the brighter its eye, brightest as it comes at you; it swings open to throw it back
    out.act = ship.ai?.mode === 'shut' ? ship.ai.load : ship.ai?.mode === 'closes' || ship.ai?.mode === 'runs' || ship.ai?.mode === 'opens' ? 1 : 0;
    out.kick = ship.ai?.open ?? 0;
  },
  gunner(out, { ship }) { out.act = ship.ai?.mode === 'lamps' ? ship.ai.charge : ship.ai?.mode === 'fire' ? 0.25 : 0; }, // its light runs up it before its guns begin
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
  lander(out, entry, sim, since, dt) { landerTell(out, entry, dt); },
  shielder(out, { ship, own }, sim, since, dt) { // its ring turns, and its lamps brighten, while it shields another
    out.act = Number(ship.ai?.warding ?? false);
    out.spin = own.spun = (own.spun ?? 0) + RING[out.act] * dt;
  },
  pulsedrone(out, { ship, own }, sim, since, dt) { // its horn opens as its pulse winds up
    out.act = emitterTell(ship);
    out.spin = own.spun = (own.spun ?? 0) + (COIL[0] + (COIL[1] - COIL[0]) * out.act) * dt;
  },
  scavenger(out, { ship }, sim) { // its jaws gape before it spits, and chew between on what it has caught
    out.act = Math.max(spitTell(ship), ship.ai.hoard.length > 0 ? CHEW * (0.5 + 0.5 * Math.sin(sim.time * CHEW_RATE)) : 0);
  },
  buzzsaw(out, { ship }) { out.act = Number(sawRevs(ship)); }, // its guard draws back as it comes for you
  courier(out, { ship, own }) { if (ship.ai) wheel(out, own, ship.ai.gap, TURNS_BEFORE); }, // (a shuttle of yours, drawn the same, lays none)
  tender(out, { ship, own }) { wheel(out, own, ship.ai.timer, TENDER_TELL); },
  aegis(out, { ship }) { out.act = ship.ai.mode === 'aim' ? ship.ai.charge : 0; }, // its lance runs out as it charges
  tetherarm(out, { ship }) { // the arms open as their ship takes aim with its tractor, and close on the pull
    const { ai } = ship.mount.host;
    out.act = ai.mode === 'aim' ? ai.charge : 0;
  },
  beacontender(out, { ship, own }, sim, since, dt) { // its claws open as it nears its berth, and close on the collar there
    const m = sim.mission, want = Number(m.progress > 0.93 && m.docked < 2.5);
    out.act = own.claws = (own.claws ?? 0) + Math.sign(want - (own.claws ?? 0)) * Math.min(Math.abs(want - (own.claws ?? 0)), dt / 1.5);
  },
  oldguard(out, { ship, own }, sim, since, dt, kick) { // its blades stand as the sim has them; its launchers' lids open as he paints with his swarm and stay so till it is away
    out.act = ship.guarding?.open ?? 0;
    const swarm = ship.kit?.secondaries.find((s) => s.id === 'swarm'), left = swarm?.charges ?? 0;
    if (left < own.left) own.loosed = sim.time;
    own.left = left;
    const want = Number(swarm?.phase === 'painting' || sim.time - (own.loosed ?? -Infinity) < LIDS_FOR), was = own.lids ?? 0;
    out.spin = own.lids = was + Math.sign(want - was) * Math.min(Math.abs(want - was), dt / LIDS_TAKE);
  },
  livinghull(out, entry, sim) { out.act = sim.mission.won ? 1 : woundClosed(sim.mission); }, // its plates shut over the wound, pair by pair
  ironmaw(out, { ship }) { // its bow's halves, as far as they stand parted
    out.act = ship.ai.open;
  },
  launcher(out, { ship, own }, sim, since, dt) { // out on its arm when swung astern; the blade in its mouth spins up, and spins on through its burst
    const { mode, t, out: slid } = ship.ai;
    const rate = mode === 'spin' ? BLADE_RATE * (1 - t / BLADES.spin) : mode === 'burst' ? BLADE_RATE : 0;
    out.act = slid;
    out.spin = own.spun = (own.spun ?? 0) + rate * dt;
  },
  reaver(out, { ship }) { // its cutting arm reaches out as it strips a wreck
    const w = ship.ai.wreck, at = w?.alive && !w.stripped && !(ship.stun > 0) ? stripSpot(w, ship.flight.position) : null;
    out.act = Number(at !== null && ship.flight.position.distanceTo(at.pos) <= at.radius + ship.radius + ROLE_STATS.reaver.strip.reach);
  },
};

/** What the ship of actor `entry` shows, into `out` (see TELLS); nothing if it is no raider. */
export function raiderTell(out, entry, sim, since, dt, kick) {
  TELLS[entry.mesh.userData.raider]?.(out, entry, sim, since, dt, kick);
}
