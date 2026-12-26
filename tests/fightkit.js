// Shared helpers for the boss-fight harness (not a test file itself): a boss fought in each of its phases by scripted
// pilots at the damage scale of the sector it is first met in, and what got through to them (see the boss rework's
// design, The harness).
import { Vector3 } from 'three';
import { difficulty } from '../src/sim/run.js';
import { BOSS_PHASES, mawOf, shipGap } from '../src/sim/boss.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { HULL_FLAK, ROLE_STATS, SIDE_FLARES, leadTarget, pulseGlow } from '../src/sim/ai.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { BOW } from '../src/sim/ironmawfight.js';
import { BURST, sacOf } from '../src/sim/ovarch.js';
import { puffReach } from '../src/sim/cloud.js';
import { createSim } from '../src/sim/world.js';
import { ROCKETS } from '../src/sim/arsenalfight.js';
import { frameOpen } from '../src/sim/launchdoors.js';
import { BEAM, ballOf } from '../src/sim/maelstromfight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { guardsNow } from '../src/sim/stages.js';
import { wayOutOf } from '../src/sim/organfront.js';
import { TAIL_GUN } from '../src/sim/ghostfight.js';
import { createEye } from './eyekit.js';
import { DT, controls, inPhase, landed } from './simkit.js';

/** Each boss is fought at the damage scale of the first sector it can come in (run.js's BOSS_FROM)… */
export const FIGHT_SECTORS = Object.freeze({ carrier: 1, dreadnought: 1, leviathan: 3, arsenal: 3, stormfort: 4, maelstrom: 5, ghost: 5, ovarch: 6, organ: 6, prism: 7, ironmaw: 8 });
const FIGHT_TIME = 60;   // …each phase is fought this long…
const FIGHT_SEEDS = [1, 2, 3, 4, 5, 6]; // …over these seeds
const DEEP = 1e6;               // the player's hull, so they never die and every point lost is counted
const START = new Vector3(0, 0, -420); // the boss spawns this far ahead of the player
const RING = 400;               // the pilots circle the boss this far out (the carrier, the ovarch, the maelstrom and the Ironmaw: RINGS)…
const RINGS = Object.freeze({ carrier: 500, ovarch: BOSS_PHASES.ovarch[0].range, maelstrom: 450, ironmaw: 450 }); // …its station (the carrier: clear of a hull 420 long)
const FAR = 500;                // the far strafer circles this far out
const CLOSE = 250;              // the close strafer circles this far from the boss…
const FRONT_OFF = (20 * Math.PI) / 180; // …this far off its nose, round it: in front of it
const RING_AXIS = new Vector3(0.3, 1, 0.2).normalize(); // …about this axis…
const RING_PULL = 100;          // …steering back onto the ring by their miss over this
const NEAR = 250;               // the ace, closing on a battery, turns back to the ring this close to the boss
const DECK_NEAR = 200;          // …and off a dreadnought, whose hull is far longer than it is wide, this far off its plates
const FIRE_CONE = 0.998;        // …and fires with its nose this near its target (the cosine)
const FLARE_NEAR = 160;         // it throws flares at a missile homing on it this close
const ACE_LOADOUT = Object.freeze({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] });
const STORM_ROOM = 450;         // the ace, this near a Storm Fort's middle, breaks away from its hull
const JINK = 1.5;               // the ace, as a dreadnought's barrels stop, turns off their line and boosts this long
const HIT_SCALE = 0.9;          // a blast reaches a ship this far into its radius (world.js's)
const TURNS = 0.7;              // the ace reckons on its velocity coming round to a new way over this long
const PREY = 350;               // the ace shoots an ovarch's running fins and eggs this close
const AIMED = (3 * Math.PI) / 180; // …with its nose this near its lead on them
const SHY = 30;                 // the ace boosts away from an Ironmaw's machine in its tell within its wave's reach and this…
const FRONT_SHY = (15 * Math.PI) / 180; // …and off its front: out of its spit's cone, within its reach and SHY, and this off it

/** The way round the boss on its ring (`ring` out), steering back onto it by its miss over `pull` (into `out`). */
function roundTheRing(sim, boss, out, ring = RINGS[boss.role] ?? RING, pull = RING_PULL) {
  const outward = sim.player.flight.position.clone().sub(boss.flight.position);
  const d = outward.length();
  outward.divideScalar(d);
  return out.crossVectors(RING_AXIS, outward).normalize().addScaledVector(outward, (ring - d) / pull).normalize();
}

/**
 * The way round the boss's nose on a ring in front of it (into `out`): CLOSE from it and FRONT_OFF off its nose, so
 * round the nose's line CLOSE·cos(FRONT_OFF) ahead, CLOSE·sin(FRONT_OFF) off it; steering back onto it by the miss
 * (off the ring, and off its plane) over RING_PULL.
 */
function roundTheFront(sim, boss, out) {
  const nose = forwardOf(boss.flight.quaternion, new Vector3());
  const off = sim.player.flight.position.clone().sub(boss.flight.position).addScaledVector(nose, -CLOSE * Math.cos(FRONT_OFF));
  const along = off.dot(nose);
  off.addScaledVector(nose, -along);
  const d = off.length();
  if (d < 1e-6) rightOf(boss.flight.quaternion, off);
  else off.divideScalar(d);
  return out.crossVectors(nose, off).normalize().addScaledVector(off, (CLOSE * Math.sin(FRONT_OFF) - d) / RING_PULL).addScaledVector(nose, -along / RING_PULL).normalize();
}

/** The swept beams the boss's bodies carry (see beam.js): its own, and those of its parts that have one. */
const beamsOf = (boss) => [boss, ...boss.parts].filter((s) => s.alive && s.ai?.beam).map((s) => s.ai.beam);

/** The first of the boss's beams that is charging or sweeping, or null. */
const chargingBeam = (boss) => beamsOf(boss).find((b) => b.mode !== 'idle') ?? null;

/** An enemy missile homing on the player within FLARE_NEAR. */
function missileClose(sim) {
  let close = false;
  sim.ordnance.forEachActive((o) => {
    if (o.owner === 'enemy' && o.kind === 'missile' && o.target === sim.player && o.pos.distanceTo(sim.player.flight.position) < FLARE_NEAR) close = true;
  });
  return close;
}

