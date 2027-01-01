// Communion's sounds (the boss design, "Communion": "it does not work without them"): entries of sounds.js. Voices say names
// from all sides, low, slowed and laid over each other; one breath of 6 s lies under them; the sky tears; and out of a
// silence comes one chord, as long as the light. When each is heard is communionear.js's.
//
// A voice here is a throat (a saw, a little rough) through three bands that move as a mouth does from vowel to vowel
// (VOWELS, Hz), and the hiss of an s or an sh between.
const VOWELS = Object.freeze({ a: [700, 1120, 2450], e: [470, 1750, 2500], i: [310, 2150, 2900], o: [450, 820, 2400], u: [330, 700, 2300], n: [250, 1100, 2200], r: [420, 1150, 1600], '-': [260, 900, 2100] });
const BANDS = Object.freeze([[1, 7], [0.5, 9], [0.16, 11]]); // how loud each band is, and how narrow
/** The names, as they are said: mouth after mouth, `s` a hiss on the way to the next. In the order of FRIENDS (sim/starwakecommunion.js). */
export const SAID = Object.freeze({ PATIENCE: '-eisun-', WREN: 'uren', HOME: 'ooun', ASH: 'aas', MARGIT: 'narsi-', ODELL: 'oode-', IONA: 'iouna', KEPT: '-ees-' });
const WAYS = Object.values(SAID);
/** Everybody's chord: an open fifth on a low D, and what lies over it. */
const CHORD = Object.freeze([[73.4, 0.075], [110, 0.06], [146.8, 0.05], [220, 0.034], [293.7, 0.022], [369.9, 0.013], [440, 0.01]]);

/** One voice at `f` Hz saying `way` over `dur` seconds from `t`. */
function voice(k, t, out, way, f, dur, peak) {
  const { ctx } = k, throat = ctx.createGain(), hisses = [...way].flatMap((m, i) => (m === 's' ? [i] : [])), mouths = [...way].map((m, i) => VOWELS[m] ?? VOWELS[way[i - 1]]), step = dur / way.length;
  k.made.nodes += 7;
  BANDS.forEach(([loud, q], b) => {
    const band = ctx.createBiquadFilter(), g = ctx.createGain();
    band.type = 'bandpass';
    band.Q.value = q;
    band.frequency.setValueAtTime(mouths[0][b], t);
    mouths.forEach((m, i) => band.frequency.linearRampToValueAtTime(m[b], t + (i + 0.5) * step));
    g.gain.value = loud;
    throat.connect(band).connect(g).connect(out);
  });
  for (const off of [0.994, 1.007]) k.tone('sawtooth', f * 1.05 * off, f * 0.9 * off, t, dur, peak, throat, { a: 0.28 * dur, hold: 0.2 * dur });
  k.burst(t, dur, peak * 0.5, 'bandpass', 900, 700, throat, { a: 0.3 * dur }); // the breath in it
  for (const i of hisses) k.burst(t + (i - 0.2) * step, 1.2 * step, peak * 0.16, 'bandpass', 4300, 3300, out, { q: 1.2, a: 0.5 * step });
}

export const COMMUNION_SOUNDS = Object.freeze({
  /** The sky opens: your own noise is drawn out of the air, and something very large lets itself down round you. */
  communionOpens: { bus: 'ships', takes: 0, dur: 7.02, duck: 'held', hold: 7, sure: true, play(k, t, out) {
    k.burst(t, 6.4, 0.2, 'lowpass', 900, 90, out, { deep: true, a: 3.2 });
    for (const [f, peak] of [[110, 0.05], [116.5, 0.035], [164.8, 0.022]]) k.tone('triangle', f, f * 0.5, t, 7, peak, out, { a: 3 });
    k.tone('thump', 58, 41, t, 7, 0.1, out, { a: 3.6 });
  } },
  /** One breath, 6 s of it: in for three, out for three. */
  communionBreath: { bus: 'ships', takes: 0, dur: 6.1, sure: true, play(k, t, out) {
    k.burst(t, 3, 0.1, 'bandpass', 260, 760, out, { q: 0.9, a: 2.4 });
    k.burst(t + 2.75, 3.3, 0.16, 'lowpass', 620, 170, out, { deep: true, a: 0.7 });
    k.tone('thump', 41, 52, t, 3.1, 0.075, out, { a: 2.2 });
    k.tone('thump', 52, 39, t + 2.9, 3.1, 0.075, out, { a: 0.5 });
  } },
  /** Name `who` (of FRIENDS) said by `many` voices at once, none quite together. */
  communionName: { bus: 'ships', takes: 2, dur: (who, many) => 2.82 + 0.4 * (many - 1), play(k, t, out, who, many) {
    const way = WAYS[who % WAYS.length];
    for (let i = 0; i < many; i++) voice(k, t + 0.4 * i, out, way, [92, 123, 69, 155][(who + i) % 4] * k.about(0.03), 2.8, 0.12 / Math.sqrt(many));
  } },
  /** A strip torn out of the sky: a wet rip, its strands stretching and snapping, and cold air behind it. */
  communionTears: { bus: 'blasts', takes: 0, dur: 2.12, duck: 'big', hold: 0.5, play(k, t, out) {
    k.burst(t, 0.9, 0.34, 'bandpass', 420, 1700, out, { q: 0.8, a: 0.05 });
    k.burst(t, 1.3, 0.3, 'lowpass', 520, 120, out, { deep: true });
    k.tone('thump', 96, 38, t, 0.8, 0.2, out, { slide: 0.4 });
    for (let i = 0; i < 9; i++) { const at = t + 0.12 + 0.11 * i * k.about(0.3); k.burst(at, 0.05, 0.12, 'bandpass', 1500 * k.about(0.4), 700, out, { q: 2.5 }); k.tone('triangle', 520 * k.about(0.3), 190, at, 0.07, 0.05, out); }
    k.burst(t + 0.5, 1.6, 0.045, 'highpass', 5200, 3000, out, { a: 0.5 });
  } },
  /** The third hit: nothing at all for a second and a half; then, as the beams come, everybody at once, one chord, which goes with the light. */
  communionLight: { bus: 'ships', takes: 0, dur: 8.92, duck: 'stilled', hold: 7.2, sure: true, play(k, t, out) {
    const at = t + 1.5;
    for (const [f, peak] of CHORD) for (const off of [0.997, 1.0035]) k.tone(f < 120 ? 'thump' : 'triangle', f * off, f * off, at, 7.4, peak * 0.6, out, { a: 2.3, hold: 2.6 });
    for (const [f, way] of [[110, 'aaoo'], [146.8, 'ooaa'], [220, 'aaaa']]) voice(k, at + 0.2, out, way, f, 6.6, 0.06);
    k.burst(at + 1, 5.6, 0.03, 'bandpass', 2400, 5200, out, { q: 0.7, a: 2.8 });
  } },
  /** The hint before it: your own name for a star, said once, close by your ear. */
  communionHint: { bus: 'ships', takes: 0, dur: 2.92, message: true, play(k, t, out) { voice(k, t, out, WAYS[2], 104, 2.9, 0.1); } },
});
