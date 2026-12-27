// The sounds of what you buy and fit, in the dock, the warp shop and the hangar bay (see the sound design, §6), entries of
// sounds.js: tools and weight, the thing being bolted on, with a note only where something was gained. All short and
// quiet but the two that are rare, a ship and a rank: you hear them hundreds of times.
import { opening, sing } from './tunes.js';

/** A level's bell, in semitones: level 2 rings the first, level 5 the fourth. */
export const SCALE = Object.freeze([0, 3, 5, 7, 10]);
const hz = (semis) => 196 * 2 ** (semis / 12);
/** A note plucked `semis` over the dock's own, and a little of the octave on it. */
export function pluck(k, t, out, semis, len = 0.4, p = 0.1) {
  k.tone('triangle', hz(semis), hz(semis), t, len, p, out, { a: 0.005 });
  k.tone('sine', hz(semis) * 2, hz(semis) * 2, t, len * 0.6, p * 0.25, out, { a: 0.005 });
}
/** A socket home: a tick, a knock, and iron. */
function bolt(k, t, out, p = 1) {
  k.burst(t, 0.012, 0.1 * p, 'bandpass', 2600, 1800, out, { q: 2 });
  k.tone('thump', 165, 68, t, 0.11, 0.24 * p, out);
  k.clang(430, t, 0.09, 0.03 * p, out);
}
const CLICK = 0.042; // s between a ratchet's clicks
const ratchet = (k, t, out, n) => { for (let i = 0; i < n; i++) k.burst(t + i * CLICK, 0.014, 0.07, 'bandpass', 1500 + i * 140, 1300, out, { q: 4 }); };

/** How far up its levels `level` is, 0 (the first bought, 2) to 1 (the last, 5), and when its bolt goes home after more clicks. */
const grown = (level) => (level - 2) / 3, homeAt = (level) => CLICK * (3 + level) + 0.03;

const NOTE = 0.09; // s a step of the tune a rank is gained on
/** Seconds `side`'s first bar takes on it. */
const bar = (side) => { const { at, length } = opening(side).at(-1); return (at + length) * NOTE; };

