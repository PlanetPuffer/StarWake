// Three tunes of our own for the Compact, in the form of src/audio/tunes.js: `[step, degree, length]`, eight steps a bar of
// the piece. Run it to compare them, and the other sides' tunes, with the outlines of well known themes:
//   node docs/mockups/musicscale/candidates.mjs
import { fileURLToPath } from 'node:url';
import { MINOR, TUNES } from '../../../src/audio/tunes.js';

export const CANDIDATES = {
  // a fourth up that falls back, a higher reach, and a fourth down to where it began
  1: [[0, 0, 4], [4, 3, 3], [7, 2, 1], [8, 5, 4], [12, 3, 4], [16, 4, 6], [22, 3, 2], [24, 0, 8]],
  // leans down a half step, then climbs, each peak a step over the last; ends open
  2: [[0, 2, 3], [3, 1, 1], [4, 4, 4], [8, 5, 4], [12, 3, 3], [15, 4, 1], [16, 6, 6], [22, 4, 2], [24, 3, 8]],
  // one great leap, lost by thirds, and the climb back
  3: [[0, -3, 3], [3, 2, 3], [6, 0, 2], [8, -2, 4], [12, -1, 4], [16, 2, 3], [19, 3, 1], [20, 4, 4], [24, 3, 8]],
};
/** The Bloom's own, new: long notes that climb, each dipping lower under itself, so that every reach is wider than the last,
 *  to the octave; then it sinks home. It starts on the G where tune 2 stops, and ends on the F where tune 2 starts. */
export const BLOOM = [[0, 3, 6], [6, 2, 2], [8, 4, 6], [14, 0, 2], [16, 6, 6], [22, 0, 2], [24, 7, 3], [27, 6, 1], [28, 2, 4]];
export const semis = (degree) => MINOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);

