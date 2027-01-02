// `node tests/tools/soundlibrary.mjs <folder>`
//
// Every sound of the game written to its own file, to listen to: folders and plain names (soundcatalogue.js), .m4a through
// ffmpeg (.wav without it) and `List of sounds.md`, a table of when each is heard. Rendered off line in the installed
// Chrome, headless, as soundcheck.mjs does: the game's own sound and mix, so quiet ones stay quiet beside loud ones, and
// one gain over the whole set. Run over an old folder, it replaces what it wrote there, removes its own files for sounds
// that are gone and touches nothing else (what it wrote is listed in `.soundlibrary.json`). It fails, naming it, on a
// sound with no plain name, a silent one, or a file in its way that it did not write. CHROME names the browser.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
import { findChrome } from '../../scripts/shot-lib.mjs';
import { CALM, FIGHTS, PLACES } from '../../src/audio/turns.js';
import { catalogue, unnamed } from './soundcatalogue.js';
import { pageScript, watched } from './soundpage.mjs';

const PEAK = -1.5; // dBFS the loudest sound of the set is brought to: room for what the encoder adds
const LIST = 'List of sounds.md', MANIFEST = '.soundlibrary.json';
const fail = (message) => { console.error(message); process.exit(1); };

if (process.argv.length !== 3) fail('usage: node tests/tools/soundlibrary.mjs <folder>');
const folder = resolve(process.argv[2]);
const entries = catalogue();
const missing = unnamed(entries);
if (missing.length) fail(`no plain name for the game's sound ${missing.join(', ')}: name it in tests/tools/soundcatalogue.js`);
const ext = spawnSync('ffmpeg', ['-version']).status === 0 ? 'm4a' : 'wav';
const files = entries.map((e) => `${e.folder}/${e.name}.${ext}`);

const manifest = join(folder, MANIFEST);
const old = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : [];
if (old.some((f) => !resolve(folder, f).startsWith(folder + sep))) fail(`${manifest} names a file outside the folder`);
const inTheWay = [...files, LIST].filter((f) => !old.includes(f) && existsSync(join(folder, f)));
if (inTheWay.length) fail(`not written by this tool, so not replaced:\n  ${inTheWay.join('\n  ')}`);

const problems = [];
const music = Object.fromEntries([...CALM, ...FIGHTS, ...Object.values(PLACES)].map(({ file }) => [file, readFileSync(new URL(`../../music/${file}`, import.meta.url), 'base64')]));
const script = await pageScript(`import { catalogue } from './soundcatalogue.js'; import { install } from './soundlibrarypage.js'; install(catalogue(), ${JSON.stringify(music)});`);
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const work = mkdtempSync(join(tmpdir(), 'soundlibrary-'));
try {
  const page = await watched(browser, problems);
  await page.addScriptTag({ content: script });
  let loudest = 0;
  for (let i = 0; i < entries.length; i++) {
    const { peak } = await page.evaluate((n) => soundLibrary.render(n), i);
    if (peak < 1e-3) problems.push(`${files[i]}: silent`);
    loudest = Math.max(loudest, peak);
  }
  if (problems.length) throw new Error(problems.join('\n'));
  const gain = 10 ** (PEAK / 20) / loudest;
  // Everything is made before the folder is touched.
  const made = [];
  for (let i = 0; i < entries.length; i++) {
    const wav = join(work, `${i}.wav`);
    writeFileSync(wav, Buffer.from(await page.evaluate(([n, g]) => soundLibrary.wav(n, g), [i, gain]), 'base64'));
    if (ext === 'm4a') {
      const out = join(work, `${i}.m4a`), encoded = spawnSync('ffmpeg', ['-v', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '192k', out], { encoding: 'utf8' });
      if (encoded.status !== 0) throw new Error(`${files[i]}: ffmpeg: ${encoded.stderr}`);
      made.push(out);
    } else made.push(wav);
  }
  mkdirSync(folder, { recursive: true });
  writeFileSync(manifest, JSON.stringify([...new Set([...old, ...files, LIST])], null, 1)); // if cut short, all of it is still known as ours
  for (const gone of old.filter((f) => f !== LIST && !files.includes(f))) {
    rmSync(join(folder, gone), { force: true });
    const dir = dirname(join(folder, gone));
    if (dir !== folder && existsSync(dir) && !readdirSync(dir).length) rmdirSync(dir);
  }
  files.forEach((f, i) => {
    mkdirSync(dirname(join(folder, f)), { recursive: true });
    writeFileSync(join(folder, f), readFileSync(made[i]));
  });
  const rows = entries.map((e) => `| ${e.folder} | ${e.name}.${ext} | ${e.when} |`);
  writeFileSync(join(folder, LIST), `# List of sounds\n\nEvery sound of Starwake, as loud beside each other as the game plays them close to you.\n\n| Folder | File | When you hear it |\n|---|---|---|\n${rows.join('\n')}\n`);
  writeFileSync(manifest, JSON.stringify([...files, LIST], null, 1));
  console.log(`${files.length} .${ext} files in ${new Set(entries.map((e) => e.folder)).size} folders in ${folder}, all turned ${(20 * Math.log10(gain)).toFixed(1)} dB`);
  if (problems.length) throw new Error(problems.join('\n'));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
  await browser.close();
}
