// node tests/tools/mapfit.mjs [WxH ...] [--five] [--runs 60] : how a route's choices and the way you came fit on the war map
// (src/ui/mapplaces.js, warmap.js), in headless Chrome with the game's fonts, over runs of 12 warps of the game's own route
// cards (tests/warmapkit.js), for the four kinds of pilot and the line at the middle and near both ends. A line each: how
// many warps in 100 have their pictures at full size and the smallest, how many have two choices over each other or fell to
// two by two, the milliseconds a warp's placing takes (mean, and the worst: the least of three goes, so that what else runs
// does not count), how many of the last three sectors show (and in how many warps in 100 all three do), and how far a dot was
// moved to stay clear, of the map's width. --five: a fifth thing to pick, in open space. A size takes about half a minute.
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';

const args = process.argv.slice(2), five = args.includes('--five'), runs = args.includes('--runs') ? Number(args[args.indexOf('--runs') + 1]) : 60;
const sizes = args.filter((a) => /^\d+x\d+$/.test(a));
const PAGE = `
import { SHOWN, dotsOf, homesOn, meets, wayOver } from '../../src/ui/mapplaces.js';
import { choose, textWidth } from '../../src/ui/warmap.js';
import { card, flown } from '../warmapkit.js';
window.measure = ({ side, line, w, h, runs, five }) => {
  const out = { warps: 0, full: 0, least: 1, over: 0, ms: 0, worst: 0, late: 0, dots: 0, all: 0, far: 0 }, more = five ? [card({ territory: { kind: 'open', sides: ['rogue'] }, planet: true, biome: 'ocean' })] : [];
  for (let seed = 1; seed <= runs; seed++) for (const v of flown({ seed, side, line, w, h, extra: seed % 2, more, long: textWidth })) {
    const { placed, L } = v, small = placed[0].small, way = wayOver(v.trail, L, v.near === 'compact' ? 1 : -1);
    let { ms } = v;
    for (let i = 0; i < 2; i++) { const at = performance.now(); choose(v.cards, L, v, textWidth); ms = Math.min(ms, performance.now() - at); }
    out.warps += 1; out.full += small === 1; out.least = Math.min(out.least, small); out.ms += ms; out.worst = Math.max(out.worst, ms);
    out.over += placed.some((a, i) => placed.slice(0, i).some((b) => meets(a, b)));
    if (way.length < SHOWN + 2) continue;
    const { dots } = dotsOf(way, placed, L, Object.values(homesOn(L, side)));
    out.late += 1; out.dots += dots.length; out.all += dots.length === SHOWN;
    for (const d of dots) out.far = Math.max(out.far, Math.hypot(d.x - way[d.n].x, d.y - way[d.n].y) / w);
  }
  return out;
};`;
const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: import.meta.dirname }, bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs() });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
  await page.setContent('<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600&family=IBM+Plex+Mono:wght@500&display=swap" rel="stylesheet"><style>:root { --font-display: "Chakra Petch", sans-serif; --font-mono: "IBM Plex Mono", monospace; }</style><body></body>');
  await page.addScriptTag({ content: text });
  const fonts = await page.evaluate(() => Promise.all(['600 22px "Chakra Petch"', '500 15px "IBM Plex Mono"'].map((f) => document.fonts.load(f))).then((f) => f.every((x) => x.length > 0)));
  if (!fonts) console.log('the fonts did not come: measured with the ones to hand');
  for (const [w, h] of (sizes.length ? sizes : ['960x540', '560x360', '343x457']).map((s) => s.split('x').map(Number))) for (const side of ['compact', 'hegemony', 'bloom', null]) for (const line of [0, 95, -95]) {
    const { warps, full, least, over, ms, worst, late, dots, all, far } = await page.evaluate((v) => window.measure(v), { side, line, w, h, runs, five });
    console.log(`${w}x${h} ${side ?? 'none'} ${line}: ${Math.round((100 * full) / warps)}% of ${warps} full size, least ${least}, over each other ${over}, ${(ms / warps).toFixed(1)} ms (worst ${worst.toFixed(1)}), ${(dots / late).toFixed(2)} of 3 dots, all three in ${((100 * all) / late).toFixed(1)}% of ${late}, moved ${far.toFixed(2)} at most`);
  }
} finally { await browser.close(); }
