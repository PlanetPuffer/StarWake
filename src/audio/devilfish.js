// The Devilfish's sounds (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, §3): entries of sounds.js. When each is heard
// is devilfishear.js's. Every attack's sign has a shape of its own, so it is known by ear with it behind you; each lasts the
// `seconds` of its warning and comes to its top as the attack does.

export const DEVILFISH_SOUNDS = Object.freeze({
  /** Ripple: a wing's guns lighting root to tip, a note to each, and one left out: the `dark` one's (-1: the wing is torn, and has its first three). */
  rayLights: { bus: 'warn', takes: 2, dur: (seconds, dark) => (dark < 0 ? 0.27 * seconds + 0.13 : seconds), duck: 'warn', hold: 0.4, play(k, t, out, seconds, dark) {
    for (let i = 0; i < (dark < 0 ? 3 : 7); i++) {
      if (i === dark) continue;
      const f = 392 * 2 ** (i / 7);
      k.tone('triangle', f, f, t + (seconds * i) / 7.5, 0.12, 0.09, out);
      k.tone('sine', f * 2, f * 2, t + (seconds * i) / 7.5, 0.09, 0.04, out);
    } } },
  /** One of its guns letting go: seven bolts run together, a short tearing. */
  rayGun: { bus: 'guns', takes: 0, dur: 0.24, gap: 0.05, play(k, t, out) {
    k.tone('thump', 210, 78, t, 0.18, 0.2, out, { slide: 0.07 });
    k.tone('sawtooth', 940, 310, t, 0.16, 0.07, out, { slide: 0.1 });
    k.burst(t, 0.22, 0.12, 'bandpass', 2100, 800, out, { q: 1.1 }); } },
  /** Drill: it rolls as it comes: a whirr that beats once to every wing going over, faster and faster. */
  rayRolls: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.7, play(k, t, out, seconds) {
    for (let i = 0; i < 6; i++) k.burst(t + (seconds - 0.2) * (1 - (1 - i / 6) ** 1.6), 0.2, 0.18, 'bandpass', 420 + 130 * i, 900 + 180 * i, out, { q: 3, a: 0.08 });
    k.buzz('sawtooth', 62, 186, 1.01, 0.7, t, seconds, 0.09, out, { a: seconds * 0.8 }); } },
  /** Horns: the two of them swinging wide, metal on metal, up to a held edge. */
  rayOpens: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.5, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.2, 'bandpass', 300, 1500, out, { q: 7, a: seconds * 0.8 });
    k.tone('sawtooth', 140, 420, t, seconds, 0.05, out, { a: seconds * 0.8 });
    k.clang(230, t, 0.4, 0.1, out); } },
  /** …and shut on what was between them: two great blades meeting. */
  raySnaps: { bus: 'blasts', takes: 0, dur: 0.92, play(k, t, out) {
    k.burst(t, 0.09, 0.4, 'bandpass', 2700, 900, out, { q: 0.8 });
    k.clang(196, t, 0.9, 0.2, out);
    k.clang(277, t + 0.02, 0.7, 0.13, out);
    k.tone('thump', 105, 36, t, 0.42, 0.4, out, { slide: 0.16 }); } },
  /** It has hold of you: the hull between its horns grinding, a squeeze to each beat. */
  rayHolds: { bus: 'warn', takes: 0, dur: 1.32, duck: 'warn', hold: 0.8, play(k, t, out) {
    for (const at of [0, 0.5]) {
      k.burst(t + at, 0.8, 0.22, 'bandpass', 520, 210, out, { q: 8, a: 0.12 });
      k.buzz('sawtooth', 74, 58, 1.03, 0.9, t + at, 0.7, 0.1, out, { a: 0.1 });
    } } },
  /** Lance: light running up its tail to the eye, climbing till its line stops; then two notes held, the time to be out of it. `still`: how much of its `seconds` that is. */
  rayEye: { bus: 'warn', takes: 2, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds, still) {
    const climbs = seconds - still;
    k.tone('sine', 220, 1320, t, climbs, 0.1, out, { a: climbs * 0.85 });
    k.tone('triangle', 110, 660, t, climbs, 0.07, out, { a: climbs * 0.85 });
    for (let i = 0; i < 4; i++) {
      k.tone('square', 1320, 1320, t + climbs + ((still - 0.1) * i) / 3, 0.09, 0.045, out);
      k.tone('sine', 1980, 1980, t + climbs + ((still - 0.1) * i) / 3, 0.09, 0.05, out);
    } } },
  /** …and its one beam: a crack and a long hard tearing. */
  rayLance: { bus: 'blasts', takes: 0, dur: 1.02, play(k, t, out) {
    k.burst(t, 0.08, 0.36, 'highpass', 3200, 1600, out);
    k.tone('thump', 130, 44, t, 0.5, 0.36, out, { slide: 0.2 });
    k.buzz('sawtooth', 330, 220, 1.5, 0.8, t, 0.9, 0.12, out);
    k.burst(t, 1, 0.2, 'bandpass', 2600, 700, out, { q: 1.4, a: 0.02 }); } },
  /** Whip: its tail drawn back, a hiss that weaves as the lash will. */
  rayCoils: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.5, play(k, t, out, seconds) {
    const beat = seconds / 4;
    for (let i = 0; i < 4; i++) {
      const [from, to] = i % 2 ? [1500, 620] : [620, 1500];
      k.burst(t + i * beat, beat, 0.1 + 0.03 * i, 'bandpass', from, to, out, { q: 5, a: beat * 0.4 });
      k.tone('sine', from / 2, to / 2, t + i * beat, beat, 0.05 + 0.01 * i, out, { a: beat * 0.4 });
    } } },
  /** …and lashed: one crack of the ribbon as it goes by a bend. */
  rayLash: { bus: 'guns', takes: 0, dur: 0.2, gap: 0.1, play(k, t, out) {
    k.burst(t, 0.18, 0.2, 'bandpass', 3400, 1100, out, { q: 1.6 });
    k.tone('sine', 1250, 380, t, 0.14, 0.09, out, { slide: 0.09 });
    k.tone('thump', 170, 80, t, 0.12, 0.12, out, { slide: 0.05 }); } },
  /** Cross: both wings swung forward: two notes from either side of one, closing on it. */
  rayWings: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.5, play(k, t, out, seconds) {
    for (const from of [262, 1048]) {
      k.tone('sawtooth', from, 524, t, seconds, 0.045, out, { a: seconds * 0.7 });
      k.tone('sine', from, 524, t, seconds, 0.09, out, { a: seconds * 0.7 });
    }
    k.clang(180, t, 0.3, 0.07, out); } },
  /** …and one wall of their fire, from both at once. */
  rayWalls: { bus: 'guns', takes: 0, dur: 0.62, play(k, t, out) {
    for (const at of [0, 0.06]) k.tone('thump', 165, 52, t + at, 0.3, 0.28, out, { slide: 0.12 });
    k.burst(t, 0.6, 0.24, 'bandpass', 2400, 420, out, { q: 0.7 });
    k.tone('sawtooth', 620, 155, t, 0.4, 0.07, out, { slide: 0.3 }); } },
  /** Breach: it goes down under you, a call that sinks through `seconds`, and then `rises`, up through you at the top of it. */
  rayDives: { bus: 'warn', takes: 2, dur: (seconds, rises) => seconds + rises + 0.72, duck: 'warn', hold: 1.2, play(k, t, out, seconds, rises) {
    k.buzz('sawtooth', 196, 62, 1.01, 0.5, t, seconds, 0.11, out, { a: 0.15 });
    k.tone('sine', 392, 124, t, seconds, 0.1, out, { a: 0.15 });
    k.tone('sawtooth', 70, 420, t + seconds, rises, 0.08, out, { a: rises * 0.9 });
    k.burst(t + seconds, rises, 0.26, 'bandpass', 180, 1900, out, { q: 2, a: rises * 0.9 });
    k.tone('thump', 88, 28, t + seconds + rises, 0.7, 0.5, out, { slide: 0.25 }); } },
  /** Noose: a wing tip catching fire. */
  rayBurns: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.4, play(k, t, out, seconds) {
    k.burst(t, 0.16, 0.24, 'highpass', 1800, 3600, out, { a: 0.03 });
    k.burst(t + 0.08, seconds - 0.08, 0.18, 'bandpass', 700, 1700, out, { q: 1.2, a: seconds * 0.6 });
    k.tone('triangle', 330, 494, t, seconds, 0.09, out, { a: seconds * 0.7 }); } },
  /** …the ring of it shut, and drawing tight through `seconds`: round and round, quicker each time. */
  rayTightens: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.16, 'bandpass', 500, 2600, out, { q: 2, a: seconds * 0.85 });
    for (let i = 0; i < 8; i++) k.tone('triangle', 440 + 55 * i, 495 + 55 * i, t + seconds * (1 - (1 - i / 8) ** 1.7), 0.1, 0.07, out, { a: 0.02 }); } },
  /** …and tight. */
  rayTight: { bus: 'blasts', takes: 0, dur: 0.82, play(k, t, out) {
    k.burst(t, 0.8, 0.34, 'bandpass', 2300, 320, out, { q: 0.7 });
    k.tone('thump', 120, 40, t, 0.45, 0.36, out, { slide: 0.18 }); } },
  /** Shears: a thin line out of each horn, two high notes a hair apart, beating. */
  rayWhets: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.6, play(k, t, out, seconds) {
    for (const f of [880, 934]) {
      k.tone('sawtooth', f, f, t, seconds, 0.035, out, { a: seconds * 0.6 });
      k.tone('sine', f, f, t, seconds, 0.09, out, { a: seconds * 0.6 });
    }
    k.burst(t, seconds, 0.09, 'bandpass', 2400, 5200, out, { q: 4, a: seconds * 0.8 }); } },
  /** …and the two of them shutting on you for `seconds`: the notes drawn together, over the burn. */
  rayShears: { bus: 'blasts', takes: 1, dur: (seconds) => seconds, duck: 'blow', hold: 0.8, play(k, t, out, seconds) {
    k.burst(t, 0.1, 0.3, 'highpass', 3000, 1500, out);
    k.buzz('sawtooth', 220, 440, 1.01, 0.8, t, seconds, 0.12, out, { a: 0.05, hold: seconds * 0.7 });
    k.buzz('sawtooth', 660, 440, 1.01, 0.5, t, seconds, 0.07, out, { a: 0.05, hold: seconds * 0.7 });
    k.burst(t, seconds, 0.17, 'bandpass', 900, 2100, out, { q: 1.5, a: 0.05, hold: seconds * 0.7 }); } },
  /** The great move: its call, deep as a ship's horn, everything on it lit; and over it a climb that stops dead as it shuts. */
  rayCalls: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 1.6, play(k, t, out, seconds) {
    for (const [f, v] of [[55, 0.16], [82.5, 0.1], [110, 0.08]]) k.buzz('sawtooth', f, f * 1.06, 1.01, 0.8, t, seconds * 0.62, v, out, { a: 0.2, hold: seconds * 0.25 });
    k.tone('sawtooth', 110, 880, t + seconds * 0.3, seconds * 0.7, 0.06, out, { a: seconds * 0.62 });
    k.burst(t + seconds * 0.3, seconds * 0.7, 0.2, 'bandpass', 300, 2800, out, { q: 2, a: seconds * 0.62 }); } },
  /** …and shut: all of it at once, horns, wings and body. */
  rayShuts: { bus: 'blasts', takes: 0, dur: 1.92, duck: 'blow', hold: 0.8, play(k, t, out) {
    k.tone('thump', 78, 22, t, 1.1, 0.62, out, { slide: 0.3 });
    k.burst(t, 0.12, 0.4, 'bandpass', 2400, 700, out, { q: 0.7 });
    k.clang(147, t, 1.4, 0.2, out);
    k.clang(208, t + 0.05, 1, 0.12, out);
    k.burst(t + 0.05, 1.8, 0.24, 'lowpass', 1000, 80, out); } },
});
