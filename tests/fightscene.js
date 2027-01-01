// A calm piece and a fight played off line by their real players (src/audio/calm.js, fightmusic.js) as the game would drive them, and what a test hears in that: used by
// tests/fightplayer.test.js with sounds made for hearing, and by tests/tools/fightrecord.mjs with the real ones.
import { readFileSync } from 'node:fs';
import { createCalm } from '../src/audio/calm.js';
import { createFight } from '../src/audio/fightmusic.js';
import { readPack } from '../src/audio/pack.js';
import { createBars } from '../src/audio/recorded.js';
import { CALM } from '../src/audio/turns.js';
import { createRng } from '../src/core/rng.js';
import { createOffline } from './offlineaudio.js';

/** A pack file, read. */
export const packOf = (file) => { const b = readFileSync(file); return readPack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
export const calmPack = () => packOf(new URL(`../music/${CALM[0].file}`, import.meta.url));

/** Plays `seconds` of music: `script(t, game)` sets what the game is at each step of `step` s (a number, or what gives the next): `{ pack, level, hurt, paused, over }`, as fightmusic.js is told it.
 *  `wait`, the seconds a piece takes to unpack, or what gives them by its bytes and the time; Infinity, it cannot be. */
export async function playScene({ calm: quiet, fight: loud, sounds, rate, seconds, script, step = 0.025, wait = 0, each = null }) {
  const ctx = createOffline(rate), bars = createBars(), out = ctx.createGain(), waiting = [];
  out.connect(ctx.destination);
  const unpack = (bytes) => new Promise((ok, no) => {
    const s = typeof wait === 'number' ? wait : wait(bytes, ctx.currentTime);
    waiting.push({ at: ctx.currentTime + (s === Infinity ? 0 : s), done: () => (s === Infinity ? no() : ok(sounds(bytes))) });
  });
  const calm = createCalm(ctx, out, createRng(5), unpack, bars), fight = createFight(ctx, out, bars, unpack), game = { pack: null, level: 0, hurt: false, paused: false, over: false };
  const [left, right] = [new Float32Array(Math.ceil(seconds * rate)), new Float32Array(Math.ceil(seconds * rate))], levels = [], most = { layers: 0, sounds: 0 };
  let t = 0;
  while (t < seconds) {
    script(t, game, bars);
    for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].at <= t) waiting.splice(i, 1)[0].done();
    await null; await null; await null;
    const { pack, level, hurt, paused, over } = game, { currentTime: clock } = ctx;
    fight.tell(pack ? loud : null, level, hurt, paused, over);
    fight.run(clock);
    if (!game.silent) {
      if (fight.holds(clock)) calm.leave(clock, bars.bar);
      else calm.play(quiet);
      calm.run(clock);
    }
    if (fight.level() !== levels.at(-1)?.level) levels.push({ t: clock, level: fight.level() });
    most.layers = Math.max(most.layers, new Set(ctx.playing().filter((x) => x.loud > 0.0032).map((x) => x.name.split(':').slice(0, 2).join(':'))).size);
    most.sounds = Math.max(most.sounds, fight.count(loud));
    each?.(clock, { ctx, calm, fight });
    t += typeof step === 'number' ? step : step(t);
    ctx.playTo(t, left, right);
  }
  return { left, right, rate, ctx, bars, calm, fight, levels, most };
}

// ---- sounds made for hearing: a tone for each layer, with a stroke on every beat of what is struck

export const RATE = 8000;
/** The head of the pack `orchestra-fight`, as far as its player reads it. */
const loop = (bars) => ({ bars, every: bars, loop: true }), once = (bars) => ({ bars, every: 0, loop: false });
const HEAD = {
  bar: 30 / 13, spare: 0.1, piece: 4, hurt: { heart: 5, choir: 5 }, before: { lead: 1, fill: 1, big: 2 },
  levels: [{ bed: 9, pulse: 8 }, { bed: 11, run: 9 }, { bed: 8, run: 5, strings: 3, soft: -2 }, { bed: 2, run: 2, strings: 2, soft: 1, drums: 1, brass: 2 }, { bed: 0, run: 0, strings: -1, soft: 0, drums: 0, brass: -2, tune: 0 }],
  layers: { bed: loop(8), pulse: loop(8), run: loop(8), strings: loop(16), soft: loop(8), drums: loop(8), brass: loop(16), tune: loop(16), heart: loop(8), choir: loop(8), lead: once(2), fill: once(2), big: once(4), end: once(3), hold: once(4) },
};
/** How loud each is, near enough the real one's. */
const LOUD = { bed: 0.02, pulse: 0.014, run: 0.03, strings: 0.045, soft: 0.05, drums: 0.11, brass: 0.08, tune: 0.11, heart: 0.04, choir: 0.03, lead: 0.05, fill: 0.08, big: 0.09, end: 0.07, hold: 0.04 };
const CALM_LOUD = { air: 0.02, tick: 0.02, bed: 0.05, first: 0.03, second: 0.03, swell: 0.07, horn: 0.04 };

