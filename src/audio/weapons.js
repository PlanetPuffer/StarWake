// Everything you fire or switch on, each with a voice of its own (see the sound design, §4): entries of sounds.js, and
// which of them an item of the arsenal is heard as. A shot is a snap (the first 10 ms, what says which gun), a body (its
// kind of damage) and a tail; `x` is the weapon's level, 0 (1) to 1 (5), and a shade past it with a Switchblade's wings open: more weight below and length behind, never more
// top, so a fast gun does not tire you.
//   energy     a clean falling pitch with a little glass in it
//   kinetic    a crack and a knock, no pitch to speak of
//   explosive  a low push of air
//   acid       wet: noise with bubbles in it
// The beam carbine and the lance's charge are held sounds, in audio.js.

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

/** A clean zap, `dur` long: a note falling from `f` into a coil's hum, its edges rounded, and no noise (the sound design of weight, section 10). */
export function zaps(k, t, f, dur, peak, out) {
  k.tone('sine', f, f * 0.2, t, dur, peak, out, { a: 0.006, slide: 0.08 });
  k.tone('triangle', f * 0.1, f * 0.095, t, dur, peak * 0.7, out, { a: 0.02 });
}
/** Thunder, `dur` long: a round blow, its roll with the top taken off, and a low chord's note sagging. */
export function thunder(k, t, dur, peak, out) {
  k.tone('thump', 92, 28, t, dur, peak, out);
  k.burst(t, dur, peak * 0.4, 'lowpass', 900, 80, out, { a: 0.012 });
  k.tone('triangle', 165, 60, t, dur, peak * 0.18, out, { a: 0.02 });
}

/** A length that grows with the level: `a` at level 1, `b` at level 5. */
const over = (a, b) => (x = 0) => mid(a, b, x);
/** A weapon's entry: fired at level `x`, `dur` long. */
const gun = (dur, play) => ({ bus: 'yours', takes: 1, dur, play });
/** What is switched on: no level. */
const power = (dur, play, more) => ({ bus: 'yours', takes: 0, dur, play, ...more });

