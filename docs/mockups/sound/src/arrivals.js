// Ships coming out of hyperspace and leaving, and your own jump: the game's own (src/audio/arrivals.js), the take it did
// not choose, and the names of the rows.
import { ARRIVAL_SOUNDS, KINDS as GAMES, TUNNEL, arrive as comes, drop } from '../../../../src/audio/arrivals.js';
import { JUMP } from '../../../../src/render/jumpbeats.js';

/** The page's rows: the game's kinds, named. */
export const KINDS = Object.freeze(Object.fromEntries(Object.entries({ small: 'Small ships, a group', ally: 'An ally', elite: 'An elite or an ace', boss: 'A boss', capital: 'A capital' })
  .map(([kind, name]) => [kind, { ...GAMES[kind], name }])));
const mid = (a, b, x) => a + (b - a) * x;

const TAKES = Object.freeze({
  /** A, the drop: space drawn in toward one point, a held breath, and the weight of it landing. */
  drop,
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
/** `kind` flying for `side` jumping in at `t`, heard through `take`. Its landing is its `time` later. */
export const arrive = (k, t, out, kind, side, take = 'drop') => comes(k, t, out, kind, side, TAKES[take]);
export const arriveTime = (kind) => GAMES[kind].time + mid(0.5, 3, GAMES[kind].size);
export { leave } from '../../../../src/audio/arrivals.js';

/** Your own jump, part by part; `tunnel` is what the game holds from the gate till the light, `len` seconds of it, whole as it closes and for the `last` of them, low between. */
export const { jumpIn, jumpOut, dropOut } = ARRIVAL_SOUNDS;
export function tunnel(k, t, into, len, last) {
  const out = k.ctx.createGain();
  out.connect(into);
  out.gain.setValueAtTime(1, t);
  out.gain.setTargetAtTime(TUNNEL.under, t + JUMP.enter, 0.65);
  out.gain.setTargetAtTime(1, t + len - last, 0.2);
  k.burst(t, len, TUNNEL.air, 'lowpass', TUNNEL.dull, TUNNEL.dull, out, { deep: true, a: 0.5, rel: 0.1 });
  for (const f of TUNNEL.notes) k.tone('sine', f, f, t, len, TUNNEL.note, out, { a: 0.6, rel: 0.1 });
}
