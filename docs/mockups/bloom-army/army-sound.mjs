// The sound of the third round's film, both parts:  node docs/mockups/bloom-army/army-sound.mjs <flyers-space.mp4 and army-cairn.mp4 joined> <out.mp4> [megabytes]
import { dub, off, sheet } from './dub.mjs';
import { HEARD as GROUND, SCENES as OVER } from './army-cairn.js';
import { HEARD as SPACE, SCENES as OUT } from './flyers-space.js';

const [film, out, mb = 11.8] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/army-sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const { cues, start, long, cue, every } = sheet({ ...OUT, ...OVER });

for (const HEARD of [SPACE, GROUND]) for (const [scene, shots] of Object.entries(HEARD.theirs)) shots.forEach(({ t }, i) => i % 2 === 0 && cue(scene, t, 'turretShot', off(0.85))); // the gunner: a shot for each pair, which is what an ear can tell apart
for (const [scene, shots] of Object.entries(SPACE.guns)) for (const { t } of shots) cue(scene, t, 'blaster', 0, off(0.6));
for (const [scene, [aims, go, hit]] of Object.entries(SPACE.strikes)) { cue(scene, aims, 'groan', 1.5, off(0.8)); cue(scene, aims, 'sacTell', go - aims); cue(scene, go, 'walkerGuns'); cue(scene, hit, 'broadsideHit'); cue(scene, hit, 'explosion', 36); cue(scene, hit + 0.2, 'explosion', 16, off(0.7)); }
cue('sizes', 0.2, 'boost', true); cue('sizes', 1.2, 'groan', 1.6, off(0.5)); cue('sizes', 3.1, 'groan', 1.2, off(0.4)); cue('bursts', 1.75, 'boost', true);
for (const t of GROUND.wall.over) cue('over', t, 'turretShot', off(0.3)); cue('over', 0.1, 'townSiren', off(0.4)); cue('over', 0.2, 'boost', true);
// The soldiers: heavy single steps, their short shots, and the shell that comes apart.
const LOUD = { three: [0.6, 0.75], four: [0.6, 0.75], skirt: [0.6, 0.75], crowd: [0.4, 0.45], air: [0.15, 0.35] };
for (const [id, { shots, falls, treads, hits, mine }] of Object.entries(GROUND.marches)) {
  const [step, shot] = LOUD[id];
  treads.sort((a, b) => a - b).forEach((t, i, all) => (!i || t - all[i - 1] > 0.09) && cue(id, t, 'walkerStep', off(step)));
  shots.sort((a, b) => a - b).forEach((t, i) => (id.length > 4 || i % 2 === 0) && cue(id, t, 'turretShot', off(shot)));
  for (const t of falls) { cue(id, t, 'explosion', 6, off(0.6)); cue(id, t + 0.3, 'walkerFalls', 0.4, off(0.6)); cue(id, t + 0.75, 'explosion', 9, off(0.6)); }
  for (const t of hits) { cue(id, t - 0.13, 'walkerGuns', off(0.6)); cue(id, t, 'broadsideHit', off(0.7)); }
  mine.forEach((t) => cue(id, t, 'blaster', 0, off(0.7)));
}
for (const id of ['three', 'four', 'skirt']) cue(id, 0.2, 'groan', 1.2, off(0.4)); cue('crowd', 0.1, 'groan', 1.8, off(0.5)); every('air', 0.2, 5, 0.6, 'walkerStep', off(0.15));

await dub({ film, out, mb, cues, long, CUT: start.over });