/** The nearest of an ovarch's running fins (not yet past) or its eggs within PREY of the player: `{ pos, vel }`, or null. */
function preyOf(sim, boss) {
  const at = sim.player.flight.position;
  let best = null, bestD = PREY;
  const look = (pos, vel) => {
    const d = pos.distanceTo(at);
    if (d < bestD) { best = { pos, vel }; bestD = d; }
  };
  for (const e of sim.enemies) if (e.alive && e.role === 'needlefin' && e.parent === boss.id && e.ai.shoal?.mode === 'run' && !e.ai.past) look(e.flight.position, e.flight.velocity);
  sim.ordnance.forEachActive((o) => { if (o.kind === 'egg' && o.source === boss.id) look(o.pos, o.vel); });
  return best;
}

/** Where each of the ovarch's globs in the air will burst, and how soon: what its ring shows. */
function ringsOf(sim, boss) {
  const rings = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'glob' && o.source === boss.id) rings.push({ at: o.pos.clone().addScaledVector(o.vel, o.life), t: o.life, r: o.blast }); });
  return rings;
}

/** Where the player would be `t` from now turning to fly `dir` at `speed` (into `out`): their velocity comes round to it over TURNS. */
function bound(p, dir, speed, t, out) {
  const turning = Math.min(t, TURNS);
  return out.copy(p.position).addScaledVector(p.velocity, turning - (turning * turning) / (2 * TURNS))
    .addScaledVector(dir, speed * ((turning * turning) / (2 * TURNS) + (t - turning)));
}

/** How deep the way `dir` at `speed` takes the player into the rings as they burst, into a jet's line once it has stopped, and into the acid lying about. */
function intoAcid(sim, boss, dir, speed, rings) {
  const p = sim.player, at = new Vector3(), off = new Vector3();
  let deep = 0;
  for (const ring of rings) {
    deep += Math.max(0, ring.r + p.radius + 3 - bound(p.flight, dir, speed, ring.t, at).distanceTo(ring.at));
    for (const after of [0.3, 0.7]) deep += Math.max(0, ring.r + p.radius - bound(p.flight, dir, speed, ring.t + after, at).distanceTo(ring.at)) / 2; // …and the acid it leaves there
  }
  for (const line of sim.lines) {
    if (line.ship !== boss || line.phase === 'follow' || line.struck.has(p.id)) continue;
    const from = line.phase === 'hold' ? line.t : 0, to = from + (line.phase === 'hold' ? line.spec.burn : line.t);
    for (let k = 0; k <= 3; k++) {
      off.copy(bound(p.flight, dir, speed, from + ((to - from) * k) / 3, at)).sub(line.from);
      off.addScaledVector(line.dir, -off.dot(line.dir));
      deep += 3 * Math.max(0, line.spec.width + p.radius + 4 - off.length()); // a jet costs more than a glob
    }
  }
  for (const t of [0.25, 0.6, 1, 1.5]) {
    bound(p.flight, dir, speed, t, at);
    sim.cloud.forEachActive((q) => { if (q.age + t < q.life) deep += Math.max(0, puffReach(q) + p.radius - at.distanceTo(q.pos)); });
  }
  return deep;
}

/**
 * The ace against an ovarch (see PILOTS): straight out from its sac through a burst's tell and till its wall has met it,
 * or it is past the wall's reach; else it reads the rings, the jets' stopped lines and the acid lying about, holding its
 * way round the ring while that is clear, and otherwise turning (and boosting) by the least that keeps it out of them;
 * with the way clear it shoots the nearest running fin or egg.
 */
function aceOnOvarch(sim, boss, mind) {
  const p = sim.player.flight;
  if ((boss.ai.burst < BURST.tell || (boss.ai.wave && !boss.ai.wave.done)) && p.position.distanceTo(sacOf(boss, new Vector3())) < BURST.reach + 40) {
    return controls(sim, { aimDir: p.position.clone().sub(sacOf(boss, new Vector3())).normalize(), throttle: 1, boost: true });
  }
  const rings = ringsOf(sim, boss), round = roundTheRing(sim, boss, new Vector3());
  const nose = forwardOf(p.quaternion, new Vector3()), right = rightOf(p.quaternion, new Vector3()), up = new Vector3().crossVectors(right, nose);
  const cruise = Math.max(p.velocity.length(), 40);
  let best = { dir: round, boost: false, cost: intoAcid(sim, boss, round, cruise, rings) };
  if (best.cost > 0) {
    const dirs = [nose, round];
    for (const turn of [0.35, 0.8, 1.4]) {
      for (let i = 0; i < 8; i++) {
        const side = right.clone().multiplyScalar(Math.cos((i * Math.PI) / 4)).addScaledVector(up, Math.sin((i * Math.PI) / 4));
        dirs.push(nose.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)));
      }
    }
    for (const dir of dirs) {
      for (const boost of [false, true]) {
        const cost = intoAcid(sim, boss, dir, boost ? Math.max(cruise * 2, 120) : cruise, rings) + 0.3 * dir.angleTo(round) + (boost ? 0.5 : 0);
        if (cost < best.cost) best = { dir, boost, cost };
      }
    }
    return controls(sim, { aimDir: best.dir, throttle: 1, boost: best.boost });
  }
  const prey = preyOf(sim, boss);
  if (prey) {
    const aim = leadTarget(p.position, prey.pos, prey.vel.clone().sub(p.velocity), TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? prey.pos.clone();
    const dir = aim.sub(p.position).normalize();
    return controls(sim, { aimDir: dir, throttle: 1, fire: forwardOf(p.quaternion, new Vector3()).angleTo(dir) < AIMED });
  }
  return controls(sim, { aimDir: round, throttle: 1 });
}

const ACROSS = 14, SOON = 1.6; // …a blade that would pass within ACROSS of it in SOON seconds it crosses

/** The way across the nearest blade coming at `p` (square to its line and the ship's motion), or null with none coming. */
function bladeAt(sim, p) {
  let way = null, first = SOON;
  sim.ordnance.forEachActive((o) => {
    if (o.kind !== 'blade' || !(o.damage > 0)) return;
    const rel = o.pos.clone().sub(p.position), closing = o.vel.clone().sub(p.velocity);
    const t = -rel.dot(closing) / Math.max(closing.lengthSq(), 1e-9);
    if (t < 0 || t > first || rel.addScaledVector(closing, t).length() > ACROSS) return;
    first = t;
    const across = o.vel.clone().cross(p.velocity.lengthSq() > 1e-6 ? p.velocity : new Vector3(0, 1, 0)).normalize();
    if (across.dot(rel) > 0) across.negate(); // away from where it passes
    way = across;
  });
  return way;
}

