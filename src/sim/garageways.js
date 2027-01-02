// How the Garage's vehicles drive from where they are parked to their posts before the wall, and home again (the ground war's design, §13d): out of
// its doors, off its lift or down its ramp, over the yard, out by the west gate and round outside the wall by the north. All of it is laid when it is
// asked for, as poses a tenth of a second apart, so that a frame only looks one up. Pure: nothing here knows a fight; who asks says who goes and
// against which side. render/base/driving.js drives the drawn ones by it at peace, garagefight.js the ones that fight, and tests/garageways.test.js holds it to what is drawn.
import { LANDINGS, LEVEL, WALL, gateAt, gateYaw, topAt } from '../gen/baseplan.js';
import { FLOORS, GARAGE, GARAGE_GATE, HALL, LANDING, PAVED, RAMP, UPPER_LANE, garageAt, garagePlaces, garageStands, hallEnd, liftAt, padAt, rampAt } from '../gen/garageplan.js';
import { SMALLER } from './smallforce.js';

/** Units a second in the building, on its ramp, over the yard and outside the wall; radians a second where one turns on the spot; how fast they gather way and stop, and how hard they are thrown outward in a bend at most (units a second squared); and s the lift, and the gate's doors, take to move. */
export const DRIVE = Object.freeze({ inside: 7, ramp: 9, yard: 14, road: 28, turn: 1.4, gathers: 6, stops: 7, bends: 20, lift: 3, gate: 2.5 });
/** How far a leaf of the gate stands from as it is drawn, half open (units, outward): shut, and open. */
export const LEAF = Object.freeze({ shut: -4.5, open: 8.4 });
/** What each takes up as it drives, folded: half its width, how far it reaches before and behind its middle, the circles its nose and its tail turn in, and a barrel before it; both navies' (tests/garageways.test.js holds them to what is drawn). */
const LIGHT = [6.45, 10.45, 9.85, 10.45, 10.45, 0], sized = (body) => Object.freeze(body.map((v) => v * SMALLER)); // (as built, here)
const BODY = Object.freeze({ light: sized(LIGHT), tank: sized([...LIGHT.slice(0, 5), 12.95]), heavy: sized([9.05, 16.3, 13.75, 17.35, 15.45, 0]) });
const HEAVY = new Set(['shield', 'arcgun', 'greatrockets']);
export const bodyOf = (id) => BODY[HEAVY.has(id) ? 'heavy' : id === 'tank' ? 'tank' : 'light'];
const BORE = 0.4; // half a barrel's thickness
const DT = 0.1, STEP = 0.5, PIECE = 40; // s between two poses kept, units between two points a way is laid by, and how many poses are laid at a time

// ---------- the ground they drive on ----------

const GC = Math.cos(GARAGE.yaw), GS = Math.sin(GARAGE.yaw), BASE = LEVEL + 0.3; // (the Garage's own ground lies so high)
const [GATE_X, GATE_Z] = gateAt(GARAGE_GATE.side), GATE_YAW = gateYaw(GARAGE_GATE.side), GO = [Math.sin(GATE_YAW), Math.cos(GATE_YAW)]; // the gate, and the way out through it
const mix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
/** How far out through the gate (x, z) is, and how far beside its middle. */
export const throughGate = (x, z) => [(x - GATE_X) * GO[0] + (z - GATE_Z) * GO[1], (x - GATE_X) * GO[1] - (z - GATE_Z) * GO[0]];
/** How high the floor is at (x, z) of the plateau for who drives by the Garage at `level`: `high`, by its upper floor and its ramp. The lift is down. */
export function floorAt(level, x, z, high = false) {
  const dx = x - GARAGE.x, dz = z - GARAGE.z, u = dx * GC - dz * GS, v = dx * GS + dz * GC;
  let y = topAt(x, z);
  if (high && v < RAMP.foot + 3 && v > HALL.back - 10 && u > RAMP.x - RAMP.half - 2 && u < hallEnd(level) + 3) return v > RAMP.foot ? mix(BASE + rampAt(RAMP.foot), y, (v - RAMP.foot) / 3) : BASE + (u > HALL.x - HALL.side - 2 ? FLOORS[1] : rampAt(v));
  const [out, by] = throughGate(x, z);
  if (Math.abs(by) < 17) y = Math.max(y, mix(LEVEL + 0.7, y, Math.max(-19 - out, out - 20) / 4));
  const x1 = hallEnd(level), lift = liftAt(level), pad = padAt(level);
  if (u < HALL.x - HALL.side - 6 || u > pad.x + 12 || v < HALL.back || v > 32) return y;
  if (u > HALL.x - 3 && u < x1 + 3 && v < HALL.front + 6) return BASE + mix(FLOORS[0], PAVED, (v - HALL.front - 1) / 5);
  const ring = (c, up) => mix(BASE + up, y, (Math.hypot(u - c.x, v - c.z) - c.r - 0.6) / 3);
  const paved = mix(BASE + PAVED, y, Math.max(v - HALL.front - 16.5, u - pad.x + 2, HALL.x - 4 - u) / 3);
  return Math.max(paved, ring(lift, lift.down), ring(pad, 0.55));
}
const PARTS = [-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1], ACROSS = [-1, 0, 1];
/** How a body (BODY) rests at (x, z), its nose toward `yaw`, on the upper floor and its ramp if `high`: written to `out` as `{ y, pitch (its nose up), roll (its left up) }`. */
function rests(level, x, z, yaw, [half, front, back], high, out) {
  const long = Math.min(front, back) * 0.9, wide = half * 0.95, s = Math.sin(yaw), c = Math.cos(yaw), at = (d, b = 0) => floorAt(level, x + s * d + c * b, z + c * d - s * b, high);
  const lean = (at(long) - at(-long)) / (2 * long), tip = high ? 0 : (at(0, wide) - at(0, -wide)) / (2 * wide);
  let y = -Infinity;
  for (const k of PARTS) for (const b of ACROSS) y = Math.max(y, at(k * long, b * wide) - lean * k * long - tip * b * wide);
  out.y = y; out.pitch = Math.atan(lean); out.roll = Math.atan(tip);
  return out;
}

