// A ship shows its hull: from three quarters of it a kit ship's plates are scorched, from half they are torn and it trails
// smoke, from a quarter flames vent, sparks fly and small pops go off, and near death it pours black smoke and sheds loose panels.
// Read from the sim each frame and drawn through the effects' pools (see effects.js); nothing is written back, so the sim
// stays as it was. Each ship burns from wounds of its own, fixed on its hull, so it always smokes from the same places.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { WOUNDS } from '../gen/shipkit/spots.js';

export const SCORCHED_AT = 0.75; // the hull share at or under which a kit ship's plates are scorched…
export const SMOKING_AT = 0.5;  // …a ship trails smoke…
export const BURNING_AT = 0.25; // …vents flame, sparks and pops…
export const CRITICAL_AT = 0.1; // …and pours black smoke and sheds panels
const CAPITAL = 15;      // a ship this big or bigger (the bosses) has twice the wounds, unless its mesh has them, so it burns along its length
const SHED_PANELS = 8;   // a boss's phase mark tears this many panels off its hull
const MOST = 8;          // a long frame lays at most this many of one thing at one wound
const TRAIL_GAP = 0.6;   // a moving wound lays its smoke at least every this many puff widths…
const TRAIL_CAP = 40;    // …up to this many puffs a second
const OWN_SMOKE = 18;    // your own ship's smoke, puffs a second a wound: it goes with the ship (effects.js ownDamage)…
const OWN_DRIFT = 9;     // …falling back along it this fast, gone before it reaches the camera behind
const OWN_PANEL = 0.4;   // …its loose panels small…
const OWN_PANEL_LIFE = 0.9; // …and gone in about this many seconds, before one can pass the camera
const OWN_SHADE = { light: 'dark', dark: 'black', black: 'black' }; // …and never pale: it is seen close

/**
 * Each state's look, per open wound: how many wounds it opens, and per second its smoke (in `shade`, `size` ship radii
 * across, lasting `life`), flames, spark sprays, pops and panels.
 */
export const STATES = [
  null,
  { wounds: 1, smoke: 10, shade: 'light', size: 0.28, life: 1.2, flame: 0, sparks: 0, pops: 0, panels: 0 },
  { wounds: 2, smoke: 14, shade: 'dark', size: 0.5, life: 1.4, flame: 30, sparks: 1.5, pops: 0.4, panels: 0 },
  { wounds: 3, smoke: 20, shade: 'black', size: 0.65, life: 1.6, flame: 45, sparks: 3, pops: 0.9, panels: 1 },
];
/** What smokes where a piece was shot off, a second: as STATES; `most`, its smoke however fast the ship flies. */
const STUMPS = { engine: { smoke: 14, most: TRAIL_CAP, size: 0.24, life: 1.3, sparks: 1.6 }, gun: { smoke: 9, most: 16, size: 0.15, life: 0.9, sparks: 0.8 } };
const STUMP = 0.8; // how far out along the way to a lost piece's middle its stump is
const DIES = 0.7; // a ship that has stopped for good (the Starwake, sim/starwakefight.js) burns out in so long (s): then only what smoke hangs there is left to thin away
const CHANNELS = ['smoke', 'flame', 'sparks', 'pops', 'panels'];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The damage state at hull share `share`: 0 intact, 1 smoking, 2 burning, 3 critical (each threshold inclusive). */
export function damageState(share) {
  if (!(share <= SMOKING_AT)) return 0; // NaN reads intact
  return share <= CRITICAL_AT ? 3 : share <= BURNING_AT ? 2 : 1;
}

const STEPS = [SCORCHED_AT, SMOKING_AT, BURNING_AT, CRITICAL_AT, 0]; // the last where the hull is gone
const WIDENS = 0.4; // how much of the way to the next step a hurt grows within its own

/** How badly a kit ship's hull is drawn hurt at hull share `share` (kitship.js uHurt): 0 clean, then a step at each of STEPS, widening a little within each as the hull falls. */
export function hurtOf(share) {
  if (!(share <= SCORCHED_AT)) return 0; // NaN reads intact
  let step = 0;
  while (step < STEPS.length - 2 && share <= STEPS[step + 1]) step++;
  return step + 1 + WIDENS * Math.min(1, (STEPS[step] - share) / (STEPS[step] - STEPS[step + 1]));
}

