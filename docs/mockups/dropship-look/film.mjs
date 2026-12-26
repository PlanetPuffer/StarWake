// The dropships' film: node docs/mockups/dropship-look/film.mjs <out.mp4> [--stills <dir>: one frame every 1.2 s, no film] [--part a b: only from a to b seconds]
// `--mix`: the Compact's own two mixed after that, slower. Each of the six in turn comes down, opens and lets its load go: three vehicles, or a stalker.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { topAt } from '../../../src/gen/baseplan.js';
import { bytes, onYard } from './bench.mjs';
import { smoke } from './cargo/works.js';
import { aboard, ease, mix, shots } from './scene.js';

const args = process.argv.slice(2), take = (f, n) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, n + 1).slice(1); }, stills = take('--stills', 1)?.[0], part = take('--part', 2)?.map(Number), own = take('--mix', 0), [file] = args;
const FPS = 60, SIZE = [1280, 720], SLOW = own ? 1.78 : 1, LONG = 7.4 * SLOW, X = 424, Z = -8, Y = topAt(X, Z);
const SCENES = own ? [['mixA', 'compact', 'three', 'A. The fans outside', 'They tilt flat to land, the deck is winched down'], ['mixB', 'compact', 'stalker', 'B. The fans built in', 'The same deck, with a stalker on it']] : [
  ['claw', 'hegemony', 'three', '1. Claws, the Hegemony', 'Its arms let go and become its legs'], ['claw', 'compact', 'stalker', '1. Claws, the Compact', 'A stalker, hung beneath it'],
  ['jaw', 'hegemony', 'three', '2. Jaws, the Hegemony', 'The nose opens, the lower jaw is the ramp'], ['jaw', 'compact', 'three', '2. Jaws, the Compact', 'The nose parts in two, a ramp slides out'],
  ['raft', 'hegemony', 'three', '3. Rafts, the Hegemony', 'The whole deck is winched down'], ['raft', 'compact', 'stalker', '3. Rafts, the Compact', 'The same deck with a stalker'],
];
/** The film at `t` seconds. */
function moment(t) {
  const n = Math.min(SCENES.length - 1, Math.floor(t / LONG)), [way, side, load, title, line] = SCENES[n], real = t - n * LONG, u = real / SLOW, claw = way === 'claw', TOUCH = 2.7, down = 1 - (1 - Math.min(1, u / TOUCH)) ** 2.1;
  const high = Y + 56 * (1 - down), ahead = 66 * (1 - down) ** 1.15, open = claw ? ease((u - 1.75) / 1.1) : ease((u - 2.6) / 1.7), start = claw ? 3.3 : 4.1, v = own ? 11 : 15;
  const go = (d) => { const s = Math.max(0, (u - start - d) * SLOW); return v * (s < 0.6 ? s * s / 1.2 : s - 0.3); }, drive = load === 'stalker' ? [0.85 * go(-0.1), 20 * Math.max(0, u - start + 0.8), 0] : way === 'raft' || own ? [go(0), go(0.35), go(0.7)] : [go(0), go(0.75), go(1.5)];
  const gun = shots(way, side, (u - (way === 'raft' || own ? 5.9 : 5.3)) * SLOW), flip = n % 2 ? -1 : 1, k = ease(u / LONG);
  const pose = { act: 1, tilt: ease((u - 0.35) / 1.5), legs: ease((u - 1.3) / 1.1), open, time: real, burn: mix(17, 11, ease(u / 1.6)) * (1 - ease((u - 2.7) / 0.9)), turrets: [{ yaw: 0.5 * Math.sin(u * 1.1) * (1 - ease((u - 4.2) / 0.8)) + 0.06, pitch: 0.12, kick: gun.kick[0] }, { yaw: -0.7 * Math.cos(u * 0.8) * (1 - ease((u - 4.2) / 0.8)) - 0.08, pitch: 0.18, kick: gun.kick[1] }] };
  const x = X + ahead, things = aboard(way, side, { at: [x, Z], high, yaw: Math.PI / 2, tilt: [0.16 * (1 - down) * Math.sin(Math.min(1, u / TOUCH) * Math.PI) * 2, flip * 0.12 * (1 - down)], pose, load, drive, unfold: ease((u - start + 0.5) / 0.7) });
  const dust = [];
  for (let i = Math.floor(u / 0.12) - 14; i * 0.12 <= u; i++) { const at = i * 0.12; if (at < 1.5 || at > 3.1) continue; const a = i * 2.4, r = (own ? 33 : 20) + 9 * (i % 3); if (own && Math.abs(Math.sin(a) * r) < 28) continue; dust.push(...smoke([X + 6 + Math.cos(a) * r, Y, Z + Math.sin(a) * r], (u - at) / 1.65, 11, { n: 4, seed: i * 3, power: 0.5, spread: 1.5 })); }
  if (way === 'jaw') dust.push({ on: 'ship', at: [0, 12, -8], size: 16, tone: side === 'compact' ? 0x9fd4ff : 0xffb45e, power: 0.16 * open });
  const eye = [mix(X - 92, X - 70, k), Y + (own ? mix(15, 40, k) : mix(9, 21, k)), Z + flip * mix(62, 47, k)], look = [mix(x - 6, X - 16, ease(u / 2.6)), mix(high + 14, Y + 13, ease(u / 3)), Z];
  return { things, fx: [...gun.fx, ...dust], eye, look, fov: mix(48, 52, k), shade: [[X, Z], 95], words: [title, line], quality: 0.93 };
}
await onYard(async (tab) => {
  const draw = async (t) => bytes(await tab.evaluate(([o, s]) => yard.shot(o, s), [moment(t), SIZE])), all = SCENES.length * LONG;
  if (stills) { mkdirSync(stills, { recursive: true }); for (let i = 0; i < SCENES.length * 6; i++) writeFileSync(`${stills}/${String(i).padStart(3, '0')}.jpg`, await draw(Math.floor(i / 6) * LONG + [0.6, 1.8, 2.8, 4.1, 5.5, 7.2][i % 6] * SLOW)); return; }
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-maxrate', '3400k', '-bufsize', '6800k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok) => ff.on('close', ok));
  const [from, to] = part ?? [0, all];
  for (let i = Math.round(from * FPS); i < Math.round(to * FPS); i++) if (!ff.stdin.write(await draw(i / FPS))) await new Promise((ok) => ff.stdin.once('drain', ok));
  ff.stdin.end(); await done;
}, { size: SIZE, ratio: 1 });
