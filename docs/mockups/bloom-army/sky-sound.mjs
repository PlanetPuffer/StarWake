// The sound of sky-film.mp4:  node docs/mockups/bloom-army/sky-sound.mjs <silent film.mp4> <out.mp4> [megabytes]
import { dub, off, sheet } from './dub.mjs';
import { HEARD, SCENES } from './sky-film.js';

const [film, out, mb = 12] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/sky-sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const { cues, start, long, cue, every } = sheet(SCENES);

for (const [scene, [go, hit]] of Object.entries(HEARD.blows)) { cue(scene, go - 1.5, 'groan', 1.4, off(0.8)); cue(scene, go - 1.4, 'sacTell', 1.4); cue(scene, go, 'jetLeap'); cue(scene, hit, 'broadsideHit'); cue(scene, hit, 'explosion', scene === 'friend' ? 24 : 12, off(scene === 'friend' ? 1 : 0.6)); }
for (const [scene, shots] of Object.entries(HEARD.guns)) for (const { t } of shots) cue(scene, t, 'blaster', 0, off(0.8));
for (const [scene, [t, end]] of Object.entries(HEARD.rockets)) { cue(scene, t, 'jetLeap', off(0.7)); cue(scene, end, 'explosion', 34); cue(scene, end + 0.3, 'explosion', 14, off(0.7)); }
cue('dodge', 1.8, 'boost', true); cue('dodge', HEARD.blows.dodge[1] + 0.15, 'walkerFalls', 0.6, off(0.5));
for (const t of [0.7, 1.4]) cue('roof', t, 'groan', 0.9, off(0.45));
cue('heart', 0.1, 'sacTell', 1.0); cue('heart', HEARD.opens, 'walkerFalls', 0.8, off(0.7)); cue('heart', HEARD.opens, 'groan', 1.2, off(0.7)); cue('heart', HEARD.falls, 'walkerFalls', 1.1); for (const t of HEARD.wall) cue('heart', t, 'turretShot', off(0.8));
for (const [scene, lets] of Object.entries(HEARD.lets)) { const level = scene === 'carry' ? 1 : 0.6; cue(scene, lets[0] - 0.7, 'walkerFalls', 0.5, off(0.5 * level)); cue(scene, 0.2, 'groundTell', lets[2], off(0.6 * level)); for (const t of lets) { cue(scene, t + 0.85, 'walkerStep', off(level)); cue(scene, t + 0.9, 'walkerStep', off(0.7 * level)); } }
every('carry', HEARD.lets.carry.at(-1) + 1.2, 5.3, 0.354, 'walkerStep', off(0.3));
cue('tips', HEARD.tip[0], 'explosion', 16); cue('tips', HEARD.tip[0] + 0.1, 'groan', 1.6, off(0.8)); cue('tips', HEARD.tip[1] - 0.2, 'walkerFalls', 0.5, off(0.6)); cue('tips', HEARD.tip[2], 'explosion', 34);
cue('together', 0.2, 'townSiren', off(0.6)); every('together', 0.1, 5.4, 0.23, 'turretShot', off(0.55)); for (const t of [1.2, 2.3, 3.6, 4.4]) cue('together', t, 'broadsideHit', off(0.6)); for (const t of [2.4, 3.4, 4.6]) cue('together', t, 'explosion', 8, off(0.8)); every('together', 0.1, 5.4, 0.354, 'walkerStep', off(0.3));


await dub({ film, out, mb, cues, long, CUT: start.carry });
