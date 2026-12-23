// The Nightjar's own cloak (docs/superpowers/specs/2026-12-10-weapons-nightjar-design.md, §3). It goes dark by itself
// once it has held its fire for a while; a shot from the dark opens the strike (every weapon hits harder), and then it
// recharges. Left unfired it runs out with no strike. Pure; the world hides the ship and raises its damage by it.
import { running } from './abilities.js';

/**
 * A Nightjar's cloak at the start of a sector, on the ship's numbers `stats` (progress.js shipStats `cloak`): `quiet`
 * the seconds since its last shot (0 while something holds it lit), then what is left of the dark (`active`), of the
 * strike and of the `cooldown`, one of them at a time.
 */
export const createDark = (stats) => ({ stats, quiet: 0, active: 0, strike: 0, cooldown: 0 });

/** What of its state is kept over a leg or a refit. */
export const darkState = ({ quiet, active, strike, cooldown }) => ({ quiet, active, strike, cooldown });

/** Whether nothing of it is running or to come back: ready to go dark. */
export const darkReady = (d) => d.active <= 0 && d.strike <= 0 && d.cooldown <= 0;

/** One step: 'start' as it goes dark, 'end' as its time runs out or something holds it lit (`lit`); else null. */
export function stepDark(d, lit, dt) {
  d.quiet = lit ? 0 : d.quiet + dt;
  if (d.active > 0) {
    d.active = lit ? 0 : Math.max(0, d.active - dt);
    if (d.active > 0) return null;
    d.cooldown = d.stats.cooldown;
    return 'end';
  }
  if (d.strike > 0) {
    d.strike = Math.max(0, d.strike - dt);
    if (d.strike === 0) d.cooldown = d.stats.cooldown;
    return null;
  }
  d.cooldown = Math.max(0, d.cooldown - dt);
  if (lit || d.cooldown > 0 || d.quiet < d.stats.wait) return null;
  d.active = d.stats.time;
  return 'start';
}

/** The ship fired: its wait starts over, and a shot from the dark ends it and opens the strike. True if it was dark. */
export function breakDark(d) {
  d.quiet = 0;
  if (d.active <= 0) return false;
  d.active = 0;
  d.strike = d.stats.window;
  return true;
}

/** What it multiplies your damage by: in the dark (the shot that breaks it) and through the strike. */
export const strikeMul = (d) => (d && (d.active > 0 || d.strike > 0) ? d.stats.damageMul : 1);

/**
 * What keeps the ship from the dark now, or null: 'landed' in a capital's bay (from its mouth on), 'leaving' as it passes
 * between a planet sector's legs, 'clamp' while its own tractor clamp grips a ship. No consumable does, nor do the ships
 * an ability calls: neither is a shot.
 */
export function heldLit(sim) {
  const p = sim.player;
  if (p.landing) return 'landed';
  if (sim.phase === 'leaving') return 'leaving';
  return running(p.ability, 'tractorclamp') ? 'clamp' : null;
}
