// The encounters show's stand-in pilot (see sim/show.js): a small general bot, the same for every encounter. Its
// controls each step come from the show's sim and what it staged alone: it draws no random numbers and keeps no
// memory (its velocity says whether it is on its way in or out), so asking it twice changes nothing.
import { Vector3 } from 'three';
import { ROLE_STATS } from './ai.js';
import { forwardOf, upOf } from './flight.js';
import { STRUCTURES } from '../gen/sites.js';
import { bodily } from './boss.js';

export const OPENING = 3;        // seconds the stand-in holds fire while it closes, so an opening reads
const FIRE_RANGE = 450;          // it fires its primary on a target this close…
const FIRE_CONE = 0.97;          // …within this (a cosine) of its nose
const ENGAGE = [60, 120];        // a flier is kept this far off (past its radius): it passes inside the near end, turns at the far
const PASS = [120, 420];         // a ground target is passed over: flown past inside the first (flat), turned at the second
const BOSS_GAP = [60, 220];      // a boss's target is kept this far past its radius
const ZONE_CLEAR = 100;         // it keeps this far outside any danger zone, boosting straight out of one it comes within
const LAUNCHED_NEAR = 150;       // a launched ship (a fighter, a spore) this close is shot first
const LOW = 25;                  // over a surface it climbs when this near the ground, under it or LOOK_AHEAD seconds on…
const LOOK_AHEAD = [1, 2];
const CLIMB = 0.5;               // …aiming at least this far up
const CRUISE = 90;               // past a ground target it climbs back to this height over the ground
const SECONDARY_EVERY = 5;       // seconds: the selected secondary is held this long into each cycle…
const SECONDARY_HOLD = 1.6;      // …and let go, so a lock fires
const SECONDARY_CONE = 0.9;
const MISSILE_NEAR = 200;        // flares go when an enemy missile is this close
const REPAIR_BELOW = 0.5;        // repair runs below this share of the hull
const PULSE = 0.25;              // a wanted module's key goes down and up this often, so it presses again once ready