// ---------- laying a way ----------

/** The line through `points` ([x, z, r (how round the corner there is), v (how fast up to it)]) as points STEP apart: `[{ x, z, yaw, v }]`, backwards along it where `back`. */
function lined(points, back) {
  const out = [], turn = back ? Math.PI : 0;
  const line = (ax, az, bx, bz, v) => { const long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(long / STEP)), yaw = Math.atan2(bx - ax, bz - az) + turn; if (long > 1e-6) for (let k = 0; k <= n; k++) out.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, yaw, v }); };
  let [px, pz] = points[0];
  for (let i = 1; i < points.length; i++) {
    const [x, z, r = 0, v] = points[i], next = points[i + 1], a = Math.atan2(x - points[i - 1][0], z - points[i - 1][1]);
    if (!next || !r) { line(px, pz, x, z, v); [px, pz] = [x, z]; continue; }
    const b = Math.atan2(next[0] - x, next[1] - z), by = Math.atan2(Math.sin(b - a), Math.cos(b - a)), most = 0.48 * Math.min(Math.hypot(x - points[i - 1][0], z - points[i - 1][1]), Math.hypot(next[0] - x, next[1] - z));
    const off = Math.min(most, r * Math.tan(Math.abs(by) / 2)), round = off / Math.tan(Math.abs(by) / 2), n = Math.max(1, Math.ceil((round * Math.abs(by)) / STEP));
    line(px, pz, x - Math.sin(a) * off, z - Math.cos(a) * off, v);
    [px, pz] = [x - Math.sin(a) * off, z - Math.cos(a) * off];
    const slow = Math.min(v, DRIVE.turn * round, Math.sqrt(DRIVE.bends * round)); // (no faster round it than it can turn, and hold the ground)
    for (let k = 1; k <= n; k++) { const m = a + (by * (k - 0.5)) / n; px += Math.sin(m) * (2 * round * Math.sin(Math.abs(by) / (2 * n))); pz += Math.cos(m) * (2 * round * Math.sin(Math.abs(by) / (2 * n))); out.push({ x: px, z: pz, yaw: a + (by * k) / n + turn, v: slow }); }
  }
  return out;
}
const NAMES = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'far', 'lift'], FIELDS = NAMES.length; // of a pose kept: its place, its yaw, pitch and roll, how far it has gone (its treads and fans), what it backed taken off, and the lift's height (1 up)
/**
 * A way laid from `legs`, each `{ turn: yaw }`, `{ drive: points, back, high }` or `{ lift: to }` (the lift under it goes there), from pose `{ x, z, yaw, lift }`, for `body`: `{ lasts (s), at(t, out), gate: [from, to] (s it wants
 * the gate open for it), poses }`. `at` writes `{ x, y, z, yaw, pitch, roll, far, lift, going }`. It stops now and then on the way, as all of the longer work here does, for a fight to go on with a step later (see `atOnce`).
 */
