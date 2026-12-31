// A film of the built game, from a file that holds only its scenes (see kit.js for what they are made of), on the GPU,
// your ship flown by the scenes, no port used and no save touched. Needs ffmpeg for a film.
//
//   npm run film -- <name or scene file> <out folder> [--stills [--at 0.1,0.2] [--zoom n] [--pictures [ratio]]] [--only a,b] [--mb n] [--ratio 1.5] [--quality low] [--html x.html] [--sound [effects]]
//
// <name>: a file of scripts/film/scenes. Writes `<name>.mp4`
// (1280x720, 60 fps, under 20 MB) and `<name>-frames.jpg`, 20 of its frames. `--stills`: no film but `<name>-stills.jpg`, three pictures a scene:
// look at that before filming; `--at`: so many a scene as these shares of it, for what lasts a second; `--zoom`: the middle of each, `n` times as large. `--pictures`: and each still by itself,
// `<name>-<scene>-<which>.jpg`, `ratio` pixels to each of the 1280 by 720. `--only`: those scenes, in that order. `--sound`: with the game's own sound (`--sound effects`: no music), each scene flown a second time to hear it. `--mb`: about how large the film is to be (18). `--ratio`: the film's pixels to each of the 1280 by 720 (1.5: 1080p). `--quality`: `low`, not High. `--html`: another build. Any other `--key value` goes to the
// scene file, which says what it takes.
//
// A Chrome that stalls or crashes is ended and its scene filmed again in a fresh one; twice, and the run ends with the
// scene and what it waited for (scripts/chrome.mjs).
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { LIMIT, keeper, lost, within } from '../chrome.mjs';
import { builtPage, openGame } from '../../tests/tools/gamepage.mjs';
import { FPS, join as joinFilm, rateFor, reel } from './encode.mjs';
import { address, writeSheet } from './sheet.mjs';
import { OFFLINE, dub, hear } from './sound.mjs';

const here = dirname(fileURLToPath(import.meta.url)), usage = 'usage: npm run film -- <name or scene file> <out folder> [--stills] [--only a,b] [--mb n] [--html x.html] [--sound [effects]]';

