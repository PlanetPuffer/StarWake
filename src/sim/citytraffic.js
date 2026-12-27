// The traffic over a city (docs/superpowers/specs/2026-12-07-city-look-design.md, "Built: traffic you can shoot down"): where each craft of the
// plan (gen/citytraffic.js) is at any time, what has been shot out of it, and what shots, blasts and your own ship do to it. The
// drawing (render/citylife.js, render/cityliners.js) reads it from here, all of it on every quality.
//
// It belongs to nobody. It is in no list of ships, so nothing targets, locks, marks or counts it and no one goes for it; and it pays nothing,
// as a run's score is what it is paid by. A shot that breaks
// a craft goes on, so a light one takes nothing from a fight; one that still stands stops it.
//
// Its cost: a lane is a line, looked at only in the squares a shot crosses, so a city's hundreds of craft cost a step next to nothing.
// The plan is made the first time anyone asks, always from the city as it was built.
import { along, lengthOf, planTraffic, shuttleAt, smooth, trafficGround, VARIANT } from '../gen/citytraffic.js';

/** The ordnance that goes off in a blast where it stops (world.js goesOff), so that a craft it stops at is hurt by that and not by the hit too (a mortar's shell flies over all). */
const BLASTS = new Set(['flak', 'glob']);

/** What each kind takes: `hp`; where it is met, `[how far ahead of its middle, radius]` each; what flying into it costs you; how fast what is left of it falls; and whether that breaks in two on its way down. */
export const CRAFT_KINDS = Object.freeze({
  car: { hp: 1, met: [[0, 3.2]], ram: 4, falls: 26 },
  hauler: { hp: 14, met: [[0, 3.8]], ram: 7, falls: 22 },
  shuttle: { hp: 60, met: [[-3.5, 5], [3.5, 4.5]], ram: 14, falls: 17 },
  liner: { hp: 150, met: [[-23, 7], [-11.5, 7.5], [0, 7.5], [11.5, 7.5], [23, 6]], ram: 22, falls: 13, halves: true },
  airship: { hp: 90, met: [[-10, 6.5], [0, 7.5], [10, 6.5]], ram: 16, falls: 9, halves: true },
});
const MISSILE_SPLASH = 18; // what a missile that goes off on a craft takes with it
const SMOKES = 0.7;               // a big one trails smoke from this share of its hull on
const SPLITS = 0.62;              // …and breaks in two this far through its fall

/** How the others take fright: how long it takes them to swing out, how long they stay out and how long they take to come back; from how far; how far along, up and across they go at most. The shader flies the same (citylife.js). */
export const SHY = Object.freeze({ out: 0.6, hold: 3, back: 3.5, reach: 75, ahead: 24, behind: 16, up: 7, across: 3 });
/** How the gap one leaves closes: the craft behind it make up a share of it each, over `takes` seconds. The lane has one fewer for good. */
export const CLOSES = Object.freeze({ takes: 45, shares: [0.4, 0.2] });
const DODGE = { reach: 55, miss: 15, every: 6, more: 30 }; // …and one swerves from your ship, this near and on its way to pass this close; what is that near is looked for every so many steps, that much farther off
const CELL = 160, PAD = 26;            // the squares the ways are found by, and how far off its way a craft may be met
const KINDS = ['car', 'hauler', 'shuttle'];
const NEVER = -1e9;

/** How far out of its place a frightened craft is, `t` seconds after it took fright, 0 to 1. */
export const shyness = (t) => (t <= 0 ? 0 : smooth(0, SHY.out, t) * (1 - smooth(SHY.out + SHY.hold, SHY.out + SHY.hold + SHY.back, t)));

/**
 * The traffic of `sim`'s city. `emit`: the sim's events; `ram(amount, dir)`: your ship's hurt by what it flew into, `dir` toward it.
 * It tells what happens as `traffic` events: `what` is 'hit', 'break' (it is done for, and falls: see the craft's `fall`), 'split' (a big one, in two half way
 * down) or 'land' (what fell is down).
 */
