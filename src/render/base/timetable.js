// The timetable of what flies and drives about Cairn at peace: each craft goes from one place to another for a reason, comes down, waits and
// goes on elsewhere, all of it laid once for a round of ROUND keys. No two are let near each other: who would meet leaves later. What goes
// where is traffic.js's.
import * as THREE from 'three';
import { KEYS, ease } from './movers.js';
import { TAU } from './soup.js';

/** Rows of the picture (movers.js) a craft takes, the keys in them, the seconds from one to the next. */
export const ROWS = 4, ROUND = KEYS * ROWS, BEAT = 0.75;
const STEP = 9, FINE = 3, LIFT = 7, TURN = 9, OFF = 4, SHARP = 1, STRAIGHT = 95; // units between two points of a way as it is laid and as it is flown, straight up first, keys it turns in, once it is this many off the ground, the most it turns in two points of a way, how far it flies straight off a runway and on to it
const between = (a, b, v) => Math.min(b, Math.max(a, v)), swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The line on the map from `a` to `b` by `via`, bent round `discs` [x, z, r]. */
function bent(a, b, via, discs) {
  const line = new THREE.CatmullRomCurve3([a, ...via, b].map((p) => new THREE.Vector3(p[0], 0, p.at(-1))), false, 'centripetal'), n = Math.max(2, Math.round(line.getLength() / STEP));
  const from = line.getSpacedPoints(n).map(({ x, z }) => [x, z]), out = from.map((p) => [...p]), met = [];
  for (const [x, z, r] of discs) {
    if (Math.min(Math.hypot(a[0] - x, a.at(-1) - z), Math.hypot(b[0] - x, b.at(-1) - z)) < r) continue; // it starts or ends there
    let near = 0;
    from.forEach((p, i) => { if (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(from[near][0] - x, from[near][1] - z)) near = i; });
    if (Math.hypot(from[near][0] - x, from[near][1] - z) > r) continue;
    const [p, q] = [from[Math.max(0, near - 1)], from[Math.min(n, near + 1)]], long = Math.hypot(q[0] - p[0], q[1] - p[1]), side = [(q[1] - p[1]) / long, (p[0] - q[0]) / long], e = (from[near][0] - x) * side[0] + (from[near][1] - z) * side[1] < 0 ? -1 : 1;
    met.push([x, z, r, side[0] * e * r * 0.3, side[1] * e * r * 0.3]);
  }
  if (!met.length) return from;
  const calm = () => { const was = out.map((p) => [...p]); for (let i = 1; i < n; i++) for (const j of [0, 1]) out[i][j] = from[i][j] + (was[i - 1][j] - from[i - 1][j] + was[i + 1][j] - from[i + 1][j]) / 2; };
  for (let k = 0; k < 160; k++) { // the bend spreads both ways along the line until it is a gentle one
    calm();
    for (const [x, z, r, p, q] of met) for (let i = 1; i < n; i++) {
      const [u, v] = [out[i][0] - x, out[i][1] - z];
      if (Math.hypot(u, v) >= r) continue;
      const d = Math.hypot(u + p, v + q);
      out[i] = [x + ((u + p) / d) * r, z + ((v + q) / d) * r];
    }
  }
  for (let k = 0; k < 8; k++) { const was = out.map((p) => [...p]); for (let i = 1; i < n; i++) for (const j of [0, 1]) out[i][j] = (was[i - 1][j] + 2 * was[i][j] + was[i + 1][j]) / 4; } // and no kink left where two pushed
  return evenly(out);
}
/** `line` again with its points STEP apart: a bend had spread them. */
function evenly(line) {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const n = Math.max(2, Math.round(far.at(-1) / STEP));
  let i = 0;
  return Array.from({ length: n + 1 }, (_, k) => { const d = (k / n) * far.at(-1); while (i < line.length - 2 && far[i + 1] < d) i++; const f = (d - far[i]) / (far[i + 1] - far[i] || 1); return [0, 1].map((j) => line[i][j] + (line[i + 1][j] - line[i][j]) * f); });
}
/** Whether a pilot would fly `line`: no sharp turn in it, and nowhere `barred(x, z)`. */
const flies = (line, barred) => line.every(([x, z], i) => {
  if (barred(x, z)) return false;
  if (i < 2 || i > line.length - 3) return true;
  const [p, q] = [line[i - 2], line[i + 2]];
  return Math.abs(swing(Math.atan2(q[0] - x, q[1] - z) - Math.atan2(x - p[0], z - p[1]))) < SHARP;
});
/** Each point of `y` no lower than a slope of `steep` down from any other allows. */
function eased(y, steep) {
  const out = [...y];
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] - steep * STEP);
  for (let i = out.length - 2; i >= 0; i--) out[i] = Math.max(out[i], out[i + 1] - steep * STEP);
  return out;
}
/** Every `FINE` units of the line through `points`, its corners rounded, less so near its ends: it goes straight up and down there. */
function smoothed(points, wide) {
  const fine = [points[0]];
  for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / FINE)); for (let k = 1; k <= n; k++) fine.push(a.map((v, j) => v + ((b[j] - v) * k) / n)); }
  let out = fine;
  for (let turn = 0; turn < 2; turn++) out = out.map((_, i) => { const w = Math.floor(Math.min(wide, i * 0.4, (out.length - 1 - i) * 0.4)), sum = [0, 0, 0]; for (let k = -w; k <= w; k++) for (let j = 0; j < 3; j++) sum[j] += out[i + k][j]; return sum.map((v) => v / (2 * w + 1)); });
  return out;
}
/**
 * A way from place `a` to `b`, a key every BEAT: { at, yaw, pitch, roll, size } each. A place: { at }, and `yaw`: how it stands there, either way about; `run` and `landed`: how far it rolls there along `yaw`
 * before it lifts, and once it is down; `gone`: no place but where it is out of sight, coming down from there or climbing to it. `high`: how high it is flown, `over(x, z)` the least it may be there; it goes round the `domes` where that is a way to fly, with no sharp turn and nowhere `barred(x, z)`, else over them, and always round the `tower`; `fast` units a second, `slope` its climb; `ground(x, z)`, for what drives, the height of its road instead.
 */
