// A sector flown by the scripted hands of handskit.js with its space event or without it, for tests/spaceevents.test.js
// and tests/tools/spaceevents.mjs.
import { Vector3 } from 'three';
import { seedFor } from '../src/gen/scene.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { COMET, FLARE, burnsAt, freeAt, halfWidth, offCourse, shows } from '../src/sim/spaceevents.js';
import { fillTerritory } from '../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { HANDS, matesAt, shooter, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

/** Sector `seed` in `environment` as sector `number`, flown by `hands` with `wing` mates, ending on `boss` if given: `sim.space` its event if it drew one. */
export function stage({ seed, number, hands, wing = 0, environment = 'corona', boss = null }) {
  const { level } = HANDS[hands], side = 'compact', item = (id) => ({ id, level });
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], wing ? matesAt(side, 'regular', wing, seed) : []), sector: number, boss, planet: false, twist: null, capital: null, battle: null,
    territory: fillTerritory('rival1', side, 'hegemony'), mix: wing ? { kind: 'squadron', role: 'attack', wing } : { kind: 'solo' }, sectorSeed: seedFor(environment, seed * 1000),
  };
  return createSim({
    ...sectorOptions(run), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
}

/** The nearest point of comet `e`'s middle line to `pos`, short of its trail's end and not at the lump, into `out`; returns how far `pos` is outside the trail there. */
export function toTrail(e, pos, out) {
  const along = Math.min(e.length - 60, Math.max(3 * COMET.radius, out.copy(pos).sub(e.from).dot(e.dir)));
  out.copy(e.from).addScaledVector(e.dir, along).sub(pos);
  return out.length() - halfWidth(e, along / e.length);
}

const REACH = 350; // a pilot who wants the trail goes over to it from this far off it
const STYLES = {
  /** Turns away from a flare's course a moment after it shows (3 s, or 1.5 s for good hands), and out of it if caught. */
  out(hands) {
    const react = hands === 'good' ? 1.5 : 3, out = new Vector3(), soon = new Vector3();
    return (sim, c) => {
      const e = sim.space, f = sim.player.flight;
      if (e.phase === 'warn' && e.t < react) return c;
      const now = offCourse(e, f.position, e.length, out);
      if (now === Infinity || Math.min(now, offCourse(e, soon.copy(f.velocity).multiplyScalar(1.2).add(f.position))) > FLARE.radius + 20) return c;
      return controls(sim, { aimDir: out.normalize().clone(), throttle: 1, boost: now < FLARE.radius });
    };
  },
  /** Flies to the middle of a flare and stays, the worst it can do. */
  in() {
    const to = new Vector3();
    return (sim) => {
      const e = sim.space, f = sim.player.flight, along = Math.min(e.length - 200, Math.max(200, to.copy(f.position).sub(e.from).dot(e.dir)));
      to.copy(e.from).addScaledVector(e.dir, along).sub(f.position);
      const off = to.length();
      return controls(sim, { aimDir: off > 40 ? to.normalize().clone() : e.dir, throttle: off > 0.9 ? 1 : -1, boost: off > FLARE.radius });
    };
  },
  /** Goes over to a comet's trail when it is near and its own gauge is low, and boosts whenever it is in it, fighting on. */
  use() {
    const to = new Vector3();
    return (sim, c) => {
      const e = sim.space, f = sim.player.flight;
      if (freeAt(e, f.position)) return { ...c, boost: press(f) };
      return f.boost < 60 && toTrail(e, f.position, to) < REACH ? controls(sim, { aimDir: to.normalize().clone(), throttle: 1 }) : c;
    };
  },
  /** With its shield nearly gone and the trail near, boosts over to it and along it until the shield is back. */
  run() {
    const to = new Vector3();
    let away = false;
    return (sim, c) => {
      const e = sim.space, { flight: f, dmg } = sim.player, off = toTrail(e, f.position, to);
      if (dmg.shield < 0.25 * dmg.shieldMax && off < REACH) away = true;
      if (dmg.shield > 0.8 * dmg.shieldMax || off > REACH) away = false;
      if (!away) return c;
      return controls(sim, { aimDir: off > -30 ? to.normalize().clone() : alongTrail(e, f, to), throttle: 1, boost: press(f) });
    };
  },
  /** Rides a comet's trail from end to end for as long as it is there. */
  ride() {
    const to = new Vector3();
    return (sim) => {
      const e = sim.space, f = sim.player.flight, off = toTrail(e, f.position, to);
      return controls(sim, { aimDir: off > -30 ? to.normalize().clone() : alongTrail(e, f, to), throttle: 1, boost: press(f) });
    };
  },
};

/** Holds the boost, let go once it has run dry so it can be pressed again. */
const press = (f) => !f.boostLatch;

/** The way along comet `e`'s trail a rider goes: the way it goes already, turned round short of the lump and of the trail's end. */
function alongTrail(e, f, out) {
  const along = out.copy(f.position).sub(e.from).dot(e.dir), back = along < 5 * COMET.radius || (f.velocity.dot(e.dir) > 0 && along < e.length - 300);
  return out.copy(e.dir).multiplyScalar(back ? 1 : -1).clone();
}

/** A pilot who fights on as if there were no event (`on`), or does about it what STYLES[style] says while it shows. */
export function pilot(style, hands, seed) {
  const fight = shooter(HANDS[hands], seed, { hunts: true }), about = STYLES[style]?.(hands);
  return (sim) => {
    const c = fight(sim);
    return about && shows(sim.space) ? about(sim, c) : c;
  };
}

/**
 * `sim` flown by `hand`, your hull made good each step so it goes to its end, until it is cleared, `limit` seconds are up
 * or, with `eventOnly`, its event is over. `taken`: what you lost, `burned`: to a flare itself, both of your full ship;
 * `inside`: the seconds you were in it (a flare, or a comet's trail); `free`: the seconds of those you boosted for
 * nothing; `foes`: the share of the raiders' time while it was on that they were in it; `met`: whether it came before the end; `clear`: seconds, or null.
 */
export function fly(sim, hand, { limit = 420, eventOnly = false } = {}) {
  const p = sim.player, full = p.dmg.shieldMax + p.dmg.hullMax, r = { taken: 0, burned: 0, inside: 0, free: 0, foes: 0, met: false, clear: null };
  const within = (s) => burnsAt(sim.space, s.flight.position) || freeAt(sim.space, s.flight.position);
  let all = 0, inIt = 0;
  for (let i = 0; i < limit / DT && !sim.cleared && p.alive && !(eventOnly && sim.space.phase === 'over'); i++) {
    const had = p.dmg.hull + p.dmg.shield;
    sim.step(DT, hand(sim));
    r.taken += Math.max(0, had - p.dmg.hull - p.dmg.shield) / full;
    if (within(p)) {
      r.inside += DT;
      if (sim.space.kind === 'flare') r.burned += FLARE.burn * DT;
      else if (p.flight.boosting) r.free += DT;
    }
    if (sim.space?.phase === 'on') for (const e of sim.enemies) if (e.alive && !e.mount) {
      all++;
      if (within(e)) inIt++;
    }
    if (p.alive) p.dmg.hull = p.dmg.hullMax;
    sim.drainEvents();
  }
  r.met = Boolean(sim.space) && sim.space.phase !== 'idle';
  r.foes = all ? inIt / all : 0;
  r.clear = sim.cleared ? sim.time : null;
  return r;
}