function* lay(level, from, legs, body, shut = null) {
  const at = [], rest = {}; // the way as `{ t, x, z, yaw, far, lift, high, rides }`
  let t = 0, far = 0, { x, z, yaw, lift = 1 } = from, high = Boolean(legs.find((l) => l.drive)?.high);
  const put = (more = {}) => at.push({ t, x, z, yaw, far, lift, high, ...more });
  put({ rides: from.rides });
  for (const leg of legs) {
    if (leg.high !== undefined) high = leg.high;
    if (leg.lift !== undefined) { const was = lift, n = Math.ceil(DRIVE.lift / DT); for (let k = 1; k <= n; k++) { const u = k / n; lift = was + (leg.lift - was) * u * u * (3 - 2 * u); t += DRIVE.lift / n; put({ rides: true }); } }
    else if (leg.turn !== undefined) {
      const by = Math.atan2(Math.sin(leg.turn - yaw), Math.cos(leg.turn - yaw)), was = yaw, takes = (1.5 * Math.abs(by)) / DRIVE.turn, n = Math.ceil(takes / DT), gone = far;
      for (let k = 1; k <= n; k++) { const u = k / n, s = u * u * (3 - 2 * u); yaw = was + by * s; far = gone + Math.abs(by) * s * body[0] * 0.5; t += takes / n; put(); }
    } else {
      const line = lined([[x, z], ...leg.drive], leg.back), fast = line.map((p) => p.v);
      fast[0] = fast[line.length - 1] = 0;
      const gap = (i) => Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z);
      for (let i = 1; i < line.length; i++) fast[i] = Math.min(fast[i], Math.sqrt(fast[i - 1] ** 2 + 2 * DRIVE.gathers * gap(i)));
      for (let i = line.length - 2; i >= 0; i--) fast[i] = Math.min(fast[i], Math.sqrt(fast[i + 1] ** 2 + 2 * DRIVE.stops * gap(i + 1)));
      for (let i = 1; i < line.length; i++) {
        const d = gap(i);
        if (d < 1e-6) continue;
        t += (2 * d) / Math.max(0.4, fast[i] + fast[i - 1]); far += leg.back ? -d : d;
        ({ x, z, yaw } = line[i]);
        put();
      }
    }
  }
  if (shut) for (const p of at) if (p.far > shut) p.lift = Math.min(1, (p.t - at.find((q) => q.far > shut).t) / DRIVE.lift); // (up again behind who has driven off it)
  const lasts = t, n = Math.ceil(lasts / DT) + 1, poses = new Float32Array((n + 1) * FIELDS), gate = [Infinity, -Infinity];
  let k = 0, last = at[0].yaw;
  yield;
  for (let i = 0; i <= n; i++) {
    if (i % PIECE === PIECE - 1) yield;
    const now = Math.min(lasts, i * DT);
    while (k < at.length - 2 && at[k + 1].t <= now) k++;
    const a = at[k], b = at[Math.min(k + 1, at.length - 1)], u = b.t > a.t ? Math.min(1, Math.max(0, (now - a.t) / (b.t - a.t))) : 1, px = mix(a.x, b.x, u), pz = mix(a.z, b.z, u);
    last += Math.atan2(Math.sin(a.yaw - last), Math.cos(a.yaw - last));
    last += Math.atan2(Math.sin(b.yaw - last), Math.cos(b.yaw - last)) * u;
    const up = mix(a.lift, b.lift, u);
    if (a.rides) { const l = liftAt(level), low = BASE + l.down, tall = BASE + HALL.floor + l.up; Object.assign(rest, { y: low + (tall - low) * up, pitch: 0, roll: 0 }); }
    else rests(level, px, pz, last, body, a.high, rest);
    poses.set([px, rest.y, pz, last, rest.pitch, rest.roll, mix(a.far, b.far, u), up], i * FIELDS);
    const [out, by] = throughGate(px, pz);
    if (Math.abs(by) < 30 && Math.abs(out) < 46) { gate[0] = Math.min(gate[0], now); gate[1] = Math.max(gate[1], now); }
  }
  return {
    lasts, gate, poses,
    at(time, out) {
      const w = Math.min(n, Math.max(0, time / DT)), i = Math.min(n - 1, Math.floor(w)) * FIELDS, u = w - i / FIELDS;
      for (let j = 0; j < FIELDS; j++) out[NAMES[j]] = poses[i + j] + (poses[i + j + FIELDS] - poses[i + j]) * u;
      out.going = time > 0 && time < lasts;
      return out;
    },
  };
}

// ---------- the ways ----------

