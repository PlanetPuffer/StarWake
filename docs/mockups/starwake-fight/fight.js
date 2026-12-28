// A whole part of the last fight out of single scenes (starwake-boss, starwake-duel): one after another as a player lives
// them, not a catalogue. Each scene is laid so that you fly on out of the one before it; over a join of about a second you,
// it and the eye go from the one to the other, and its wake is one line from end to end. Over all of it one display.
//
//   part({ title, scenes, hull, you, says, hits, volleys, ... }) gives ROUND's `scenes` and `rows`, and the scene for setOf.
import * as THREE from 'three';
import { TAU, clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { add, burst, lerp, put, sub, unit } from '../starwake-boss/fx.js';
import { heading, on, pictureOf } from '../starwake-boss/scenes.js';
import { seen } from '../starwake-duel/display.js';
import { GOLD } from '../starwake-duel/models.js';
import { WHITE, fire } from '../starwake-duel/scenes.js';

const turnBy = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), swing = (a, b, u) => a + turnBy(a, b) * u;
/** Laid round you, not in the world: they are the sky, or say their place in their own words. */
const SKY = ['dark', 'wall', 'eyes', 'display', 'fx', 'beams'];
/** `[x, y]` pairs read at `t`: straight from one to the next. */
export const read = (keys, t) => { const i = keys.findLastIndex(([s]) => s <= t); if (i < 0) return keys[0][1]; if (i === keys.length - 1) return keys[i][1]; const [a, p] = keys[i], [b, q] = keys[i + 1]; return mix(p, q, (t - a) / (b - a)); };

/** What a scene gave, turned `by` about the upright and set `off`. */
function moved({ things, fx, cam }, by, off) {
  const c = Math.cos(by), s = Math.sin(by), dir = ([x, y, z, ...more]) => [x * c + z * s, y, z * c - x * s, ...more], at = (p) => { const q = dir(p); q[0] += off[0]; q[1] += off[1]; q[2] += off[2]; return q; };
  const out = {}, rows = (l) => l.map((f) => ({ ...f, rows: f.rows.map((r) => r.map(at)) })), one = (l) => l.map(([p, ...more]) => [at(p), ...more]), two = (l) => l.map(([a, b, ...more]) => [at(a), at(b), ...more]), way = (l) => l.map(([p, d, ...more]) => [at(p), dir(d), ...more]);
  const how = { glow: one, smoke: one, ember: one, line: two, beam: two, bolt: way, flame: way, curtain: rows, fire: rows };
  for (const [kind, list] of Object.entries(fx)) if (how[kind]) out[kind] = how[kind](list);
  return {
    fx: out, cam: { ...cam, eye: at(cam.eye), look: at(cam.look), up: dir(cam.up ?? [0, 1, 0]) },
    things: things.map((o) => (SKY.includes(o.model) ? o.model === 'beams' ? { ...o, state: { ...o.state, at: at(o.state.at) } } : o : o.model === 'window' ? { ...o, state: { ...o.state, c: at(o.state.c), turn: by } } : { ...o, at: at(o.at), yaw: (o.yaw ?? 0) + by })),
  };
}
const LIGHT = { glow: 3, smoke: 3, ember: 3, line: 4, beam: 4, bolt: 5, flame: 5 };
/** `b`'s fires over `a`'s, each at its share. */
function mixed(a, b, w) {
  const out = {}; if (w >= 1) return b;
  for (const [fx, k] of [[a, 1 - w], [b, w]]) for (const [kind, list] of Object.entries(fx)) (out[kind] ??= []).push(...list.map((f) => { if (LIGHT[kind] === undefined) return { ...f, k: (f.k ?? 1) * k }; const g = [...f]; g[LIGHT[kind]] = (g[LIGHT[kind]] ?? 1) * k; return g; }));
  return out;
}
const isIt = ({ model }) => model.startsWith('starwake ') && !model.endsWith('of light'), near = (p, q) => Math.hypot(...sub(p, q));
const blended = (a, b, w) => ({ ...b, at: lerp(a.at, b.at, w), yaw: swing(a.yaw ?? 0, b.yaw ?? 0, w), pitch: swing(a.pitch ?? 0, b.pitch ?? 0, w), roll: swing(a.roll ?? 0, b.roll ?? 0, w) });

