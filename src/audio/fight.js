// What the fight does round you (see the sound design, §4), entries of sounds.js: other ships' fire by its kind, hits by
// what they land on, blasts and kills, and the warnings. Everyone else's guns are all under 900 Hz, where yours are above
// it, and all with a rasp. Each warning is one shape and used for nothing else.
import { SEISMIC } from '../sim/seismic.js';
import { sing, sungFor } from './tunes.js';

const STEP = 1 / 60; // s; what comes of one step of the game is one sound, however many there were
const mid = (a, b, x) => a + (b - a) * x;
export const BIG = 20; // the radius of ship (most bosses) whose end turns the rest down

/** Everyone else's guns, by the kind they deal. */
export const FOES = Object.freeze({
  /** The Compact's. */
  energy: { dur: 0.2, play(k, t, out) {
    const f = 540 * k.about(0.07);
    k.buzz('sawtooth', f, f * 0.28, 0.13, 3, t, 0.16, 0.085, out, { a: 0.004 }); } },
  /** The Hegemony's and the rogues'. */
  kinetic: { dur: 0.12, play(k, t, out) {
    k.burst(t, 0.03, 0.17, 'bandpass', 760 * k.about(0.12), 420, out, { q: 1.2 });
    k.buzz('square', 150 * k.about(0.05), 78, 1.37, 1, t, 0.09, 0.075, out); } },
  /** Missiles, mines and shells. */
  explosive: { dur: 0.4, play(k, t, out) {
    k.tone('thump', 118 * k.about(0.05), 46, t, 0.2, 0.26, out, { a: 0.008 });
    k.burst(t + 0.02, 0.34, 0.12, 'bandpass', 360, 900, out, { q: 1.2, a: 0.05 }); } },
  /** The Bloom's. */
  acid: { dur: 0.18, play(k, t, out) {
    k.burst(t, 0.15, 0.16, 'bandpass', 420, 860, out, { q: 2.4, a: 0.03 });
    for (let i = 0; i < 2; i++) { const f = 260 + 260 * k.rnd(); k.tone('sine', f, f * 1.7, t + 0.02 + i * 0.05, 0.05, 0.08, out, { a: 0.01 }); } } },
});

/** What a hit lands on. A `strong` one rings over the top of any of them; a `weak` one is one sound for all: it shrugs. */
export const HITS = Object.freeze({
  shield: { dur: 0.19, play(k, t, out) {
    const f = 1650 * k.about(0.05);
    k.tone('sine', f, f * 0.94, t, 0.16, 0.055, out); k.tone('sine', f * 1.48, f * 1.4, t, 0.1, 0.03, out);
    k.burst(t, 0.025, 0.04, 'bandpass', 4600, 3600, out); } },
  hull: { dur: 0.11, play(k, t, out) {
    k.burst(t, 0.05, 0.16, 'bandpass', 1300 * k.about(0.15), 500, out, { q: 0.9 });
    k.tone('triangle', 230 * k.about(0.06), 95, t, 0.08, 0.13, out); } },
  flesh: { dur: 0.13, play(k, t, out) {
    k.burst(t, 0.09, 0.2, 'lowpass', 850, 220, out, { a: 0.006 });
    k.tone('thump', 190 * k.about(0.08), 84, t, 0.1, 0.17, out, { a: 0.005 });
    const f = 420 + 300 * k.rnd(); k.tone('sine', f, f * 1.7, t + 0.045, 0.04, 0.05, out, { a: 0.008 }); } },
  strong: { dur: 0.24, play(k, t, out) {
    k.clang(1180 * k.about(0.03), t, 0.18, 0.055, out); k.burst(t, 0.02, 0.1, 'highpass', 4200, 3000, out); } },
  weak: { dur: 0.09, play(k, t, out) {
    k.tone('triangle', 330 * k.about(0.05), 290, t, 0.045, 0.07, out);
    k.burst(t, 0.02, 0.05, 'lowpass', 900, 500, out); } },
  sealed: { dur: 0.3, play(k, t, out) {
    k.clang(236, t, 0.22, 0.055, out); k.tone('triangle', 236, 232, t, 0.12, 0.08, out); } },
  /** You, on the shield: close, low, in the middle. */
  you: { dur: 0.3, play(k, t, out) {
    k.tone('sine', 660, 520, t, 0.22, 0.1, out); k.tone('sine', 990, 800, t, 0.12, 0.04, out);
    k.tone('thump', 120, 60, t, 0.14, 0.2, out); } },
  /** You, on the hull: the loudest hit there is. */
  yourHull: { dur: 0.31, play(k, t, out) {
    k.tone('thump', 105, 38, t, 0.28, 0.48, out); k.burst(t, 0.12, 0.26, 'lowpass', 1200, 180, out);
    k.clang(310, t + 0.01, 0.2, 0.045, out); } },
});