/** The ace against an Ironmaw (see PILOTS). */
function aceOnIronmaw(sim, boss, mind) {
  const p = sim.player.flight, locked = boss.ai.charge.mode === 'lock';
  if (locked && !mind.locked) { // square to the rail's line and its own motion, against the turn its lead reads (or as last)
    const square = boss.ai.aim.clone().cross(p.velocity.lengthSq() > 1e-6 ? p.velocity : new Vector3(0, 1, 0)).normalize();
    const turn = boss.ai.turn.dot(square);
    mind.jink = (Math.abs(turn) > 1e-6 ? turn > 0 : mind.jink?.dot(square) < 0) ? square.negate() : square;
    mind.until = sim.time + JINK;
  }
  mind.locked = locked;
  if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true });
  const blade = bladeAt(sim, p);
  if (blade) return controls(sim, { aimDir: blade, throttle: 1, boost: true }); // across a burst coming at it
  const front = BOW; // it keeps off its front: out of its bow's cone, square to its axis, boosting through its jaws' tell
  const nose = forwardOf(boss.flight.quaternion, new Vector3()), off = p.position.clone().sub(mawOf(boss, new Vector3()));
  if (off.length() < front.reach + SHY && off.angleTo(nose) < front.cone + FRONT_SHY) {
    off.addScaledVector(nose, -off.dot(nose));
    if (off.lengthSq() < 1e-6) rightOf(boss.flight.quaternion, off);
    return controls(sim, { aimDir: off.normalize(), throttle: 1, boost: boss.ai.jaws > 0 });
  }
  const wave = ROLE_STATS.pulser.wave, pulse = ROLE_STATS.pulser.pulse;
  const live = boss.parts.filter((x) => x.alive && x.role === 'pulser');
  const away = new Vector3();
  for (const m of live) {
    const off = p.position.clone().sub(m.flight.position), d = off.length();
    if (pulseGlow(m.ai, pulse) > 0 && d < wave.max + SHY) away.addScaledVector(off, 1 / Math.max(d * d, 1)); // the nearer, the more
  }
  if (away.lengthSq() > 0) return controls(sim, { aimDir: away.normalize(), throttle: 1, boost: true });
  const nearest = (xs) => xs.sort((a, b) => a.flight.position.distanceTo(p.position) - b.flight.position.distanceTo(p.position))[0];
  const machine = nearest(live.filter((m) => m.mount.free && m.flight.position.distanceTo(p.position) < PREY));
  if (machine) {
    const aim = leadTarget(p.position, machine.flight.position, machine.flight.velocity.clone().sub(p.velocity), TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? machine.flight.position.clone();
    const dir = aim.sub(p.position).normalize();
    return controls(sim, { aimDir: dir, throttle: 1, fire: forwardOf(p.quaternion, new Vector3()).angleTo(dir) < AIMED });
  }
  const bank = nearest(boss.parts.filter((x) => x.alive && x.role === 'capacitor'));
  if (!bank || p.position.distanceTo(boss.flight.position) < NEAR) return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 });
  const toward = bank.flight.position.clone().sub(p.position).normalize();
  return controls(sim, { aimDir: toward, throttle: 1, fire: toward.dot(forwardOf(p.quaternion, new Vector3())) > FIRE_CONE });
}

const DODGE = 6; // the ace dodges a flung orb that would pass this much nearer than its own and the ace's radii…
const BEAM_ROOM = 6; // …and flies to be this far clear of every beam's line
const MAEL_NEAR = 180; // …closing on a clamp, turns back to its ring this near its middle
const BEAM_TRIES = 16; // it weighs this many ways square to its line to the ball (and holding on as it is)

/**
 * The way off a flung orb of `boss`'s on course to strike the player (passing within DODGE of touching, on the course
 * both fly now, still coming): straight away from where it would pass nearest, square to its line (into `out`); null
 * with none on course.
 */
function dodgeFrom(sim, boss, out) {
  const p = sim.player.flight;
  for (const q of sim.debris.pieces) {
    if (!q.alive || q.mode !== 'flung' || q.hold.host !== boss) continue;
    const rel = q.pos.clone().sub(p.position), closing = q.vel.clone().sub(p.velocity);
    const t = -rel.dot(closing) / Math.max(closing.lengthSq(), 1e-9);
    if (t < 0) continue; // past
    const miss = rel.addScaledVector(closing, t); // from the ship to where the orb passes nearest
    if (miss.length() > q.radius + sim.player.radius + DODGE) continue;
    out.copy(miss).negate().projectOnPlane(closing.normalize());
    if (out.lengthSq() < 1e-6) out.copy(closing).cross(RING_AXIS); // dead on: any way across
    return out.normalize();
  }
  return null;
}

/** How clear of `lines` the player would be while they burn, flying `dir` from now (boosting) with the velocity it has. */
function clearOfLines(sim, lines, dir) {
  const p = sim.player.flight, { boostSpeed, maxSpeed } = TUNING_DEFAULTS, speed = dir ? boostSpeed : Math.min(p.velocity.length(), maxSpeed);
  const want = (dir ?? p.velocity.clone().normalize()).clone().multiplyScalar(speed), turns = 0.45; // it comes round to a new way in about this long
  let least = Infinity;
  for (const line of lines) {
    const lit = line.phase === 'burn' ? 0 : line.t; // seconds until it burns
    for (const t of [lit, lit + 0.3, lit + BEAM.burn * (line.phase === 'burn' ? 0 : 1)]) {
      const eased = turns * (1 - Math.exp(-t / turns));
      const at = p.position.clone().addScaledVector(p.velocity, eased).addScaledVector(want, t - eased).sub(line.from);
      at.addScaledVector(line.dir, -Math.max(0, at.dot(line.dir)));
      least = Math.min(least, at.length() - line.spec.width - sim.player.radius);
    }
  }
  return least;
}

/**
 * The ace against a maelstrom (see PILOTS): with its beams' lines up it flies the way that leaves them all farthest (the
 * door, or any gap), holding its way once that is clear; with a flung orb on course to strike it, off the orb's line;
 * otherwise it shoots the nearest standing clamp, then turret, and circles once none stands or it is MAEL_NEAR the boss.
 */