/**
 * One part. `scenes`: [{ play(t, things, fx), from, to, rate, keys, join, fade, call, own, edit, wake }], `keys` ([[film second, its own second], ...])
 * in place of a rate; `join` seconds over which it takes over from the one before (0: a cut); `fade`: through black instead,
 * so many seconds each way; `wake(t)`: how bright its trail still is; `call` the attack's name as it begins; `own`: it says its own display and draws its own wake.
 * `hull` its bar, `you` your [shield, hull, boost], both by the film's second; `says` [{ at, name, text, color, long }];
 * `hits` [second, how hard] you are hurt at; `volleys` [second, shots, do they hit] of your guns at it; `it(thing)` which is the boss, if not the Starwake; `boosts` [second, how long] it burns its
 * own boost, its engines flaring and then dim, spent.
 */
export function part({ title, scenes, hull, you, says = [], hits = [], volleys = [], boosts = [], place, goal, name, end = 0.6, begin = 0.5, look = () => ({}), it: isHim = isIt }) {
  let from = 0; const cuts = scenes.map((s) => { const { rate = 1 } = s, long = s.keys ? s.keys.at(-1)[0] : (s.to - s.from) / rate, cut = { join: 0.9, ...s, start: from, long, local: s.keys ? (q) => (q > long ? s.keys.at(-1)[1] + (q - long) * 1 : read(s.keys, q)) : (q) => s.from + q * rate }; if (s.fade) cut.join = 0; from += long; return cut; }), seconds = from;
  /** What cut `i` gives at film second `T`, in the fight's own world. */
  const raw = (i, T) => { const c = cuts[i], things = [], fx = {}, t = c.local(T - c.start), cam = c.play(t, things, fx); c.edit?.(things, fx, t, cam); return { things, fx, cam }; };
  const yourself = ({ things, cam }) => things.filter((o) => o.model === 'your ship').sort((a, b) => near(a.at, cam.eye) - near(b.at, cam.eye))[0] ?? things.find((o) => o.you) ?? { at: cam.look, yaw: 0, none: true };
  // Each laid on from the last: where you are and which way you go at its first moment is where the one before has you.
  const laid = [{ by: 0, off: [0, 0, 0] }];
  const place_ = (i) => { while (laid.length <= i) { const n = laid.length, T = cuts[n].start, a = moved(raw(n - 1, T - (cuts[n].join ? 0 : 1e-3)), laid[n - 1].by, laid[n - 1].off), b = raw(n, T), p = yourself(a), q = yourself(b); if (cuts[n].still) { laid.push(laid[n - 1]); continue; } const by = p.none || q.none || cuts[n].straight ? laid[n - 1].by : turnBy(q.yaw, p.yaw), c = Math.cos(by), s = Math.sin(by); laid.push({ by, off: [p.at[0] - q.at[0] * c - q.at[2] * s, p.at[1] - q.at[1], p.at[2] - q.at[2] * c + q.at[0] * s] }); } return laid[i]; };
  const given = (i, T) => { const { by, off } = place_(i); return moved(raw(i, T), by, off); };
  const which = (T) => Math.max(0, cuts.findLastIndex((c) => c.start <= T));
  /** All that stands and burns at `T`, joined. */
  function whole(T) {
    const i = which(T), b = given(i, T), c = cuts[i], w = i && c.join ? ease((T - c.start) / c.join) : 1; b.you = yourself(b); b.it = b.things.findLast(isHim); b.i = i; b.w = w;
    if (w >= 1) return b;
    const a = given(i - 1, T); a.you = yourself(a); a.it = a.things.findLast(isHim);
    const me = blended(a.you, b.you, w), it = a.it && b.it ? { ...blended(a.it, b.it, w), model: (w < 0.5 ? a.it : b.it).model } : null, shift = (o, p) => (p ? add(o.at, sub(me.at, p.at)) : o.at);
    const rest = (s) => s.things.filter((o) => o !== s.you && !(it && o === s.it) && !(s === a && b.things.some((q) => q.model === o.model && (SKY.includes(o.model) || o.model === 'tunnel' || o.model === 'grown' || o.model === 'shade'))));
    // What rides on either of you goes with the one that is drawn.
    const ride = (s) => { const d = sub(me.at, s.you.at); for (const [kind, list] of Object.entries(s.fx)) if (kind === 'glow' || kind === 'flame') s.fx[kind] = list.map((f) => (near(f[0], s.you.at) < 9 ? [add(f[0], d), ...f.slice(1)] : it && s.it && near(f[0], s.it.at) < 10 ? [add(f[0], sub(it.at, s.it.at)), ...f.slice(1)] : f)); for (const o of s.things) if (o !== s.you && near(o.at, s.you.at) < 0.01) o.at = shift(o, s.you); }; ride(a); ride(b);
    const gaze = (s) => unit(sub(s.cam.look, s.cam.eye)), eye = add(me.at, lerp(sub(a.cam.eye, a.you.at), sub(b.cam.eye, b.you.at), w));
    return { i, w, you: me, it: it ?? (w < 0.5 ? a.it : b.it), fx: mixed(a.fx, b.fx, w), things: [...rest(a), ...rest(b), me, ...(it ? [it] : [])], cam: { eye, look: add(eye, unit(lerp(gaze(a), gaze(b), w)), 500), up: lerp(a.cam.up, b.cam.up, w), fov: mix(a.cam.fov ?? 60, b.cam.fov ?? 60, w) } };
  }
  // Where you and it are all through, thirty times a second: for its wake, your guns and what is aimed.
  let tracks = null; const RATE = 30, track = () => (tracks ??= Array.from({ length: Math.ceil((seconds + 1.5) * RATE) }, (_, k) => { const { you: me, it } = whole(Math.min(k / RATE, seconds + 1.4)); return { me, it }; }));
  let line = null; /** Its way, its corners taken off, for the wake. */
  const smooth = (T) => { line ??= track().map(({ it }, k, l) => { if (!it) return null; const near_ = l.slice(Math.max(0, k - 6), k + 7).filter((q, j, a) => q.it && a.length === 13); return near_.length < 13 ? it : { ...it, at: [0, 1, 2].map((c) => near_.reduce((sum, q) => sum + q.it.at[c], 0) / 13) }; }); const x = clamp(T * RATE, 0, line.length - 1), k = Math.min(Math.floor(x), line.length - 2), a = line[k], b = line[k + 1]; return a && b ? blended(a, b, x - k) : a; };
  const along = (T, who) => { const l = track(), x = clamp(T * RATE, 0, l.length - 1), k = Math.min(Math.floor(x), l.length - 2), a = l[k][who], b = l[k + 1][who]; return a && b ? blended(a, b, x - k) : a ?? null; };
  const wakes = (fx, T, left) => { // its trail, each stretch by whether that scene leaves it to be drawn here
    const n = 130, long = 14, rows = [[], []]; let was = null;
    for (let j = 0; j < n; j++) { const age = 0.02 + (j / (n - 1)) ** 1.7 * long, o = T - age > 0 ? ((p, q, u) => p && q && blended(p, q, u))(along(T - age, 'it'), smooth(T - age), clamp(age * 3 - 0.2)) : null, c = cuts[which(T - age)]; const dead = !o || c.own || c.nowake || which(T - age) !== which(T) && cuts.slice(which(T - age) + 1, which(T) + 1).some((q) => q.fade || q.fresh); if (dead || was && near(was, o.at) > 45 * (0.3 + age)) break; was = o.at; const wide = 0.35 + 1.1 * clamp(age * 2) + 0.12 * age, l = (0.35 + 0.9 * Math.exp(-age * 1.1)) * (1 - (age / long) ** 3); [-1, 1].forEach((s, e) => rows[e].push([[-1, 0], [-0.45, 0.75], [0, 0.4], [0.45, 0.75], [1, 0]].map(([x, m]) => [...on(o, [s * 7.6 + x * wide, 0.2 + x * wide * 0.4, 2]), m * l]))); }
    for (const r of rows) if (r.length > 2) put(fx, 'curtain', { hex: GOLD, k: left, rows: r });
  };
  function play(T, things, fx) {
    const o = whole(T), c = cuts[o.i], own = c.own && o.w > 0.5, screens = o.things.filter((q) => q.model === 'display'), said = screens.at(-1)?.state ?? {};
    if (!c.own) { for (const l of [o.fx.curtain]) if (l) o.fx.curtain = l.filter((f) => !f.wake); const left = c.wake?.(c.local(T - c.start)) ?? 1; if (!c.nowake && left > 0) wakes(o.fx, T, left); }
    volleys.forEach(([at, n, hit = true, hex = 0xb8ffb0]) => { if (T < at || T > at + n * 0.12 + 1.2 || !along(at, 'it')) return; fire(o.fx, (q) => along(q, 'me'), T, { t0: at, n, gap: 0.12, speed: 420, wide: 0.7, long: 13, hex, at: (q) => { const now = along(q, 'it') ?? along(at, 'it'); return add((along(q + near(along(q, 'me').at, now.at) / 420, 'it') ?? now).at, hit ? [0, 0, 0] : [9, 7, 0]); }, guns: [[-1.6, 0, -4], [1.6, 0, -4]], reach: hit ? near(along(at, 'me').at, along(at, 'it').at) : 380, flash: 0, k: 0.9 });
      if (hit) for (let j = 0; j < n; j += 2) { const q = at + j * 0.12 + near(along(at, 'me').at, along(at, 'it').at) / 420, it = along(T, 'it'); if (it) burst(o.fx, on(it, [5 * (hash(j, 3) - 0.5), 1, 5 * (hash(j, 5) - 0.5)]), T - q, 5, j, GOLD, 0.5); } });
    for (const [at, long] of boosts) { const age = T - at; if (!o.it || age < 0 || age > long + 1.6) continue; const k = ease(age / 0.18) * (1 - ease((age - long) / 0.25)), spent = age > long ? 1 - ease((age - long - 0.9) / 0.7) : 0; o.it = Object.assign(o.it, { state: { ...o.it.state, burn: (o.it.state.burn ?? 26) * (1 + 1.1 * k) * (1 - 0.8 * spent), boost: Math.max(o.it.state.boost ?? 0, k) } }); const back = sub(on(o.it, [0, 0, 1]), o.it.at);
      if (k > 0) for (const s of [-1, 1]) { const p = on(o.it, [s * 2.6, 0, 6.4]); put(o.fx, 'flame', [p, back, 1.9, 46 * k, GOLD, 1.1 * k]); put(o.fx, 'glow', [p, 9 * k, GOLD, 0.9 * k], [p, 3.4, WHITE, 0.9 * k]); } }
    let shake = 0, hurt = 0; for (const [at, hard] of hits) { const age = T - at; if (age < 0 || age > 1.2) continue; shake += hard * 3 * Math.exp(-age * 6) * Math.min(1, age * 20); hurt = Math.max(hurt, hard * Math.exp(-age * 3.2) * Math.min(1, age * 14)); burst(o.fx, on(along(T, 'me'), [2, 0.6, 0]), age, 7 * hard, 3, 0xffa050, 0.7); }
    // You in the middle of it all, so that the sky is where it is however far you have flown.
    const mid = o.you.none ? o.cam.eye : o.you.at, { things: stand, fx: burns, cam } = moved({ things: o.things.filter((q) => q.model !== 'display'), fx: o.fx, cam: o.cam }, 0, mid.map((v) => -v));
    for (const [kind, list] of Object.entries(burns)) put(fx, kind, ...list); things.push(...stand);
    if (shake > 0) for (const v of ['eye', 'look']) cam[v] = add(cam[v], [Math.sin(T * 61) * shake * 0.4, Math.sin(T * 47 + 1) * shake * 0.4, 0]);
    const it = o.it && sub(o.it.at, mid), [x, y, ahead] = it ? seen(it, { fov: 60, ...cam }) : [], yaw = o.you.yaw ?? 0, foe = it ? [it[0] * Math.cos(yaw) - it[2] * Math.sin(yaw), it[0] * Math.sin(yaw) + it[2] * Math.cos(yaw)].map((v) => v / 330) : null, far = foe ? Math.max(1, Math.hypot(...foe) / 0.9) : 1;
    const next = cuts[o.i + 1], dark = Math.max(c.fade ? 1 - ease((T - c.start) / c.fade) : 0, next?.fade ? ease((T - next.start + next.fade) / next.fade) : 0, 1 - ease(T / begin), ease((T - seconds + end) / end));
    const lines_ = [], since = T - c.start - (c.callAt ?? 0.1), called = c.call && since > 0 ? ease(since / 0.2) * (1 - ease((since - 1.1) / 0.3)) : 0, head = ease((T - 0.3) / 0.4) * (1 - ease((T - 3) / 0.5));
    for (const [at] of boosts) if (T > at && T < at + 2) lines_.push({ name: '', text: 'ITS BOOST', color: '#e8b878', k: ease((T - at) / 0.2) * (1 - ease((T - at - 1.6) / 0.4)) });
    const { target, words, log = [], ...rest } = own ? said : {}, extra = look(T), lines = says.filter((l) => T > l.at && T < l.at + (l.long ?? 3.2) + 0.5).map((l) => ({ name: l.name ?? 'THE STARWAKE', text: l.text, color: l.color ?? '#e8b878', k: ease((T - l.at) / 0.3) * (1 - ease((T - l.at - (l.long ?? 3.2)) / 0.5)) }));
    things.push({ model: 'display', at: [0, 0, 0], state: {
      v: T, place, goal, name, foes: it ? 1 : 0, ...(foe && { foe: foe.map((v) => v / far) }), target: own ? target : it && ahead && x > 30 && x < 1250 && y > 60 && y < 690 && !c.outside ? [x, y, clamp(2600 / near(it, cam.eye), 16, 60)] : null, ...rest,
      on: (rest.on ?? 1) * (c.outside ? 0 : 1) * (1 - dark), out: dark, boss: read(hull, T), vitals: read3(you, T), hurt, log: [...log, ...lines, ...lines_], call: called ? [c.call, called] : null, words: head > 0 ? title : null, fade: head, ...extra } });
    return cam;
  }
  return { play, seconds, cuts, scenes: [{ seconds, play: (t) => pictureOf({ fight: play }, 'fight', t) }], stills: (list) => rowsOf(list.map((t) => ({ label: `${t}`, ...pictureOf({ fight: play }, 'fight', t) }))) };
}
/** Where the ship `play` draws is at its second `q`, kept: for what is laid over a scene. */
export const placeOf = (play, model = isIt) => { const known = new Map(); return (q) => { const k = Math.round(q * 120); if (!known.has(k)) { const things = [], cam = play(q, things, {}); known.set(k, (model === isIt ? things.findLast(isIt) : things.filter((o) => o.model === model).sort((a, b) => near(a.at, cam.eye) - near(b.at, cam.eye))[0]) ?? null); } return known.get(k); }; };
/** Your [shield, hull, boost] at `T`: they fall at once and in whole numbers. */
const read3 = (keys, T) => keys[0][1].map((_, i) => Math.round(read(keys.map(([t, v]) => [t, v[i]]), T)));
const rowsOf = (shots) => shots.flatMap((_, i) => (i % 3 ? [] : [{ height: 262, font: 24, shots: shots.slice(i, i + 3) }]));
/** Pictures, one every `step` seconds from `from`. */
export const each = (step, from, to) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => +(from + i * step).toFixed(2));