/** How big a blast is by its ship's radius, 0 (a dart, 4) to 1 (a capital, 60). */
const heft = (size) => Math.max(0, Math.min(1, Math.log2(size / 3) / 4.3));
/** How long it lasts: half a second to some three, the biggest with a deep roll after. */
const blastTime = (size) => { const s = heft(size), dur = mid(0.45, 2.6, s); return s > 0.6 ? 0.12 + dur * 1.1 : dur; };

/** Its thump, by its heft: how strong, and how long; and what is under a dart is quieter too. */
const thump = (s) => mid(0.34, 0.6, s), thumps = (s) => mid(0.35, 1.5, s), slight = (size) => Math.min(1, 0.4 + size / 3);
const FILLS = 0.375; // the power of its length a blast is as loud as: a longer one fills more of the ear's moment
/** How loud `blast` is by its ship's radius, beside a dart's: the baked ones follow it (see sheet.js). */
export const blastLoud = (size) => slight(size) * (thump(heft(size)) / thump(0)) * (thumps(heft(size)) / thumps(0)) ** FILLS;

/** A ship breaking up, by its radius: a crack, the body, the pieces. */
export function blast(k, t, out, size) {
  const s = heft(size), dur = mid(0.45, 2.6, s), loud = slight(size);
  k.burst(t, 0.03, mid(0.2, 0.34, s) * loud, 'highpass', 3000, 1400, out);
  k.tone('thump', mid(150, 70, s), mid(42, 26, s), t, thumps(s), thump(s) * loud, out, { slide: mid(0.2, 0.7, s) });
  k.burst(t, dur, mid(0.22, 0.42, s) * loud, 'lowpass', mid(2600, 1300, s), 110, out, { a: 0.004 });
  if (s > 0.6) k.burst(t + 0.12, dur * 1.1, 0.3 * s, 'lowpass', 420, 70, out, { deep: true, a: 0.25 });
  const bits = Math.round(mid(3, 12, s));
  for (let i = 0; i < bits; i++) k.burst(t + 0.09 + dur * 0.7 * k.rnd(), 0.03, mid(0.05, 0.09, s) * loud, 'bandpass', 900 + 2400 * k.rnd(), 700, out, { q: 2 });
}

/** Your kill, under its explosion: two low knocks, felt more than heard. `last`: it cleared the wave. */
export function killed(k, t, out, last = false) {
  k.tone('triangle', 220, 220, t + 0.03, 0.09, 0.13, out); k.tone('triangle', 330, 330, t + 0.1, last ? 0.4 : 0.14, 0.13, out);
  if (last) k.tone('triangle', 440, 440, t + 0.18, 0.5, 0.1, out);
}

