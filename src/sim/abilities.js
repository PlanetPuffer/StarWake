// Side abilities' runtime (the sides design, docs/superpowers/specs/2026-11-26-sides-design.md, §5). An ability runs
// as a module does (modules.js: a press starts it, its effect runs its `duration`, then it cools down; an instant one
// cools down from the press) in a slot of its own, on its own key (the ability action, input/bindings.js). Its numbers are its item's
// at its level (arsenal.js): the ship's module perks (Relay, Workshop, Steady supply, Spare parts) are a module's,
// not an ability's. Each ability's rules are here, pure; the world applies them (world.js stepAbility).
import { Vector3 } from 'three';
import { ROLE_STATS } from './ai.js';
import { statsFor } from './arsenal.js';
import { createModule } from './modules.js';
import { createShell } from './starfall.js';

/** The slot an ability's state says it is in (a module's is its key's index). */
const ABILITY_SLOT = 'ability';

/** The abilities that strike at a ship (a ring, a shelling, a clamp's jam, a rider's leap, a gout of acid, a Starfall): each breaks a cloak as it starts, as firing does. */
export const ATTACKS = new Set(['arcburst', 'mortarstrike', 'tractorclamp', 'launchrider', 'acidspit', 'starfall']);

/**
 * Ability `id` at `level`, ready: a module's state (see modules.js createModule), and what its effect holds while it
 * runs: the shots a Starfall holds (`shell`, see starfall.js), the ship a clamp holds (`held`), a mortar strike's mark (`strike`: `{ at, t, sent, spots }`, its spot, the
 * seconds since it was marked, the shells sent and where each lands), which outlives the press, the ships an aegis
 * bubble covers (`warded`), the ids of the ships a ram prow has struck (`struck`), where a siege lock holds the
 * ship (`anchor`) with whether the throttle and boost were held on the last step (`moving`, see freshMove), and the
 * ships a Bloom ability brought to fight for you (`brought`: a Rider's rider, a Raise's risen wreck, a Shoal's skimmers).
 */
export const createAbility = (id, level) => ({
  ...createModule(id, level, ABILITY_SLOT), shell: id === 'starfall' ? createShell(statsFor(id, level).most) : null, held: null, strike: null, warded: null, struck: null, anchor: null, moving: null, brought: null,
});

/** Whether ability `a` (or none) is `id` and running now. */
export const running = (a, id) => a !== null && a.id === id && a.active > 0;

/** Whether a Starfall is filling its shell now (see starfall.js): the main gun fires by itself, at nothing, and no beam is drawn or heard. */
export const filling = (player) => running(player.ability, 'starfall');

/** What damage to the ship is multiplied by: armour surge's `cut` off it while it runs, else 1. */
export const takenMul = (a) => (running(a, 'armoursurge') ? 1 - a.stats.cut : 1);

/** Whether the ship is out of phase (a blink's window, its `duration` after the jump): no hit lands on it. */
export const phased = (a) => running(a, 'phaseblink');

/** The ships added to what a shot of damage kind `kind` pierces: beam surge's `pierce` on energy shots while it runs. */
export const surgePierce = (a, kind) => (running(a, 'beamsurge') && kind === 'energy' ? a.stats.pierce : 0);

/** How far beyond the two hulls a clamped ship is held before the nose. */
export const CLAMP_GAP = 14;

/**
 * Why a clamp can't take `target` at `distance` (null when it can): `'none'` with no target, `'big'` for a boss, a
 * part, an emplacement or anything else big (ROLE_STATS `big`), or a ship that fights only you (`fenced`: a boss's
 * add, a site's pack), `'fast'` for one the world holds in place (`anchored`: a ground site, a latched leech, a
 * dormant mimic, a perched barbshell), and `'far'` beyond its `reach`.
 */
export function clampRefusal(a, target, distance, anchored = false) {
  if (!target) return 'none';
  return holdRefusal(target, anchored) ?? (distance > a.stats.reach ? 'far' : null);
}

/**
 * Why an ability can't hold `target` (null when it can): `'big'` for a boss, a part, an emplacement or anything else
 * big, or a ship that fights only you, and `'fast'` for one the world holds in place (see clampRefusal). A ram prow
 * holds only what a clamp could take.
 */
export function holdRefusal(target, anchored = false) {
  if (ROLE_STATS[target.role]?.big || target.fenced || target.mount) return 'big';
  return anchored ? 'fast' : null;
}

