// How long a boss lasts (not a test file itself): the survey's scripted pilot and loadouts (the boss presence design,
// §1), a boss fought from the first shot to the last in open space. Read by tests/bosstime.test.js and
// tests/tools/bossfights.mjs.
import { Vector3 } from 'three';
import { createEye, landedOn, takenFor } from './eyekit.js';
import { createRng } from '../src/core/rng.js';
import { offTheSound } from './organkit.js';
import { dodgeStorm } from './stormhands.js';

/** The gap the pilot closes to, off the hull it shoots (less for a gun that reaches less, see STAND)… */
const HOLD = 380;
const STAND = 0.8;    // …this share of its gun's range…
const NEAR = 80;      // …and the gap at which it breaks away, round to a new side…
const CLEAR = 260;    // …until it is this far off again, or for…
const SLOW_TURN = 0.5; // a boss that turns slower than this (radians a second) never brings a turned-away guard round itself
const FACING = 0.1;   // a guard is turned away with the line to it further off the guard's outward way than this (the cosine): it is flown round to…
const FACING_OWN = { dreadnought: 0.35 }; // …sooner on a hull whose own gun deck hides its guards from above
const FACED = 0.6;    // …until it is this near it…
const FACED_OWN = { dreadnought: 0.5 }; // …or this near, on a hull whose slabs lean out over it
const ROUND = 140;    // …flying round the hull this far off it…
const ROUND_OWN = { dreadnought: 260, carrier: 260 }; // …wider round one four times as long as it is across…
const LONG = new Set(['dreadnought', 'carrier']); // …and off its nearest solid: off its middle, a hull so long would send the pilot aft
const BREAK = 2.5;    // …this long; it then stays on its mark at least…
const PRESS = 4;      // …this long, however near
const STALE = 3;      // firing this long with nothing off its mark (the hull a guard is behind), it breaks round too
const AHEAD = 420;    // the boss starts this far off its nose
const NOSE = 3 * (Math.PI / 180); // it fires its gun with its nose this near its lead…
const BODY = 0.7;     // …or inside this share of its mark's radius
const MISSILES = 700; // it holds a secondary's trigger inside this
const HOLD_MOST = 4;  // it lets a secondary go after holding it this long, ready or not
const WAVE_NEAR = 550; // one who answers a boss's waves (`waves`) shoots the ships of one this near before the boss
const DEEP = 1e7;     // its hull, so it never falls
const HEARS = 0.35;   // one who gets out of an Organ's sound turns this long after it is heard…
const STAYS = 0.3;    // …for this long at a time, and off its hull with them, whose turns out of the way would else carry them into it…
const LEAVES = 8;     // …breaking away till it is clear, or this long: BREAK is no time for the slowest ship, which would else end up standing before its horns…
const ROOM = 0.6;     // …breaking away from it at this share of the gap they hold
const FLAT_OUT = 5;   // every track's and item's level, fully upgraded

const item = (id, level) => ({ id, level });
const armed = (primary, secondaries, level) => ({
  primary: item(primary, level), secondarySlots: secondaries.length, secondaries: secondaries.map((id) => item(id, level)),
  shield: item('standard', level), moduleSlots: 1, modules: [item('overdrive', level)],
});
const RACK = ['penetrator', 'seeker', 'swarm'], LANCED = ['penetrator', 'lance', 'seeker'];
const full = (primary, secondaries, side = null) => ({ level: FLAT_OUT, side, loadout: armed(primary, secondaries, FLAT_OUT) });

/** The fully upgraded loadouts a boss is held to: 30 to 60 s against each (see tests/bosstime.test.js). */
export const LOADOUTS = Object.freeze({
  pulse: full('pulse', RACK),
  rail: full('rail', RACK),
  needle: full('needlegun', RACK),
  arc: full('arccaster', RACK),
  ricochet: full('ricochet', RACK),
  scatter: full('scatter', RACK),
  beam: full('beamcarbine', RACK, 'compact'),
  acid: full('acidsprayer', RACK, 'bloom'),
  'rail+lance': full('rail', LANCED),
  'driver+lance': full('massdriver', LANCED, 'hegemony'),
});
/** Two lighter ships: half upgraded, and stock, the ship you start with. */
export const LIGHTER = Object.freeze({
  half: { level: 3, side: null, loadout: armed('rail', ['penetrator', 'seeker'], 3) },
  stock: { level: 1, side: null, loadout: {} },
});