/** `argv` as the names given and the `--key value` (or bare `--key`) options. */
export function parse(argv) {
  const names = [], opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) names.push(argv[i]);
    else opts[argv[i].slice(2)] = i + 1 < argv.length && !argv[i + 1].startsWith('--') && argv[i] !== '--stills' && (argv[i] !== '--sound' || argv[i + 1] === 'effects') ? argv[++i] : true;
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
  const shares = typeof opts.at === 'string' ? opts.at.split(',').map(Number).sort((a, b) => a - b) : [0.1, 0.5, 0.92], zoom = Number(opts.zoom) || 1;
  const code = await script(file, opts), html = opts.html ? resolve(opts.html) : builtPage();
  mkdirSync(dir, { recursive: true });

  const parts = only.map((id, i) => join(dir, `.${title}-${i}.mp4`)), pictures = only.map(() => []), failed = [], queue = only.map((_, i) => i), writers = new Set();
  const open = async (browser, more) => {
    const tab = await openGame(browser, html, { size: [1280, 720], ratio: Number(stills ? opts.pictures : opts.ratio) || 1, ...more });
    await tab.evaluate((quality) => { if (starwake.gfx.quality !== quality) starwake.gfx.setQuality(quality); }, opts.quality ?? 'high');
    await tab.addScriptTag({ content: code });
    return tab;
  };
  /** Scene `i` from its start, on `tab`. */
  async function shoot(tab, i) {
    const id = only[i], frames = Math.round(scenes[id].seconds * FPS);
    const steps = (from, to) => tab.evaluate(([id, from, to, frames]) => film.steps(id, from, to, frames), [id, from, to, frames]);
    const shot = async (from, to) => { await steps(from, to); return tab.screenshot({ type: 'jpeg', quality: 93, timeout: 0 }); }; // (the limit is `within`'s)
    await within(LIMIT.set, 'the scene to be set up', tab.evaluate((id) => film.start(id), id));
    if (stills) {
      let done = 0;
      pictures[i].length = 0;
      for (const share of shares) { // (many frames to a step here)
        const to = Math.round(frames * share) + 1;
        pictures[i].push(await within(LIMIT.frame + (to - done) / 10, 'a still', shot(done, to)));
        done = to;
      }
    } else {
      const writer = reel(parts[i], rateFor(seconds, Number(opts.mb) || undefined));
      writers.add(writer);
      try {
        for (let k = 0; k < frames; k++) await writer.frame(await within(LIMIT.frame, 'a frame', shot(k, k + 1)));
        await writer.end();
      } catch (error) { writer.abort(); throw error; } finally { writers.delete(writer); }
    }
  }
  // Two browsers side by side, each taking the next scene when it is through with one.
  const cameras = Array.from({ length: Math.min(2, only.length) }, () => keeper((browser) => open(browser)));
  async function listen(browser) {
    const sounds = [];
    for (const id of only) {
      const tab = await open(browser, { scripts: [OFFLINE(scenes[id].seconds)] });
      sounds.push(await within(LIMIT.set + 10 * scenes[id].seconds, 'a scene to be heard', tab.evaluate(hear, { id, frames: Math.round(scenes[id].seconds * FPS), music: opts.sound !== 'effects' })));
      await tab.context().close();
    }
    return sounds;
  }
  async function roll(camera) {
    while (queue.length) {
      const i = queue.shift();
      await camera.use(`scene ${only[i]}`, async (tab, browser) => {
        try {
          await shoot(tab, i);
        } catch (error) {
          if (!stills || lost(error, browser)) throw error;
          failed.push(`${only[i]}: ${error.message.split('\n')[0]}`);
        }
      });
    }
  }
  const clear = () => { for (const writer of writers) writer.abort(); for (const part of parts) rmSync(part, { force: true }); };
  process.once('exit', clear); // (interrupted: `finally` does not run)
  try {
    // When one camera fails for good the other takes no more scenes, and both are waited for and shut.
    const rolled = cameras.map((camera) => roll(camera).catch((error) => { queue.length = 0; throw error; }));
    const broke = (await Promise.allSettled(rolled)).find((c) => c.status === 'rejected');
    if (broke) throw broke.reason;
    const took = () => `${Math.round((Date.now() - started) / 1000)} s`;
    if (stills) {
      const sheet = join(dir, `${title}-stills.jpg`), W = 532, H = 299, GAP = 2, HEAD = 40, rows = Math.ceil(shares.length / 3), tall = HEAD + rows * (H + GAP) - GAP;
      if (opts.pictures) only.forEach((id, row) => pictures[row].forEach((jpeg, i) => writeFileSync(join(dir, `${title}-${id}-${i + 1}.jpg`), jpeg)));
      const cells = only.flatMap((id, row) => {
        const y = row * tall + HEAD;
        return [{ x: 0, y, w: 0, h: 0, title: `${id} (${scenes[id].seconds} s)` }, ...pictures[row].map((jpeg, i) => ({ x: (i % 3) * (W + GAP), y: y + Math.floor(i / 3) * (H + GAP), w: W, h: H, zoom, url: address(jpeg) }))];
      });
      await cameras[0].use('the sheet of stills', (_, browser) => within(LIMIT.sheet, 'the sheet to be drawn', writeSheet(browser, sheet, [3 * W + 2 * GAP, only.length * tall], cells)));
      for (const line of failed) console.log(`FAILED ${line}`);
      console.log(`${sheet}  (${only.length} scene${only.length > 1 ? 's' : ''}, ${seconds} s of film, took ${took()})`);
      if (failed.length) process.exitCode = 1;
    } else {
      const film = join(dir, `${title}.mp4`), silent = opts.sound ? join(dir, `.${title}-silent.mp4`) : film, { megabytes, sheet } = joinFilm(parts, silent, seconds);
      let loud = '';
      if (opts.sound) {
        parts.push(silent); // (cleared away with them)
        await cameras[0].use('its sound', async (_, browser) => { loud = `, its sound's peak ${dub(silent, await listen(browser), film).peak} dBFS`; });
        renameSync(sheet, film.replace(/\.mp4$/, '-frames.jpg'));
      }
      console.log(`${seconds.toFixed(1)} s, ${megabytes.toFixed(1)} MB${loud}, took ${took()}\n${film}\n${film.replace(/\.mp4$/, '-frames.jpg')}`);
    }
  } finally {
    await Promise.allSettled(cameras.map((camera) => camera.end()));
    process.off('exit', clear);
    clear();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