function aceOnMaelstrom(sim, boss, mind) {
  const p = sim.player.flight;
  const lines = sim.lines.filter((l) => l.ship === boss);
  if (lines.length) {
    if (!mind.way || clearOfLines(sim, lines, mind.way) < BEAM_ROOM) {
      const line = ballOf(boss, new Vector3()).sub(p.position).normalize();
      const u = line.clone().cross(RING_AXIS).normalize(), w = u.clone().cross(line);
      let best = null, room = -Infinity;
      for (let k = 0; k < BEAM_TRIES; k++) {
        const a = (k / BEAM_TRIES) * 2 * Math.PI, dir = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
        const clear = clearOfLines(sim, lines, dir);
        if (clear > room) [best, room] = [dir, clear];
      }
      mind.way = best;
    }
    return controls(sim, { aimDir: mind.way, throttle: 1, boost: clearOfLines(sim, lines, null) < BEAM_ROOM });
  }
  mind.way = null;
  const dodge = dodgeFrom(sim, boss, new Vector3());
  if (dodge) return controls(sim, { aimDir: dodge, throttle: 1, boost: true });
  // With the arms shut a clamp takes half: it takes the turrets then, and the clamps while they are bare, finishing
  // what it has begun (the part nearest breaking, the nearer of two alike).
  const off = (x) => x.flight.position.distanceTo(p.position);
  const bare = boss.ai.mode === 'open' || boss.ai.mode === 'clear';
  const mark = (bare ? ['clamp', 'turret'] : ['turret', 'clamp']).map((role) => boss.parts.filter((x) => x.alive && x.role === role)
    .sort((a, b) => a.dmg.hull - b.dmg.hull || off(a) - off(b))[0]).find(Boolean);
  if (!mark || p.position.distanceTo(boss.flight.position) < MAEL_NEAR) return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 });
  const aim = leadTarget(p.position, mark.flight.position, mark.flight.velocity.clone().sub(p.velocity), TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? mark.flight.position.clone();
  const toward = aim.sub(p.position).normalize();
  return controls(sim, { aimDir: toward, throttle: 1, fire: toward.dot(forwardOf(p.quaternion, new Vector3())) > FIRE_CONE });
}

const WAVE_SHOOT = 900; // the ace against an Arsenal shoots at the missiles coming for them from this far…
const WAVE_NEAR = 55;   // …and boosts across one that gets this near…
const WAVE_TIME = 0.4;  // …for this long

/**
 * The ace against an Arsenal (see PILOTS), with no flares: off its rocket lane as it shows; shooting the missiles that
 * come for them, a short boost across one that gets through (they come round again, so the bar is not spent early); else
 * shooting the nearest open frame, then turret, weaving.
 */
function aceOnArsenal(sim, boss, mind) {
  const p = sim.player.flight, forward = forwardOf(p.quaternion, new Vector3());
  const { lane } = boss.ai;
  if (lane.tell > 0 || lane.firing) {
    const off = p.position.clone().sub(lane.from);
    off.addScaledVector(lane.dir, -off.dot(lane.dir));
    if (off.length() < 4 * ROCKETS.width) {
      if (off.lengthSq() < 1e-6) rightOf(boss.flight.quaternion, off);
      return controls(sim, { aimDir: off.normalize(), throttle: 1, boost: true });
    }
  }
  let near = null, bestD = Infinity;
  sim.ordnance.forEachActive((o) => {
    if (o.owner !== 'enemy' || o.kind !== 'missile' || o.target !== sim.player) return;
    if (o.vel.dot(p.position) - o.vel.dot(o.pos) <= 0) return; // one gone by is left till it has come round
    const d = o.pos.distanceTo(p.position);
    if (d < bestD) { near = o; bestD = d; }
  });
  const across = () => { // square to the line to it, the side of its last
    const line = near.pos.clone().sub(p.position).normalize();
    const square = line.clone().cross(RING_AXIS).normalize();
    mind.jink = mind.jink?.dot(square) < 0 ? square.negate() : square;
    return mind.jink;
  };
  if (near && bestD < WAVE_NEAR && !(sim.time < (mind.until ?? -Infinity)) && p.boost > TUNING_DEFAULTS.boostMinStart) {
    across();
    mind.until = sim.time + WAVE_TIME;
  }
  if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true });
  const shoot = (pos, vel) => {
    const aim = leadTarget(p.position, pos, vel.clone().sub(p.velocity), TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? pos.clone();
    const dir = aim.sub(p.position).normalize();
    return { aimDir: dir, fire: forward.angleTo(dir) < AIMED };
  };
  if (near && bestD < WAVE_SHOOT) return controls(sim, { ...shoot(near.pos, near.vel), throttle: -1 });
  const nearest = (xs) => xs.sort((a, b) => a.flight.position.distanceTo(p.position) - b.flight.position.distanceTo(p.position))[0];
  const seen = (x) => x.alive && x.mount.up.clone().applyQuaternion(boss.flight.quaternion).dot(p.position.clone().sub(x.flight.position)) > 0;
  const mark = nearest(boss.parts.filter((x) => x.role === 'frame' && frameOpen(boss.ai.doors, x.mount.door) && seen(x)))
    ?? nearest(boss.parts.filter((x) => x.role === 'turret' && seen(x)));
  if (!mark || p.position.distanceTo(boss.flight.position) < NEAR) return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 });
  const at = shoot(mark.flight.position, mark.flight.velocity);
  const weave = rightOf(p.quaternion, new Vector3()).multiplyScalar(0.12 * Math.sign(Math.sin(sim.time * 3)));
  return controls(sim, { aimDir: at.aimDir.add(weave).normalize(), throttle: 1, fire: at.fire });
}

/**
 * How the ace gets out of what a Storm Fort throws at it, or null with nothing to get out of: a wire in it, it boosts away
 * from the gun; as a dart leaves for it, and as the gas of a bolt or an arc stops where it would be, it boosts square to its own motion. `mind.slow`, if there is one, says of each whether it was seen too late.
 */
