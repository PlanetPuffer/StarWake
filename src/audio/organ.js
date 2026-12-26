// The Organ's sounds (docs/superpowers/specs/2026-12-25-organ-design.md §4): entries of sounds.js. When each is heard is
// organear.js's.
const CHORD = [73.4, 110, 146.8, 174.6], THIN = [587, 698, 880]; // its horns' notes, and its satellites'
const RANKS = [[2, 0.05], [4, 0.03], [6, 0.014]]; // the horns' higher pipes, by times the note and how loud: what small speakers have of them

export const ORGAN_SOUNDS = Object.freeze({
  /** Its mouths filling, a second of it: a low organ chord swelling till it leaves, its satellites' thin high voices over it, or (`voice` 'satellites') those alone. */
  hornsSwell: { bus: 'warn', takes: 1, dur: 1.06, duck: 'warn', hold: 0.6, play(k, t, out, voice) {
    if (voice !== 'satellites') {
      for (const [i, f] of CHORD.entries()) for (const off of [0.997, 1.004]) k.tone(i ? 'triangle' : 'thump', f * off, f * off, t, 1, 0.07 - 0.01 * i, out, { a: 0.9, rel: 0.05 });
      for (const [i, f] of CHORD.entries()) for (const [up, peak] of RANKS) k.tone('triangle', f * up * (i % 2 ? 1.002 : 0.998), f * up, t, 1, peak, out, { a: 0.9, rel: 0.05 });
      k.burst(t, 1, 0.12, 'lowpass', 160, 700, out, { deep: true, a: 0.9 });
    }
    if (voice !== 'horns') for (const f of THIN) k.buzz('sine', f * 0.985, f, 2, 0.5, t, 1.04, voice === 'chord' ? 0.022 : 0.045, out, { a: 0.85 });
  } },
  /** A loose satellite's mouth filling, the `takes` seconds till it has its spot: its thin voices sliding up… */
  satelliteSeeks: { bus: 'warn', takes: 1, dur: (takes) => takes + 0.06, play(k, t, out, takes) {
    for (const f of THIN) k.buzz('triangle', f * 0.5, f * 0.94, 7, 0.5, t, takes, 0.04, out, { a: 0.4 * takes });
  } },
  /** …and from the moment it has it they hold, a third higher and harder, till it sings (`takes` seconds): move now. */
  satelliteAims: { bus: 'warn', takes: 1, dur: (takes) => takes + 0.08, duck: 'warn', hold: 0.3, play(k, t, out, takes) {
    k.tone('sine', 1760, 1760, t, 0.07, 0.1, out, { a: 0.004 });
    for (const f of THIN) for (const off of [0.997, 1.003]) k.tone('triangle', f * 1.26 * off, f * 1.26 * off, t, takes, 0.035, out, { a: 0.02, rel: 0.06 });
  } },
  /** Sound leaving it: a deep thump out of the great horns and the air it shoves; a satellite's alone is small and high. */
  soundLeaves: { bus: 'blasts', takes: 1, dur: (great) => (great ? 1.3 : 0.5), play(k, t, out, great) {
    k.tone('thump', great ? 76 : 190, great ? 27 : 84, t, great ? 0.8 : 0.3, great ? 0.46 : 0.2, out, { slide: great ? 0.3 : 0.12 });
    k.burst(t, great ? 1.3 : 0.5, great ? 0.3 : 0.14, 'lowpass', great ? 1100 : 2400, great ? 90 : 400, out, { deep: great });
    if (great) for (const f of CHORD) k.tone('triangle', f, f * 0.94, t, 0.7, 0.05, out); } },
  /** Its side jets catching the shove, a moment after it: a bank's hiss, opening hard and dying away. */
  jetsCatch: { bus: 'ships', takes: 0, dur: 1.05, play(k, t, out) {
    k.burst(t + 0.3, 0.75, 0.17, 'bandpass', 3400, 1500, out, { q: 0.8, a: 0.05 });
    k.burst(t + 0.3, 0.6, 0.12, 'lowpass', 700, 200, out, { deep: true, a: 0.04 }); } },
  /** A front coming at you, a moment of its hum: run into the next, each higher as it nears, from step 0 to 5. */
  soundNears: { bus: 'warn', takes: 1, dur: 0.3, play(k, t, out, step) {
    const f = 98 * 1.19 ** step;
    k.tone('triangle', f, f * 1.03, t, 0.2, 0.09, out, { a: 0.07, rel: 0.09 });
    for (const [up, peak] of [[2.01, 0.05], [4.02, 0.035]]) k.tone('sine', f * up, f * up * 1.03, t, 0.2, peak, out, { a: 0.07, rel: 0.09 }); } },
  /** It goes through your hull, which rings like a struck bell: the knock, and its notes dying away one by one. The deeper it bit (`deep`, 1 to 6, sim/organfront.js RINGING), the harder. */
  hullRings: { bus: 'hits', takes: 1, dur: 2.4, gap: 0.12, duck: 'warn', hold: 0.5, play(k, t, out, deep) {
    const hard = 1 + 0.16 * (deep - 1);
    k.tone('thump', 130, 60, t, 0.2, 0.3 * hard, out, { slide: 0.1 });
    const f = 233 * k.about(0.015);
    [[0.5, 2.4, 0.08], [1, 2.2, 0.14], [1.19, 1.8, 0.1], [2, 1.3, 0.08], [2.74, 0.8, 0.06], [4.07, 0.35, 0.04]].forEach(([r, dur, peak]) => k.tone('sine', f * r, f * r * 0.998, t, dur, peak * hard, out)); } },
  /** The doors of its keel, all the way back: old iron dragging, its teeth catching, and a clang as they stop. */
  keelOpens: { bus: 'ships', takes: 0, dur: 3.1, play(k, t, out) {
    k.burst(t, 2.5, 0.2, 'bandpass', 210, 330, out, { q: 2.2, a: 0.25 });
    k.burst(t, 2.5, 0.16, 'lowpass', 150, 90, out, { deep: true, a: 0.3 });
    k.buzz('sawtooth', 58, 71, 9, 0.35, t, 2.5, 0.05, out, { a: 0.3 });
    for (let i = 0; i < 12; i++) k.burst(t + 0.15 + i * 0.19, 0.06, 0.09, 'bandpass', 900 * k.about(0.2), 500, out, { q: 3 });
    k.tone('thump', 95, 40, t + 2.5, 0.45, 0.34, out, { slide: 0.15 });
    for (const f of [311, 466, 702]) k.tone('triangle', f, f * 0.995, t + 2.5, 0.55, 0.035, out); } },
  /** A wave let go: five rails running at once. */
  railsRun: { bus: 'ships', takes: 0, dur: 1.9, play(k, t, out) {
    k.burst(t, 1.6, 0.15, 'bandpass', 500, 1500, out, { q: 1.4, a: 0.2 });
    for (let i = 0; i < 5; i++) k.tone('thump', 170, 80, t + 0.05 * i, 0.12, 0.13, out, { slide: 0.06 });
    k.tone('thump', 140, 60, t + 1.65, 0.2, 0.2, out, { slide: 0.08 }); } },
  /** Its sound going over a guard, which rings: a small bright chime, never two the same. */
  guardRings: { bus: 'ships', takes: 0, dur: 1.12, gap: 0.09, play(k, t, out) {
    const f = 1175 * k.about(0.06);
    for (const [r, dur, peak] of [[1, 1.1, 0.06], [2.76, 0.6, 0.03], [5.4, 0.25, 0.015]]) k.tone('sine', f * r, f * r, t, dur, peak, out); } },
  /** An Anvil's shell is due: two quick high ticks. */
  shellDue: { bus: 'ships', takes: 0, dur: 0.24, gap: 0.15, play(k, t, out) {
    for (const [at, f] of [[0, 1480], [0.12, 1865]]) k.tone('triangle', f, f, t + at, 0.09, 0.05, out, { a: 0.004 }); } },
});
