// The sound of shell-pods.mp4, from the game's own sounds and music, rendered off line as tests/tools/soundlibrary.mjs does,
// and laid under the film:  node docs/mockups/bloom-army/sound.mjs <silent film.mp4> <out.mp4> [megabytes]
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';
import { MUSIC_SEED } from '../../../tests/tools/soundcatalogue.js';
import { pageScript, watched } from '../../../tests/tools/soundpage.mjs';
import { HEARD, SCENES } from './shell-pods.js';

const [film, out, mb = 12] = process.argv.slice(2);
if (!out) throw new Error('usage: node docs/mockups/bloom-army/sound.mjs <silent film.mp4> <out.mp4> [megabytes]');
const start = {}; let long = 0;
for (const [id, { seconds }] of Object.entries(SCENES)) { start[id] = long; long += seconds; }
const cues = [], cue = (scene, t, method, ...args) => cues.push([Math.max(0, start[scene] + t), method, ...args]), off = (level) => ({ level });
const every = (scene, from, to, gap, method, ...args) => { for (let t = from; t < to; t += gap) cue(scene, t, method, ...args); };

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

// Two halves, cut where the run for the wall begins and the music rises: the renderer takes 40 seconds at the most.
const CUT = start.run, music = (stage) => [[0, 'setMusic', MUSIC_SEED, 'belt'], [0, 'setScene', { scene: 'incursion', stage, theirs: 'bloom' }]];
const half = (name, from, to, stage) => ({ folder: 'film', name, when: '', length: to - from, cues: [...music(stage), ...cues.filter(([t]) => t >= from && t < to).map(([t, ...c]) => [t - from, ...c]).sort((a, b) => a[0] - b[0])], music: true, fade: 0.4 });
const script = await pageScript(`import { install } from './soundlibrarypage.js'; install(${JSON.stringify([half('one', 0, CUT, 0), half('two', CUT, long, 1)])});`), problems = [], work = mkdtempSync(join(tmpdir(), 'pods-'));
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
try {
  const page = await watched(browser, problems);
  await page.addScriptTag({ content: script });
  const peak = Math.max(await page.evaluate(async () => (await soundLibrary.render(0)).peak), await page.evaluate(async () => (await soundLibrary.render(1)).peak));
  if (problems.length) throw new Error(problems.join('\n'));
  const wavs = [0, 1].map((n) => join(work, `${n}.wav`)), rate = Math.floor((mb * 8000) / long - 170);
  for (const n of [0, 1]) writeFileSync(wavs[n], Buffer.from(await page.evaluate(([n, g]) => soundLibrary.wav(n, g), [n, 0.84 / peak]), 'base64'));
  for (const pass of [1, 2]) { // two passes, for the size asked
    const { status, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-i', wavs[0], '-i', wavs[1], '-filter_complex', '[1:a][2:a]concat=n=2:v=0:a=1[a]', '-map', '0:v', '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${rate}k`, '-pass', `${pass}`, '-passlogfile', join(work, 'x'), '-pix_fmt', 'yuv420p', ...(pass === 1 ? ['-map', '[a]', '-f', 'null', '/dev/null'] : ['-map', '[a]', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out])], { encoding: 'utf8' });
    if (status !== 0) throw new Error(stderr);
  }
  console.log(`${out}: ${long.toFixed(1)} s, peak ${peak.toFixed(2)} before it was levelled`);
} finally { await browser.close(); rmSync(work, { recursive: true, force: true }); }
