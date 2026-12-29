// The sound of trooper-film.mp4:  node docs/mockups/bloom-army/trooper-sound.mjs <silent film.mp4> <out.mp4> [megabytes]
import { dub, off, sheet } from './dub.mjs';
import { HEARD, SCENES } from './trooper-film.js';

const [film, out, mb = 12] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/trooper-sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const { cues, start, long, cue, every } = sheet(SCENES), LOUD = { come: [0.42, 0.5], fire: [0.3, 0.55], air: [0.16, 0.4], reach: [0.2, 0.35] };
for (const [id, { shots, falls, treads, hits, mine }] of Object.entries(HEARD)) {
  const [step, shot] = LOUD[id];
  treads.sort((a, b) => a - b).forEach((t, i, all) => (!i || t - all[i - 1] > 0.06) && cue(id, t, 'walkerStep', off(step)));
  shots.sort((a, b) => a - b).forEach((t, i) => i % 2 === 0 && t < SCENES[id].seconds && cue(id, t, 'turretShot', off(shot)));
  for (const t of falls) cue(id, t, 'explosion', 6, off(0.7));
  for (const t of hits) { cue(id, t - 0.05, 'broadsideHit'); cue(id, t + 0.02, 'explosion', 5, off(0.6)); cue(id, t - 0.6, 'groan', 0.7, off(0.5)); }
  for (const t of mine) cue(id, t, 'blaster', 0);
}
cue('come', 0.2, 'groan', 1.8, off(0.5)); cue('come', 3.0, 'groan', 1.4, off(0.35)); cue('fire', 0, 'townSiren', off(0.5)); cue('air', 0, 'boost', true); every('air', 0.2, 5, 0.6, 'walkerStep', off(0.15)); every('reach', 0.1, 3.7, 0.55, 'walkerStep', off(0.25));
await dub({ film, out, mb, cues, long, CUT: start.air });