export function wayFrom(a, b, { fast, slope = 0.5, high, via = [], over, domes = [], tower, barred, ground = null, soft = 5 }) {
  const ahead = ({ at: [x, y, z], yaw }, d) => [x + Math.sin(yaw) * d, y, z + Math.cos(yaw) * d], from = a.run ? ahead(a, a.run) : a.at, to = b.run ? ahead(b, -b.landed) : b.at;
  if (a.run) via = [ahead(a, a.run + STRAIGHT), ...via];
  if (b.run) via = [...via, ahead(b, -b.landed - 2 * STRAIGHT), ahead(b, -b.landed - STRAIGHT)];
  const flat = ground ? [a.at, ...via, b.at].map((p) => [p[0], p.at(-1)]) : [[...domes, tower], [tower]].map((discs) => bent(from, to, via, discs)).find((l, i) => i || flies(l, barred)), n = flat.length - 1;
  let line;
  if (ground) line = smoothed(flat.map(([x, z]) => [x, 0, z]), soft).map(([x, , z]) => [x, ground(x, z), z]);
  else {
    const long = n * STEP, sky = (i) => high + (a.gone ? (a.at[1] - high) * (1 - i / n) ** 2 : 0) + (b.gone ? (b.at[1] - high) * (i / n) ** 2 : 0);
    const climb = (o, d) => (o.gone ? Infinity : o.at[1] + (o.run ? 0 : LIFT) + d * slope), near = (o, d) => !o.gone && d < (o.run ? STRAIGHT : 5);
    const least = eased(flat.map(([x, z], i) => (near(a, i * STEP) || near(b, long - i * STEP) ? 0 : over(x, z))), 1.4);
    const rolls = (p, q) => { const all = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / STEP) || 1; return Array.from({ length: all }, (_, k) => p.map((c, j) => c + ((q[j] - c) * k) / all)); };
    line = smoothed([...(a.gone ? [] : rolls(a.at, from)), ...flat.map(([x, z], i) => [x, Math.max(Math.min(climb(a, i * STEP), climb(b, long - i * STEP), sky(i)), least[i]), z]), ...(b.gone ? [] : rolls(b.at, to).reverse())], soft);
  }
  // How fast it may go at each point: less where it turns, climbs or comes down, and no faster than it can brake.
  const m = line.length, gap = line.map((p, i) => (i ? Math.hypot(...p.map((v, k) => v - line[i - 1][k])) : 0)), pull = fast / 6;
  const way = line.map((_, i) => { const p = line[Math.max(0, i - 2)], q = line[Math.min(m - 1, i + 2)]; return Math.hypot(q[0] - p[0], q[2] - p[2]) > 1.5 ? Math.atan2(q[0] - p[0], q[2] - p[2]) : null; });
  let last = way.find((v) => v !== null) ?? 0;
  for (let i = 0; i < m; i++) { way[i] = last + swing((way[i] ?? last) - last); last = way[i]; }
  const v = line.map((_, i) => {
    const [p, q] = [Math.max(0, i - 2), Math.min(m - 1, i + 2)], run = Math.hypot(...line[q].map((c, k) => c - line[p][k])) || 1;
    return Math.min(fast, (3 + fast * 0.3) / Math.max(0.01, Math.abs(line[q][1] - line[p][1]) / run), Math.sqrt((pull * 1.7) / Math.max(1e-4, Math.abs(way[q] - way[p]) / run)));
  });
  if (!a.gone) v[0] = 0.8; if (!b.gone) v[m - 1] = 0.8;
  for (let i = 1; i < m; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * pull * gap[i]));
  for (let i = m - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * pull * gap[i + 1]));
  const when = [0];
  for (let i = 1; i < m; i++) when.push(when[i - 1] + (2 * gap[i]) / (v[i] + v[i - 1]));
  const keys = [], count = Math.ceil(when[m - 1] / BEAT);
  for (let k = 0, i = 0; k <= count; k++) {
    const t = (k / count) * when[m - 1];
    while (i < m - 2 && when[i + 1] < t) i++;
    const f = between(0, 1, (t - when[i]) / (when[i + 1] - when[i])), at = line[i].map((c, j) => c + (line[i + 1][j] - c) * f);
    keys.push({ at, yaw: way[i] + (way[i + 1] - way[i]) * f, pitch: 0, roll: 0, size: Math.min(1, a.gone ? Math.max(0, k - 1) / 4 : 1, b.gone ? Math.max(0, count - 1 - k) / 4 : 1) });
  }
  if (!ground) for (let k = 1; k < count; k++) {
    const [p, q] = [keys[k - 1], keys[k + 1]], go = Math.hypot(q.at[0] - p.at[0], q.at[2] - p.at[2]) / (2 * BEAT), rate = (q.yaw - p.yaw) / (2 * BEAT);
    keys[k].roll = between(-0.6, 0.6, (-go * rate) / 16);
    keys[k].pitch = between(-0.26, 0.26, -0.6 * Math.atan2(q.at[1] - p.at[1], 2 * BEAT * Math.max(go, fast * 0.4))) * Math.min(1, go / (fast * 0.5)); // (what climbs steeply does it on its fans, not on its tail)
    for (const { run, at } of [a, b]) if (run) { const up = ease((keys[k].at[1] - at[1] - 3) / 12); keys[k].roll *= up; keys[k].pitch *= up; } // level on the runway
  } else for (let k = 0; k <= count; k++) { const [p, q] = [keys[Math.max(0, k - 1)], keys[Math.min(count, k + 1)]]; keys[k].pitch = -Math.atan2(q.at[1] - p.at[1], Math.hypot(q.at[0] - p.at[0], q.at[2] - p.at[2]) || 1); }
  if (b.yaw !== undefined) { // set down in line with what stands or waits there
    const by = swing(2 * (b.yaw - keys[count].yaw)) / 2;
    for (let k = 0; k <= TURN + OFF; k++) { const key = keys[count - k]; if (key) key.yaw += by * (1 - ease((k - OFF) / TURN)); }
  }
  return keys;
}
/** From the way it stood to the way it goes, turned once it is `off` keys away. */
function turned(keys, yaw, off) {
  const by = swing(keys[0].yaw - yaw);
  return keys.map((k, i) => (i < TURN + off ? { ...k, yaw: k.yaw - by * (1 - ease((i - off) / TURN)), roll: k.roll * ease((i - off) / TURN) } : k));
}

