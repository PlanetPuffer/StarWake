// Primary weapons: what the equipped primary fires this step, and the scatter
// gun's pellet pattern. Pure; the world spawns the shots.
import { ITEMS, statsFor } from './arsenal.js';

const KIND = { pulse: 'bolt', scatter: 'pellet', rail: 'slug' };
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // the golden angle: sunflower spacing
const DEG = Math.PI / 180;

/**
 * The primary `{ id, level }`'s shot this step: seconds between trigger pulls, damage per projectile, speed, life,
 * projectiles per pull, cone half-angle (degrees), ships each one may hit, and its look. The pulse blasters' level-1
 * numbers are the tuning panel's guns and their levels scale from them; the scatter gun and rail driver run on
 * their own numbers. `boost` (overdrive) multiplies fire rate and damage.
 */
export function primaryShot(primary, tuning, boost = null) {
  const st = statsFor(primary.id, primary.level);
  const rateMul = boost?.rateMul ?? 1, damageMul = boost?.damageMul ?? 1;
  if (primary.id === 'pulse') {
    const l1 = ITEMS.pulse.l1;
    return {
      period: 1 / (st.rate * (tuning.fireRate / l1.rate) * rateMul),
      damage: st.damage * (tuning.boltDamage / l1.damage) * damageMul,
      speed: tuning.boltSpeed, life: tuning.boltLife,
      pellets: 1, cone: 0, pierce: 1, kind: KIND.pulse,
    };
  }
  return {
    period: 1 / (st.rate * rateMul),
    damage: st.damage * damageMul,
    speed: st.speed, life: st.range / st.speed,
    pellets: st.pellets ?? 1, cone: st.cone ?? 0, pierce: st.pierce ?? 1, kind: KIND[primary.id],
  };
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
