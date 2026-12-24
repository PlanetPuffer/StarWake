// The makers every sound is built from: a tone, a burst of noise, a buzz (FM) and struck metal. `tone` and `burst` take
// what src/audio/audio.js's own take, in the same order, so a recipe moves into the game as it is. Every sound starts
// and ends at zero, so none of them clicks. `out` is the node a sound plays into (see mix.js `open`).

const ATTACK = 0.003; // s; the quickest rise that does not click
const TAIL = 0.012;   // s; from the end of a decay down to nothing

/** `seconds` of noise: white, or `brown` (deeper) for rumbles. */
export function noiseBuffer(ctx, seconds, rnd, brown = false) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = rnd() * 2 - 1;
    d[i] = brown ? (last = (last + 0.02 * w) / 1.02) * 3.5 : w;
  }
  return buf;
}

/** The makers on `ctx`; `rnd` gives the small differences between one shot and the next (Math.random in the game). */
export function createKit(ctx, rnd = Math.random) {
  const white = noiseBuffer(ctx, 2, rnd), brown = noiseBuffer(ctx, 3, rnd, true);
  // A low note with its overtones: a small speaker cannot play the 50 Hz, but hearing 100, 150 and 200 the ear puts it back.
  const thump = ctx.createPeriodicWave(new Float32Array(6), Float32Array.from([0, 1, 0.8, 0.62, 0.4, 0.22]));
  /** What each sound costs: nodes and sources made, for the budget (see mix.js). */
  const made = { nodes: 0, sources: 0 };

  /** A gain that rises to `peak` in `a` seconds, holds it for `hold`, and dies away over the rest of `dur`; or, with `rel`, holds to the end of `dur` and lets go over `rel` more, so held notes run into each other. */
  function shape(t, dur, peak, out, { a = ATTACK, hold = 0, rel = 0 } = {}) {
    const g = ctx.createGain(), p = g.gain, rise = Math.min(a, dur * 0.95);
    g.connect(out);
    made.nodes++;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + rise);
    if (rel > 0) {
      p.setValueAtTime(peak, t + dur);
      p.linearRampToValueAtTime(0, t + dur + rel);
      return g;
    }
    if (hold > 0) p.setValueAtTime(peak, t + rise + hold);
    p.exponentialRampToValueAtTime(Math.max(1e-5, peak * 0.001), t + Math.max(dur, rise + hold + 0.01));
    p.linearRampToValueAtTime(0, t + Math.max(dur, rise + hold + 0.01) + TAIL);
    return g;
  }
  function run(src, t, dur, offset) {
    if (offset === undefined) src.start(t);
    else src.start(t, offset);
    src.stop(t + dur + TAIL + 0.01);
    made.nodes++;
    made.sources++;
  }

  /** An oscillator (`thump`: a low knock a laptop can play too) falling (or rising) from `f0` to `f1` hertz over `dur`; `o.slide` ends the fall sooner. */
  function tone(type, f0, f1, t, dur, peak, out, o) {
    const osc = ctx.createOscillator();
    if (type === 'thump') osc.setPeriodicWave(thump);
    else osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + (o?.slide ?? dur));
    if (o?.detune) osc.detune.value = o.detune;
    osc.connect(shape(t, dur, peak, out, o));
    run(osc, t, dur + (o?.rel ?? 0));
    return osc;
  }
  /** Noise through a filter sweeping from `f0` to `f1`; `o.q` its sharpness, `o.deep` for the brown noise. */
  function burst(t, dur, peak, filter, f0, f1, out, o) {
    const src = ctx.createBufferSource(), buf = o?.deep ? brown : white, f = ctx.createBiquadFilter();
    src.buffer = buf;
    src.loop = dur > buf.duration - 0.1;
    f.type = filter;
    if (o?.q) f.Q.value = o.q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + (o?.slide ?? dur));
    src.connect(f).connect(shape(t, dur, peak, out, o));
    made.nodes++;
    run(src, t, dur + (o?.rel ?? 0), rnd() * Math.max(0, buf.duration - dur - 0.1));
  }
  /** A tone bent by another `ratio` times its pitch, by `index` at first and dying away: glassy, or a growl when low. */
  function buzz(type, f0, f1, ratio, index, t, dur, peak, out, o) {
    const osc = tone(type, f0, f1, t, dur, peak, out, o), mod = ctx.createOscillator(), depth = ctx.createGain();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(f0 * ratio, t);
    if (f1 !== f0) mod.frequency.exponentialRampToValueAtTime(f1 * ratio, t + (o?.slide ?? dur));
    depth.gain.setValueAtTime(f0 * ratio * index, t);
    depth.gain.exponentialRampToValueAtTime(Math.max(0.01, f1 * ratio * index * 0.1), t + dur);
    mod.connect(depth).connect(osc.frequency);
    made.nodes++;
    run(mod, t, dur);
  }
  /** Struck metal: partials off the octave, the high ones gone first. */
  function clang(f, t, dur, peak, out) {
    [1, 1.51, 2.31, 3.17].forEach((r, i) => tone('sine', f * r, f * r * 0.995, t, dur * (1 - i * 0.2), peak * (1 - i * 0.22), out));
  }
  /** `share` more or less of 1, at random: no two shots alike. */
  const about = (share) => 1 + (rnd() * 2 - 1) * share;
  return { ctx, tone, burst, buzz, clang, shape, about, rnd, white, brown, made };
}
