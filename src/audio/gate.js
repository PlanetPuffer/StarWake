// The Gate's sounds, the last boss's first half (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "The Gate's sounds"): entries
// of sounds.js. When each is heard is gateear.js's. One voice in three: old iron under strain, a breath through a throat as wide as a
// city, and far inside it one clear note, its heart's (HEART), which comes nearer stage by stage and stands bare in the last.
// Every attack's sign (`gateSign…`) has a beat and a way to climb of its own, lasts the `seconds` of its tell and is fullest as the
// attack comes. Told apart by measure in tests/gatesound.test.js.

const HEART = 587.33; // Hz
/** Seconds its end lasts. */
export const ENDS = 6.32;

/** Metal under strain: a growl from `f0` to `f1` and the plates' own groan over it. */
function strain(k, t, dur, f0, f1, peak, out, o) {
  k.buzz('sawtooth', f0, f1, 1.013, 0.9, t, dur, peak, out, o);
  k.burst(t, dur, peak * 1.1, 'bandpass', f0 * 5.3, f1 * 5.3, out, { q: 8, ...o });
}
/** Breath through its throat: two bands of air that go together, `f0` to `f1`. */
function breath(k, t, dur, f0, f1, peak, out, o) {
  k.burst(t, dur, peak, 'bandpass', f0, f1, out, { q: 1.3, ...o });
  k.burst(t, dur, peak * 0.5, 'bandpass', f0 * 2.7, f1 * 2.7, out, { q: 2.6, ...o });
}
/** A blow on iron a city wide: partials nearer together than a bell's, and long. */
function iron(k, f, t, dur, peak, out) {
  [1, 1.47, 2.09, 2.56, 3.93].forEach((r, i) => k.tone('sine', f * r, f * r * 0.992, t, dur * (1 - i * 0.16), peak * (1 - i * 0.17), out));
  k.burst(t, 0.05, peak * 1.3, 'bandpass', f * 9, f * 5, out, { q: 0.8 });
}
/** Its heart's note, `up` times as high: a sine with a breath of its octave. */
function heart(k, t, dur, peak, out, up = 1, o = undefined) {
  k.tone('sine', HEART * up, HEART * up, t, dur, peak, out, o);
  k.tone('sine', HEART * 2 * up, HEART * 2 * up, t, dur, peak * 0.16, out, o);
}
const warned = (hold) => ({ bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold });

// What of its fire, its rush and its clap lasts as long as the attack does, beside a blow that is baked.
const sheet = (k, t, out, seconds, high) => {
  const f = 2 ** (1.5 * high);
  k.burst(t, seconds, 0.3, 'lowpass', 900 * f, 190 * f, out, { a: 0.06, hold: seconds * 0.35 });
  k.burst(t + 0.1, seconds - 0.1, 0.09, 'bandpass', 1500 * f, 700 * f, out, { q: 1.2, a: seconds * 0.3 });
};
const nears = (k, t, out, seconds, weight) => {
  const f = 118 - 66 * weight;
  k.burst(t, seconds, 0.36, 'lowpass', 170, 1500 - 600 * weight, out, { a: seconds * 0.94 });
  k.buzz('sawtooth', f, f * 1.3, 1.013, 0.9, t, seconds, 0.16, out, { a: seconds * 0.92 });
  k.burst(t + seconds - 0.05, 1.12, 0.4, 'bandpass', 1300 - 500 * weight, 160, out, { q: 0.7, a: 0.05 });
  k.buzz('sawtooth', f * 1.3, f * 0.62, 1.013, 0.9, t + seconds - 0.05, 1.1, 0.16, out, { a: 0.05, slide: 0.45 });
};
const grinds = (k, t, out, seconds) => {
  for (let i = 0; i < 9; i++) { const at = seconds * (1 - (1 - i / 9) ** 1.7); k.burst(t + at, Math.min(0.32, seconds - at), 0.16 + 0.02 * i, 'bandpass', 300 + 45 * i, 250 + 40 * i, out, { q: 4, a: 0.08 }); }
  strain(k, t, seconds, 46, 104, 0.12, out, { a: seconds * 0.95 });
};