export function dodgeStorm(sim, boss, mind) {
  const p = sim.player.flight, { spears, bolts } = boss.ai;
  const mine = spears.find((s) => s.who === sim.player && s.mode === 'in');
  if (mine) return controls(sim, { aimDir: p.position.clone().sub(mine.part.flight.position).normalize(), throttle: 1, boost: true });
  const seen = (mind.seen ??= new Set());
  const jink = (what, line, time) => {
    if (seen.has(what)) return;
    seen.add(what);
    if (mind.slow?.()) return;
    const square = p.velocity.clone().cross(line).normalize();
    const out = p.position.clone().sub(boss.flight.position);
    const side = out.length() < STORM_ROOM ? out : mind.jink; // off its hull when near it, else the same side as its last
    mind.jink = side?.dot(square) < 0 ? square.negate() : square;
    mind.until = sim.time + time;
  };
  for (const s of spears) if (s.who === sim.player && s.mode === 'fly') jink(s, s.vel, 1);
  for (const b of bolts) if (b.who === sim.player && b.t >= -b.hold && b.t < 0) jink(b, b.mark.clone().sub(b.from), b.hold);
  if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true });
  return null;
}

const HEARS = 0.35; // the ace hears an Organ's sound coming for this long before it turns
/** The ace against an Organ (see PILOTS): out of a sound's way (organfront.js wayOutOf) once it has heard it, till it has gone by; else at its hull, turning back to the ring NEAR it. */
function aceOnOrgan(sim, boss, mind) {
  const p = sim.player.flight, way = new Vector3(), left = wayOutOf(boss, sim.player, way);
  mind.heard = left > 0 ? (mind.heard ?? 0) + DT : sim.time < mind.until ? mind.heard : 0;
  if (left > 0 && mind.heard >= HEARS) Object.assign(mind, { jink: way, until: sim.time + left });
  if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1 });
  const toward = boss.flight.position.clone().sub(p.position), near = toward.length() < NEAR + 100;
  if (near) return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 });
  toward.normalize();
  return controls(sim, { aimDir: toward, throttle: 1, fire: toward.dot(forwardOf(p.quaternion, new Vector3())) > FIRE_CONE });
}

/** The ace against a Storm Fort (see PILOTS): out of its attacks' way first (dodgeStorm); else it shoots a ball near it, then the nearest great coil, turning back to the ring NEAR its middle. */
function aceOnStorm(sim, boss, mind) {
  const out = dodgeStorm(sim, boss, mind);
  if (out) return out;
  const p = sim.player.flight, forward = forwardOf(p.quaternion, new Vector3());
  const shoot = (pos, vel) => {
    const aim = leadTarget(p.position, pos, vel.clone().sub(p.velocity), TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? pos.clone();
    const aimDir = aim.sub(p.position).normalize();
    return { aimDir, fire: forward.angleTo(aimDir) < AIMED };
  };
  let ball = null, near = PREY;
  sim.ordnance.forEachActive((o) => {
    const d = o.ball && o.target === sim.player ? o.pos.distanceTo(p.position) : Infinity;
    if (d < near) [ball, near] = [o, d];
  });
  if (ball) return controls(sim, { ...shoot(ball.pos, ball.vel), throttle: 0 });
  const coil = guardsNow(boss).sort((a, b) => a.flight.position.distanceTo(p.position) - b.flight.position.distanceTo(p.position))[0];
  if (!coil || p.position.distanceTo(boss.flight.position) < NEAR + 50) return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 });
  return controls(sim, { ...shoot(coil.flight.position, coil.flight.velocity), throttle: 1 });
}

/**
 * The ace against a Prism, one ship or three (see PILOTS): as a line for them stops, or the Guard sets off to ram them,
 * they turn square to it, the side they lean to, and boost till it has gone; else they go round it on the ring, the
 * crystals left to land as they may.
 */
function aceOnPrism(sim, boss, mind) {
  const p = sim.player.flight, ram = boss.split?.bodies.find((b) => b.alive && b.ai.ram?.left > 0)?.ai.ram;
  const line = sim.lines.find((l) => l.phase === 'hold' && l.spec.damage > 0) ?? (ram && { dir: ram.way });
  if (line) {
    if (mind.line !== line.dir) {
      mind.line = line.dir;
      mind.jink = p.velocity.clone().addScaledVector(line.dir, -p.velocity.dot(line.dir));
      if (mind.jink.lengthSq() < 1) rightOf(p.quaternion, mind.jink);
      mind.jink.normalize();
    }
    return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true });
  }
  return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 });
}

const PAST = 90;               // the ace flies on past a Ghost this near
const TORPEDO_NEAR = [170, 120]; // the ace turns from a torpedo this near, and boosts from this near

/**
 * The ace against a Ghost: off its line, boosting, as its nose guns or its tail gun are about to fire and as its shells are; away from a
 * torpedo close in; braking and turning in with it on their tail, so it runs on ahead; into the dark after where they think it is (eyekit.js).
 */