const { inside, ramp, yard, road } = DRIVE;
/** Points [u, v, r, speed] of the Garage's frame on the plateau. */
const here = (points) => points.map(([u, v, r = 0, s = yard]) => [...garageAt([u, v]), r, s]);
/** A point `out` through the gate's middle. */
const gateBy = (out, r, v) => [GATE_X + GO[0] * out, GATE_Z + GO[1] * out, r, v];
/** The line they pass along before the doors, between the ramp's foot and the gun's stand over the way from it: how far out it is at `u` along the front; the narrowest of it, `NARROW`; round to the yard at `AROUND`, and from it at `BACK`; and to the gate. */
const front = (u) => (u > 4 ? Math.max(21.6, 24.7 - 0.2 * Math.max(0, u - 19)) : 34.6 - 0.38 * (u + 23.4)), NARROW = [-23.4, front(-23.4), 30], AROUND = [-43.5, front(-43.5), 10], BACK = [-47, front(-47) - 2, 10], TO_GATE = [[-63.5, 16, 16]];
const OPEN = [-61.5, 18.6]; // where there is room in the yard to turn right round, on that way
/** The legs from the stand `s` (garageStands) to TO_GATE, `out`, and from there `home` into it, for a light or a `heavy` one. */
function byDoor(s, heavy) {
  const [x, , z] = s.at, turned = GARAGE.yaw + s.turn, west = GARAGE.yaw - Math.PI / 2;
  if (s.on === 'upper') {
    const lean = Math.atan2(LANDING.x + 15, LANDING.z - UPPER_LANE), first = x > -14, end = [LANDING.x, LANDING.z, 0, inside], to = first ? [[-15, UPPER_LANE, 9, inside], end] : [end], high = true;
    return {
      out: [{ drive: here([[x, UPPER_LANE, 0, inside]]), high, back: z > UPPER_LANE }, { turn: first ? west : GARAGE.yaw + lean }, { drive: here(to) }, { turn: GARAGE.yaw }, { drive: here([[RAMP.x, RAMP.foot, 0, ramp], [RAMP.x, 41, 7.4], [-49.6, 41, 7.4], ...TO_GATE]) }],
      // Home, it turns on the landing with its tail to the door and goes in backwards: its gun would reach into whoever stands beside it.
      home: [{ drive: here([...TO_GATE, [-50, 43, 7.4], [RAMP.x, 43, 7.4], [RAMP.x, RAMP.foot, 0], [LANDING.x, LANDING.z, 0, ramp]]), high }, { turn: GARAGE.yaw + lean }, { drive: here([...(first ? [[-15, UPPER_LANE, 9, inside]] : []), [x, UPPER_LANE, 0, inside]]), back: true }, { turn: GARAGE.yaw }, { drive: here([[x, z, 0, inside]]), back: z < UPPER_LANE }],
    };
  }
  if (s.on === 'apron') { // it looks to the gate, and home it comes in as it went
    const way = [[x - 9, front(x - 9), 10], AROUND, ...TO_GATE];
    return { out: [{ turn: headed([x, z], way[0]) }, { drive: here(way) }], home: [...backwards([way[0], [x, z]]), { turn: turned }] };
  }
  // Out of a bay or off the lift or the pad: straight on till it is clear of the door, and round; home along the front, past its place, and in backwards, but for a heavy one, which has no room there.
  const by = x > 10 ? [[4, front(4), 14]] : [], next = by[0] ?? AROUND, wide = s.on === 'bay' && x < 0 && x > -10, bend = wide ? 12 : s.on === 'bay' ? 10 : 11, past = [x + 15, front(x + 15)], turn = [x, front(x) + (wide ? -3 : s.on === 'lift' ? -1.9 : s.on === 'pad' ? 1 : 0), bend, inside], tight = s.on === 'bay' && x > 10;
  const out = tight ? [{ drive: here([[x, 24, 0, inside]]) }, { turn: headed([x, 24], next) }, { drive: here([...by, AROUND, ...TO_GATE]) }] : [{ drive: here([turn, ...by, ...(wide ? [NARROW] : []), AROUND, ...TO_GATE]) }];
  const down = s.on === 'lift' ? [{ lift: 1 }] : [];
  if (heavy) return { out: [...(s.on === 'lift' ? [{ lift: 0 }] : []), { turn: GARAGE.yaw }, ...out], home: [...backwards([...(wide ? [NARROW] : by), turn, [x, z]]), { turn: turned }, ...down] };
  return {
    out: [...(s.on === 'lift' ? [{ lift: 0 }] : []), ...(s.turn ? [{ turn: GARAGE.yaw }] : []), ...out],
    home: [{ drive: here([...TO_GATE, BACK, ...(past[0] > 4 ? [[4, front(4), 14]] : []), past]) }, { drive: here([tight ? [x, front(x), 4.5, inside] : s.on === 'lift' ? [x, 22.4, 7, inside] : turn, [x, z, 0, inside]]), back: true }, ...(s.turn ? [{ turn: turned }] : []), ...down],
  };
}
/** Home from the gate into a place with no room to turn before it: round in the open yard, and in as it came out, backwards, by `points`. */
const backwards = (points) => [{ drive: here([OPEN]) }, { turn: headed(OPEN, AROUND) + Math.PI }, { drive: here([AROUND, ...points]).map(([a, b, r]) => [a, b, r, inside]), back: true }];
/** The heading on the plateau from [u, v] to [p, q, …] of the Garage's frame. */
const headed = ([u, v], [p, q]) => GARAGE.yaw + Math.atan2(p - u, q - v);

