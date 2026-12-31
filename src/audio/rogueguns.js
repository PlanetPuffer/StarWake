// The voices of the guns on the rogues' cruiser: entries of sounds.js. They are stolen, so each is kin to its first
// owner's, lower and rougher, as bolted on by rogues. When each is heard is sheathear.js's.
import { GREAT, SHOCK } from '../sim/roguecruiserguns.js';
import { CRESCENT_SOUNDS } from './crescent.js';
import { growl, swallow } from './fight.js';
import { STORM_SOUNDS } from './storm.js';
import { crackle } from './weapons.js';

const LOW = 0.8;       // its pitch beside its first owner's
const BEATS = 1.055;   // a second voice this far off each tone, beating against it: the roughness
const UNDER = 0.45;    // and this loud beside it
const LET_GO = 0.15;   // s the lamps' light takes to go out, and whatever else burns
/** One volley's four blows, each its own note, Hz: the second and fourth are its right gun's, higher than the left's. */
const BLOWS = [112, 196, 92, 164];

/** The kit `k`, lower and rougher: what plays into it is a stolen sound. */
function stolen(k) {
  return {
    ...k,
    tone(type, f0, f1, t, dur, peak, out, o) {
      k.tone(type, f0 * LOW, f1 * LOW, t, dur, peak, out, o);
      k.tone(type, f0 * LOW * BEATS, f1 * LOW * BEATS, t, dur, peak * UNDER, out, o);
    },
    burst: (t, dur, peak, type, f0, f1, out, o) => k.burst(t, dur, peak, type, f0 * LOW, f1 * LOW, out, o),
    buzz: (type, f0, f1, ratio, index, ...rest) => k.buzz(type, f0 * LOW, f1 * LOW, ratio, index * 1.6, ...rest),
    clang: (f, t, dur, peak, out) => k.clang(f * LOW, t, dur, peak, out),
  };
}

/** A warning, `seconds` of it, ending as the attack strikes. */
const warning = (play) => ({ bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play: (k, t, out, seconds) => play(stolen(k), t, out, seconds) });