/** Packs and the sounds behind their pieces; `hz`, the tone of each layer: `fight:bed`, `calm:bed`. */
export function madeSounds() {
  const fight = { ...HEAD, layers: {} }, head = calmPack(), calm = { ...head, layers: {} }, behind = new Map(), hz = {};
  const add = (pack, kind, name, layer, loud) => {
    const long = layer.bars * pack.bar, key = `${kind}:${name}`, tone = Math.round(100 * (Object.keys(hz).length + 1) * long) / long; // whole turns in the layer's bars: a round joins the last
    hz[key] = tone;
    pack.layers[name] = { ...layer, rate: RATE, pieces: Array.from({ length: Math.ceil(layer.bars / pack.piece) }, (_, n) => { const bytes = new ArrayBuffer(1); behind.set(bytes, { key, tone, loud, layer, pack, n }); return bytes; }) };
  };
  for (const [name, loud] of Object.entries(LOUD)) add(fight, 'fight', name, HEAD.layers[name], loud);
  for (const [name, layer] of Object.entries(head.layers)) add(calm, 'calm', name, layer, CALM_LOUD[name]);
  const made = new Map();
  /** The sound: what loops is a steady tone; what is played once is a breath, a quarter as loud, and from its bar on the tone. */
  const sounds = (bytes) => {
    if (made.has(bytes)) return made.get(bytes);
    const { key, tone, loud, layer, pack, n } = behind.get(bytes), length = Math.ceil((pack.piece * pack.bar + 2 * pack.spare) * RATE), a = new Float32Array(length), whole = layer.bars * pack.bar;
    for (let i = 0; i < length; i++) {
      const t = i / RATE - pack.spare + n * pack.piece * pack.bar, here = layer.every ? 1 : t < 0 ? 0.25 : Math.min(1, 0.25 + t / 0.008) * Math.max(0, Math.min(1, (whole - t) / (0.6 * whole)));
      a[i] = Math.SQRT2 * loud * here * Math.sin(2 * Math.PI * tone * t);
    }
    const sound = { name: `${key}:${n}`, sampleRate: RATE, channels: [a] };
    made.set(bytes, sound);
    return sound;
  };
  return { fight, calm, sounds, hz };
}

// ---- hearing

const HOP = 0.01;
/** How loud the tone of `hz` is each hundredth of a second, as the sound was made: its layer's loudness. */
export function toneOf(x, rate, hz) {
  const wide = Math.round(2 * HOP * rate), hop = Math.round(HOP * rate), loud = [];
  const [c, s] = [new Float32Array(wide), new Float32Array(wide)];
  for (let i = 0; i < wide; i++) {
    const w = (1 - Math.cos(2 * Math.PI * (i + 0.5) / wide)) / wide;
    [c[i], s[i]] = [w * Math.cos(2 * Math.PI * hz * i / rate), w * Math.sin(2 * Math.PI * hz * i / rate)];
  }
  for (let k = 0; k * hop + hop <= x.length; k++) { // centred on k hundredths
    let [a, b] = [0, 0];
    const from = k * hop - wide / 2;
    for (let i = Math.max(0, -from); i < wide && from + i < x.length; i++) { const v = x[from + i]; a += v * c[i]; b += v * s[i]; }
    loud.push(Math.hypot(a, b) * Math.SQRT2);
  }
  return loud;
}
/** The loudness of each half second, in dB, a tenth of a second apart; `to`, how far to hear. */
export function halves({ left, right, rate }, to = left.length / rate) {
  const n = Math.round(rate / 10), tenths = [];
  for (let i = 0; i + n <= Math.min(left.length, to * rate); i += n) { let sum = 0; for (let j = i; j < i + n; j++) sum += left[j] ** 2 + right[j] ** 2; tenths.push(sum / 2 / n); }
  return tenths.slice(4).map((_, i) => 10 * Math.log10(tenths.slice(i, i + 5).reduce((a, b) => a + b) / 5 + 1e-9));
}
/** The most that falls from one half second to the next, in dB, and the time it falls at. */
export function largestFall(loud) {
  let most = { dB: 0, at: 0 };
  for (let i = 5; i < loud.length; i++) if (loud[i - 5] - loud[i] > most.dB) most = { dB: loud[i - 5] - loud[i], at: i / 10 };
  return most;
}
/** What is heard above every tone, where a corner or a cut shows: its loudest within each hundredth of a second. */
export function clicks(x, rate, above) {
  const TAPS = 63, h = Array.from({ length: TAPS }, (_, i) => { const n = i - (TAPS - 1) / 2, f = above / rate; return (n ? -Math.sin(2 * Math.PI * f * n) / (Math.PI * n) : 1 - 2 * f) * (0.42 + 0.5 * Math.cos(2 * Math.PI * n / (TAPS + 1)) + 0.08 * Math.cos(4 * Math.PI * n / (TAPS + 1))); });
  const hop = Math.round(HOP * rate), loud = [];
  for (let i = TAPS; i < x.length; i++) { let y = 0; for (let j = 0; j < TAPS; j++) y += h[j] * x[i - j]; const k = Math.floor((i - TAPS / 2) / hop); loud[k] = Math.max(loud[k] ?? 0, Math.abs(y)); }
  return loud;
}