const UP = new Vector3(0, 1, 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** How high flight `f` is over the highest ground under it and along its course LOOK_AHEAD seconds on. */
const clearanceOf = (sim, f) => f.position.y - Math.max(...[0, ...LOOK_AHEAD]
  .map((s) => sim.terrain.surfaceAt(f.position.x + f.velocity.x * s, f.position.z + f.velocity.z * s)));

/** Where the stand-in aims at `t` (a ship, a structure or a rock) and its size. */
function aimPoint(t) {
  if (t.flight) return { at: t.flight.position, size: t.radius };
  if (t.kind) return { at: new Vector3(t.x, t.y + STRUCTURES[t.kind].height / 2, t.z), size: STRUCTURES[t.kind].radius };
  return { at: t.pos, size: t.radius };
}

/**
 * What the stand-in goes for: a launched ship closing within LAUNCHED_NEAR; else a boss's first standing guard it
 * can see, then its hull (as the boss tests' pilot does), or split into shards (see shatter.js) its nearest shard;
 * else the nearest staged ship, structure or derelict.
 */
export function targetOf({ sim, staged }) {
  const p = sim.player.flight.position;
  const near = (list) => list.reduce((a, t) => (a && aimPoint(a).at.distanceTo(p) <= aimPoint(t).at.distanceTo(p) ? a : t), null);
  const launched = near(sim.enemies.filter((e) => e.alive && !staged.ships.includes(e) && e.flight.position.distanceTo(p) < LAUNCHED_NEAR));
  if (launched) return launched;
  if (sim.boss) return sim.boss.parts.find((x) => x.alive && !x.hidden && ROLE_STATS[x.role].guard) ?? (bodily(sim.boss) ? sim.boss : near(sim.boss.parts.filter((x) => x.alive)));
  return near([...staged.ships.filter((e) => e.alive), ...staged.structures.filter((s) => s.alive), ...staged.rocks.filter((r) => r.alive && r.satellite)]);
}

/** The stand-in's controls this step in `show` (`{ sim, staged }`). */
export function showControls(show) {
  const { sim } = show, player = sim.player, f = player.flight;
  const fwd = forwardOf(f.quaternion, new Vector3());
  const target = targetOf(show);
  const latched = sim.enemies.some((e) => e.alive && e.latch?.host === sim.player); // a leech on its own ship
  let aimDir = fwd.clone(), range = Infinity, toward = fwd;
  if (target) {
    const { at, size } = aimPoint(target);
    toward = at.clone().sub(f.position);
    range = toward.length() - size;
    toward.normalize();
    const inbound = f.velocity.dot(toward) > 0, along = f.velocity.lengthSq() > 1e-6 ? f.velocity.clone().normalize() : fwd;
    if (sim.terrain && (target.grounded || target.kind)) {
      // A pass over a ground target: in at it, firing; past it inside PASS[0] and out to PASS[1], climbing back to
      // CRUISE over the ground; then round and in again.
      const flat = Math.hypot(at.x - f.position.x, at.z - f.position.z);
      if (inbound ? flat >= PASS[0] : flat >= PASS[1]) aimDir = toward.clone();
      else {
        aimDir = along.clone().setY(0).normalize();
        aimDir.y = clamp((CRUISE - clearanceOf(sim, f)) / CRUISE, -CLIMB / 2, CLIMB);
      }
    } else {
      // Kept between the gap's ends: on the way in, it breaks off sideways (its course without the part toward the
      // target) inside the near end; on the way out it flies on to the far end, then turns back in.
      const [inner, outer] = sim.boss ? BOSS_GAP : ENGAGE;
      if (inbound && range < inner) aimDir = along.clone().addScaledVector(toward, -along.dot(toward));
      else aimDir = !inbound && range < outer ? along.clone() : toward.clone();
      if (aimDir.lengthSq() < 1e-6) aimDir = upOf(f.quaternion, new Vector3()); // head on: break off upward
    }
    if (aimDir.lengthSq() < 1e-6) aimDir.copy(toward);
    aimDir.normalize();
  }
  const zone = sim.zones.find((z) => f.position.distanceTo(z.center) < z.radius + ZONE_CLEAR);
  if (zone) aimDir = f.position.clone().sub(zone.center).normalize(); // a well's tell or not, out first
  if (sim.terrain && clearanceOf(sim, f) < LOW && aimDir.y < CLIMB) aimDir.setY(CLIMB).normalize();
  const engaging = sim.time >= OPENING && range < FIRE_RANGE;
  const fire = engaging && toward.dot(fwd) > FIRE_CONE;
  const secondary = engaging && toward.dot(fwd) > SECONDARY_CONE && (sim.time - OPENING) % SECONDARY_EVERY < SECONDARY_HOLD;
  const missile = closingMissile(sim);
  const want = {
    flares: missile || latched,
    repair: player.dmg.hull < REPAIR_BELOW * player.dmg.hullMax,
    overdrive: engaging,
    drone: engaging,
    cloak: false, // a cloak stops the encounter firing: never
  };
  const press = Math.floor(sim.time / PULSE) % 2 === 0;
  const modules = [];
  for (const m of player.modules) modules[m.slot] = want[m.id] === true && press;
  return {
    aimDir, aimUp: sim.terrain ? UP.clone() : upOf(f.quaternion, new Vector3()),
    throttle: 1, boost: latched || Boolean(zone), fire, secondary, select: null, modules,
  };
}

/** An enemy missile within MISSILE_NEAR of the stand-in and closing on it. */
function closingMissile(sim) {
  const p = sim.player.flight.position;
  let found = false;
  sim.ordnance.forEachActive((o) => {
    if (found || o.owner !== 'enemy' || o.kind !== 'missile') return;
    const d = o.pos.distanceTo(p);
    if (d < MISSILE_NEAR && o.vel.dot(p.clone().sub(o.pos)) > 0) found = true;
  });
  return found;
}