export function createCityTraffic(sim, { emit, ram }) {
  const ground = trafficGround(sim), { terrain } = sim;
  let planned = null, stamp = 0;
  let look = 0; // steps till what is near your ship is looked for again
  const met = [], near = [], _p = {}, _q = {}, _a = { x: 0, y: 0, z: 0 };

  function plan() {
    const { lanes, shuttles, craft: small, rounds } = planTraffic(ground);
    const cells = new Map(), ways = [], wayOf = new Map();
    let low = Infinity, high = -Infinity;
    /** The way `points` ([x, y, z] each, no more than a square apart) follow, found by the squares it passes. */
    const way = (points) => {
      const w = { craft: [], low: Infinity, high: -Infinity, stamp: 0, line: null }, seen = new Set();
      for (const [x, y, z] of points) {
        w.low = Math.min(w.low, y - PAD);
        w.high = Math.max(w.high, y + PAD);
        for (let i = Math.floor((x - PAD) / CELL); i <= Math.floor((x + PAD) / CELL); i++) for (let j = Math.floor((z - PAD) / CELL); j <= Math.floor((z + PAD) / CELL); j++) seen.add(i * 4096 + j);
      }
      for (const key of seen) (cells.get(key) ?? cells.set(key, []).get(key)).push(w);
      low = Math.min(low, w.low);
      high = Math.max(high, w.high);
      ways.push(w);
      return w;
    };
    const all = [...small, ...rounds].map((c, index) => {
      const kind = c.kind ? c.kind.slice(0, -1) : KINDS[c.variant], round = c.kind ? c : null, shuttle = c.variant === VARIANT.shuttle;
      const long = round ? lengthOf(round) : Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]);
      const key = round ?? (shuttle ? c : c.a); // (all on a lane share its ends)
      if (!wayOf.has(key)) {
        const n = Math.ceil(long / 20);
        wayOf.set(key, way(Array.from({ length: n + 1 }, (_, k) => {
          if (round) { along(round, (long * k) / n, _p); return [_p.x, round.y, _p.z]; }
          return shuttle ? shuttleAt(c.a, c.b, k / n) : [0, 1, 2].map((i) => c.a[i] + ((c.b[i] - c.a[i]) * k) / n);
        })));
      }
      const w = wayOf.get(key), { hp } = CRAFT_KINDS[kind];
      if (!round && !shuttle) { // a lane is straight: over the ground, how far off it (x, z) is
        const dx = c.b[0] - c.a[0], dz = c.b[2] - c.a[2], flat = Math.hypot(dx, dz);
        w.line ??= [-dz / flat, dx / flat, (c.a[0] * dz - c.a[2] * dx) / flat];
      }
      const one = { ...c, index, kind, round, shuttle, long, way: w, hp, gone: Infinity, fall: null, shy: { from: NEVER, along: 0, up: 0, across: 0 }, slip: { from: NEVER, was: 0, to: 0 } };
      w.craft.push(one);
      return one;
    });
    return { lanes, shuttles, rounds, small: all.slice(0, small.length), craft: all, cells, low, high };
  }
  const made = () => (planned ??= plan());

  const slipped = ({ slip }, time) => slip.was + (slip.to - slip.was) * smooth(0, CLOSES.takes, time - slip.from);
  /** How far along its lane `c` is by its place in the traffic, whatever it shies from. */
  const progress = (c, time) => { const s = (c.phase + time * c.speed + slipped(c, time)) % c.long; return s < 0 ? s + c.long : s; };

  /** Where `c` is at `time`, were it still there, in `out`: `x, y, z`, the way it faces `ax, ay, az` and how large it is drawn (0: between ways). */
  function whereIs(c, time, out) {
    if (c.round) {
      along(c.round, c.round.from + c.round.way * c.round.speed * time, out);
      out.y = c.round.y + 1.2 * Math.sin(time * 0.25 + c.index * 2);
      out.ax = out.fx; out.ay = 0; out.az = out.fz; out.size = 1;
      return out;
    }
    const { a, b } = c, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz);
    if (c.shuttle) {
      const u = Math.min(1, Math.max(0, (((time * c.speed + c.phase) % 1) - 0.15) / 0.85)); // a while on the ground between ways
      const [x, y, z] = shuttleAt(a, b, u);
      out.x = x; out.y = y; out.z = z; out.ax = dx / flat; out.ay = 0; out.az = dz / flat;
      out.size = smooth(0, 0.03, u) * (1 - smooth(0.96, 1, u));
      return out;
    }
    const s = progress(c, time), shy = shyness(time - c.shy.from), on = s + c.shy.along * shy, up = c.shy.up * shy, across = c.shy.across * shy;
    out.ax = dx / c.long; out.ay = dy / c.long; out.az = dz / c.long;
    out.x = a[0] + out.ax * on - (dz / flat) * across;
    out.y = a[1] + out.ay * on + up;
    out.z = a[2] + out.az * on + (dx / flat) * across;
    out.size = Math.min(ends(s, c.long), ends(on, c.long)); // it is never seen to come or go
    return out;
  }
  const ends = (s, long) => smooth(0, 20, s) * smooth(0, 20, long - s);

  /** `visit(craft)` for every craft still there whose way passes near the box from (ax, ay, az) to (bx, by, bz), `pad` wider each way. */
  function eachNear(ax, ay, az, bx, by, bz, pad, visit) {
    const { cells, low, high } = made(), bottom = Math.min(ay, by) - pad, top = Math.max(ay, by) + pad;
    if (top < low || bottom > high) return;
    const i0 = Math.floor((Math.min(ax, bx) - pad) / CELL), i1 = Math.floor((Math.max(ax, bx) + pad) / CELL);
    const j0 = Math.floor((Math.min(az, bz) - pad) / CELL), j1 = Math.floor((Math.max(az, bz) + pad) / CELL);
    const one = i0 === i1 && j0 === j1, mx = (ax + bx) / 2, mz = (az + bz) / 2, wide = Math.abs(ax - bx) / 2 + Math.abs(az - bz) / 2 + pad + PAD;
    stamp++;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const list = cells.get(i * 4096 + j);
      if (!list) continue;
      for (const w of list) {
        if (top < w.low || bottom > w.high || (!one && w.stamp === stamp)) continue;
        w.stamp = stamp;
        if (w.line && Math.abs(w.line[0] * mx + w.line[1] * mz + w.line[2]) > wide) continue;
        for (const c of w.craft) if (c.gone === Infinity) visit(c);
      }
    }
  }

  /** The craft the segment from `p` to `q`, `wide` thick, meets, nearest first, in `met`: each with where along it, `t`. */
  function crossed(p, q, wide) {
    met.length = 0;
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d2 = dx * dx + dy * dy + dz * dz;
    eachNear(p.x, p.y, p.z, q.x, q.y, q.z, wide, (c) => {
      whereIs(c, sim.time, _p);
      if (_p.size < 0.5) return;
      let first = Infinity;
      for (const [on, r] of CRAFT_KINDS[c.kind].met) {
        const fx = p.x - _p.x - _p.ax * on, fy = p.y - _p.y - _p.ay * on, fz = p.z - _p.z - _p.az * on, far = r + wide, k = fx * fx + fy * fy + fz * fz - far * far;
        if (k <= 0) { first = 0; break; }
        const b = fx * dx + fy * dy + fz * dz, disc = b * b - d2 * k;
        if (b >= 0 || disc < 0) continue;
        const t = (-b - Math.sqrt(disc)) / d2;
        if (t < first) first = t;
      }
      if (first <= 1) met.push({ craft: c, t: first });
    });
    if (met.length > 1) met.sort((a, b) => a.t - b.t || a.craft.index - b.craft.index);
    return met;
  }

  /** Where what leaves `p` at `v` and falls at `g` comes down, on a street or a roof or against a wall: `{ x, y, z, vx, vy, vz, g, from, lasts, at }`. */
  function fallFrom(p, v, g, from = sim.time) {
    const f = { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, g, from, lasts: 0, at: { x: 0, y: 0, z: 0 } }, near = [];
    for (let t = 0.05; ; t += 0.05) {
      fallen(f, from + t, _a);
      const land = terrain.surfaceAt(_a.x, _a.z);
      near.length = 0;
      let down = _a.y <= land || t > 30;
      for (const s of sim.obstacleGrid.query(_a, 0.5, near)) down ||= s.alive && (s.pos.x - _a.x) ** 2 + (s.pos.y - _a.y) ** 2 + (s.pos.z - _a.z) ** 2 < s.radius * s.radius;
      if (!down) continue;
      f.lasts = t;
      f.at.x = _a.x; f.at.y = Math.max(land, _a.y); f.at.z = _a.z;
      return f;
    }
  }

  /** `c` takes fright of something at `at`: its own lane's traffic dashes on or brakes, all of it swinging up or down out of the way. Not again until it is back. */
  function fright(c, at, away) {
    const { from } = c.shy;
    if (c.round || c.shuttle || sim.time - from < SHY.out + SHY.hold + SHY.back) return;
    whereIs(c, sim.time, _q);
    const on = (_q.x - at.x) * _q.ax + (_q.y - at.y) * _q.ay + (_q.z - at.z) * _q.az, off = _q.y - at.y, k = 1 - 0.6 * Math.min(1, away / SHY.reach);
    const up = Math.abs(off) > 2 ? Math.sign(off) : c.index % 2 ? 1 : -1;
    c.shy = { from: sim.time, along: on > 0 ? SHY.ahead * k : -SHY.behind * k, up: up * SHY.up * k * (0.7 + 0.3 * ((c.index * 0.618) % 1)), across: SHY.across * (((c.index * 0.382) % 1) * 2 - 1) };
    changed.push(c.index);
  }
  const frighten = (at) => eachNear(at.x, at.y, at.z, at.x, at.y, at.z, SHY.reach, (c) => {
    whereIs(c, sim.time, _q);
    const away = Math.hypot(_q.x - at.x, _q.y - at.y, _q.z - at.z);
    if (away < SHY.reach && _q.size > 0) fright(c, at, away);
  });

  /** The gap `c` leaves in its lane closes, slowly and not all the way, from behind. */
  function closeUp(c) {
    if (c.round || c.shuttle) return;
    const s = progress(c, sim.time), behind = c.way.craft.filter((o) => o.gone === Infinity && !o.shuttle).map((o) => ({ o, gap: s - progress(o, sim.time) })).filter(({ gap }) => gap > 0).sort((a, b) => a.gap - b.gap);
    CLOSES.shares.forEach((share, i) => {
      if (!behind[i]) return;
      const { o } = behind[i], was = slipped(o, sim.time);
      o.slip = { from: sim.time, was, to: was + share * behind[0].gap };
      changed.push(o.index);
    });
  }

  const changed = [], falling = [], smoking = [];
  /** What is falling comes down, or breaks in two on its way. */
  function land() {
    for (let i = falling.length - 1; i >= 0; i--) {
      const { craft, fall } = falling[i];
      if (sim.time < fall.from + fall.lasts) continue;
      falling.splice(i, 1);
      if (fall.halves) for (const half of fall.halves) falling.push({ craft, fall: half });
      emit({ type: 'traffic', what: fall.halves ? 'split' : 'land', index: craft.index, kind: craft.kind, pos: fall.halves ? fallen(fall, fall.from + fall.lasts, { x: 0, y: 0, z: 0 }) : { ...fall.at } });
    }
  }
  /** `c` is done for: to pieces, or down. */
  function lose(c) {
    whereIs(c, sim.time, _p);
    const kind = CRAFT_KINDS[c.kind], pos = { x: _p.x, y: _p.y, z: _p.z }, speed = c.round ? c.round.speed : c.shuttle ? 30 : c.speed;
    const vel = { x: _p.ax * speed, y: _p.ay * speed, z: _p.az * speed };
    c.gone = sim.time;
    if (smoking.includes(c)) smoking.splice(smoking.indexOf(c), 1);
    c.fall = fallFrom(pos, vel, kind.falls);
    if (kind.halves) { // it breaks in two on its way, and its halves come down apart
      const at = sim.time + SPLITS * c.fall.lasts, p = fallen(c.fall, at, { x: 0, y: 0, z: 0 }), vy = -kind.falls * (at - sim.time);
      c.fall.lasts = at - sim.time;
      c.fall.halves = [1, -1].map((s) => fallFrom(p, { x: vel.x + _p.ax * 7 * s, y: vy, z: vel.z + _p.az * 7 * s }, kind.falls, at));
    }
    falling.push({ craft: c, fall: c.fall });
    changed.push(c.index);
    emit({ type: 'traffic', what: 'break', index: c.index, kind: c.kind, pos, vel });
    closeUp(c);
    frighten(pos);
  }
  /** `amount` of hull off `c` at `at`; whether it still stands. */
  function harm(c, amount, at) {
    c.hp -= amount;
    if (c.hp <= 0) {
      lose(c);
      return false;
    }
    const { hp, halves } = CRAFT_KINDS[c.kind];
    if (halves && c.hp <= SMOKES * hp && !smoking.includes(c)) smoking.push(c);
    emit({ type: 'traffic', what: 'hit', index: c.index, kind: c.kind, pos: { x: at.x, y: at.y, z: at.z } });
    frighten(at);
    return true;
  }
  const mark = { x: 0, y: 0, z: 0 };
  const between = (p, q, t) => { mark.x = p.x + (q.x - p.x) * t; mark.y = p.y + (q.y - p.y) * t; mark.z = p.z + (q.z - p.z) * t; return mark; };

  /** A blast at `at`, falling off as it does for a ship; `but`: a craft that has had its hit already. */
  function blast(at, radius, damage, but = null) {
    const hits = [];
    eachNear(at.x, at.y, at.z, at.x, at.y, at.z, radius, (c) => {
      whereIs(c, sim.time, _p);
      if (_p.size < 0.5 || c === but) return;
      let d = Infinity;
      for (const [on, r] of CRAFT_KINDS[c.kind].met) d = Math.min(d, Math.max(0, Math.hypot(at.x - _p.x - _p.ax * on, at.y - _p.y - _p.ay * on, at.z - _p.z - _p.az * on) - r));
      if (d < radius) hits.push([c, damage * (1 - (0.5 * d) / radius), { x: _p.x, y: _p.y, z: _p.z }]);
    });
    for (const [c, amount, on] of hits) harm(c, amount, on);
    if (!hits.length) frighten(at);
  }

  return {
    get plan() { return made(); },
    get craft() { return made().craft; },
    /** The craft something has happened to, by `index`, one after another as it did: a drawing keeps its place in it. */
    changed,
    /** What is on its way down now, `{ craft, fall }` each, and the big ones that trail smoke, still flying. */
    falling, smoking,
    whereIs, fallFrom,
    /** Bolt `b`'s step, as far as `limit` of it: it breaks what it can and goes on. Returns whether it stopped on one that still stands. */
    takeBolt(b, limit) {
      for (const { craft, t } of crossed(b.prev, b.pos, b.radius)) {
        if (t > limit) break;
        if (!harm(craft, b.damage, between(b.prev, b.pos, t))) continue;
        sim.projectiles.kill(b, b.pos.clone().copy(mark));
        return true;
      }
      return false;
    },
    /**
     * Ordnance `o`'s step. Where it goes off, or null: on a craft that still stands, or, a missile with nothing it
     * flies at, on the first it meets. One on its way to an enemy, or a shell to where it was laid, goes on through what it breaks.
     */
    takeShot(o) {
      for (const { craft, t } of crossed(o.prev, o.pos, 1)) {
        const at = { ...between(o.prev, o.pos, t) };
        if (BLASTS.has(o.kind) && craft.hp > o.damage) return at; // its burst is what hurts it
        const stands = harm(craft, o.damage, at);
        if (o.kind === 'missile' && (stands || o.target === null)) blast(at, MISSILE_SPLASH, o.damage, craft);
        else if (!stands) continue;
        return at;
      }
      return null;
    },
    /** A beam from `p` to `q`, `wide` thick, through all in its way. */
    beam(p, q, wide, damage) {
      for (const { craft, t } of [...crossed(p, q, wide)]) harm(craft, damage, { ...between(p, q, t) });
    },
    blast,
    /** A step: what falls lands; with your ship among the traffic (`player`, or null), what it flies into breaks and hurts it, and what it is about to swerves. */
    step(player) {
      if (falling.length) land();
      if (!player) {
        look = 0;
        return;
      }
      const { position: p, velocity: v } = player.flight, own = player.radius * 0.8;
      if (--look <= 0) {
        look = DODGE.every;
        near.length = 0;
        const { x, y, z } = p, far = DODGE.reach + DODGE.more;
        eachNear(x, y, z, x, y, z, far, (c) => {
          whereIs(c, sim.time, _p);
          if (c.round || (_p.x - x) ** 2 + (_p.y - y) ** 2 + (_p.z - z) ** 2 < far * far) near.push(c);
        });
      }
      for (const c of near) {
        if (c.gone < Infinity) continue;
        whereIs(c, sim.time, _p);
        if (_p.size < 0.5) continue;
        const { met: spheres, ram: cost } = CRAFT_KINDS[c.kind];
        for (const [on, r] of spheres) {
          const x = _p.x + _p.ax * on - p.x, y = _p.y + _p.ay * on - p.y, z = _p.z + _p.az * on - p.z, d = Math.hypot(x, y, z);
          if (d >= own + r * 0.8) continue;
          rammed.push([c, cost, { x: x / (d || 1), y: y / (d || 1), z: z / (d || 1) }]);
          break;
        }
        if (c.round || c.shuttle) continue;
        const x = _p.x - p.x, y = _p.y - p.y, z = _p.z - p.z, vx = v.x - _p.ax * c.speed, vy = v.y - _p.ay * c.speed, vz = v.z - _p.az * c.speed;
        const closing = x * vx + y * vy + z * vz, v2 = vx * vx + vy * vy + vz * vz;
        if (closing <= 0 || x * x + y * y + z * z > DODGE.reach ** 2) continue;
        const k = closing / v2;
        if (Math.hypot(x - vx * k, y - vy * k, z - vz * k) < DODGE.miss) fright(c, p, 0);
      }
      for (const [c, cost, dir] of rammed) {
        lose(c);
        ram(cost, dir);
      }
      rammed.length = 0;
    },
  };
}
const rammed = [];

/** Where what falls (fallFrom) is at `time`, in `out`. */
export function fallen(f, time, out) {
  const t = time - f.from;
  out.x = f.x + f.vx * t; out.y = f.y + f.vy * t - 0.5 * f.g * t * t; out.z = f.z + f.vz * t;
  return out;
}