function aceOnGhost(sim, boss, mind) {
  const p = sim.player.flight, { ai } = boss, modules = [missileClose(sim)], t = sim.time, nose = forwardOf(p.quaternion, new Vector3());
  const eye = (mind.eye ??= createEye('good'));
  eye.see(sim, boss, DT);
  const to = eye.pos.clone().sub(p.position), d = to.length();
  const shells = ai.mode === 'strike' && ai.t > 0.75, warm = ({ lay, burst }) => (lay > 0 && lay < 0.3) || burst > 0, guns = warm(ai) || (d < TAIL_GUN.reach && warm({ lay: ai.rear.lay, burst: ai.rear.left })), fire = shells || guns;
  if (fire && !mind.was) {
    const square = p.velocity.clone().cross(to).normalize();
    if (square.lengthSq() < 0.5) square.set(0, 1, 0);
    mind.jink = mind.jink?.dot(square) < 0 ? square.negate() : square;
    mind.until = t + (shells ? 1.5 : 1.3);
  }
  if (ai.mode === 'strike' && ai.fired > 0) mind.until = Math.max(mind.until ?? 0, t + 0.9); // the second wall
  mind.was = fire;
  if (t < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink.clone().addScaledVector(to, -0.25 / d).normalize(), throttle: 1, boost: true, modules });
  let torpedo = null, near = TORPEDO_NEAR[0];
  sim.ordnance.forEachActive((o) => {
    const far = o.owner === 'enemy' ? o.pos.distanceTo(p.position) : Infinity;
    if (far < near) [torpedo, near] = [o, far];
  });
  if (torpedo) return controls(sim, { aimDir: p.position.clone().sub(torpedo.pos).normalize().addScaledVector(to, 0.4 / d).normalize(), throttle: 1, boost: near < TORPEDO_NEAR[1], modules });
  if (boss.hidden) return controls(sim, { aimDir: to.normalize(), throttle: 1, modules });
  const aim = leadTarget(p.position, boss.flight.position, boss.flight.velocity.clone().sub(p.velocity), TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? boss.flight.position.clone();
  const dir = aim.sub(p.position).normalize();
  if (ai.mode === 'chase' && nose.dot(to) < 0.3 * d) return controls(sim, { aimDir: dir, throttle: -1, brake: true, modules });
  if (d < PAST) return controls(sim, { aimDir: nose, throttle: 1, modules });
  return controls(sim, { aimDir: dir, throttle: 1, fire: nose.angleTo(dir) < AIMED, modules });
}
/**
 * The pilots, each `(sim, boss, mind) => controls` (`mind` is the pilot's own, one a fight), with the loadout each
 * flies (merged over the stock one):
 * - the strafer circles at cruise (the boss's ring: RINGS, else RING), never shooting, never reacting to anything;
 * - the far strafer is the strafer at FAR; the close strafer circles in front of the boss, CLOSE from it and
 *   FRONT_OFF off its nose, round it (see roundTheFront), as heedless;
 * - the drifter circles at cruise as the strafer does but never steers back onto its ring, going wherever a pull
 *   takes it;
 * - the ace reads every tell: as a dreadnought's beam charges, it turns square to the beam's plane (the arc's axis,
 *   the way it already leans) and boosts until the sweep ends; as a dreadnought's barrels stop, it turns square
 *   to its own motion and the line to it, on the side of its last jink, and boosts for JINK, and off a carrier's flak ring the same way till it bursts; with an enemy missile homing on it
 *   close, it throws flares; otherwise it shoots the nearest part that guards the boss now (a dreadnought's) or deck gun (a
 *   carrier's), turning back to the ring when it gets NEAR the boss (a carrier: inside its side flares' leash; a dreadnought: DECK_NEAR its hull), and
 *   circles once none stands. Against an ovarch: see aceOnOvarch.
 *   Against an Ironmaw: as its rail locks it turns square to the rail's line and its own motion, against the turn the
 *   rail's lead reads it flying (or to the side of its last jink with none), and boosts for JINK;
 *   it keeps off its front: within its spit's reach and cone (and SHY, and FRONT_SHY), it flies out of the cone,
 *   square to its axis, boosting through its jaws' tell; with machines in their tell within their wave's reach (and SHY), it boosts away from them
 *   all (the nearer weighing more); otherwise it shoots the nearest flying machine within PREY, then the nearest
 *   bank, turning back to the ring NEAR the hull.
 *   Against a maelstrom: see aceOnMaelstrom; a Storm Fort: aceOnStorm; a Ghost: aceOnGhost; a Prism: aceOnPrism.
 */
const PILOTS = {
  strafer: {
    loadout: {},
    fly: (sim, boss) => controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 }),
  },
  far: {
    loadout: {},
    fly: (sim, boss) => controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3(), FAR), throttle: 1 }),
  },
  close: {
    loadout: {},
    fly: (sim, boss) => controls(sim, { aimDir: roundTheFront(sim, boss, new Vector3()), throttle: 1 }),
  },
  drifter: {
    loadout: {},
    fly: (sim, boss) => controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3(), undefined, Infinity), throttle: 1 }),
  },
  ace: {
    loadout: ACE_LOADOUT,
    fly(sim, boss, mind) {
      if (boss.role === 'arsenal') return aceOnArsenal(sim, boss, mind);
      if (boss.role === 'ovarch') return aceOnOvarch(sim, boss, mind);
      if (boss.role === 'ironmaw') return aceOnIronmaw(sim, boss, mind);
      if (boss.role === 'prism') return aceOnPrism(sim, boss, mind);
      if (boss.role === 'maelstrom') return aceOnMaelstrom(sim, boss, mind);
      if (boss.role === 'stormfort') return aceOnStorm(sim, boss, mind);
      if (boss.role === 'ghost') return aceOnGhost(sim, boss, mind);
      if (boss.role === 'organ') return aceOnOrgan(sim, boss, mind);
      const p = sim.player.flight, modules = [missileClose(sim)];
      const beam = chargingBeam(boss);
      if (beam) {
        const square = beam.arcAxis.clone();
        if (square.dot(p.velocity) < 0) square.negate();
        return controls(sim, { aimDir: square, throttle: 1, boost: true, modules });
      }
      if (boss.role === 'carrier') {
        const flak = boss.ai.flak, ring = flak > (mind.flak ?? Infinity); // its clock jumps up as a shell leaves for its ring
        mind.flak = flak;
        if (ring) {
          const square = p.velocity.clone().cross(boss.flight.position.clone().sub(p.position)).normalize();
          mind.jink = mind.jink?.dot(square) < 0 ? square.negate() : square; // the same side as its last
          mind.until = sim.time + HULL_FLAK.tell;
        }
        if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true, modules });
      }
      if (boss.role === 'dreadnought') {
        const locked = Object.values(boss.ai.broadsides).some((b) => b.locked); // its barrels have stopped: its shells go where they are laid
        if (locked && !mind.locked) {
          const square = p.velocity.clone().cross(boss.flight.position.clone().sub(p.position)).normalize();
          mind.jink = mind.jink?.dot(square) < 0 ? square.negate() : square; // the same side as its last
          mind.until = sim.time + JINK;
        }
        mind.locked = locked;
        if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true, modules });
      }
      const battery = (boss.role === 'dreadnought' ? guardsNow(boss) : boss.parts.filter((x) => x.alive && x.role === 'deckgun'))
        .sort((a, b) => a.flight.position.distanceTo(p.position) - b.flight.position.distanceTo(p.position))[0];
      const near = boss.role === 'carrier' ? SIDE_FLARES.leash + boss.radius : NEAR; // it keeps outside a carrier's flares' leash
      if (!battery || (boss.role === 'dreadnought' ? shipGap(boss, p.position, 1) < DECK_NEAR : p.position.distanceTo(boss.flight.position) < near)) {
        return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1, modules });
      }
      const toward = battery.flight.position.clone().sub(p.position).normalize();
      const fire = toward.dot(forwardOf(p.quaternion, new Vector3())) > FIRE_CONE;
      return controls(sim, { aimDir: toward, throttle: 1, fire, modules });
    },
  },
};

