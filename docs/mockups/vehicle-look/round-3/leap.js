// How a stalker comes at Cairn's wall and goes over it: it walks up, stops short, crouches, burns its jets, arcs over with its
// legs drawn up, slams down inside, its legs taking the weight, and fires at the radar. `moment(way, t)` gives it `t` seconds in,
// as round-2/page.js `shot` takes it. Numbers only. A foot on the ground stays where it was put: the legs are bent to reach it.
import * as THREE from 'three';
import { topAt } from '../../../../src/gen/baseplan.js';
import { createKit } from '../../../../src/gen/shipkit/kit.js';
import { TONE, bolt, burst, flash, recoil, smoke } from '../round-2/works.js';
import { NAMES } from './design.js';
import { RIGS, reach } from './legs.js';
import { COILS, walker } from './walkers.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, V = (p) => new THREE.Vector3(...p);
/** Through `keys` [t, value], eased between them. */
const track = (keys, t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [[a, u], [b, v]] = [keys[i], keys[i + 1]]; return mix(u, v, ease(t, a, b)); };

/** Where it crosses: the middle of the wall's fourth section, 56 from either bastion; `out` points away from the base. Heights over the ground there of a wall at level III. */
export const LINE = { at: [266, -100], out: [0.8874, -0.4611] }, WALL_HIGH = 17.8, WALL_THICK = [-8.6, 11];
export const YAW = Math.atan2(LINE.out[0], LINE.out[1]);
/** The place `u` out from the wall's line (minus: inside) and `v` to the walker's right. */
export const spot = (u, v = 0) => [LINE.at[0] + LINE.out[0] * u + Math.cos(YAW) * v, LINE.at[1] + LINE.out[1] * u - Math.sin(YAW) * v];
const MARK = [194, 229, -78]; // what it fires at: the radar, the first thing inside
/** When each thing happens, in seconds: it stops, it crouches, it goes, it lands, it is up again, it fires. From `far` out it leaps from `from` to `to`, its feet `over` high at the top. */
export const TIMES = { G: { stop: 2.7, go: 3.7, land: 6.1, up: 7.1, fire: [8.4] }, H: { stop: 2.7, go: 3.7, land: 6.0, up: 7.0, fire: [8.2] }, J: { stop: 2.6, go: 3.4, land: 5.6, up: 6.5, fire: [7.3, 7.65, 8.7, 9.05] }, F: { stop: 1.4, go: 2.3, land: 4.7, up: 5.6, fire: [6.3, 6.7] } };
const FROM = 27, TO = -27, OVER = 28, SPEED = { G: 8.5, H: 9, J: 11, F: 8 };

const marks = {}, marksOf = (way) => { if (!marks[way]) { const m = marks[way] = { guns: [], jets: [] }, k = createKit({ fine: true }), left = []; walker(k, way, (what, part, at, size, isLeft) => { if (isLeft) left.push([what, part, at, size]); else m[what].push({ part, at, size }); }); for (const [what, part, at, size] of left) m[what].push({ part: k.parts[part].twin, at, size }); } return marks[way]; };
/** Its body's place along the way in at `t`, and how far round its legs' turn is: they go on for a moment after it has stopped, till each stands where it should. */
const along = (way, t) => { const T = TIMES[way], v = SPEED[way], s = T.stop - t, slow = 0.5; return FROM + v * (s > slow ? s - slow / 2 : s > 0 ? (s * s) / (2 * slow) : 0); };
const turnOf = (way, t) => (t * SPEED[way]) / (RIGS[way].step * RIGS[way].size);
const ground = (p) => topAt(p[0], p[1]);

function feetWalking(way, t) {
  const rig = RIGS[way], T = TIMES[way], phase = turnOf(way, t), per = 1 / turnOf(way, 1);
  return rig.legs.map((l, n) => {
    const p = phase + rig.beat[n], k = Math.floor(p), q = p - k, down = 1 - rig.swing; // down for the first `down` of each turn
    const place = (turn) => { const mid = (turn + down / 2 - rig.beat[n]) * per, [x, z] = spot(along(way, mid) + l.foot[2] * rig.size, l.foot[0] * rig.size); return [x, topAt(x, z), z]; };
    if (q <= down) return place(k);
    const a = place(k), b = place(k + 1), u = (q - down) / rig.swing, go = Math.hypot(b[0] - a[0], b[2] - a[2]), h = Math.min(1, go / 3) * (way === 'F' ? 1.5 : 3.0);
    return a.map((c, i) => mix(c, b[i], ease(u)) + (i === 1 ? h * Math.sin(Math.PI * u) : 0));
  });
}
const feetAt = (way, u) => RIGS[way].legs.map((l) => { const [x, z] = spot(u + l.foot[2] * RIGS[way].size, l.foot[0] * RIGS[way].size); return [x, topAt(x, z), z]; });