/** The first of sectors 1, 4, 8 and 12 each boss can come at (see run.js BOSS_FROM), but the Organ's own first: where it is measured, and at 12. */
export const SURVEY_FROM = Object.freeze({ carrier: 1, dreadnought: 1, devilfish: 4, arsenal: 4, stormfort: 4, maelstrom: 8, ghost: 8, ovarch: 8, prism: 8, ironmaw: 8, droneswarm: 8, organ: 6 });

/** Every order of shooting down the ships of `roles`. */
export const killOrders = (roles) => (roles.length < 2 ? [[...roles]] : roles.flatMap((r) => killOrders(roles.filter((x) => x !== r)).map((rest) => [r, ...rest])));

/** The poorest of `times` over the best. */
export const spreadOf = (times) => Math.max(...times) / Math.min(...times);

const _aim = new Vector3(), _to = new Vector3(), _rel = new Vector3(), _fwd = new Vector3(), _best = new Vector3();

/**
 * The fights over one checkout's `src`, whose modules `m` holds (the tool compares two). `fight(role, name, options)`
 * flies one and `quickest` the better of the two ways: straight at the hull, and its guards first.
 */
export function bossFights({ world, boss: B, ai, run, loadout: L, progress, guns, flight, tuning, stages }) {
  const { TUNING_DEFAULTS } = tuning;
  /** The guards of `boss` standing now; those of its roles, in a checkout from before the fights had stages. */
  const guardsNow = stages?.guardsNow ?? ((boss) => boss.parts.filter((p) => p.alive && ai.ROLE_STATS[p.role].guard));

  /** The Wayfarer at `level` on every track, flying for `side`. */
  const shipAt = (level, side, ship = 'wayfarer') => {
    const tracks = Object.fromEntries(progress.trackIds(ship).map((t) => [t, level]));
    return progress.shipStats({ ship, shipSeed: 0, fleet: { [ship]: { tracks, secondarySlots: 3, moduleSlots: 1 } }, mastery: {}, side, standing: {} });
  };

  /** Where on `ship` to aim (into `out`): its middle, or the middle of its nearest solid to `from` where its middle is hollow (a maelstrom's). */
  function markOn(ship, from, out) {
    out.copy(ship.flight.position);
    if (!ship.hull || B.hullGap(ship, out) <= 0) return out;
    let near = Infinity;
    for (const s of ship.hull.solids) {
      const d = B.hullPoint(ship, s.center, _to).distanceTo(from);
      if (d < near) { near = d; _best.copy(_to); }
    }
    return out.copy(_best);
  }

  /** Of a boss's wave, the nearest ship to `from` within WAVE_NEAR, clear of its boss; null with none. */
  function comesAt(sim, from) {
    let best = null, least = WAVE_NEAR;
    for (const e of sim.enemies) {
      const far = e.alive && !e.mount && e !== sim.boss && e.carrier === sim.boss.id ? e.flight.position.distanceTo(from) : Infinity;
      if (far < least) [best, least] = [e, far];
    }
    return best;
  }

  /** What to shoot: while a boss is split its nearest ship, or the first of roles `order` that lives; else its nearest open part of role `first` if there is one asked for, its nearest guard in reach of a shot if `guards`, or with none left its weak point once that is bare and before it, else its hull. */
  function targetOf(sim, boss, guards, first, order) {
    const next = boss.split && order?.map((role) => boss.split.bodies.find((b) => b.role === role && b.alive)).find(Boolean);
    if (next) return next;
    const from = sim.player.flight.position;
    let best = null, near = Infinity;
    for (const p of boss.split ? boss.split.bodies : first ? boss.parts.filter((p) => p.role === first && !B.isShut(p)) : guards ? guardsNow(boss) : []) {
      if (!p.alive || p.hidden) continue;
      const d = p.flight.position.distanceTo(from);
      if (d < near) { near = d; best = p; }
    }
    if (best) return best;
    if (guards) for (const p of boss.parts) if (p.alive && p.role === 'plate') return p; // an ovarch's glands lie under its plates
    if (guards) for (const p of boss.parts) if (p.alive && ai.ROLE_STATS[p.role].weak && !B.isShut(p) && facing(p, from) > (FACED_OWN[boss.role] ?? FACED)) return p;
    return boss;
  }

  /** The secondary to hold or let go this step: each in turn, held till it is ready, then released. */
  function secondary(sim, mind, onIt, range, dt) {
    const list = sim.player.secondaries, s = list[mind.slot];
    if (mind.held) {
      mind.heldFor += dt;
      const ready = s.use === 'lock' ? s.phase === 'locked' : s.use === 'paint' ? s.painted.length >= s.stats.targets || mind.heldFor > 1.8
        : s.chargeT >= s.stats.chargeTime + (s.stats.overchargeTime ?? 0) - 1e-9 && onIt;
      if (!ready && mind.heldFor < HOLD_MOST) return { select: mind.slot, secondary: true };
      mind.held = false;
      return { select: mind.slot, secondary: false };
    }
    if (range > MISSILES) return { select: mind.slot, secondary: false };
    const next = list.findIndex((x) => x.charges > 0); // in the rack's order: the penetrator first, whenever it has one
    if (next < 0) return { select: mind.slot, secondary: false };
    if (next !== mind.slot) { mind.slot = next; return { select: next, secondary: false }; }
    mind.held = true;
    mind.heldFor = 0;
    return { select: mind.slot, secondary: true };
  }

  /** The hull and shield left on `boss` and its parts. */
  const standing = (boss) => boss.parts.reduce((n, p) => n + (p.alive ? p.dmg.hull + p.dmg.shield : 0), boss.dmg.hull + boss.dmg.shield);

  /** How squarely `part` looks at `from`: the cosine of the line to it off its outward way. */
  const facing = (part, from) => _to.copy(from).sub(part.flight.position).normalize().dot(part.mount.up);

  /** Whether to fly round the hull to where `part` faces it: one slow to turn, facing away (a Devilfish brings its own round). */
  const turnedAway = (boss, part, f, coming) => part !== boss && part.mount?.up && !part.mount.free && ai.ROLE_STATS[boss.role].flight.yawRate < SLOW_TURN
    && facing(part, f.position) < (coming ? FACED_OWN[boss.role] ?? FACED : FACING_OWN[boss.role] ?? FACING);

  /** The way off `boss` at `from` (into `out`): from its middle, or a LONG one's nearest solid. */
  function offHull(boss, from, out) {
    out.copy(from).sub(boss.flight.position);
    let near = Infinity;
    if (LONG.has(boss.role)) for (const s of boss.hull.solids) {
      const d = B.solidContact(boss, s, from, _best, near);
      if (d < near) { near = d; out.copy(_best); }
    }
    return out.normalize();
  }

  /** The way to a spot well out from `part` along its outward way, kept off the hull by `gap` (into `out`). */
  function comeRound(boss, part, f, gap, out) {
    const round = ROUND_OWN[boss.role] ?? ROUND;
    out.copy(part.flight.position).addScaledVector(part.mount.up, round).sub(f.position).normalize();
    offHull(boss, f.position, _to);
    const inward = Math.min(0, out.dot(_to));
    out.addScaledVector(_to, gap < round ? 0.3 - inward : 0).normalize();
    return out;
  }

  /** The way round to a new side of what lies along `aim` (which it takes for its own): off to `side` and a little back. */
  function round(f, aim, side) {
    flight.upOf(f.quaternion, _to).cross(aim).multiplyScalar(side).normalize();
    return aim.multiplyScalar(-0.5).add(_to).normalize();
  }

  /**
   * Seconds from the first shot to `role`'s fall, flown with loadout `name` at `sector`: `{ time, taken, guarded }`, with
   * the damage the pilot took and whether the boss came with guards; `time` is Infinity at `limit`. `guards`: its guards before its hull.
   * `first`: a role of its parts, shot off it before all else.
   * `mortal`: the ship keeps its own hull, and `died` says it fell first (`time` Infinity). `share`: what part of every
   * hit lands, for a pilot who dodges the rest (the scripted one never does), shots off a boss's mirrors too. `misses`: it does get out of an
   * Organ's sound, and out of what a Storm Fort throws, but for this share of them it never notices (organkit.js, stormhands.js); `amos`: the old guard is called to help with the first shot (guardhelp.js); a `mortal` ship's `left` is the share of its hull it ends with. `way`: how a Swarm's fight goes (droneswarm.js WAYS; its seed's own if not told). `order`: the roles of a split boss's ships, in the order they are shot down. `watch(sim, boss, t, doing)` each step; `doing`: whether it was getting `out` of a sound's way, breaking `away`, or firing (`fires`).
   * `waves`: the pilot shoots the ships of its waves that come near before the boss; `came`: how many of a prison barge's waves did.
   */
  function fight(role, name, opts) {
    // A mirrored shot carries your own damage, not the sector's, so its part of `share` is taken off the mirror.
    const mirror = ai.ROLE_STATS.reflector, spec = mirror.reflect;
    mirror.reflect = { ...spec, damage: spec.damage * (opts.share ?? 1) };
    try {
      return flown(role, name, opts);
    } finally {
      mirror.reflect = spec;
    }
  }

  function flown(role, name, { sector, seed = 1, guards = false, limit = 240, dt = 1 / 60, mortal = false, share = 1, first: kind = null, order = null, watch = null, misses = null, amos = false, way = null, waves = false }) {
    const { level, side, loadout, ship } = typeof name === 'object' ? name : LOADOUTS[name] ?? LIGHTER[name];
    const sim = world.createSim({ seed, environment: 'belt', bare: amos ? { lamp: { came: false, armed: true, said: [], sure: true } } : {}, ship: shipAt(level, side, ship), loadout: L.mergeLoadout(loadout), raiders: 'rogue' });
    const scale = run.difficulty(sector);
    sim.difficulty = { ...scale, damage: scale.damage * share };
    sim.curve = sector; // a boss's own attacks grow with it
    sim.invincible = false;
    sim.swarmWay = way; // a Swarm's fight goes this way; null, as its seed has it
    const boss = sim.spawnBoss(new Vector3(0, 0, -AHEAD).applyQuaternion(sim.player.flight.quaternion).add(sim.player.flight.position), role);
    boss.arrival = 0;
    for (const p of boss.parts) p.arrival = 0;
    const me = sim.player, d = me.dmg, f = me.flight;
    if (!mortal) d.hull = d.hullMax = DEEP;
    const shot = guns.primaryShot(me.primary, TUNING_DEFAULTS, null, sim.ship), reach = shot.speed * shot.life;
    const hold = Math.min(HOLD, STAND * reach), near = misses === null ? Math.min(NEAR, 0.6 * hold) : ROOM * hold, clear = Math.min(CLEAR, 0.9 * hold);
    const guarded = guardsNow(boss).length > 0;
    const mind = { slot: 0, held: false, heldFor: 0, away: 0, press: 0, stale: 0, left: Infinity, on: null, side: 1, come: false };
    const late = createRng(seed).fork('late'), storm = { slow: () => late.next() < misses }; // what they see of a Storm Fort's
    const eye = createEye('average'); // into the dark after one that hides, by what a person can make out of it
    let first = -1, taken = 0, hitAt = null;
    const came = { riot: 0, elites: 0 }; // how many of a prison barge's waves came
    for (let i = 0; ; i++) {
      const t = i * dt;
      if (first >= 0 && t - first >= limit) return { time: Infinity, taken, guarded, came };
      if (first < 0 && t > 30) return { time: Infinity, taken, guarded, came };
      const target = boss.ai.falses?.out.length > 0 ? takenFor(sim, boss) : (waves && comesAt(sim, f.position)) || targetOf(sim, boss, guards, kind, order), body = target.mount && !target.mount.free ? boss : target;
      eye.see(sim, boss, dt, hitAt);
      if (boss.hidden) eye.aim(sim, _aim);
      else markOn(target, f.position, _aim);
      const range = _aim.distanceTo(f.position), gap = B.shipGap(body, f.position, 1);
      _rel.copy(boss.hidden ? eye.vel : target.flight.velocity).sub(f.velocity);
      _aim.copy(ai.leadTarget(f.position, _aim, _rel, shot.speed, _to) ?? _aim).sub(f.position).normalize();
      flight.forwardOf(f.quaternion, _fwd);
      const onIt = _fwd.angleTo(_aim) < Math.max(NOSE, Math.atan((BODY * target.radius) / Math.max(1, range))), left = target === boss || target.role === 'core' ? standing(boss) : target.dmg.hull + target.dmg.shield;
      mind.stale = left < mind.left || target !== mind.on || (boss.dmg.staying?.seal ?? 0) > 0 ? 0 : mind.stale + (onIt && !mind.come ? dt : 0);
      mind.left = left;
      mind.on = target;
      mind.press -= dt;
      if (mind.away > 0) {
        mind.away = gap > clear && mind.stale === 0 ? 0 : mind.away - dt;
        if (mind.away <= 0) { mind.press = PRESS; mind.stale = 0; }
      } else if ((gap < near && mind.press <= 0) || mind.stale > STALE) {
        mind.away = misses === null ? BREAK : LEAVES;
        mind.side = -mind.side;
      }
      const away = mind.away > 0, fire = !away && onIt && (!boss.hidden || eye.sure) && range < reach + (target === boss ? target.radius : 0);
      const second = away && !mind.held ? { select: mind.slot, secondary: false } : secondary(sim, mind, onIt, range, dt);
      const come = !away && turnedAway(boss, target, f, mind.come);
      mind.come = come;
      if (come) comeRound(boss, target, f, gap, _aim);
      const out = misses !== null && boss.role === 'organ' ? offTheSound(sim, boss, mind, dt, { hears: HEARS, stays: STAYS, misses, seed }) : null;
      const dodge = misses !== null && boss.role === 'stormfort' ? dodgeStorm(sim, boss, storm) : null;
      if (out && gap < clear) out.add(offHull(boss, f.position, _to)).normalize();
      const shoots = fire && !come && !out && !dodge;
      if (first < 0 && shoots) first = t;
      if (amos && first >= 0 && !sim.guardHelp.carried.lamp.came) { // he is called as the fight begins, by a hull that is low for that step alone
        const whole = d.hull;
        d.hull = 0.2 * d.hullMax;
        sim.guardHelp.step(0);
        d.hull = whole;
      }
      const before = d.hull + d.shield;
      sim.step(dt, {
        aimDir: out ?? (away ? round(f, _aim, mind.side) : _aim), aimUp: flight.upOf(f.quaternion, _to), throttle: out || away || come || gap > hold ? 1 : -1, boost: come,
        ...(dodge && { aimDir: dodge.aimDir, throttle: dodge.throttle, boost: dodge.boost }), fire: shoots, modules: [first >= 0], ...second,
      });
      taken += Math.max(0, before - d.hull - d.shield);
      const events = sim.drainEvents();
      hitAt = landedOn(boss, events);
      for (const e of events) if (e.type === 'barge' && Object.hasOwn(came, e.what)) came[e.what]++;
      watch?.(sim, boss, t, { out: !!(out || dodge), away: !out && !dodge && away, fires: shoots });
      if (!me.alive) return { time: Infinity, taken, guarded, came, died: true, at: t - Math.max(first, 0) };
      if (!boss.alive) return { time: t - Math.max(first, 0) + dt, taken, guarded, came, left: d.hull / d.hullMax };
    }
  }

  /** The quicker of the two ways (see fight), the second flown no longer than the first took: `{ time, way, taken }`. */
  function quickest(role, name, options) {
    const straight = fight(role, name, { ...options, guards: false });
    if (!straight.guarded) return { ...straight, way: 'hull' };
    const first = fight(role, name, { ...options, guards: true, limit: Math.min(options.limit ?? 240, straight.time) });
    return first.time < straight.time ? { ...first, way: 'guards' } : { ...straight, way: 'hull' };
  }

  return { fight, quickest };
}

/** The modules bossFights reads, by the path of each in `src`, and `load(path)` to import one. */
export async function loadFights(load) {
  const paths = { world: 'sim/world.js', boss: 'sim/boss.js', ai: 'sim/ai.js', run: 'sim/run.js', loadout: 'sim/loadout.js', progress: 'sim/progress.js', guns: 'sim/guns.js', flight: 'sim/flight.js', tuning: 'sim/tuning.js', stages: 'sim/stages.js' };
  const mods = await Promise.all(Object.entries(paths).map(async ([k, p]) => [k, await (k === 'stages' ? load(p).catch(() => null) : load(p))]));
  return bossFights(Object.fromEntries(mods));
}
