// The two great weapons of a battle on the ground (sim/vehicles.js `greatrockets`, `arcgun`): entries of sounds.js. Each warning climbs through the `seconds` of its sign and ends as it comes.

export const GROUNDWAR_SOUNDS = Object.freeze({
  /** Rails rising: a heavy jack taking the load, steam let go, and a tick to every lamp, each a little higher. */
  railsRise: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.tone('sawtooth', 44, 78, t, seconds, 0.09, out, { a: 0.3 });
    k.burst(t + 0.1, seconds - 0.2, 0.07, 'highpass', 2600, 4200, out, { a: seconds * 0.6 });
    for (let i = 0; i < 8; i++) k.tone('square', 520 + 60 * i, 520 + 60 * i, t + (seconds * i) / 8, 0.05, 0.035, out); } },
  /** A great rocket leaving: a thump off the rail, then a long tearing roar that goes up and away. */
  greatRocket: { bus: 'guns', takes: 0, dur: 2.52, play(k, t, out) {
    k.tone('thump', 88, 30, t, 0.6, 0.45, out, { slide: 0.25 });
    k.burst(t, 2.5, 0.3, 'lowpass', 1500, 180, out, { a: 0.08 });
    k.burst(t + 0.05, 1.9, 0.12, 'bandpass', 900, 2400, out, { q: 1.4, a: 0.3 }); } },
  /** An arc gun's horns filling: a whine in two voices that draw together as it rises. */
  arcFills: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.tone('sawtooth', 210, 1500, t, seconds, 0.05, out, { a: seconds * 0.9 });
    k.tone('sine', 330, 1530, t, seconds, 0.09, out, { a: seconds * 0.9 });
    k.burst(t, seconds, 0.03, 'bandpass', 900, 5200, out, { q: 4, a: seconds * 0.9 }); } },
  /** …and its stroke: one flat hard slap, and the hum of what it leaves running down. */
  arcStrikes: { bus: 'guns', takes: 0, dur: 0.8, play(k, t, out) {
    k.burst(t, 0.07, 0.4, 'bandpass', 3400, 1300, out, { q: 0.7 });
    k.tone('thump', 210, 60, t, 0.2, 0.3, out, { slide: 0.08 });
    k.buzz('square', 124, 62, 1.02, 0.5, t + 0.03, 0.72, 0.09, out, { a: 0.01 }); } },
  /** A place has fallen: a horn over the whole field, two notes up for `yours`, one long low one for theirs. */
  horn: { bus: 'warn', takes: 1, dur: (yours) => (yours ? 1.9 : 2.3), play(k, t, out, yours) {
    for (const [f, from, long] of yours ? [[294, 0, 0.6], [440, 0.5, 1.4]] : [[98, 0, 2.3]]) {
      for (const [times, v] of [[1, 0.09], [1.5, 0.045], [2, 0.03]]) k.buzz('sawtooth', f * times, f * times, 1.007, 0.6, t + from, long, v, out, { a: 0.09 });
      k.burst(t + from, long * 0.8, 0.025, 'bandpass', f * 3, f * 2.4, out, { q: 1.2, a: 0.1 });
    } } },
  /** A wave of theirs on its way: engines and tracks a long way off in the haze, that rise under the guns and stay a while. */
  waveEngines: { bus: 'guns', takes: 0, dur: 9.4, play(k, t, out) {
    for (const [f, from, long, v] of [[41, 0, 9.4, 0.13], [47, 0.8, 8.4, 0.11], [58, 1.9, 7.2, 0.07]]) k.buzz('sawtooth', f * 0.82, f * 1.12, 1.013, 0.5, t + from, long, v, out, { a: long * 0.6 });
    k.burst(t, 9.3, 0.16, 'lowpass', 130, 300, out, { a: 6, deep: true });
    k.burst(t + 1.2, 8, 0.035, 'bandpass', 620, 900, out, { a: 5, q: 2 }); } },
  /** Whoever it filled for has got away: the whine lets go and falls. */
  arcDies: { bus: 'warn', takes: 0, dur: 0.6, play(k, t, out) {
    k.tone('sine', 1300, 180, t, 0.58, 0.07, out, { a: 0.01 });
    k.tone('sawtooth', 900, 120, t, 0.5, 0.025, out, { a: 0.01 }); } },
});