/** The walker at `t`: its place, how it leans, its feet, what its jets and guns do. */
export function moment(way, t, { id = 'a' } = {}) {
  const rig = RIGS[way], S = rig.size, T = TIMES[way], side = way === 'F' ? 'hegemony' : 'compact', tone = TONE[side], { guns, jets } = marksOf(way), fx = [];
  const q = clamp((t - T.go) / (T.land - T.go)), flying = q > 0 && q < 1, u = t < T.go ? along(way, t) : mix(FROM, TO, 0.94 * q + 0.06 * ease(q)), arc = OVER * (1 - Math.abs(2 * q - 1) ** 2.5);
  const drop = track([[0, 0], [T.stop, 0], [T.stop + 0.55, rig.crouch], [T.go - 0.2, rig.crouch], [T.go, -rig.push], [T.go + 0.7, 0], [T.land - 0.4, 0], [T.land, -rig.push * 0.8], [T.land + 0.16, rig.crouch * 1.08], [T.land + 0.42, rig.crouch * 0.9], [T.up, 0], [99, 0]], t) * S; // how far its body is sunk on its legs
  const walking = 1 - ease(t, T.stop - 0.4, T.stop + 0.2), turn = turnOf(way, t), beat = Math.sin(turn * Math.PI * 2 * (way === 'J' ? 2 : way === 'G' ? 3 : 2)), sway = walking * Math.sin(turn * Math.PI * 2 + (way === 'J' ? 0.35 * 2 * Math.PI : 0));
  const [x, z] = spot(u, sway * (way === 'J' ? -0.7 : 0.15)), y = mix(ground(spot(FROM)), ground(spot(TO)), q) * (t < T.go ? 0 : 1) + (t < T.go ? ground(spot(u)) : 0) + arc - drop + walking * beat * (way === 'J' ? 0.45 : 0.18);
  // Level as it leaves the ground and as it meets it, so all its feet go and come together.
  const lean = track([[0, 0], [T.stop, 0], [T.go - 0.4, 0.08], [T.go, 0], [T.go + 0.45, 0.2], [T.go + 1.2, -0.1], [T.land - 0.6, 0.12], [T.land, 0], [T.land + 0.2, -0.1], [T.up, 0], [99, 0]], t) - (way === 'J' ? 0.07 * walking : 0);
  const shot = T.fire.filter((f) => t >= f).at(-1), since = shot === undefined ? -1 : t - shot, next = T.fire.find((f) => f > t), wait = next === undefined ? 0 : ease(t, next - 1.3, next);
  const aim = (() => { const [mx, mz] = spot(TO), d = [MARK[0] - mx, MARK[2] - mz], a = Math.atan2(-d[0], -d[1]) - YAW; return { yaw: Math.atan2(Math.sin(a), Math.cos(a)), pitch: Math.atan2(MARK[1] - 200 - (way === 'G' ? 7 : way === 'J' ? 12 : 8), Math.hypot(...d)) }; })(), on = ease(t, T.up - 0.4, T.fire[0] - 0.5), low = way === 'G' ? 0.13 : 1; // the tall one's lance cannot rise past its head: it leans back for the rest
  const back = since >= 0 ? 0.05 * recoil(since, 0.6) : 0, tilt = [lean + back + (way === 'G' ? on * (aim.pitch - low) : 0), sway * (way === 'J' ? 0.05 : 0.015)];
  const frame = new THREE.Matrix4().compose(V([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], YAW, tilt[1], 'YXZ')), V([S, S, S])), inverse = frame.clone().invert(), local = (p) => V(p).applyMatrix4(inverse).toArray();
  let feet;
  if (t < T.go) feet = feetWalking(way, t).map(local); else if (q >= 1) feet = feetAt(way, TO).map(local);
  else { // off the ground: from how it left it, drawn up, to how it meets it
    const k = Math.sin(Math.PI * clamp(q)) ** 0.7 * (1 - 0.35 * ease(q, 0.5, 0.9)), [ti, tu, tb] = rig.tuck, e = (d) => -d; // e: its feet hang under it by the push
    feet = rig.legs.map((l) => { const hang = e(rig.push * mix(1, 0.8, q)); return [l.foot[0] * mix(1, ti, k), l.foot[1] + hang * (1 - k) + tu * k, l.foot[2] * mix(1, way === 'J' ? 1 : 0.85, k) + tb * k]; });
  }
  const pose = { feet, time: t, yaw: on * aim.yaw, pitch: way === 'G' ? on * low : on * aim.pitch, head: way === 'G' || way === 'J' ? 0.4 * Math.sin(t * 1.1) * (1 - on) + on * aim.yaw : 0, tail: -0.22 * sway, gimbal: flying || t > T.go - 0.4 ? track([[T.go, -0.12], [T.go + 0.5, -0.3], [T.land - 0.8, 0.1], [T.land, 0.3], [T.land + 0.3, 0]], t) : 0, act: 1, turrets: [0, { yaw: 0.6 * Math.sin(t * 0.7), pitch: 0.4 }], stride: 0, low: 0 };
  pose.charge = clamp(0.15 + 0.85 * wait + (since >= 0 && since < 0.25 ? 1 - since * 4 : 0)); pose.coils = Math.round(COILS[way] * Math.max(wait, since >= 0 ? 1 - since * 3 : 0)); pose.hot = since >= 0 ? 0.6 * clamp(1 - since / 1.5) : 0;
  // Its jets: lit as it crouches, full as it goes, cut to a hover over the top, full again to break its fall.
  const burn = track([[0, 0], [T.go - 0.55, 0], [T.go - 0.15, 0.5], [T.go, 1], [T.go + 0.9, 0.85], [T.go + 1.25, 0.4], [T.land - 0.8, 0.5], [T.land - 0.4, 1], [T.land - 0.03, 0.85], [T.land + 0.14, 0], [99, 0]], t);
  if (burn > 0.02) for (const [i, { part, at, size: r }] of jets.entries()) {
    const f = burn * (0.88 + 0.12 * Math.sin(t * 71 + i * 2.3) * Math.sin(t * 43 + i)), to = (d) => [at[0], at[1] - d, at[2]];
    fx.push({ on: id, kind: 'flame', part, at: to(0), to: to(r * 9.5 * f), size: r * 0.86 * S, tone: tone.fire, power: 0.75 }, { on: id, kind: 'flame', part, at: to(0), to: to(r * 5 * f), size: r * 0.55 * S, tone: tone.core, power: 0.9 }, { on: id, part, at: to(r * 0.4), size: r * 5.5 * S * f, tone: tone.fire, power: 0.5 }, { on: id, part, at: to(r * 2.2), size: r * 3 * S * f, tone: tone.hot, power: 0.5 });
  }
  // Dust: driven out by the jets as it goes, a ring of it where it lands; the ring of light its landing throws out; a trail of smoke over the wall.
  const [a, b] = [spot(FROM), spot(TO)].map((p) => [p[0], ground(p), p[1]]), go = t - T.go + 0.35, hit = t - T.land;
  const wave = (at, s, long, size, n, seed, power) => { if (s <= 0 || s >= long) return; const k = s / long, d = size * (1 - (1 - k) ** 2.6); for (let i = 0; i < n; i++) { const w = ((i + 0.5 * Math.sin(i * 9 + seed)) / n) * 6.283, o = d * (0.86 + 0.2 * Math.sin(i * 5.1 + seed)); fx.push({ kind: 'puff', at: [at[0] + Math.cos(w) * o, at[1] + 1 + 2.4 * k + Math.sin(i * 3.7) * 0.5, at[2] + Math.sin(w) * o], size: (4 + 6 * k) * (0.8 + 0.3 * Math.sin(i * 7 + seed)), tone: 0xcdbd9d, power: power * (1 - k) ** 1.2, turn: i + k }); } };
  wave(a, go, 1.9, 17, 20, 2, 0.6); wave(b, hit + 0.25, 1.5, 11, 12, 7, 0.4); wave(b, hit, 2.2, 24, 30, 5, 0.75);
  if (hit > 0 && hit < 0.6) { const k = hit / 0.6; fx.push({ kind: 'ring', at: [b[0], b[1] + 0.7, b[2]], size: 5 + 24 * (1 - (1 - k) ** 2), tone: tone.hot, power: 0.9 * (1 - k) }, { at: [b[0], b[1] + 1.5, b[2]], size: 26 * (1 - k), wide: 2, tone: tone.fire, power: 0.5 * (1 - k) }); }
  for (let i = 0; i < 26; i++) { const s = T.go + i * 0.07, age = (t - s) / 1.5; if (s > T.land - 0.3 || age <= 0 || age >= 1) continue; const w = clamp((s - T.go) / (T.land - T.go)), c = spot(mix(FROM, TO, 0.94 * w + 0.06 * ease(w)) + 2), h = OVER * (1 - Math.abs(2 * w - 1) ** 2.5); fx.push(...smoke([c[0], 200 + Math.max(2, h - 1), c[1]], age, 2.2, { n: 1, seed: i, power: 0.3, tone: 0xe6e3de })); }
  if (walking > 0.1) for (let i = 0; i < rig.legs.length; i++) { const p = turn + rig.beat[i], s = (p - Math.floor(p)) / turnOf(way, 1), k = Math.floor(p), back2 = t - s; if (s < 0.7 && back2 > 0) { const f = feetWalking(way, back2 + 0.01)[i]; fx.push(...smoke(f, s / 0.7, 1.5, { n: 3, seed: i * 5 + k, power: 0.4, tone: 0xc9b999 })); } }
  // Its guns: the charge, the beam (a shell from the Hegemony's), the hit on the radar.
  const target = V(MARK).distanceTo(V([x, y + 8, z])) / S - 14, shots = way === 'F' || way === 'J' ? 2 : 1;
  for (const [i, g] of guns.entries()) {
    const mine = T.fire.filter((_, n) => shots === 1 || n % 2 === i), m = [g.part, g.at], last = mine.filter((f) => t >= f).at(-1), s = last === undefined ? -1 : t - last, soon = mine.find((f) => f > t), w = soon === undefined ? 0 : ease(t, soon - 1.2, soon), p = (d) => [g.at[0], g.at[1], g.at[2] - d];
    const size = way === 'J' ? 0.85 : 1.15; pose[i ? 'kick2' : 'kick'] = recoil(s);
    if (way === 'F') { fx.push(...flash(m, s, 1.35, side, i + 3).map((f) => ({ ...f, on: id })), ...bolt(m, s, side, { size: 0.34, most: 50, v: 200 }).map((f) => ({ ...f, on: id }))); if (last !== undefined) fx.push(...burst(MARK.map((c, j) => c + [0, i * 7 - 3, i * 6][j]), s - 0.26, 5, side, i * 4 + 2)); continue; }
    if (w > 0) fx.push({ on: id, part: g.part, at: p(-0.6), size: 3.2 * w * size, tone: tone.fire, power: 0.8 * w }, { on: id, part: g.part, at: p(-0.6), size: 1.1 * w * size, tone: tone.core, power: 1.2 * w });
    if (s >= 0 && s < 0.5) { const k = 1 - s / 0.5; fx.push({ on: id, kind: 'beam', part: g.part, at: p(-1.5), to: p(target), size: 0.3 * k * size, tone: tone.core, power: 1.5 }, { on: id, kind: 'beam', part: g.part, at: p(-1.5), to: p(target), size: 0.85 * k * size, tone: tone.fire, power: 0.5 }); }
    if (s >= 0) fx.push(...flash(m, s, 1.3 * size, side, i + 3).map((f) => ({ ...f, on: id })), ...burst(MARK.map((c, j) => c + [0, i * 6 - 3, i * 8][j]), s, way === 'J' ? 4.5 : 6.5, side, i * 4 + 2));
  }
  return { thing: { id, name: NAMES[way], at: [x, z], up: y - topAt(x, z), yaw: YAW, tilt, scale: S, pose }, fx, at: [x, y, z], far: Math.max(...rig.legs.map((l, n) => reach(rig, l, feet[n]).far)), feet: feet.map((f) => V(f).applyMatrix4(frame).toArray()) };
}
