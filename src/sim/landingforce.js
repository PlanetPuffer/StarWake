// A Bloom pilot's own ground (see docs/superpowers/specs/2026-12-07-bloom-descent-design.md §2): a navy's landing force
// comes down on it. Dropships glide in, land, each set a beachhead down (a flak gun beside a burner) and take off to
// fight over it; a standing burner's fire spreads over the living ground and burns the nests it reaches. The nests
// hatch young and the rooted spitters fire, both on your side. Every dropship and beachhead down holds the ground;
// every nest burned loses it. The world stands and flies the ships (see its `landing`); this says where, when and what
// they do. Draws from a stream of its own.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { hostile } from './sides.js';

/** The nests you guard. */
export const NESTS = 4;
/** The most spitters at each of its sites, where that site's guards would stand. */
export const SPITTERS = 2;
const WAVE_MOST = 2;               // after the first, at most this many dropships come down together…
const FIRST_WAVE = 6;              // …the first this long after you arrive (s)…
export const FLIER_GAP = [16, 24]; // the attackers' fliers come this often (s): the landing force is most of the fight
export const WAVE_GAP = 50;        // …each next one this long after the last, or REST after the last one's force is gone
const REST = 5;

const NEAR = [150, 230];           // a beachhead stands this far from the nest it is after…
const TRIES = 40, FURTHER = 70;    // (this many places tried round each, then as many this much further out, RINGS times in all)
const RINGS = 6;
const CLEAR_OF = 120;              // …and at least this from every other
export const SPOT_ROOM = 52;       // the ground a beachhead takes up, round its middle
export const APART = 26;           // its gun and its burner stand this far either side of that middle

const GLIDE = 900;                 // a dropship starts its glide this far off its spot…
const GLIDE_TIME = 20;             // …and takes this long over it (s)…
const GLIDE_FALL = 330;            // …losing this much height…
const HOVER = 60;                  // …to this over the spot, then straight down in SETTLE, sits for UNLOAD (the beachhead
const SETTLE = 5;                  // set down half way through) and lifts to HOVER again in LIFT
export const UNLOAD = 5;
const LIFT = 4;
const OVER = 45;                   // its glide keeps this over the ground it crosses
const PATROL = 130;                // free, it circles its beachhead at this height (see ai.js dropship)

/** A burner's fire spreads this fast from it (units a second)… */
export const FIRE_SPEED = 6;
/** …as far as this… */
export const FIRE_REACH = 900;
/** …and burns a nest it has reached down in this long (s). */
export const BURN_TIME = 15;

const COOL_TIME = 25;              // a fire whose burner is down cools over this long (s), to a last glow of its embers
const EMBERS = 0.15;

const HATCH = [20, 30];            // a nest hatches this often (s), while its last young is gone…
const SPORES = 0.4;                // …a spore this often, else a skimmer
const KEEP = 90;                   // the young circle their nest this far out and up, at KEEP_SPEED radians a second…
const KEEP_SPEED = 0.5;
const KEEP_REACH = 520;            // …and take no one further than this from it
const LOOK = 0.5;                  // a spitter looks for what to shoot this often (s)…
const SPIT_REACH = 520;            // …within this…
const SPIT_CONE = Math.cos((68 * Math.PI) / 180); // …and this of straight up from it

/** The dropships that come down over sector `s` (its place on the curve): all of them by sector 6, so the steps past it are the sectors' own. */
export const landings = (s) => (s < 6 ? 2 : 3);

/** `n` landings as waves: one alone, so there is time to learn what it does, then WAVE_MOST at a time. */
export function landingWaves(n) {
  const waves = [1];
  for (let left = n - 1; left > 0; left -= WAVE_MOST) waves.push(Math.min(left, WAVE_MOST));
  return waves;
}

/** What the ground of sector `s` stands and what comes down on it: `{ nests, waves, total }`, `total` what the objective counts. */
export const planLanding = (s) => ({ nests: NESTS, waves: landingWaves(landings(s)), total: 2 * landings(s) });