/** The sources a leviathan's damage is put to (see sourcesOf). */
export const LEVIATHAN_SOURCES = Object.freeze(['bite', 'glob', 'body', 'cloud', 'other']);

/** Whether `ev` is an acid glob bursting with the player in its blast. */
const splashes = (ev, player) => ev.type === 'burst' && ev.kind === 'acid' && shipGap(player, ev.pos, HIT_SCALE) < ev.radius;

/**
 * The sources of a step's losses against a leviathan, from its events: a bite, a glob (bursting on the player), a
 * body hit, any other hit (a spore); with no hit at all, the cloud (its acid drains, as a leech does, with no hit). A
 * step with a hit and the cloud both puts the cloud's drain to the hit, so the cloud is counted short, never long.
 */
function sourcesOf(events, player) {
  const out = new Set();
  let hit = false;
  for (const ev of events) {
    if (ev.type === 'leviathanBite') out.add('bite');
    else if (splashes(ev, player)) out.add('glob');
    else if (ev.type === 'contact' && ev.role === 'coil') out.add('body');
    else if (ev.type === 'playerHit') hit = true;
  }
  if (out.size === 0) out.add(hit ? 'other' : 'cloud');
  return [...out];
}

/** The boss's live needlefins, each with the run it last nipped in (to count the nips a step makes). */
const finsOf = (sim, boss) => new Map(sim.enemies.filter((e) => e.alive && e.role === 'needlefin' && e.parent === boss.id).map((e) => [e, e.ai.nipped]));

/**
 * Fight a `role` boss in `phase` for FIGHT_TIME with `pilot` (a PILOTS name, or a pilot of their shape), at `sector`'s
 * difficulty and in the form it flies there (its FIGHT_SECTORS one if not given), in a bare field: the boss's hull held at the top of the phase's band (so it never leaves
 * it), the player a stock Wayfarer, mortal, whose hull never runs out. `setup(sim, boss)` runs once first. Returns a
 * minute's worth: `taken` (damage before the shield) and `hull` (hull lost), and the hits of each kind (`beam`,
 * `missiles`, `bolts`) with the beam's `passes` (a Prism's are its line shots at them). Against a leviathan, also each of LEVIATHAN_SOURCES' damage taken,
 * hull lost and steps that hurt (`biteTaken`, `biteHull`, `biteHits`, …; a step put to two sources splits its loss).
 * Against a leviathan, too, its spits (`lobs`) and the globs that burst on the player (`splashed`), its `lunges` and its
 * `bites`; against any boss the seconds its acid was on them (`acid`). And the enemy's flak `shells` fired, with how many `landed` (burst with the player in their blast; not counted
 * among the bolts), and a carrier's side flares that struck them (`flared`). Against an ovarch, its globs fired (`lobs`) and those that `splashed` the player (an acid
 * burst with them in its blast), its jets (`streams`) with how many `crossed` them (hit them), its bursts (`walls`) with how
 * many struck them (`walled`), its shoals' nips (`fins`), and
 * the damage taken in steps with no hit (`cloud`: its acid drains with none). A splash, a jet that hit and a nip
 * are not counted among the bolts. Against an Ironmaw, its rail shots (`rails`) and those that hit the player
 * (`railed`), its shrapnel spits (`spits`; their bolts are bolts), its launchers' blades thrown (`blades`) and those that hit
 * (`bladed`), and its jaws' slams (`slams`) and those that caught the player
 * (`slammed`); none but the spits' bolts counted among the bolts. Against a maelstrom, the volleys of beams it lays
 * (`volleys`) and those that hit the player (`beamed`), and the orbs it flings (`flung`) with those that struck them
 * (`struck`); neither counted among the bolts. Against an Organ, the sounds meant for the player (`sounds`), those that struck them
 * (`sounded`) and what they took (`bitten`, all of it hull); not counted among the bolts. The boss's parts broken in
 * the fight (`broken`).
 */
