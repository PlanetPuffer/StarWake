// Everything you fire or switch on, each with a voice of its own: `play(k, t, out, x)` on the makers of kit.js, `x` from
// 0 (level 1) to 1 (level 5). A shot is a snap (the first 10 ms, what says which gun), a body (its kind of damage) and a
// tail; levels add weight below and length behind, never more top, so a fast gun does not tire you.
//   energy     a clean falling pitch with a little glass in it
//   kinetic    a crack and a knock, no pitch to speak of
//   explosive  a low push of air
//   acid       wet: noise with bubbles in it
const mid = (a, b, x) => a + (b - a) * x;

/** Little bubbles rising through a wet sound: `n` of them within `dur`. */
function bubbles(k, t, dur, n, peak, out, low = 380, high = 1500) {
  for (let i = 0; i < n; i++) {
    const f = low + (high - low) * k.rnd(), at = t + dur * (i + k.rnd() * 0.7) / n;
    k.tone('sine', f, f * 1.8, at, 0.035 + 0.02 * k.rnd(), peak * (0.6 + 0.4 * k.rnd()), out, { a: 0.006 });
  }
}
/** A crackle: `n` splinters of noise within `dur`, thinning out. */
function crackle(k, t, dur, n, peak, out, f = 2600) {
  for (let i = 0; i < n; i++) k.burst(t + dur * (i / n) ** 1.4 + 0.004 * k.rnd(), 0.009 + 0.008 * k.rnd(), peak * (1 - 0.7 * i / n), 'bandpass', f * (0.7 + 0.9 * k.rnd()), f * 0.6, out, { q: 1.5 });
}

/** The three takes of the gun heard most. */
export const PULSE_TAKES = Object.freeze({
  /** A: a bolt let go. Round, a falling note, little noise. */
  bolt(k, t, out, x) {
    const f = mid(980, 820, x) * k.about(0.04);
    k.buzz('sine', f, f * 0.3, 2, 0.9, t, mid(0.1, 0.13, x), 0.15, out, { slide: 0.07 });
    k.burst(t, 0.014, 0.07, 'highpass', 4200, 3000, out);
    k.tone('thump', mid(210, 170, x), 70, t, mid(0.06, 0.12, x), mid(0.09, 0.2, x), out);
    if (x > 0) k.burst(t + 0.012, 0.09, 0.05 * x, 'bandpass', 1500, 500, out);
  },
  /** B: a crack. Shorter, drier, more snap than note. */
  crack(k, t, out, x) {
    const f = mid(1500, 1250, x) * k.about(0.05);
    k.burst(t, 0.022, 0.15, 'bandpass', 3400, 1500, out, { q: 0.8 });
    k.tone('triangle', f, f * 0.16, t, mid(0.055, 0.075, x), 0.15, out);
    k.tone('thump', mid(240, 190, x), 75, t, mid(0.05, 0.1, x), mid(0.1, 0.22, x), out);
  },
  /** C: a low thrum, the ship itself kicking. */
  thrum(k, t, out, x) {
    const f = mid(430, 340, x) * k.about(0.03);
    k.buzz('triangle', f, f * 0.42, 1.5, 1.6, t, mid(0.11, 0.15, x), 0.17, out);
    k.burst(t, 0.012, 0.06, 'highpass', 3000, 2400, out);
    k.tone('thump', mid(150, 120, x), 52, t, mid(0.09, 0.15, x), mid(0.13, 0.24, x), out);
  },
});