/** One wet swallow of acid, from `f` Hz down, `long` s, `loud` beside the Ovarch's own. */
export function swallow(k, t, out, f, long, loud = 1) {
  k.tone('sine', f, f * 0.35, t, long, 0.16 * loud, out);
  k.burst(t, long, 0.07 * loud, 'lowpass', f * 6, f * 1.5, out);
}
/** A big attack is coming, `seconds` from now: a low growl that climbs, and stops dead as it lands. */
export function growl(k, t, out, seconds = 1.4) {
  k.buzz('sawtooth', 82, 196, 1.5, 0.9, t, seconds, 0.11, out, { a: seconds * 0.8 });
  k.tone('triangle', 165, 392, t, seconds, 0.11, out, { a: seconds * 0.85 });
  const n = Math.max(3, Math.round(seconds * 5));
  for (let i = 0; i < n; i++) k.tone('triangle', 330, 330, t + seconds * (i / n) ** 0.75, 0.045, 0.07 + 0.05 * (i / n), out);
}
const CALLED = 0.11, HURRIED = 0.065; // s a step of the tune: inbound, and at its last stand
/** A boss inbound: its side's tune, far off and low, over a great drum. */
export function inbound(k, t, out, side = 'hegemony') {
  const len = sing(k, t, out, side, { root: 110, step: CALLED, peak: 0.07 });
  for (const d of [0, len * 0.6]) { k.tone('thump', 82, 40, t + d, 0.7, 0.38, out); k.burst(t + d, 0.8, 0.06, 'lowpass', 520, 120, out); }
}
/** Its last stand, or its core laid open: the same tune in a hurry, higher, over three hammers. */
export function stand(k, t, out, side = 'hegemony') {
  sing(k, t, out, side, { root: 165, step: HURRIED, peak: 0.06 });
  for (const d of [0, 0.3, 0.6]) { k.tone('thump', 110, 40, t + d, 0.3, 0.4, out); k.clang(262, t + d, 0.25, 0.05, out); }
}

/** The notes of the Snare's three lines, taut: close enough to beat against one another. Held on you while they are whole (audio.js setSnare). */
export const LINES = Object.freeze([220, 277.2, 331]);
const LATCH = 0.17, KLAXON = 0.62, CALL = 0.4; // s: from a line to the next; to the klaxon; each of its two calls
const KLAXONS = Object.freeze({ compact: 247, hegemony: 165, rogue: 196 }); // Hz, by the side that built it
/** Caught in a jump trap: its three lines bite and pull taut, then its builder's klaxon calls twice. No tune: that is a boss's. */
export function snared(k, t, out, side = 'hegemony') {
  for (const [i, f] of LINES.entries()) {
    const at = t + i * LATCH;
    k.clang(f * 1.5, at, 0.18, 0.06, out);
    k.tone('thump', 105, 48, at, 0.16, 0.26, out);
    k.tone('triangle', f * 0.5, f, at, KLAXON - i * LATCH + 0.25, 0.09, out, { slide: 0.24, hold: 0.3 });
  }
  for (const at of [KLAXON, KLAXON + CALL + 0.04]) for (const f of [1, 1.414]) k.buzz('sawtooth', KLAXONS[side] * f, KLAXONS[side] * f * 0.94, 0.5, 0.8, t + at, CALL, 0.07, out, { a: 0.03, hold: CALL * 0.6 });
}

/** What a hit is heard on: `surface` is 'shield', or the class under it (see sim/matchups.js). */
const surfaceOf = (surface) => (surface === 'shield' ? HITS.shield : surface === 'creature' ? HITS.flesh : HITS.hull);
/** The one sound of a hit whose matchup is `effect`: what it lands on, unless it shrugs it off or is sealed. */
const struck = (surface, effect) => (effect === 'weak' ? HITS.weak : effect === 'sealed' ? HITS.sealed : surfaceOf(surface));

const PLATE = { bus: 'hits', takes: 0, sure: true, dur: 0.26, play(k, t, out) {
    k.clang(205 * k.about(0.03), t, 0.24, 0.1, out); k.tone('triangle', 205, 168, t, 0.1, 0.16, out);
    k.burst(t, 0.03, 0.14, 'bandpass', 1500, 700, out); } };
const HIT_YOU = { bus: 'hits', takes: 1, sure: true, dur: (shield) => (shield ? HITS.you : HITS.yourHull).dur, play: (k, t, out, shield) => (shield ? HITS.you : HITS.yourHull).play(k, t, out) };

