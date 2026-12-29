// The rogues' littered space and the Breaking Shore, drawn on the GPU by the game's own renderer:
//   node docs/mockups/rogue-space/run.mjs <out folder> sheets [breaking-shore|rogue-space]     the two sheets
//   ... <out folder> try '<shot>' ...           pictures by themselves (main.js `shot`), named 1.jpg and on
//   ... <out folder> stills 0.5,3,8 ...         moments of the film on one sheet
//   ... <out folder> film [from to]             its frames (from, to: seconds) as a silent piece
//   ... <out folder> sound                      its sound, sound.wav
//   ... <out folder> clear                      where the film's way runs into something
//   ... <out folder> cost <file>                the GPU's milliseconds: { name: [shot, change] } (main.js `cost`)
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { reel } from '../../../scripts/film/encode.mjs';
import { OFFLINE } from '../../../scripts/film/sound.mjs';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { SECONDS } from './flight.js';
import { SHEETS } from './sheets.mjs';

const here = (n) => fileURLToPath(new URL(n, import.meta.url)), [out, what, ...rest] = process.argv.slice(2), bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
mkdirSync(out, { recursive: true });
const { outputFiles } = await build({ entryPoints: [here('main.js')], bundle: true, write: false, format: 'iife', legalComments: 'none', logLevel: 'error' }), file = join(tmpdir(), `rogue-space-${process.pid}.html`);
writeFileSync(file, readFileSync(here('page.html'), 'utf8').replace('/*SCRIPT*/', () => outputFiles[0].text.replaceAll('</script', '<\\/script')));
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) }), stop = setTimeout(() => browser.close(), 1500000), cost = what === 'cost';
try {
  const page = await browser.newPage({ viewport: cost ? { width: 1728, height: 1000 } : { width: 1280, height: 720 }, deviceScaleFactor: cost ? 2 : 1.5 });
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => console.log(e.stack.slice(0, 1500)));
  if (what === 'sound') await page.addInitScript(OFFLINE(SECONDS));
  await page.goto(`file://${encodeURI(file)}`);
  if (what === 'try') for (const [i, j] of rest.entries()) { const { url, ...o } = await page.evaluate(`stage.shot(${j})`); writeFileSync(join(out, `${i + 1}.jpg`), bytes(url)); console.log(i + 1, JSON.stringify(o)); }
  else if (what === 'clear') console.log(await page.evaluate(() => stage.clear()));
  else if (cost) for (const [n, o] of Object.entries(await page.evaluate(`stage.cost(${readFileSync(rest[0], 'utf8')})`))) console.log(n.padEnd(28), JSON.stringify(o));
  else if (what === 'stills') {
    const ts = rest[0].split(',').map(Number);
    for (const [i, t] of ts.entries()) writeFileSync(join(out, `still-${String(i).padStart(2, '0')}.jpg`), bytes(await page.evaluate((n) => stage.film(n), Math.round(t * 60))));
    spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-start_number', '0', '-i', join(out, 'still-%02d.jpg'), '-frames:v', '1', '-vf', `scale=800:-2,tile=2x${Math.ceil(ts.length / 2)}`, '-q:v', '3', join(out, 'stills.jpg')], { stdio: 'inherit' });
    for (const i of ts.keys()) rmSync(join(out, `still-${String(i).padStart(2, '0')}.jpg`));
  } else if (what === 'film') {
    const [from, to] = [Number(rest[0] ?? 0), Number(rest[1] ?? SECONDS)], film = reel(join(out, `piece-${from}.mp4`), 6000), t0 = Date.now();
    for (let i = from * 60; i < to * 60; i++) await film.frame(bytes(await page.evaluate((n) => stage.film(n), i)));
    await film.end(); console.log(`${from} to ${to}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } else if (what === 'sound') {
    const pcm = Buffer.from(await page.evaluate(() => stage.hear()), 'base64'); writeFileSync(join(out, 'sound.pcm'), pcm);
    spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', join(out, 'sound.pcm'), join(out, 'sound.wav')], { stdio: 'inherit' }); rmSync(join(out, 'sound.pcm'));
  } else for (const [name, { title, rows }] of Object.entries(SHEETS)) {
    if (rest.length && !rest.includes(name)) continue;
    const drawn = [];
    for (const row of rows) { const r = []; for (const [label, o] of row) { const { url, ...o_ } = await page.evaluate((s) => (s.film !== undefined ? { url: stage.film(Math.round(s.film * 60), s) } : stage.shot(s)), o); console.log(label, JSON.stringify(o_)); r.push([label, url]); } drawn.push(r); }
    writeFileSync(join(out, `${name}.jpg`), bytes(await page.evaluate(async ([head, list]) => {
      const W = 1400, GAP = 8, BAR = 46, TOP = 70, c = document.createElement('canvas'), g = c.getContext('2d'), highs = list.map((r) => Math.round((((W - GAP * (r.length - 1)) / r.length) * 9) / 16)); c.width = W; c.height = TOP + highs.reduce((s, h) => s + h + BAR + GAP, 0);
      g.fillStyle = '#10151c'; g.fillRect(0, 0, W, c.height); g.fillStyle = '#f4efe6'; g.font = '700 40px system-ui, sans-serif'; g.fillText(head, 18, 48);
      let y = TOP; for (const [i, r] of list.entries()) { const w = (W - GAP * (r.length - 1)) / r.length; for (const [j, [label, url]] of r.entries()) { const im = new Image(); im.src = url; await im.decode(); const x = j * (w + GAP); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y + BAR, w, highs[i]); g.fillStyle = '#f4efe6'; g.font = '600 27px system-ui, sans-serif'; g.fillText(label, x + 14, y + 33); } y += highs[i] + BAR + GAP; }
      return c.toDataURL('image/jpeg', 0.8);
    }, [title, drawn])));
  }
} finally { clearTimeout(stop); await browser.close(); rmSync(file, { force: true }); }