function fight(role, phase, name, seed, setup = () => {}, sector = FIGHT_SECTORS[role]) {
  const pilot = typeof name === 'string' ? PILOTS[name] : name;
  const sim = createSim({ seed, environment: 'belt', bare: {}, loadout: mergeLoadout(pilot.loadout) }); // open space: no rocks, no bodies' heat
  sim.difficulty = difficulty(sector);
  sim.curve = sector;
  sim.invincible = false;
  const boss = landed(sim.spawnBoss(START.clone(), role));
  const top = BOSS_PHASES[role][phase - 1].at;
  const d = sim.player.dmg, id = sim.player.id;
  d.hull = d.hullMax = DEEP;
  setup(sim, boss);
  const tally = {
    taken: 0, hull: 0, broken: 0, flung: 0, struck: 0, sounds: 0, sounded: 0, bitten: 0, volleys: 0, beamed: 0, beam: 0, beamHits: 0, passes: 0, missiles: 0, bolts: 0, shells: 0, landed: 0, flared: 0,
    lobs: 0, splashed: 0, streams: 0, crossed: 0, walls: 0, walled: 0, fins: 0, cloud: 0, rails: 0, railed: 0, spits: 0, blades: 0, bladed: 0, slams: 0, slammed: 0, lunges: 0, bites: 0, acid: 0,
  };
  const bySource = role === 'leviathan';
  if (bySource) for (const s of LEVIATHAN_SOURCES) tally[`${s}Taken`] = tally[`${s}Hull`] = tally[`${s}Hits`] = 0;
  const mind = {}; // the pilot's own, for this fight
  const beams = new Map(); // each beam the boss's bodies carry, as it stood last step: { mode, pass, burned }
  const jets = new Map(); // each line of the boss's, whether it has been counted as a hit
  let lastWall = null; // the last wall that struck them
  let volley = true; // whether the volley up has been counted as a hit
  for (let i = 0; i < Math.round(FIGHT_TIME / DT); i++) {
    boss.dmg.hull = Math.min(boss.dmg.hull, boss.dmg.hullMax * top);
    inPhase(boss, phase);
    const before = d.hull + d.shield, hullBefore = d.hull, nipped = finsOf(sim, boss);
    const wall = boss.ai?.wave; // held, as it is gone in the step it reaches its reach
    sim.step(DT, pilot.fly(sim, boss, mind));
    const taken = Math.max(0, before - d.hull - d.shield);
    tally.taken += taken;
    const events = sim.drainEvents();
    if (bySource && taken > 0) {
      const from = sourcesOf(events, sim.player);
      for (const s of from) {
        tally[`${s}Taken`] += taken / from.length;
        tally[`${s}Hull`] += (hullBefore - d.hull) / from.length;
        tally[`${s}Hits`]++;
      }
    }
    let hits = 0, beam = 0, beamHits = 0, missiles = 0, landed = 0, flared = 0, splashed = 0, crossed = 0, railed = 0, struck = 0, bladed = 0, slammed = 0, beamed = 0, rung = 0;
    const rails = events.filter((ev) => ev.type === 'beam' && ev.heavy);
    const nips = [...nipped].filter(([e, run]) => e.ai.nipped !== run).length;
    for (const ev of events) {
      if (ev.type === 'hit' && ev.targetId === id) {
        hits++;
        if (rails.some((r) => onSegment(ev.pos, r.from, r.to))) railed++; // the rail's hit lands on its line
      }
      if (ev.type === 'ordnanceHit' && ev.targetId === id) missiles++;
      if (role === 'carrier' ? ev.type === 'flakMark' : ev.type === 'flakFire' && ev.owner === 'enemy') tally.shells++; // its own, not its reserve's elites'
      if (ev.type === 'burst' && ev.kind === 'flak' && (role !== 'carrier' || ev.by === boss.id) && shipGap(sim.player, ev.pos, HIT_SCALE) < ev.radius) landed++; // the pilots fire no flak
      if (ev.type === 'flareOut' && ev.soaked && role === 'carrier' && shipGap(sim.player, ev.pos, 1) < ITEMS.flares.base.touch + 2) flared++;
      if (ev.type === 'spit' && ev.id === boss.id) tally.lobs++;
      if (splashes(ev, sim.player)) splashed++;
      if (ev.type === 'leviathanLunge') tally.lunges++;
      if (ev.type === 'leviathanBite') tally.bites++;
      if (ev.type === 'acidMark' && ev.id === boss.id) tally.lobs++;
      if (ev.type === 'debrisFling' && ev.id === boss.id) tally.flung++;
      if (ev.type === 'debrisStrike' && ev.id === boss.id) struck++;
      if (ev.type === 'organ' && !ev.mate && ev.what === 'sound') tally.sounds++;
      if (ev.type === 'organ' && !ev.mate && ev.what === 'bite') { if (!ev.again) tally.sounded++; rung++; tally.bitten += ev.took; }
      if (ev.type === 'maelstrom' && ev.what === 'volley') { tally.volleys++; volley = false; }
      if (ev.type === 'spew' && ev.id === boss.id) tally.spits++;
      if (ev.type === 'bladeThrow') tally.blades++;
      if (ev.type === 'bladeHit') bladed++;
      if (ev.type === 'jawsSlam' && ev.id === boss.id) { tally.slams++; if (ev.hit) slammed++; }
    }
    if (!volley && role === 'maelstrom' && sim.lines.some((l) => l.struck.has(id))) { volley = true; tally.beamed++; beamed++; }
    for (const l of role === 'ovarch' ? sim.lines : []) {
      if (!jets.has(l)) { jets.set(l, false); tally.streams++; }
      if (!jets.get(l) && l.struck.has(id)) { jets.set(l, true); crossed++; }
    }
    for (const l of role === 'prism' ? sim.lines : []) {
      if (!jets.has(l) && l.spec.damage > 0) { jets.set(l, false); tally.passes++; }
      if (jets.get(l) === false && l.struck.has(id)) { jets.set(l, true); beam++; beamHits++; }
    }
    let walled = 0;
    if (wall?.struck && wall !== lastWall) { lastWall = wall; walled = 1; }
    tally.walls += events.filter((ev) => ev.type === 'sacBurst').length;
    tally.walled += walled;
    for (const b of beamsOf(boss)) {
      const was = beams.get(b) ?? { mode: null, pass: 0, burned: 0 }, burned = b.burned.filter(Boolean).length;
      if (b.mode === 'sweep') {
        const fresh = was.mode !== 'sweep' || b.pass !== was.pass; // a new pass
        if (fresh) tally.passes++;
        const before = fresh ? 0 : was.burned;
        beamHits += burned - before;
        if (burned > 0 && before === 0) beam++;
      }
      beams.set(b, { mode: b.mode, pass: b.pass, burned });
    }
    tally.beam += beam;
    tally.beamHits += beamHits;
    tally.missiles += missiles;
    tally.landed += landed;
    tally.flared += flared;
    tally.splashed += splashed;
    if (sim.player.acid > 0) tally.acid += DT;
    tally.crossed += crossed;
    tally.rails += rails.length;
    tally.railed += railed;
    tally.struck += struck;
    tally.fins += nips;
    tally.bladed += bladed;
    tally.slammed += slammed;
    if (hits === 0) tally.cloud += taken;
    tally.bolts += hits - beamHits - missiles - landed - flared - splashed - crossed - nips - railed - struck - beamed - bladed - slammed - walled - rung;
  }
  const perMinute = 60 / FIGHT_TIME;
  tally.hull = DEEP - d.hull;
  tally.broken = boss.parts.filter((x) => !x.alive).length;
  for (const k of Object.keys(tally)) tally[k] *= perMinute;
  return tally;
}

/** Whether `p` lies on the segment from `a` to `b`. */
function onSegment(p, a, b) {
  const ab = b.clone().sub(a), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  return a.clone().addScaledVector(ab, t).distanceTo(p) < 1e-3;
}

/** The hull `pilot` loses a minute to a `role` boss, over its three phases, on each of `sectors` (its damage scale and its growth). */
export const hullBySector = (role, sectors, pilot = 'strafer') => sectors.map((sector) => [1, 2, 3].reduce((n, phase) => n + averaged(role, phase, pilot, undefined, sector).hull, 0) / 3);

/** `fight` averaged over `seeds` (FIGHT_SEEDS if not given), at `sector` (its FIGHT_SECTORS one if not given). */
export function averaged(role, phase, name, setup, sector, seeds = FIGHT_SEEDS) {
  const runs = seeds.map((seed) => fight(role, phase, name, seed, setup, sector));
  const out = {};
  for (const k of Object.keys(runs[0])) out[k] = runs.reduce((n, r) => n + r[k], 0) / runs.length;
  return out;
}
