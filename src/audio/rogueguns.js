// The voices of the guns on the rogues' cruiser: entries of sounds.js. They are stolen, so each keeps its first owner's
// voice, played lower and rougher, as bolted on by rogues. When each is heard is sheathear.js's.
import { SHOCK } from '../sim/roguecruiserguns.js';
import { CRESCENT_SOUNDS } from './crescent.js';
import { growl, swallow } from './fight.js';
import { STORM_SOUNDS } from './storm.js';
import { crackle } from './weapons.js';

const LOW = 0.8;       // its pitch beside its first owner's
const BEATS = 1.055;   // a second voice this far off each tone, beating against it: the roughness
const UNDER = 0.45;    // and this loud beside it
const LET_GO = 0.15;   // s the lamps' light takes to go out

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
