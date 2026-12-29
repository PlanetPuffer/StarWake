// A navy's satellite over a planet you attack (docs/superpowers/specs/2026-12-28-satellite-design.md §7), there as you arrive (its plans gen/rivalsatplan.js). It watches you: its dish
// turns on you and lights up, and at CALL.at it calls the first wave, which waits for that. Fire on anything of it but the dish and it calls at once; break the dish first, and the wave
// finds out for itself, later and without its light ships. While the dish stands the breathers are a relay's. Its berths mend raiders, its guns are a cruiser's small ones, slower. It
// holds nothing up, and never makes a sector's raiders more. It is a cruiser to the rest of the sim (cruiser.js makeCruiser): in `sim.cruisers`, `sim.waveCruiser` and `sim.rivalSat`.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { RIVAL_SATS } from '../gen/rivalsatplan.js';
import { createRng } from '../core/rng.js';
import { ROLE_STATS } from './ai.js';
import { createBreach } from './breach.js';
import { CAPITAL_GRIND } from './capital.js';
import { armCruiser, breakUp, comeApart, isSmallGun, makeCruiser } from './cruiser.js';
import { FIRES, GUN_CONE } from './cruiserwave.js';
import { createDamageable } from './damage.js';
import { arriving } from './hyperspace.js';
import { spare } from './snare.js';
import { bloomHeld } from './territory.js';
import { walkerPay } from './walkerfight.js';
import { makeFor } from './wing.js';

/** There is one from this sector on; middling, then great, from these. */
export const SATS_FROM = 3;
const LARGER = Object.freeze([6, 10]);
/** The first wave comes at its call, `at` s after you arrive; with its dish broken before that `late` s after, `fewer` of its ships left out. A stray shot or two is no attack: it takes `stray` harm to anything but its dish (before the sector's scale) for it to call at once. */
export const CALL = Object.freeze({ at: 14, late: 26, fewer: 1 / 3, stray: 20 });
/** Its berths take a raider under `below` of its hull within `reach`, who is whole again `takes` s after it is in, once each; it looks every `look` s. */
export const BERTHS = Object.freeze({ below: 0.4, reach: 900, takes: 8, look: 0.5 });
/** Its guns rest this many times as long as a cruiser's in a wave (cruiserwave.js FIRES), and reach so far. */
export const SAT_GUNS = Object.freeze({ rests: 3, reach: 450 });
/** It pays this share of what the sector's walker does. */
export const SAT_PAY = 1 / 4;
/** It stands this far from where you arrive, on the way to the planet, its head leant this far to you (a tangent), and you arrive looking so far past it (radians). */
const STANDS = Object.freeze({ off: 700, lean: 0.36, aside: 0.16, clear: 160 });
const OUT = 90, NEAR = 26, GRIP = 0.9; // a raider makes for a point this far out from its berth, then in, is held this near it, and drawn in by this share a second…
const CLEAR = 40;                       // it flies round the satellite this far clear of it
const SPLASH = 4;                       // a blast at the dish does this many times as much to what is round it, and is still no attack on that…
const PARDON = 0.2;                     // …nor is what goes through it, so long after
const LETS_GO = 45;                    // …and leaves at this speed
const DISH_TURNS = 1.1;                // radians a second its dish turns
const CRUISER = Object.freeze({ hegemony: 'bombard', compact: 'vigil' });
/** Raiders that mend: a fighter flown by somebody, no creature and no big ship. */
const MENDS = new Set(['dart', 'strafer', 'sniper', 'minelayer', 'frigate', 'shielder', 'rival']);

/** The size of a navy's satellite in sector `number`: 0 small, 1 middling, 2 great. */
export const satSize = (number) => LARGER.filter((from) => number >= from).length;

/** The design of the satellite over the planet of `run`'s sector as you fly the space over it, or null: a navy's own planet, from SATS_FROM, with a fight above it that is not on you already, as an ambush is (the Bloom's: not yet). Never over your own base, whoever holds the space it is in: an attack on it (`fight`, or `both` once you have crossed) brings a cruiser of its own. */
export function satelliteOver({ planet, leg, spaceWaves, territory, sector, twist, fight, both }) {
  if (!planet || leg !== 'space' || fight || both || twist === 'ambush' || !((spaceWaves ?? 1) >= 1) || sector < SATS_FROM || territory?.kind !== 'rival' || bloomHeld(territory)) return null;
  return RIVAL_SATS[territory.sides[0]]?.[satSize(sector)].design ?? null;
}

