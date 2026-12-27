// The store's pictures: node docs/mockups/base-store/draw.mjs <out folder> [--game <checkout>]
// Opens the built game of <checkout> (this one by default; it needs `npm run build` first) on a base with some of everything, and lays the store's
// panel over the Cairn tab: each state at 1600x900 and 1280x720, today's screen too, and `store.jpg`, the owner's sheet.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const args = process.argv.slice(2), out = resolve(args[0]), here = import.meta.dirname, game = resolve(args.includes('--game') ? args[args.indexOf('--game') + 1] : join(here, '../../..'));
const { openPage, toDock } = await import(pathToFileURL(join(game, 'tests/tools/gamepage.mjs')));
mkdirSync(out, { recursive: true });
const { outputFiles: [{ text }] } = await build({
  entryPoints: [join(here, 'page.js')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error', nodePaths: [join(here, '../../../node_modules')],
  plugins: [{ name: 'game', setup(b) { b.onResolve({ filter: /^game\// }, (a) => ({ path: join(game, 'src', a.path.slice(5)) })); } }],
});
/** The base of the pictures: Homes and Hangar at II, the wall up, a place on it free, and nine defences. */
const BASE = () => {
  const p = starwake.progress, g = (id, level = 1) => ({ id, level }), b = p.base;
  p.credits = 8400;
  Object.assign(b, { lots: { l1: g('radar', 2), l3: g('workshop'), l5: g('hangar', 2), l6: g('power'), l8: g('homes', 2) }, walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: n % 3 ? 1 : 2 }])),
    spots: { s1: g('flak'), s3: g('flak'), w2: g('fieldgun', 2), w3: g('beamtower'), w5: g('beamtower', 2), w7: g('fieldgun'), i4: g('mortar'), i7: g('battery', 2), o3: g('popup') },
    ships: Array.from({ length: 8 }, () => ({ ship: 'wayfarer', level: 1 })) });
};
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  for (const size of [[1600, 900], [1280, 720]]) {
    const tab = await openPage(browser, join(game, 'dist/starwake.html'), { size, ratio: size[0] === 1600 ? 1.5 : 1 });
    tab.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
    await tab.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (r) => r.continue());
    await tab.addStyleTag({ url: 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap' });
    await toDock(tab);
    await tab.waitForTimeout(700); await tab.evaluate(BASE); await tab.click('.dock-tab[data-tab="cairn"]'); await tab.evaluate(() => document.fonts.ready);
    const shot = async (name) => { await tab.waitForTimeout(150); await tab.screenshot({ path: join(out, `${name}-${size[0]}.png`) }); };
    await tab.evaluate(() => { const b = document.querySelector('.bm-at[data-at="w6"]'); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); });
    await shot('today');
    await tab.addStyleTag({ content: readFileSync(join(here, 'store.css'), 'utf8') }); await tab.addScriptTag({ content: text });
    for (const which of ['open', 'slot', 'hold', 'ships']) { await tab.evaluate((w) => store(w), which); await shot(which); }
    await tab.context().close();
  }
  // the owner's sheet: two whole, two of their panel's side alone
  const W = 1400, CUT = { x: 211, y: 72, w: 1178, h: 686 }, HALF = { ...CUT, x: 799, w: 590 }, png = (n) => readFileSync(join(out, `${n}-1600.png`)).toString('base64');
  const cells = [['1. A free place on the wall picked: what you have in store for it, then what is sold', 'slot', CUT, 0, W], ['2. A gun from the store picked up: its places are lit', 'hold', CUT, 0, W], ['3. Who flies, and in what order', 'ships', HALF, 0, W / 2 - 8], ['4. Today: the same place on the wall', 'today', HALF, W / 2 + 8, W / 2 - 8]];
  const page = await browser.newPage(), url = await page.evaluate(async ([cells, W]) => {
    const LABEL = 50, at = []; let y = 0;
    for (const [, , c, x, w] of cells) { if (x === 0) y = at.length ? at.at(-1).y + at.at(-1).h : 0; at.push({ x, y: y + LABEL, w, h: Math.round((w * c.h) / c.w) }); }
    const c = Object.assign(document.createElement('canvas'), { width: W, height: at.at(-1).y + at.at(-1).h }), g = c.getContext('2d');
    g.fillStyle = '#10141c'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '600 27px system-ui'; g.textBaseline = 'middle'; g.imageSmoothingQuality = 'high';
    for (const [i, [label, , cut, , , data]] of cells.entries()) { const b = at[i], m = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), k = m.width / 1600; g.fillText(label, b.x + 8, b.y - LABEL / 2 + 1); g.drawImage(m, cut.x * k, cut.y * k, cut.w * k, cut.h * k, b.x, b.y, b.w, b.h); }
    return c.toDataURL('image/jpeg', 0.88);
  }, [cells.map((c) => [...c, png(c[1])]), W]);
  writeFileSync(join(out, 'store.jpg'), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
} finally { await browser.close(); }