const UP = new Vector3(0, 1, 0), NOSE = new Vector3(0, 0, -1);
const _v = new Vector3(), _at = new Vector3();
const smooth = (t) => t * t * (3 - 2 * t);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * The spots `count` beachheads land on, `{ x, z }`: each NEAR its nest (`nests`, `[{ x, z }]`, taken in turn from site to
 * site) and CLEAR_OF the rest, on ground `level(x, z, room)` says takes it, apart from each other; where nothing near
 * its nest will do, FURTHER out from it, and only then round the next: a site no fire comes to could not be lost.
 */
export function planSpots(rng, count, nests, level) {
  const spots = [];
  const free = (p) => nests.every((n) => flat(n, p) >= CLEAR_OF) && spots.every((s) => flat(s, p) >= 2 * SPOT_ROOM) && level(p.x, p.z, SPOT_ROOM);
  for (let i = 0; i < count; i++) {
    let found = null;
    for (let k = 0; k < nests.length && !found; k++) {
      const nest = nests[(i + k) % nests.length];
      for (let out = 0; out < RINGS && !found; out++) {
        for (let t = 0; t < TRIES && !found; t++) {
          const a = rng.range(0, Math.PI * 2), d = rng.range(...NEAR) + out * FURTHER, p = { x: nest.x + Math.cos(a) * d, z: nest.z + Math.sin(a) * d };
          if (free(p)) found = p;
        }
      }
    }
    if (found) spots.push(found);
  }
  return spots;
}

/**
 * The landing force of one surface. `world`: `{ sim, emit, dropship(at, facing), stand(role, x, z) (a gun or a burner,
 * the objective's), hatch(role, at, facing) (your nest's young), burn(nest, amount), clear(at) (open air), lost() }`;
 * `plan` planLanding's, `spots` planSpots', `nests` and `spitters` the ships standing. `fires`, each burner's, is what
 * the view draws: `{ x, z, r, heat }` (how far it has burnt, and how hot its edge is: 1 while its burner stands). `step(dt)` each step; `worth(ship)`, how many of the objective's count go
 * down with `ship`.
 */
