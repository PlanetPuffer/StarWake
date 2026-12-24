// Ships coming out of hyperspace and leaving, and your own jump. The longer and lower the bigger; the side it flies for
// is in its landing (glass, iron or flesh); how near and which side are the mix's work (see mix.js `open`).

/** How big each kind sounds, 0 to 1; `time`: seconds from the first of it to the ship being there (the sim's). */
export const KINDS = Object.freeze({
  small: { name: 'Small ships, a group', time: 0.5, size: 0.1 },
  ally: { name: 'An ally', time: 0.8, size: 0.25, friend: true },
  elite: { name: 'An elite or an ace', time: 0.8, size: 0.35 },
  boss: { name: 'A boss', time: 0.8, size: 0.75 },
  capital: { name: 'A capital', time: 2.5, size: 1 },
});
const mid = (a, b, x) => a + (b - a) * x;
/** What a side's ship leaves ringing as it lands. */
const LANDS = Object.freeze({
  compact(k, t, out, s) { for (const [f, p] of [[392, 0.05], [588, 0.03]]) k.tone('sine', f * mid(1.5, 0.5, s), f * mid(1.5, 0.5, s) * 0.99, t, mid(0.4, 2.2, s), p, out); },
  hegemony(k, t, out, s) { k.clang(mid(420, 118, s), t, mid(0.3, 1.8, s), mid(0.04, 0.075, s), out); },
  rogue(k, t, out, s) { k.clang(510, t, 0.14, 0.05, out); k.clang(430, t + 0.09, 0.14, 0.04, out); },
  bloom(k, t, out, s) { k.buzz('sawtooth', mid(190, 62, s), mid(120, 41, s), 1.33, 1.1, t - 0.05, mid(0.5, 2.4, s), 0.1, out, { a: 0.12 }); k.burst(t, mid(0.2, 0.9, s), 0.14, 'bandpass', 700, 240, out, { q: 1.6, a: 0.02 }); },
});

export const ARRIVAL_TAKES = Object.freeze({
  /** A, the drop: space drawn in toward one point, a held breath, and the weight of it landing. */
  drop(k, t, out, { time, size: s }) {
    const in_ = time * 0.92;
    k.burst(t, in_, mid(0.16, 0.3, s), 'bandpass', mid(500, 160, s), mid(3800, 1700, s), out, { a: in_ * 0.94, q: 1.1 });
    k.tone('sine', mid(150, 48, s), mid(520, 190, s), t, in_, mid(0.05, 0.1, s), out, { a: in_ * 0.9 });
    const at = t + time;
    k.tone('thump', mid(150, 78, s), mid(52, 27, s), at, mid(0.25, 1.5, s), mid(0.3, 0.62, s), out, { slide: mid(0.12, 0.6, s) });
    k.burst(at, mid(0.14, 0.9, s), mid(0.12, 0.3, s), 'lowpass', mid(2200, 900, s), 120, out);
    return at;
  },
  /** B, the crack: a whip of light a moment ahead of the ship, then the long roll of thunder after it. */
  crack(k, t, out, { time, size: s }) {
    const at = t + time;
    k.burst(t, time, 0.05, 'highpass', 2500, 6000, out, { a: time * 0.9 });
    k.burst(at, 0.03, mid(0.2, 0.34, s), 'highpass', 5200, 2000, out);
    k.tone('sawtooth', mid(1500, 700, s), mid(130, 45, s), at, mid(0.16, 0.5, s), 0.08, out);
    k.tone('thump', mid(140, 74, s), mid(48, 27, s), at + 0.02, mid(0.25, 1.3, s), mid(0.26, 0.55, s), out);
    k.burst(at + 0.05, mid(0.4, 2.4, s), mid(0.1, 0.3, s), 'lowpass', mid(1500, 600, s), 80, out, { a: mid(0.04, 0.2, s) });
    return at;
  },
});
/** `kind` flying for `side` jumping in at `t`, heard through `take`. Its landing is `time` later. */
export function arrive(k, t, out, kind, side, take = 'drop') {
  const what = KINDS[kind], at = ARRIVAL_TAKES[take](k, t, out, what);
  if (what.friend) for (const [d, f] of [[0, 392], [0.09, 523]]) k.tone('triangle', f, f, at + d, 0.3, 0.07, out, { a: 0.01 }); // one of yours: two notes, up
  else LANDS[side](k, at, out, what.size);
}
export const arriveTime = (kind) => KINDS[kind].time + mid(0.5, 3, KINDS[kind].size);

