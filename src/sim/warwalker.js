// The great walker that leads their army (the ground war design, section 6): one of the three of walkerfight.js, whose fight, parts and pay are as anywhere. What is here is its place in a
// battle: the way it marches, up the side of the strip that no tank drives; when it sets out; what it does to your army; and how little of your fire it lets pass. Nothing needs it broken.
import { Vector3 } from 'three';
import { APART, PLACES, ROAD } from '../gen/battlefield.js';
import { aimAt, mouthOf, onBody, stepGait } from '../gen/walkergait.js';
import { STEP } from '../gen/walkerpath.js';
import { WALKERS } from '../gen/walkerplan.js';
import { hypot2 } from './hypot.js';

/**
 * From which sector there is one; it sets out with its army's wave number `wave` (from 0) or with `taken` places lost to it, whichever is first, stands `behind` its army's first tanks and never nearer than `off` to yours, and goes back only from more than `again` too far on.
 * Every so often (`every`, s) it goes for the thickest knot of yours within `reach`: its line lies there for `lays`, still for the last `holds`, and what comes down does `damage` in the middle of `blast`, half at its edge, times the sector's hull, and `air` to whoever flies in it.
 * It turns on you once you have done it `wakes` (times the sector's hull too) `within` so many s, and then their flak tanks within `near` of it leave you to it. Lost, its army holds its fire and gives ground for `shaken` s, and a place falls.
 */
export const WAR_WALKER = Object.freeze({ from: 5, taken: 2, wave: 2, behind: 150, off: 130, again: 70, every: Object.freeze([17, 24]), reach: 1000, lays: 3, holds: 0.7, damage: 155, blast: 22, air: 60, wakes: 40, within: 5, near: 400, shaken: 10 });
/** What each does it with: the siege gun's great shell, so fast; so many of the keep's missiles, one every `every` s, climbing at least `rise` above its crown and all down together at one spot, `takes` s or more after the first; the gantry's beam, drawn `long` over the ground in `lasts`, which does `share` of that to all it goes over, `wide` to either side. */
export const SHOTS = Object.freeze({ siege: Object.freeze({ speed: 420 }), keep: Object.freeze({ count: 5, every: 0.16, speed: 320, loft: 0.75, takes: 2.2, rise: 100 }), gantry: Object.freeze({ long: 110, lasts: 1.5, wide: 13, share: 0.7 }) });

const LEAST = 16;                 // places of its way it must be able to walk, STEP apart, or there is none
const TURNING = 9;                // s it tries to bring its gun round, and lets it be
const LAID = 1.2, SMOOTH = 6;     // its gun is laid this fast (radians a second); s in which it follows its army's front
const RETRY = 2.5;                // s till it looks again, with nothing to go for
const KNOT = 34;                  // who stands this near is of one knot
const SAYS = Object.freeze({ out: "Walker. They've sent it for the armour. Stop it if you can, or go round.", felled: "It's down! They're falling back!" });

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The way it marches on `field`: places STEP apart, from the haze to your end. */
export function roadOf({ at, road }) {
  const out = [];
  for (let u = ROAD.to, last = null; u > ROAD.from; u--) {
    const x = at.x(u, road(u)), z = at.z(u, road(u));
    if (!last || hypot2(x - last.x, z - last.z) >= STEP) out.push(last = { x, z });
  }
  return out;
}

/**
 * The walker of `armies[1]` over `field` (`called()`: whether that wave is on; `alone()`: whether its army is spent, and it walks home; `tough`: how many times its hull each vehicle has), or null where the ground has no way for one. `world` is groundwar.js's, with `walker(road, least, army)` besides, which makes it (walkerfight.js createWalker, `army` this file's), `clear(from, to)`, and `strikes`: `{ shell(w, from, at, speed, spec), missile(w, from, at, shot, spec), beam(w, from, to, wide, met, spec) }`.
 */
