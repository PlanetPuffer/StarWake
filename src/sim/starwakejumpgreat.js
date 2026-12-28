// What the Starwake does with the road inside the jump (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its attacks", place 2):
// the long way round, whose shots go out ahead of you and come back from behind; the winding stair, its fire left standing round the wall as it
// winds and you carried through it; and the road remembers, where the wall tears and a boss you have beaten fires across your way. All of it is laid in
// the road's own frame (starwakejump.js): x to its side, y up, z along it. starwakefight.js says when, src/render/starwakeroadlights.js draws it.
import { Vector3 } from 'three';
import { JUMP } from './starwakejump.js';

/** The first `first` s in, the next `every` s after one ends; the dash no sooner than `apart` after one. */
export const PACE = Object.freeze({ first: 4, every: 3, apart: 2 });
/** The long way round: `volleys` of `lanes`, `every` s apart, a shot each `gap` s; each lane's shot is back `back` s after it left, its thread red for the last `red`, and runs its lane at `speed`. Lanes lie `apart` at least, `near` the first of them round where you will be; `thick` round, `harm` of a stock hull each. */
export const ROUND = Object.freeze({ lanes: 6, volleys: 2, every: 1.9, gap: 0.08, back: 2.7, red: 0.5, speed: 1100, apart: 34, near: 6, wide: 62, thick: 6, harm: 0.18 });
/** The winding stair: it is at the wall `ahead` of you after `sets` s, `behind` your own place round the middle (radians); it turns once in `turn` s, `turns` times; its fire is `thick`, and costs `harm`, once in `rest` s. */
export const STAIR = Object.freeze({ ahead: 330, sets: 1.3, behind: 2.1, turn: 5, turns: 1.5, wall: 122, thick: 5, harm: 0.3, rest: 1.3 });
/** The road remembers: `lots` rents, `every` s apart, from two sides: each opens far ahead `opens` s before its line crosses the road, `warns` s before the shaft stands there, and that comes to you `comes` s later: `thick` through, `harm`. */
export const REMEMBERS = Object.freeze({ lots: 2, every: 2.1, opens: 1.3, warns: 0.75, comes: 0.55, thick: 28, harm: 0.35, leaves: 0.9 });

const KINDS = Object.freeze(['round', 'stair', 'remembers']);

