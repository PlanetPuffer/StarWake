// A film of the built game, from a file that holds only its scenes (see kit.js for what they are made of), on the GPU,
// your ship flown by the scenes, no port used and no save touched. Needs ffmpeg for a film.
//
//   npm run film -- <name or scene file> <out folder> [--stills] [--only a,b] [--html x.html]
//
// <name>: one of scripts/film/scenes (basefight, cairn-tour, ground-guns, siegefight, walkers). Writes `<name>.mp4` (1280x720, 60 fps, under
// 20 MB) and `<name>-frames.jpg`, 20 of its frames. `--stills`: no film but `<name>-stills.jpg`, three pictures a scene:
// look at that before filming. `--only`: those scenes. `--html`: another build. Any other `--key value` goes to the
// scene file, which says what it takes.
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../shot-lib.mjs';
import { builtPage, openGame } from '../../tests/tools/gamepage.mjs';
import { FPS, join as joinFilm, rateFor, reel } from './encode.mjs';
import { address, writeSheet } from './sheet.mjs';

const here = dirname(fileURLToPath(import.meta.url)), usage = 'usage: npm run film -- <name or scene file> <out folder> [--stills] [--only a,b] [--html x.html]';

/** `argv` as the names given and the `--key value` (or bare `--key`) options. */
export function parse(argv) {
  const names = [], opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) names.push(argv[i]);
    else opts[argv[i].slice(2)] = i + 1 < argv.length && !argv[i + 1].startsWith('--') && argv[i] !== '--stills' ? argv[++i] : true;
  }
  return { names, opts };
}

/** The scene file of `name`, and its scenes (`SCENES`, or what it makes of the options). */
export async function load(name, opts = {}) {
  const file = [resolve(name), join(here, 'scenes', `${name}.mjs`)].find((f) => f.endsWith('.mjs') && existsSync(f));
  if (!file) throw new Error(`no scene file ${name}\n${usage}`);
  const { SCENES } = await import(pathToFileURL(file).href);
  return { file, scenes: typeof SCENES === 'function' ? SCENES(opts) : SCENES };
}

/** Page code: the kit and the scene file, rolling. */
async function script(file, opts) {
  const entry = `import { roll } from './kit.js'; import { SCENES } from ${JSON.stringify(file)};
    roll(typeof SCENES === 'function' ? SCENES(${JSON.stringify(opts)}) : SCENES, ${FPS});`;
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: entry, resolveDir: here }, bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
  return text;
}

async function main(argv) {
  const { names: [name, out], opts } = parse(argv), started = Date.now();
  if (!out) throw new Error(usage);
  const { file, scenes } = await load(name, opts), title = basename(file, '.mjs'), dir = resolve(out);
  const only = typeof opts.only === 'string' ? opts.only.split(',') : Object.keys(scenes);
  const unknown = only.filter((id) => !scenes[id]);
  if (unknown.length) throw new Error(`no scene ${unknown.join()}: it has ${Object.keys(scenes).join()}`);
  const stills = Boolean(opts.stills), seconds = only.reduce((sum, id) => sum + scenes[id].seconds, 0);
  const code = await script(file, opts), html = opts.html ? resolve(opts.html) : builtPage();
  mkdirSync(dir, { recursive: true });

  const parts = only.map((id, i) => join(dir, `.${title}-${i}.mp4`)), pictures = only.map(() => []), failed = [], queue = only.map((_, i) => i), browsers = [];
  async function camera() {
    const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
    browsers.push(browser);
    const tab = await openGame(browser, html, { size: [1280, 720], ratio: 1 });
    await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
    await tab.addScriptTag({ content: code });
    const shot = () => tab.screenshot({ type: 'jpeg', quality: 93 });
    while (queue.length) {
      const i = queue.shift(), id = only[i], frames = Math.round(scenes[id].seconds * FPS);
      const steps = (from, to) => tab.evaluate(([id, from, to, frames]) => film.steps(id, from, to, frames), [id, from, to, frames]);
      try {
        await tab.evaluate((id) => film.start(id), id);
        if (stills) {
          let done = 0;
          for (const share of [0.1, 0.5, 0.92]) { const to = Math.round(frames * share) + 1; await steps(done, to); done = to; pictures[i].push(await shot()); }
        } else {
          const writer = reel(parts[i], rateFor(seconds));
          for (let k = 0; k < frames; k++) { await steps(k, k + 1); await writer.frame(await shot()); }
          await writer.end();
        }
      } catch (error) {
        if (!stills) throw error;
        failed.push(`${id}: ${error.message.split('\n')[0]}`);
      }
    }
  }
  try {
    // Two browsers side by side; when one fails the other takes no more scenes, and both are waited for and shut.
    const cameras = Array.from({ length: Math.min(2, only.length) }, () => camera().catch((error) => { queue.length = 0; throw error; }));
    const broke = (await Promise.allSettled(cameras)).find((c) => c.status === 'rejected');
    if (broke) throw broke.reason;
    const took = () => `${Math.round((Date.now() - started) / 1000)} s`;
    if (stills) {
      const sheet = join(dir, `${title}-stills.jpg`), W = 532, H = 299, GAP = 2, HEAD = 40;
      const cells = only.flatMap((id, row) => {
        const y = row * (H + HEAD) + HEAD;
        return [{ x: 0, y, w: 0, h: 0, title: `${id} (${scenes[id].seconds} s)` }, ...pictures[row].map((jpeg, i) => ({ x: i * (W + GAP), y, w: W, h: H, url: address(jpeg) }))];
      });
      await writeSheet(browsers[0], sheet, [3 * W + 2 * GAP, only.length * (H + HEAD)], cells);
      for (const line of failed) console.log(`FAILED ${line}`);
      console.log(`${sheet}  (${only.length} scene${only.length > 1 ? 's' : ''}, ${seconds} s of film, took ${took()})`);
      if (failed.length) process.exitCode = 1;
    } else {
      const film = join(dir, `${title}.mp4`), { megabytes, sheet } = joinFilm(parts, film, seconds);
      console.log(`${seconds.toFixed(1)} s, ${megabytes.toFixed(1)} MB, took ${took()}\n${film}\n${sheet}`);
    }
  } finally {
    await Promise.allSettled(browsers.map((b) => b.close()));
    for (const part of parts) rmSync(part, { force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
