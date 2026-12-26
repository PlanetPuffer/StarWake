// Draws the home base's pictures: node docs/mockups/home-look/draw.mjs <out dir> [states] [buildings] [strip] [map] [cost] [<state>:<view> ...]
// (`cost` times the wide view's frame with the base and without; `full:high` draws one state from one view, for a look at it).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { openGame, root } from '../../../tests/tools/gamepage.mjs';

const SIZE = [1400, 648], LABEL = 52, NAMES = { homes: 'Homes', hangar: 'Hangar', power: 'Power station', workshop: 'Workshop', radar: 'Radar station', builders: 'Builders’ yard', gunnery: 'Gunnery school', beacon: 'Beacon', medical: 'Medical bay' };
const [out, ...asked] = process.argv.slice(2), wants = (n) => asked.includes(n) || (!asked.length && n !== 'cost');
mkdirSync(out, { recursive: true }); mkdirSync(join(root, 'dist'), { recursive: true });
const { outputFiles: [{ text }] } = await build({ entryPoints: [join(root, 'docs/mockups/home-look/page.js')], bundle: true, format: 'esm', write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
const file = join(root, 'dist', 'home-look.html');
writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script')));
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const save = (name, url) => writeFileSync(join(out, name), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
try {
  const tab = await openGame(browser, file, { size: SIZE, ratio: 2 });
  tab.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
  tab.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
  await tab.evaluate(() => { starwake.loop.setPaused(true); if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
  let up = null;
  const show = async (key) => { if (up !== key) console.log(key, JSON.stringify(await tab.evaluate((k) => home.show(k), key))); up = key; };
  const look = (view, size = SIZE) => tab.evaluate(([v, s]) => home.look(typeof v === 'string' ? home.views[v] : v, s), [view, size]);
  /** `cells` of [title, picture], `cols` a row, each `w` by `h` under its title, as one picture. */
  const sheet = async (name, cells, cols, [w, h], label = LABEL, font = 34) => save(name, await tab.evaluate(async ([cells, cols, w, h, label, font]) => {
    const c = Object.assign(document.createElement('canvas'), { width: cols * w, height: Math.ceil(cells.length / cols) * (h + label) }), g = c.getContext('2d');
    g.fillStyle = '#10141c'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = `600 ${font}px system-ui`; g.textBaseline = 'middle';
    for (const [i, [title, url]] of cells.entries()) { const x = (i % cols) * w, y = Math.floor(i / cols) * (h + label); g.fillText(title, x + 16, y + label / 2 + 1); g.drawImage(await createImageBitmap(await (await fetch(url)).blob()), x, y + label, w - (cols > 1 ? 4 : 0), h); }
    return c.toDataURL('image/jpeg', 0.9);
  }, [cells, cols, w, h, label, font]));
  for (const pair of asked.filter((a) => a.includes(':'))) { const [key, view] = pair.split(':'); await show(key); save(`${key}-${view}.jpg`, await look(view in (await tab.evaluate(() => home.views)) ? view : await tab.evaluate((n) => home.lotView(n, 3), view))); }
  if (wants('states')) {
    const cells = [];
    for (const key of ['start', 'middle', 'full', 'broken']) { await show(key); cells.push([`${cells.length + 1}. ${await tab.evaluate((k) => home.titles[k], key)}`, await look('wide')]); }
    await sheet('states.jpg', cells, 1, SIZE);
  }
  if (wants('strip')) { await show('full'); save('strip.jpg', await look('strip')); }
  if (wants('cost')) { await show('full'); console.log(JSON.stringify(await tab.evaluate(() => home.cost()))); }
  if (wants('buildings')) { // three across, each a pair: level 1 beside level 3
    const cells = {};
    for (const level of [1, 3]) { await show(`yard${level}`); for (const name of await tab.evaluate(() => home.built)) (cells[name] ??= []).push([level === 1 ? `${NAMES[name]}: level 1` : 'Level 3', await look(await tab.evaluate((n) => home.lotView(...n), [name, level]), [660, 630])]); }
    await sheet('buildings.jpg', Object.values(cells).flat(), 6, [440, 420], 48, 25);
  }
  if (wants('map')) { // the build map: with nothing picked, with a spot picked, and on a phone
    const { outputFiles: [{ text: code }] } = await build({ entryPoints: [join(root, 'docs/mockups/home-look/map.js')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' }), shots = [];
    for (const [w, h, how, k] of [[1728, 1000, {}, 1], [1728, 1000, { picked: true }, 1], [390, 844, { picked: true, phone: true }, 2]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: k });
      page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
      await page.setContent('<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&display=swap" rel="stylesheet"><body></body>');
      await page.addScriptTag({ content: code }); await page.evaluate((o) => base.map(o), how); await page.evaluate(() => document.fonts.ready);
      shots.push(`data:image/png;base64,${(await page.screenshot()).toString('base64')}`); await page.close();
    }
    save('map.jpg', await tab.evaluate(async (shots) => {
      const [a, b, p] = await Promise.all(shots.map(async (u) => createImageBitmap(await (await fetch(u)).blob()))), L = 56, ph = 1200, pw = (ph * p.width) / p.height, c = Object.assign(document.createElement('canvas'), { width: 1728, height: 2000 + ph + 3 * L }), g = c.getContext('2d');
      g.fillStyle = '#2b3140'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '600 32px system-ui'; g.textBaseline = 'middle'; g.imageSmoothingQuality = 'high';
      for (const [i, [t, m]] of [['The build map', a], ['With an empty spot picked', b]].entries()) { g.fillText(t, 20, i * (1000 + L) + L / 2); g.drawImage(m, 0, i * (1000 + L) + L); }
      const y = 2 * (1000 + L); g.fillText('On a phone: the map slides under your finger, the panel is below it', 20, y + L / 2); g.drawImage(p, (1728 - pw) / 2, y + L, pw, ph);
      return c.toDataURL('image/jpeg', 0.9);
    }, shots));
  }
} finally { await browser.close(); }
