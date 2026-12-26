// The third round's film: node docs/mockups/vehicle-look/round-3/film.mjs <out.mp4> [--stills <dir>: a frame each second, no film]
// Each of the Compact's three walks up to the wall, leaps it on its jets, lands and fires at the radar; then the Hegemony's makes the same leap.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { bytes, onYard } from '../round-2/bench.mjs';
import { TIMES, moment, spot } from './leap.js';

const args = process.argv.slice(2), flag = args.indexOf('--stills'), stills = flag >= 0 ? args.splice(flag, 2)[1] : null, [out] = args, FPS = 60, SIZE = [1280, 720];
const LINE = { G: ['G. Three legs', 'A lance slung under its belly, a head that looks about, three round jets'], H: ['H. Four blade legs', 'The split gun along its back, a great round jet at each flank'], J: ['J. Two legs', 'A beam gun at each shoulder, two jets on its back'], F: ['The Hegemony\u2019s stalker', 'The same leap, on jet packs of its own make'] };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const LONG = Object.fromEntries(Object.entries(TIMES).map(([w, T]) => [w, T.fire.at(-1) + 1.4])), ALL = Object.values(LONG).reduce((a, b) => a + b), at = (u, v, h) => { const [x, z] = spot(u, v); return [x, 200 + h, z]; };
/** The eye and where it looks, `t` seconds into walker `way`'s part, the walker being at `p`. */
function camera(way, t, p) {
  const T = TIMES[way], over = T.go + 0.95, fire = T.up - 0.15, tall = way === 'F' || way === 'H' ? 0 : 3, shake = (since, size) => (since < 0 || since > 0.6 ? 0 : size * (1 - since / 0.6) ** 2);
  let eye, look, fov = 50;
  if (t < over) { const k = ease(t, T.stop - 0.6, T.go + 0.2); eye = mix(at(33 - 2.5 * t, -25, 5 + tall / 2), at(42, -34, 6), k); look = mix([p[0], p[1] + 5 + tall, p[2]], mix([p[0], p[1] + 5, p[2]], at(10, 0, 14), 0.3), k); }
  else if (t < fire) { const k = ease(t, over, T.land); eye = at(-49, -19, 6); look = mix([p[0], p[1] + 5, p[2]], at(-27, 0, 6 + tall), k); fov = 36 + 20 * k; }
  else { const k = ease(t, fire, LONG[way]); eye = mix(at(-7, -27, 15), at(-3, -31, 17), k); look = at(-39, 0, 11 + tall); fov = 56; }
  const s = shake(t - T.land, 0.7) + shake(t - T.go, 0.3) + TIMES[way].fire.reduce((n, f) => n + shake(t - f, 0.25), 0);
  return { eye: eye.map((v, i) => v + s * Math.sin(t * 73 + i * 2.1)), look: look.map((v, i) => v + 0.6 * s * Math.sin(t * 61 + i * 1.7)), fov };
}
/** The film at `t` seconds. */
function frame(t) {
  let way = 'G'; for (const w of ['G', 'H', 'J', 'F']) { way = w; if (t < LONG[w]) break; if (w !== 'F') t -= LONG[w]; }
  const m = moment(way, t);
  return { state: 'yard3', things: [m.thing], fx: m.fx, ...camera(way, t, m.at), shade: [[m.at[0], m.at[2]], 46], words: LINE[way], quality: 0.93 };
}

await onYard(async (tab) => {
  const draw = async (t) => bytes(await tab.evaluate(([o, s]) => yard.shot(o, s), [frame(t), SIZE]));
  if (stills) { mkdirSync(stills, { recursive: true }); for (let i = 0; i < ALL; i++) writeFileSync(`${stills}/${String(i).padStart(3, '0')}.jpg`, await draw(i)); return; }
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-maxrate', '3800k', '-bufsize', '7600k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok) => ff.on('close', ok));
  for (let i = 0; i < ALL * FPS; i++) if (!ff.stdin.write(await draw(i / FPS))) await new Promise((ok) => ff.stdin.once('drain', ok));
  ff.stdin.end(); await done;
}, { size: SIZE, ratio: 2, page: 'round-3/page.js' });
