// Each side's tune, as notes: what a boss inbound and a last stand are made of (fight.js), and later what its bosses and
// capitals carry in the music and what a new rank sounds (see the sound design, §3).

/** The scale of an even fight, on the sector's own root. */
export const MINOR = Object.freeze([0, 2, 3, 5, 7, 8, 10]);

/**
 * Two bars each: `[step, degree, length]` in the scale (0 the root, -3 the fifth below). They grow from the hails the
 * sides already have: the Compact's rises a fourth, the Hegemony's falls one. The Bloom's is in semitones,
 * `[step, from, length, to]`, and slides.
 */
export const TUNES = Object.freeze({
  compact: [[0, -3, 4], [4, 0, 8], [12, 1, 4], [16, 2, 6], [22, 1, 2], [24, 0, 8]],
  hegemony: [[0, 0, 3], [3, 0, 1], [4, -3, 8], [12, -2, 4], [16, -3, 3], [19, -4, 1], [20, -5, 4], [24, -7, 8]],
  rogue: [[2, 0, 2], [6, 2, 1], [8, 3, 2], [11, 2, 1], [14, 0, 2], [18, -1, 2], [22, 0, 1], [24, -3, 5]],
  bloom: [[0, 0, 10, 1], [12, 1, 4, 0], [16, 6, 12, 5], [28, 5, 4, 1]],
});

const semis = (degree) => MINOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
/** The first bar of `side`'s tune: `{ at, length }` in steps from its first note, `from` and `to` in semitones over the root. */
export function opening(side) {
  const first = TUNES[side][0][0];
  return TUNES[side].filter(([step]) => step <= 16).map(([step, d, length, to]) => ({
    at: step - first, length, from: side === 'bloom' ? d : semis(d), to: side === 'bloom' ? to : semis(d) }));
}
/** How long a note `length` steps long sounds, at `step` seconds a step. */
const held = (length, step) => Math.max(0.12, length * step * 1.1);
/** Seconds `side`'s first bar is heard for, at `step` seconds a step. */
export const sungFor = (side, step) => Math.max(...opening(side).map(({ at, length }) => at * step + held(length, step)));
/** That bar, sounded by the makers `k` from `t`: `root` hertz, `step` seconds, `peak` loud. Brass, or for the Bloom a voice. */
export function sing(k, t, out, side, { root, step, peak }) {
  const notes = opening(side);
  for (const { at, length, from, to } of notes) {
    const f = root * 2 ** (from / 12), g = root * 2 ** (to / 12), len = held(length, step);
    for (const x of [-6, 6]) k.tone('sawtooth', f, g, t + at * step, len, peak, out, { a: Math.min(0.06, len * 0.3), hold: len * 0.45, detune: x });
    k.tone('triangle', f, g, t + at * step, len, peak * 1.4, out, { a: Math.min(0.06, len * 0.3), hold: len * 0.45 });
  }
  const last = notes.at(-1);
  return (last.at + last.length) * step; // seconds it takes
}
