// The sound of army-moves.mp4:  node docs/mockups/bloom-army/moves-sound.mjs <silent film.mp4> <out.mp4> [megabytes]
import { dub, off, sheet } from './dub.mjs';
import { HEARD, SCENES } from './army-moves.js';

const [film, out, mb = 12] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/moves-sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const { cues, start, long, cue, every } = sheet(SCENES);
const lob = (scene, [t, end], loud = 1) => { cue(scene, t - 0.7, 'sacTell', 0.7, off(0.5 * loud)); cue(scene, t, 'broadsideHit', off(loud)); cue(scene, end - 0.75, 'shellWarn', off(0.6 * loud)); cue(scene, end, 'explosion', 14, off(0.8 * loud)); };
const slug = (scene, [t, end], loud = 1) => { cue(scene, t - 0.8, 'sacTell', 0.8, off(0.6 * loud)); cue(scene, t, 'walkerGuns', off(loud)); cue(scene, t, 'broadsideHit', off(0.8 * loud)); cue(scene, end, 'explosion', 14, off(0.8 * loud)); };

every('bound', 0.12, 4.3, 0.354, 'walkerStep', off(0.32)); every('bound', 0.3, 4.3, 0.354, 'walkerStep', off(0.2)); // each pair of feet as it lands
every('above', 0.1, 3.5, 0.354, 'walkerStep', off(0.2)); cue('above', 0.05, 'boost', true); for (const t of HEARD.above) cue('above', t, 'blaster', 0); for (const t of HEARD.down) cue('above', t, 'explosion', 8);
for (const t of HEARD.tread) cue('walk', t, 'walkerStep', off(1)); cue('walk', 1.6, 'groan', 1.8, off(0.5));
cue('goIn', 0.5, 'groundTell', 3.4); cue('goIn', 1.52, 'broadsideHit'); every('goIn', 1.9, 3.6, 0.6, 'walkerStep', off(0.8)); cue('goIn', 0.9, 'groan', 1.2, off(0.6));
cue('along', 0, 'groundTell', 3.7); every('along', 0.3, 3.6, 0.7, 'walkerStep', off(0.4));
cue('goUp', 0, 'groundTell', 1.1); cue('goUp', HEARD.breaks, 'explosion', 16); cue('goUp', HEARD.breaks + 0.05, 'walkerFalls', 0.8); cue('goUp', 1.98, 'walkerStep'); cue('goUp', 2.2, 'walkerStep'); cue('goUp', 2.9, 'groan', 1.3); cue('goUp', 3.5, 'walkerStep'); cue('goUp', HEARD.shakes, 'walkerFalls', 0.7, off(0.5));
for (const l of HEARD.lobs) lob('lobber', l);
cue('skyward', 0, 'boost', true); for (const [t, end] of HEARD.quills) { cue('skyward', t, 'turretShot'); cue('skyward', end, 'explosion', 2, off(0.6)); } for (const t of [0.2, 1.5, 2.7]) cue('skyward', t, 'sacTell', 0.7, off(0.6));
for (const s of HEARD.slugs) slug('longhorn', s); every('longhorn', 0.1, 1.2, 0.36, 'walkerStep', off(0.6)); every('longhorn', 1.5, 4.5, 0.375, 'walkerStep', off(0.35));
cue('spark', 0, 'groundTell', 2.1); for (const [t] of HEARD.light) cue('spark', t, t % 0.21 < 0.07 ? 'turretShot' : 'blaster', ...(t % 0.21 < 0.07 ? [] : [0]));
cue('rocket', 0, 'jetLeap'); cue('rocket', HEARD.rocket[1] - HEARD.rocket[0], 'explosion', 34); cue('rocket', HEARD.rocket[1] - HEARD.rocket[0] + 1.17, 'walkerFalls', 1.1); cue('rocket', 2.3, 'groan', 1.0);
for (const l of HEARD.late) lob('all', l, 0.8); for (const s of HEARD.volley) slug('all', s, 0.8); HEARD.reply.forEach((t, n) => n % 2 || cue('all', t, 'turretShot', off(0.8))); every('all', 0.1, 5.5, 0.354, 'walkerStep', off(0.4)); for (const t of HEARD.fallen) cue('all', t, 'explosion', 8); cue('all', 0.2, 'townSiren', off(0.7));

await dub({ film, out, mb, cues, long, CUT: start.lobber });