/** Whether `craft` going from `p` to `q` as key `k` turns to the next stays clear of all in `sky`: of each by the room they take, a cart by its length or, by one that stands, its width. */
function clear(sky, craft, k, [px, py, pz], [qx, qy, qz]) {
  const u = k * 4, v = ((k + 1) % ROUND) * 4, still = px === qx && pz === qz;
  for (const { spots: s, room, drives } of sky) {
    if (!s[u + 3] && !s[v + 3]) continue;
    const wide = craft.drives && drives, max = wide ? 15.5 : craft.room + room + 9, dx = px - s[u], dz = pz - s[u + 2], ex = qx - s[v] - dx, ez = qz - s[v + 2] - dz;
    if (Math.abs(dx) > max + Math.abs(ex) || Math.abs(dz) > max + Math.abs(ez)) continue;
    const dy = py - s[u + 1], ey = qy - s[v + 1] - dy, ee = ex * ex + ey * ey + ez * ez, t = ee ? between(0, 1, -(dx * ex + dy * ey + dz * ez) / ee) : 0, least = wide && (still || (s[u] === s[v] && s[u + 2] === s[v + 2])) ? 6 : max;
    if ((dx + ex * t) ** 2 + (dy + ey * t) ** 2 + (dz + ez * t) ** 2 < least * least) return false;
  }
  return true;
}
/**
 * Lays `craft` ({ room, drives, from, trips }) into `sky`, all laid before it: `trips` its ways in turn ({ keys, wait, gone }: `wait` its share of the time
 * spent standing, before that way, or `brief`: so many keys and no more; `backs`: so many of its first keys it goes as it stood, stern first). `from`: the key it should begin at. `pair`: one more goes with it (`second`). Each laid has its `keys`; false if it finds no room in the whole round. In steps.
 */