export const GATE_SOUNDS = Object.freeze({
  // ---- the signs, stage by stage
  /** The wall: the whole ring draws breath: from its middle out to its rim, three swells of one low voice, each higher and wider. */
  gateSignWall: { ...warned(1), play(k, t, out, seconds) {
    for (let i = 0; i < 3; i++) { // from the middle of it out to its rim, three times
      const at = seconds * 0.31 * i, long = seconds * (i === 2 ? 0.38 : 0.34), up = 1.26 ** i, loud = 0.55 + 0.225 * i;
      for (const [f, v] of [[430, 0.34], [1010, 0.19], [2300, 0.07]]) k.burst(t + at, long, v * loud, 'bandpass', f * up, f * up * 1.2, out, { q: 9, a: long * 0.8 });
      for (const [r, v] of [[1, 0.13], [1.5, 0.09], [2.02, 0.07]]) k.buzz('sawtooth', 65 * r * up, 71 * r * up, 1.007, 0.6, t + at, long, v * loud, out, { a: long * 0.75 });
    } } },
  /** …and its open slice: a soft double note from the side that is open, higher the higher it is over you (`up`, -1 to 1). Not a warning: the way out. */
  gateOpenSide: { bus: 'warn', takes: 1, dur: 0.3, gap: 0.2, play(k, t, out, up) {
    const f = 494 * 2 ** (0.6 * up);
    for (const at of [0, 0.12]) { k.tone('triangle', f, f, t + at, 0.16, 0.1, out, { a: 0.012 }); k.tone('sine', f * 3, f * 3, t + at, 0.1, 0.02, out, { a: 0.012 }); } } },
  /** The pinwheel: a great wheel getting under way, five even strokes, each falling, each louder. */
  gateSignWheel: { ...warned(0.7), play(k, t, out, seconds) {
    const beat = seconds / 5;
    for (let i = 0; i < 5; i++) {
      const loud = 0.5 + 0.125 * i;
      k.buzz('sawtooth', 131, 66, 1.013, 0.7, t + i * beat, beat * 0.92, 0.2 * loud, out, { a: beat * 0.3 });
      k.burst(t + i * beat, beat * 0.92, 0.3 * loud, 'bandpass', 760, 230, out, { q: 2.2, a: beat * 0.3 });
    } } },
  /** The lid: something as wide as the sky let down over you on its chain: all of it falls, link by link, to the floor. */
  gateSignLid: { ...warned(0.7), play(k, t, out, seconds) {
    for (const [f, v] of [[1175, 0.1], [1244, 0.07]]) k.tone('triangle', f, f / 8, t, seconds, v, out, { a: seconds * 0.35, hold: seconds * 0.45 });
    const n = 9;
    for (let i = 0; i < n; i++) k.clang(1480 * 0.8 ** i, t + (seconds - 0.12) * (i / (n - 1)), 0.11, 0.1, out); } },
  /** The barrel, hollow: its six guns light round the hole, one bare stroke each, and the pipe they stand round begins to hum. */
  gateSignHollow: { ...warned(1), play(k, t, out, seconds) {
    for (let i = 0; i < 6; i++) for (const [r, v] of [[1, 0.13], [3, 0.07], [5, 0.045]]) k.tone('sine', 220 * r, 220 * r, t + (seconds * i) / 6.4, 0.17, v, out, { a: 0.006 });
    for (const [r, v] of [[1, 0.1], [3, 0.05]]) k.tone('sine', 110 * r, 110 * r, t, seconds, v, out, { a: seconds * 0.9 }); } },
  /** …and filled: its throat fills with fire, roll upon roll, for as long as it takes you to be out of it. */
  gateSignFilled: { ...warned(1.6), play(k, t, out, seconds) {
    k.burst(t, seconds, 0.34, 'lowpass', 130, 1100, out, { a: seconds * 0.92, deep: true });
    k.buzz('sawtooth', 55, 82, 0.5, 1.6, t, seconds, 0.13, out, { a: seconds * 0.9 });
    for (let i = 0; i < 10; i++) {
      const at = seconds * (1 - (1 - i / 10.5) ** 1.5), long = 0.55 - 0.03 * i;
      k.burst(t + at, Math.min(long, seconds - at), 0.13 + 0.018 * i, 'bandpass', 230 + 40 * i, 420 + 90 * i, out, { q: 1.2, a: long * 0.45 });
    } } },
  /** The door: it is coming: the horn of a thing on rails, one short, one long, not changing at all. */
  gateSignDoor: { ...warned(0.8), play(k, t, out, seconds) {
    const second = seconds * 0.36;
    for (const [f, v] of [[139, 0.13], [208, 0.13], [277, 0.1], [349, 0.08]]) {
      k.tone('triangle', f, f, t, second * 0.55, v, out, { a: 0.02, hold: second * 0.4 });
      k.tone('triangle', f, f, t + second, seconds - second, v * 1.15, out, { a: 0.03, hold: (seconds - second) * 0.85 });
    } } },
  /** The old war: the horns of the three ships in it, calling their crews to guns that no crew has served for years: low, high, between. */
  gateSignWar: { ...warned(0.6), play(k, t, out, seconds) {
    const each = seconds / 3;
    [[185, 0.13], [370, 0.09], [277, 0.12]].forEach(([f, v], i) => {
      const long = each * (i === 2 ? 1 : 0.82);
      k.tone('square', f, f * 1.26, t + i * each, long, v * 0.6, out, { a: 0.03, hold: long * 0.7, slide: long * 0.4 });
      k.tone('sine', f * 2, f * 2.52, t + i * each, long, v * 0.5, out, { a: 0.03, hold: long * 0.7, slide: long * 0.4 });
    }); } },
  /** The slot: time fuses set, high for the ceiling and low for the floor, and the two ticks draw together. */
  gateSignFuses: { ...warned(0.6), play(k, t, out, seconds) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), f = i % 2 ? 2500 - 900 * u : 620 + 780 * u, at = t + (seconds - 0.06) * u;
      k.tone('square', f, f, at, 0.045, 0.1, out);
      k.burst(at, 0.03, 0.2, 'bandpass', f * 1.6, f, out, { q: 2 });
    } } },
  /** The cartwheel: the star rolls on the spot, its spokes going over, quicker and quicker, iron on iron. */
  gateSignStar: { ...warned(0.7), play(k, t, out, seconds) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const at = t + (seconds - 0.12) * (1 - (1 - i / n) ** 1.75);
      k.tone('thump', 118 + 5 * i, 60, at, 0.16, 0.2 + 0.015 * i, out, { slide: 0.07 });
      for (const [r, v] of [[1, 0.09], [1.47, 0.06], [2.56, 0.045]]) k.tone('sine', (330 + 14 * i) * r, (326 + 14 * i) * r, at, Math.min(0.2, t + seconds - at), v, out);
    } } },
  /** The rope: six strands taken up one after another, each strained to breaking, and creaking. */
  gateSignRope: { ...warned(0.6), play(k, t, out, seconds) {
    [1, 1.09, 1.21, 1.31, 1.47, 1.6].forEach((r, i) => {
      const from = (seconds * i) / 9;
      k.tone('triangle', 330 * r, 330 * r, t + from, 0.12, 0.16, out);
      k.tone('triangle', 165 * r, 660 * r, t + from, seconds - from, 0.06, out, { a: (seconds - from) * 0.85 });
    });
    for (let i = 0; i < 6; i++) k.burst(t + seconds * (0.5 + 0.075 * i), 0.05, 0.26, 'bandpass', 1500 + 230 * i, 2100 + 260 * i, out, { q: 7, a: 0.008 }); } },
  /** The cuts: a blade the length of a ship drawn from its sheath: nothing under it, and it rings on. */
  gateSignBlade: { ...warned(0.7), play(k, t, out, seconds) {
    k.burst(t, seconds, 0.15, 'bandpass', 1500, 6200, out, { q: 5, a: seconds * 0.8 });
    for (const [f, v] of [[1397, 0.05], [2093, 0.045], [3322, 0.02]]) k.tone('sine', f, f * 1.03, t, seconds, v, out, { a: seconds * 0.88 }); } },
  /** Let go: the threads that hold a warship part, four of them, and her drive lights. */
  gateSignThreads: { ...warned(0.8), play(k, t, out, seconds) {
    [0, 0.19, 0.29, 0.52].forEach((u, i) => {
      k.burst(t + seconds * u, 0.07, 0.3, 'highpass', 2600, 1400, out);
      k.tone('triangle', 1500 - 210 * i, 190, t + seconds * u, 0.16, 0.13, out, { slide: 0.08 });
    });
    k.burst(t + seconds * 0.3, seconds * 0.7, 0.34, 'lowpass', 160, 950, out, { a: seconds * 0.62 });
    k.buzz('sawtooth', 49, 104, 1.007, 0.8, t + seconds * 0.3, seconds * 0.7, 0.16, out, { a: seconds * 0.6 }); } },
  /** The millstones: one of the two wheels, `off` (0 the near, 1 the far: a tone higher), turning on itself: stone on stone, slow and even. */
  gateSignStones: { bus: 'warn', takes: 2, dur: (seconds) => seconds, duck: 'warn', hold: 1, play(k, t, out, seconds, off) {
    const n = 5, beat = seconds / n, up = off ? 1.12 : 1;
    for (let i = 0; i < n; i++) {
      const v = 0.6 + 0.1 * i, at = t + (i + 0.12 * off) * beat, long = i < n - 1 ? beat * 0.62 : t + seconds - at;
      k.burst(at, long, 0.5 * v, 'bandpass', 560 * up, 410 * up, out, { q: 6, a: beat * 0.4 });
      k.burst(at, long, 0.3 * v, 'bandpass', 1750 * up, 1400 * up, out, { q: 6, a: beat * 0.4 });
      k.tone('thump', 73 * up, 65 * up, at, long, 0.13 * v, out, { a: beat * 0.35 });
    } } },
  /** The geysers: something under its plates, knocking to be let out, two and two, higher each time, over steam. */
  gateSignKnocks: { ...warned(1), play(k, t, out, seconds) {
    for (let i = 0; i < 5; i++) for (const more of [0, 0.13]) {
      const at = t + (seconds * i) / 5 + more, f = 98 * 1.19 ** i;
      k.tone('thump', f * 1.5, f, at, 0.14, more ? 0.24 : 0.34, out, { slide: 0.03 });
      k.burst(at, 0.04, 0.12, 'bandpass', f * 9, f * 6, out, { q: 1.5 });
    }
    k.burst(t, seconds, 0.08, 'bandpass', 1700, 3300, out, { q: 1.5, a: seconds * 0.93 }); } },
  /** Wreck to wreck: its heart alone, gathering itself: its one note, held, and the octave over it as it goes. */
  gateSignLeap: { ...warned(1), play(k, t, out, seconds) {
    heart(k, t, seconds, 0.16, out, 1, { a: seconds * 0.8 });
    heart(k, t + seconds * 0.6, seconds * 0.4, 0.1, out, 2, { a: seconds * 0.34 });
    breath(k, t, seconds, 300, 700, 0.05, out, { a: seconds * 0.9 }); } },
  /** …and the wreck it goes for answers, dead iron struck three times. */
  gateWreckAnswers: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    for (const u of [0.24, 0.48, 0.72]) iron(k, 147, t + seconds * u, seconds * 0.26, 0.1, out); } },
  /** The flower: six petals' notes, out from the middle, one low, one high, and all of them stay. */
  gateSignPetals: { ...warned(0.6), play(k, t, out, seconds) {
    [1, 4 / 3, 3 / 4, 16 / 9, 9 / 16, 9 / 4].forEach((r, i) => {
      const from = (seconds * i) / 7;
      k.tone('sine', HEART * r, HEART * r, t + from, seconds - from, 0.075, out, { a: 0.025, hold: (seconds - from) * 0.75 });
      k.tone('triangle', HEART * r, HEART * r, t + from, 0.16, 0.05, out);
    }); } },
  /** Whole again: its arcs come home from all over the sky, six blows on iron, nearer and nearer together, over the longest breath it ever draws. */
  gateSignWhole: { ...warned(2), play(k, t, out, seconds) {
    breath(k, t, seconds, 120, 1250, 0.26, out, { a: seconds * 0.95 });
    for (let i = 0; i < 6; i++) { const at = seconds * (0.04 + 0.92 * (1 - (1 - i / 6) ** 1.5)); iron(k, 87 * 1.122 ** i, t + at, Math.min(1.1, seconds - at), 0.12 + 0.012 * i, out); }
    heart(k, t + seconds * 0.5, seconds * 0.5, 0.07, out, 1, { a: seconds * 0.45 }); } },
  /** A horn or bow it lost, adrift: its small engine coughs twice, catches, and it is on its way home. */
  gateStrayTurns: { ...warned(0.4), play(k, t, out, seconds) {
    for (const u of [0, 0.2]) k.burst(t + seconds * u, 0.12, 0.2, 'bandpass', 420, 260, out, { q: 2, a: 0.02 });
    k.buzz('sawtooth', 165, 494, 1.007, 0.5, t + seconds * 0.4, seconds * 0.6, 0.09, out, { a: seconds * 0.5 });
    k.burst(t + seconds * 0.4, seconds * 0.6, 0.16, 'bandpass', 800, 2300, out, { q: 1.4, a: seconds * 0.5 }); } },

  // ---- what they do
  /** A sheet of its fire let go, `seconds` long, `high` 0 (deep and rolling: a wall, a full throat) to 1 (thin: a pipe of it, a petal). */
  gateFire: { bus: 'blasts', takes: 2, dur: (seconds) => seconds, play(k, t, out, seconds, high) {
    const f = 2 ** (1.5 * high);
    k.tone('thump', 88 * f ** 0.4, 30, t, Math.min(0.8, seconds), 0.42 - 0.12 * high, out, { slide: 0.28 });
    k.burst(t, 0.3, 0.34, 'bandpass', 900 * f, 420 * f, out, { q: 0.7, a: 0.02 });
    sheet(k, t, out, seconds, high); }, over: (k, t, out, seconds, high) => sheet(k, t, out, seconds, high) },
  /** Something of it coming at you: `seconds` till it is by, and gone behind you a second later, its voice dropped. `weight` 1 (the whole ring) to 0 (its heart). */
  gateRush: { bus: 'blasts', takes: 2, dur: (seconds) => seconds + 1.1, play(k, t, out, seconds, weight) {
    nears(k, t, out, seconds, weight);
    k.tone('thump', 96 - 30 * weight, 26, t + seconds, 0.9, 0.3 + 0.2 * weight, out, { slide: 0.3 }); }, over: (k, t, out, seconds, weight) => nears(k, t, out, seconds, weight) },
  /** The petals of its door shut: iron on iron, all six. */
  gateShuts: { bus: 'blasts', takes: 0, dur: 1.9, play(k, t, out) {
    k.tone('thump', 74, 25, t, 1, 0.55, out, { slide: 0.28 });
    iron(k, 98, t, 1.85, 0.17, out);
    for (let i = 1; i < 6; i++) k.burst(t + 0.022 * i, 0.09, 0.2, 'bandpass', 1500 - 130 * i, 600, out, { q: 1 }); } },
  /** The guns of the ships in it, for `seconds`: `flak` 0, her great ones, volley on volley; 1, her bursts, laid all along the sky. */
  gateBattery: { bus: 'blasts', takes: 2, dur: (seconds) => seconds, play(k, t, out, seconds, flak) {
    const long = seconds - (flak ? 0.3 : 0.45), n = Math.round(long / (flak ? 0.17 : 0.4)) + 1, every = long / (n - 1); // (the last round over as it is)
    for (let i = 0; i < n; i++) {
      const at = t + (i + k.about(0.02) - 1) * every, v = 1 - 0.35 * (i / n);
      if (flak) { k.burst(at, 0.3, 0.22 * v, 'bandpass', 1250 - 160 * (i % 3), 360, out, { q: 0.8 }); k.tone('thump', 150 - 12 * (i % 4), 58, at, 0.18, 0.2 * v, out, { slide: 0.07 }); } else {
        k.tone('thump', 104 - 9 * (i % 3), 32, at, 0.45, 0.36 * v, out, { slide: 0.16 });
        k.burst(at, 0.42, 0.24 * v, 'lowpass', 1500, 160, out);
        k.tone('sine', 211 + 24 * (i % 3), 206, at, 0.4, 0.06 * v, out);
      }
    } } },
  /** The six beams, wrung for `seconds`: they light, and the whole rope of them is turned tight. */
  gateWrings: { bus: 'blasts', takes: 1, dur: (seconds) => seconds + 0.6, play(k, t, out, seconds) {
    k.burst(t, 0.12, 0.3, 'bandpass', 2300, 1100, out, { q: 0.8 });
    k.tone('thump', 108, 40, t, 0.5, 0.32, out, { slide: 0.2 });
    for (const [f, v] of [[98, 0.11], [147, 0.08], [104, 0.08]]) k.buzz('sawtooth', f, f * 1.9, 1.013, 0.8, t, seconds + 0.55, v, out, { a: 0.05, hold: seconds * 0.7 });
    k.burst(t, seconds + 0.55, 0.17, 'bandpass', 500, 1500, out, { q: 3, a: seconds * 0.85 }); } },
  /** One horn's slash, and the cut it leaves in the dark, burning. */
  gateSlash: { bus: 'blasts', takes: 0, dur: 2, gap: 0.3, play(k, t, out) {
    k.burst(t, 0.55, 0.42, 'bandpass', 500, 3600, out, { q: 1.2, a: 0.3 });
    k.tone('sine', 1397, 990, t + 0.12, 0.9, 0.07, out, { a: 0.12 });
    k.tone('thump', 120, 36, t + 0.28, 0.6, 0.36, out, { slide: 0.2 });
    k.burst(t + 0.35, 1.6, 0.17, 'bandpass', 1500, 380, out, { q: 0.8, a: 0.1 }); } },
  /** The two wheels come together, `seconds` of it, and clap. */
  gateClaps: { bus: 'blasts', takes: 1, dur: (seconds) => seconds + 2.12, play(k, t, out, seconds) {
    grinds(k, t, out, seconds);
    k.tone('thump', 80, 22, t + seconds, 1.3, 0.62, out, { slide: 0.35 });
    iron(k, 73, t + seconds, 2.1, 0.2, out);
    k.burst(t + seconds, 1.7, 0.36, 'lowpass', 1500, 110, out); }, over: (k, t, out, seconds) => grinds(k, t, out, seconds) },
  /** Pillars of fire out of its plates, `n` of them, `every` so many seconds. */
  gateSpouts: { bus: 'blasts', takes: 2, dur: (n, every) => (n - 1) * every + 0.92, play(k, t, out, n, every) {
    for (let i = 0; i < n; i++) {
      const at = t + i * every, f = 1 + 0.12 * ((i * 5) % 7);
      k.tone('thump', 92 * f, 40, at, 0.28, 0.24, out, { slide: 0.12 });
      k.burst(at, 0.9, 0.17, 'bandpass', 480 * f, 1700 * f, out, { q: 0.8, a: 0.09, slide: 0.3 });
    } } },
  /** Whole again: the ring shuts `shuts` seconds on, for a breath every voice it has sounds at once, and `bursts` seconds on it bursts. */
  gateIsWhole: { bus: 'blasts', takes: 2, dur: (shuts, bursts) => bursts + 3.02, duck: 'big', hold: 2.6, play(k, t, out, shuts, bursts) {
    const breathes = bursts - shuts;
    k.burst(t, shuts, 0.26, 'lowpass', 260, 1300, out, { a: shuts * 0.95 });
    k.tone('thump', 74, 27, t + shuts, 1, 0.5, out, { slide: 0.3 });
    iron(k, 73, t + shuts, breathes, 0.17, out);
    for (const [r, v] of [[1 / 8, 0.12], [1 / 4, 0.08], [1 / 2, 0.06], [3 / 4, 0.05]]) k.buzz('sawtooth', HEART * r, HEART * r, 1.007, 0.5, t + shuts, breathes, v, out, { a: 0.1, hold: breathes * 0.8 });
    heart(k, t + shuts, breathes, 0.1, out, 1, { a: 0.2, hold: breathes * 0.7 });
    k.tone('thump', 82, 20, t + bursts, 1.7, 0.66, out, { slide: 0.45 });
    k.burst(t + bursts, 0.14, 0.4, 'bandpass', 2200, 700, out, { q: 0.7 });
    k.burst(t + bursts, 3, 0.38, 'lowpass', 1900, 90, out, { a: 0.02 }); } },
  /** One of its pairs of small guns: four green shots, coughed. */
  gateGun: { bus: 'guns', takes: 0, dur: 0.56, gap: 0.06, play(k, t, out) {
    for (let i = 0; i < 4; i++) {
      k.tone('thump', 175 - 9 * i, 72, t + 0.12 * i, 0.15, 0.18, out, { slide: 0.06 });
      k.burst(t + 0.12 * i, 0.14, 0.13, 'bandpass', 1150, 420, out, { q: 1.6 });
    } } },

  // ---- what becomes of it
  /** From its first stage to its second, `seconds` long: the hoods slide off the ships in it, their guns run out, and the six petals of its door fold back on their hinges. */
  gateWakes: { bus: 'ships', takes: 1, dur: (seconds) => seconds, duck: 'big', hold: 3, play(k, t, out, seconds) {
    strain(k, t, seconds * 0.75, 39, 58, 0.16, out, { a: seconds * 0.4 });
    for (let i = 0; i < 3; i++) iron(k, 110 * 1.19 ** i, t + seconds * (0.36 + 0.1 * i), 1.5, 0.13, out);
    for (let i = 0; i < 6; i++) k.burst(t + seconds * (0.42 + 0.075 * i), 0.6, 0.2, 'bandpass', 700 + 60 * i, 240, out, { q: 5, a: 0.2 });
    breath(k, t + seconds * 0.55, seconds * 0.45, 190, 520, 0.24, out, { a: seconds * 0.3 });
    heart(k, t + seconds * 0.7, seconds * 0.3, 0.03, out, 1, { a: seconds * 0.15 }); } },
  /** To its third, `seconds` long: three horns and three ships swing out of the ring, an arm at a time, till it is a star. */
  gateUnfolds: { bus: 'ships', takes: 1, dur: (seconds) => seconds, duck: 'big', hold: 3, play(k, t, out, seconds) {
    for (let i = 0; i < 6; i++) {
      const at = t + seconds * (0.06 + 0.11 * i);
      k.burst(at, seconds * 0.24, 0.24, 'bandpass', 210 + 30 * i, 640 + 90 * i, out, { q: 6, a: seconds * 0.17 });
      iron(k, 82 * 1.122 ** i, at + seconds * 0.2, 1.3, 0.1, out);
    }
    strain(k, t, seconds * 0.9, 36, 73, 0.14, out, { a: seconds * 0.7 });
    k.tone('thump', 78, 24, t + seconds * 0.84, seconds * 0.16, 0.5, out, { slide: 0.35 });
    heart(k, t + seconds * 0.7, seconds * 0.3, 0.045, out, 1, { a: seconds * 0.12 }); } },
  /** To its fourth, `seconds` long: it draws in, shuts, and the ring breaks in six. */
  gateBreaks: { bus: 'ships', takes: 1, dur: (seconds) => seconds + 1.52, duck: 'big', hold: 3, play(k, t, out, seconds) {
    const breaks = seconds * 0.4;
    strain(k, t, breaks, 62, 131, 0.16, out, { a: breaks * 0.92 });
    k.tone('thump', 84, 21, t + breaks, 1.6, 0.62, out, { slide: 0.4 });
    k.burst(t + breaks, 2.2, 0.34, 'lowpass', 1700, 120, out);
    for (let i = 0; i < 6; i++) { k.burst(t + breaks + 0.16 * i, 0.07, 0.36, 'bandpass', 2700 - 260 * i, 900, out, { q: 0.8 }); iron(k, 131 / 1.1 ** i, t + breaks + 0.16 * i, 1.6, 0.1, out); }
    k.buzz('sawtooth', 87, 41, 1.02, 0.9, t + breaks + 0.4, seconds + 1.1 - breaks, 0.13, out, { a: 0.4 });
    heart(k, t + seconds, 1.5, 0.06, out, 1, { a: 0.5 }); } },
  /** To its fifth, `seconds` long: all that iron lets go of it, one long sigh, and there is its heart. */
  gateBares: { bus: 'ships', takes: 1, dur: (seconds) => seconds + 1.52, duck: 'big', hold: 3, play(k, t, out, seconds) {
    k.buzz('sawtooth', 78, 29, 1.02, 0.9, t, seconds * 0.8, 0.18, out, { a: 0.1 });
    for (let i = 0; i < 4; i++) iron(k, 104 / 1.19 ** i, t + seconds * 0.15 * i, 1.7, 0.13, out);
    breath(k, t, seconds * 0.9, 900, 150, 0.28, out, { a: 0.15 });
    heart(k, t + seconds * 0.45, seconds * 0.55 + 1.5, 0.12, out, 1, { a: seconds * 0.35 });
    heart(k, t + seconds, 1.5, 0.05, out, 1.5, { a: 0.4 }); } },
  /** A horn, a bow or a gun shot off it: plates torn, a blow on the ring that all of it feels, and it cries out, short. */
  gateTears: { bus: 'blasts', takes: 0, dur: 1.7, gap: 0.15, play(k, t, out) {
    k.tone('thump', 98, 30, t, 0.7, 0.42, out, { slide: 0.22 });
    k.burst(t, 0.5, 0.32, 'bandpass', 1900, 420, out, { q: 1.2 });
    iron(k, 123, t + 0.05, 1.6, 0.11, out);
    k.buzz('sawtooth', 208, 87, 1.02, 0.7, t + 0.08, 1, 0.09, out, { a: 0.1 }); } },
  /** A warship it threw, past you: her drive dies, she burns for `seconds`, and breaks up. */
  gateShipDies: { bus: 'blasts', takes: 1, dur: (seconds) => seconds + 1.62, play(k, t, out, seconds) {
    k.buzz('sawtooth', 110, 33, 1.02, 0.8, t, seconds, 0.12, out);
    k.burst(t, seconds, 0.14, 'lowpass', 520, 900, out, { a: seconds * 0.8 });
    for (let i = 0; i < 3; i++) k.burst(t + seconds * (0.35 + 0.2 * i), 0.3, 0.2, 'bandpass', 800 - 130 * i, 220, out, { q: 0.8 });
    k.tone('thump', 90, 26, t + seconds, 1, 0.5, out, { slide: 0.3 });
    k.burst(t + seconds, 1.6, 0.32, 'lowpass', 1500, 130, out);
    iron(k, 139, t + seconds + 0.06, 1.3, 0.11, out); } },
  /** Its dead ring, adrift: now and then a plate of it gives, far off. */
  gateHusk: { bus: 'ships', takes: 0, dur: 3.12, play(k, t, out) {
    const f = 62 * k.about(0.12);
    k.burst(t, 3, 0.1, 'bandpass', f * 5, f * 3.6, out, { q: 11, a: 1.2 });
    k.buzz('sawtooth', f, f * 0.8, 1.02, 0.8, t + 0.2, 2.9, 0.035, out, { a: 1.1 }); } },
  /** Its last quarter: it will take no more till it has been whole once more: its heart cries out, three times, each higher. */
  gateLast: { bus: 'warn', takes: 0, dur: 2.6, duck: 'alarm', hold: 1.6, play(k, t, out) {
    [1, 1.125, 1.5].forEach((r, i) => heart(k, t + 0.42 * i, i === 2 ? 1.7 : 0.4, 0.13, out, r, { a: 0.03, hold: i === 2 ? 0.7 : 0.2 }));
    k.tone('thump', 73, 36, t, 1.2, 0.28, out, { a: 0.02 });
    strain(k, t, 2.4, 55, 41, 0.08, out, { a: 0.3 }); } },
  /** The blow that ends it: its note breaks and falls, all that iron with it, and the last of its breath goes out. */
  gateDies: { bus: 'blasts', takes: 0, dur: ENDS, duck: 'big', hold: 3.2, play(k, t, out) {
    k.tone('thump', 84, 19, t, 1.9, 0.68, out, { slide: 0.5 });
    k.burst(t, 1.8, 0.4, 'lowpass', 2000, 110, out);
    heart(k, t, 0.5, 0.16, out);
    k.tone('sine', HEART, HEART / 4, t + 0.5, 2.6, 0.12, out, { a: 0.02 });
    for (let i = 0; i < 6; i++) iron(k, 123 / 1.13 ** i, t + 0.35 + 0.36 * i, 2, 0.12 - 0.012 * i, out);
    k.buzz('sawtooth', 73, 24, 1.02, 0.9, t + 0.4, 4, 0.13, out, { a: 0.4 });
    breath(k, t + 1.6, 4.7, 620, 110, 0.18, out, { a: 0.9 }); } },
  /** It stands open, and dead: one blow on iron, a long way off, and nothing after it. */
  gateStands: { bus: 'blasts', takes: 0, dur: 4.42, play(k, t, out) {
    k.tone('thump', 58, 28, t, 1.4, 0.26, out, { slide: 0.5 });
    iron(k, 65, t, 4.4, 0.13, out); } },

  // ---- that it is there
  /** What is under all of it in `stage` 1 to 5, begun again every BED seconds: its iron, its breath, and its heart, farther or nearer. */
  gateBed: { bus: 'ships', takes: 1, dur: 5.42, play(k, t, out, stage) {
    const o = { a: 1.4, rel: 1.4 }, low = [43.65, 46.25, 49, 41.2, 0][stage - 1], air = [150, 210, 260, 180, 0][stage - 1], near = [0.0016, 0.003, 0.0048, 0.008, 0.017][stage - 1];
    if (low) {
      k.tone('thump', low, low, t, 4, 0.03, out, o);
      k.tone('triangle', low * 6.04, low * 5.96, t, 4, 0.01, out, o);
      k.burst(t, 4, 0.035, 'bandpass', air, air * 1.6, out, { q: 2.4, ...o });
    }
    heart(k, t, 4, near, out, 1, o);
    if (stage === 5) k.tone('sine', HEART / 2, HEART / 2, t, 4, 0.01, out, o); } },
});
/** Seconds from one `gateBed` to the next: it goes out as that comes in. */
export const BED = 4;