export const WEAPON_SOUNDS = Object.freeze({
  /** The pulse blasters; an ally's and a drone's too: a bolt let go, round, a falling note, little noise. */
  blaster: gun(0.14, (k, t, out, x = 0) => {
    const f = mid(980, 820, x) * k.about(0.04);
    k.buzz('sine', f, f * 0.3, 2, 0.9, t, mid(0.1, 0.13, x), 0.15, out, { slide: 0.07 });
    k.burst(t, 0.014, 0.07, 'highpass', 4200, 3000, out);
    k.tone('thump', mid(210, 170, x), 70, t, mid(0.06, 0.12, x), mid(0.09, 0.2, x), out);
    if (x > 0) k.burst(t + 0.012, 0.09, 0.05 * x, 'bandpass', 1500, 500, out);
  }),
  /** A slam, the pellets fanning out, and the breech closing. */
  scatter: gun(over(0.24, 0.32), (k, t, out, x = 0) => {
    k.tone('thump', mid(150, 120, x), 38, t, mid(0.2, 0.3, x), mid(0.34, 0.46, x), out);
    k.burst(t, mid(0.13, 0.2, x), 0.26, 'lowpass', mid(3600, 2800, x), 260, out);
    crackle(k, t + 0.015, 0.1, 7, 0.09, out, 3000);
    k.clang(520 * k.about(0.03), t + 0.17, 0.05, 0.025, out);
  }),
  /** The crack, the rails ringing, and the air closing behind the slug. */
  rail: gun(over(0.43, 0.68), (k, t, out, x = 0) => {
    k.burst(t, 0.03, 0.3, 'highpass', 6500, 2600, out);
    k.tone('thump', mid(170, 135, x), 36, t, mid(0.26, 0.4, x), mid(0.34, 0.46, x), out, { slide: 0.12 });
    k.clang(mid(980, 860, x) * k.about(0.01), t + 0.004, mid(0.4, 0.65, x), 0.045, out);
    k.burst(t + 0.02, mid(0.35, 0.6, x), 0.09, 'bandpass', 3800, 420, out, { q: 1.2 });
  }),
  /** A stitch: tiny and dry, a little lower when it is strong. */
  needle: gun(0.06, (k, t, out, x = 0) => {
    const f = mid(3000, 2400, x) * k.about(0.08);
    k.burst(t, 0.018, 0.13, 'bandpass', f * 1.6, f, out, { q: 1.4 });
    k.tone('triangle', f * 0.5, f * 0.28, t, 0.026, 0.075, out);
    k.tone('sine', 260, 120, t, mid(0.025, 0.045, x), mid(0.04, 0.11, x), out);
  }),
  /** A clean zap: a fast glide down into the coil's note. */
  arc: gun(0.16, (k, t, out, x = 0) => {
    const n = k.about(0.05);
    k.tone('sine', 2300 * n, 440 * n, t, mid(0.14, 0.16, x), 0.12, out, { a: 0.003, slide: 0.075 });
    k.tone('triangle', 220 * n, 216 * n, t, mid(0.12, 0.16, x), 0.08, out, { a: 0.02 });
    if (x > 0) k.tone('thump', 140, 52, t, 0.12, 0.2 * x, out);
  }),
  /** A hammer on an anvil: the Ricochet gun's slug leaving. */
  ricochetFire: gun(over(0.16, 0.26), (k, t, out, x = 0) => {
    k.burst(t, 0.02, 0.2, 'bandpass', 2600, 1200, out, { q: 0.8 });
    k.tone('triangle', mid(520, 440, x) * k.about(0.03), 150, t, 0.07, 0.14, out);
    k.clang(mid(700, 610, x) * k.about(0.02), t, mid(0.14, 0.24, x), 0.04, out);
    k.tone('thump', mid(165, 135, x), 46, t, mid(0.14, 0.24, x), mid(0.24, 0.38, x), out);
  }),
  /** A press at work: iron, short, always the same beat. */
  massdriver: gun(0.16, (k, t, out, x = 0) => {
    k.burst(t, 0.016, 0.16, 'bandpass', 1900, 900, out, { q: 0.9 });
    k.buzz('square', mid(210, 175, x) * k.about(0.025), 88, 1.41, 0.7, t, 0.075, 0.09, out);
    k.tone('thump', mid(135, 110, x), 44, t, mid(0.1, 0.15, x), mid(0.26, 0.4, x), out);
    k.clang(1240 * k.about(0.03), t + 0.03, 0.045, 0.012, out);
  }),
  /** The acid sprayer: spat from a throat. */
  spray: gun(0.14, (k, t, out, x = 0) => {
    k.burst(t, mid(0.07, 0.1, x), 0.12, 'bandpass', 1500 * k.about(0.15), 520, out, { q: 1.6, a: 0.008 });
    bubbles(k, t + 0.01, 0.07, x > 0.5 ? 3 : 2, 0.05, out, 300, 1100);
    k.tone('thump', mid(170, 140, x), 80, t, mid(0.05, 0.09, x), mid(0.05, 0.16, x), out, { a: 0.008 });
  }),
  /** Unlatched, lit, gone. */
  seeker: gun(over(0.87, 1.17), (k, t, out, x = 0) => {
    k.clang(380, t, 0.05, 0.05, out);
    k.tone('thump', 120, 52, t + 0.05, 0.2, mid(0.2, 0.34, x), out);
    k.burst(t + 0.05, mid(0.8, 1.1, x), 0.2, 'bandpass', 500, 2300, out, { a: 0.05, q: 0.8, slide: 0.35 });
    k.burst(t + 0.05, mid(0.5, 0.9, x), mid(0.1, 0.2, x), 'lowpass', 420, 130, out, { deep: true, a: 0.04 });
  }),
  /** A blade drawn: thin, cold, rising. */
  penetrator: gun(over(0.54, 0.74), (k, t, out, x = 0) => {
    k.burst(t, 0.02, 0.14, 'highpass', 5000, 3000, out);
    k.clang(1480, t, mid(0.35, 0.5, x), 0.035, out);
    k.burst(t + 0.02, mid(0.5, 0.7, x), 0.13, 'bandpass', 1400, 6200, out, { q: 3, a: 0.06 });
    k.tone('thump', 150, 60, t, 0.14, mid(0.14, 0.28, x), out);
  }),
  /** The pod emptying itself, tube after tube. */
  swarm: gun(over(0.5, 0.8), (k, t, out, x = 0) => {
    const n = Math.round(mid(6, 12, x));
    for (let i = 0; i < n; i++) {
      const at = t + i * 0.05, f = 330 * k.about(0.12);
      k.tone('triangle', f, f * 0.4, at, 0.05, 0.11, out);
      k.burst(at + 0.01, 0.22, 0.075, 'bandpass', 900 * k.about(0.2), 3000, out, { a: 0.03, q: 1.2 });
    }
    k.tone('thump', 110, 50, t, 0.3, mid(0.1, 0.24, x), out);
  }),
  /** The lance let go, after its held charge: a breath of nothing, and the whole ship speaks. */
  beam: gun(over(0.77, 1.17), (k, t, out, x = 0) => {
    const at = t + 0.05;
    k.burst(at, 0.03, 0.2, 'highpass', 5000, 2600, out);
    k.buzz('sawtooth', mid(520, 430, x), 64, 1.5, 2.2, at, mid(0.6, 0.9, x), 0.13, out, { slide: 0.4 });
    k.tone('thump', mid(98, 82, x), 30, at, mid(0.7, 1.1, x), mid(0.4, 0.52, x), out);
    k.burst(at, mid(0.5, 0.8, x), 0.12, 'bandpass', 5200, 700, out, { q: 0.8 });
  }),
  /** A heavy door, then the shell on its way. */
  flak: gun(0.38, (k, t, out, x = 0) => {
    k.tone('thump', mid(145, 115, x), 40, t, mid(0.22, 0.34, x), mid(0.4, 0.52, x), out);
    k.burst(t, 0.1, 0.22, 'lowpass', 1700, 240, out);
    k.tone('triangle', 300, 90, t, 0.08, 0.12, out);
    k.burst(t + 0.06, 0.3, 0.05, 'bandpass', 1100, 500, out, { q: 2, a: 0.05 });
  }),
  /** A mine let go, with a clunk; it wakes later (mineArm). */
  mineDrop: gun(0.2, (k, t, out, x = 0) => {
    k.clang(290, t, 0.08, 0.07, out);
    k.tone('thump', 150, 62, t, 0.16, mid(0.24, 0.36, x), out);
    k.burst(t, 0.05, 0.08, 'lowpass', 1300, 300, out);
  }),
  /** A mine waking: two notes. */
  mineArm: { bus: 'yours', takes: 0, dur: 0.14, play(k, t, out) {
    for (const d of [0, 0.09]) k.tone('triangle', 1500, 1500, t + d, 0.045, 0.05, out);
  } },
  /** The lights go: a slam, and everything winding down. */
  emp: gun(over(1.03, 1.53), (k, t, out, x = 0) => {
    const blow = t + 0.26, long = mid(0.75, 1.2, x); // the pull, a beat of nothing, then the thunder
    k.tone('sine', 62, 150, t, 0.2, 0.2, out, { a: 0.18 });
    thunder(k, blow, long, 0.5, out);
  }),
  /** The siege mortar: down a long pipe. */
  mortar: gun(0.84, (k, t, out, x = 0) => {
    k.tone('thump', mid(112, 90, x), 34, t, mid(0.45, 0.65, x), mid(0.5, 0.6, x), out);
    k.burst(t, 0.22, 0.3, 'bandpass', 330, 170, out, { q: 3 });
    k.tone('triangle', 196, 150, t + 0.01, 0.3, 0.09, out);
    k.burst(t + 0.12, 0.7, 0.045, 'bandpass', 700, 1700, out, { q: 4, a: 0.2 });
  }),
  /** The spore pod: a cough. */
  pod: gun(0.62, (k, t, out, x = 0) => {
    k.burst(t, 0.12, 0.26, 'bandpass', 620, 260, out, { q: 1.3, a: 0.012 });
    k.tone('thump', 130, 58, t, 0.2, mid(0.2, 0.34, x), out, { a: 0.01 });
    bubbles(k, t + 0.08, 0.3, 5, 0.05, out, 220, 800);
    k.burst(t + 0.1, 0.5, 0.05, 'highpass', 3200, 2000, out, { a: 0.1 });
  }),
  /** An Ironclad's turret: your ship's own guns, below yours. */
  turretShot: { bus: 'yours', takes: 0, dur: 0.25, play(k, t, out) {
    k.tone('thump', 130, 48, t, 0.2, 0.24, out);
    k.buzz('triangle', 330 * k.about(0.03), 120, 2, 0.8, t, 0.12, 0.07, out);
    k.burst(t, 0.05, 0.05, 'lowpass', 1500, 400, out);
  } },
  /** One of the two guns beside you, under your own: the Compact's (0) a round note with a ring to it, the Hegemony's (1) lower, a knock; then its breech shutting. */
  twinShot: { bus: 'yours', takes: 1, dur: 0.4, play(k, t, out, i) {
    const f = (i ? 190 : 300) * k.about(0.02);
    k.tone('thump', i ? 104 : 142, i ? 40 : 58, t, 0.17, 0.2, out);
    k.tone(i ? 'square' : 'triangle', f, f * 0.46, t, 0.13, i ? 0.035 : 0.09, out);
    k.burst(t, 0.04, 0.05, 'lowpass', i ? 1100 : 1900, 380, out);
    k.tone('triangle', i ? 620 : 940, i ? 560 : 900, t + 0.3, 0.05, 0.022, out);
  } },
  /** Both have hit it: their two notes met as one, and a soft thud under them. */
  twinBlast: { bus: 'yours', takes: 0, dur: 0.55, play(k, t, out) {
    k.tone('thump', 92, 30, t, 0.42, 0.34, out);
    for (const [from, to] of [[300, 446], [596, 448]]) k.tone('triangle', from, to, t, 0.5, 0.06, out, { a: 0.008 });
    k.burst(t, 0.3, 0.16, 'bandpass', 900, 240, out, { q: 0.7, a: 0.004 });
  } },
  /** A Grafter's stolen gun, under your own: a small wet spit, or (`heavy`) a cannon's thud. */
  stolenShot: { bus: 'yours', takes: 1, dur: (heavy) => (heavy ? 0.26 : 0.1), play(k, t, out, heavy) {
    if (heavy) k.tone('thump', 118, 44, t, 0.24, 0.3, out);
    k.burst(t, heavy ? 0.14 : 0.07, 0.2, 'bandpass', heavy ? 760 : 1250, heavy ? 260 : 560, out, { q: 1.5, a: 0.004 });
    k.tone('sine', heavy ? 210 : 420, heavy ? 110 : 230, t, heavy ? 0.12 : 0.06, 0.07, out);
  } },
});

