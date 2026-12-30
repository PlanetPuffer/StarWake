// Dropships in any fight: one glides in to its spot, settles, sets down what it carries and lifts off again to fight over
// it (see ai.js dropship). What it carries, when it comes and where are the fight's (landingforce.js, basefight's); this
// flies it down and up. Draws from the fight's own stream.
import { Quaternion, Vector3 } from 'three';

const WAVE_MOST = 2;               // after the first, at most this many come down together

const GLIDE = 900;                 // one starts its glide this far off its spot…
export const GLIDE_TIME = 20;      // …and takes this long over it (s)…
const GLIDE_FALL = 330;            // …losing this much height…
const HOVER = 60;                  // …to this over the spot, then straight down in SETTLE, sits for UNLOAD (its load set
const SETTLE = 5;                  // down half way through) and lifts to HOVER again in LIFT
export const UNLOAD = 5;
const LIFT = 4;
const READIES = 4;                 // one that stands open till its load is out begins to stand its engines up this long before its glide ends (s)…
const SAGS = 3;                    // …hangs to a side whose engine is shot off this fast (a second)…
const TURNS = 6, FACES = 4;        // …and, whichever way it came, turns to stand the way its load drives out from this long before its glide ends till this long after (s)
const OVER = 45;                   // its glide keeps this over the ground it crosses
const PATROL = 130;                // free, it circles its spot at this height

const NOSE = new Vector3(0, 0, -1);
const LEVEL = new Quaternion(), _hang = new Quaternion(), _v = new Vector3(), _at = new Vector3();
const smooth = (t) => t * t * (3 - 2 * t);

/** `n` landings as waves: one alone, so there is time to learn what it does, then WAVE_MOST at a time. */
export function landingWaves(n) {
  const waves = [1];
  for (let left = n - 1; left > 0; left -= WAVE_MOST) waves.push(Math.min(left, WAVE_MOST));
  return waves;
}

/** A landing on `spot` (`{ x, z }`) still to come: its `ship`, its `phase` ('waiting', 'glide', 'settle', 'unload', 'lift', then 'landed', or 'down' if shot down with its load aboard), and whether its load is `out`. It comes in with its nose as `came`, and stands and leaves with it as `facing`. */
export const createLanding = (spot) => ({ spot, ship: null, out: false, phase: 'waiting', t: 0, from: null, high: 0, came: new Quaternion(), facing: new Quaternion() });

/**
 * The dropships of one fight. `emit`, the sim's; `ground(x, z)`, the height they land on; `clear(at)`, whether the air
 * there is open; `dropship(at, facing)`, one made; `rng`, the fight's stream; `setDown(landing)`, what one carries put
 * on the ground. `stand`, for one that opens on the ground and stands till its load has driven out: `{ opens (s), shut (its
 * act on its legs, shut), pose(ship, act), inside(landing) (whether any of its load is still in it), faces(landing, out) (the way its nose points as it stands, flat, into `out`) }`. `bearings()`: where one may come from as seen from its spot (radians), in place of anywhere.
 */
