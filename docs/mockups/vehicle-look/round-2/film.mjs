// The second round's film: node docs/mockups/vehicle-look/round-2/film.mjs <out.mp4> [D] [E] [F] [--stills <dir>: one frame each second and a half, no film]
// Each direction in turn: its tank driving at the wall and firing, its siege gun setting itself and firing, its flak track at ships.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { topAt } from '../../../../src/gen/baseplan.js';
import { bytes, onYard } from './bench.mjs';
import { TONE, burst, skyFlak, smoke, work } from './works.js';

const args = process.argv.slice(2), at = args.indexOf('--stills'), stills = at >= 0 ? args.splice(at, 2)[1] : null, [out, ...asked] = args, WAYS = ['D', 'E', 'F'].filter((w) => !asked.length || asked.includes(w));
const FPS = 30, SIZE = [1280, 720], TITLES = { D: 'D. Breakers', E: 'E. Lances', F: 'F. Stalkers' }, TANK = 5.6, SIEGE = 6.2, FLAK = 4.8, LONG = TANK + SIEGE + FLAK;
const NAVY = { D: ['hegemony', 'compact', 'hegemony'], E: ['compact', 'hegemony', 'compact'], F: ['hegemony', 'compact', 'hegemony'] }, other = (s) => (s === 'compact' ? 'hegemony' : 'compact');
const LINE = { D: ['Tank: one huge gun, a ram, missiles, a gun for ships', 'Siege gun: legs down, barrel out, two seconds of warning', 'Flak track: two spinning drums of seven barrels'], E: ['Tank: a split gun that fires a beam', 'Siege gun: claws in, its coils light one by one', 'Flak track: ten barrels, shells turning in a wheel'], F: ['Tank: walks, two great guns', 'Siege gun: unfolds, digs in, opens its claw', 'Flak track: four arms fed from a drum'] };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const shaken = (p, u, size) => (u < 0 || u > 0.7 ? p : p.map((v, i) => v + Math.sin(u * 71 + i * 2.1) * size * (1 - u / 0.7) ** 2));
/** A vehicle on the ground at [x, z] facing the wall, lying as the ground does. */
const lying = (x, z, long = 5) => Math.atan2(topAt(x - long, z) - topAt(x + long, z), 2 * long);