export const FIGHT_SOUNDS = Object.freeze({
  /** A shot of someone else's, by its `kind` (see FOES). */
  foe: { bus: 'guns', takes: 1, dur: (kind) => FOES[kind].dur, play: (k, t, out, kind) => FOES[kind].play(k, t, out) },
  hit: { bus: 'hits', takes: 2, dur: (surface, effect) => (effect === 'strong' ? HITS.strong : struck(surface, effect)).dur, play(k, t, out, surface, effect) {
    struck(surface, effect).play(k, t, out);
    if (effect === 'strong') HITS.strong.play(k, t, out);
  } },
  hitYou: HIT_YOU,
  /** A drop of a spray on you (the rogues' cruiser's acid), heard as any hit but ten times a second at the most. */
  dropOnYou: { ...HIT_YOU, gap: 0.09 },
  /** A hit on you that a plate bolted over your hull takes: iron, dull, and no thud of your own. */
  plateHit: PLATE,
  /** A drop of that acid on a plate: four a second at the most, and it takes no other sound's place. */
  dropOnPlate: { ...PLATE, sure: false, gap: 0.25 },
  /** A plate shot off you: its clamp cracks, and the iron rings as it turns away. */
  plateOff: { bus: 'hits', takes: 0, sure: true, dur: 0.77, play(k, t, out) {
    k.burst(t, 0.05, 0.3, 'bandpass', 2100, 900, out, { q: 1.4 });
    k.clang(262 * k.about(0.02), t, 0.75, 0.13, out);
    [0.17, 0.31, 0.42].forEach((d, i) => k.clang(392, t + d, 0.12, 0.05 - i * 0.012, out)); } },
  /** A boom and a crackle of debris; `size` the radius of what blew up. Its place says `what` it was where that is not a ship: 'missile', or 'great', a great gun's shell. */
  explosion: { bus: 'blasts', takes: 1, dur: blastTime, duck: (size) => (size > BIG ? { kind: 'big', wait: 0, hold: 1.2 } : null), play: blast },
  killed: { bus: 'hits', takes: 1, sure: true, dur: (last) => (last ? 0.7 : 0.25), gap: STEP, play: killed },
  /** A boss's tell, or a sniper's aim: as long as the tell. */
  tell: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play: growl },
  // A seismic charge's two lamps go out, two dry ticks, and then nothing till its ring.
  silence: { bus: 'warn', takes: 0, dur: 0.07, duck: 'silence', hold: SEISMIC.hush, play(k, t, out) {
    for (const wait of [0, 0.03]) k.tone('triangle', 1250, 820, t + wait, 0.02, 0.07, out);
  } },
  inbound: { bus: 'warn', takes: 1, dur: (side = 'hegemony') => Math.max(sungFor(side, CALLED), 0.6 * sungFor(side, CALLED) + 0.8), duck: 'alarm', play: inbound },
  stand: { bus: 'warn', takes: 1, dur: (side = 'hegemony') => Math.max(sungFor(side, HURRIED), 0.9), duck: 'alarm', play: stand },
  snared: { bus: 'warn', takes: 1, dur: KLAXON + 2 * CALL + 0.04, duck: 'alarm', play: snared },
  /** Your violet self on your tail (sim/starwakeagain.js), one beat of its engine: two low thuds and the air it drives before it, from step 0, far off, to 7, on you: higher and harder. */
  violetNears: { bus: 'guns', takes: 1, dur: 0.34, play(k, t, out, step) {
    const f = 62 * 1.09 ** step, near = step / 7;
    k.tone('thump', f * 2, f, t, 0.16, 0.18 + 0.12 * near, out, { slide: 0.08 });
    k.tone('thump', f * 1.7, f * 0.9, t + 0.09, 0.14, 0.11 + 0.08 * near, out, { slide: 0.07 });
    k.tone('sawtooth', f * 2.98, f * 3.02, t, 0.2, 0.026 + 0.03 * near, out, { a: 0.03 });
    k.burst(t, 0.3, 0.07 + 0.1 * near, 'bandpass', 420 + 60 * step, 260 + 30 * step, out, { q: 1.4, a: 0.06 }); } },
});