/** Your guns and secondaries. `rate` and `gap`: how the listening page fires them (shots a second, or seconds between). */
export const WEAPONS = Object.freeze({
  pulse: { name: 'Pulse blasters', kind: 'energy', rate: [8, 12], dur: 0.14, play: PULSE_TAKES.bolt },
  scatter: { name: 'Scatter gun', kind: 'kinetic', rate: [2.2, 3], dur: 0.4,
    play(k, t, out, x) { // a slam, the pellets fanning out, and the breech closing
      k.tone('thump', mid(150, 120, x), 38, t, mid(0.2, 0.3, x), mid(0.34, 0.46, x), out);
      k.burst(t, mid(0.13, 0.2, x), 0.26, 'lowpass', mid(3600, 2800, x), 260, out);
      crackle(k, t + 0.015, 0.1, 7, 0.09, out, 3000);
      k.clang(520 * k.about(0.03), t + 0.17, 0.05, 0.025, out);
    } },
  rail: { name: 'Rail driver', kind: 'kinetic', rate: [1.4, 2], dur: 0.8,
    play(k, t, out, x) { // the crack, the rails ringing, and the air closing behind the slug
      k.burst(t, 0.03, 0.3, 'highpass', 6500, 2600, out);
      k.tone('thump', mid(170, 135, x), 36, t, mid(0.26, 0.4, x), mid(0.34, 0.46, x), out, { slide: 0.12 });
      k.clang(mid(980, 860, x) * k.about(0.01), t + 0.004, mid(0.4, 0.65, x), 0.045, out);
      k.burst(t + 0.02, mid(0.35, 0.6, x), 0.09, 'bandpass', 3800, 420, out, { q: 1.2 });
    } },
  needlegun: { name: 'Needle gun', kind: 'kinetic', rate: [12, 16], dur: 0.06,
    play(k, t, out, x) { // a stitch: tiny and dry, a little lower when it is strong
      const f = mid(3000, 2400, x) * k.about(0.08);
      k.burst(t, 0.018, 0.13, 'bandpass', f * 1.6, f, out, { q: 1.4 });
      k.tone('triangle', f * 0.5, f * 0.28, t, 0.026, 0.075, out);
      k.tone('sine', 260, 120, t, mid(0.025, 0.045, x), mid(0.04, 0.11, x), out);
    } },
  arccaster: { name: 'Arc caster', kind: 'energy', rate: [6, 8], dur: 0.16,
    play(k, t, out, x) { // a spark tearing: splinters over a mains buzz
      crackle(k, t, mid(0.07, 0.12, x), mid(6, 10, x) | 0, 0.17, out, 2900);
      k.buzz('sawtooth', 118 * k.about(0.05), 96, 3.02, 1.5, t, mid(0.08, 0.12, x), mid(0.06, 0.1, x), out);
      if (x > 0) k.tone('thump', 140, 52, t, 0.12, 0.2 * x, out);
    } },
  ricochet: { name: 'Ricochet gun', kind: 'kinetic', rate: [2.4, 3], dur: 0.3,
    play(k, t, out, x) { // a hammer on an anvil
      k.burst(t, 0.02, 0.2, 'bandpass', 2600, 1200, out, { q: 0.8 });
      k.tone('triangle', mid(520, 440, x) * k.about(0.03), 150, t, 0.07, 0.14, out);
      k.clang(mid(700, 610, x) * k.about(0.02), t, mid(0.14, 0.24, x), 0.04, out);
      k.tone('thump', mid(165, 135, x), 46, t, mid(0.14, 0.24, x), mid(0.24, 0.38, x), out);
    } },
  beamcarbine: { name: 'Beam carbine', kind: 'energy', hold: 1.6, dur: 1.8,
    play(k, t, out, x, held = 1.6) { // two notes beating against each other, opening as the beam warms
      const f = mid(174, 146, x), len = held + 0.18, warm = mid(0.6, 0.25, x);
      for (const [r, p] of [[1, 0.1], [1.503, 0.06], [2.006, mid(0.02, 0.05, x)]]) k.tone('triangle', f * r * 0.82, f * r, t, len, p, out, { a: 0.03, hold: held - 0.05, slide: warm });
      k.burst(t, len, 0.035, 'bandpass', 1800, 4200, out, { a: warm, hold: held - warm, q: 1.5, slide: warm });
      k.burst(t, 0.03, 0.09, 'highpass', 3800, 2600, out);
      if (x > 0) k.tone('thump', f / 2, f / 2, t, len, 0.12 * x, out, { a: 0.05, hold: held - 0.1 });
    } },
  massdriver: { name: 'Mass driver', kind: 'kinetic', rate: [6, 8], dur: 0.16,
    play(k, t, out, x) { // a press at work: iron, short, always the same beat
      k.burst(t, 0.016, 0.16, 'bandpass', 1900, 900, out, { q: 0.9 });
      k.buzz('square', mid(210, 175, x) * k.about(0.025), 88, 1.41, 0.7, t, 0.075, 0.09, out);
      k.tone('thump', mid(135, 110, x), 44, t, mid(0.1, 0.15, x), mid(0.26, 0.4, x), out);
      k.clang(1240 * k.about(0.03), t + 0.03, 0.045, 0.012, out);
    } },
  acidsprayer: { name: 'Acid sprayer', kind: 'acid', rate: [9, 12], dur: 0.14,
    play(k, t, out, x) { // spat from a throat
      k.burst(t, mid(0.07, 0.1, x), 0.12, 'bandpass', 1500 * k.about(0.15), 520, out, { q: 1.6, a: 0.008 });
      bubbles(k, t + 0.01, 0.07, x > 0.5 ? 3 : 2, 0.05, out, 300, 1100);
      k.tone('thump', mid(170, 140, x), 80, t, mid(0.05, 0.09, x), mid(0.05, 0.16, x), out, { a: 0.008 });
    } },
  seeker: { name: 'Seeker missile', kind: 'explosive', gap: 1.6, dur: 1.2,
    play(k, t, out, x) { // unlatched, lit, gone
      k.clang(380, t, 0.05, 0.05, out);
      k.tone('thump', 120, 52, t + 0.05, 0.2, mid(0.2, 0.34, x), out);
      k.burst(t + 0.05, mid(0.8, 1.1, x), 0.2, 'bandpass', 500, 2300, out, { a: 0.05, q: 0.8, slide: 0.35 });
      k.burst(t + 0.05, mid(0.5, 0.9, x), mid(0.1, 0.2, x), 'lowpass', 420, 130, out, { deep: true, a: 0.04 });
    } },
  penetrator: { name: 'Penetration missile', kind: 'kinetic', gap: 1.6, dur: 0.9,
    play(k, t, out, x) { // a blade drawn: thin, cold, rising
      k.burst(t, 0.02, 0.14, 'highpass', 5000, 3000, out);
      k.clang(1480, t, mid(0.35, 0.5, x), 0.035, out);
      k.burst(t + 0.02, mid(0.5, 0.7, x), 0.13, 'bandpass', 1400, 6200, out, { q: 3, a: 0.06 });
      k.tone('thump', 150, 60, t, 0.14, mid(0.14, 0.28, x), out);
    } },
  swarm: { name: 'Swarm pod', kind: 'explosive', gap: 1.8, dur: 1,
    play(k, t, out, x) { // the pod emptying itself, tube after tube
      const n = Math.round(mid(6, 12, x));
      for (let i = 0; i < n; i++) {
        const at = t + i * 0.05, f = 330 * k.about(0.12);
        k.tone('triangle', f, f * 0.4, at, 0.05, 0.11, out);
        k.burst(at + 0.01, 0.22, 0.075, 'bandpass', 900 * k.about(0.2), 3000, out, { a: 0.03, q: 1.2 });
      }
      k.tone('thump', 110, 50, t, 0.3, mid(0.1, 0.24, x), out);
    } },
  lance: { name: 'Lance', kind: 'energy', gap: 2.6, dur: 2, charge: [1.2, 0.7],
    play(k, t, out, x) { // it gathers, there is a breath of nothing, and the whole ship speaks
      const c = mid(1.2, 0.7, x), at = t + c + 0.05;
      for (const r of [1, 1.5]) k.tone('sawtooth', 70 * r, 420 * r, t, c, 0.028, out, { a: c * 0.85 });
      k.burst(t, c, 0.03, 'bandpass', 600, 5200, out, { a: c * 0.9, q: 3 });
      k.burst(at, 0.03, 0.2, 'highpass', 5000, 2600, out);
      k.buzz('sawtooth', mid(520, 430, x), 64, 1.5, 2.2, at, mid(0.6, 0.9, x), 0.13, out, { slide: 0.4 });
      k.tone('thump', mid(98, 82, x), 30, at, mid(0.7, 1.1, x), mid(0.4, 0.52, x), out);
      k.burst(at, mid(0.5, 0.8, x), 0.12, 'bandpass', 5200, 700, out, { q: 0.8 });
    } },
  flak: { name: 'Flak cannon', kind: 'explosive', gap: 1.1, dur: 0.6,
    play(k, t, out, x) { // a heavy door, then the shell on its way
      k.tone('thump', mid(145, 115, x), 40, t, mid(0.22, 0.34, x), mid(0.4, 0.52, x), out);
      k.burst(t, 0.1, 0.22, 'lowpass', 1700, 240, out);
      k.tone('triangle', 300, 90, t, 0.08, 0.12, out);
      k.burst(t + 0.06, 0.3, 0.05, 'bandpass', 1100, 500, out, { q: 2, a: 0.05 });
    } },
  mines: { name: 'Mine dropper', kind: 'explosive', gap: 1.4, dur: 0.7,
    play(k, t, out, x) { // let go with a clunk; half a second on, it wakes
      k.clang(290, t, 0.08, 0.07, out);
      k.tone('thump', 150, 62, t, 0.16, mid(0.24, 0.36, x), out);
      k.burst(t, 0.05, 0.08, 'lowpass', 1300, 300, out);
      for (const d of [0.5, 0.59]) k.tone('triangle', 1500, 1500, t + d, 0.045, 0.05, out);
    } },
  emp: { name: 'EMP burst', kind: 'none', gap: 2.2, dur: 1.7,
    play(k, t, out, x) { // the lights go: a slam, and everything winding down
      k.tone('thump', 92, 28, t, mid(0.6, 0.9, x), 0.5, out);
      k.burst(t, 0.06, 0.2, 'highpass', 4500, 1500, out);
      k.buzz('sawtooth', 640, 42, 0.5, 1.4, t + 0.01, mid(1, 1.5, x), 0.1, out);
      k.burst(t, mid(0.9, 1.3, x), 0.16, 'bandpass', 4200, 130, out, { q: 1.4 });
      crackle(k, t + 0.15, 0.7, 10, 0.06, out, 3400);
    } },
  siegemortar: { name: 'Siege mortar', kind: 'explosive', gap: 1.8, dur: 1.1,
    play(k, t, out, x) { // down a long pipe
      k.tone('thump', mid(112, 90, x), 34, t, mid(0.45, 0.65, x), mid(0.5, 0.6, x), out);
      k.burst(t, 0.22, 0.3, 'bandpass', 330, 170, out, { q: 3 });
      k.tone('triangle', 196, 150, t + 0.01, 0.3, 0.09, out);
      k.burst(t + 0.12, 0.7, 0.045, 'bandpass', 700, 1700, out, { q: 4, a: 0.2 });
    } },
  sporepod: { name: 'Spore pod', kind: 'acid', gap: 1.5, dur: 0.8,
    play(k, t, out, x) { // a cough
      k.burst(t, 0.12, 0.26, 'bandpass', 620, 260, out, { q: 1.3, a: 0.012 });
      k.tone('thump', 130, 58, t, 0.2, mid(0.2, 0.34, x), out, { a: 0.01 });
      bubbles(k, t + 0.08, 0.3, 5, 0.05, out, 220, 800);
      k.burst(t + 0.1, 0.5, 0.05, 'highpass', 3200, 2000, out, { a: 0.1 });
    } },
  turret: { name: "An Ironclad's turret", kind: 'energy', rate: [2, 2], dur: 0.25,
    play(k, t, out) { // your ship's own guns, below yours
      k.tone('thump', 130, 48, t, 0.2, 0.24, out);
      k.buzz('triangle', 330 * k.about(0.03), 120, 2, 0.8, t, 0.12, 0.07, out);
      k.burst(t, 0.05, 0.05, 'lowpass', 1500, 400, out);
    } },
});

