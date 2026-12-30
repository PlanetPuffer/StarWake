// What a sector's music is made of: its key from its environment, its chords and patterns from its seed, so every sector
// sounds its own. score.js writes the notes from it, band.js plays them.
import { createRng } from '../core/rng.js';
import { MINOR } from './tunes.js';

export const STEPS = 16;                    // sixteenth notes in a bar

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
  rogue: { root: 55, scale: DORIAN },      // G dorian: wide, a little sly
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