export const DOCK_SOUNDS = Object.freeze({
  /** Cannot afford, or cannot use: two dull knocks, no buzzer. */
  refused: { bus: 'dock', takes: 0, dur: 0.21, gap: 0.15, play(k, t, out) {
    for (const d of [0, 0.1]) { k.tone('thump', 131, 104, t + d, 0.09, 0.17, out); k.burst(t + d, 0.02, 0.05, 'lowpass', 700, 400, out); } } },
  /** Bought: clicks and a bolt home. */
  buy: { bus: 'dock', takes: 0, dur: 0.28, play(k, t, out) {
    ratchet(k, t, out, 3);
    bolt(k, t + 0.15, out); } },
  /** Fitted to the ship: it slides in and seats. */
  fit: { bus: 'dock', takes: 0, dur: 0.23, play(k, t, out) {
    k.burst(t, 0.09, 0.06, 'bandpass', 700, 1600, out, { q: 2, a: 0.05 });
    bolt(k, t + 0.1, out, 1.1); } },
  /** `level` reached, 2 to 5: a bolt and a bell, each level's a step higher with more under it; the last rings on. */
  levelUp: { bus: 'dock', takes: 1, dur: (level) => homeAt(level) + (level === 5 ? 1.06 : 0.59 + 0.3 * grown(level)), play(k, t, out, level) {
    const x = grown(level), at = t + homeAt(level);
    ratchet(k, t, out, 3 + level);
    bolt(k, at, out, 1 + 0.35 * x);
    k.tone('thump', 110, 46, at, 0.25 + 0.25 * x, 0.14 + 0.2 * x, out);
    pluck(k, at + 0.02, out, SCALE[level - 2], 0.55 + 0.3 * x, 0.09);
    if (level === 5) pluck(k, at + 0.14, out, 12, 0.9, 0.08); } },
  /** A ship bought, or changed to aboard: the clamps let go and its engine wakes. */
  shipBought: { bus: 'dock', takes: 0, dur: 2.32, play(k, t, out) {
    k.clang(180, t, 0.4, 0.07, out);
    k.tone('thump', 96, 36, t, 0.6, 0.42, out);
    k.buzz('sawtooth', 41, 82, 2, 1.2, t + 0.35, 1.9, 0.1, out, { a: 0.8, hold: 0.4 });
    k.burst(t + 0.35, 1.8, 0.07, 'bandpass', 240, 1300, out, { a: 0.9 });
    pluck(k, t + 1.1, out, 0, 1.2, 0.07);
    pluck(k, t + 1.1, out, 7, 1.2, 0.06); } },
  /** A rank gained with `side`: the first bar of its own tune, over a drum. */
  rankUp: { bus: 'dock', takes: 1, dur: (side) => 0.1 + bar(side) * 0.75 + 1.32, play(k, t, out, side) {
    k.tone('thump', 140, 58, t, 0.6, 0.4, out, { slide: 0.09 });
    sing(k, t + 0.1, out, side, { root: 196, step: NOTE, peak: 0.035 });
    k.tone('sine', 98, 98, t + 0.1 + bar(side) * 0.75, 1.3, 0.12, out, { a: 0.05 }); } },
  /**
   * An order from the bay: a door, and a launch. One of your wing leaving or entering your capital's bay sounds the same,
   * from where that is, and several together are one sound; an order is always heard.
   */
  order: { bus: 'dock', takes: 0, dur: 0.65, gap: (place) => (place ? 0.8 : 0), play(k, t, out) {
    k.clang(320, t, 0.1, 0.05, out);
    k.burst(t + 0.08, 0.55, 0.12, 'bandpass', 400, 1900, out, { a: 0.2, q: 1.2 });
    k.tone('thump', 90, 48, t + 0.08, 0.35, 0.24, out); } },
  /** Repaired in the bay, or by your capital's crews: ratchets, a torch, a bolt home. A patch is done as it is paid for: one sound. */
  mend: { bus: 'dock', takes: 0, dur: 0.68, gap: 0.5, play(k, t, out) {
    ratchet(k, t, out, 4);
    ratchet(k, t + 0.26, out, 4);
    k.burst(t + 0.16, 0.5, 0.05, 'bandpass', 3800, 3000, out, { a: 0.1, q: 3 });
    bolt(k, t + 0.55, out); } },
  /** Rearmed: three rounds home. */
  arm: { bus: 'dock', takes: 0, dur: 0.36, play(k, t, out) {
    for (const d of [0, 0.13, 0.26]) { k.clang(520, t + d, 0.06, 0.04, out); k.tone('thump', 150, 74, t + d, 0.08, 0.2, out); } } },
});

/** What buying `purchase` in the Shop, or for your capital (`part`), sounds like on `audio`: a level by the one reached, as `after`, your progress with it, has it. */
export function soundPurchase(audio, { kind, id, ship }, after) {
  if (kind === 'track') audio.levelUp(after.fleet[ship].tracks[id]);
  else if (kind === 'level') audio.levelUp(after.items[id]);
  else if (kind === 'ship') audio.shipBought();
  else if (kind === 'part') audio.levelUp(after.capitals[after.side].levels[id] + 3); // a part of your capital's two are as a ship's last two: the second rings on
  else if (kind === 'own') audio.levelUp(6); // one only that ship has, at a third one's price: as that
  else audio.buy();
}

/** What a run gained, heard on `audio` as its summary comes up: a rank with your side, or else a ship's mastery rank, 1 to 3, as a level's, the last ringing on. */
export function soundGains(audio, { standing, mastery }) {
  const ship = mastery.find((m) => m.reached);
  if (standing?.reached) audio.rankUp(standing.side);
  else if (ship) audio.levelUp(ship.rank + 2);
}