/**
 * `count` wound points on `plan`'s hull, in the ship's own frame: the centres of parts (not its lights) picked by an
 * rng of ship `id`'s, a mirrored part's on either side, so the same ship always burns from the same places.
 */
export function woundPoints(plan, id, count) {
  const rng = createRng(id).fork('wounds');
  const solid = plan.parts.filter((p) => p.material !== 'glow');
  const parts = solid.length ? solid : plan.parts;
  return Array.from({ length: count }, () => {
    const part = parts.length ? rng.pick(parts) : null;
    const p = part ? new THREE.Vector3(...part.pos) : new THREE.Vector3();
    if (part?.mirror && rng.chance(0.5)) p.x = -p.x;
    return p.length() > plan.radius * 0.9 ? p.setLength(plan.radius * 0.9) : p;
  });
}

/**
 * A ship's damage record: its wounds (null for a kit ship, whose mesh has them: see `woundsOf`), per wound and channel how
 * far it is toward its next puff (staggered), and where the ship was drawn last frame (null before its first), for how fast it moves.
 */
function recordOf(ship, kit) {
  const count = WOUNDS * (!kit && ship.radius >= CAPITAL ? 2 : 1);
  const rng = createRng(ship.id).fork('wound carry');
  return { wounds: kit ? null : woundPoints(ship.plan, ship.id, count), carry: Float64Array.from({ length: count * CHANNELS.length }, () => rng.next()), last: null };
}

/** A smoke puff's width for `ship` in `look`: its share of the ship's radius, clamped. */
const THIN = 0.4; // the Starwake you fight flies half its fight hurt: its smoke is thin, so that it hides neither itself nor what it hangs in the sky
const puffSize = (ship, look) => clamp(look.size * ship.radius * (ship.star ? THIN : 1), 0.7, 10);

const _at = new THREE.Vector3();
const _out = new THREE.Vector3();
const _kick = new THREE.Vector3();
const _flow = new THREE.Vector3();

/** Whether `ship` shows its damage: alive and seen (a hidden, veiled, cloaked or arriving ship gives nothing away). */
const shows = (ship) => ship.alive && !ship.hidden && !ship.cloaked && !(ship.arrival > 0);

/** `entry` ready to burn: its damage record, and whether it is a creature (which bleeds ichor and never burns). */
function ready(entry) {
  entry.damage ??= recordOf(entry.ship, entry.mesh.userData.kit);
  entry.flesh ??= entry.ship.palette.finish === 'flesh';
}

/** Where `entry` is wounded, in its own frame: where its mesh is drawn torn, if it is; null while none of it is built. */
const woundsOf = (entry) => (entry.mesh.userData.kit ? entry.mesh.userData.wounds : entry.damage.wounds);

/**
 * The damage look over `effects`. `update(entry, dt)` each frame for a drawn ship (`entry.ship` the sim's, `entry.mesh`
 * where it is drawn; the record kept on the entry); `shed(entry)` tears a boss's panels off at a phase mark.
 */
