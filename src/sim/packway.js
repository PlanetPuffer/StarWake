// How one of the Bloom's soldiers (packs.js) finds its way to its place round whatever stands between: a building, a bulwark, what is left of one, or several of them together. The ground is
// looked at in squares: from where it is out to where it is to go, the shortest way over those that are open, the ones near a bulwark's body dearer the nearer they lie. So it goes wide of that
// where there is room, and by it closely where there is none. The way is drawn tight to a few corners, and kept: a new one is looked for only once something has come into this one.
import { hypot2 } from './hypot.js';

/** Units: how far off a bulwark's body, or its wreck, a soldier's middle keeps: a body's width between them; within `from` of the wall, where the way in is no wider than it is, less; and the `last`, nearer than which none goes. */
export const CLEAR = Object.freeze({ open: 11.4, wall: 6, from: 30, last: 4.8 });
const HALF = 720, CELL = 2.5, ACROSS = (2 * HALF) / CELL, MOST = 6000; // the squares, half their ground's side round the tower; so many looked at for one way at the most
const DEAR = 3;                        // so many times more a unit costs at the `last`
const THINKS = 0.3, AGAIN = 1.2, SHORTER = 0.6; // s between two looks at whether its way is still good; between two for another while there is none all the way, or that goes round a body, and so much shorter that has to be to be taken
const PLANS = 2;                       // ways found in one step, at most: the others wait for the next
const GIVES = 1.5, NEAR = 2.2, AT = 0.6, SHORT = 4; // units: so much nearer a body may come to a way before that is given up; a corner is come to, once he sees past it, or is at it; a place too near to need a way
const COMING = 1.6;                    // s: where one that walks will be so soon is its place already: who stands there goes aside in time
const PACE = 12;                       // units a second: so fast one that is behind comes on
const STANDS = 0.5;                    // units a second: slower than that it stands (it creeps the last of its way for a long time)
const WAIT = 32;                       // units: one whose own place a body that stands has come over waits by it, if he is as near
const AHEAD = 45, CROSSES = CLEAR.last - 0.6; // units: so far on a pack sees that a body stands across its way, one its middle would come so near to
const LOOKS = 2, FIRST = 0.5;          // units between two places looked at along a line; and how far on the first of them is
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

/** Whether `ship`, on the ground, will have gone on by itself before long: it drives, or it walks. */
export const passing = ({ alive, stun, ai, flight: { velocity: v } }) => alive && !(stun > 0) && (ai?.drive ? ai.drive.way.length > 0 : hypot2(v.x, v.z) > STANDS);
/** A way that has not been needed yet: its corners `x`, `z`, from the `i`th on still to come, `rest` from each to the last, `near` how near a body it comes on the way to each, and after the last; `room`: that, where it goes now; `ends`: it goes all the way; `body`: there was a body about when it was found. */
export const noWay = () => ({ x: [], z: [], rest: [], near: [], i: 0, room: CLEAR.open, ends: true, at: 0, again: 0, body: false, seeks: false });

/** `far` along a pack's way as counted in `to`, where its corners lie at `from`: `went` and `laid`, either way round (createWays `skirts`). */
export function onto(from, to, far) {
  if (from === to) return far;
  let i = 0;
  while (i < from.length - 2 && from[i + 1] < far) i++;
  return to[i] + ((to[i + 1] - to[i]) * (far - from[i])) / (from[i + 1] - from[i] || 1);
}

// The ground's squares, looked at once each: 1 known, 2 clear of all that may ever stand there, 4 of the wall, 8 far enough off it to keep wide of a body.
const grounds = new WeakMap(); // by place
const cost = new Float32Array(ACROSS * ACROSS), long = new Float32Array(ACROSS * ACROSS), room = new Float32Array(ACROSS * ACROSS), from = new Int32Array(ACROSS * ACROSS), seen = new Uint32Array(ACROSS * ACROSS), done = new Uint32Array(ACROSS * ACROSS);
const heap = new Int32Array(8 * MOST + 16), keys = new Float32Array(8 * MOST + 16), trail = new Int32Array(MOST + 8);
const _way = noWay(), _off = { far: 0, near: 0, nx: 0, nz: 0, ox: 0, oz: 0 };
let look = 0, held = 0; // which search a square was last met in; how many wait in the heap
const mid = (k) => (k + 0.5) * CELL - HALF, cellOf = (v) => Math.min(ACROSS - 2, Math.max(1, Math.floor((v + HALF) / CELL)));