// Outlines from memory, in semitones over each theme's own root, with lengths where the rhythm is what one knows it by.
export const KNOWN = {
  'Star Wars, the Force': [[-5, 0, 2, 3, 2, 3], [1, 3, 1, 3, 1, 1]], 'Star Wars, main': [[0, 7, 5, 4, 2, 12, 7], [6, 6, 1, 1, 1, 6, 3]], 'Star Wars, Imperial March': [[0, 0, 0, -4, 3, 0], [4, 4, 4, 3, 1, 4]],
  'Star Wars, Leia': [[-5, 4, 2, 1, 2], [1, 3, 3]], 'Star Wars, Across the Stars': [[-5, 0, 2, 3, 7], [1, 1, 1, 3]], 'Duel of the Fates': [[0, 2, 3, 2, 0], [1, 1, 1, 1, 2]], 'Mandalorian': [[0, 7, 0, 5, 7]],
  'Star Trek, first series': [[-5, 0, 5, 4, 0, -3]], 'Star Trek, films': [[-5, 0, 2, 7, 4, 0]], 'Interstellar': [[0, 7, 0, 7, 8]], 'Dark Knight': [[0, 3]], 'Man of Steel': [[0, 7, 5, 0, 7]], 'Inception, Time': [[0, -1, 0, 4, 3]],
  'Pirates of the Caribbean': [[-5, -2, 0, 0, 0, 2, 3, 3, 3, 5, 2, 2], [1, 1, 2, 2, 1, 1, 2, 2, 1, 1, 2, 2]], 'Gladiator, battle': [[0, 2, 3, 0, 2, 3]], 'Superman': [[0, 0, 0, 7, 7, 9, 7, 5, 7]], 'Batman 1989': [[0, 2, 3, 8, 7]], 'Avengers': [[0, 7, 5, 0, 7]],
  'Jurassic Park': [[0, -1, 0, -5, -7]], 'E.T., flying': [[0, 7, 5, 4, 2, 4]], 'Raiders': [[4, 5, 7, 12], [3, 1, 2, 6]], 'Close Encounters': [[2, 4, 0, -12, -5]], 'Terminator': [[0, 2, 3, 2, -2, -4]],
  'Game of Thrones': [[7, 0, 3, 5, 7, 0, 3, 5, 2]], 'Lord of the Rings, Fellowship': [[0, -2, 0, 3, 5, 3, 0]], 'Lord of the Rings, Gondor': [[0, 2, 3, 7, 5, 3, 2]], 'Halo': [[0, 2, 3, 2, 3, 5, 3, 5, 7]], 'Skyrim and Morrowind': [[0, 2, 3, 0, 2, 3, 7, 5]], 'Zelda': [[0, -5, 0, 0, 2, 4, 5, 7]], 'Harry Potter': [[-5, 0, 3, 2, 0, 7, 5, 2]],
  'Holst, Mars': [[0, 7, 6]], 'Holst, Jupiter': [[4, 7, 9, 9, 12, 11, 7]], 'Zarathustra': [[0, 7, 12, 16, 15]], 'Ride of the Valkyries': [[0, -5, 0, 3, 0], [3, 1, 2, 6, 6]], 'Siegfried, sword': [[0, -5, 0, 4, 7]], 'New World, finale': [[0, 2, 3, 2, 0, 0, -2, 0]], 'Common Man': [[0, 5, 12, 7, 0]], 'Dies irae': [[3, 2, 3, 0]],
  'Tristan': [[0, 8, 7, 6]], 'Godfather': [[-5, 0, 3, 2, 0, 3, 0, 2]], 'Jaws': [[0, 1, 0, 1]], 'Smoke on the Water': [[0, 3, 5, 0, 3, 6, 5]], 'Conquest of Paradise': [[0, -1, 0, 2, -2]], 'Mission: Impossible': [[0, 0, 3, 5, 0, 0, -2, -1]], 'Black Orpheus': [[-5, 3, 2, 0]],
};
const moves = (a) => a.slice(1).map((x, i) => x - a[i]);
/** The longest run of the same intervals anywhere in both; then how many of the first four agree; then how far apart the first five notes lie, laid on each other as well as they go. */
export function alike(ours, theirs) {
  const a = moves(ours), b = moves(theirs);
  let run = 0;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) { let n = 0; while (i + n < a.length && a[i + n] === b[j + n]) n++; run = Math.max(run, n); }
  const first = Array.from({ length: Math.min(4, b.length) }, (_, i) => a[i] === b[i]), lead = first.indexOf(false) < 0 ? first.length : first.indexOf(false);
  const d = Array.from({ length: Math.min(5, ours.length, theirs.length) }, (_, i) => ours[i] - theirs[i]), middle = [...d].sort((x, y) => x - y)[Math.floor(d.length / 2)];
  return { run, lead, apart: d.reduce((s, x) => s + Math.abs(x - middle), 0) / d.length };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ours = { 'now in the game': TUNES.compact, ...CANDIDATES, 'bloom, new': BLOOM, hegemony: TUNES.hegemony, rogue: TUNES.rogue };
  const list = Object.entries(ours).map(([n, t]) => [n, t.map(([, d]) => semis(d)), t.map(([, , l]) => l)]);
  list.push(['bloom, in the game', TUNES.bloom.flatMap(([, a, , b]) => [a, b]), []]);
  for (const [name, notes, long] of list) {
    console.log(`\n${name}: ${notes.join(' ')}   lengths ${long.join(' ')}`);
    const all = Object.entries(KNOWN).map(([k, [n]]) => ({ k, ...alike(notes, n) }));
    console.log('  same from the first note:', all.filter((x) => x.lead > 0).sort((a, b) => b.lead - a.lead).slice(0, 4).map((x) => `${x.k} ${x.lead + 1} notes`).join(', ') || 'none');
    console.log('  longest same run:', all.sort((a, b) => b.run - a.run).slice(0, 4).map((x) => `${x.k} ${x.run + 1} notes`).join(', '));
    console.log('  nearest first five:', all.sort((a, b) => a.apart - b.apart).slice(0, 3).map((x) => `${x.k} ${x.apart.toFixed(1)}`).join(', '));
  }
}
