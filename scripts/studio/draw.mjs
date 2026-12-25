// The studio: a design's sheets and films, drawn by the game's own renderer in its own sky, light and ground, with the
// drawing check (check.js) run on every model and printed. A design needs only its models and a short list of scenes
// (docs/drawing.md).
//
//   node scripts/studio/draw.mjs <design.js> <out dir> [name ...] [--before <design.js>] [--no-films] [--no-tones]
//
// `<design.js>` exports `MODELS` (check.js says what a model is) and, if there are any, `FILMS` (stage.js `frame`). A
// sheet a model: the six standard views, then one for each of its `poses` ({ 'label': state }). If the design exports
// `CONTACT` (a title), one sheet more: every model and each of its poses, side by side. `--before`: an older
// design module whose models of the same names are set beside the new ones. `name`: only the sheets and films so named.
// Films need ffmpeg.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkModel, report } from './check.js';
import { flicker } from './flicker.js';
import { openStudio } from './open.mjs';
import { toneLine, tonesIn } from './tones.mjs';

const args = process.argv.slice(2), rest = [];
let before = null, films = true, tones = true;
while (args.length) {
  const a = args.shift();
  if (a === '--before') before = resolve(args.shift());
  else if (a === '--no-films') films = false;
  else if (a === '--no-tones') tones = false;
  else rest.push(a);
}
const [file, out, ...only] = rest;
if (!out) throw new Error('node scripts/studio/draw.mjs <design.js> <out dir> [name ...] [--before <design.js>] [--no-films] [--no-tones]');
const design = await import(pathToFileURL(resolve(file)).href), old = before ? (await import(pathToFileURL(before).href)).MODELS : [];
const wanted = (name) => !only.length || only.some((o) => name.startsWith(o));
const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const models = design.MODELS.filter((m) => wanted(m.name)), made = design.FILMS?.filter((f) => films && (wanted(f.name) || wanted(f.model))) ?? [];
mkdirSync(out, { recursive: true });

const checks = new Map(models.map((m) => { const result = checkModel(m); console.log(report(result)); return [m.name, result]; }));

const started = Date.now(), studio = await openStudio(file, { before }), { tab, close } = studio;
// Where the stage is now: a sky's name in space, or a planet's biome.
let stage = null;
const biomeOf = (m) => (m.ground === undefined ? null : m.biome ?? 'rocky');
/** The stage in space under `sky`, or on a planet of `biome`, at a spot clear for model `name`. */
const standOn = async (biome, name, sky = 'rose') => {
  const next = biome ?? sky;
  if (next !== stage) { if (biome) await studio.ground(biome); else await studio.sky(sky, 0.9); stage = next; }
  if (biome) await tab.evaluate((name) => studio.land(name), name);
};
try {
  // The lightness rule is the space designs'; what stands on a planet is read against its ground (tests/tools/groundlit.mjs).
  const flying = models.filter((m) => m.ground === undefined);
  const read = tones && flying.length ? await tonesIn(studio, flying) : [];
  for (const t of read) console.log(toneLine(t));
  for (const m of models) {
    const t = Date.now(), was = old.find((o) => o.name === m.name), both = was ? [[`${m.name} (before)`, 'Before: '], [m.name, 'After: ']] : [[m.name, '']];
    await standOn(biomeOf(m), m.name);
    const views = await tab.evaluate(() => studio.views);
    const scenes = [...views.map((view) => ({ view, label: view })), ...Object.entries(m.poses ?? {}).map(([label, state]) => ({ view: 'Front quarter', label, state }))];
    const cells = [];
    // Before and after stand side by side.
    for (const { view, label, state } of scenes) for (const [name, when] of both) {
      cells.push({ label: `${when}${label}`, url: await tab.evaluate(([name, view, state, alike]) => studio.shot(name, view, state, alike), [name, view, state, both.map(([n]) => n)]) });
    }
    const count = await tab.evaluate((name) => studio.counts(name), m.name), tone = read.find((r) => r.name === m.name), found = checks.get(m.name).findings.length;
    const lines = [m.title ?? m.name, `${count.triangles} triangles, ${count.draws} draw${count.draws === 1 ? '' : 's'}. Drawing check: ${found ? `${found} to look at` : 'clean'}`];
    if (tone) lines.push(`Lightness (half over): ${tone.half.rose} rose, ${tone.half.blue} blue, ${tone.half.dark} dark${tone.dim.length ? ' (too dark)' : ''}`);
    const path = join(out, `${m.name.replaceAll(' ', '-')}.jpg`);
    writeFileSync(path, bytes(await tab.evaluate(([lines, cells]) => studio.sheet(lines, cells), [lines, cells])));
    console.log(`${path}: ${count.triangles} triangles, ${count.draws} draw${count.draws === 1 ? '' : 's'}, ${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
  if (design.CONTACT && !only.length) {
    const cells = [];
    for (const m of models) {
      await standOn(biomeOf(m), m.name);
      for (const [label, state] of [['', undefined], ...Object.entries(m.poses ?? {})]) {
        cells.push({ label: label ? `${m.name}: ${label.toLowerCase()}` : m.name, url: await tab.evaluate(([name, state, view]) => studio.shot(name, view, state, [name]), [m.name, state, m.view ?? 'Front quarter']) });
      }
    }
    const path = join(out, 'contact.jpg');
    writeFileSync(path, bytes(await tab.evaluate(([lines, cells]) => studio.sheet(lines, cells), [[design.CONTACT], cells])));
    console.log(path);
  }
  await tab.setViewportSize({ width: 1280, height: 720 });
  await tab.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); ok(); })));
  for (const film of made) {
    // A film of what stands on a planet is on one, unless it names a sky.
    const model = design.MODELS.find((m) => m.name === film.model);
    await standOn(film.biome ?? (film.sky ? null : biomeOf(model)), film.model, film.sky);
    const RATE = 30, path = join(out, `${film.name.replaceAll(' ', '-')}.mp4`), light = [];
    const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => { encoder.on('error', no); encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())); });
    for (let n = 0; n < film.seconds * RATE; n++) {
      const got = await tab.evaluate(([name, n, rate]) => studio.frame(name, n, rate), [film.name, n, RATE]);
      light.push(got.light);
      if (!encoder.stdin.write(bytes(got.url))) await new Promise((ok) => encoder.stdin.once('drain', ok));
    }
    encoder.stdin.end();
    await done;
    const f = flicker(light, RATE);
    console.log(`${path}: brightest ${f.brightest.toFixed(0)} of 100, greatest jump between frames ${f.jump.toFixed(1)}, ${f.flashes} flashes in its worst second (the worst of 48 parts of the screen)`);
  }
} finally { await close(); }
console.log(`drawn in ${((Date.now() - started) / 1000).toFixed(0)} s`);
