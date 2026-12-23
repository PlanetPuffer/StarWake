// What the fight does round you: other ships' fire by its kind, hits by what they land on, kills, and the warnings.

const mid = (a, b, x) => a + (b - a) * x;

/** Everyone else's guns, by the kind they deal: all under 900 Hz, where yours are above it, and all with a rasp. */
export const FOES = Object.freeze({
  energy: { name: 'Energy (the Compact)', dur: 0.2, play(k, t, out) {
    const f = 540 * k.about(0.07);
    k.buzz('sawtooth', f, f * 0.28, 0.13, 3, t, 0.16, 0.085, out, { a: 0.004 }); } },
  kinetic: { name: 'Kinetic (the Hegemony, rogues)', dur: 0.14, play(k, t, out) {
    k.burst(t, 0.03, 0.17, 'bandpass', 760 * k.about(0.12), 420, out, { q: 1.2 });
    k.buzz('square', 150 * k.about(0.05), 78, 1.37, 1, t, 0.09, 0.075, out); } },
  explosive: { name: 'Explosive (missiles, mines, shells)', dur: 0.4, play(k, t, out) {
    k.tone('thump', 118 * k.about(0.05), 46, t, 0.2, 0.26, out, { a: 0.008 });
    k.burst(t + 0.02, 0.34, 0.12, 'bandpass', 360, 900, out, { q: 1.2, a: 0.05 }); } },
  acid: { name: 'Acid (the Bloom)', dur: 0.24, play(k, t, out) {
    k.burst(t, 0.15, 0.16, 'bandpass', 420, 860, out, { q: 2.4, a: 0.03 });
    for (let i = 0; i < 2; i++) { const f = 260 + 260 * k.rnd(); k.tone('sine', f, f * 1.7, t + 0.02 + i * 0.05, 0.05, 0.08, out, { a: 0.01 }); } } },
});

/** What a hit lands on. `strong` adds a ring over the top of any of them; `weak` is one sound for all: it shrugs. */
export const HITS = Object.freeze({
  shield: { name: 'A shield', dur: 0.22, play(k, t, out) {
    const f = 1650 * k.about(0.05);
    k.tone('sine', f, f * 0.94, t, 0.16, 0.055, out); k.tone('sine', f * 1.48, f * 1.4, t, 0.1, 0.03, out);
    k.burst(t, 0.025, 0.04, 'bandpass', 4600, 3600, out); } },
  hull: { name: 'A hull', dur: 0.16, play(k, t, out) {
    k.burst(t, 0.05, 0.16, 'bandpass', 1300 * k.about(0.15), 500, out, { q: 0.9 });
    k.tone('triangle', 230 * k.about(0.06), 95, t, 0.08, 0.13, out); } },
  flesh: { name: 'Flesh', dur: 0.2, play(k, t, out) {
    k.burst(t, 0.09, 0.2, 'lowpass', 850, 220, out, { a: 0.006 });
    k.tone('thump', 190 * k.about(0.08), 84, t, 0.1, 0.17, out, { a: 0.005 });
    const f = 420 + 300 * k.rnd(); k.tone('sine', f, f * 1.7, t + 0.045, 0.04, 0.05, out, { a: 0.008 }); } },
  strong: { name: 'A strong hit', dur: 0.24, play(k, t, out) {
    HITS.hull.play(k, t, out);
    k.clang(1180 * k.about(0.03), t, 0.18, 0.055, out); k.burst(t, 0.02, 0.1, 'highpass', 4200, 3000, out); } },
  weak: { name: 'Armour shrugs it off', dur: 0.09, play(k, t, out) {
    k.tone('triangle', 330 * k.about(0.05), 290, t, 0.045, 0.07, out);
    k.burst(t, 0.02, 0.05, 'lowpass', 900, 500, out); } },
  sealed: { name: 'A sealed boss', dur: 0.3, play(k, t, out) {
    k.clang(236, t, 0.22, 0.055, out); k.tone('triangle', 236, 232, t, 0.12, 0.08, out); } },
  you: { name: 'You, on the shield', dur: 0.3, play(k, t, out) { // in the cockpit: near, low, in the middle
    k.tone('sine', 660, 520, t, 0.22, 0.1, out); k.tone('sine', 990, 800, t, 0.12, 0.04, out);
    k.tone('thump', 120, 60, t, 0.14, 0.2, out); } },
  yourHull: { name: 'You, on the hull', dur: 0.4, play(k, t, out) {
    k.tone('thump', 105, 38, t, 0.28, 0.48, out); k.burst(t, 0.12, 0.26, 'lowpass', 1200, 180, out);
    k.clang(310, t + 0.01, 0.2, 0.045, out); } },
});