function tank(way, side, t) {
  const Z = -8, v = way === 'E' ? 9.5 : 8, X = (s) => 432 - v * s, x = X(t), y = topAt(x, Z), aim = 0.5 * (1 - ease((t - 2) / 1.3)) + 0.12 * Math.sin(t * 1.1) * (1 - ease((t - 2.5) / 1));
  const { pose, fx } = work(way, side, 'tank', t, { first: 1.3, every: 2.4, aim, up: 0.05, light: [-0.9, 0.6], drive: v * t, going: 1 }), world = [], bob = way === 'E' ? 0.35 + 0.18 * Math.sin(t * 2.6) : way === 'F' ? 0.12 * Math.sin((v * t * 12.566) / 6.13) : 0.05 * Math.sin(t * 23);
  for (let k = Math.floor(t / 0.1) - 13; k * 0.1 <= t; k++) { const age = (t - k * 0.1) / 1.3; if (k < 0) continue; for (const s of [-1, 1]) world.push(...smoke([X(k * 0.1) + (way === 'E' ? 0 : 5), topAt(X(k * 0.1), Z) - 0.4, Z + s * (way === 'F' ? 5.5 : 4)], age, way === 'F' ? 1.7 : 2.4, { n: 1, seed: k * 2 + s, power: way === 'F' ? 0.3 : 0.42, tone: 0xc3b59c })); }
  if (way === 'E') for (const q of [-4, 0, 4]) for (const s of [-1, 1]) world.push({ at: [x + q, y + 0.7, Z + s * 4.3], size: 3.4, wide: 1.6, tone: TONE[side].fire, power: 0.22 });
  const hit = [305, topAt(312, Z) + 8, Z]; world.push(...burst(hit, t - (way === 'E' ? 3.75 : 4.2), 5, side, 5), ...burst([x - 24, topAt(x - 24, Z + 9), Z + 9], t - 2.5, 3.4, other(side), 8), ...burst([395, topAt(395, Z - 12), Z - 12], t - 4.5, 3.4, other(side), 9));
  const k = ease((t - 1.5) / 3.2), eye = mix([x - 17, y + 6.5, Z + 19], [x + 21, y + 11, Z + 17], k).map((v, i) => v + (i === 2 ? 11 * Math.sin(k * Math.PI) : 0)), look = mix([x - 3, y + 4, Z], [x - 16, y + 5, Z - 2], k);
  return { things: [{ id: 'a', name: `${way} ${side} tank`, at: [x, Z], yaw: Math.PI / 2, tilt: [lying(x, Z), 0], up: bob, pose }], fx: [...fx.map((f) => ({ ...f, on: 'a' })), ...world], eye: shaken(eye, [1.3, 3.7].map((s) => t - s).filter((u) => u >= 0).at(-1) ?? -1, 0.28), look, fov: 50, shade: [[x - 6, Z], 46] };
}
function siege(way, side, t) {
  const X = 384, Z = -12, y = topAt(X, Z), { pose, fx } = work(way, side, 'siege', t, { from: 0.25, at: [X, y, Z] }), k = ease(t / 4.4), u = t - 4.35;
  const down = way === 'F' ? -pose.low : way === 'E' ? 0.4 - 0.9 * ease((t - 0.25) / 0.7) : 0, set = t - 0.85;
  const world = [...(set > 0 ? [[-1, 6.5], [1, 6.5]].flatMap(([s, q]) => smoke([X + 4 * s, y, Z + q], set / 1.3, 2.6, { n: 5, seed: q + s })) : [])];
  return { things: [{ id: 'a', name: `${way} ${side} siege`, at: [X, Z], yaw: Math.PI / 2, tilt: [lying(X, Z), 0], up: down, pose }], fx: [...fx.map((f) => ({ ...f, on: 'a' })), ...world], eye: shaken(mix(way === 'F' ? [X - 18, y + 8, Z + 33] : [X - 13, y + 5, Z + 21], [X - 19, y + 8.5, Z + 31], k), u, 0.6), look: mix([X - (way === 'F' ? 3 : 0), y + (way === 'F' ? 9 : 4), Z], [X - 5, y + 9.5, Z], k), fov: 48, shade: [[X, Z], 46] };
}
function flak(way, side, t) {
  const X = 398, Z = -6, y = topAt(X, Z), foe = other(side), { pose, fx } = work(way, side, 'flak', t, { aim: 0.75 - 1.15 * ease(t / FLAK), up: 0.5 + 0.18 * Math.sin(t * 1.2), reach: 90, hold: 9 });
  const k = ease(t / FLAK), a = Math.PI / 2 + 0.75 - 1.15 * k, d = 62, dir = [-Math.sin(a), 0.62, -Math.cos(a)], sky = [X + dir[0] * d, y + dir[1] * d, Z + dir[2] * d];
  const things = [{ id: 'a', name: `${way} ${side} flak`, at: [X, Z], yaw: Math.PI / 2, tilt: [lying(X, Z), 0], up: way === 'E' ? 0.35 + 0.15 * Math.sin(t * 2.4) : 0, pose }];
  for (const [i, [dx, dy, dz]] of [[0, 2, 4], [5, 7, 14], [-4, -4, 19]].entries()) { const p = [sky[0] + dx * 1.2, sky[1] + dy, sky[2] + dz]; things.push({ id: `s${i}`, name: `strafer ${foe}`, at: [p[0], p[2]], up: p[1] - topAt(p[0], p[2]), yaw: a + Math.PI * 0.5, tilt: [0.05, 0.6], pose: { speed: 1 } }); }
  return { things, fx: [...fx.map((f) => ({ ...f, on: 'a' })), ...skyFlak([sky[0], sky[1], sky[2] + 8], t, side, { n: 12, wide: 13 })], eye: mix([X + 17, y + 7, Z + 17], [X + 19, y + 5, Z + 14], k), look: mix([X - 5, y + 8, Z + 1], [X - 6, y + 11, Z - 3], k), fov: 58, shade: [[X, Z], 40] };
}
/** The film at `t` seconds. */
function moment(t) {
  const way = WAYS[Math.min(WAYS.length - 1, Math.floor(t / LONG))], u = t - WAYS.indexOf(way) * LONG, n = u < TANK ? 0 : u < TANK + SIEGE ? 1 : 2, scene = [tank, siege, flak][n](way, NAVY[way][n], u - [0, TANK, TANK + SIEGE][n]);
  return { ...scene, words: [TITLES[way], LINE[way][n]], quality: 0.93 };
}

await onYard(async (tab) => {
  const draw = async (t) => bytes(await tab.evaluate(([o, s]) => yard.shot(o, s), [moment(t), SIZE])), all = WAYS.length * LONG;
  if (stills) { mkdirSync(stills, { recursive: true }); for (let i = 0; i * 1.4 < all; i++) writeFileSync(`${stills}/${String(i).padStart(3, '0')}.jpg`, await draw(i * 1.4)); return; }
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-maxrate', '3200k', '-bufsize', '6400k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok) => ff.on('close', ok));
  for (let i = 0; i < all * FPS; i++) if (!ff.stdin.write(await draw(i / FPS))) await new Promise((ok) => ff.stdin.once('drain', ok));
  ff.stdin.end(); await done;
}, { size: SIZE, ratio: 2 });
