// The prison ship's film with sound: `node docs/mockups/rogue-boss/prison-sound.mjs <film.mp4> <out.mp4>`. The game's own sounds
// (tests/tools/soundlibrarypage.js) at the moments each scene names (`HEARD` in prisonscenes.js), rendered off line in the installed
// Chrome, headless, and laid under the film by ffmpeg, which also brings the film under 13 MB.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';
import { pageScript, watched } from '../../../tests/tools/soundpage.mjs';
import { pictureOf } from '../starwake-boss/scenes.js';
import { CUTS } from './prison-sheet.js';
import { HEARD, SCENES } from './prisonscenes.js';

const [film, out] = process.argv.slice(2); if (!out) { console.error('usage: node docs/mockups/rogue-boss/prison-sound.mjs <film.mp4> <out.mp4>'); process.exit(1); }
/** What each name in `HEARD` is in the game. */
const SOUNDS = {
  come: [['inbound', 'rogue']], notch: [['wingsFold']], line: [['glassNote', 1.2, false]], beam: [['glassShot', true]], freeze: [['lineHeld']], rocket: [['diverSends']], burst: [['explosion', 4]], break: [['explosion', 12]],
  slam: [['doorsJam']], boost: [['boost', true]], shot: [['foe', 'kinetic']], mine: [['blaster', 0], ['blaster', 0]],
};
const cues = []; let start = 0;
for (const [scene, seconds] of CUTS) { pictureOf(SCENES, scene, 0, 58); for (const [at, name] of HEARD[scene]) if (at < seconds) for (const call of SOUNDS[name]) cues.push([start + at, ...call]); start += seconds; }
for (let i = 0; i < start * 10; i++) cues.push([i / 10, 'setEngine', 0.5, false]);
cues.sort((a, b) => a[0] - b[0]);
const problems = [], browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] }), work = mkdtempSync(join(tmpdir(), 'prison-sound-'));
try {
  const page = await watched(browser, problems);
  await page.addScriptTag({ content: await pageScript(`import { install } from './soundlibrarypage.js'; install(${JSON.stringify([{ folder: 'film', name: 'the prison ship', length: start, fade: 0.6, cues }])});`) });
  const { peak } = await page.evaluate(() => soundLibrary.render(0)); if (peak < 1e-3) problems.push('silent'); if (problems.length) throw new Error(problems.join('\n'));
  const wav = join(work, 'sound.wav'); writeFileSync(wav, Buffer.from(await page.evaluate((g) => soundLibrary.wav(0, g), 0.84 / peak), 'base64'));
  const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '2200k', '-maxrate', '2600k', '-bufsize', '5200k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], { encoding: 'utf8' }); if (made.status !== 0) throw new Error(made.stderr);
  console.log(`${out}: ${start.toFixed(1)} s, ${cues.length} cues, peak ${peak.toFixed(2)} brought to 0.84`);
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { rmSync(work, { recursive: true, force: true }); await browser.close(); }