export function* lay(sky, craft) {
  const { trips } = craft, flying = trips.reduce((n, { keys }) => n + keys.length, 0), fixed = trips.reduce((n, { brief = 0 }) => n + brief, 0), idle = Math.floor((ROUND - flying - fixed) * 0.55), share = trips.reduce((n, { wait, brief }) => n + (brief ? 0 : wait), 0);
  if (idle < trips.length * 4) return false;
  const ways = trips.map(({ keys, gone, backs }, i) => (gone ? keys : turned(keys, trips.at(i - 1).keys.at(-1).yaw, backs || (craft.drives ? 0 : OFF)))), waits = trips.map(({ wait, brief }) => brief ?? Math.floor((idle * wait) / share)), extra = ROUND - flying - waits.reduce((n, w) => n + w, 0);
  const stands = trips.map(({ gone }, i) => ({ ...ways[i][0], yaw: trips.at(i - 1).keys.at(-1).yaw, pitch: 0, roll: 0, size: gone ? 0 : 1 }));
  const hit = ways.map(() => 0), busy = ways.map(() => 0); // where each way, and each place it waits at, last met another: looked at first, as it mostly does again a little later
  for (let turn = 0; turn < ROUND; turn += 13) {
    yield;
    const keys = new Array(ROUND), begin = craft.from + turn;
    let k = begin, spare = extra;
    const wait = (i, n) => { const p = stands[i]; for (; n > 0; n--, k++) { if (p.size && !clear(sky, craft, k % ROUND, p.at, p.at)) return false; keys[k % ROUND] = p; } return true; };
    const met = (i) => { const way = ways[i], n = way.length - 1, from = hit[i]; for (let m = 0; m < n; m++) { const j = (from + m) % n; if (!clear(sky, craft, (k + j) % ROUND, way[j].at, way[j + 1].at)) { hit[i] = j; return true; } } return false; };
    const taken = (i, from) => { const at = i % trips.length, p = stands[at], n = waits[at], first = busy[at]; if (p.size) for (let m = 0; m < n; m++) { const j = (first + m) % n; if (!clear(sky, craft, (from + j) % ROUND, p.at, p.at)) { busy[at] = j; return true; } } return false; };
    const fits = wait(0, waits[0]) && trips.every((_, i) => { // it sets off once its way is clear, and the place it goes to for as long as it stands there
      while (met(i) || taken(i + 1, k + ways[i].length)) { if ((spare -= 2) < 0 || !wait(i, 2)) return false; }
      for (const p of ways[i]) keys[k++ % ROUND] = p;
      return i === trips.length - 1 || wait(i + 1, waits[i + 1]);
    }) && wait(0, begin + ROUND - k);
    if (!fits) continue;
    const crew = [{ ...craft, keys }, ...(craft.pair ? [{ ...craft, keys: second(keys, craft.pair) }] : [])];
    if (crew[1]?.keys.some((p, k) => p.size && !clear(sky, craft, k, p.at, crew[1].keys[(k + 1) % ROUND].at))) continue;
    for (const one of crew) { one.spots = new Float32Array(ROUND * 4); one.keys.forEach(({ at, size }, i) => one.spots.set([...at, size], i * 4)); sky.push(one); }
    return true;
  }
  return false;
}
/** `craft`'s place at share `u` of the round, as `add` of movers.js asks it. */
export const placed = (craft) => (u) => craft.keys[Math.round(u * ROUND) % ROUND];
/**
 * The second of a pair, `late` keys after `lead` all the way: `gap` behind it on the ground, so that they roll one after the other, and in the air
 * [aside, up, ahead of where that leaves it], never quite the same; it comes round slower than it turns.
 */
