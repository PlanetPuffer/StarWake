// The attack of the one that tears by hand, beat after beat: it gathers itself, springs, lands on what it hunts, takes hold, throws its weight back till
// something tears, and drops off. Each gives what movers.js houndPose wants (`act`) and how its light runs; the ground at 0, -z ahead.
import { clamp, ease, mix } from './field.js';
import { hinged, frame, point } from './rig.js';
import { keyed } from './digging.js';

const pair = ([x, y, z]) => [[x, y, z], [-x, y, z]], own = ([x, y, z]) => [{ own: [x, y, z] }, { own: [-x, y, z] }];
/** The beats, in seconds from when it stops to gather. */
export const BEATS = { spring: 0.75, lands: 1.25, clamps: 1.5, tug: 1.95, heave: 2.5, tears: 3.05, down: 3.65, drops: 4.25 };
/** On it: `far` its forefeet are ahead of where it stood, `high` up; `hold` where its hind feet push from ([y, z] off its forefeet); `pull` (0 to 1) of its weight thrown back. */
const held = ({ far, high, hold: [y, z] }, pull) => ({ at: [0, high - 2.1 + 0.9 * pull, -far + 4.3 + 2.0 * pull], turn: [mix(0.34, 0.86, pull), 0, 0], tuck: 0.35 - 0.3 * pull, paws: pair([1.7, high, -far]), hocks: pair([1.6, high + y, -far + z]) });
/** Held on: `pull` how far it has thrown itself back. */
export const hangsOn = (o, pull) => ({ ...held(o, pull), head: [mix(-0.95, -0.72, pull), 0, 0], open: 0.12 });
/** The whole of it at `t`; `falls` how far back it lands. */
export function attack(t, o) {
  const { far, high, falls = 9 } = o, b = BEATS;
  if (t < b.spring) { const q = ease(t / 0.55); return { act: { at: [0, mix(-0.2, -1.55, q), 1.1 * q], turn: [mix(0, 0.16, q), 0, 0], tuck: 0.45 * q, head: [mix(0, 0.12, q), 0, 0], open: mix(0.35, 0.95, q), paws: pair([1.75, 0, -2.6]), hocks: pair([1.7, 0, 2.6]) }, charge: q }; }
  if (t < b.lands) { // stretched out in the air
    const q = (t - b.spring) / (b.lands - b.spring), h = held(o, 0), arc = 4 * (2.2 + 0.12 * high) * q * (1 - q);
    return { act: { at: [0, mix(-1.55, h.at[1], q) + arc, mix(1.1, h.at[2], q)], turn: [mix(0.55, 0.2, ease(q)), 0, 0], tuck: -0.12 * Math.sin(Math.PI * q), head: [0.2, 0, 0], open: 1.05, paws: own([1.6, mix(1.6, 3.4, ease(q * 2.5)), mix(-4.4, -6.6, ease(q * 2.5))]), hocks: q < 0.12 ? pair([1.7, 0, 2.6]) : own([1.3, mix(0.9, 0.6, q), mix(6.4, 2.4, ease(q * 1.3 - 0.3))]) }, charge: 1 };
  }
  if (t < b.tears) { // down on it and hold taken; a tug, then all its weight
    const sink = Math.exp(-(t - b.lands) * 7) * Math.sin(Math.min(1, (t - b.lands) / 0.14) * Math.PI * 0.5), bite = ease((t - 1.33) / (b.clamps - 1.33)), pull = keyed([[b.clamps + 0.12, 0], [b.tug + 0.15, 0.5], [b.tug + 0.35, 0.22], [b.heave, 0.3], [b.heave + 0.3, 0.85], [b.tears, 1]], t), h = hangsOn(o, pull), strain = pull * 0.05 * Math.sin(t * 43);
    return { act: { ...h, at: [0, h.at[1] - 0.8 * sink, h.at[2]], head: [mix(0.25, h.head[0], bite), strain, strain], open: mix(1.05, 0.12, ease((t - 1.4) / 0.1)) }, charge: 1 - 0.5 * bite };
  }
  if (t < b.down) { // it comes away with it
    const q = (t - b.tears) / (b.down - b.tears), h = held(o, 1), z = -far + falls;
    return { act: { at: [0, mix(h.at[1], -0.9, q) + 9 * q * (1 - q), mix(h.at[2], z, q)], turn: [mix(0.86, 0.1, ease(q)), 0, 0], tuck: 0.1, head: [mix(-0.72, 0.35, ease(q * 2)), 0, 0], open: 0.16, paws: own([1.6, mix(2.0, 0.2, q), -4.2]), hocks: q < 0.75 ? own([1.4, mix(1.4, 0.2, q), 4.4]) : pair([1.7, 0, z + 2.6]) }, charge: 0.4 };
  }
  const z = -far + falls, d = t - b.down, shake = clamp(d * 5) * clamp((b.drops - 0.05 - t) * 8), dip = Math.exp(-d * 6) * 0.9; // it lets it go
  return { act: { at: [0, -0.35 - dip, z], turn: [0.04, 0.14 * shake * Math.sin(d * 17), 0], tuck: 0.15, head: [0.05 + 0.1 * shake, 0.42 * shake * Math.sin(d * 17 + 0.4), 0.2 * shake * Math.sin(d * 17)], open: t > b.drops - 0.1 ? 0.6 : 0.16, paws: pair([1.75, 0, z - 2.5]), hocks: pair([1.7, 0, z + 2.6]) }, charge: 0.3 };
}
/** Up at something overhead, `far` ahead and `high` up; it snaps at `SNAP`, and falls back. */
export const SNAP = 1.28;
export function leapsAt(t, { far, high }) {
  if (t < BEATS.spring) return attack(t, { far, high, hold: [0, 0] });
  const T = 1.45, q = clamp((t - BEATS.spring) / T), top = high - 3.2, y = mix(-1.55, -0.9, q) + 4 * (top + 1.2) * q * (1 - q), z = mix(1.1, -far * 1.55, q), after = t - BEATS.spring - T, snap = ease((t - SNAP + 0.06) / 0.07);
  if (after >= 0) return { act: { at: [0, -0.25 - 1.3 * Math.exp(-after * 5), z], turn: [0, 0, 0], tuck: 0.2, head: [0.3 * ease(after * 2), 0, 0], open: 0.5, paws: pair([1.75, 0, z - 2.5]), hocks: pair([1.7, 0, z + 2.6]) }, charge: 0.3 };
  return { act: { at: [0, y, z], turn: [keyed([[0, 0.75], [0.4, 0.62], [0.75, -0.1], [1, -0.15]], q), 0, 0], tuck: 0.1 * q, head: [mix(0.3, -0.2, snap) - 0.1 * q, 0, 0.5 * snap * (1 - q)], open: mix(1.1, 0.1, snap), paws: own([1.6, mix(1.6, 3.4, ease(q * 4)), mix(-4.4, -6.2, ease(q * 4))]), hocks: q < 0.05 ? pair([1.7, 0, 2.6]) : own([1.3, 0.4, mix(6.2, 3.2, q)]) }, charge: 1 - 0.6 * snap };
}
/** Where its hold is, in its own ground's frame. */
export const teeth = ({ at, turn, tuck = 0, head }) => point(hinged(hinged(hinged(frame(at), [0, 4.1, 0.4], turn), [0, 4.1, 0.4], [-0.4 * tuck, 0, 0]), [0, 3.9, -3.5], head), [0, 3.2, -7.0]);
