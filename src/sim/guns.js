// Primary weapons: what the equipped primary fires this step, the two side gear guns' ramps (see stepPrimary), and the
// scatter gun's (and the acid sprayer's) pellet pattern. Pure; the world spawns the shots.
import { ITEMS, statsFor } from './arsenal.js';
import { kindOf } from './matchups.js';

const KIND = { pulse: 'bolt', scatter: 'pellet', rail: 'slug', needlegun: 'needle', arccaster: 'arc', ricochet: 'ricochet', beamcarbine: 'beamlet', massdriver: 'driver', acidsprayer: 'spray' };
/**
 * The kind of the burn an acid sprayer's droplet leaves on what it hurts (its `burn` a second for its `burnTime`, see
 * the world's sprayBurn): untyped, the acid eating in whatever the hull is, where the droplets themselves are acid.
 */
export const SPRAY_BURN_KIND = null;
/** The share of its leaps an arc finds a ship for, a leap needing the one before it: the harness's assumption (followOn). */
export const CHAIN_FINDS = 0.6;
/**
 * The share of its bounces a Ricochet slug finds a second ship for (followOn): measured with scripted hands in squadron
 * waves (tests/tools/ricochet.mjs: a second ship after 0.18–0.26 of the slugs that hit; still packs of 2, 4 and 6 give
 * 0.49, 0.85 and 0.96, a lone ship none).
 */
export const BOUNCE_FINDS = 0.25;

/**
 * What a gun with stats `stats` deals across all it reaches for each point of its strike: the Arc caster's strike and
 * its leaps as often as they find a ship (CHAIN_FINDS), the Ricochet gun's and its bounces (BOUNCE_FINDS); 1 for any
 * other gun. The harness costs your gun by it and a
 * kit's damage is divided by it (kits.js kitShot): one number for both.
 */
export function followOn(stats) {
  let sum = 1, share = 1;
  for (let k = 0; k < (stats.leaps ?? 0); k++) {
    share *= CHAIN_FINDS * stats.falloff;
    sum += share;
  }
  share = 1;
  for (let k = 0; k < (stats.bounces ?? 0); k++) {
    share *= BOUNCE_FINDS * stats.bounceShare;
    sum += share;
  }
  return sum;
}
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // the golden angle: sunflower spacing
const DEG = Math.PI / 180;

/** The stock gun: a ship's gun numbers (see primaryShot) with nothing changed. */
const NO_GUN = Object.freeze({ fireRate: 1, range: 1, damage: 1, reach: Object.freeze({ rail: 1, lance: 1 }), rail: Object.freeze({ pierce: 0, rate: 1 }) });

/**
 * The primary `id` at `level`, armed: its catalogue numbers and the shot primaryShot refills every step. Projectiles
 * per pull, cone half-angle (degrees) and its look; a Needle dart's homing, an arc's leaps and a slug's bounces never change with these, so they are set here; the ships each one may hit
 * start at the catalogue's, which primaryShot adds a ship's Needle to. `ramp` (0–1) is how far the beam carbine has
 * warmed or the mass driver spun up, and `held` whether the trigger was down at the last step (see stepPrimary).
 */
export function createPrimary(id, level, { player = false } = {}) {
  const st = statsFor(id, level);
  const own = player && st.closeTo !== undefined; // your own scatter gun's (see arsenal.js): a kit's stays as it was
  return {
    id, level, stats: st, ramp: 0, held: false,
    taper: own ? { near: 0, nearTo: 0, full: 0, end: 0, share: st.longShare, refillShare: st.refill } : null,
    shot: {
      taper: null, pattern: own ? ringPattern(st.rings) : scatterPattern,
      period: 0, damage: 0, burn: 0, speed: 0, life: 0, pellets: st.pellets ?? 1, cone: st.cone ?? 0, pierce: st.pierce ?? 1, kind: KIND[id], damageKind: kindOf(id),
      turn: st.turn ?? 0, seek: (st.seekCone ?? 0) * DEG, // a Needle dart's homing (see projectiles.js); 0 for any other gun
      leaps: st.leaps ?? 0, leap: st.leap ?? 0, falloff: st.falloff ?? 0, // an arc's (see arc.js); 0 for any other gun
      bounces: st.bounces ?? 0, // a slug's (see ricochet.js); 0 for any other gun
      bounce: st.bounces ? Object.freeze({ reach: st.bounceReach, cos: Math.cos(st.bounceCone * DEG), share: st.bounceShare, life: st.bounceLife }) : null,
    },
  };
}

