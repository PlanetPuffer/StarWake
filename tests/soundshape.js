// How far one sound is from another, as a picture of it: its loudness by tenths of a second and thirds of an octave. Read by
// tests/tools/soundcheck.mjs `--apart` (of the sound as it is rendered) and by tests (of a recipe of src/audio/, with no audio at all).
export const SLICE = 0.1; // seconds
const LOW = 60, STEPS = 3, BANDS = 24, FLOOR = 30; // Hz of the first band's middle, bands to an octave, how many, and the dB under its loudest that count as silence
/** Each band's middle, Hz; and what the ear takes off it, dB (A-weighting). */
const MIDDLES = Array.from({ length: BANDS }, (_, i) => LOW * 2 ** (i / STEPS));
const EAR = MIDDLES.map((f) => { const s = f * f; return 20 * Math.log10((12194 ** 2 * s * s) / ((s + 20.6 ** 2) * Math.sqrt((s + 107.7 ** 2) * (s + 737.9 ** 2)) * (s + 12194 ** 2))) + 2; });
const bandOf = (f) => Math.round(STEPS * Math.log2(f / LOW));

/** An empty picture `seconds` long: energy by slice and band. */
export const blank = (seconds) => Array.from({ length: Math.ceil(seconds / SLICE - 1e-6) }, () => new Float64Array(BANDS));
/** `energy` at `f` Hz put into slice `t` of `grid`. */
export function put(grid, t, f, energy) {
  const b = bandOf(f);
  if (grid[t] && b >= 0 && b < BANDS) grid[t][b] += energy * 10 ** (EAR[b] / 10);
}
const db = (e) => 10 * Math.log10(e + 1e-12);
/** `grid` in dB over its floor, `FLOOR` under its loudest. */
function lit(grid) {
  const top = Math.max(...grid.map((row) => Math.max(...row)));
  return grid.map((row) => Array.from(row, (e) => Math.max(0, db(e) - db(top) + FLOOR)));
}
const SILENCE = new Array(BANDS).fill(0);
/** How much of either of two pictures is not in the other: 0, the same, to 1, nothing in common; wherever within two tenths of a second they are most alike. How loud each is does not count. */
export function apart(a, b) {
  const p = lit(a), q = lit(b);
  let least = 1;
  for (let shift = -2; shift <= 2; shift++) {
    let off = 0, all = 0;
    for (let t = Math.min(0, shift); t < Math.max(p.length, q.length + shift); t++) {
      const x = p[t] ?? SILENCE, y = q[t - shift] ?? SILENCE;
      for (let i = 0; i < BANDS; i++) { off += Math.abs(x[i] - y[i]); all += Math.max(x[i], y[i]); }
    }
    least = Math.min(least, off / all);
  }
  return least;
}
const TELLS = 12; // dB under a sign's loudest in each slice: what it is known by…
const RESTS = 15; // …in the slices within so many dB of its loudest: the gaps between its beats are nothing to be hidden
/** How much of what sign `a` is known by stands over `b`, `less` dB turned down, whenever in it, from `after` seconds on, the sign begins: 0 to 1, at the worst. */
export function clear(a, b, less = 0, after = 0) {
  const best = db(Math.max(...a.map((row) => Math.max(...row))));
  let worst = 1;
  for (let from = Math.round(after / SLICE); from < b.length; from += 2) {
    let over = 0, all = 0;
    a.forEach((row, t) => {
      const top = db(Math.max(...row));
      if (top < best - RESTS) return;
      row.forEach((e, i) => { if (db(e) > top - TELLS) { all++; if (e > (b[t + from]?.[i] ?? 0) * 10 ** (-less / 10)) over++; } });
    });
    worst = Math.min(worst, over / all);
  }
  return worst;
}

/** The picture of `sound` (an entry of sounds.js) asked with `args`, `level` as loud, summed from its recipe: what each maker of kit.js would sound, and when. */
export function drawn(sound, args = [], level = 1) {
  const seconds = typeof sound.dur === 'function' ? sound.dur(...args) : sound.dur, grid = blank(seconds), STEP = 0.02;
  const env = (u, dur, { a = 0.003, hold = 0, rel = 0 } = {}) => {
    const rise = Math.min(a, dur * 0.95);
    if (u < rise) return u / rise;
    if (rel > 0) return u < dur ? 1 : Math.max(0, 1 - (u - dur) / rel);
    return u < rise + hold ? 1 : 0.001 ** ((u - rise - hold) / Math.max(0.01, dur - rise - hold));
  };
  /** `lines`: [times the pitch, share] each. */
  const sing = (lines, f0, f1, t, dur, peak, o) => {
    for (let u = STEP / 2; u < dur + (o?.rel ?? 0); u += STEP) {
      const f = f0 * (f1 / f0) ** Math.min(1, u / (o?.slide ?? dur)), e = (level * peak * env(u, dur, o)) ** 2 * STEP / 2;
      for (const [r, v] of lines) put(grid, Math.floor((t + u) / SLICE), f * r, e * v * v);
    }
  };
  const over = (n, v) => Array.from({ length: n }, (_, i) => [i + 1, v(i + 1)]).filter(([, x]) => x > 0);
  const WAVES = { sine: [[1, 1]], triangle: over(7, (n) => (n % 2 ? 0.81 / n ** 2 : 0)), square: over(15, (n) => (n % 2 ? 1.27 / n : 0)), sawtooth: over(20, (n) => 0.64 / n), thump: [[1, 0.6], [2, 0.48], [3, 0.37], [4, 0.24], [5, 0.13]] };
  const tone = (type, f0, f1, t, dur, peak, out, o) => sing(WAVES[type], f0, f1, t, dur, peak, o);
  const kit = {
    tone,
    buzz: (type, f0, f1, ratio, index, t, dur, peak, out, o) => tone(type, f0, f1, t, dur, peak, out, o),
    burst(t, dur, peak, filter, f0, f1, out, o) { // white noise, 0.33 loud over 22 kHz, and what its filter leaves of each third
      const q = o?.q ?? 1;
      const lines = Array.from({ length: 31 }, (_, i) => 2 ** ((i - 15) / STEPS)).map((r) => {
        const pass = filter === 'bandpass' ? 1 / Math.sqrt(1 + q * q * (r - 1 / r) ** 2) : filter === 'lowpass' ? 1 / Math.sqrt(1 + r ** 4) : 1 / Math.sqrt(1 + r ** -4);
        return [r, pass, r];
      });
      for (const [r, pass] of lines) sing([[r, pass * 0.82 * Math.sqrt(Math.min(1, (r * Math.sqrt(f0 * f1) * 0.232) / 22050))]], f0, f1, t, dur, peak, o);
    },
    clang: (f, t, dur, peak) => [1, 1.51, 2.31, 3.17].forEach((r, i) => tone('sine', f * r, f * r, t, dur * (1 - i * 0.2), peak * (1 - i * 0.22))),
    about: () => 1, rnd: () => 0.5,
  };
  sound.play(kit, 0, null, ...args);
  return grid;
}
