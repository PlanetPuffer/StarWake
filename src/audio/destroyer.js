// The navies' destroyers' own sounds (sim/destroyer.js, the destroyers' design §9): the Hegemony's rail whining up and its one flat crack, its charge dropped off the
// chute and the low thump of its ring; the six small pops of its big missile opening; the Compact's hatches knocking, the tick of each missile's jump, the one long
// low note of the penetrating missile, the dish's hum and the static of your jammed radar. All tones and soft noise: nothing here is scratchy.

const PAIRS = 4; // of the eight hatches, which lift two by two

export const DESTROYER_SOUNDS = Object.freeze({
  /** The rail lights from the breech forward: a clean whine climbing two octaves and a half over a hum, louder to the end. */
  destroyerWhine: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    const swell = { a: seconds * 0.85 };
    k.tone('triangle', 960, 1040, t, 0.5, 0.16, out, { a: 0.01, hold: 0.25 }); // (heard as it begins)
    k.tone('sine', 1440, 1560, t, 0.5, 0.09, out, { a: 0.01, hold: 0.25 });
    k.tone('sine', 240, 1440, t, seconds, 0.3, out, swell);
    k.tone('triangle', 360, 2160, t, seconds, 0.09, out, swell);
    k.tone('thump', 70, 140, t, seconds, 0.2, out, swell); } },
  /** The slug: one flat crack, and the weight of it after. */
  destroyerCrack: { bus: 'blasts', takes: 0, dur: 0.9, duck: 'big', hold: 0.3, play(k, t, out) {
    k.burst(t, 0.07, 0.75, 'lowpass', 5200, 1400, out, { a: 0.002 });
    k.tone('thump', 190, 38, t, 0.4, 0.85, out);
    k.burst(t + 0.04, 0.85, 0.22, 'lowpass', 900, 120, out, { deep: true, a: 0.03 }); } },
  /** The charge leaves the chute: two knocks of its clamps, and a note falling for as long as its fuse. */
  destroyerDrop: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    for (const wait of [0, 0.13]) k.tone('thump', 210, 85, t + wait, 0.11, 0.55, out);
    k.tone('sine', 880, 196, t + 0.2, seconds - 0.2, 0.3, out, { a: 0.05, hold: (seconds - 0.2) * 0.6 });
    k.tone('triangle', 440, 98, t + 0.2, seconds - 0.2, 0.12, out, { a: 0.05, hold: (seconds - 0.2) * 0.6 }); } },
  /** Its ring goes out: a low thump with a long tail. */
  destroyerThump: { bus: 'blasts', takes: 0, dur: 1.8, duck: 'big', hold: 0.8, play(k, t, out) {
    k.tone('thump', 96, 30, t, 1.1, 0.95, out);
    k.tone('sine', 58, 29, t, 1.8, 0.55, out, { a: 0.02 });
    k.burst(t, 1.5, 0.3, 'lowpass', 600, 60, out, { deep: true, a: 0.04 }); } },
  /** The big missile opens into six: six small hollow pops, one after another. */
  destroyerPops: { bus: 'ships', takes: 0, dur: 0.46, play(k, t, out) {
    for (let i = 0; i < 6; i++) {
      const at = t + i * 0.065;
      k.tone('sine', (620 + 90 * (i % 3)) * k.about(0.04), 210, at, 0.07, 0.34, out);
      k.burst(at, 0.04, 0.16, 'lowpass', 2400, 700, out);
    } } },
  /** Its hatches lift in pairs: eight soft knocks over the time it takes. */
  destroyerKnocks: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    for (let i = 0; i < PAIRS * 2; i++) {
      const at = t + (Math.floor(i / 2) * seconds) / PAIRS + (i % 2) * 0.07, f = i % 2 ? 300 : 360;
      k.tone('thump', f, f * 0.45, at, seconds / PAIRS - 0.07, 0.6, out);
      k.tone('triangle', f * 2.4, f * 2.2, at, 0.1, 0.16, out);
    } } },
  /** One of them jumps ahead: a small clean tick. */
  destroyerTick: { bus: 'ships', takes: 0, dur: 0.06, gap: 0.04, play(k, t, out) {
    k.tone('sine', 1900, 950, t, 0.05, 0.3, out, { a: 0.002 }); } },
  /** The great hatch opens for the penetrating missile: one long low note. */
  destroyerNote: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    const held = { a: 0.12, hold: seconds * 0.7 };
    k.tone('sawtooth', 110, 110, t, seconds, 0.07, out, held);
    k.tone('triangle', 220, 220, t, seconds, 0.2, out, held);
    k.tone('thump', 110, 110, t, seconds, 0.3, out, held);
    k.tone('sine', 331, 331, t, seconds, 0.14, out, held); } },
  /** The dish comes to life to turn a missile of yours: a hum that rises. */
  destroyerHum: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    const swell = { a: seconds * 0.8 };
    k.tone('sine', 726, 780, t, 0.45, 0.15, out, { a: 0.01, hold: 0.2 });
    k.tone('triangle', 180, 540, t, seconds, 0.24, out, swell);
    k.tone('sine', 363, 1089, t, seconds, 0.22, out, swell);
    k.tone('sine', 545, 1635, t, seconds, 0.1, out, swell); } },
  /** Your radar jammed: a low soft wash of noise, said again as long as it lasts. */
  destroyerStatic: { bus: 'ships', takes: 0, dur: 1.3, gap: 1.05, play(k, t, out) {
    k.burst(t, 1.05, 0.05, 'bandpass', 1300 * k.about(0.15), 1100, out, { q: 0.7, a: 0.25, rel: 0.25 }); } },
});