/** The modules, shields and side abilities as they start. */
export const POWERS = Object.freeze({
  // modules and shields
  cloak: { name: 'Cloak', side: 'any', dur: 1, play(k, t, out) { // the world shut out
    k.burst(t, 0.7, 0.16, 'lowpass', 5200, 140, out, { a: 0.02 });
    for (const [f, g] of [[587, 147], [880, 220]]) k.tone('sine', f, g, t, 0.8, 0.07, out, { a: 0.02 });
    k.tone('thump', 70, 46, t + 0.3, 0.6, 0.16, out, { a: 0.1 }); } },
  uncloak: { name: 'Cloak off', side: 'any', dur: 0.6, play(k, t, out) {
    k.burst(t, 0.4, 0.13, 'lowpass', 200, 5200, out, { a: 0.3 });
    k.tone('sine', 147, 587, t, 0.42, 0.08, out, { a: 0.3 });
    k.burst(t + 0.36, 0.03, 0.08, 'highpass', 4000, 3000, out); } },
  repair: { name: 'Repair', side: 'any', dur: 3, play(k, t, out) { // hands at work: a hum, and three turns of a wrench
    k.tone('triangle', 147, 196, t, 2.9, 0.09, out, { a: 0.3, hold: 1.4 });
    k.tone('sine', 220, 294, t, 2.9, 0.05, out, { a: 0.4, hold: 1.4 });
    for (const d of [0.25, 1.05, 1.85]) for (let i = 0; i < 4; i++) k.burst(t + d + i * 0.055, 0.02, 0.07, 'bandpass', 1500 + i * 160, 1200, out, { q: 4 });
    k.clang(620, t + 2.55, 0.25, 0.03, out); } },
  overdrive: { name: 'Overdrive', side: 'any', dur: 1, play(k, t, out) { // a turbine catching
    k.buzz('sawtooth', 58, 232, 2, 1.6, t, 0.9, 0.12, out, { a: 0.35, slide: 0.55, hold: 0.15 });
    k.burst(t, 0.75, 0.11, 'bandpass', 380, 3000, out, { a: 0.45, q: 1.4 });
    k.tone('thump', 120, 50, t + 0.5, 0.35, 0.3, out); } },
  drone: { name: 'Wingman drone', side: 'any', dur: 0.6, play(k, t, out) { // off its rail
    k.clang(760, t, 0.07, 0.04, out);
    k.burst(t + 0.05, 0.4, 0.1, 'bandpass', 700, 2600, out, { a: 0.05, q: 1.4 });
    k.tone('triangle', 440, 660, t + 0.08, 0.3, 0.06, out, { a: 0.03 }); } },
  flares: { name: 'Flares', side: 'any', dur: 0.9, play(k, t, out) { // a string of pops, each one burning on
    for (let i = 0; i < 6; i++) { const at = t + i * 0.07;
      k.tone('thump', 240 * k.about(0.1), 90, at, 0.06, 0.15, out);
      k.burst(at, 0.35, 0.05, 'highpass', 3600 * k.about(0.2), 2600, out, { a: 0.008 }); } } },
  nova: { name: 'Nova shield breaks', side: 'any', dur: 1, play(k, t, out) {
    k.clang(1050, t, 0.4, 0.06, out);
    k.tone('thump', 105, 32, t, 0.6, 0.46, out);
    k.burst(t, 0.6, 0.18, 'bandpass', 700, 4200, out, { q: 0.8 }); } },
  refract: { name: 'Refractor turns a bolt', side: 'any', dur: 0.25, play(k, t, out) {
    k.tone('sine', 1320, 1980, t, 0.16, 0.08, out, { slide: 0.06 });
    k.tone('sine', 1980, 2640, t + 0.03, 0.16, 0.05, out, { slide: 0.06 }); } },
  // the Compact's: clean, exact, a fifth in all of them
  arcburst: { name: 'Arc burst', side: 'compact', dur: 1, play(k, t, out) {
    k.tone('thump', 100, 34, t, 0.5, 0.42, out);
    crackle(k, t, 0.55, 18, 0.16, out, 3100);
    k.buzz('sawtooth', 196, 98, 1.5, 1.4, t, 0.35, 0.09, out); } },
  phaseblink: { name: 'Phase blink', side: 'compact', dur: 0.6, play(k, t, out) { // in, nothing, out
    k.burst(t, 0.1, 0.18, 'bandpass', 600, 5000, out, { a: 0.09, q: 1.2 });
    k.tone('sine', 220, 1320, t, 0.1, 0.1, out, { a: 0.085 });
    k.tone('sine', 1320, 330, t + 0.17, 0.3, 0.09, out);
    k.tone('thump', 120, 45, t + 0.17, 0.25, 0.32, out); } },
  beamsurge: { name: 'Beam surge', side: 'compact', dur: 0.9, play(k, t, out) {
    for (const [i, f] of [294, 440, 587].entries()) k.tone('triangle', f, f, t + i * 0.07, 0.6 - i * 0.07, 0.08, out, { a: 0.02 });
    k.burst(t, 0.5, 0.08, 'bandpass', 1200, 5200, out, { a: 0.3, q: 2 }); } },
  aegisbubble: { name: 'Aegis bubble', side: 'compact', dur: 1.4, play(k, t, out) { // a glass bowl set down over you
    for (const [f, p] of [[294, 0.1], [441, 0.07], [884, 0.035]]) k.tone('sine', f * 0.97, f, t, 1.3, p, out, { a: 0.12, slide: 0.2 });
    k.burst(t, 0.35, 0.09, 'bandpass', 900, 3000, out, { a: 0.2 });
    k.tone('thump', 90, 60, t + 0.18, 0.3, 0.22, out); } },
  needles: { name: 'Call Needles', side: 'compact', dur: 0.7, play(k, t, out) { // the hail's rising fourth, called out
    for (const [d, f] of [[0, 392], [0.16, 523]]) { k.tone('triangle', f, f, t + d, 0.28, 0.12, out, { a: 0.01 }); k.tone('sine', f * 2, f * 2, t + d, 0.2, 0.03, out); } } },
  barrier: { name: 'Barrier', side: 'compact', dur: 0.8, play(k, t, out) { // a gate coming down
    k.tone('thump', 140, 50, t + 0.09, 0.35, 0.4, out);
    k.burst(t, 0.12, 0.12, 'bandpass', 3000, 900, out, { a: 0.08 });
    for (const f of [220, 330]) k.tone('triangle', f, f, t + 0.09, 0.6, 0.08, out); } },
  // the Hegemony's: iron and weight
  tractorclamp: { name: 'Tractor clamp', side: 'hegemony', dur: 1, play(k, t, out) { // a hook, then the winch
    k.clang(340, t, 0.12, 0.09, out);
    k.buzz('sawtooth', 92, 62, 1.02, 0.6, t + 0.06, 0.8, 0.13, out, { a: 0.05, hold: 0.3 });
    for (let i = 0; i < 7; i++) k.burst(t + 0.14 + i * 0.085, 0.02, 0.09, 'bandpass', 820, 620, out, { q: 4 }); } },
  armoursurge: { name: 'Armour surge', side: 'hegemony', dur: 0.8, play(k, t, out) { // plates shut, one after another
    for (const [i, f] of [420, 350, 280].entries()) { k.clang(f, t + i * 0.085, 0.16, 0.065, out); k.tone('thump', 150 - i * 20, 52, t + i * 0.085, 0.16, 0.24, out); } } },
  mortarstrike: { name: 'Mortar strike', side: 'hegemony', dur: 1.4, play(k, t, out) { // far guns answering
    for (const d of [0, 0.17, 0.31]) k.tone('thump', 88 * k.about(0.06), 40, t + d, 0.3, 0.26, out, { a: 0.012 });
    k.tone('sine', 1500, 520, t + 0.4, 0.9, 0.06, out, { a: 0.3 });
    k.burst(t + 0.4, 0.9, 0.05, 'bandpass', 2100, 700, out, { a: 0.3, q: 3 }); } },
  ramprow: { name: 'Ram prow', side: 'hegemony', dur: 0.8, play(k, t, out) {
    k.clang(250, t, 0.3, 0.1, out);
    k.tone('thump', 110, 42, t, 0.3, 0.4, out);
    k.buzz('sawtooth', 55, 98, 1.01, 0.8, t + 0.08, 0.6, 0.1, out, { a: 0.3 }); } },
  talons: { name: 'Call Talons', side: 'hegemony', dur: 0.8, play(k, t, out) { // the hail's falling fourth, on plate
    for (const [d, f] of [[0, 196], [0.2, 147]]) { k.buzz('triangle', f, f * 0.97, 1.5, 0.7, t + d, 0.34, 0.16, out); k.burst(t + d, 0.04, 0.12, 'bandpass', 900, 700, out); } } },
  siegelock: { name: 'Siege lock', side: 'hegemony', dur: 1, play(k, t, out) { // anchored: two clamps and a settling groan
    for (const d of [0, 0.14]) { k.clang(210, t + d, 0.2, 0.09, out); k.tone('thump', 120, 38, t + d, 0.24, 0.38, out); }
    k.tone('sawtooth', 73, 49, t + 0.2, 0.7, 0.07, out, { a: 0.1 }); } },
  // the Bloom's: a body
  launchrider: { name: 'Rider', side: 'bloom', dur: 0.6, play(k, t, out) { // a wet leap
    k.burst(t, 0.12, 0.26, 'bandpass', 500, 1700, out, { q: 1.6, a: 0.03 });
    k.tone('sine', 110, 330, t, 0.16, 0.16, out, { a: 0.03 });
    bubbles(k, t + 0.08, 0.25, 4, 0.07, out); } },
  wakewreck: { name: 'Wake', side: 'bloom', dur: 1.5, play(k, t, out) { // something large draws breath, and the plates tear
    k.buzz('sawtooth', 44, 74, 1.33, 1.2, t, 1.3, 0.17, out, { a: 0.7 });
    k.burst(t + 0.25, 0.9, 0.12, 'bandpass', 300, 900, out, { a: 0.5, q: 2 });
    crackle(k, t + 0.6, 0.5, 9, 0.12, out, 1100);
    k.tone('thump', 90, 36, t + 0.7, 0.6, 0.36, out); } },
  callshoal: { name: 'Shoal', side: 'bloom', dur: 0.8, play(k, t, out) {
    k.burst(t, 0.16, 0.24, 'bandpass', 420, 1300, out, { q: 1.4, a: 0.02 });
    for (let i = 0; i < 6; i++) { const f = 900 + 900 * k.rnd(); k.tone('sine', f, f * 1.5, t + 0.08 + i * 0.075, 0.07, 0.07, out, { a: 0.012 }); } } },
  regrow: { name: 'Regrow', side: 'bloom', dur: 1.3, play(k, t, out) { // flesh knitting, low and close
    for (const [f, d] of [[110, 0], [165, 0.12], [220, 0.26]]) k.tone('triangle', f * 0.94, f, t + d, 1 - d, 0.13, out, { a: 0.25 });
    bubbles(k, t + 0.1, 0.8, 9, 0.05, out, 200, 700); } },
  acidspit: { name: 'Acid spit', side: 'bloom', dur: 1, play(k, t, out) {
    k.burst(t, 0.26, 0.3, 'bandpass', 1500, 420, out, { q: 1.1, a: 0.015 });
    k.tone('thump', 140, 50, t, 0.25, 0.32, out, { a: 0.01 });
    k.burst(t + 0.16, 0.8, 0.09, 'highpass', 2800, 4600, out, { a: 0.1 });
    bubbles(k, t + 0.1, 0.5, 7, 0.06, out); } },
  shed: { name: 'Shed', side: 'bloom', dur: 0.9, play(k, t, out) { // a skin torn off
    for (let i = 0; i < 9; i++) k.burst(t + i * 0.032, 0.035, 0.15 * (1 - i * 0.06), 'bandpass', 900 + i * 210, 700 + i * 150, out, { q: 1.6 });
    k.tone('thump', 100, 40, t + 0.26, 0.4, 0.36, out);
    bubbles(k, t + 0.3, 0.3, 4, 0.06, out); } },
});