// ---------- outside the wall ----------

const RING = 36; // units off the wall's line they go round it at: past its bastions' feet, short of the guns outside it
/** The road round the wall from before the west gate, by the north, to its far side: its corners. */
const ROUND = (() => {
  const facing = (i) => { const yaw = gateYaw(i); return [Math.sin(yaw), Math.cos(yaw)]; }, out = [gateBy(RING)];
  for (let i = GARAGE_GATE.side; i > 1; i--) { const [n, m] = [facing(i), facing(i - 1)], by = RING / (1 + n[0] * m[0] + n[1] * m[1]); out.push([WALL[i][0] + (n[0] + m[0]) * by, WALL[i][1] + (n[1] + m[1]) * by]); }
  return out.map(([x, z]) => Object.freeze([x, z]));
})();
/** The point `s` units on along it, `off` the wall's line, and the way it looks from the wall there. */
function roundAt(s, off = RING) {
  let i = 0, left = s;
  for (;; i++) { const long = Math.hypot(ROUND[i + 1][0] - ROUND[i][0], ROUND[i + 1][1] - ROUND[i][1]); if (left <= long || i === ROUND.length - 2) break; left -= long; }
  const yaw = gateYaw(GARAGE_GATE.side - i), [[ax, az], [bx, bz]] = [ROUND[i], ROUND[i + 1]], long = Math.hypot(bx - ax, bz - az), more = off - RING;
  return { i, x: ax + ((bx - ax) * left) / long + Math.sin(yaw) * more, z: az + ((bz - az) * left) / long + Math.cos(yaw) * more, yaw };
}
/** Before each landing ground, the places a vehicle may leave that road and drive straight out from the wall to its post, the nearest to a lane of theirs first: `[how far on along it, how far off the wall there is room]`; beside the lanes the enemy drives, on none of them, and clear of the guns out there. */
export const COLUMNS = Object.freeze({
  west: [[57, 122], [79, 122], [139, 122], [161, 122], [183, 122], [205, 122]],
  'north-west': [[341, 122], [363, 122], [385, 122], [139, 122], [79, 122], [57, 122]],
  north: [[598, 102], [477, 86], [325, 98], [303, 122], [776, 122], [281, 122]],
  'north-east': [[922, 122], [664, 122], [642, 122], [944, 122], [966, 122], [988, 122]],
  east: [[957, 54], [838, 122], [816, 122], [794, 122], [772, 122], [750, 122]],
});
/** How far off the wall's line each kind stands at its post: most of them before the rest, a flak tank behind them, a siege gun by the wall; how much further back each column is, so that they never stand in one row; and how far round from straight out one turns there, toward where the enemy lands, at most (radians). */
const DEPTH = Object.freeze({ flaktank: 84, siegegun: 60 }), AHEAD = 112, BACK_BY = [0, 13, 5, 17, 9, 2], TOWARD = 0.2;
/** The post of `id`, the `k`th (from 0) to go against the side `side`: `{ x, z, yaw, out (straight out from the wall), s (how far round it), off }`. */
export function postFor(side, k, id) {
  const [s, most] = COLUMNS[side][k], off = Math.min(DEPTH[id] ?? AHEAD, most - 10) - (id in DEPTH ? 0 : BACK_BY[k]), { x, z, yaw } = roundAt(s, off), to = LANDINGS.find((l) => l.id === side);
  const by = Math.atan2(to.x - x, to.z - z) - yaw;
  return { x, z, yaw: yaw + Math.min(TOWARD, Math.max(-TOWARD, Math.atan2(Math.sin(by), Math.cos(by)))), out: yaw, s, off };
}
const YARD = [...here([NARROW, AROUND, ...TO_GATE]), gateBy(0)].map(([x, z]) => [x, z]), OUT = Object.freeze([...ROUND, ...Object.values(COLUMNS).flat().flatMap(([s, most]) => { const a = roundAt(s), b = roundAt(s, most); return [[a.x, a.z, true], [b.x, b.z]]; })]);
const ROUND_AT = garageAt(OPEN);
/** How far (x, z) is from any way they drive in the open, and off the wider room where a heavy one turns right round: what grows there leaves it free. */
export const offRoads = (x, z) => [YARD, OUT].reduce((least, way) => way.reduce((d, [bx, bz, begins], i) => {
  if (!i || begins) return d;
  const [ax, az] = way[i - 1], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
  return Math.min(d, Math.hypot(x - ax - t * ex, z - az - t * ez));
}, least), Math.hypot(x - ROUND_AT[0], z - ROUND_AT[1]) - 8);
/** The corners of the road round from the gate up to `s`, there and on by `more`. */
const roadTo = (s) => { const { i } = roundAt(s); return ROUND.slice(1, i + 1).map(([x, z]) => [x, z, 26, road]); };

