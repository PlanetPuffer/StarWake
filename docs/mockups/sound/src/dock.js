// The dock and the hangar bay: buying, fitting, levelling, ranks and orders. Two takes: `fit`, the thing being bolted on
// (tools and weight, a note only where something was gained), and `chord`, the console answering in notes. All quiet,
// all under a second but the two that are rare.

const SCALE = [0, 3, 5, 7, 10]; // a level's step up: level 2 is the first, level 5 the last but one
const hz = (semis) => 196 * 2 ** (semis / 12);
const bolt = (k, t, out, p = 1) => { // a socket home: a tick, a knock, and iron
  k.burst(t, 0.012, 0.1 * p, 'bandpass', 2600, 1800, out, { q: 2 });
  k.tone('thump', 165, 68, t, 0.11, 0.24 * p, out);
  k.clang(430, t, 0.09, 0.03 * p, out);
};
const ratchet = (k, t, out, n = 4) => { for (let i = 0; i < n; i++) k.burst(t + i * 0.042, 0.014, 0.07, 'bandpass', 1500 + i * 140, 1300, out, { q: 4 }); };
const pluck = (k, t, out, semis, len = 0.4, p = 0.1) => { k.tone('triangle', hz(semis), hz(semis), t, len, p, out, { a: 0.005 }); k.tone('sine', hz(semis) * 2, hz(semis) * 2, t, len * 0.6, p * 0.25, out, { a: 0.005 }); };

export const DOCK = Object.freeze({
  buy: { name: 'Buy', dur: 0.5, fit(k, t, out) { ratchet(k, t, out, 3); bolt(k, t + 0.15, out); }, chord(k, t, out) { pluck(k, t, out, 0, 0.35); pluck(k, t + 0.08, out, 7, 0.45); } },
  refused: { name: 'Cannot afford', dur: 0.3, fit(k, t, out) { for (const d of [0, 0.1]) { k.tone('thump', 131, 104, t + d, 0.09, 0.17, out); k.burst(t + d, 0.02, 0.05, 'lowpass', 700, 400, out); } }, chord(k, t, out) { pluck(k, t, out, 1, 0.2); pluck(k, t + 0.09, out, 0, 0.26); } },
  fit: { name: 'Fit to the ship', dur: 0.5, fit(k, t, out) { k.burst(t, 0.09, 0.06, 'bandpass', 700, 1600, out, { q: 2, a: 0.05 }); bolt(k, t + 0.1, out, 1.1); }, chord(k, t, out) { for (const s of [0, 5]) pluck(k, t, out, s, 0.4, 0.08); } },
  level: { name: 'Level up', dur: 1, // `level` reached, 2 to 5: each is a step higher and has more under it
    fit(k, t, out, level = 2) { const x = (level - 2) / 3; ratchet(k, t, out, 3 + level); const at = t + 0.042 * (3 + level) + 0.03; bolt(k, at, out, 1 + 0.35 * x);
      k.tone('thump', 110, 46, at, 0.25 + 0.25 * x, 0.14 + 0.2 * x, out); pluck(k, at + 0.02, out, SCALE[level - 2], 0.55 + 0.3 * x, 0.09); if (level === 5) pluck(k, at + 0.14, out, 12, 0.9, 0.08); },
    chord(k, t, out, level = 2) { for (let i = 0; i < level; i++) pluck(k, t + i * 0.07, out, SCALE[Math.min(i, 4)] + (i > 4 ? 12 : 0), 0.3 + (i === level - 1 ? 0.4 : 0), 0.09); } },
  ship: { name: 'A ship bought', dur: 2.6,
    fit(k, t, out) { k.clang(180, t, 0.4, 0.07, out); k.tone('thump', 96, 36, t, 0.6, 0.42, out); k.buzz('sawtooth', 41, 82, 2, 1.2, t + 0.35, 1.9, 0.1, out, { a: 0.8, hold: 0.4 }); k.burst(t + 0.35, 1.8, 0.07, 'bandpass', 240, 1300, out, { a: 0.9 }); pluck(k, t + 1.1, out, 0, 1.2, 0.07); pluck(k, t + 1.1, out, 7, 1.2, 0.06); },
    chord(k, t, out) { for (const [i, s] of [0, 7, 12, 16].entries()) pluck(k, t + i * 0.12, out, s, 1.4 - i * 0.1, 0.09); k.tone('sine', 98, 98, t, 1.6, 0.12, out, { a: 0.05 }); } },
  rank: { name: 'A rank gained', dur: 3, // the side's own tune, its first three notes, over a drum: the same in both takes but for the drum
    fit(k, t, out) { k.tone('thump', 140, 58, t, 0.6, 0.4, out, { slide: 0.09 }); for (const [d, s, l] of [[0.12, -5, 0.35], [0.47, 0, 0.75], [1.22, 2, 0.3], [1.52, 3, 1.3]]) for (const x of [-5, 5]) k.tone('sawtooth', hz(s), hz(s), t + d, l, 0.035, out, { a: 0.05, hold: l * 0.4, detune: x }); k.tone('sine', 98, 98, t + 1.52, 1.3, 0.12, out, { a: 0.05 }); },
    chord(k, t, out) { for (const [d, s, l] of [[0, -5, 0.4], [0.3, 0, 0.6], [0.75, 2, 0.4], [1, 3, 1.4]]) pluck(k, t + d, out, s, l, 0.11); for (const s of [0, 7, 12]) pluck(k, t + 1, out, s, 1.4, 0.05); } },
  order: { name: 'An order from the bay', dur: 0.8, fit(k, t, out) { k.clang(320, t, 0.1, 0.05, out); k.burst(t + 0.08, 0.55, 0.12, 'bandpass', 400, 1900, out, { a: 0.2, q: 1.2 }); k.tone('thump', 90, 48, t + 0.08, 0.35, 0.24, out); }, chord(k, t, out) { pluck(k, t, out, 7, 0.25); pluck(k, t + 0.09, out, 5, 0.3); } },
  mend: { name: 'Repaired in the bay', dur: 1, fit(k, t, out) { ratchet(k, t, out, 4); ratchet(k, t + 0.26, out, 4); k.burst(t + 0.16, 0.5, 0.05, 'bandpass', 3800, 3000, out, { a: 0.1, q: 3 }); bolt(k, t + 0.55, out); }, chord(k, t, out) { for (const [i, s] of [0, 3, 7].entries()) pluck(k, t + i * 0.11, out, s, 0.5, 0.08); } },
  arm: { name: 'Rearmed', dur: 0.6, fit(k, t, out) { for (const d of [0, 0.13, 0.26]) { k.clang(520, t + d, 0.06, 0.04, out); k.tone('thump', 150, 74, t + d, 0.08, 0.2, out); } }, chord(k, t, out) { for (const d of [0, 0.1, 0.2]) pluck(k, t + d, out, 0, 0.2, 0.08); } },
});
