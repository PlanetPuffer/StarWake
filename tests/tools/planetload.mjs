// How long a planet takes to load, in two builds side by side:
//
//   node tests/tools/planetload.mjs <before.html> <after.html> [--biomes rocky,ice] [--seeds 8] [--gas]
//
// Each file is a build (dist/starwake.html; make the other with `npm run build` in its own checkout). Both games land on
// the same planets in turn on the real GPU, and a landing is timed from the key to its first frame drawn. A line for each
// pair of landmarks met: how many planets, the median milliseconds in each build, and the median and the most the second
// takes over the first. `--gas`: the first build's ocean beside the second's gas giant (which only a debug key reaches). Other programs move the times, so read the medians. For a change to what a planet is made of.
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SECTOR, openGame } from './gamepage.mjs';

const args = process.argv.slice(2), files = args.slice(0, 2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
if (files.length < 2 || files.some((f) => f.startsWith('--'))) throw new Error('node tests/tools/planetload.mjs <before.html> <after.html> [--biomes a,b] [--seeds n]');
const gas = args.includes('--gas'), biomes = gas ? ['ocean'] : option('--biomes', 'rocky,ice,desert,lava,ocean,city,alien').split(','), seeds = Number(option('--seeds', '8'));

/** Down to `biome` in the sector of `seed`: its landmark and the milliseconds of the landing itself. */
const land = (tab, biome, seed) => tab.evaluate(([biome, seed, sector]) => {
  const { gfx } = starwake, gl = gfx.renderer.getContext(), pixel = new Uint8Array(4);
  const drawn = () => { gfx.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  if (!starwake.jumpToSector(sector, { twist: null, battle: null, capital: null, sectorSeed: seed })) throw new Error('no sector');
  const codes = biome === 'gas' ? ['Tab', 'Enter'] : ['KeyL']; // over the gas giant, or the next biome
  for (let k = 0; k < 14; k++) {
    drawn();
    const t = performance.now();
    for (const type of ['keydown', 'keyup']) for (const code of type === 'keyup' ? codes.toReversed() : codes) window.dispatchEvent(new KeyboardEvent(type, { code }));
    starwake.advance(1 / 60);
    drawn();
    if (starwake.sim.terrain?.plan.biome === biome) return { landmark: starwake.sim.landmark?.kind ?? 'none', ms: performance.now() - t };
  }
  throw new Error(`no ${biome} surface`);
}, [biome, seed, SECTOR]);

const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  const tabs = [];
  for (const file of files) tabs.push(await openGame(browser, file, { size: [1728, 1000], ratio: 2 }));
  for (const biome of biomes) {
    const met = new Map();
    const second = gas ? 'gas' : biome;
    for (const [i, tab] of tabs.entries()) await land(tab, i ? second : biome, 1); // the first of a kind compiles its shaders
    for (let i = 1; i <= seeds; i++) {
      const [a, b] = [await land(tabs[0], biome, i * 7919), await land(tabs[1], second, i * 7919)], pair = `${a.landmark} / ${b.landmark}`;
      met.set(pair, [...(met.get(pair) ?? []), [a.ms, b.ms]]);
    }
    for (const [pair, times] of met) {
      const more = times.map(([a, b]) => b - a);
      console.log(`${biome.padEnd(8)}${pair.padEnd(24)}${String(times.length).padStart(3)}  ${[0, 1].map((i) => median(times.map((t) => t[i])).toFixed(0)).join(' / ')} ms, ${median(more).toFixed(0)} more, ${Math.max(...more).toFixed(0)} at most`);
    }
  }
} finally {
  await browser.close();
}