/** What `steps`, one of the generators here, comes to, all of it now. */
export function atOnce(steps) { for (;;) { const { done, value } = steps.next(); if (done) return value; } }
/** The way out of stand `stand` (garagePlaces) of the Garage at `level` to `post`, for vehicle `id`; and home from there. Each is laid piece by piece. */
export function* wayOut(level, stand, post, id) {
  const { out } = byDoor(stand, HEAVY.has(id)), legs = out.map((l) => ({ ...l })), last = legs.at(-1), [x, , z] = stand.at, [px, pz] = garageAt([x, z]), foot = roundAt(post.s);
  last.drive = [...last.drive, gateBy(-6, 0, yard), gateBy(22, 0, yard), [...ROUND[0], 15, road], ...roadTo(post.s), [foot.x, foot.z, 14, road], [post.x, post.z, 0, road]];
  legs.push({ turn: post.yaw });
  return yield* lay(level, { x: px, z: pz, yaw: GARAGE.yaw + stand.turn, rides: stand.on === 'lift' }, legs, bodyOf(id), stand.on === 'lift' ? 34 : null);
}
/** It backs off its post onto the road round the wall, its nose the way home, and goes in by the gate. */
export function* wayHome(level, stand, post, id) {
  const { home } = byDoor(stand, HEAVY.has(id)), legs = home.map((l) => ({ ...l })), first = legs[0], foot = roundAt(post.s), past = roundAt(post.s + 24);
  first.drive = [...roadTo(post.s).toReversed(), [...ROUND[0], 15, road], gateBy(22, 0, yard), gateBy(-6, 0, yard), ...first.drive];
  return yield* lay(level, { x: post.x, z: post.z, yaw: post.yaw, lift: stand.on === 'lift' ? 0 : 1 }, [{ turn: post.out }, { drive: [[foot.x, foot.z, 14, yard], [past.x, past.z, 0, inside]], back: true }, ...legs], bodyOf(id));
}

/** From post `from` to post `to`, for another side of the base: back onto the road round the wall, along it, and out again. */
export function* wayAlong(level, from, to, id) {
  const on = to.s >= from.s, foot = roundAt(from.s), past = roundAt(from.s + (on ? -24 : 24)), end = roundAt(to.s), corners = ROUND.slice(1 + (on ? foot.i : end.i), 1 + (on ? end.i : foot.i)).map(([x, z]) => [x, z, 26, road]);
  return yield* lay(level, from, [
    { turn: from.out }, { drive: [[foot.x, foot.z, 14, yard], [past.x, past.z, 0, inside]], back: true }, { drive: [...(on ? corners : corners.toReversed()), [end.x, end.z, 14, road], [to.x, to.z, 0, road]] }, { turn: to.yaw },
  ], bodyOf(id));
}

// ---------- who goes when ----------

const _a = {}, _b = {};
/** How far body `[half, front, back, nose, tail, barrel]` at yaw `yaw` reaches toward (nx, nz) from its middle. */
function reach([half, front, back, nose, tail, barrel], yaw, nx, nz) {
  const s = Math.sin(yaw), c = Math.cos(yaw), along = nx * s + nz * c, wide = half * Math.abs(nx * c - nz * s);
  return along > 0 ? Math.max(Math.min(nose, wide + front * along), barrel * along + BORE) : Math.min(tail, wide - back * along);
}
/** Whether two bodies at poses `a` and `b` come within `gap` of each other, seen from above; two on different floors never do. */
export function touch(a, bodyA, b, bodyB, gap) {
  const dx = b.x - a.x, dz = b.z - a.z, far = Math.max(bodyA[3], bodyA[5]) + Math.max(bodyB[3], bodyB[5]) + 1 + gap;
  if (dx * dx + dz * dz > far * far || Math.abs(a.y - b.y) > 8) return false;
  for (const yaw of [a.yaw, b.yaw]) for (let k = 0; k < 4; k++) {
    const nx = Math.sin(yaw + (k * Math.PI) / 2), nz = Math.cos(yaw + (k * Math.PI) / 2);
    if (dx * nx + dz * nz > reach(bodyA, a.yaw, nx, nz) + reach(bodyB, b.yaw, -nx, -nz) + gap) return false;
  }
  return true;
}
const LOOK = 0.25, WAIT = 0.5, PATIENCE = 40, NEAR = 0.15, APART = 2.5; // s between two looks at whether two meet, and between two starts tried, and how long one waits before another is asked first; units one keeps off who stands, and off who drives
/** Whether `run`, leaving at `t`, meets `other`, who has its start already, at any time from `from` on. */
export function meets(run, t, other, from = 0) {
  const end = Math.max(t + run.way.lasts, other.leaves + other.way.lasts);
  for (let now = from; now <= end; now += LOOK) {
    run.way.at(now - t, _a); other.way.at(now - other.leaves, _b);
    if (touch(_a, run.body, _b, other.body, _a.going && _b.going ? APART : NEAR)) return true;
  }
  return false;
}
/** Whether `run` on its way strikes any of `others`, who have not left yet. */
const blocked = (run, others) => { for (let now = 0; now < run.way.lasts; now += LOOK) { run.way.at(now, _a); if (others.some((o) => touch(_a, run.body, o.way.at(0, _b), o.body, NEAR))) return true; } return false; };
/**
 * Gives each of `runs` (`{ way, body }`, those who may go first ahead) when it `leaves`, one after another as soon as it can without coming near any before it, the next always one whose way out nobody still standing is in; `stay`: those that stand
 * there all along; `sent(run, k)`, a generator, if given, sets a run's way for its being the `k`th to leave. Returns them in the order they leave. One nobody can let by does not go: `leaves` Infinity.
 * It stops after each piece of the work, as all that is laid here does, for a fight to go on with a step later (see `atOnce`).
 */