export function createDamageLook(effects) {
  /** Wound `k`'s point in the world, as `entry` is drawn. */
  const woundAt = (entry, k) => _at.copy(woundsOf(entry)[k]).applyQuaternion(entry.mesh.quaternion).add(entry.mesh.position);

  /** The way what comes off your own ship `entry` streams, in the world: with it, falling back along it. */
  const flowOf = ({ ship, mesh }) => _flow.set(0, 0, OWN_DRIFT).applyQuaternion(mesh.quaternion).add(ship.flight.velocity);

  /** A panel torn from wound `k` of `entry`, flung outward from the hull. */
  function tear(entry, k) {
    const { ship, mesh } = entry, r = ship.radius;
    const p = woundAt(entry, k);
    _out.copy(p).sub(mesh.position);
    if (_out.lengthSq() < 1e-9) _out.set(0, 1, 0);
    _out.setLength(4 + r * 0.4).add(_kick.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4 + r * 0.2));
    if (ship.role === 'player') effects.panel(p, _out.add(ship.flight.velocity), ship.palette.body, OWN_PANEL, OWN_PANEL_LIFE);
    else effects.panel(p, _out, ship.palette.body, clamp(r * 0.35, 0.4, 5));
  }

  /** Lay `n` of `channel` at wound `k` of `entry`, burning as `look` says. */
  function lay(entry, k, channel, n, look) {
    const { ship } = entry, r = ship.radius;
    for (let i = 0; i < n; i++) {
      const p = woundAt(entry, k);
      if (channel === 'panels') tear(entry, k);
      else if (ship.role === 'player') effects.ownDamage(p, flowOf(entry), channel, OWN_SHADE[look.shade]);
      else if (channel === 'smoke') effects.damageSmoke(p, puffSize(ship, look), look.life, entry.flesh ? 'ichor' : look.shade);
      else if (channel === 'flame') effects.damageFlame(p, clamp(r * 0.3, 0.5, 6));
      else if (channel === 'sparks') effects.sparks(p, false);
      else effects.pop(p, clamp(r * 0.15, 0.4, 4));
    }
  }

  /** The stumps of what has been shot off `entry` (sim/pieces.js): each smokes, thicker behind an engine's, and spits sparks, whatever its hull. */
  function stumps(entry, dt) {
    const { ship, mesh } = entry, { list } = ship.pieces, speed = ship.flight.velocity.length();
    entry.stumps ??= new Float64Array(list.length * 2);
    list.forEach((p, k) => {
      if (!p.off) return;
      const look = STUMPS[p.does], size = look.size * ship.radius, carry = entry.stumps;
      carry[k * 2] += Math.max(look.smoke, Math.min(look.most, speed / (size * TRAIL_GAP))) * dt;
      carry[k * 2 + 1] += look.sparks * dt;
      for (let i = 0; i < 2; i++) {
        const n = Math.min(MOST, Math.floor(carry[k * 2 + i]));
        carry[k * 2 + i] %= 1;
        for (let j = 0; j < n; j++) {
          _at.copy(p.at).multiplyScalar(STUMP).applyQuaternion(mesh.quaternion).add(mesh.position);
          if (i) effects.sparks(_at, false);
          else effects.damageSmoke(_at, size, look.life, 'dark');
        }
      }
    });
  }

  return {
    update(entry, dt) {
      const { ship } = entry, d = ship.dmg;
      if (!d) return;
      entry.mesh.userData.setHurt?.(hurtOf(Math.max(d.hull / d.hullMax, ship.shuts ?? 0)), dt); // (its wounds close as its plates shut)
      if (!shows(ship)) return;
      if (ship.pieces?.lost > 0 && effects.room()) stumps(entry, dt);
      const left = ship.stopped ? Math.max(0, 1 - (entry.out = (entry.out ?? 0) + dt) / DIES) : 1; // of its fires
      if (left === 0) return;
      const look = STATES[damageState(d.hull / d.hullMax)];
      if (!look || !effects.room()) return;
      ready(entry);
      const wounds = woundsOf(entry);
      if (!wounds) return;
      const rec = entry.damage, { carry } = rec;
      const speed = rec.last && dt > 0 ? rec.last.distanceTo(entry.mesh.position) / dt : 0;
      (rec.last ??= new THREE.Vector3()).copy(entry.mesh.position);
      // Smoke comes at its rate, or closer while the ship moves so its trail holds together; yours goes with you.
      const smoke = ship.role === 'player' ? OWN_SMOKE : Math.max(look.smoke, Math.min(TRAIL_CAP, speed / (puffSize(ship, look) * TRAIL_GAP)));
      for (let k = 0; k < (look.wounds * wounds.length) / WOUNDS; k++) {
        for (let c = 0; c < CHANNELS.length; c++) {
          const channel = CHANNELS[c], rate = channel === 'smoke' ? smoke : entry.flesh ? 0 : look[channel];
          if (rate <= 0 || (ship.stopped && channel === 'panels')) continue; // (nothing more breaks off it)
          const i = k * CHANNELS.length + c;
          carry[i] += rate * left * dt;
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
      const wounds = woundsOf(entry);
      if (!wounds) return;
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
