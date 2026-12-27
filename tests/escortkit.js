// How an escort is measured, whoever is in it (tests/escort.test.js, tests/beacon.test.js, tools/escorts.mjs), a defend, its station or the story's hull (tests/defend.test.js, tests/wound.test.js),
// and an intercept, of one courier or the story's two (tests/intercept.test.js, tests/split.test.js): a pilot who idles out of the fight, and one who defends, or hunts, by the model's damage.
import { Vector3 } from 'three';
import { DEFEND_TIME } from '../src/sim/defend.js';
import { INTERCEPT_TIME } from '../src/sim/intercept.js';
import { DT, controls } from './simkit.js';

const DEFEND_TICK = 0.25, DEFEND_SHARE = 0.5;

/** Your controls parked out of the fight: far above the fight, still, nothing pressed. */
export function idle(sim) {
  sim.player.flight.position.set(0, 1500, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
}

/**
 * Fly `sim`'s escort to its end with you idle out of the fight, or, with `defend` (a pilot from curvekit.js), as a
 * stand-in defender: every DEFEND_TICK the attacker nearest the convoy takes the pilot's model damage per second times
 * `share` (on target that share of the time), in its kind. Returns the freighters through.
 */
export function flyEscort(sim, defend = null, share = DEFEND_SHARE) {
  let next = DEFEND_TICK;
  for (let i = 0; i < 60 * 220 /* the beacon's reactor included */ && !sim.mission.done; i++) {
    next -= DT;
    if (defend && next <= 0) {
      next = DEFEND_TICK;
      const fs = sim.freighters.filter((f) => f.alive && f.convoy !== undefined), near = (e) => Math.min(...fs.map((f) => f.flight.position.distanceTo(e.flight.position)));
      const e = sim.enemies.filter((x) => x.alive && x.attacker && !x.arriving).sort((a, b) => near(a) - near(b))[0];
      if (e) {
        sim.projectiles.spawn({
          pos: e.flight.position.clone().add(new Vector3(0, e.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: defend.dps * DEFEND_TICK * share,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: defend.kind,
        });
      }
    }
    sim.step(DT, idle(sim));
    sim.drainEvents();
  }
  return sim.mission.saved;
}

/**
 * Fly `sim`'s defend to its end with you idle out of the fight, or, with `defender` (a pilot from curvekit.js), as a
 * stand-in defender: every DEFEND_TICK the attacker nearest the station takes the pilot's model damage per second
 * times DEFEND_SHARE (on target that share of the time), in its kind. Returns whether it was won.
 */
export function flyDefend(sim, defender = null, share = DEFEND_SHARE) {
  let next = DEFEND_TICK;
  for (let i = 0; i < 60 * (DEFEND_TIME + 5) && !sim.mission.done; i++) {
    next -= DT;
    if (defender && next <= 0) {
      next = DEFEND_TICK;
      const at = sim.station.flight.position;
      const e = sim.enemies.filter((x) => x.alive && x.attacker && x.arrival <= 0).sort((a, b) => a.flight.position.distanceTo(at) - b.flight.position.distanceTo(at))[0];
      if (e) {
        sim.projectiles.spawn({
          pos: e.flight.position.clone().add(new Vector3(0, e.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: defender.dps * DEFEND_TICK * share,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: defender.kind,
        });
      }
    }
    sim.step(DT, idle(sim));
    sim.drainEvents();
  }
  return sim.mission.won === true;
}

const HUNT_TICK = 0.25, HUNT_SHARE = 0.5;
export const HUNT_RANGE = 300;

/** The courier `sim`'s hunter is after: the one they were on (`on`) while it flies, else the nearer them; null with none. */
export function courierOf(sim, on = null) {
  if (on?.alive) return on;
  const off = (c) => c.flight.position.distanceTo(sim.player.flight.position);
  return sim.enemies.filter((e) => e.alive && e.role === 'courier').sort((a, b) => off(a) - off(b))[0] ?? null;
}

/**
 * Your controls going after courier `c`: for where it will be (led by your closing time), at full throttle, boosting
 * while it is far and the boost has charge to spare. Once it is gone, held still.
 */
export function chase(sim, c = courierOf(sim)) {
  const p = sim.player.flight;
  if (!c?.alive) return controls(sim);
  const d = c.flight.position.distanceTo(p.position), t = d / Math.max(60, p.velocity.length());
  const aim = c.flight.position.clone().addScaledVector(c.flight.velocity, Math.min(t, 6)).sub(p.position).normalize();
  return controls(sim, { aimDir: aim, throttle: 1, boost: d > 260 && p.boost > 20 });
}

/**
 * Fly `sim`'s intercept to its decision with you idle where you started (its line passing off you, your wing
 * beside you), or, with `hunter` (a pilot from curvekit.js), going after the courier (see chase; of two, the nearer and
 * then the other): every HUNT_TICK while you are within HUNT_RANGE of it, it takes the pilot's model damage per second
 * times `share` (on target that share of the time), in its kind. Returns `{ won, at, saved, downs }`: whether it was won,
 * when (seconds into the sector) it was decided, how many were stopped and when each was.
 */
export function flyIntercept(sim, hunter = null, share = HUNT_SHARE) {
  const home = sim.player.flight.position.clone(), downs = [];
  let next = HUNT_TICK, c = null;
  for (let i = 0; i < 60 * (INTERCEPT_TIME + 2) && !sim.mission.done; i++) {
    c = courierOf(sim, c);
    next -= DT;
    if (hunter && next <= 0) {
      next = HUNT_TICK;
      if (c?.alive && c.arrival <= 0 && c.flight.position.distanceTo(sim.player.flight.position) <= HUNT_RANGE) {
        sim.projectiles.spawn({
          pos: c.flight.position.clone().add(new Vector3(0, c.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: hunter.dps * HUNT_TICK * share,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: hunter.kind,
        });
      }
    }
    if (!hunter) {
      sim.player.flight.position.copy(home);
      sim.player.flight.velocity.set(0, 0, 0);
    }
    sim.step(DT, hunter ? chase(sim, c) : controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'courierDown') downs.push(sim.mission.elapsed);
  }
  return { won: sim.mission.won === true, at: sim.mission.elapsed, saved: sim.mission.saved, downs };
}