export const second = (lead, { late, gap, by: [aside, up, ahead] }) => {
  const low = Math.min(...lead.map(({ at, size }) => (size ? at[1] : Infinity)));
  return lead.map((_, n) => {
    const k = (n - late + ROUND) % ROUND, p = lead[k], w = (TAU * k) / ROUND, air = ease((p.at[1] - low - 8) / 90), x = air * aside * (1 + 0.3 * Math.sin(w * 23)), z = -gap + air * (gap + ahead * (1 + 0.4 * Math.sin(w * 31 + 1))), y = air * (up + 3 * Math.sin(w * 27 + 2));
    let c = 0, s = 0;
    for (let i = -3; i <= 3; i++) { const q = lead[(k + i + ROUND) % ROUND]; if (Math.hypot(q.at[0] - p.at[0], q.at[2] - p.at[2]) < 400) { c += Math.cos(q.yaw); s += Math.sin(q.yaw); } } // (not across the jump while it is gone)
    const long = Math.hypot(c, s) || 1;
    return { ...p, at: [p.at[0] + (x * c + z * s) / long, p.at[1] + y, p.at[2] + (z * c - x * s) / long] };
  });
};
const STAYS = 26, GOES = 4, SHIFT = 13; // keys what was set down stands there once its carrier has gone, those it takes to be stowed under the plate, and those to go from its carrier to a place beside it
/** The times `craft` is without its load, by its trips that say they have it ({ carry }): from key `k`, where one ends at `p`, to `end`, where the next begins at `q`. */
function* without({ keys, trips }) {
  const on = new Set(trips.flatMap((t) => (t.carry ? t.keys.map((k) => k.at) : []))), at = (k) => keys[(k + ROUND) % ROUND], first = keys.findIndex((p, k) => on.has(p.at) && !on.has(at(k + 1).at));
  for (let k = first; k < first + ROUND;) {
    let end = k + 1;
    while (!on.has(at(end).at)) end++;
    yield { k, end, p: at(k), q: at(end), at };
    k = end;
    while (on.has(at(k + 1).at)) k++;
  }
}
/**
 * What `craft` carries: set down where it lands (`down(place)`: [x, y, z] if that is not under it), stowed there once the craft
 * has gone, and up again at the next place before it comes. Keys as a craft's, `stowed` those it is under the plate or on its way there.
 */
