// A star corona flown by the scripted hands of handskit.js with its solar flare or without it, for tests/spaceevents.test.js
// and tests/tools/spaceevents.mjs.
import { Vector3 } from 'three';
import { seedFor } from '../src/gen/scene.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { FLARE, burnsAt, offCourse, shows } from '../src/sim/spaceevents.js';
import { fillTerritory } from '../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { HANDS, matesAt, shooter, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

/** Corona `seed` as sector `number`, flown by `hands` with `wing` mates: `sim.space` its flare if it drew one. */
export function corona({ seed, number, hands, wing = 0 }) {
  const { level } = HANDS[hands], side = 'compact', item = (id) => ({ id, level });
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], wing ? matesAt(side, 'regular', wing, seed) : []), sector: number, boss: null, planet: false, twist: null, capital: null, battle: null,
    territory: fillTerritory('rival1', side, 'hegemony'), mix: wing ? { kind: 'squadron', role: 'attack', wing } : { kind: 'solo' }, sectorSeed: seedFor('corona', seed * 1000),
  };
  return createSim({
    ...sectorOptions(run), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
}

/**
 * What a pilot does about a flare: `on` fights as if it were not there; `out` turns away from its course a moment after
 * it shows (3 s, or 1.5 s for good hands) and out of it if caught; `in` flies to its middle and stays, the worst it can do.
 */
export function pilot(style, hands, seed) {
  const fight = shooter(HANDS[hands], seed, { hunts: true }), react = hands === 'good' ? 1.5 : 3;
  const out = new Vector3(), soon = new Vector3(), to = new Vector3();
  return (sim) => {
    const e = sim.space, f = sim.player.flight, c = fight(sim);
    if (style === 'on' || !shows(e) || (e.phase === 'warn' && e.t < react)) return c;
    if (style === 'in') {
      const along = Math.min(e.length - 200, Math.max(200, to.copy(f.position).sub(e.from).dot(e.dir)));
      to.copy(e.from).addScaledVector(e.dir, along).sub(f.position);
      const off = to.length();
      return controls(sim, { aimDir: off > 40 ? to.normalize().clone() : e.dir, throttle: off > 0.9 ? 1 : -1, boost: off > FLARE.radius });
    }
    const now = offCourse(e, f.position, e.length, out);
    if (now === Infinity || Math.min(now, offCourse(e, soon.copy(f.velocity).multiplyScalar(1.2).add(f.position))) > FLARE.radius + 20) return c;
    return controls(sim, { aimDir: out.normalize().clone(), throttle: 1, boost: now < FLARE.radius });
  };
}

/**
 * `sim` flown by `hand`, your hull made good each step so it goes to its end, until it is cleared, `limit` seconds are up
 * or, with `flareOnly`, its flare is over. `taken`: what you lost, `burned`: to the flare itself, both of your full ship;
 * `inside`: the seconds you were in it; `foes`: the share of the raiders' time while it burned that they were; `clear`: seconds, or null.
 */
export function fly(sim, hand, { limit = 420, flareOnly = false } = {}) {
  const p = sim.player, full = p.dmg.shieldMax + p.dmg.hullMax, r = { taken: 0, burned: 0, inside: 0, foes: 0, clear: null };
  let all = 0, inIt = 0;
  for (let i = 0; i < limit / DT && !sim.cleared && p.alive && !(flareOnly && sim.space.phase === 'over'); i++) {
    const had = p.dmg.hull + p.dmg.shield;
    sim.step(DT, hand(sim));
    r.taken += Math.max(0, had - p.dmg.hull - p.dmg.shield) / full;
    if (burnsAt(sim.space, p.flight.position)) {
      r.burned += FLARE.burn * DT;
      r.inside += DT;
    }
    if (sim.space?.phase === 'on') for (const e of sim.enemies) if (e.alive && !e.mount) {
      all++;
      if (burnsAt(sim.space, e.flight.position)) inIt++;
    }
    if (p.alive) p.dmg.hull = p.dmg.hullMax;
    sim.drainEvents();
  }
  r.foes = all ? inIt / all : 0;
  r.clear = sim.cleared ? sim.time : null;
  return r;
}
