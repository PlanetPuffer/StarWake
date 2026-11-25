// Primary weapons: what the equipped primary fires this step, and the scatter
// gun's pellet pattern. Pure; the world spawns the shots.
import { ITEMS, statsFor } from './arsenal.js';
import { kindOf } from './matchups.js';

const KIND = { pulse: 'bolt', scatter: 'pellet', rail: 'slug' };
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // the golden angle: sunflower spacing
const DEG = Math.PI / 180;

/** The stock gun: a ship's gun numbers (see primaryShot) with nothing changed. */
const NO_GUN = Object.freeze({ fireRate: 1, range: 1, damage: 1, reach: Object.freeze({ rail: 1, lance: 1 }), rail: Object.freeze({ pierce: 0, rate: 1 }) });

/**
 * The primary `id` at `level`, armed: its catalogue numbers and the shot primaryShot refills every step. Projectiles
 * per pull, cone half-angle (degrees) and its look never change, so they are set here; the ships each one may hit
 * start at the catalogue's, which primaryShot adds a ship's Needle to.
 */
export function createPrimary(id, level) {
  const st = statsFor(id, level);
  return {
    id, level, stats: st,
    shot: { period: 0, damage: 0, speed: 0, life: 0, pellets: st.pellets ?? 1, cone: st.cone ?? 0, pierce: st.pierce ?? 1, kind: KIND[id], damageKind: kindOf(id) },
  };
}

/**
 * The primary's shot this step — seconds between trigger pulls, damage per projectile, speed, life and pierce — written
 * into `primary.shot` (nothing is allocated) and returned. The pulse blasters' level-1 numbers are the tuning
 * panel's guns and their levels scale from them, read live so the sliders apply mid-flight; the scatter gun and
 * rail driver run on their own numbers. `boost` (overdrive) multiplies fire rate and damage. `gun` is the ship's
 * (see progress.js shipStats): its fire rate and damage multiply, and its range lengthens each shot's life at the
 * gun's own speed, the rail driver's by the ship's rail reach too, its fire rate times the ship's rail rate and its
 * pierce added to (Needle). NO_GUN, the stock gun, for any ship without one.
 */
export function primaryShot(primary, tuning, boost = null, gun = NO_GUN) {
  const st = primary.stats, shot = primary.shot;
  const rail = primary.id === 'rail';
  const rateMul = (boost?.rateMul ?? 1) * gun.fireRate * (rail ? gun.rail.rate : 1), damageMul = (boost?.damageMul ?? 1) * gun.damage;
  const reach = gun.range * (rail ? gun.reach.rail : 1);
  shot.pierce = (st.pierce ?? 1) + (rail ? gun.rail.pierce : 0);
  if (primary.id === 'pulse') {
    const l1 = ITEMS.pulse.l1;
    shot.period = 1 / (st.rate * (tuning.fireRate / l1.rate) * rateMul);
    shot.damage = st.damage * (tuning.boltDamage / l1.damage) * damageMul;
    shot.speed = tuning.boltSpeed;
    shot.life = tuning.boltLife * reach;
  } else {
    shot.period = 1 / (st.rate * rateMul);
    shot.damage = st.damage * damageMul;
    shot.speed = st.speed;
    shot.life = (st.range / st.speed) * reach;
  }
  return shot;
}

/**
 * `n` pellet offsets (radians, in the aim's right/up plane) filling a cone of half-angle `coneDeg`, laid out as
 * a sunflower so they spread evenly with no RNG. `turn` rotates the whole pattern, so shots don't repeat.
 * Fills and returns `out`.
 */
export function scatterPattern(n, coneDeg, turn, out) {
  out.length = n;
  const cone = coneDeg * DEG;
  for (let i = 0; i < n; i++) {
    const r = cone * Math.sqrt((i + 0.5) / n), a = i * GOLDEN + turn;
    const p = out[i] ?? (out[i] = { x: 0, y: 0 });
    p.x = r * Math.cos(a);
    p.y = r * Math.sin(a);
  }
  return out;
}

export { GOLDEN };