function push(cell, key) {
  let i = held++;
  while (i > 0) { const up = (i - 1) >> 1; if (keys[up] <= key) break; heap[i] = heap[up]; keys[i] = keys[up]; i = up; }
  heap[i] = cell; keys[i] = key;
}
function pop() {
  const out = heap[0], cell = heap[--held], key = keys[held];
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= held) break;
    if (c + 1 < held && keys[c + 1] < keys[c]) c++;
    if (keys[c] >= key) break;
    heap[i] = heap[c]; keys[i] = keys[c]; i = c;
  }
  heap[i] = cell; keys[i] = key;
  return out;
}

/**
 * The ways of the soldiers on the ground of `place` (`{ open(x, z, half), offWall(x, z), spots }`: whether one so wide may stand there, the wall aside; how far off the wall that is; what drives for its holder, each on its own spot); `solid`: the bodies there are to go round, each of its own size (`half` as wide, `front` and `stern` before and behind its middle), whose `body` step() notes; `half`, `wall`: how far a soldier's middle keeps
 * off a building and off the wall; `free(pack, x, z)`: whether one may be there, bodies aside; `whole(pack)`: the section of wall that is still in its way.
 */
export function createWays({ place, solid, half, wall, free, whole }) {
  const { open, offWall } = place;
  /** How far a soldier at (x, z) keeps from a bulwark, standing or lost. */
  const clearAt = (x, z) => (offWall(x, z) < CLEAR.from ? CLEAR.wall : CLEAR.open);
  if (!grounds.has(place)) grounds.set(place, new Uint8Array(ACROSS * ACROSS));
  const ground = grounds.get(place);
  let left = PLANS, bodies = solid;

  function squareAt(i) {
    const known = ground[i];
    if (known) return known;
    const x = mid(i % ACROSS), z = mid(Math.floor(i / ACROSS)), off = offWall(x, z);
    return (ground[i] = 1 | (open(x, z, half) ? 2 : 0) | (off > wall ? 4 : 0) | (off >= CLEAR.from ? 8 : 0));
  }
  /** How far (x, z) is from the nearest body, `CLEAR.open` at the most; `now`: as they stand now, not where one that walks is coming to; `after`: where it will have come to in so many seconds, if that is longer than COMING. */
  function offAll(x, z, now = false, after = COMING) {
    let least = CLEAR.open;
    for (let i = 0; i < bodies.length; i++) {
      const o = bodies[i].body, nose = now ? o.front : o.nose + (o.goes > 0 && after > COMING ? (after - COMING) * o.goes : 0), dx = x - o.x, dz = z - o.z, on = dx * o.fx + dz * o.fz, by = Math.abs(dz * o.fx - dx * o.fz) - o.half;
      const a = on > nose ? on - nose : on < -o.stern ? -o.stern - on : 0;
      if (a < least && by < least) least = Math.min(least, hypot2(a, by > 0 ? by : 0));
    }
    return least;
  }
  /** How far (x, z) is from body `o`, and the way off it, into `out`: `far`, `nx`, `nz`; `near`: how far as it stands now, one still coming down not yet, and (`ox`, `oz`) straight off it there. Before one that walks the way off it is to the side he goes to, at (`vx`, `vz`), if he does. */
  function offOne({ body: o }, x, z, out, vx = 0, vz = 0) {
    const dx = x - o.x, dz = z - o.z, on = dx * o.fx + dz * o.fz, across = dz * o.fx - dx * o.fz, a = on > o.nose ? on - o.nose : on < -o.stern ? on + o.stern : 0, c = across - Math.max(-o.half, Math.min(o.half, across));
    const far = (out.far = hypot2(a, c)), before = o.nose > o.front && on > o.front, goes = vz * o.fx - vx * o.fz, side = (before && Math.abs(goes) > 1 ? goes : across) < 0 ? -1 : 1;
    out.near = o.comes ? CLEAR.last : before ? hypot2(on - o.front, c) : far;
    const ka = before || far < 1e-6 ? 0 : a / far, kc = before || far < 1e-6 ? side : c / far;
    out.nx = ka * o.fx - kc * o.fz; out.nz = ka * o.fz + kc * o.fx;
    const ja = before ? (on - o.front) / hypot2(on - o.front, c) : ka, jc = before ? c / hypot2(on - o.front, c) : kc;
    out.ox = ja * o.fx - jc * o.fz; out.oz = ja * o.fz + jc * o.fx;
    return out;
  }
  /** Whether (x, z) is so far from body `o` that nobody keeps any farther off one: asked before its edges are, and before what room is to be kept there. */
  const wide = ({ body: o }, x, z) => { const dx = x - o.x, dz = z - o.z; return dx * dx + dz * dz > o.wide; };
  const _s = { x: 0, z: 0, short: false };
  /** Off body `o` from `q`, by its side `side` (0: over its stern), into `_s`. */
  function edge({ body: o }, q, side, clear) {
    const dx = q.x - o.x, dz = q.z - o.z, on = dx * o.fx + dz * o.fz, across = dz * o.fx - dx * o.fz, a = side ? on : -o.stern - clear, c = side ? side * (o.half + clear) : across;
    _s.x = o.x + a * o.fx - c * o.fz; _s.z = o.z + a * o.fz + c * o.fx;
    return _s;
  }
  const across = ({ body: o }, x, z) => (z - o.z) * o.fx - (x - o.x) * o.fz;
  /** (x, z) put off body `o`, by the nearest way; before one that walks to a side, the one `pack` will go past it by where it is to stand (`past`), else the nearer, into `_s`: `x`, `z`, and whether that is no more than off its edge (`short`). */
  function exit(pack, o, x, z, clear) {
    const { far, near, nx, nz } = offOne(o, x, z, _off);
    if (near !== far) { _s.x = x; _s.z = z; edge(o, _s, (pack.past.get(o) ?? across(o, x, z)) < 0 ? -1 : 1, clear); } else { const by = Math.max(0, clear - far); _s.x = x + by * nx; _s.z = z + by * nz; }
    _s.short = near === far && far > 0;
    return _s;
  }
  /** How much (x, z) wants of the room its way keeps to every body that stands, 0: nothing. */
  function wants(x, z) {
    let most = 0;
    for (let i = 0; i < solid.length; i++) {
      const o = solid[i];
      if (o.body.nose <= o.body.front && !wide(o, x, z)) most = Math.max(most, clearAt(x, z) - offOne(o, x, z, _off).far);
    }
    return most;
  }
  /** The place `q` of one of `pack`, who is at `p`, off every body. Where that is more than a step off its edge, or something stands there, he waits where he is, out of its way, till his own place is free again; from farther away, or while it walks (it may go his pack's way, over his place for as long as that goes on), he makes for the side of it that is nearest to him. */
  function beside(pack, q, p) {
    for (let i = 0; i < solid.length; i++) {
      const o = solid[i];
      if (wide(o, q.x, q.z)) continue;
      const clear = clearAt(q.x, q.z);
      if (offOne(o, q.x, q.z, _off).far >= clear) continue;
      let { x, z, short } = exit(pack, o, q.x, q.z, clear);
      if (!short || !fits(pack, x, z)) {
        if (short && o.body.nose === o.body.front && fits(pack, q.x, q.z)) continue; // (a passage no wider than that)
        if (o.body.nose === o.body.front && hypot2(q.x - p.x, q.z - p.z) < WAIT && fits(pack, exit(pack, o, p.x, p.z, clearAt(p.x, p.z)).x, _s.z)) { x = _s.x; z = _s.z; } else {
          let least = Infinity;
          x = p.x; z = p.z; // (no side of it is free: he waits)
          for (let side = -1; side <= 1; side++) {
            edge(o, q, side, clear);
            const d = hypot2(_s.x - p.x, _s.z - p.z);
            if (d < least && fits(pack, _s.x, _s.z)) { least = d; x = _s.x; z = _s.z; }
          }
        }
      }
      q.x = x; q.z = z;
    }
    return q;
  }
  const fits = (pack, x, z) => free(pack, x, z) && offAll(x, z) >= CLEAR.last;
  /** Whether nothing stands on the line from a to b, and no body comes nearer to it than `keep`, nor, as it stands now, than `CLEAR.last`, or than a is; `solids`: only the bodies are asked after. */
  function sees(pack, ax, az, bx, bz, keep, solids = false) {
    const far = hypot2(bx - ax, bz - az), n = Math.ceil(far / LOOKS), any = bodies.length > 0, last = any ? Math.min(CLEAR.last, offAll(ax, az, true) - 0.5) : 0;
    for (let k = 0; k < n; k++) {
      const on = k === 0 ? Math.min(FIRST / far, 0.5) : k / n, x = ax + (bx - ax) * on, z = az + (bz - az) * on;
      if (any && (offAll(x, z) < Math.min(keep, clearAt(x, z) - 0.5) || offAll(x, z, true) < last)) return false;
      if (!solids && !free(pack, x, z)) return false;
    }
    return true;
  }
  /** …straight to its place: no nearer to a body than it is itself, or than that is. */
  const straight = (pack, p, q) => hypot2(q.x - p.x, q.z - p.z) < SHORT || sees(pack, p.x, p.z, q.x, q.z, solid.length > 0 ? Math.min(offAll(p.x, p.z), offAll(q.x, q.z)) - 0.5 : 0);

  /** What a unit over square `i` costs `pack`, who is there in `after` seconds, 0 where it may not go; its `room` is noted. */
  function priceOf(pack, i, gone, after = COMING) {
    const s = squareAt(i), x = mid(i % ACROSS), z = mid(Math.floor(i / ACROSS));
    if (!(s & 2) || (!(s & 4) && !(gone && hypot2(x - pack.gap.x, z - pack.gap.z) < 16))) return 0;
    const off = (room[i] = offAll(x, z, false, after)), clear = s & 8 ? CLEAR.open : CLEAR.wall;
    if (off < CLEAR.last) return offAll(x, z, true) < CLEAR.last ? 0 : 1 + 1.5 * DEAR; // (before one that walks: he may get out of there, or run across)
    return off < clear ? 1 + (DEAR * (clear - off)) / (clear - CLEAR.last) : 1;
  }
  /** Whether one can go straight from a to b: of no building or wall between them, its ends aside. */
  function between(pack, ax, az, bx, bz) {
    for (let n = 1; n < 6; n++) if (!free(pack, ax + ((bx - ax) * n) / 6, az + ((bz - az) * n) / 6)) return false;
    return true;
  }
  /** The open square nearest to (x, z), within a few; `goes`: of those he can go straight to from there; -1: none. */
  function openBy(pack, x, z, gone, goes = false) {
    const cx = cellOf(x), cz = cellOf(z);
    let best = -1, least = Infinity;
    for (let r = 0; r <= 5 && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r || cx + i < 1 || cz + j < 1 || cx + i > ACROSS - 2 || cz + j > ACROSS - 2) continue;
      const k = (cz + j) * ACROSS + cx + i, d = hypot2(mid(cx + i) - x, mid(cz + j) - z);
      if (d < least && priceOf(pack, k, gone) > 0 && (!goes || between(pack, x, z, mid(cx + i), mid(cz + j)))) [best, least] = [k, d];
    }
    return best;
  }
  /** How far it is by `way` from `p` to `q`. */
  function toGo({ x, z, rest, i }, p, q) {
    const last = x.length - 1;
    return i > last ? hypot2(q.x - p.x, q.z - p.z) : hypot2(x[i] - p.x, z[i] - p.z) + rest[i] + hypot2(q.x - x[last], q.z - z[last]);
  }
  /** `way` is as `other` now. */
  function take(way, { x, z, rest, near, i, body }) {
    forget(way);
    for (let k = 0; k < near.length; k++) { way.near.push(near[k]); if (k < x.length) { way.x.push(x[k]); way.z.push(z[k]); way.rest.push(rest[k]); } }
    way.i = i; way.body = body;
  }
  /** Whether one can go from square `i` to `k` beside it, into the gap in the wall or out of it: its edge may stand between them. */
  const joined = (pack, i, k) => between(pack, mid(i % ACROSS), mid(Math.floor(i / ACROSS)), mid(k % ACROSS), mid(Math.floor(k / ACROSS)));
  const forget = (way) => { way.x.length = way.z.length = way.rest.length = way.near.length = way.i = 0; way.room = CLEAR.open; way.ends = true; };
  /** Finds the way from `p` to `q` into `way`, or to as near it as can be got to. */
  function find(pack, way, p, q) {
    forget(way);
    way.body = solid.length > 0;
    const gone = !whole(pack), goal = openBy(pack, q.x, q.z, gone);
    let start = openBy(pack, p.x, p.z, gone, true); // (by the edge of the gap the nearest may have the end of the wall before it)
    if (start < 0) start = openBy(pack, p.x, p.z, gone);
    way.ends = start >= 0 && goal >= 0;
    if (!way.ends) return;
    const gx = goal % ACROSS, gz = Math.floor(goal / ACROSS), ahead = (x, z) => CELL * hypot2(x - gx, z - gz);
    look++;
    held = 0;
    cost[start] = long[start] = 0; from[start] = -1; seen[start] = look;
    push(start, 0);
    let end = start, least = Infinity;
    for (let n = 0; held > 0 && n < MOST;) {
      const i = pop();
      if (done[i] === look) continue;
      done[i] = look;
      n++;
      const x = i % ACROSS, z = Math.floor(i / ACROSS), to = ahead(x, z);
      if (to < least) { least = to; end = i; }
      if (i === goal) break;
      if (x < 2 || z < 2 || x > ACROSS - 3 || z > ACROSS - 3) continue;
      for (let s = 0; s < 8; s++) {
        const dx = STEPS[s][0], dz = STEPS[s][1], k = i + dz * ACROSS + dx;
        if (done[k] === look) continue;
        const length = long[i] + CELL * STEPS[s][2], price = priceOf(pack, k, gone, length / PACE); // (one that walks comes on meanwhile: else he sets out round its front, and has to turn back)
        if (price === 0 || (s > 3 && (priceOf(pack, i + dx, gone) === 0 || priceOf(pack, i + dz * ACROSS, gone) === 0))) continue; // (round a corner, not over it)
        if ((ground[i] & 4) !== (ground[k] & 4) && !joined(pack, i, k)) continue;
        const c = cost[i] + CELL * STEPS[s][2] * price;
        if (seen[k] === look && c >= cost[k]) continue;
        seen[k] = look; cost[k] = c; long[k] = length; from[k] = i;
        push(k, c + ahead(x + dx, z + dz));
      }
    }
    way.ends = end === goal;
    let n = 0;
    for (let i = end; i !== -1 && n < trail.length; i = from[i]) trail[n++] = i;
    for (let i = n - 1, ax = p.x, az = p.z, own = offAll(ax, az); i >= 0; own = CLEAR.open) { // from the soldier on, each time as far as it can see
      let to = i, near = i < n - 2 ? room[trail[i]] : CLEAR.open, least = near; // (as near as he is himself now is no part of it, and no more is asked of his first leg: else he sees no farther than his own square, and is sent to its middle)
      for (let k = i - 1; k >= 0; k--) {
        if (k < n - 2) near = Math.min(near, room[trail[k]]);
        if ((i - k) % 3 !== 0 && k > 0) continue;
        const last = k === 0 && way.ends; // (his place itself, not its square)
        if (!sees(pack, ax, az, last ? q.x : mid(trail[k] % ACROSS), last ? q.z : mid(Math.floor(trail[k] / ACROSS)), Math.min(near, own) - 0.3)) break;
        to = k;
        least = near;
      }
      ax = mid(trail[to] % ACROSS); az = mid(Math.floor(trail[to] / ACROSS));
      way.near.push(least - 0.3);
      if (to > 0 || !way.ends) { way.x.push(ax); way.z.push(az); } // (the last of a whole way is its place itself)
      i = to - 1;
    }
    for (let i = way.x.length - 1, sum = 0; i >= 0; i--) { way.rest[i] = sum; if (i > 0) sum += hypot2(way.x[i] - way.x[i - 1], way.z[i] - way.z[i - 1]); }
  }

  /** Whether `way` is still open from `p` on to `q`; the corners he need not go to any more are passed. */
  function holds(pack, way, p, q) {
    const n = way.x.length;
    if (way.i >= n || !way.ends) return false;
    while (way.i < n - 1 && sees(pack, p.x, p.z, way.x[way.i + 1], way.z[way.i + 1], way.near[way.i + 1] - 0.5)) way.i++;
    if (!sees(pack, p.x, p.z, way.x[way.i], way.z[way.i], Math.min(way.near[way.i] - GIVES, offAll(p.x, p.z) - 0.5))) return false;
    for (let i = way.i; i < n; i++) if (!sees(pack, way.x[i], way.z[i], i + 1 < n ? way.x[i + 1] : q.x, i + 1 < n ? way.z[i + 1] : q.z, (way.near[i + 1] ?? CLEAR.open) - GIVES, i + 1 < n)) return false;
    return true;
  }

  return {
    offOne, wide, beside, wants, across, clearAt,
    /**
     * A pack's way (`points`; `went`, how far along it each lies; `laid`, how far along its lane that is), `at(far)` the place so far along it: where one of the bodies `stands` lies across it within AHEAD of the pack's
     * foremost place, `front` ahead of `far`, the same way led round that, as long as that is, or null. It is left no nearer than that place: so none of the pack's is anywhere else for it.
     */
    skirts(pack, { points, went, laid }, far, front, at, stands) {
      const end = went.at(-1);
      const from = far + front;
      let on = from, off = 0;
      bodies = stands;
      const gap = () => { const p = at(on); return offAll(p.x, p.z); };
      while (on < end && on < from + AHEAD && gap() >= CROSSES) on += LOOKS;
      if (on >= end || on >= from + AHEAD) { bodies = solid; return null; }
      while (on < end && gap() < CLEAR.open) on = Math.min(end, on + LOOKS);
      const { x: ax, z: az } = at(from), { x: bx, z: bz } = at(on), a = { x: ax, z: az }, b = { x: bx, z: bz };
      find(pack, _way, a, b);
      bodies = solid;
      if (!_way.ends) return null;
      const round = [a, ..._way.x.map((x, i) => ({ x, z: _way.z[i] })), b], runs = [0];
      for (let i = 1; i < round.length; i++) runs.push((off += hypot2(round[i].x - round[i - 1].x, round[i].z - round[i - 1].z)));
      const first = went.findIndex((w) => w >= from), next = went.findIndex((w) => w > on), then = next < 0 ? went.length : next, la = onto(went, laid, from), lb = onto(went, laid, on);
      return {
        points: [...points.slice(0, first), ...round, ...points.slice(then)],
        went: [...went.slice(0, first), ...runs.map((r) => from + r), ...went.slice(then).map((w) => w - on + from + off)],
        laid: [...laid.slice(0, first), ...runs.map((r) => la + ((lb - la) * r) / (off || 1)), ...laid.slice(then)],
      };
    },
    /** Another step: where each body lies, one that comes out of its pod where it comes down, how far on one that walks is taken to be (but one that `yields`: that stops for whoever is before it), from how far off its middle nobody has to keep off it any more (`wide`, squared), how fast it turns (`turn`, radians a second, from x to z), and whether it goes on by itself (`passes`). */
    step(dt) {
      left = PLANS;
      for (let i = 0; i < solid.length; i++) {
        const { ship, climbs, to, yaw, body, yields } = solid[i], { position: p, velocity: v } = ship.flight, down = climbs > 0 && ship.alive ? to : p;
        body.comes = climbs > 0 && ship.alive; body.passes = climbs === 0 && passing(ship); body.x = down.x; body.z = down.z;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        body.turn = dt > 0 ? (body.fx * fz - body.fz * fx) / dt : 0; body.fx = fx; body.fz = fz;
        const goes = ship.alive && climbs === 0 && !yields ? v.x * body.fx + v.z * body.fz : 0;
        body.goes = goes > STANDS ? goes : 0;
        body.nose = body.front + COMING * body.goes;
        body.wide = (hypot2(Math.max(body.nose, body.stern), body.half) + CLEAR.open) ** 2;
      }
    },
    /** Where the soldier of `pack` whose way is `way` goes next, from `p` to its place `q`, into `out`: `x`, `z`; returns how far it has still to go. */
    next(pack, way, p, q, now, out) {
      if (now >= way.at) {
        way.at = now + THINKS;
        way.seeks = false;
        if (straight(pack, p, q)) forget(way);
        else way.seeks = !holds(pack, way, p, q);
      }
      if (way.seeks && left > 0) {
        left--;
        way.seeks = false;
        find(pack, way, p, q);
        way.again = now + AGAIN;
        if (!way.ends) way.at = way.again;
      } else if (way.body && left > 0 && now >= way.again && way.i < way.x.length) { // (what it goes round may have gone, or walked on)
        left--;
        way.again = now + AGAIN;
        find(pack, _way, p, q);
        if (_way.ends && toGo(_way, p, q) < SHORTER * toGo(way, p, q)) take(way, _way);
      }
      const n = way.x.length;
      for (let d; way.i < n - (way.ends ? 0 : 1) && (d = hypot2(way.x[way.i] - p.x, way.z[way.i] - p.z)) < NEAR; way.i++) {
        const to = way.i + 1;
        if (d > AT && !sees(pack, p.x, p.z, way.x[to] ?? q.x, way.z[to] ?? q.z, (way.near[to] ?? CLEAR.open) - GIVES)) break; // (come to, but not yet round it)
      }
      way.room = way.near[way.i] ?? CLEAR.open;
      if (way.i >= n) { out.x = q.x; out.z = q.z; return hypot2(q.x - p.x, q.z - p.z); }
      out.x = way.x[way.i]; out.z = way.z[way.i];
      if (solid.length > 0) way.room = Math.min(way.room, offAll(out.x, out.z, true) - 0.3); // (no more than there is where he goes: what he keeps off would hold him short of it)
      return toGo(way, p, q);
    },
  };
}