/** A ship jumping away: the arrival turned round. It gathers itself, and is a point, and gone. */
export function leave(k, t, out, size = 0.3) {
  const s = size, wind = mid(0.45, 1.5, s);
  k.tone('sine', mid(90, 40, s), mid(300, 120, s), t, wind, mid(0.14, 0.34, s), out, { a: wind * 0.9 });
  k.burst(t, wind, mid(0.1, 0.24, s), 'lowpass', 160, 1500, out, { a: wind * 0.9 });
  k.burst(t + wind, 0.35 + s * 0.5, mid(0.14, 0.26, s), 'bandpass', 4500, 500, out, { q: 1.2 });
  k.tone('sine', mid(1600, 800, s), 90, t + wind, 0.3 + 0.4 * s, 0.09, out);
}

/** The jump's beats, in seconds: render/jump.js's JUMP on the smooth-jump branch, which the build passes in place of these. From the dock it is `leave` and `drop` alone. */
export const BEATS = Object.freeze({ enter: 0.5, leave: 0.45, drop: 0.8 });
/** When the light starts to take the screen, in shares of `leave`: the sound is gone by then. */
export const LIGHT = 0.65;
/** Your own jump: the stars stretch and pull you in (`enter` seconds), and the tunnel closes round you. */
export function intoTunnel(k, t, out, b = BEATS) {
  k.tone('sine', 62, 250, t, b.enter, 0.26, out, { a: b.enter * 0.9 });
  k.burst(t, b.enter, 0.24, 'bandpass', 220, 4200, out, { a: b.enter * 0.92, q: 0.9 });
  k.tone('thump', 104, 34, t + b.enter, 0.8, 0.5, out);
  k.burst(t + b.enter, 1.2, 0.24, 'lowpass', 2400, 150, out);
}
/** The tunnel, for as long as you read the map: a low air and two notes slowly beating. `len` seconds of it. */
export function tunnel(k, t, out, len) {
  k.burst(t, len, 0.16, 'lowpass', 320, 320, out, { deep: true, a: 0.5, rel: 0.3 });
  for (const f of [82.5, 83.2, 124]) k.tone('sine', f, f, t, len, 0.055, out, { a: 0.6, rel: 0.3 });
}
/** Out of the tunnel, from the card: it quickens, light (and for a tenth of a second nothing at all), then you are there, slowing. */
export function outOfTunnel(k, t, out, b = BEATS) {
  const light = b.leave * LIGHT;
  k.tone('sine', 82, 370, t, light, 0.18, out, { a: light * 0.9 });
  k.burst(t, light, 0.26, 'bandpass', 300, 5200, out, { a: light * 0.95, q: 0.9 });
  for (const at of [0, 0.4, 0.68, 0.88]) k.tone('thump', 130, 62, t + at * light, 0.05, 0.24, out); // the throb running up
  const here = t + b.leave;
  k.tone('thump', 88, 29, here, 0.95, 0.6, out, { slide: 0.4 });
  k.burst(here, 0.05, 0.22, 'highpass', 4200, 1800, out);
  k.burst(here, b.drop + 0.3, 0.2, 'lowpass', 2600, 170, out, { a: 0.01 });
  k.tone('sawtooth', 185, 46, here, b.drop + 0.2, 0.06, out, { a: 0.03 });                        // your engines, coming down to themselves
  for (const f of [294, 441]) k.tone('sine', f, f, here + 0.3, 1.5, 0.035, out, { a: 0.4 });     // and the quiet of a new place
}