function* inTurn(runs, stay, sent = null) {
  const left = [...runs], gone = [];
  let from = 0;
  while (left.length) {
    let run = null, t = from;
    for (const r of left) {
      yield;
      if (blocked(r, [...left.filter((o) => o !== r), ...stay])) continue;
      if (sent) yield* sent(r, gone.length);
      for (t = from; t < from + PATIENCE && gone.some((g) => meets(r, t, g));) { t += WAIT; yield; }
      if (t < from + PATIENCE) { run = r; break; }
    }
    if (!run) { for (const r of left) r.leaves = Infinity; break; }
    left.splice(left.indexOf(run), 1);
    run.leaves = t; run.arrives = t + run.way.lasts;
    from = t + WAIT;
    gone.push(run);
  }
  return [...gone, ...left];
}
/** `runs` home in an order that leaves each its way in: the last is one that comes by all the others where they stand by then, and so back from there. */
function* homeOrder(runs, stay) {
  const left = [...runs], out = [], parked = (r) => ({ body: r.body, way: { at: (_, o) => r.way.at(r.way.lasts, o) } });
  while (left.length) {
    let last = left.length - 1;
    for (let k = last; k >= 0; k--) { yield; if (!blocked(left[k], [...left.filter((o) => o !== left[k]).map(parked), ...stay])) { last = k; break; } }
    out.unshift(...left.splice(last, 1));
  }
  return out;
}
/** The whole of a drive of `runs`: `{ runs, over (s, when the last is where it goes), at(i, t, out), lift(t) (1 up, as it stands before and after; for who comes home to it, it goes down as they set out), gate(t) (how far its leaves stand out: LEAF) }`, the gate `before` and `after`. */
function driven(runs, [before, after]) {
  const going = runs.filter((r) => r.leaves < Infinity), opens = Math.min(...going.map((r) => r.leaves + r.way.gate[0])) - DRIVE.gate / 2, shuts = Math.max(...going.map((r) => r.leaves + r.way.gate[1])), onLift = going.find((r) => r.on === 'lift');
  const ease = (u) => { const w = Math.min(1, Math.max(0, u)); return w * w * (3 - 2 * w); }, byIndex = new Map(runs.map((r) => [r.i, r]));
  return {
    runs, over: Math.max(0, ...going.map((r) => r.arrives)),
    /** Where vehicle `i` of those asked for is at `t`, written to `out` (see lay), `there` whether it has come where it goes; null for one that does not drive. */
    at(i, t, out) { const run = byIndex.get(i); if (!run) return null; run.way.at(t - run.leaves, out); out.there = t >= run.arrives; return out; },
    lift: (t) => (onLift ? Math.max(onLift.way.at(t - onLift.leaves, _a).lift, 1 - ease(t / DRIVE.lift)) : 1),
    gate: (t) => (going.length ? before + (LEAF.open - before) * ease((t - opens) / DRIVE.gate) + (after - LEAF.open) * ease((t - shuts) / DRIVE.gate) : before + (after - before) * ease(t / DRIVE.gate)),
  };
}
const RANK = Object.freeze({ apron: 0, bay: 1, lift: 2, pad: 3, upper: 4 });
/** Those of `vehicles` that go: with their stands. */
export function standing(level, vehicles) {
  const hurt = (v) => Boolean(v.broken) || (v.hull ?? 1) < 1, stands = garageStands(level, vehicles.map((v) => ({ heavy: HEAVY.has(v.id), hurt: hurt(v), ready: Boolean(v.ready) })));
  return vehicles.map((v, i) => ({ v, i, stand: stands[i], goes: Boolean(v.ready) && !v.broken })).filter(({ stand }) => stand);
}
/** How vehicle `id` stands parked on `stand` (garagePlaces) of the Garage at `level`: `{ x, y, z, yaw, pitch, roll }`, on the floor there as it lies, just as its way out begins. */
export function parkedAt(level, stand, id) {
  const [x, z] = garageAt([stand.at[0], stand.at[2]]), pose = { x, z, y: BASE + stand.at[1], yaw: GARAGE.yaw + stand.turn, pitch: 0, roll: 0 };
  return stand.on === 'lift' ? pose : rests(level, x, z, pose.yaw, bodyOf(id), stand.on === 'upper', pose);
}
const still = (level, { v, stand }) => { const pose = parkedAt(level, stand, v.id); return { body: bodyOf(v.id), way: { at: (_, out) => Object.assign(out, pose) } }; };
/**
 * The alarm: all of `vehicles` (a base's as the scene has them, sim/base.js: `{ id, ready, hull, broken }`) that stand ready in the Garage at `level` drive out against the side `side` (baseplan.js LANDINGS), one after
 * another, the first out to the post nearest where the enemy drives. See `driven`; each of `runs` is `{ i, id, on, post, way, leaves, arrives }`, in the order they leave. `rollingOut`: the same laid piece by piece.
 */
