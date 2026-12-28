// The sound of a film (film.mjs `--sound`): every call the game made on its own sound (src/audio/audio.js) as each scene was filmed, played
// again to the film's clock by the same code and mix, off line in the installed Chrome, headless: nothing is heard on this machine.
import { spawnSync } from 'node:child_process';
import { renameSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { pageScript, watched } from '../../tests/tools/soundpage.mjs';
import { findChrome } from '../shot-lib.mjs';

const BAND = ['setMusic', 'setScene', 'endMusic', 'drumFill'];

/**
 * The calls of the whole film, `[seconds, name, ...arguments]`, of `scenes`, `{ seconds, calls }` each in order. What a scene's makers go on
 * sounding is cut as it ends; what is held is asked for again only where it changes; `band` false: no music.
 */
export function cuesOf(scenes, band) {
  const cues = [], held = {};
  let from = 0;
  for (const { seconds, calls } of scenes) {
    const makers = new Set();
    for (const [at, name, ...args] of calls) {
      if (!band && BAND.includes(name)) continue;
      if (name.startsWith('set')) { const key = JSON.stringify(args); if (held[name] === key) continue; held[name] = key; }
      const place = args.at(-1);
      if (place?.near !== undefined && place.of !== null && place.of !== undefined) makers.add(place.of);
      cues.push([from + at, name, ...args]);
    }
    from += seconds;
    for (const of of makers) cues.push([from - 0.02, 'cut', of]);
  }
  return cues.sort((a, b) => a[0] - b[0]);
}

/** `film` given its sound: what was heard in its `scenes` (see cuesOf). Its peak and its mean loudness, dB; it fails if it is silent or clips. */
export async function voice(film, scenes, band) {
  const cues = cuesOf(scenes, band), seconds = scenes.reduce((sum, s) => sum + s.seconds, 0), wav = `${film}.wav`, out = `${film}.sound.mp4`, faults = [];
  const script = await pageScript("import { install } from './soundlibrarypage.js'; globalThis.filmSound = (cues, length) => install([{ folder: 'film', name: 'sound', length, cues, music: true }]);");
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
  try {
    const page = await watched(browser, faults);
    await page.addScriptTag({ content: script });
    await page.evaluate(([cues, length]) => filmSound(cues, length), [cues, seconds]);
    const { peak } = await page.evaluate((length) => soundLibrary.render(0, length), seconds);
    if (faults.length) throw new Error(faults.join('\n'));
    if (!(peak > 0.01)) throw new Error('the film is silent');
    writeFileSync(wav, Buffer.from(await page.evaluate(() => soundLibrary.wav(0, 1)), 'base64'));
    const run = (args) => { const done = spawnSync('ffmpeg', args, { encoding: 'utf8' }); if (done.status !== 0) throw new Error(`ffmpeg: ${done.stderr}`); return done.stderr; };
    run(['-loglevel', 'error', '-y', '-i', film, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out]);
    const heard = run(['-i', out, '-af', 'volumedetect,silencedetect=n=-55dB:d=1', '-f', 'null', '-']), level = (what) => Number(heard.match(new RegExp(`${what}_volume: (-?[\\d.]+)`))[1]);
    const quiet = [...heard.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
    if (level('max') > -0.1) throw new Error(`the film's sound clips: ${level('max')} dB`);
    renameSync(out, film);
    return { calls: cues.length, peak: level('max'), mean: level('mean'), quiet };
  } finally {
    await browser.close();
    for (const file of [wav, out]) rmSync(file, { force: true });
  }
}