/** A ship breaking up, by its radius (4 a dart, 12 a frigate, 60 a capital): a crack, the body, the pieces. */
export function blast(k, t, out, size) {
  const s = Math.max(0, Math.min(1, Math.log2(size / 3) / 4.3)), dur = mid(0.45, 2.6, s);
  k.burst(t, 0.03, mid(0.2, 0.34, s), 'highpass', 3000, 1400, out);
  k.tone('thump', mid(150, 70, s), mid(42, 26, s), t, mid(0.35, 1.5, s), mid(0.34, 0.6, s), out, { slide: mid(0.2, 0.7, s) });
  k.burst(t, dur, mid(0.22, 0.42, s), 'lowpass', mid(2600, 1300, s), 110, out, { a: 0.004 });
  if (s > 0.6) k.burst(t + 0.12, dur * 1.1, 0.3 * s, 'lowpass', 420, 70, out, { deep: true, a: 0.25 });
  const bits = Math.round(mid(3, 12, s));
  for (let i = 0; i < bits; i++) k.burst(t + 0.09 + dur * 0.7 * k.rnd(), 0.03, mid(0.05, 0.09, s), 'bandpass', 900 + 2400 * k.rnd(), 700, out, { q: 2 });
}
/** Your kill, under its explosion: two low knocks, felt more than heard. `last`: it cleared the wave. */
export function killed(k, t, out, last = false) {
  k.tone('triangle', 220, 220, t + 0.03, 0.09, 0.13, out); k.tone('triangle', 330, 330, t + 0.1, last ? 0.4 : 0.14, 0.13, out);
  if (last) k.tone('triangle', 440, 440, t + 0.18, 0.5, 0.1, out);
}

/** The warnings. Each is one shape and used for nothing else: today one tone is your own lock and ten other things. */
export const WARNINGS = Object.freeze({
  /** Your own lock is on: good news, high and clean. */
  lock: { name: 'Your lock lands', dur: 0.35, play(k, t, out) { k.tone('sine', 1760, 1760, t, 0.26, 0.08, out); k.tone('sine', 2637, 2637, t, 0.26, 0.03, out); } },
  /** A missile is on you (as it is now: it works). */
  missile: { name: 'A missile on you', dur: 0.09, play(k, t, out) { k.tone('sine', 2400, 1300, t, 0.08, 0.075, out); } },
  /** A big attack is coming, `seconds` from now: a low growl that climbs, and stops dead as it lands. */
  tell: { name: "A boss's tell", dur: 1.6, play(k, t, out, seconds = 1.4) {
    k.buzz('sawtooth', 82, 196, 1.5, 0.9, t, seconds, 0.11, out, { a: seconds * 0.8 });
    k.tone('triangle', 165, 392, t, seconds, 0.11, out, { a: seconds * 0.85 });
    const n = Math.max(3, Math.round(seconds * 5));
    for (let i = 0; i < n; i++) k.tone('triangle', 330, 330, t + seconds * (i / n) ** 0.75, 0.045, 0.07 + 0.05 * (i / n), out); } },
  /** A boss inbound: a far horn, twice, low enough to sit under everything. */
  inbound: { name: 'Boss inbound', dur: 3, play(k, t, out) {
    for (const [d, r] of [[0, 1], [1.25, 0.944]]) {
      for (const f of [73.4, 110, 147]) k.tone('sawtooth', f * r, f * r * 0.985, t + d, 1.1, 0.05, out, { a: 0.09, hold: 0.45, detune: 7 * (k.rnd() - 0.5) });
      k.tone('thump', 82, 40, t + d, 0.6, 0.38, out);
      k.burst(t + d, 0.9, 0.05, 'bandpass', 420, 260, out, { a: 0.1, q: 1.5 });
    } } },
  /** Its last stand, or its core laid open: the horn again, up, and a hammer. */
  stand: { name: 'Last stand', dur: 2, play(k, t, out) {
    for (const f of [98, 147, 196]) k.tone('sawtooth', f, f * 1.06, t, 1.5, 0.05, out, { a: 0.12, hold: 0.7 });
    for (const d of [0, 0.3, 0.6]) { k.tone('thump', 110, 40, t + d, 0.3, 0.4, out); k.clang(262, t + d, 0.25, 0.05, out); } } },
});
