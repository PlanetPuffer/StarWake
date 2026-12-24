// A ship shows its hull: from half its hull it trails smoke, from a quarter flames vent, sparks fly and small pops go
// off, and near death it pours black smoke and sheds loose panels. Read from the sim each frame and drawn through the
// effects' pools (see effects.js); nothing is written back, so the sim stays as it was. Each ship burns from wounds
// of its own, fixed on its hull, so it always smokes from the same places.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

export const SMOKING_AT = 0.5;  // the hull share at or under which a ship trails smoke…
export const BURNING_AT = 0.25; // …vents flame, sparks and pops…
export const CRITICAL_AT = 0.1; // …and pours black smoke and sheds panels
const CAPITAL = 15;      // a ship this big or bigger (the bosses) has twice the wounds, so it burns along its length
const WOUNDS = 3;        // a ship's wounds; a state opens its count of them (below)
const SHED_PANELS = 8;   // a boss's phase mark tears this many panels off its hull
const MOST = 8;          // a long frame lays at most this many of one thing at one wound
const TRAIL_GAP = 0.6;   // a moving wound lays its smoke at least every this many puff widths…
const TRAIL_CAP = 40;    // …up to this many puffs a second
// The player's ship sits just in front of the chase camera, in its own trail: its puffs stay this small and short.
const PLAYER_PUFF = 0.9, PLAYER_LIFE = 0.5;

/**
 * Each state's look, per open wound: how many wounds it opens, and per second its smoke (in `shade`, `size` ship radii
 * across, lasting `life`), flames, spark sprays, pops and panels.
 */
const STATES = [
  null,
  { wounds: 1, smoke: 10, shade: 'light', size: 0.28, life: 1.2, flame: 0, sparks: 0, pops: 0, panels: 0 },
  { wounds: 2, smoke: 14, shade: 'dark', size: 0.5, life: 1.4, flame: 30, sparks: 1.5, pops: 0.4, panels: 0 },
  { wounds: 3, smoke: 20, shade: 'black', size: 0.65, life: 1.6, flame: 45, sparks: 3, pops: 0.9, panels: 1 },
];
const CHANNELS = ['smoke', 'flame', 'sparks', 'pops', 'panels'];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The damage state at hull share `share`: 0 intact, 1 smoking, 2 burning, 3 critical (each threshold inclusive). */
export function damageState(share) {
  if (!(share <= SMOKING_AT)) return 0; // NaN reads intact
  return share <= CRITICAL_AT ? 3 : share <= BURNING_AT ? 2 : 1;
}

/**
 * `count` wound points on `plan`'s hull, in the ship's own frame: the centres of parts (not its lights) picked by an
 * rng of ship `id`'s, a mirrored part's on either side, so the same ship always burns from the same places. On a ship
 * whose wings fold (`swept`) only what is on the hull itself is: an open wing's place is empty once it has folded.
 */
export function woundPoints(plan, id, count) {
  const rng = createRng(id).fork('wounds');
  const within = plan.swept ? plan.parts.find((p) => p.kind === 'hull').size[0] / 2 : Infinity;
  const solid = plan.parts.filter((p) => p.material !== 'glow' && Math.abs(p.pos[0]) <= within);
  const parts = solid.length ? solid : plan.parts;
  return Array.from({ length: count }, () => {
    const part = parts.length ? rng.pick(parts) : null;
    const p = part ? new THREE.Vector3(...part.pos) : new THREE.Vector3();
    if (part?.mirror && rng.chance(0.5)) p.x = -p.x;
    return p.length() > plan.radius * 0.9 ? p.setLength(plan.radius * 0.9) : p;
  });
}

/**
 * A ship's damage record: its wounds, per wound and channel how far it is toward its next puff (staggered), and where
 * the ship was drawn last frame (null before its first), for how fast it moves.
 */
function recordOf(ship) {
  const count = WOUNDS * (ship.radius >= CAPITAL ? 2 : 1);
  const rng = createRng(ship.id).fork('wound carry');
  return { wounds: woundPoints(ship.plan, ship.id, count), carry: Float64Array.from({ length: count * CHANNELS.length }, () => rng.next()), last: null };
}

/** A smoke puff's width for `ship` in `look`: its share of the ship's radius, clamped, the player's capped small. */
function puffSize(ship, look) {
  const size = clamp(look.size * ship.radius, 0.7, 10);
  return ship.role === 'player' ? Math.min(size, PLAYER_PUFF) : size;
}