/** Of the road `j`, with `you` in it, `there` where the Starwake takes you to be and how you fly (`at`, `vel`), and `ship` its flight. `io`: `strikes(harm)` you lose that share of a stock hull; `emit(what, at, more)`. */
export function createJumpGreat(j, you, there, ship, rng, io) {
  const p = new Vector3(), v = new Vector3(), at = new Vector3(), left = [];
  const begins = {
    round() { volley(0); },
    stair() {
      j.local(you.flight.position, p);
      g.z = Math.min(JUMP.ahead + 320, p.z + STAIR.ahead);
      g.sign = rng.chance(0.5) ? 1 : -1;
      g.first = Math.atan2(p.y, p.x) - g.sign * STAIR.behind;
      g.rests = 0;
    },
    remembers() {},
  };
  const steps = {
    round(dt, size) {
      if (g.lanes[g.lanes.length - 1].volley < ROUND.volleys - 1 && g.t >= ROUND.every) { volley(1); io.emit('volley', 'round'); }
      let over = true;
      for (const l of g.lanes) {
        const front = -JUMP.back - 150 + (g.t - l.from - ROUND.back) * ROUND.speed; // how far along the road its shot has come back
        if (front < JUMP.ahead + 500) over = false;
        if (l.was !== null && l.was < p.z && front >= p.z && Math.hypot(l.x - p.x, l.y - p.y) < ROUND.thick + size) io.strikes(ROUND.harm);
        l.was = front;
      }
      if (over) g.end();
    },
    stair(dt, size) {
      g.rests = Math.max(0, g.rests - dt);
      const a = g.stands(p.z);
      if (a !== null && g.rests === 0) { // the fire stands from the wall to the middle
        const along = p.x * Math.cos(a) + p.y * Math.sin(a), off = Math.abs(p.y * Math.cos(a) - p.x * Math.sin(a));
        if (along > -size && off < STAIR.thick + size) { g.rests = STAIR.rest; io.strikes(STAIR.harm); }
      }
      if (g.t > STAIR.sets + STAIR.turn * STAIR.turns + (g.z + JUMP.back) / JUMP.flows) g.end();
    },
    remembers(dt, size) {
      const { lots, every, opens, warns, comes, thick, harm, leaves } = REMEMBERS, now = g.rents.length;
      if (now < lots && g.t >= now * every) {
        const last = g.rents[now - 1], angle = last ? last.angle + Math.PI + rng.range(-0.5, 0.5) : rng.range(0, 2 * Math.PI);
        g.rents.push({ x: 0, y: 0, angle, z: 0, from: now * every, lies: false, fired: false, passed: null, boss: now % 2 });
        io.emit('tears', 'remembers', now);
      }
      for (const r of g.rents) {
        const t = g.t - r.from, till = opens + warns + comes - t;
        if (r.passed === null) r.z = p.z + till * JUMP.flows; // it comes to you when its time is up, wherever on the road you are
        else r.z -= JUMP.flows * dt;
        if (!r.lies && t >= opens) { r.lies = true; const w = willBe(warns + comes); r.x = w.x; r.y = w.y; io.emit('line', 'remembers', r.boss); }
        if (!r.fired && t >= opens + warns) { r.fired = true; io.emit('shaft', 'remembers', r.boss); }
        if (r.passed === null && till <= 0) {
          r.passed = g.t;
          if (Math.abs((p.y - r.y) * Math.cos(r.angle) - (p.x - r.x) * Math.sin(r.angle)) < thick / 2 + size) io.strikes(harm);
        }
      }
      if (now === lots && g.rents[lots - 1].passed !== null && g.t > g.rents[lots - 1].passed + leaves) g.end();
    },
  };
  const g = {
    mode: 'none', t: 0, z: 0, nextAt: PACE.first, last: null, count: 0,
    /** The long way round's: `x`, `y`, `z` where along the road and `from` the moment each left the ship, and whether it has struck. */ lanes: [],
    /** The stair's: which way round, where it began, how far on it is (radians). */ sign: 1, first: 0, rests: 0,
    /** The road's that remembers: `x`, `y` a place on each shaft's line, `angle` the way it comes from, `z` where it is now (along the road), `boss` 0 or 1. */ rents: [],
    get busy() { return g.mode !== 'none'; },
    /** Whether it fires nothing else: its guns are the stair. */
    get winds() { return g.mode === 'stair'; },
    /** Whether it turns from you, down the road, to fire a volley of the long way round. */
    get sends() { return g.mode === 'round' && g.lanes.some((l) => g.t > l.from - 0.35 && g.t < l.from + 0.15); },
    /** Whether the stair is being laid. */
    get laying() { return g.mode === 'stair' && g.t >= STAIR.sets && g.t < STAIR.sets + STAIR.turn * STAIR.turns; },
    due: (now) => g.mode === 'none' && now >= g.nextAt,
    begin(kind = next()) {
      Object.assign(g, { mode: kind, t: 0, last: kind, count: g.count + 1 });
      begins[kind]();
      io.emit('begins', kind);
    },
    end() { g.mode = 'none'; g.lanes.length = g.rents.length = 0; g.nextAt = j.t + PACE.every; },
    /** The angle round the middle at which the stair's fire stands `z` along the road, or null: what stands there was laid ahead and has come down the road since. */
    stands(z) {
      const laid = g.t - (g.z - z) / JUMP.flows - STAIR.sets;
      return g.mode !== 'stair' || laid < 0 || laid > STAIR.turn * STAIR.turns || z > g.z ? null : g.first + g.sign * laid * ((2 * Math.PI) / STAIR.turn);
    },
    /** Where the ship is as it winds, into `out` (the world's). */
    winding(out) {
      const a = g.first + g.sign * Math.max(0, g.t - STAIR.sets) * ((2 * Math.PI) / STAIR.turn);
      return j.world(STAIR.wall * Math.cos(a), STAIR.wall * Math.sin(a), g.z, out);
    },
    step(dt) {
      if (!g.busy) return;
      g.t += dt;
      j.local(you.flight.position, p);
      steps[g.mode](dt, you.hitRadius ?? you.radius);
    },
  };
  return g;

  function next() {
    if (!left.length) left.push(...KINDS);
    const free = left.filter((k) => k !== g.last), kind = free[Math.floor(rng.range(0, 1) * free.length)] ?? left[0];
    left.splice(left.indexOf(kind), 1);
    return kind;
  }
  /** Where you will be across the road `s` seconds on, as you fly now, inside the wall; into `at`. */
  function willBe(s) {
    j.local(there.at, at);
    v.copy(there.vel);
    at.x += v.dot(j.side) * s;
    at.y += v.dot(j.up) * s;
    at.z = 0;
    return at.clampLength(0, JUMP.radius - 20);
  }
  /** A volley's lanes: the first on where you are bound, the others about it, so that the way out is between them. */
  function volley(k) {
    const mid = willBe(0.8).clone(), mine = [];
    for (let i = 0; i < ROUND.lanes; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const a = rng.range(0, 2 * Math.PI), r = i === 0 ? rng.range(0, ROUND.near) : rng.range(ROUND.apart, ROUND.wide + 1.5 * tries), x = mid.x + r * Math.cos(a), y = mid.y + r * Math.sin(a);
        if (Math.hypot(x, y) > JUMP.radius - 12 || mine.some((l) => Math.hypot(l.x - x, l.y - y) < ROUND.apart)) continue;
        mine.push({ x, y, z: j.along(ship.position), from: k * ROUND.every + i * ROUND.gap, was: null, volley: k });
        break;
      }
    }
    g.lanes.push(...mine);
  }
}