export const ROGUE_GUN_SOUNDS = Object.freeze({
  /** The lamps' light following you: the Vigil's climbing growl and its quickening pips. */
  rogueLamps: warning((k, t, out, seconds) => growl(k, t, out, seconds)),
  /** The nose's thread feeling its way: the Storm Fort's gas, hissing and ticking higher. */
  rogueBolt: warning((k, t, out, seconds) => STORM_SOUNDS.gasFeels.play(k, t, out, seconds)),
  /** A row of thorns laid: the Crescent's rattle up its horn. */
  rogueThorns: warning((k, t, out) => CRESCENT_SOUNDS.thornsLit.play(k, t, out)),
  /** The acid gun's muzzle filling: an ovarch's swallows, each higher and sooner than the last. */
  rogueSpit: warning((k, t, out, seconds) => {
    [0, 0.34, 0.6, 0.79].forEach((at, i) => swallow(k, t + seconds * at, out, 170 * 1.3 ** i, seconds * (1 - at) * 0.6));
  }),
  /** The great gun laying itself: a heavy ratchet slowing as the barrel comes on, its lock dropping home, and then, laid, a hard high ring that holds till it fires. */
  rogueGreat: warning((k, t, out, seconds) => {
    const laid = seconds - GREAT.hold;
    for (let i = 0; i < 10; i++) {
      const at = t + laid * (i / 10) ** 1.5;
      k.burst(at, 0.07, 0.2, 'bandpass', 900, 500, out, { q: 5 });
      k.tone('square', 74, 66, at, 0.09, 0.09, out);
    }
    k.buzz('sawtooth', 49, 82, 2.01, 1.4, t, laid, 0.09, out, { a: 0.2, slide: laid });
    k.tone('thump', 130, 52, t + laid, 0.2, 0.4, out);
    k.clang(330, t + laid, 0.4, 0.09, out);
    for (const [f, v] of [[740, 0.07], [1110, 0.035]]) k.tone('triangle', f, f * 1.02, t + laid, seconds - laid - 0.05, v, out, { a: 0.12, rel: 0.05 });
  }),
  /** Four lanes laid: four iron bolts thrown, in two quick pairs, and then both breeches groaning low till the first shell. */
  rogueVolley: warning((k, t, out, seconds) => {
    [0, 0.07, 0.3, 0.37].forEach((share, i) => {
      const at = t + seconds * share;
      k.clang(i % 2 ? 620 : 415, at, 0.14, 0.085, out);
      k.burst(at, 0.04, 0.18, 'highpass', 3000, 1500, out);
    });
    for (const f of [98, 104]) k.tone('triangle', f, f * 1.25, t + seconds * 0.5, seconds * 0.47, 0.055, out, { a: seconds * 0.4, rel: 0.03 });
  }),
  /** Both great rockets light, one and then the other: each an igniter's crack and a whistle climbing over its own gush of fire. */
  rogueRockets: warning((k, t, out, seconds) => {
    for (let i = 0; i < 2; i++) {
      const at = t + seconds * 0.45 * i, long = seconds - seconds * 0.45 * i - 0.04;
      k.burst(at, 0.03, 0.2, 'highpass', 5000, 2500, out);
      k.tone('sine', 620 + 260 * i, 1900 + 500 * i, at, long, 0.07, out, { a: long * 0.7, rel: 0.03 });
      k.burst(at, long, 0.16, 'lowpass', 300, 900, out, { deep: true, a: long * 0.6, rel: 0.03 });
    }
  }),
  /** The charge: a klaxon whooping upward, each whoop higher, shorter and sooner than the last, with a gap after it: move. */
  rogueCharge: warning((k, t, out, seconds) => {
    let at = 0;
    for (let i = 0; i < 6; i++) {
      const long = seconds * (0.25 - 0.032 * i) * 0.99, f = 233 * 1.12 ** i;
      k.tone('triangle', f, f * 2, t + at, long * 0.6, 0.16, out, { slide: long * 0.55, a: 0.01, rel: 0.03 });
      at += long;
    }
  }),
  /** The great shot: one deep blow out of a tired barrel, its iron ringing and grating after it. */
  rogueGreatFires: { bus: 'blasts', takes: 0, dur: 1.42, sure: true, play(k, t, out) {
    k.burst(t, 0.05, 0.34, 'highpass', 4200, 1400, out);
    k.tone('thump', 120, 24, t, 0.9, 0.62, out, { slide: 0.3 });
    k.burst(t, 1.4, 0.3, 'lowpass', 900, 60, out, { deep: true });
    k.clang(196, t + 0.01, 1.1, 0.06, out);
    crackle(k, t + 0.06, 0.45, 11, 0.13, out, 1400);
  } },
  /** Its slug going by you: air torn, its note dropping as it passes. */
  rogueSlugPasses: { bus: 'hits', takes: 0, dur: 0.62, sure: true, play(k, t, out) {
    k.burst(t, 0.6, 0.3, 'bandpass', 3400, 260, out, { q: 1.6, a: 0.13 });
    k.tone('sawtooth', 430, 170, t, 0.5, 0.07, out, { a: 0.13, slide: 0.3 });
    k.tone('sawtooth', 452, 181, t, 0.5, 0.045, out, { a: 0.13, slide: 0.3 });
  } },
  /** One blow of the volley, the `nth` of its four: a shorter, lighter crack than the great one, with a loose breech clattering. */
  rogueShellFires: { bus: 'blasts', takes: 1, dur: 0.34, sure: true, play(k, t, out, nth) {
    const f = BLOWS[nth];
    k.burst(t, 0.025, 0.24, 'highpass', 5200, 2200, out);
    k.tone('thump', f * 1.4, f * 0.35, t, 0.22, 0.4, out, { slide: 0.1 });
    k.clang(f * 5, t + 0.005, 0.2, 0.05, out);
    k.burst(t + 0.09, 0.05, 0.12, 'bandpass', f * 9, f * 6, out, { q: 5 });
    k.burst(t + 0.02, 0.28, 0.12, 'lowpass', f * 8, 90, out, { deep: true });
  } },
  /** Its two great rockets leave, or the one it has a way out for: each a heavy shove and a roar tearing away. */
  rogueRocketsAway: { bus: 'ships', takes: 1, dur: (thrown) => 0.62 + 0.16 * thrown, sure: true, play(k, t, out, thrown) {
    for (let i = 0; i < thrown; i++) {
      const at = t + i * 0.16;
      k.tone('thump', 105 - 14 * i, 34, at, 0.3, 0.36, out);
      k.burst(at, 0.75, 0.22, 'bandpass', 1900 - 300 * i, 240, out, { q: 0.8, a: 0.03 });
      crackle(k, at + 0.03, 0.4, 8, 0.11, out, 2400);
    }
  } },
  /** A great rocket burning its way at you, one stretch of it: a rough, fluttering roar. Asked again for as long as one flies. */
  rogueRocketBurns: { bus: 'ships', takes: 0, dur: 0.5, play(k, t, out) {
    const held = { a: 0.07, rel: 0.26 };
    k.burst(t, 0.24, 0.2, 'lowpass', 760 * k.about(0.15), 520, out, { deep: true, ...held });
    k.burst(t, 0.24, 0.08, 'bandpass', 1500 * k.about(0.15), 1300, out, { q: 1.3, ...held });
    k.buzz('sawtooth', 58, 61, 1.43, 3, t, 0.24, 0.07, out, held);
  } },
  /** Its engines, off three ships, driving its charge `seconds` long: three that do not quite agree. */
  rogueEngines: { bus: 'ships', takes: 1, dur: (seconds) => seconds + LET_GO, sure: true, play(k, t, out, seconds) {
    const held = { a: 0.35, rel: LET_GO };
    for (const [f, v] of [[41, 0.14], [44.5, 0.11], [65, 0.07]]) k.buzz('sawtooth', f, f * 1.18, 1.51, 1.8, t, seconds, v, out, { ...held, slide: 2 });
    k.burst(t, seconds, 0.2, 'lowpass', 240, 620, out, { deep: true, ...held });
  } },
  /** One of the charge's two beams burning, `seconds` of it at the most: a howl on its own note (`which`), held, and the light tearing the air. */
  rogueBeamBurns: { bus: 'blasts', takes: 2, dur: (seconds) => seconds + LET_GO, sure: true, play(k, t, out, seconds, which) {
    const f = which ? 277 : 208, held = { a: 0.02, rel: LET_GO };
    k.buzz('sawtooth', f, f, 1.01, 1.1, t, seconds, 0.075, out, held);
    k.tone('square', f * 1.5, f * 1.5 * 1.012, t, seconds, 0.022, out, held);
    k.burst(t, seconds, 0.07, 'bandpass', which ? 3400 : 2700, 2000, out, { ...held, q: 2.5 });
    crackle(k, t, seconds, Math.round(seconds * 9), 0.09, out, 3000);
  } },
  /** The thorns leave it. */
  rogueThrown: { bus: 'ships', takes: 0, dur: 0.8, play: (k, t, out) => CRESCENT_SOUNDS.thornsThrown.play(stolen(k), t, out) },
  /** The lamps burning, `seconds` of them: the Vigil's light on a hull, at the pitch its growl climbed to, searing and spitting. One for the pair. */
  rogueLampsBurn: { bus: 'blasts', takes: 1, dur: (seconds) => seconds + LET_GO, play(k, t, out, seconds) {
    const rough = stolen(k), held = { a: 0.03, rel: LET_GO };
    rough.buzz('sawtooth', 196, 196, 1.5, 0.9, t, seconds, 0.09, out, held);
    rough.tone('triangle', 392, 392, t, seconds, 0.07, out, held);
    rough.burst(t, seconds, 0.11, 'bandpass', 4200, 2400, out, { ...held, q: 2 });
    crackle(rough, t, seconds, 10, 0.14, out, 3200);
  } },
  /** Its nose's thread bursting into lightning: the Storm Fort's bolt. */
  rogueBoltStrikes: { bus: 'blasts', takes: 0, dur: 0.9, play: (k, t, out) => STORM_SOUNDS.boltStrikes.play(stolen(k), t, out, false) },
  /** It spits, `seconds` of it: wet gulps, uneven, dying away. */
  rogueSpits: { bus: 'blasts', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    const rough = stolen(k), n = Math.round(seconds * 5);
    for (let i = 0; i < n; i++) swallow(rough, t + ((seconds - 0.13) * (i + 0.4 * (i % 2 && i < n - 1))) / (n - 1), out, 290 + 40 * (i % 3), 0.13, 1 - (0.6 * i) / n);
  } },
  /** Lightning in a hull: the Storm Fort's arc striking, then a short crackle with each bite, each fainter than the last. */
  rogueShock: { bus: 'hits', takes: 0, sure: true, dur: SHOCK.time + 0.2, play(k, t, out) {
    const rough = stolen(k), bites = Math.round(SHOCK.time / SHOCK.beat);
    STORM_SOUNDS.boltStrikes.play(rough, t, out, true);
    for (let i = 1; i <= bites; i++) {
      const at = t + i * SHOCK.beat, loud = 0.8 ** (i - 1);
      crackle(rough, at, 0.12, 5, 0.3 * loud, out, 3300);
      rough.buzz('square', 100, 90, 2.02, 2.4, at, 0.12, 0.06 * loud, out, { a: 0.01 });
    }
  } },
  /** A lamp burning a missile out of the air: a short sear. */
  rogueBurn: { bus: 'hits', takes: 0, dur: 0.32, play(k, t, out) {
    const rough = stolen(k);
    rough.burst(t, 0.3, 0.2, 'bandpass', 4200, 900, out, { q: 2 });
    rough.tone('sawtooth', 520, 180, t, 0.2, 0.05, out);
  } },
});