export function createLandingForce(world, { seed, plan, spots, nests, spitters }) {
  const { sim, emit } = world;
  const rng = createRng(seed).fork('landing force');
  // A wave whose spots the ground had no room for is smaller; a wave's landings, `{ spot, ship, phase, t, from, at }`.
  const landings = spots.map((spot) => ({ spot, ship: null, gun: null, burner: null, fire: null, phase: 'waiting', t: 0, from: null, facing: new Quaternion() }));
  const waves = [];
  for (const n of plan.waves) waves.push(landings.slice(waves.flat().length, waves.flat().length + n));
  const fires = [];
  const broods = nests.map((nest) => ({
    nest, wait: rng.range(...HATCH) / 2, young: null, turn: rng.range(0, Math.PI * 2),
    post: { position: nest.flight.position.clone(), velocity: new Vector3(), about: nest.flight.position, reach: KEEP_REACH },
  }));
  let wave = 0, wait = FIRST_WAVE, look = 0, time = 0;

  const ground = (x, z) => sim.terrain.surfaceAt(x, z);
  /** Whether landing `k` has nothing left standing or to come. */
  const spent = (k) => k.phase === 'down' || (k.phase === 'landed' && !k.ship.alive && !k.gun.alive && !k.burner.alive);

  /** A dropship's glide starts GLIDE off its spot on the bearing with the clearest air. */
  function send(k) {
    let best = null, most = -1;
    const start = rng.range(0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const a = start + (i * Math.PI) / 4, from = new Vector3(k.spot.x + Math.cos(a) * GLIDE, 0, k.spot.z + Math.sin(a) * GLIDE);
      let clear = 0;
      for (let s = 0; s <= 9; s++) if (world.clear(glideAt(k.spot, from, s / 9, _at))) clear++;
      if (clear > most) [best, most] = [from, clear];
    }
    k.from = best;
    glideAt(k.spot, best, 0, _at);
    k.facing.setFromUnitVectors(NOSE, _v.set(k.spot.x - best.x, 0, k.spot.z - best.z).normalize());
    k.ship = world.dropship(_at, k.facing);
    k.ship.landing = true; // held on its way down and up again by `land`, not its own flight (see the world's anchored)
    k.phase = 'glide';
    k.t = 0;
    emit({ type: 'dropship', id: k.ship.id, pos: _at.clone() });
  }

  /** Where a dropship is `t` (0 to 1) along its glide from over `from` to HOVER over `spot`, into `out`. */
  function glideAt(spot, from, t, out) {
    const s = 1 - (1 - t) ** 1.6; // it slows as it comes in
    out.set(from.x + (spot.x - from.x) * s, 0, from.z + (spot.z - from.z) * s);
    const over = ground(spot.x, spot.z) + HOVER;
    out.y = Math.max(over + GLIDE_FALL * (1 - s), ground(out.x, out.z) + OVER);
    return out;
  }

  /** Fly landing `k`'s dropship down, set its beachhead down and lift it off, holding while it is stunned. */
  function land(k, dt) {
    const e = k.ship, f = e.flight, { spot } = k, held = e.stun > 0 ? 0 : dt;
    k.t += held;
    const low = ground(spot.x, spot.z) + e.plan.foot, high = ground(spot.x, spot.z) + HOVER;
    _at.set(spot.x, high, spot.z);
    if (k.phase === 'glide') {
      glideAt(spot, k.from, Math.min(1, k.t / GLIDE_TIME), _at);
      if (k.t >= GLIDE_TIME) next(k, 'settle');
    } else if (k.phase === 'settle') {
      _at.y = high + (low - high) * smooth(Math.min(1, k.t / SETTLE));
      if (k.t >= SETTLE) next(k, 'unload');
    } else if (k.phase === 'unload') {
      _at.y = low;
      if (!k.burner && k.t >= UNLOAD / 2) setDown(k);
      if (k.t >= UNLOAD) next(k, 'lift');
    } else {
      _at.y = low + (high - low) * smooth(Math.min(1, k.t / LIFT));
    }
    f.velocity.copy(_at).sub(f.position).divideScalar(dt);
    f.position.copy(_at);
    f.quaternion.copy(k.facing);
    f.spin.set(0, 0, 0);
    if (k.phase !== 'lift' || k.t < LIFT) return;
    k.phase = 'landed';
    e.landing = false;
    f.throttle = 1;
    _v.copy(NOSE).applyQuaternion(k.facing).multiplyScalar(e.plan.radius); // it moves off along its nose
    f.velocity.copy(_v);
    e.bound = new Vector3(spot.x, ground(spot.x, spot.z) + PATROL, spot.z);
  }
  const next = (k, phase) => { k.phase = phase; k.t = 0; };

  /** The beachhead: its gun and its burner either side of where the dropship sits, across it; the fire starts from the burner. */
  function setDown(k) {
    const { spot } = k;
    _v.set(1, 0, 0).applyQuaternion(k.facing).multiplyScalar(APART);
    k.gun = world.stand('flak', spot.x + _v.x, spot.z + _v.z);
    k.burner = world.stand('burner', spot.x - _v.x, spot.z - _v.z);
    k.gun.beside = k.burner; // the HUD marks the burner for both while it stands
    k.fire = { x: k.burner.flight.position.x, z: k.burner.flight.position.z, r: k.burner.radius, heat: 1 };
    fires.push(k.fire);
    emit({ type: 'beachhead', id: k.burner.id, pos: k.burner.flight.position.clone() });
  }

  /** The fire of each standing burner spreads, and burns the nests it has reached; a downed one's goes out. */
  function burn(dt) {
    for (const nest of nests) nest.reached = false;
    for (const k of landings) {
      if (!k.fire) continue;
      if (!k.burner.alive) {
        k.fire.heat = Math.max(EMBERS, k.fire.heat - dt / COOL_TIME);
        continue;
      }
      if (!(k.burner.stun > 0)) k.fire.r = Math.min(FIRE_REACH, k.fire.r + FIRE_SPEED * dt);
      for (const nest of nests) {
        if (!nest.alive || flat(nest.flight.position, k.fire) - nest.plan.radius > k.fire.r) continue;
        nest.reached = true;
        if (!nest.burning) {
          nest.burning = true;
          emit({ type: 'nestBurning', id: nest.id, pos: nest.flight.position.clone() });
        }
        world.burn(nest, (nest.dmg.hullMax * dt) / BURN_TIME);
      }
    }
    for (const nest of nests) if (nest.burning && !nest.reached) nest.burning = false;
  }

  function hatch(dt) {
    for (const b of broods) {
      const { nest, post } = b, a = b.turn + time * KEEP_SPEED;
      post.position.copy(nest.flight.position).add(_v.set(Math.cos(a) * KEEP, KEEP, Math.sin(a) * KEEP));
      if (!nest.alive || b.young?.alive) continue;
      b.wait -= dt;
      nest.ai.timer = b.wait; // the view swells it as it comes due
      if (b.wait > 0) continue;
      b.wait = rng.range(...HATCH);
      const at = nest.flight.position.clone().addScaledVector(nest.up, nest.radius + 4);
      b.young = world.hatch(rng.chance(SPORES) ? 'spore' : 'skimmer', at, new Quaternion().setFromUnitVectors(NOSE, UP));
      b.young.keeps = post;
    }
  }

  /** Each spitter takes the nearest ship that flies against you in its reach (see ai.js flak). */
  function aim(dt) {
    look -= dt;
    if (look > 0) return;
    look = LOOK;
    for (const s of spitters) {
      if (!s.alive) continue;
      let best = null, bestD = SPIT_REACH;
      for (const e of sim.enemies) {
        if (!e.alive || e.grounded || e.fenced || e.friendly || e.hidden || e.ace || !hostile(s.side, e.side)) continue;
        _v.copy(e.flight.position).sub(s.flight.position);
        const d = _v.length();
        if (d < bestD && _v.dot(s.up) > SPIT_CONE * d) [best, bestD] = [e, d];
      }
      s.ai.quarry = best;
    }
  }

  return {
    fires,
    /** The most burners that can stand at once: one to a landing. */
    most: landings.length,
    step(dt) {
      time += dt;
      const o = sim.objective;
      for (const k of landings) if (k.ship && !['waiting', 'landed', 'down'].includes(k.phase)) {
        if (k.ship.alive) land(k, dt);
        else k.phase = k.burner ? 'landed' : 'down';
      }
      burn(dt);
      hatch(dt);
      aim(dt);
      const stood = o.nests.left;
      o.nests.left = nests.reduce((n, e) => n + (e.alive ? 1 : 0), 0);
      if (o.nests.left < stood && o.nests.left > 0) emit({ type: 'nestLost', left: o.nests.left });
      if (o.done) return;
      if (o.nests.left === 0) {
        world.lost();
        return;
      }
      if (wave >= waves.length) return;
      if (wave > 0 && waves[wave - 1].every(spent)) wait = Math.min(wait, REST);
      wait -= dt;
      if (wait > 0) return;
      waves[wave++].forEach(send);
      wait = WAVE_GAP;
    },
    worth(ship) {
      const k = landings.find((l) => l.ship === ship || l.gun === ship || l.burner === ship);
      if (k.ship === ship) return k.burner ? 1 : 2; // its beachhead still aboard goes down with it
      return k.gun.alive || k.burner.alive ? 0 : 1;
    },
  };
}
