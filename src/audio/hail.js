// The short tone of a rival's hail at the centre (docs/superpowers/specs/2026-12-21-radio-voices-design.md §6): two low
// soft notes, a chime for the Compact and a hammer on plate for the Hegemony, well under the lock and missile tones. No
// other line has a sound.

/** Play `side`'s hail at time `t` on audio.js's `tone` and `burst`. */
export function playHail(side, t, tone, burst) {
  if (side === 'hegemony') {
    for (const [at, f] of [[0, 196], [0.2, 147]]) {
      tone('triangle', f, f * 0.94, t + at, 0.3, 0.09);
      burst(t + at, 0.05, 0.05, 'bandpass', 900, 700);
    }
  } else {
    for (const [at, f] of [[0, 392], [0.18, 523]]) {
      tone('sine', f, f, t + at, 0.45, 0.07);
      tone('sine', f * 2, f * 2, t + at, 0.3, 0.012);
    }
  }
}