/** The share of the way to its hold point a held ship is reeled this step: about all of it over the hold's `reel`. */
export const reelShare = (dt, reel) => 1 - Math.exp((-4 * dt) / reel);

const _hold = new Vector3();

/**
 * A held ship reeled toward its hold point before `holder`'s nose (`fwd`, a unit vector), CLAMP_GAP beyond both hulls,
 * about all the way in over `reel`: your tractor clamp's hold (see world.js holdClamped) and a Tether's (stepTethers).
 * Its own flight is left as it is.
 */
export function reelIn(held, holder, fwd, dt, reel) {
  _hold.copy(holder.flight.position).addScaledVector(fwd, holder.radius + held.radius + CLAMP_GAP);
  held.flight.position.lerp(_hold, reelShare(dt, reel));
}

/** A mortar strike's shells: how high above their spots they start, how long they fall, and the gap between them. */
export const STRIKE_HEIGHT = 240;
export const STRIKE_FALL = 0.6;
export const STRIKE_GAP = 0.12;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * Where each of `n` shells lands about a strike's mark, as `[x, z]` offsets on the level: a golden-angle spiral filling
 * a disc of `radius`, evenly, the first nearest the middle. No draws: a strike falls the same way every time.
 */
export function strikePattern(n, radius) {
  return Array.from({ length: n }, (_, k) => {
    const r = radius * Math.sqrt((k + 0.5) / n), a = k * GOLDEN;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

/** The seconds after the mark at which shell `k` of a strike with `delay` is sent, to land at `delay` + k gaps. */
export const shellLeaves = (delay, k) => delay - STRIKE_FALL + k * STRIKE_GAP;

/**
 * An aegis bubble of `ship.aegis` meets `amount` of damage: it takes what it can, as a shield takes it (`shieldMul`,
 * the damage's matchup on a shield), and what it can't hold goes on. Returns what goes on; the bubble is spent by what
 * it took.
 */
export function soakBubble(ship, amount, shieldMul = 1) {
  if (!(ship.aegis > 0) || amount <= 0) return amount;
  const took = Math.min(ship.aegis, amount * shieldMul);
  ship.aegis -= took;
  return amount - took / shieldMul;
}

/**
 * Where a shot crosses a barrier from ahead, or null: `from` and `to` are where it was and is, each against where the
 * wall's middle was and is (so the wall's own motion counts), `fwd` the wall's facing (the nose) and `width` its
 * radius. It stops a shot that passes from in front of the wall's plane to behind it within `width` of its middle;
 * returns how far along (0–1) it met the wall.
 */
export function wallCrossing(from, to, fwd, width) {
  const was = from.dot(fwd), now = to.dot(fwd);
  if (was <= 0 || now > 0) return null;
  const t = was / (was - now);
  const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, z = from.z + (to.z - from.z) * t;
  const along = x * fwd.x + y * fwd.y + z * fwd.z;
  return x * x + y * y + z * z - along * along <= width * width ? t : null;
}

/** How many fighters a call brings (Needles or Talons), as the wing has room. */
export const FIGHTERS = 2;

/**
 * Each call's fighters (see world.js callFighters): its wingmen's `job` (see wing.js), the ship whose flight they fly,
 * the role their side's kit builds them as, and their callsign.
 */
export const CALLS = Object.freeze({
  needles: Object.freeze({ job: 'screen', ship: 'interceptor', role: 'dart', callsign: 'NEEDLE' }),
  talons: Object.freeze({ job: 'strike', ship: 'gunship', role: 'dart', callsign: 'TALON' }),
});

/** A running siege lock's numbers (its `rateMul` and `damageMul` on the primary), or null while none runs. */
export const siegeBoost = (a) => (running(a, 'siegelock') ? a.stats : null);

/**
 * Whether `controls` thrust or boost afresh against what was held on the last step (`moving`, `{ throttle, boost }`):
 * a forward throttle or boost pressed since, not one held through the press that started a siege lock (nor a brake).
 */
export const freshMove = (moving, controls) => (controls.throttle > 0 && !moving.throttle) || (controls.boost === true && !moving.boost && controls.brake !== true);

/** What `controls` hold, as freshMove reads it next step. */
export const movingOf = (controls) => ({ throttle: controls.throttle > 0, boost: controls.boost === true });

// ---- The Bloom's (the creature expansion, §5; PR 4b) ----
// What each brings is a ship of the Bloom's among the enemies, on your side (see the world's makeShip `friendly`),
// marked `called` with the ability's id: it takes the nearest hostile ship as its quarry, as any of the Bloom's does.

/**
 * Why a Rider can't take `target` at `distance` (null when it can): `'none'` with no target, `'far'` beyond its
 * `reach`, `'held'` for what a rider can never take (a boss, its parts or any part, a ship fenced to fight only you, a
 * ground target, a freighter, a station: see ai.js pickQuarry and rideable) or a ship a rider already holds (`taken`,
 * or `ridden`: one latched on it).
 */
export function riderRefusal(a, target, distance, ridden = false) {
  if (!target) return 'none';
  if (target.fenced || target.mount || target.grounded || target.freighter || target.station || target.taken || target.objective || ridden) return 'held';
  return distance > a.stats.reach ? 'far' : null;
}

/**
 * The roles a Raise may raise: the plain gunships, which fight whatever their quarry is (ai.js QUARRY_ROLES). The rest
 * are built round you (a sniper, a minelayer), or would turn their mechanics on you while they had no quarry (a
 * frigate's missiles, a rammer's charge at a decoy).
 */
export const RAISES = new Set(['dart', 'strafer', 'gunboat']);

/**
 * The wreck a Raise raises: of `fallen` (each `{ as: { role, host }, pos, t }`, a ship that died at `pos` at time `t` and
 * what it would rise as, see wake.js wakeAs), the nearest to `at` within the ability's `reach` that died within its
 * `recent` seconds of `now`, of a role it may raise (RAISES); null with none.
 */
export function wreckFor(fallen, at, now, { reach, recent }) {
  let best = null, bestD = Infinity;
  for (const f of fallen) {
    if (!RAISES.has(f.as.role) || now - f.t > recent + 1e-9) continue;
    const d = f.pos.distanceTo(at);
    if (d <= reach && d < bestD) [best, bestD] = [f, d];
  }
  return best;
}

/** How far apart a Shoal's skimmers come out, and how far behind your tail. */
export const SHOAL_GAP = 9;
export const SHOAL_BACK = 10;

/**
 * Where each of `n` skimmers of a Shoal comes out, as `[right, up, back]` from your tail in your ship's frame: in a
 * row across it, SHOAL_GAP apart and centred, every other one a little higher, SHOAL_BACK behind. No draws.
 */
export const shoalSpots = (n) => Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * SHOAL_GAP, (k % 2) * 3, SHOAL_BACK]);

// The Bloom's last three (PR 4c): its own body.

/**
 * Why Regrow can't start on damageable `d` (null when it can): `'whole'` with its hull and flesh both whole (the
 * shield is not its to knit).
 */
export const regrowRefusal = (d) => (d.hull >= d.hullMax && d.flesh >= d.fleshMax ? 'whole' : null);

/**
 * Regrow knits `amount` into damageable `d`: its hull first (the layer nothing else of the Bloom's grows back), then
 * its flesh with what is left, never past either's maximum; the shield is left as it is. Returns what it grew.
 */
export function regrowInto(d, amount) {
  const hull = Math.min(amount, d.hullMax - d.hull);
  d.hull += hull;
  const flesh = Math.min(amount - hull, d.fleshMax - d.flesh);
  d.flesh += flesh;
  return hull + flesh;
}

/** An acid spit's gout: its half-angle off your nose (radians). It deals its item's kind, acid (the Bloom's fire). */
export const SPIT_CONE = (25 * Math.PI) / 180;

const _gout = new Vector3();
/**
 * Whether a gout from `at` along `fwd` (a unit vector) reaches `ship`: its hull within `reach` of `at`, not behind it,
 * and within SPIT_CONE of the line, widened by its radius.
 */
export function inGout(ship, at, fwd, reach) {
  const v = _gout.copy(ship.flight.position).sub(at), r = ship.radius;
  const far = v.length();
  if (far - r > reach) return false;
  const along = v.dot(fwd);
  if (along < -r) return false;
  const across = Math.sqrt(Math.max(0, far * far - along * along));
  return across <= Math.max(0, along) * Math.tan(SPIT_CONE) + r;
}

/** Whether a shed's fresh skin keeps what eats at it off you now (a leech's drain, an acid cloud's: see world.js drain): while a Shed (`a`) runs. */
export const drainProof = (a) => running(a, 'shed');
