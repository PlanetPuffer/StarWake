// The score checked as written: when each part comes, every held note in its chord, and the tune's own passing notes named.
import { AT, MELODY, chordAt, parts, time } from './score.mjs';

for (const [name, b] of Object.entries(AT)) console.log(name.padEnd(8), time(b).toFixed(2), 's');
const beatOf = (t) => { let lo = 0, hi = 139; while (hi - lo > 1e-4) { const m = (lo + hi) / 2; if (time(m) < t) lo = m; else hi = m; } return Math.round(hi * 48) / 48; };
const names = 'C C# D Eb E F F# G Ab A Bb B'.split(' '), pc = (m) => (((m - 2) % 12) + 12) % 12, all = parts(), wrong = [];
let held = 0;
const check = (who, n, tuneful) => {
  const from = beatOf(n.at + 0.01), to = beatOf(n.to - 0.02);
  for (let b = from; b < to; b += 0.25) { // the chord under it at every quarter of a beat it lasts
    const [, tones, low, chord] = chordAt(b);
    held++;
    if (!tones.includes(pc(n.midi)) && pc(n.midi) !== ((low % 12) + 12) % 12) { wrong.push(`${tuneful ? 'tune ' : ''}${who} ${names[n.midi % 12]}${Math.floor(n.midi / 12) - 1} over ${chord} at beat ${b.toFixed(2)}`); break; }
  }
};
const melodic = new Set(MELODY.map(([b, m]) => `${Math.round(b)}:${m % 12}`));
for (const [who, part] of Object.entries(all)) {
  if (['drums', 'metal', 'tick', 'air'].includes(who)) continue;
  const lists = Array.isArray(part) ? part.map((p) => (Array.isArray(p) ? p : [p])) : Object.values(part).flat();
  for (const p of lists) for (const n of p) check(who, n, melodic.has(`${Math.round(beatOf(n.at + 0.001))}:${n.midi % 12}`));
}
console.log(held, 'quarter beats of notes looked at;', wrong.length, 'notes outside their chord:');
for (const w of new Set(wrong)) console.log('  ', w);
