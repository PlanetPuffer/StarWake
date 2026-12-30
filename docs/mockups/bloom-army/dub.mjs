// Sound under a film of these, from the game's own sounds and music, rendered off line as tests/tools/soundlibrary.mjs does.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';
import { MUSIC_SEED } from '../../../tests/tools/soundcatalogue.js';
import { pageScript, watched } from '../../../tests/tools/soundpage.mjs';

/** The cues of a film of `SCENES`: `cue(scene, second, method, ...args)`, `every(scene, from, to, gap, method, ...args)`; `start` where each scene begins, `long` the whole. */
export function sheet(SCENES) {
  const start = {}, cues = []; let long = 0;
  for (const [id, { seconds }] of Object.entries(SCENES)) { start[id] = long; long += seconds; }
  const cue = (scene, t, method, ...args) => cues.push([Math.max(0, start[scene] + t), method, ...args]);
  return { cues, start, long, cue, every: (scene, from, to, gap, method, ...args) => { for (let t = from; t < to; t += gap) cue(scene, t, method, ...args); } };
}
export const off = (level) => ({ level });
/** `film` with `cues` under it, written to `out`, some `mb` megabytes. The renderer takes 40 seconds at the most, so it is done in two halves, cut at second `CUT`, where the music rises. */
export async function dub({ film, out, mb = 12, cues, long, CUT }) {
  const music = (stage) => [[0, 'setMusic', MUSIC_SEED, 'belt'], [0, 'setScene', { scene: 'incursion', stage, theirs: 'bloom' }]];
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
}