/**
 * The primary's shot this step — seconds between trigger pulls, damage per projectile, the burn a second it leaves on
 * what it hurts (the acid sprayer's, through the same damage multipliers; 0 for any other gun), speed, life and pierce — written
 * into `primary.shot` (nothing is allocated) and returned. The pulse blasters' level-1 numbers are the tuning
 * panel's guns and their levels scale from them, read live so the sliders apply mid-flight; the scatter gun and
 * rail driver run on their own numbers. `boost` (overdrive) multiplies fire rate and damage. `gun` is the ship's
 * (see progress.js shipStats): its fire rate and damage multiply, and its range lengthens each shot's life at the
 * gun's own speed, the rail driver's by the ship's rail reach too, its fire rate times the ship's rail rate and its
 * pierce added to (Needle). NO_GUN, the stock gun, for any ship without one. The mass driver's rate and the beam
 * carbine's damage follow their ramp (see stepPrimary).
 */
export function primaryShot(primary, tuning, boost = null, gun = NO_GUN) {
  const st = primary.stats, shot = primary.shot;
  const rail = primary.id === 'rail';
  const rateMul = (boost?.rateMul ?? 1) * gun.fireRate * (rail ? gun.rail.rate : 1) * spun(primary);
  const damageMul = (boost?.damageMul ?? 1) * gun.damage * warmed(primary);
  const reach = gun.range * (rail ? gun.reach.rail : 1);
  shot.pierce = (st.pierce ?? 1) + (rail ? gun.rail.pierce : 0);
  shot.burn = (st.burn ?? 0) * damageMul;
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
  const fall = primary.taper;
  if (fall) { // every distance scales with the ship's range, as the reach does
    fall.near = st.close / st.damage;
    fall.nearTo = st.closeTo * reach;
    fall.full = st.range * reach; // and the refill's reach
    fall.end = st.longRange * reach;
    shot.taper = fall;
    shot.life = fall.end / st.speed;
  }
  return shot;
}

/**
 * What a shot's damage is times once it has flown `flown` (its muzzle speed times its time in the air, as a reach is
 * counted), by its `taper`: `near` until `nearTo`, a straight line to 1 at `full`, then to `share` at `end`.
 */
export function taperAt({ near, nearTo, full, end, share }, flown) {
  if (flown <= nearTo) return near;
  if (flown <= full) return near + ((1 - near) * (flown - nearTo)) / (full - nearTo);
  return 1 + (share - 1) * Math.min(1, (flown - full) / (end - full));
}

/** The mass driver's fire rate for its spin: from `spinFloor` of its rate unspun to all of it spun up; 1 for any other gun. */
const spun = (p) => (p.id === 'massdriver' ? p.stats.spinFloor + (1 - p.stats.spinFloor) * p.ramp : 1);

/** The beam carbine's damage for its warmth: `warmFloor` of its own cold, all of it warm; 1 for any other gun. */
const warmed = (p) => (p.id === 'beamcarbine' ? p.stats.warmFloor + (1 - p.stats.warmFloor) * p.ramp : 1);

/** The seconds a ramped gun takes up to full and down to nothing; other guns have no ramp. */
const RAMPS = { massdriver: ['spinUp', 'spinDown'], beamcarbine: ['warmUp', 'warmDown'] };

/**
 * One step of the primary's ramp, given whether the trigger is `held`: it rises while held and falls once let go, the
 * mass driver's spin over `spinUp` and `spinDown`, the beam carbine's warmth over `warmUp` and `warmDown`. Nothing else
 * moves it: not what the gun is aimed at, nor whether it hits.
 */
export function stepPrimary(primary, held, dt) {
  primary.held = held;
  const times = RAMPS[primary.id];
  if (times) primary.ramp = Math.min(1, Math.max(0, primary.ramp + (held ? dt / primary.stats[times[0]] : -dt / primary.stats[times[1]])));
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

/**
 * A pattern of `rings` ([pellets, share of the cone] each), every ring evenly round and set half a step off the one
 * inside it, the whole turned by `turn` as scatterPattern's is: your own scatter gun's, whose inner ring of two puts
 * pellets on what you are dead on, out to its reach. Returns a function with scatterPattern's arguments (`n` is the
 * rings' count).
 */
export function ringPattern(rings) {
  return (n, coneDeg, turn, out) => {
    out.length = n;
    let i = 0;
    for (let ring = 0; ring < rings.length; ring++) {
      const [count, share] = rings[ring], r = coneDeg * DEG * share;
      for (let k = 0; k < count; k++, i++) {
        const a = turn + (2 * Math.PI * (k + ring / 2)) / count;
        const p = out[i] ?? (out[i] = { x: 0, y: 0 });
        p.x = r * Math.cos(a);
        p.y = r * Math.sin(a);
      }
    }
    return out;
  };
}

export { GOLDEN };