const _to = new Vector3(), _a = new Vector3();
const _m = new Matrix4(), _q = new Quaternion();

/** Where satellite `plan` stands in `scene` (gen/scene.js): `{ pos, quaternion, facing }`, `facing` the way you look as you arrive at the middle. */
export function satelliteStand(plan, scene, seed) {
  const rng = createRng(seed).fork('rival satellite'), side = rng.chance(0.5) ? 1 : -1, reach = plan.length / 2;
  const planet = new Vector3(...scene.planets[scene.descent].pos).normalize();
  const across = new Vector3(0, 1, 0).cross(planet);
  if (across.lengthSq() < 1e-3) across.set(1, 0, 0);
  const up = new Vector3().crossVectors(planet, across.normalize()).normalize(), pos = new Vector3();
  const bodies = [...scene.planets, scene.star].filter((b) => b?.pos);
  for (const turn of [0.16, -0.16, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) { // beside the planet's middle, or further round where another body is in the way
    pos.copy(planet).applyAxisAngle(up, turn * side).multiplyScalar(STANDS.off);
    if (bodies.every((b) => pos.distanceTo(_a.fromArray(b.pos)) > b.radius + reach + STANDS.clear)) break;
  }
  const way = pos.clone().normalize(), head = up.clone().addScaledVector(way, -STANDS.lean - up.dot(way)).normalize();
  _to.copy(way).negate().addScaledVector(head, way.dot(head)).normalize(); // its front to you, square to its head
  return { pos, quaternion: new Quaternion().setFromRotationMatrix(_m.lookAt(_a.set(0, 0, 0), _to, head)), facing: way.clone().applyAxisAngle(up, STANDS.aside * side) };
}

/** `groups` (a wave's, run.js planWaves) with a third of its ships left out, the lightest first, but nobody in particular (snare.js spare), nor any of the first `kept` groups (a trap's fighters, already met). */
export function lighter(groups, kept = 0) {
  const tough = ({ role }) => ROLE_STATS[role].hull + ROLE_STATS[role].shield, out = groups.map((g) => ({ ...g })), all = out.reduce((n, g) => n + g.count, 0);
  let left = Math.min(Math.round(all * CALL.fewer), all - 1);
  for (const g of out.slice(kept).filter(spare).sort((a, b) => tough(a) - tough(b))) {
    const off = Math.min(left, g.count);
    g.count -= off;
    left -= off;
  }
  return out.filter((g) => g.count > 0);
}

/**
 * The satellite `plan` of a sector, standing at `stand` (satelliteStand). `world`: `{ sim, seed, palette, emit, newId(), addPart, withdraw, destroy(part, by), grind(c), blast(pos, harm), defeat(id), pay(points, pos, by) }`.
 */
export function createRivalSat(world, plan, stand) {
  const { sim, emit } = world, rng = createRng(world.seed).fork('rival satellite looks');
  const hull = plan.hull * sim.difficulty.hull;
  const c = makeCruiser(world, plan, {
    side: plan.side, palette: world.palette, arrival: 0, flagship: null, battle: false, leads: true, sat: true, wave: null, payScale: 0,
    ai: {}, harm: new Map(), dmg: createDamageable({ hull }), role: 'rivalsat', class: ROLE_STATS.rivalsat.class, friendly: false, mount: null, latch: null, breach: createBreach(), burn: null,
    wardedBy: null, wardTakes: 1, stun: 0, jam: 0, hurtAt: -Infinity, gunReach: SAT_GUNS.reach,
    unspoken: true,  // it has not called yet, nor lost its dish: till then your wing and your capital leave it to you (ai.js leftToYou)
    calls: false,    // it has called, and its dish stands: the breathers are a relay's
    silenced: false, // its dish was broken before it called: the first wave comes late and lighter
    callAt: CALL.at, dish: { yaw: 0, charge: 0 }, drift: null,
  });
  c.flight.position.copy(stand.pos);
  c.flight.quaternion.copy(stand.quaternion);
  armCruiser(world, c, rng, { cone: GUN_CONE, paid: true });
  c.fireEvery = { pdturret: FIRES[CRUISER[plan.side]].pdturret * SAT_GUNS.rests };
  for (const p of c.parts) p.wave = null;
  const dish = c.parts.find((p) => p.role === 'satdish'), clear = c.hull.reach + CLEAR;
  let elsewhere = 0, now = 0, pardon = 0, pardonTill = 0; // the harm you have done all but its dish; this step's; how much a hit on the dish excuses of it, and till when
  let looks = 0, met = false, told = false;
  c.berths = plan.berths.map((b) => {
    const pos = new Vector3(...b.pos).applyQuaternion(stand.quaternion).add(stand.pos), out = new Vector3(...b.out).applyQuaternion(stand.quaternion);
    return { pos, out, off: pos.clone().addScaledVector(out, OUT), quaternion: new Quaternion().setFromRotationMatrix(_m.lookAt(out, _a.set(0, 0, 0), _to.set(0, 1, 0).applyQuaternion(stand.quaternion))), ship: null, held: false, in: false };
  });
  sim.cruisers.push(c);
  sim.waveCruiser = sim.rivalSat = c;
  sim.phaseTimer = c.callAt;

  /** It calls: the first wave is on its way. */
  function call(early) {
    c.unspoken = false;
    c.calls = true;
    if (sim.phase === 'arrive') sim.phaseTimer = 0;
    emit({ type: 'satCalls', id: c.id, early, pos: dish.flight.position.clone() });
  }

  /** `b`'s ship is let go of, `whole` or as it is. */
  function letGo(b) {
    const e = b.ship;
    b.ship = null;
    b.held = b.in = false;
    if (!e) return;
    e.satBerth = null;
    if (e.alive) e.flight.velocity.copy(b.out).multiplyScalar(LETS_GO);
  }

  /** All of it is gone, by `by`: it breaks up, and pays. */
  function down(by) {
    if (!c.alive) return;
    const { unspoken } = c;
    c.calls = c.unspoken = false;
    for (const b of c.berths) letGo(b);
    c.alive = false;
    for (const p of c.vital) if (p.alive) world.destroy(p, by);
    breakUp({ ...world, defeat: () => world.defeat(plan.known) }, c, by);
    if (unspoken) hush();
    world.pay(Math.round(10 * walkerPay(sim.sector ?? 1) * SAT_PAY), c.flight.position, by);
  }

  /** Its dish is gone before it called. */
  function hush() {
    c.unspoken = false;
    c.silenced = true;
    if (sim.phase === 'arrive') sim.phaseTimer = Math.max(0, CALL.late - sim.time);
  }

  const left = (n, p) => n + (p.alive ? Math.max(0, p.dmg.hull) : 0);
  /** Its hull is what is left of what has to be broken. */
  function wear() { c.dmg.hull = c.vital.reduce(left, 0); }

  /** Whether raider `e` may go to a berth: hurt enough, free to fly, and not mended here before. */
  const wants = (e) => e.alive && MENDS.has(e.role) && e.side === c.side && !e.friendly && !e.mount && !e.ace && !e.satBerth && !e.satSeen && sim.player.ability?.held !== e && !arriving(e) && !e.latch && !e.hidden && !e.terms && !e.taken && !(e.stun > 0)
    && e.dmg.hull < BERTHS.below * e.dmg.hullMax && e.flight.position.distanceToSquared(c.flight.position) < BERTHS.reach ** 2;

  /** Where to fly from `at` for `to`: there, or past its side where it stands in the way. Read at once: a scratch vector. */
  function clearOf(at, to) {
    const way = _a.copy(to).sub(at), far = way.length(), along = _to.copy(c.flight.position).sub(at).dot(way.divideScalar(far || 1));
    if (along <= 0 || along >= far) return to;
    const side = way.multiplyScalar(along).add(at).sub(c.flight.position), gap = side.length();
    if (gap >= clear) return to;
    if (gap < 1) side.set(0, 1, 0); else side.divideScalar(gap);
    return side.multiplyScalar(clear * 1.25).add(c.flight.position);
  }

  function stepBerths(dt) {
    for (const b of c.berths) {
      const e = b.ship;
      if (!e) continue;
      if (!e.alive || e.latch || e.taken || e.terms || (e.stun > 0 && b.in) || sim.player.ability?.held === e) { letGo(b); continue; }
      const f = e.flight;
      if (!b.held) {
        if (!b.in && f.position.distanceTo(b.off) < NEAR) b.in = true;
        b.held = b.in && f.position.distanceTo(b.pos) < NEAR;
        continue;
      }
      f.velocity.set(0, 0, 0);
      f.position.lerp(b.pos, Math.min(1, GRIP * dt * 4));
      f.quaternion.slerp(b.quaternion, Math.min(1, GRIP * dt * 3));
      e.dmg.hull = Math.min(e.dmg.hullMax, e.dmg.hull + (e.dmg.hullMax * dt) / BERTHS.takes);
      if (e.dmg.hull >= e.dmg.hullMax) letGo(b);
    }
    if ((looks -= dt) > 1e-9) return;
    looks = BERTHS.look;
    for (const b of c.berths) {
      if (b.ship) continue;
      let best = null, bestD = Infinity;
      for (const e of sim.enemies) {
        if (!wants(e)) continue;
        const d = e.flight.position.distanceToSquared(b.pos);
        if (d < bestD) [best, bestD] = [e, d];
      }
      if (!best) return;
      b.ship = best;
      best.satBerth = b;
      best.satSeen = true;
      if (!told) emit({ type: 'satMends', id: c.id, ship: best.id, pos: b.pos.clone() });
      told = true;
    }
  }

  /** Its dish follows you, and lights as its call comes near; once it has called it stays lit. */
  function stepDish(dt) {
    _a.copy(sim.player.alive ? sim.player.flight.position : sim.lastSeen).sub(dish.flight.position).applyQuaternion(_q.copy(c.flight.quaternion).invert());
    const off = Math.atan2(-_a.x, -_a.z) - c.dish.yaw, round = off - 2 * Math.PI * Math.round(off / (2 * Math.PI)), by = DISH_TURNS * dt;
    c.dish.yaw += Math.max(-by, Math.min(by, round));
    c.dish.charge = c.unspoken ? Math.min(1, sim.time / c.callAt) : dish.alive ? 1 : 0;
  }

  return {
    c,
    /** What takes a hit on its hull at `at`: the nearest standing of the parts it is broken by; null for a blast (`at` null), which reaches those by itself. */
    struck(at) {
      let best = null, bestD = Infinity;
      if (at) for (const p of c.vital) {
        const d = p.alive ? p.flight.position.distanceToSquared(at) : Infinity;
        if (d < bestD) [best, bestD] = [p, d];
      }
      return best;
    },
    /** `e`'s controls on its way to its berth, or held in it. */
    controls(e) {
      const b = e.satBerth;
      return makeFor(e, sim, b.held || b.in ? b.pos : clearOf(e.flight.position, b.off), b.held ? 0 : 6, false);
    },
    /** You did `harm` to its part `part`: fired on anywhere but at its dish, it calls. */
    touched(part, harm) {
      if (part !== dish) now += harm;
      else [pardon, pardonTill] = [pardon + SPLASH * harm, sim.time + PARDON];
    },
    /** Its part `part` is down, by `by`. */
    partDown(_, part, by) {
      if (!c.alive || isSmallGun(part)) return;
      if (part !== dish) {
        wear();
        if (!c.vital.some((p) => p.alive)) return void down(by);
        emit({ type: 'satPart', id: c.id, left: c.vital.reduce((n, p) => n + p.alive, 0), by, pos: part.flight.position.clone() });
        return;
      }
      const { unspoken } = c;
      c.calls = false;
      if (unspoken) hush();
      emit({ type: 'satSilenced', id: c.id, inTime: unspoken, by, pos: part.flight.position.clone() });
    },
    step(dt) {
      if (!met) {
        met = true;
        emit({ type: 'satSees', id: c.id, design: plan.design, time: c.callAt, pos: c.flight.position.clone() });
      }
      if (!c.alive) {
        if (!c.apart) c.flight.position.addScaledVector(c.flight.velocity, dt);
        comeApart(world, c, dt);
        return;
      }
      if ((c.grind -= dt) <= 1e-9) {
        c.grind = CAPITAL_GRIND;
        world.grind(c);
      }
      wear();
      if (c.unspoken) {
        if (sim.time > pardonTill) pardon = 0;
        const free = Math.min(pardon, now);
        elsewhere += now - free;
        pardon -= free;
        now = 0;
        if (elsewhere > CALL.stray * sim.difficulty.hull) call(true);
        else if (sim.time >= c.callAt - 1e-9) call(false);
      }
      stepDish(dt);
      stepBerths(dt);
    },
  };
}
