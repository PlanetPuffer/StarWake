// The sound of the film of the Crescent and its pods, its three parts:  node docs/mockups/bloom-army/crescent-sound.mjs <crescent-space, -ground and -front.mp4 joined> <out.mp4> [megabytes]
import { dub, off, sheet } from './dub.mjs';
import { HEARD as FRONT, SCENES as LAST } from './crescent-front.js';
import { HEARD as GROUND, SCENES as CAIRN } from './crescent-ground.js';
import { HEARD as SPACE, SCENES as OUT } from './crescent-space.js';

const [film, out, mb = 11.8] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/crescent-sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const { cues, start, long, cue, every } = sheet({ ...OUT, ...CAIRN, ...LAST });

cue('comes', 0.2, 'inbound', 'bloom'); cue('comes', 1.6, 'groan', 2.6, off(0.8)); cue('comes', 4.0, 'groan', 1.6, off(0.5));
for (const t of SPACE.goes) { cue('lets', t - 1.2, 'sacTell', 1.2, off(0.8)); cue('lets', t, 'walkerOpens', off(0.8)); cue('lets', t + 0.9, 'jetLeap', off(0.7)); }
for (const t of SPACE.shots) cue('attack', t, 'blaster', 0, off(0.7));
cue('attack', 0.1, 'boost', true); cue('attack', 3.1, 'boost', true); cue('attack', SPACE.late, 'walkerOpens', off(0.7)); cue('attack', SPACE.late + 0.9, 'jetLeap', off(0.6));
for (const [t, k] of [[SPACE.breaks[0], 20], [SPACE.breaks[1], 30]]) { cue('attack', t, 'explosion', k); cue('attack', t + 0.1, 'sacBurst'); cue('attack', t + 0.35, 'explosion', 8); }
cue('bears', 0.3, 'walkerOpens'); cue('bears', 0.4, 'groan', 2.0, off(0.7)); for (const t of SPACE.out) cue('bears', t + 0.5, 'jetLeap', off(0.6)); cue('bears', 4.9, 'broadsideHit', off(0.4));
cue('skyward', 0.1, 'townSiren'); every('skyward', 3.4, GROUND.met - 0.2, 0.09, 'turretShot', off(0.45)); cue('skyward', GROUND.met, 'explosion', 26); cue('skyward', GROUND.met + 0.3, 'sacBurst', off(0.7));
for (const t of GROUND.falls) cue('skyward', t, 'explosion', 14, off(0.5));
cue('skyward', 4.6, 'shellWarn', off(0.6)); cue('land', 0.2, 'shellWarn'); every('land', 0.1, 1.9, 0.12, 'turretShot', off(0.4));
GROUND.lands.forEach((t, i) => { cue('land', t, 'explosion', i ? 34 : 60); cue('land', t + 0.04, 'walkerFalls', 1.0, off(i ? 0.6 : 1)); cue('land', t + 0.4, 'groundTell', 1.4, off(i ? 0.5 : 0.8)); });
cue('open', GROUND.opens, 'sacBurst'); cue('open', GROUND.opens, 'walkerOpens'); cue('open', GROUND.opens + 0.62, 'broadsideHit'); cue('open', GROUND.other, 'walkerOpens', off(0.5));
every('open', 1.4, 6.9, 0.34, 'walkerStep', off(0.5)); for (const t of GROUND.theirs) cue('open', t, 'turretShot', off(0.6)); for (const t of GROUND.back) cue('open', t, 'walkerGuns', off(0.35));
cue('open', GROUND.dies, 'explosion', 16);
for (const t of FRONT.lands) { cue('front', t, 'explosion', 30, off(0.8)); cue('front', t + 0.05, 'walkerFalls', 0.8, off(0.7)); }
FRONT.ours.forEach((t) => cue('front', t, 'walkerGuns', off(0.55))); FRONT.theirs.forEach((t, i) => i % 2 && cue('front', t, 'turretShot', off(0.4))); every('front', 0.3, 5, 0.9, 'explosion', 2, off(0.5)); cue('front', 0.1, 'groan', 1.8, off(0.4));

await dub({ film, out, mb, cues, long, CUT: start.skyward });
