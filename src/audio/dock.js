// The dock's sounds (see the sound design, §6), entries of sounds.js. So far the one the fight needs too: what you
// cannot afford, or cannot use. PR 3 of the design brings the rest.

/** Cannot afford: two dull knocks, no buzzer. */
export function refused(k, t, out) {
  for (const d of [0, 0.1]) { k.tone('thump', 131, 104, t + d, 0.09, 0.17, out); k.burst(t + d, 0.02, 0.05, 'lowpass', 700, 400, out); }
}

export const DOCK_SOUNDS = Object.freeze({
  refused: { bus: 'dock', takes: 0, dur: 0.21, gap: 0.15, play: refused },
});
