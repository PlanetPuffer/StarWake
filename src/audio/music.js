// Generative music, planned here and played by audio.js. Each environment has its own key and mode; the
// sector's seed picks a chord progression and the patterns over it, so every sector sounds its own. Layers
// follow the fight: calm (pad and arpeggio) on arrival and between waves, a full band in a wave, and a lift
// with the kick dropped once the gate is open. Every voice always plays; the layer gains (audio.js) fade them
// in and out, so the band never cuts off.
import { createRng } from '../core/rng.js';

const BPM = 96;
export const STEPS = 16;                    // sixteenth notes in a bar
export const STEP_DUR = 60 / BPM / 4;       // seconds per step

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

/** Each environment's key: `root` as a MIDI note (the bass plays an octave under it) and the scale's intervals. */
export const KEYS = Object.freeze({
  belt: { root: 50, scale: MINOR },        // D minor
  ringed: { root: 53, scale: LYDIAN },     // F lydian: wide and bright
  corona: { root: 45, scale: PHRYGIAN },   // A phrygian: tense, near the star
  nebula: { root: 52, scale: DORIAN },     // E dorian: hazy
  wrecks: { root: 48, scale: MINOR },      // C minor
});

// Four-bar progressions as scale degrees (0 = the key's root chord).
const PROGRESSIONS = [[0, 5, 3, 4], [0, 3, 5, 4], [0, 6, 5, 6], [0, 2, 3, 4]];
// Arpeggios over a bar: an index into the chord's tones (3 = the root an octave up), -1 a rest.
const ARPS = [
  [0, -1, 1, -1, 2, -1, 1, -1, 3, -1, 2, -1, 1, -1, 2, -1],
  [0, 1, 2, -1, 3, -1, 2, 1, 0, 1, 2, -1, 3, 2, 1, -1],
  [2, -1, 0, 1, -1, 2, -1, 3, 2, -1, 0, 1, -1, 3, -1, 1],
  [0, -1, -1, 2, -1, -1, 3, -1, 0, -1, -1, 2, -1, 3, -1, 2],
];
// Bass steps per bar (the chord's root, an octave down; the second pattern climbs to the fifth once).
const BASSES = [
  [[0, 0], [6, 0], [8, 0], [14, 0]],
  [[0, 0], [3, 0], [8, 0], [10, 2], [12, 0]],
];
const KICKS = [[0, 8], [0, 6, 8], [0, 8, 10]];

/** The music for a sector: its key, progression and patterns, all from `seed`. */
export function planMusic(seed, environment) {
  const rng = createRng(seed).fork('music');
  const hats = [];
  for (let s = 2; s < STEPS; s += 4) hats.push(s);       // the offbeats
  for (let s = 0; s < STEPS; s++) if (s % 4 !== 2 && rng.chance(0.18)) hats.push(s);
  return {
    environment,
    progression: rng.pick(PROGRESSIONS),
    arp: rng.pick(ARPS),
    bass: rng.pick(BASSES),
    kick: rng.pick(KICKS),
    hat: hats.sort((a, b) => a - b),
  };
}

/** The MIDI note of scale degree `degree` (any integer; 7 is the root an octave up) in `environment`'s key. */
function degreeNote(environment, degree) {
  const { root, scale } = KEYS[environment];
  const octave = Math.floor(degree / 7);
  return root + scale[((degree % 7) + 7) % 7] + 12 * octave;
}

/** The chord's tones on `degree`: root, third and fifth of the scale. */
const chordTones = (environment, degree) => [0, 2, 4].map((i) => degreeNote(environment, degree + i));

export const intensityFor = (phase) => (['wave', 'boss', 'raid', 'battle', 'escort', 'defend', 'intercept', 'formup', 'duel'].includes(phase) ? 'fight' : phase === 'gate' ? 'lift' : 'calm');

/** How loud each layer plays at an intensity: the only thing that thins the band out or fills it in. */
export function layerGains(intensity) {
  if (intensity === 'calm') return { pad: 1, arp: 0.6, bass: 0, kick: 0, hat: 0 };
  return { pad: 1, arp: 1, bass: 1, kick: intensity === 'lift' ? 0 : 1, hat: 1 };
}

/**
 * The notes that start on `step` of `bar` (bars loop over the progression): `{ voice, midi?, length? }` with
 * `length` in steps. The pad holds the bar's chord; the others follow their patterns. Intensity only lifts the
 * arpeggio an octave once the gate is open; which layers are heard is up to `layerGains`.
 */
export function notesAt(plan, bar, step, intensity) {
  const env = plan.environment;
  const degree = plan.progression[bar % plan.progression.length];
  const tones = chordTones(env, degree);
  const out = [];
  if (step === 0) for (const midi of tones) out.push({ voice: 'pad', midi: midi + 12, length: STEPS });
  const a = plan.arp[step];
  if (a >= 0) out.push({ voice: 'arp', midi: (a === 3 ? tones[0] + 12 : tones[a]) + (intensity === 'lift' ? 24 : 12), length: 1 });
  for (const [s, fifth] of plan.bass) if (s === step) out.push({ voice: 'bass', midi: degreeNote(env, degree + fifth) - 12, length: 2 });
  if (plan.kick.includes(step)) out.push({ voice: 'kick' });
  if (plan.hat.includes(step)) out.push({ voice: 'hat' });
  return out;
}

/**
 * Schedules steps a little ahead on an audio clock: each `tick()` hands `play(stepIndex, time)` every step due
 * before `now() + lookahead`, once each, in order. After a stall (a suspended context, a sleeping tab) it
 * skips to now rather than queueing the missed steps in the past.
 */
export function createScheduler({ now, stepDur, lookahead, play }) {
  let next = 0;
  let index = 0;
  return {
    start() {
      next = now() + 0.05;
      index = 0;
    },
    tick() {
      const t = now();
      if (next < t) next = t + 0.05;
      while (next < t + lookahead) {
        play(index++, next);
        next += stepDur;
      }
    },
  };
}
