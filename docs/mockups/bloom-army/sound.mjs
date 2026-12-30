// The sound of shell-pods.mp4:  node docs/mockups/bloom-army/sound.mjs <silent film.mp4> <out.mp4> [megabytes]
import { dub, off, sheet } from './dub.mjs';
import { HEARD, SCENES } from './shell-pods.js';

const [film, out, mb = 12] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const { cues, start, long, cue, every } = sheet(SCENES);

cue('fall', 0.2, 'townSiren'); cue('fall', 0.4, 'inbound', 'bloom');
for (const [t, far] of HEARD.falls) if (t < SCENES.fall.seconds) { const near = Math.min(1, 150 / far); cue('fall', t - 0.75, 'shellWarn'); cue('fall', t, 'explosion', near > 0.6 ? 30 : 12, off(Math.max(0.3, near))); }
for (const t of HEARD.shots) cue('shoot', t, 'blaster', 0);
cue('shoot', HEARD.breaks, 'explosion', 40); cue('shoot', HEARD.breaks + 0.15, 'sacBurst'); cue('shoot', HEARD.breaks + 0.4, 'explosion', 8); cue('shoot', HEARD.breaks + 0.75, 'explosion', 5);
cue('land', 0.3, 'shellWarn'); cue('land', HEARD.lands, 'explosion', 66); cue('land', HEARD.lands + 0.03, 'walkerFalls', 1.2); cue('land', 3.0, 'groan', 2.6, off(0.7));
cue('open', 0.1, 'sacTell', 0.9); cue('open', HEARD.opens, 'sacBurst'); cue('open', HEARD.opens, 'walkerOpens'); cue('open', HEARD.opens + 0.6, 'broadsideHit');
for (const t of HEARD.runners) cue('open', t, 'jetLeap', off(0.45));
every('open', 3.6, 7.5, 0.55, 'walkerStep', off(0.6));
every('run', 0.35, 6.8, 0.34, 'turretShot'); every('run', 0.5, 6.8, 0.51, 'walkerGuns', off(0.7)); every('run', 0.2, 6.9, 0.5, 'walkerStep', off(0.6)); every('run', 0.9, 6.8, 0.8, 'explosion', 1.6, off(0.6));
for (const t of HEARD.dies) cue('run', t, 'explosion', 8);
for (const t of HEARD.dives) { cue('dig', t - 0.9, 'jetLeap', off(0.5)); cue('dig', t, 'broadsideHit'); }
cue('dig', 2.6, 'groundTell', 4.2); every('dig', 2.7, 7.3, 0.42, 'turretShot', off(0.7)); every('dig', 3.0, 7.3, 0.9, 'explosion', 1.6, off(0.5));
cue('inside', 0.0, 'groundTell', 1.3); for (const t of HEARD.ups) { cue('inside', t, 'explosion', 20); cue('inside', t + 0.05, 'walkerFalls', 0.8); cue('inside', t + 0.5, 'groan', 1.4); }
cue('inside', 3.3, 'boost', true); for (const t of HEARD.strafe) cue('inside', t, 'blaster', 0); cue('inside', 5.3, 'explosion', 12);

await dub({ film, out, mb, cues, long, CUT: start.run });