export function load(craft, down, tall) {
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), out = [...craft.keys];
  const under = (p, f) => ({ ...p, at: [p.at[0], p.at[1] - tall * ease(f), p.at[2]], pitch: 0, roll: 0, size: f < 1 ? p.size : 0, stowed: f > 0 });
  for (const { k, end, p, q, at } of without(craft)) {
    const there = down(p), rest = there ? { ...p, at: there } : p;
    let leaves = k, comes = end;
    while (leaves < end && far(at(leaves).at, p.at) < 1) leaves++;
    while (comes > leaves && far(at(comes - 1).at, q.at) < 1) comes--;
    const mid = (leaves + comes) / 2, stows = Math.min(leaves + STAYS, mid - GOES - 2), up = Math.max(comes - STAYS, mid + GOES + 2);
    for (let i = k; i < end; i++) {
      let key = i < mid ? under(rest, (i - stows) / GOES) : under(q, (up - i) / GOES);
      if (there && i - k < SHIFT) { // up, across and down
        const f = (i - k - 3) / (SHIFT - 3), over = ease((f - 0.15) / 0.5), up = ease(f / 0.25), down = ease((f - 0.65) / 0.35), high = Math.max(p.at[1], there[1]) + 6;
        key = { ...p, at: [p.at[0] + (there[0] - p.at[0]) * over, f < 0.6 ? p.at[1] + (high - p.at[1]) * up : high + (there[1] - high) * down, p.at[2] + (there[2] - p.at[2]) * over] };
      }
      out[(i + ROUND) % ROUND] = key;
    }
  }
  return out;
}
const PACE = 2; // how far people walk in a key
/** The people `craft` brings: out of it where it lands and in at the `door` of that stop of its round, out at the next one's in time to be aboard; unseen inside. */
export function people(craft) {
  const out = craft.keys.map((k) => ({ ...k, size: 0 }));
  for (const { k, end, p, q, at: on } of without(craft)) for (const [from, way] of [[p, 1], [q, -1]]) {
    const { at, door } = craft.round.find((o) => Math.hypot(o.at[0] - from.at[0], o.at[2] - from.at[2]) < 1) ?? {};
    if (!door) continue;
    let when = way > 0 ? k : end; // it lands, or it is off
    while (way < 0 && Math.hypot(...on(when + 1).at.map((v, i) => v - q.at[i])) < 0.1) when++;
    const long = Math.hypot(door[0] - at[0], door[2] - at[2]), last = Math.ceil(long / PACE), yaw = Math.atan2(door[0] - at[0], door[2] - at[2]) + (way < 0 ? Math.PI : 0);
    for (let n = 0; n <= last; n++) { const f = Math.min(1, n / last); out[(when + way * n + ROUND) % ROUND] = { at: at.map((v, i) => v + (door[i] - v) * f), yaw, pitch: 0, roll: 0, size: n && n < last ? 1 : 0, stowed: true }; }
  }
  return out;
}