export const rollOut = (level, vehicles, side) => atOnce(rollingOut(level, vehicles, side));
export function* rollingOut(level, vehicles, side) {
  const all = standing(level, vehicles), go = all.filter((a) => a.goes).sort((a, b) => RANK[a.stand.on] - RANK[b.stand.on] || a.stand.at[0] - b.stand.at[0]);
  const runs = [];
  function* sent(run, k) { run.post = postFor(side, k, run.id); run.way = yield* wayOut(level, run.stand, run.post, run.id); return run; }
  for (const [k, { v, i, stand }] of go.entries()) runs.push(yield* sent({ i, id: v.id, on: stand.on, stand, body: bodyOf(v.id) }, k));
  return driven(yield* inTurn(runs, all.filter((a) => !a.goes).map((a) => still(level, a)), sent), [0, LEAF.shut]);
}
/**
 * After it: those of `vehicles` (as it has left them) that live and drove `out` (rollOut's) come home and park where they stand in peace, the hurt by the lift. `kept`: a Map of those that stand in the Garage already, by their
 * place in the line, each on the stand it has now; whoever would park there takes that one's own, if it may, and else stays out. One of `out` with no `post` is on its way there yet, or lost.
 */
export const rollHome = (level, vehicles, out, kept) => atOnce(rollingHome(level, vehicles, out, kept));
export function* rollingHome(level, vehicles, out, kept = new Map()) {
  const all = standing(level, vehicles), posts = new Map(out.runs.map((r) => [r.i, r.post])), same = (a, b) => a.on === b.on && a.at[0] === b.at[0];
  for (const [i, stand] of kept) {
    const own = all.find((a) => a.i === i), there = all.find((a) => a !== own && !kept.has(a.i) && same(a.stand, stand));
    if (there) { if (own && HEAVY.has(own.v.id) === HEAVY.has(there.v.id)) there.stand = own.stand; else posts.delete(there.i), all.splice(all.indexOf(there), 1); }
    if (own) own.stand = stand;
  }
  const goes = all.filter((a) => a.goes && posts.get(a.i)), go = goes.sort((a, b) => RANK[b.stand.on] - RANK[a.stand.on] || b.stand.at[0] - a.stand.at[0]), runs = [];
  for (const { v, i, stand } of go) { runs.push({ i, id: v.id, on: stand.on, stand, post: posts.get(i), body: bodyOf(v.id), way: yield* wayHome(level, stand, posts.get(i), v.id) }); }
  const stay = all.filter((a) => !posts.has(a.i)).map((a) => still(level, a));
  return driven(yield* inTurn(yield* homeOrder(runs, stay), stay), [LEAF.shut, 0]);
}
/** Where one that comes home in a fight is mended, and drives out from again: the lift, then the pad beside it for a light one, then the stand `own` that it left. */
export function mendingStands(level, id, own) {
  const { heavy, light } = garagePlaces(level);
  return HEAVY.has(id) ? [heavy.at(-1), own] : [light.at(-2), light.at(-1), own];
}
/** How vehicle `id` stands at post `post`: as parkedAt. */
export function postedAt(level, post, id) {
  const { x, z, yaw } = post;
  return rests(level, x, z, yaw, bodyOf(id), false, { x, z, yaw });
}
/** …and `by` units nearer the wall than that, on the same line. */
export const backOff = (level, post, id, by, out) => rests(level, out.x = post.x - Math.sin(post.out) * by, out.z = post.z - Math.cos(post.out) * by, out.yaw, bodyOf(id), false, out);
