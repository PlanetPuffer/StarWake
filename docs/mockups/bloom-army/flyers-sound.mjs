// The sound of the flyers' film, both halves:  node docs/mockups/bloom-army/flyers-sound.mjs <flyers-space.mp4 and flyers-ground.mp4 joined> <out.mp4> [megabytes]
import { dub, off, sheet } from './dub.mjs';
import { HEARD as GROUND, SCENES as OVER } from './flyers-ground.js';
import { HEARD as SPACE, SCENES as OUT } from './flyers-space.js';

const [film, out, mb = 11.5] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/flyers-sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const { cues, start, long, cue, every } = sheet({ ...OUT, ...OVER });

for (const HEARD of [SPACE, GROUND]) {
  for (const [scene, shots] of Object.entries(HEARD.guns)) for (const { t } of shots) cue(scene, t, 'blaster', 0, off(0.7));
  for (const [scene, shots] of Object.entries(HEARD.theirs)) for (const { t } of shots) cue(scene, t, 'turretShot', off(0.9)); // the gunner's bursts
  for (const [scene, [t, end]] of Object.entries(HEARD.rockets)) { cue(scene, t, 'jetLeap', off(0.7)); cue(scene, end, 'explosion', 34); cue(scene, end + 0.35, 'explosion', 16, off(0.8)); }
  for (const [scene, [opens, throws]] of Object.entries(HEARD.throws)) { cue(scene, opens - 0.9, 'sacTell', 0.9); cue(scene, opens, 'walkerFalls', 0.6, off(0.6)); cue(scene, opens, 'groan', 1.3, off(0.9)); cue(scene, throws, 'broadsideHit'); cue(scene, throws, 'jetLeap'); cue(scene, throws + 0.05, 'walkerGuns', off(0.9)); }
  for (const [scene, [aims, go, hit]] of Object.entries(HEARD.strikes)) { cue(scene, aims, 'groan', 1.5, off(0.8)); cue(scene, aims, 'sacTell', go - aims); cue(scene, go, 'walkerGuns'); cue(scene, go, 'broadsideHit'); if (hit) { cue(scene, hit, 'explosion', 34); cue(scene, hit + 0.25, 'explosion', 14, off(0.8)); } }
}
for (const t of [0.4, 2.0, 3.6]) cue('soak', t, 'groan', 1.1, off(0.4)); every('soak', 0.8, 5, 0.42, 'sacTell', 0.4, off(0.35)); // it soaks up what you fire
cue('throwBack', 1.45, 'boost', true); cue('lance', 1.8, 'boost', true); cue('beneath', SPACE.off.beneath, 'explosion', 16);
for (const t of GROUND.wall.over) cue('over', t, 'turretShot', off(0.7)); for (const [scene, blows] of Object.entries(GROUND.blows)) for (const t of blows) cue(scene, t, 'explosion', 22);
cue('over', 0.1, 'townSiren', off(0.6)); cue('column', 0.1, 'townSiren', off(0.45));

await dub({ film, out, mb, cues, long, CUT: start.over });