/** The modules, shields and side abilities, each side's with a family likeness. */
export const POWER_SOUNDS = Object.freeze({
  /** The world shut out. */
  cloak: power(0.92, (k, t, out) => {
    k.burst(t, 0.7, 0.16, 'lowpass', 5200, 140, out, { a: 0.02 });
    for (const [f, g] of [[587, 147], [880, 220]]) k.tone('sine', f, g, t, 0.8, 0.07, out, { a: 0.02 });
    k.tone('thump', 70, 46, t + 0.3, 0.6, 0.16, out, { a: 0.1 }); }),
  uncloak: power(0.44, (k, t, out) => {
    k.burst(t, 0.4, 0.13, 'lowpass', 200, 5200, out, { a: 0.3 });
    k.tone('sine', 147, 587, t, 0.42, 0.08, out, { a: 0.3 });
    k.burst(t + 0.36, 0.03, 0.08, 'highpass', 4000, 3000, out); }),
  /** A Switchblade's wings folding: two quick clicks, and a short hiss rising. */
  wingsFold: power(0.34, (k, t, out) => {
    for (const [d, f] of [[0, 1500], [0.07, 1950]]) {
      k.burst(t + d, 0.018, 0.16, 'bandpass', f * 1.6, f, out, { q: 1.6 });
      k.clang(f * 0.6, t + d, 0.05, 0.03, out);
    }
    k.burst(t + 0.09, 0.24, 0.09, 'bandpass', 1500, 5200, out, { q: 1.1, a: 0.04 }); }),
  /** And opening: a hydraulic push, */
  wingsOpen: power(0.44, (k, t, out) => {
    k.burst(t, 0.42, 0.13, 'bandpass', 320, 820, out, { q: 1.5, a: 0.12 });
    k.buzz('sawtooth', 52, 92, 2, 1.1, t, 0.42, 0.06, out, { a: 0.1, slide: 0.4 }); }),
  /** which ends in one deep clunk as they lock. */
  wingsLock: power(0.3, (k, t, out) => {
    k.tone('thump', 118, 40, t, 0.26, 0.5, out);
    k.burst(t, 0.03, 0.16, 'lowpass', 1500, 500, out);
    k.clang(270, t, 0.2, 0.05, out); }),
  /** Hands at work: a hum, and three turns of a wrench. */
  repair: power(2.92, (k, t, out) => {
    k.tone('triangle', 147, 196, t, 2.9, 0.09, out, { a: 0.3, hold: 1.4 });
    k.tone('sine', 220, 294, t, 2.9, 0.05, out, { a: 0.4, hold: 1.4 });
    for (const d of [0.25, 1.05, 1.85]) for (let i = 0; i < 4; i++) k.burst(t + d + i * 0.055, 0.02, 0.07, 'bandpass', 1500 + i * 160, 1200, out, { q: 4 });
    k.clang(620, t + 2.55, 0.25, 0.03, out); }),
  /** A turbine catching. */
  overdrive: power(0.92, (k, t, out) => {
    k.buzz('sawtooth', 58, 232, 2, 1.6, t, 0.9, 0.12, out, { a: 0.35, slide: 0.55, hold: 0.15 });
    k.burst(t, 0.75, 0.11, 'bandpass', 380, 3000, out, { a: 0.45, q: 1.4 });
    k.tone('thump', 120, 50, t + 0.5, 0.35, 0.3, out); }),
  /** A drone off its rail. */
  droneLaunch: power(0.47, (k, t, out) => {
    k.clang(760, t, 0.07, 0.04, out);
    k.burst(t + 0.05, 0.4, 0.1, 'bandpass', 700, 2600, out, { a: 0.05, q: 1.4 });
    k.tone('triangle', 440, 660, t + 0.08, 0.3, 0.06, out, { a: 0.03 }); }),
  /** A string of pops, each one burning on. */
  flares: power(0.72, (k, t, out) => {
    for (let i = 0; i < 6; i++) { const at = t + i * 0.07;
      k.tone('thump', 240 * k.about(0.1), 90, at, 0.06, 0.15, out);
      k.burst(at, 0.35, 0.05, 'highpass', 3600 * k.about(0.2), 2600, out, { a: 0.008 }); } }),
  /** A nova shield breaking. */
  nova: power(0.62, (k, t, out) => {
    k.clang(1050, t, 0.4, 0.06, out);
    k.tone('thump', 105, 32, t, 0.6, 0.46, out);
    k.burst(t, 0.6, 0.18, 'bandpass', 700, 4200, out, { q: 0.8 }); }),
  /** A refractor turns a bolt. */
  refract: power(0.25, (k, t, out) => {
    k.tone('sine', 1320, 1980, t, 0.16, 0.08, out, { slide: 0.06 });
    k.tone('sine', 1980, 2640, t + 0.03, 0.16, 0.05, out, { slide: 0.06 }); }),
  // the Starwake's own: its wake's fifth, breathed
  /** Starfall: a breath drawn in, and held. */
  starfall: power(1.5, (k, t, out) => {
    k.burst(t, 1.3, 0.16, 'bandpass', 260, 3400, out, { a: 0.95, q: 1 });
    for (const [f, g, p] of [[147, 220, 0.09], [220, 330, 0.06], [440, 660, 0.025]]) k.tone('sine', f, g, t, 1.45, p, out, { a: 0.9, slide: 1.1 }); }),
  /** Let go: the breath out, all of it at once, and what it carries. */
  starfallGo: power(0.92, (k, t, out) => {
    k.tone('thump', 130, 34, t, 0.5, 0.44, out);
    k.burst(t, 0.9, 0.24, 'bandpass', 4600, 240, out, { q: 0.8 });
    for (const [f, g, p] of [[660, 220, 0.08], [440, 147, 0.07]]) k.tone('sine', f, g, t, 0.9, p, out, { a: 0.005, slide: 0.5 });
    crackle(k, t + 0.02, 0.3, 14, 0.09, out, 4200); }),
  // the Compact's: clean, exact, a fifth in all of them
  arcburst: power(0.54, (k, t, out) => {
    k.tone('thump', 100, 34, t, 0.5, 0.42, out);
    for (const [at, loud, f] of [[0, 1, 1700], [0.13, 0.65, 2020], [0.26, 0.5, 2410]]) k.tone('sine', f, 392, t + at, 0.24, 0.12 * loud, out, { a: 0.004, slide: 0.09 });
    k.tone('triangle', 196, 190, t, 0.5, 0.09, out, { a: 0.02 }); }),
  /** In, nothing, out. */
  phaseblink: power(0.49, (k, t, out) => {
    k.burst(t, 0.1, 0.18, 'bandpass', 600, 5000, out, { a: 0.09, q: 1.2 });
    k.tone('sine', 220, 1320, t, 0.1, 0.1, out, { a: 0.085 });
    k.tone('sine', 1320, 330, t + 0.17, 0.3, 0.09, out);
    k.tone('thump', 120, 45, t + 0.17, 0.25, 0.32, out); }),
  beamsurge: power(0.62, (k, t, out) => {
    for (const [i, f] of [294, 440, 587].entries()) k.tone('triangle', f, f, t + i * 0.07, 0.6 - i * 0.07, 0.08, out, { a: 0.02 });
    k.burst(t, 0.5, 0.08, 'bandpass', 1200, 5200, out, { a: 0.3, q: 2 }); }),
  /** A glass bowl set down over you. */
  aegisbubble: power(1.32, (k, t, out) => {
    for (const [f, p] of [[294, 0.1], [441, 0.07], [884, 0.035]]) k.tone('sine', f * 0.97, f, t, 1.3, p, out, { a: 0.12, slide: 0.2 });
    k.burst(t, 0.35, 0.09, 'bandpass', 900, 3000, out, { a: 0.2 });
    k.tone('thump', 90, 60, t + 0.18, 0.3, 0.22, out); }),
  /** The hail's rising fourth, called out. */
  needles: power(0.46, (k, t, out) => {
    for (const [d, f] of [[0, 392], [0.16, 523]]) { k.tone('triangle', f, f, t + d, 0.28, 0.12, out, { a: 0.01 }); k.tone('sine', f * 2, f * 2, t + d, 0.2, 0.03, out); } }),
  /** A gate coming down. */
  barrier: power(0.71, (k, t, out) => {
    k.tone('thump', 140, 50, t + 0.09, 0.35, 0.4, out);
    k.burst(t, 0.12, 0.12, 'bandpass', 3000, 900, out, { a: 0.08 });
    for (const f of [220, 330]) k.tone('triangle', f, f, t + 0.09, 0.6, 0.08, out); }),
  // the Hegemony's: iron and weight
  /** A hook, then the winch. */
  tractorclamp: power(0.88, (k, t, out) => {
    k.clang(340, t, 0.12, 0.09, out);
    k.buzz('sawtooth', 92, 62, 1.02, 0.6, t + 0.06, 0.8, 0.13, out, { a: 0.05, hold: 0.3 });
    for (let i = 0; i < 7; i++) k.burst(t + 0.14 + i * 0.085, 0.02, 0.09, 'bandpass', 820, 620, out, { q: 4 }); }),
  /** Plates shut, one after another. */
  armoursurge: power(0.35, (k, t, out) => {
    for (const [i, f] of [420, 350, 280].entries()) { k.clang(f, t + i * 0.085, 0.16, 0.065, out); k.tone('thump', 150 - i * 20, 52, t + i * 0.085, 0.16, 0.24, out); } }),
  /** Far guns answering. */
  mortarstrike: power(1.32, (k, t, out) => {
    for (const d of [0, 0.17, 0.31]) k.tone('thump', 88 * k.about(0.06), 40, t + d, 0.3, 0.26, out, { a: 0.012 });
    k.tone('sine', 1500, 520, t + 0.4, 0.9, 0.06, out, { a: 0.3 });
    k.burst(t + 0.4, 0.9, 0.05, 'bandpass', 2100, 700, out, { a: 0.3, q: 3 }); }),
  ramprow: power(0.7, (k, t, out) => {
    k.clang(250, t, 0.3, 0.1, out);
    k.tone('thump', 110, 42, t, 0.3, 0.4, out);
    k.buzz('sawtooth', 55, 98, 1.01, 0.8, t + 0.08, 0.6, 0.1, out, { a: 0.3 }); }),
  /** The hail's falling fourth, on plate. */
  talons: power(0.56, (k, t, out) => {
    for (const [d, f] of [[0, 196], [0.2, 147]]) { k.buzz('triangle', f, f * 0.97, 1.5, 0.7, t + d, 0.34, 0.16, out); k.burst(t + d, 0.04, 0.12, 'bandpass', 900, 700, out); } }),
  /** Anchored: two clamps and a settling groan. */
  siegelock: power(0.92, (k, t, out) => {
    for (const d of [0, 0.14]) { k.clang(210, t + d, 0.2, 0.09, out); k.tone('thump', 120, 38, t + d, 0.24, 0.38, out); }
    k.tone('sawtooth', 73, 49, t + 0.2, 0.7, 0.07, out, { a: 0.1 }); }),
  // the Bloom's: a body
  /** A wet leap. */
  launchrider: power(0.34, (k, t, out) => {
    k.burst(t, 0.12, 0.26, 'bandpass', 500, 1700, out, { q: 1.6, a: 0.03 });
    k.tone('sine', 110, 330, t, 0.16, 0.16, out, { a: 0.03 });
    bubbles(k, t + 0.08, 0.25, 4, 0.07, out); }),
  /** Something large draws breath, and the plates tear. */
  wakewreck: power(1.32, (k, t, out) => {
    k.buzz('sawtooth', 44, 74, 1.33, 1.2, t, 1.3, 0.17, out, { a: 0.7 });
    k.burst(t + 0.25, 0.9, 0.12, 'bandpass', 300, 900, out, { a: 0.5, q: 2 });
    crackle(k, t + 0.6, 0.5, 9, 0.12, out, 1100);
    k.tone('thump', 90, 36, t + 0.7, 0.6, 0.36, out); }),
  callshoal: power(0.55, (k, t, out) => {
    k.burst(t, 0.16, 0.24, 'bandpass', 420, 1300, out, { q: 1.4, a: 0.02 });
    for (let i = 0; i < 6; i++) { const f = 900 + 900 * k.rnd(); k.tone('sine', f, f * 1.5, t + 0.08 + i * 0.075, 0.07, 0.07, out, { a: 0.012 }); } }),
  /** Flesh knitting, low and close. */
  regrow: power(1.02, (k, t, out) => {
    for (const [f, d] of [[110, 0], [165, 0.12], [220, 0.26]]) k.tone('triangle', f * 0.94, f, t + d, 1 - d, 0.13, out, { a: 0.25 });
    bubbles(k, t + 0.1, 0.8, 9, 0.05, out, 200, 700); }),
  acidspit: power(1, (k, t, out) => {
    k.burst(t, 0.26, 0.3, 'bandpass', 1500, 420, out, { q: 1.1, a: 0.015 });
    k.tone('thump', 140, 50, t, 0.25, 0.32, out, { a: 0.01 });
    k.burst(t + 0.16, 0.8, 0.09, 'highpass', 2800, 4600, out, { a: 0.1 });
    bubbles(k, t + 0.1, 0.5, 7, 0.06, out); }),
  /** A Grafter's tendril: a wet snap as it lands. */
  tendril: power(0.14, (k, t, out) => {
    k.burst(t, 0.09, 0.3, 'bandpass', 2300, 520, out, { q: 1.3, a: 0.003 });
    k.tone('thump', 170, 62, t, 0.12, 0.22, out); }),
  /** It creaks while it pulls, again and again (main.js), higher the nearer (`pull`, 0 to 1) the gun is to coming off. */
  tendrilCreak: { bus: 'yours', takes: 1, dur: 0.12, play(k, t, out, pull) {
    k.buzz('sawtooth', (74 + 60 * pull) * k.about(0.05), 92 + 70 * pull, 1.41, 1.1, t, 0.11, 0.05 + 0.04 * pull, out, { a: 0.03 });
  } },
  /** The gun it tore off takes root. */
  gunGrown: power(0.54, (k, t, out) => {
    k.burst(t, 0.1, 0.2, 'bandpass', 1500, 420, out, { q: 1.4, a: 0.006 });
    k.clang(300, t + 0.3, 0.2, 0.05, out);
    k.tone('thump', 120, 52, t + 0.3, 0.22, 0.26, out);
    bubbles(k, t + 0.08, 0.3, 5, 0.05, out, 220, 700); }),
  /** It eats the gun instead: a soft pulse. */
  gunEaten: power(0.72, (k, t, out) => {
    for (const [d, p] of [[0, 0.24], [0.2, 0.17], [0.4, 0.11]]) k.tone('thump', 96, 58, t + d, 0.28, p, out, { a: 0.03 });
    bubbles(k, t + 0.05, 0.4, 5, 0.04, out, 180, 520); }),
  /** A skin torn off. */
  shed: power(0.68, (k, t, out) => {
    for (let i = 0; i < 9; i++) k.burst(t + i * 0.032, 0.035, 0.15 * (1 - i * 0.06), 'bandpass', 900 + i * 210, 700 + i * 150, out, { q: 1.6 });
    k.tone('thump', 100, 40, t + 0.26, 0.4, 0.36, out);
    bubbles(k, t + 0.3, 0.3, 4, 0.06, out); }),
});

/** The sound each weapon of the arsenal is fired with (the beam carbine's is held: audio.js); an ability's is its own id's. */
export const SOUND_OF = Object.freeze({
  pulse: 'blaster', scatter: 'scatter', rail: 'rail', needlegun: 'needle', arccaster: 'arc', ricochet: 'ricochetFire', massdriver: 'massdriver', acidsprayer: 'spray',
  seeker: 'seeker', penetrator: 'penetrator', swarm: 'swarm', lance: 'beam', flak: 'flak', mines: 'mineDrop', emp: 'emp', siegemortar: 'mortar', sporepod: 'pod',
});

/** The names of the sounds a loadout fires: its guns', and its abilities' (each ability's sound is named as it is). */
export const yourSounds = ({ primary, secondaries, abilities }) => [
  ...[primary, ...secondaries].map((item) => SOUND_OF[item?.id]),
  ...Object.values(abilities ?? {}).map((pick) => pick?.id),
].filter(Boolean);