export function createWarWalker(world, { armies, places, field, rng, called, alone, tough = 1 }) {
  const { sim, emit } = world, [mine, theirs] = armies, { at } = field, ground = sim.terrain.surfaceAt, last = (PLACES - 1) * APART;
  const spec = { damage: WAR_WALKER.damage * sim.difficulty.hull * tough, air: WAR_WALKER.air * sim.difficulty.damage, blast: WAR_WALKER.blast };
  const from = new Vector3(), way = new Vector3(), spot = new Vector3(), _at = [0, 0, 0], _dir = [0, 0, 0], _aim = { yaw: 0, pitch: 0, run: 0 };
  const held = places.filter((p) => p.side === theirs.side).length;
  let ended = false, out = false, front = null, goes = 0, next = 0, hurt = 0, mourned = false;
  const army = {
    /** What it is about to do to your army, or doing: `{ kind, phase ('turns', 'lays', 'sends', 'burns'), t (s it has been at it), who, at (the spot), held, from, to (its line), a, b (the ends of a beam's way) }`, or null. */
    shot: null,
    /** Where what it has let go comes down, `{ at, left, of }` (s), or null. */
    landing: null,
    get out() { return out; },
    get laying() { return army.shot !== null; },
    wakes(amount) {
      const { time } = sim;
      hits.push({ time, amount });
      while (hits[0].time < time - WAR_WALKER.within) hurt -= hits.shift().amount;
      return (hurt += amount) >= WAR_WALKER.wakes * sim.difficulty.hull;
    },
    to: () => goes,
    step,
  };
  const hits = [];
  const w = world.walker(roadOf(field), LEAST, army);
  if (!w) return null;
  const plan = WALKERS[w.id], { gait } = w, along = w.beat.places.map(({ x, z }) => at.u(x, z)), gun = plan.guns.findIndex(({ kind }) => kind === 'great' || kind === 'beam');

  /** How far along its way it is at `u`. */
  function wayTo(u) {
    let i = 0;
    while (i + 1 < along.length && along[i + 1] > u) i++;
    return i * STEP;
  }
  /** Where its army has it: behind their first tanks, clear of yours; with nothing left to lead, home. */
  function follows(dt) {
    const lost = held - places.filter((p) => p.side === theirs.side).length;
    if (!out && (lost >= WAR_WALKER.taken || called())) {
      out = true;
      next = 1;
      world.say(SAYS.out, true);
    }
    const now = last - Math.max(0, theirs.fore);
    front = front === null ? now : front + ((now - front) * dt) / SMOOTH;
    if (!out) return;
    if (places.every((p) => p.side === mine.side) || ended || alone()) return void (goes = 0);
    const to = wayTo(Math.max(front + WAR_WALKER.behind, mine.fore + WAR_WALKER.off));
    if (to > goes || to < goes - WAR_WALKER.again) goes = to;
  }

  // ---------- what it does to your army ----------

  const ofMine = [];
  /** All of yours on the ground it might go for. */
  function yours() {
    ofMine.length = 0;
    for (const { ship } of mine.driven.list) if (ship.alive) ofMine.push(ship);
    for (const p of places) if (p.side === mine.side) for (const e of [p.gun, p.bunker]) if (e?.alive) ofMine.push(e);
    return ofMine;
  }
  /** Where what it fires leaves it, into `from`. */
  function leaves() {
    if (gun >= 0) mouthOf(gait, plan.guns[gun], w.aim[gun], 0, _at, _dir);
    else onBody(gait, plan.missiles[0], _at);
    from.set(_at[0], _at[1], _at[2]);
    way.set(_dir[0], _dir[1], _dir[2]);
    return from;
  }
  /** Whether its gun could be laid on `p`, turned to it: no nearer under it than it dips, and with no hill between. */
  function reaches(p) {
    if (gun < 0) return true;
    onBody(gait, plan.guns[gun].at, _at);
    const far = hypot2(p.x - _at[0], p.z - _at[2]), long = -plan.guns[gun].mouths[0][2] + 12;
    if (far < 2 * long || Math.atan2(p.y - _at[1], far) < 0.02 - plan.guns[gun].dip) return false;
    spot.copy(p).setY(p.y + 4);
    from.set(_at[0], _at[1], _at[2]);
    return world.clear(from.lerp(spot, long / from.distanceTo(spot)), spot, null); // (from its muzzle: its own hull is no hill)
  }
  /** The thickest knot of yours: whoever has most of them round it, or null. */
  function picks() {
    let best = null, most = 0;
    const all = yours(), body = w.body.flight.position;
    for (const e of all) {
      const p = e.flight.position;
      if (hypot2(p.x - body.x, p.z - body.z) > WAR_WALKER.reach) continue;
      let worth = rng.range(0, 0.6);
      for (const o of all) if (o.flight.position.distanceTo(p) < KNOT) worth++;
      if (worth > most && reaches(p)) [best, most] = [e, worth];
    }
    return best;
  }
  /** Its gun turned onto `to` for `dt`, and all of it round to that where the gun does not reach; whether it lies there. */
  function lays(to, dt) {
    let turn = 0, on = true;
    if (gun >= 0) {
      const dial = w.aim[gun], by = LAID * dt;
      _at[0] = to.x; _at[1] = to.y; _at[2] = to.z;
      _aim.run = dial.run;
      const right = aimAt(gait, plan.guns[gun], _at, _aim), off = wrap(_aim.yaw - dial.yaw);
      dial.yaw = wrap(dial.yaw + clamp(off, -by, by));
      dial.pitch += clamp(_aim.pitch - dial.pitch, -by, by);
      on = right && Math.abs(off) < 0.03;
      const { pos } = gait, most = plan.turns[0] * Math.PI / 180;
      if (!right) turn = clamp(1.5 * wrap(Math.atan2(-(to.x - pos[0]), -(to.z - pos[2])) - gait.yaw), -most, most);
    }
    stepGait(gait, dt, ground, 0, turn);
    return on;
  }
  /** Where `s.who` will be as it comes down, till it is held; on the ground there. */
  function marks(s, left) {
    if (s.held || !s.who.alive) return;
    const { position: p, velocity: v } = s.who.flight, d = w.body.flight.position.distanceTo(p), t = left + (w.id === 'siege' ? d / SHOTS.siege.speed : w.id === 'keep' ? flies(d) : SHOTS.gantry.lasts / 2);
    s.at.set(p.x + v.x * t, 0, p.z + v.z * t);
    s.at.y = ground(s.at.x, s.at.z);
    if (w.id === 'gantry') { // along whoever stands next to them, or across the strip
      let near = null, least = 110;
      for (const e of yours()) { const far = e.flight.position.distanceTo(p); if (e !== s.who && far < least) [near, least] = [e, far]; }
      if (near) way.copy(near.flight.position).sub(p).setY(0).normalize(); else way.set(at.x(0, 1) - at.x(0, 0), 0, at.z(0, 1) - at.z(0, 0));
      for (const [end, k] of [[s.a, -0.4], [s.b, 0.6]]) { end.copy(s.at).addScaledVector(way, k * SHOTS.gantry.long); end.y = ground(end.x, end.z); }
    }
  }
  const flies = (far) => Math.max(SHOTS.keep.takes, far / (SHOTS.keep.speed * Math.cos(SHOTS.keep.loft)));

  function works(dt) {
    let s = army.shot;
    if (!s) {
      next -= dt;
      if (next > 0 || (gun >= 0 && w.guns[gun]?.alive === false)) return false;
      const who = picks();
      if (!who) { next = RETRY; return false; }
      s = army.shot = { kind: w.id, phase: 'turns', t: 0, sent: 0, who, held: false, at: new Vector3(), from: new Vector3(), to: new Vector3(), a: new Vector3(), b: new Vector3(), met: [] };
    }
    s.t += dt;
    const { lays: LAYS, holds: HOLDS } = WAR_WALKER, onto = w.id === 'gantry' ? s.a : s.at;
    if (s.phase === 'turns') {
      marks(s, LAYS);
      if (!s.who.alive || s.t > TURNING) return over(RETRY);
      if (lays(onto, dt)) [s.phase, s.t] = ['lays', 0], tell('lays', w.body.flight.position, { gun: w.id, warn: LAYS });
    } else if (s.phase === 'lays') {
      marks(s, LAYS - s.t);
      if (s.t >= LAYS - HOLDS) s.held = true;
      lays(onto, dt);
      if (s.t >= LAYS) fires(s);
    } else if (s.phase === 'sends') {
      lays(onto, dt);
      const S = SHOTS.keep;
      while (s.sent < S.count && s.t >= s.sent * S.every) {
        onBody(gait, plan.missiles[s.sent % plan.missiles.length], _at);
        if (s.sent === 0) lands(s.at, s.takes = flies(hypot2(s.at.x - _at[0], s.at.z - _at[2])));
        from.set(_at[0], _at[1] + 6, _at[2]);
        const far = hypot2(s.at.x - from.x, s.at.z - from.z), drop = s.at.y - from.y, { rise } = S;
        const high = Math.max(far * Math.tan(S.loft), 2 * rise - drop + 2 * Math.sqrt(Math.max(0, rise * (rise - drop)))) / 4; // (the second: what tops out `rise` above where it leaves)
        const up = { takes: s.takes - s.sent * S.every, high, quake: s.sent === 0 };
        s.sent++;
        world.strikes.missile(w.core, from, s.at, up, { ...spec, damage: spec.damage / S.count, air: spec.air / S.count });
        tell('fired', from, { gun: 'salvo', way: new Vector3(0, 1, 0) });
      }
      if (s.sent >= S.count) return over(rng.range(...WAR_WALKER.every) - WAR_WALKER.lays);
    } else {
      const k = Math.min(1, s.t / SHOTS.gantry.lasts);
      spot.lerpVectors(s.a, s.b, k);
      spot.y = ground(spot.x, spot.z);
      lays(spot, dt);
      s.to.copy(world.strikes.beam(w.core, leaves(), spot, SHOTS.gantry.wide, s.met, { ...spec, damage: spec.damage * SHOTS.gantry.share }));
      if (k >= 1) return over(rng.range(...WAR_WALKER.every) - WAR_WALKER.lays);
    }
    if (army.shot) { s.from.copy(leaves()); if (s.phase !== 'burns') s.to.copy(onto); }
    return true;
  }
  function fires(s) {
    w.kicked = sim.time;
    if (w.id === 'keep') return void ([s.phase, s.t] = ['sends', 0]);
    tell('fired', leaves(), { gun: w.id === 'siege' ? 'shell' : 'sweep', way: way.clone() });
    if (w.id === 'gantry') return void ([s.phase, s.t] = ['burns', 0]);
    lands(s.at, from.distanceTo(s.at) / SHOTS.siege.speed);
    world.strikes.shell(w.core, from, s.at, SHOTS.siege.speed, spec);
    over(rng.range(...WAR_WALKER.every) - WAR_WALKER.lays);
  }
  const lands = (p, takes) => { army.landing = { at: p.clone(), left: takes, of: takes }; };
  function over(rest) { army.shot = null; next = rest; return false; }
  const tell = (what, pos, more) => emit({ type: 'walker', id: w.body.id, what, pos: pos.clone(), ...more });

  function step(_, dt) {
    return out && !ended ? works(dt) : false;
  }

  return {
    w,
    /** The battle is over: it walks home, out of it; fallen just now, nothing follows from that. */
    ends() { ended = mourned = true; army.shot = null; w.retires(); },
    /** Whether it is at you, and `ship` of its army near it: then you are left to it. */
    busy: (ship = null) => w.mode === 'fight' && (!ship || ship.flight.position.distanceTo(w.body.flight.position) < WAR_WALKER.near),
    /** Once a step, before the armies; whether it has just fallen. */
    step(dt) {
      if (army.landing && (army.landing.left -= dt) <= 0) army.landing = null;
      if (w.mode === 'dead') { army.shot = null; if (mourned) return false; mourned = true; world.say(SAYS.felled, true); return true; }
      if (w.mode === 'fight') { army.shot = null; next = WAR_WALKER.every[0]; }
      follows(dt);
      return false;
    },
  };
}
