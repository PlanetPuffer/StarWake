// The barge's film with sound: `node docs/mockups/rogue-boss/barge-sound.mjs <film.mp4> <out.mp4>`. The game's own sounds
// (tests/tools/soundlibrarypage.js) at the moments each scene names (`HEARD` in bargescenes.js), rendered off line in the installed
// Chrome, headless, and laid under the film by ffmpeg, which also brings the film under 13 MB.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';
import { pageScript, watched } from '../../../tests/tools/soundpage.mjs';
import { CUTS } from './barge-sheet.js';
import { HEARD } from './bargescenes.js';

const [film, out] = process.argv.slice(2); if (!out) { console.error('usage: node docs/mockups/rogue-boss/barge-sound.mjs <film.mp4> <out.mp4>'); process.exit(1); }
/** What each name in `HEARD` is in the game. */
const SOUNDS = {
  come: [['inbound', 'rogue']], notch: [['wingsFold']], line: [['glassNote', 1, false]], beam: [['glassShot', true]], held: [['lineHeld']], free: [['wireSnaps']], rocket: [['diverSends']], burst: [['explosion', 3]], break: [['explosion', 10]],
  tear: [['hullGroan'], ['doorsJam']], scrap: [['explosion', 14], ['doorsJam']], clang: [['plateHit']], shot: [['foe', 'kinetic']], mine: [['blaster', 0]], launch: [['launchShipIn']], tip: [['doorsOpen']], pull: [['bowDraw']], boost: [['boost', true]],
};
// The renderer gives 40 s at most: the film in two halves, parted at a cut, the first let ring on under the second.
const total = CUTS.reduce((sum, [, seconds]) => sum + seconds, 0), RING = 1.5, halves = [{ at: 0, cues: [] }]; let start = 0;
for (const [scene, seconds] of CUTS) {
  if (halves.length === 1 && start > total / 2) halves.push({ at: start, cues: [] });
  const half = halves.at(-1); for (const [at, name] of HEARD[scene]) if (at < seconds) for (const call of SOUNDS[name]) half.cues.push([start - half.at + at, ...call]);
  for (let t = 0; t < seconds; t += 0.1) half.cues.push([start - half.at + t, 'setEngine', 0.5, false]); start += seconds; half.length = start - half.at;
}
const entries = halves.map(({ cues, length }, i) => ({ folder: 'film', name: `the barge ${i}`, length: length + (i < halves.length - 1 ? RING : 0), fade: i < halves.length - 1 ? RING : 0.6, cues: cues.sort((a, b) => a[0] - b[0]) }));
const problems = [], browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] }), work = mkdtempSync(join(tmpdir(), 'barge-sound-'));
try {
  const page = await watched(browser, problems);
  await page.addScriptTag({ content: await pageScript(`import { install } from './soundlibrarypage.js'; install(${JSON.stringify(entries)});`) });
  const peaks = []; for (const i of entries.keys()) peaks.push((await page.evaluate((n) => soundLibrary.render(n), i)).peak); const peak = Math.max(...peaks); if (Math.min(...peaks) < 1e-3) problems.push('silent'); if (problems.length) throw new Error(problems.join('\n'));
  const wavs = []; for (const i of entries.keys()) { const wav = join(work, `${i}.wav`); writeFileSync(wav, Buffer.from(await page.evaluate(([n, g]) => soundLibrary.wav(n, g), [i, 0.84 / peak]), 'base64')); wavs.push(wav); }
  const rate = Math.floor((12.2e6 * 8) / start / 1000) - 128; // under 13 MB with the sound
  const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, ...wavs.flatMap((w) => ['-i', w]), '-filter_complex', `${halves.map((h, i) => `[${i + 1}:a]adelay=${Math.round(h.at * 1000)}:all=1[a${i}]`).join(';')};${halves.map((_, i) => `[a${i}]`).join('')}amix=inputs=${halves.length}:normalize=0,alimiter=limit=0.9[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${rate}k`, '-maxrate', `${Math.round(rate * 1.5)}k`, '-bufsize', `${rate * 3}k`, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out], { encoding: 'utf8' }); if (made.status !== 0) throw new Error(made.stderr);
  console.log(`${out}: ${start.toFixed(1)} s, ${(statSync(out).size / 1e6).toFixed(1)} MB, ${entries.reduce((n, e) => n + e.cues.length, 0)} cues, peak ${peak.toFixed(2)} brought to 0.84`);
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { rmSync(work, { recursive: true, force: true }); await browser.close(); }
