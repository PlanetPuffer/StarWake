// The stems set against each other, the hall's tail, and the last stage: glue, tape, loudness.
//   node docs/mockups/musicscale/mix.mjs <folder of stems> <out.wav> [folders whose stems go before the first's, the last first] [--only <group,group>] [--score loops.mjs]
import { existsSync, readFileSync } from 'node:fs';
import { RATE, biquad, convolve, db } from './dsp.mjs';
import { tail } from './hall.mjs';
import { GROUPS as PIECE } from './layers.mjs';
import { LU, finish, loudness, write } from './last.mjs';

// (A score's BEYOND: spans, s, written on only to be torn away, which do not count as loud stretches.)
// Each instrument: how loud its loudest stretch is against the drums' (LU), how much goes to the tail (dB), and its lows cut (Hz).
const BAND = {
  drums: [0, -11, 0], trombones: [-3, -7, 70], horns: [-5, -5, 90], tubas: [-9, -9, 40], organ: [-8, -8, 30], floor: [-7, -18, 0], basses: [-9, -10, 45], cellos: [-6, -8, 80], violas: [-9, -8, 150],
  violins: [-6, -6, 200], choir: [-7, -3, 140], pulse: [-11, -14, 55], metal: [-6, -8, 90], air: [-9, -12, 0], tick: [-31, -10, 800], drone: [-23, -12, 0], farHorn: [-25, -2, 120],
};
const TARGET = -16;
const args = process.argv.slice(2), score = args.includes('--score') ? args.splice(args.indexOf('--score'), 2)[1] : 'score.mjs', { AT, LENGTH, parts, time, GROUPS = PIECE, DESK = BAND, BEYOND = [] } = await import(`./${score}`), only = args.includes('--only') ? args.splice(args.indexOf('--only'), 2)[1].split(',').flatMap((g) => GROUPS[g]) : null;
const [from, to, ...before] = args, length = LENGTH * RATE;

const bus = [new Float32Array(length), new Float32Array(length)], send = new Float32Array(length);
const blows = (parts().drums ?? []).filter(({ kind, v }) => kind === 'great' && v > 0.6).map(({ at }) => at);
const duck = new Float32Array(length).fill(1); // the floor makes way for each great blow
for (const at of blows) for (let i = 0; i < 0.5 * RATE; i++) { const n = Math.floor(at * RATE) + i - 240; if (n >= 0 && n < length) duck[n] = Math.min(duck[n], 1 - 0.6 * Math.exp(-i / (0.11 * RATE)) * Math.min(1, i / 240)); }
for (const [name, [loud, far, cut]] of Object.entries(DESK)) {
  if (only && !only.includes(name)) continue;
  const file = `${[...before].reverse().concat(from).find((f) => existsSync(`${f}/${name}.f32`))}/${name}.f32`, raw = readFileSync(file), all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const [l, r, f] = [0, 1, 2].map((n) => all.slice(n * length, (n + 1) * length));
  const steps = loudness(l, r).map((p, i) => (BEYOND.some(([a, b]) => i / 10 >= a && i / 10 < b) ? 0 : p)).sort((a, b) => b - a), g = db(loud - 14 - LU(steps[Math.floor(steps.length * 0.04)]));
  const ducked = ['floor', 'pulse', 'organ', 'drone', 'air'].includes(name) && name !== 'air';
  for (const [buf, out, gain] of [[l, bus[0], g], [r, bus[1], g], [f, send, g * db(far)]]) {
    const hp = cut ? biquad('high', cut, 0.6) : (x) => x;
    for (let i = 0; i < length; i++) out[i] += hp(buf[i]) * gain * (ducked ? duck[i] : 1);
  }
}
// The tail: its lows held back, and pulled away in the silence.
const wet = [new Float32Array(length), new Float32Array(length)], hp = biquad('high', 95, 0.6), hush = AT ? time(AT.silence) : Infinity, again = AT ? time(AT.last) : Infinity;
for (let i = 0; i < length; i++) send[i] = hp(send[i]);
convolve(send, tail(), wet);
for (let i = 0; i < length; i++) {
  // what sounds a little before its beat comes back softly, not at a stroke
  const t = i / RATE, back = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, 1 - (again - t) / 0.07))), still = t < hush || t >= again ? 1 : Math.exp(-(t - hush) / 0.2);
  for (const e of [0, 1]) bus[e][i] = (bus[e][i] + wet[e][i]) * (t >= hush && t < again ? 0.02 + 0.98 * Math.min(1, Math.max(back, still * 1.2)) : 1);
}

if (only) { write(to, bus); process.exit(); }

write(to, finish(bus, TARGET));