const _at = new THREE.Vector3();
const _out = new THREE.Vector3();
const _kick = new THREE.Vector3();

/** Whether `ship` shows its damage: alive and seen (a hidden, veiled, cloaked or arriving ship gives nothing away). */
const shows = (ship) => ship.alive && !ship.hidden && !ship.cloaked && !(ship.arrival > 0);

/** `entry` ready to burn: its damage record, and whether it is a creature (which bleeds ichor and never burns). */
function ready(entry) {
  entry.damage ??= recordOf(entry.ship);
  entry.flesh ??= entry.ship.palette.finish === 'flesh';
}

/**
 * The damage look over `effects`. `update(entry, dt)` each frame for a drawn ship (`entry.ship` the sim's, `entry.mesh`
 * where it is drawn; the record kept on the entry); `shed(entry)` tears a boss's panels off at a phase mark.
 */
export function createDamageLook(effects) {
  /** Wound `k`'s point in the world, as `entry` is drawn. */
  const woundAt = (entry, k) => _at.copy(entry.damage.wounds[k]).applyQuaternion(entry.mesh.quaternion).add(entry.mesh.position);

  /** A panel torn from wound `k` of `entry`, flung outward from the hull. */
  function tear(entry, k) {
    const { ship, mesh } = entry, r = ship.radius;
    const p = woundAt(entry, k);
    _out.copy(p).sub(mesh.position);
    if (_out.lengthSq() < 1e-9) _out.set(0, 1, 0);
    _out.setLength(4 + r * 0.4).add(_kick.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4 + r * 0.2));
    effects.panel(p, _out, ship.palette.body, clamp(r * 0.35, 0.4, 5));
  }

  /** Lay `n` of `channel` at wound `k` of `entry`, burning as `look` says. */
  function lay(entry, k, channel, n, look) {
    const { ship } = entry, r = ship.radius;
    for (let i = 0; i < n; i++) {
      const p = woundAt(entry, k);
      if (channel === 'smoke') effects.damageSmoke(p, puffSize(ship, look), look.life * (ship.role === 'player' ? PLAYER_LIFE : 1), entry.flesh ? 'ichor' : look.shade);
      else if (channel === 'flame') effects.damageFlame(p, clamp(r * 0.3, 0.5, 6));
      else if (channel === 'sparks') effects.sparks(p, false);
      else if (channel === 'pops') effects.pop(p, clamp(r * 0.15, 0.4, 4));
      else tear(entry, k);
    }
  }

  return {
    update(entry, dt) {
      const { ship } = entry, d = ship.dmg;
      if (!d || !shows(ship)) return;
      const look = STATES[damageState(d.hull / d.hullMax)];
      if (!look || !effects.room()) return;
      ready(entry);
      const rec = entry.damage, { carry } = rec;
      const speed = rec.last && dt > 0 ? rec.last.distanceTo(entry.mesh.position) / dt : 0;
      (rec.last ??= new THREE.Vector3()).copy(entry.mesh.position);
      // Smoke comes at its rate, or closer while the ship moves so its trail holds together.
      const smoke = Math.max(look.smoke, Math.min(TRAIL_CAP, speed / (puffSize(ship, look) * TRAIL_GAP)));
      for (let k = 0; k < look.wounds * (ship.radius >= CAPITAL ? 2 : 1); k++) {
        for (let c = 0; c < CHANNELS.length; c++) {
          const channel = CHANNELS[c], rate = channel === 'smoke' ? smoke : entry.flesh ? 0 : look[channel];
          if (rate <= 0) continue;
          const i = k * CHANNELS.length + c;
          carry[i] += rate * dt;
          const n = Math.floor(carry[i]);
          carry[i] -= n;
          if (n > 0) lay(entry, k, channel, Math.min(n, MOST), look);
        }
      }
    },
    shed(entry) {
      const { ship } = entry;
      if (!shows(ship)) return; // a boss staged straight into a phase, still jumping in, sheds nothing
      ready(entry);
      const { wounds } = entry.damage;
      for (let i = 0; i < SHED_PANELS; i++) {
        const k = i % wounds.length;
        if (entry.flesh) effects.damageSmoke(woundAt(entry, k), clamp(ship.radius * 0.3, 1, 10), 1.6, 'ichor');
        else {
          tear(entry, k);
          effects.sparks(woundAt(entry, k), false, 'strong');
        }
      }
    },
  };
}
