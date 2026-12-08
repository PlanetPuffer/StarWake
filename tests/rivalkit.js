// Rivals in the sim (docs/superpowers/specs/2026-12-08-rival-flights-design.md, §4 and §8): a rival met alone in open
// space, for the harness's terms (tests/rivals.test.js). Not a test file itself.
import { Vector3 } from 'three';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { shipStats } from '../src/sim/progress.js';
import { DT, arena, controls } from './simkit.js';

/** The reference pilot's Wayfarer at full upgrades (as curvekit.js GUNNED: every track at 5, the gun tracks too). */
const TRACKS = { hull: 5, engines: 5, boost: 5, tractor: 5, rate: 5, range: 5, damage: 5 };
export const MAXED_SHIP = Object.freeze(shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: { wayfarer: { tracks: TRACKS, secondarySlots: 1, moduleSlots: 1 } }, mastery: {}, side: null, standing: {} }));

/** A rival of `tier` in `ship` with `kit` and every trait at `trait` (a stubborn one: it never breaks off), as castFor gives them. */
export const rivalOf = ({ tier, ship, kit, trait = 0.5, habit = 'stubborn', seed = 1 }) => ({
  id: 'rv', seed, side: 'hegemony', given: 'Test', family: 'Rival', callsign: 'TEST', habit, tier, kit, rival: false, ship,
  traits: { accuracy: trait, aggression: trait, nerve: trait, reflexes: trait },
});

/**
 * The reference pilot at full upgrades (curvekit.js GUNNED's reach: every item at 5, the gun tracks maxed) on `primary`,
 * flying a still course at half throttle, or weaving across it (`weave`), its aim on the rival's lead point (the aim
 * assist's) and firing while on it, against `pilot` (rivalOf's) arriving `range` ahead, for at most `seconds`: `{ kill
 * (seconds to down it, or null), shots (fired), dealt (what the rival landed a second on the pilot's hull and shield) }`.
 * The pilot's hull is too deep to fall, so it fights the whole time.
 */
export function duel(pilot, { primary = 'rail', seconds = 90, seed = 5, weave = true, range = 350, fire = true } = {}) {
  const ship = MAXED_SHIP;
  const sim = arena({ primary: { id: primary, level: 5 }, shield: { id: 'standard', level: 5 } }, {}, seed, { ship });
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e7;
  const f = sim.player.flight;
  const e = sim.spawnRival(pilot, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), range));
  let shots = 0, kill = null, lost = 0, was = d.hull + d.shield;
  const aim = new Vector3();
  for (let i = 0; i < Math.round(seconds / DT) && kill === null; i++) {
    const p = sim.player;
    aim.copy(p.hasLead ? p.lead : e.flight.position).sub(f.position).normalize();
    const c = controls(sim, { aimDir: aim, aimUp: upOf(f.quaternion, new Vector3()), throttle: 0.5, fire: fire && p.onTarget });
    if (weave) c.aimDir.applyAxisAngle(c.aimUp, 0.25 * Math.sin(i * DT * 1.3));
    sim.step(DT, c);
    for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.owner === 'player') shots++;
    const now = d.hull + d.shield;
    if (now < was) lost += was - now;
    was = now;
    if (!e.alive) kill = (i + 1) * DT;
  }
  return { kill, shots, dealt: lost / (kill ?? seconds), sim, rival: e };
}