export function createDropships({ emit, ground, clear, dropship, rng, setDown, stand = null, bearings = null }) {
  /** Where a dropship is `t` (0 to 1) along its glide from over `from` to HOVER over `spot`, into `out`. */
  function glideAt(spot, from, t, out) {
    const s = 1 - (1 - t) ** 1.6; // it slows as it comes in
    out.set(from.x + (spot.x - from.x) * s, 0, from.z + (spot.z - from.z) * s);
    const over = ground(spot.x, spot.z) + HOVER;
    out.y = Math.max(over + GLIDE_FALL * (1 - s), ground(out.x, out.z) + OVER);
    return out;
  }

  /** Eight bearings all round, from `start` on. */
  const anywhere = (start) => Array.from({ length: 8 }, (_, i) => start + (i * Math.PI) / 4);

  /** Fly landing `k`'s dropship down, set its load down and lift it off, holding while it is stunned. */
  function land(k, dt) {
    const e = k.ship, f = e.flight, { spot } = k, held = e.stun > 0 ? 0 : dt * (e.lander && k.phase !== 'unload' && k.phase !== 'shut' ? e.lander.pace : 1);
    k.t += held;
    const low = ground(spot.x, spot.z) + e.plan.foot, high = ground(spot.x, spot.z) + HOVER;
    _at.set(spot.x, high, spot.z);
    if (k.phase === 'glide') {
      glideAt(spot, k.from, Math.min(1, k.t / GLIDE_TIME), _at);
      if (k.t >= GLIDE_TIME) next(k, 'settle');
    } else if (k.phase === 'settle') {
      _at.y = high + (low - high) * smooth(Math.min(1, k.t / SETTLE));
      if (k.t >= SETTLE) {
        next(k, 'unload');
        if (stand) emit({ type: 'dropshipDown', id: e.id, pos: _at.clone() });
      }
    } else if (k.phase === 'unload') {
      _at.y = low;
      if (!k.out && k.t >= (stand ? stand.opens : UNLOAD / 2)) {
        k.out = true;
        setDown(k);
      }
      if (stand ? k.out && !stand.inside(k) : k.t >= UNLOAD) next(k, stand ? 'shut' : 'lift');
    } else if (k.phase === 'shut') {
      _at.y = low;
      if (k.t >= stand.opens) next(k, 'lift');
    } else {
      const from = k.rises?.y ?? low; // (where it was as it gave up its landing, or the ground)
      if (k.rises) _at.copy(k.rises).addScaledVector(k.drift, k.t);
      _at.y = from + Math.max(0, high - from) * smooth(Math.min(1, k.t / LIFT));
    }
    stand?.pose(e, (k.act = actOf(k)));
    f.velocity.copy(_at).sub(f.position).divideScalar(dt);
    f.position.copy(_at);
    point(k, f.quaternion);
    if (e.lander) f.quaternion.multiply(_hang.copy(LEVEL).slerp(e.lander.hangs.slerp(e.lander.hang, 1 - Math.exp(-SAGS * dt)), aloft(k)));
    f.spin.set(0, 0, 0);
    if (k.phase !== 'lift' || k.t < LIFT) return;
    k.phase = 'landed';
    e.landing = false;
    f.throttle = 1;
    if (!k.drift || k.drift.lengthSq() < 1) f.velocity.copy(NOSE).applyQuaternion(k.facing).multiplyScalar(e.plan.radius); // it moves off along its nose
    e.bound = new Vector3(spot.x, ground(spot.x, spot.z) + PATROL, spot.z);
  }
  /** Its attitude as it flies its landing, but for how it hangs. */
  const point = (k, out) => out.copy(k.came).slerp(k.facing, turned(k));
  /** How far one has turned from the way it came in to the way it stands. */
  const turned = (k) => (k.phase === 'glide' ? smooth(Math.max(0, k.t - GLIDE_TIME + TURNS) / (TURNS + FACES)) : k.phase === 'settle' ? smooth(Math.min(1, (k.t + TURNS) / (TURNS + FACES))) : 1);
  /** How far one is off the ground, 1 in the air and 0 on its legs: a dropship that hangs to a side stands level. */
  const aloft = (k) => (k.phase === 'glide' ? 1 : k.phase === 'settle' ? 1 - smooth(Math.min(1, k.t / SETTLE)) : k.phase === 'lift' ? k.high + (1 - k.high) * smooth(Math.min(1, k.t / LIFT)) : 0);
  /** How far one that stands open is on its way from flying to that. */
  function actOf(k) {
    const { shut, opens } = stand, open = (t) => shut + (1 - shut) * Math.min(1, t / opens);
    if (k.phase === 'glide') return shut * Math.max(0, Math.min(1, (k.t - GLIDE_TIME + READIES) / (READIES + SETTLE - 1)));
    if (k.phase === 'settle') return shut * Math.min(1, (k.t + READIES) / (READIES + SETTLE - 1));
    if (k.phase === 'unload') return open(k.t);
    return k.phase === 'shut' ? open(opens - k.t) : Math.min(k.act, shut * (1 - Math.min(1, k.t / LIFT)));
  }
  const next = (k, phase) => { k.phase = phase; k.t = 0; };

  return {
    /** Sends landing `k`'s dropship: its glide starts GLIDE off its spot on the bearing with the clearest air. `again`: it was on its way before you came (baseboth.js), and is not told of. */
    send(k, again = false) {
      let best = null, most = -1;
      for (const a of bearings?.() ?? anywhere(rng.range(0, Math.PI * 2))) {
        const from = new Vector3(k.spot.x + Math.cos(a) * GLIDE, 0, k.spot.z + Math.sin(a) * GLIDE);
        let open = 0;
        for (let s = 0; s <= 9; s++) if (clear(glideAt(k.spot, from, s / 9, _at))) open++;
        if (open > most) [best, most] = [from, open];
      }
      k.from = best;
      glideAt(k.spot, best, 0, _at);
      k.came.setFromUnitVectors(NOSE, _v.set(k.spot.x - best.x, 0, k.spot.z - best.z).normalize());
      if (stand) k.facing.setFromUnitVectors(NOSE, stand.faces(k, _v).normalize());
      else k.facing.copy(k.came);
      k.ship = dropship(_at, k.came);
      k.ship.landing = true; // held on its way down and up again by `land`, not its own flight (see the world's anchored)
      next(k, 'glide');
      emit({ type: 'dropship', id: k.ship.id, pos: _at.clone(), ...(again && { again }) });
    },
    /** How far landing `k` is on its way down, in s from where its glide begins. */
    since: (k) => k.t + (k.phase === 'glide' ? 0 : GLIDE_TIME + (k.phase === 'settle' ? 0 : SETTLE)),
    /** Landing `k`, sent already, is so far on it (as `since` has it, and still loaded). */
    along(k, since) {
      if (since < GLIDE_TIME) k.t = since;
      else {
        next(k, 'settle');
        k.t = Math.min(SETTLE, since - GLIDE_TIME);
      }
    },
    /** Landing `k` is long done, its dropship made anew at `at`, over its spot: it flies as one that has landed does. */
    landed(k, at) {
      k.ship = dropship(at, k.facing);
      k.ship.bound = at.clone();
      k.ship.flight.throttle = 1;
      Object.assign(k, { phase: 'landed', out: true });
    },
    /** Where one that is done circles, over `spot`. */
    over: (spot) => new Vector3(spot.x, ground(spot.x, spot.z) + PATROL, spot.z),
    /** Landing `k` has nothing left to land: its dropship flies on as it was going, or lifts off. */
    leave(k) {
      k.high = aloft(k);
      point(k, _hang);
      k.facing.copy(_hang);
      k.rises = k.ship.flight.position.clone();
      k.drift = new Vector3();
      if (k.phase === 'glide') { // (along its glide, not as fast as it goes: stunned or slowed, it goes on so)
        glideAt(k.spot, k.from, Math.min(1, (k.t + 0.1) / GLIDE_TIME), k.drift);
        k.drift.sub(glideAt(k.spot, k.from, k.t / GLIDE_TIME, _at)).setY(0).divideScalar(0.1);
      }
      next(k, 'lift');
    },
    /** Landing `k` over `dt`: its dropship on its way, or how it ended with it shot down. */
    step(k, dt) {
      if (!k.ship || k.phase === 'landed' || k.phase === 'down') return;
      if (k.ship.alive) land(k, dt);
      else k.phase = k.out ? 'landed' : 'down';
    },
  };
}
