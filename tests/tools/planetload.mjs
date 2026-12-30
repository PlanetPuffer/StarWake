// How long a planet takes to load, in two builds side by side:
//
//   node tests/tools/planetload.mjs <before.html> <after.html> [--biomes rocky,ice] [--seeds 8] [--each] [--gas|--forest|--shore]
//
// Each file is a build (dist/starwake.html; make the other with `npm run build` in its own checkout). Both games land on
// the same planets in turn on the real GPU, and a landing is timed from the key to its first frame drawn. A line for each
// pair of landmarks met: how many planets, the median milliseconds in each build, and the median and the most the second
// takes over the first. `--gas`: the first build's ocean beside the second's gas giant (which only a debug key reaches); `--forest`: its rocky world beside the second's
// forest, which the same key brings; `--shore`: its ocean beside the second's rogues' shore. Other programs move the times, so read the medians. For a change to what a planet is made of.
//
// --each: every planet by itself instead, landed on four times in each build, the builds taking turns to go first. A line
// a planet (its number and landmark): the four times in the first build | in the second, the best of each, and the best
// second less the best first. For finding which planets got slower; the best is what the machine's other work moves least.
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SECTOR, openGame } from './gamepage.mjs';

const args = process.argv.slice(2), files = args.slice(0, 2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
if (files.length < 2 || files.some((f) => f.startsWith('--'))) throw new Error('node tests/tools/planetload.mjs <before.html> <after.html> [--biomes a,b] [--seeds n] [--each] [--gas|--forest|--shore]');
const each = args.includes('--each'), beside = args.includes('--gas') ? ['ocean', 'gas'] : args.includes('--forest') ? ['rocky', 'forest'] : args.includes('--shore') ? ['ocean', 'shore'] : null, biomes = beside ? [beside[0]] : option('--biomes', 'rocky,ice,desert,lava,ocean,city,alien').split(','), seeds = Number(option('--seeds', '8'));

/** Down to `biome` in the sector of `seed`: its landmark and the milliseconds of the landing itself. */
const land = (tab, biome, seed) => tab.evaluate(([biome, seed, sector]) => {
  const { gfx } = starwake, gl = gfx.renderer.getContext(), pixel = new Uint8Array(4);
  const drawn = () => { gfx.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  if (!starwake.jumpToSector(sector, { twist: null, battle: null, capital: null, sectorSeed: seed })) throw new Error('no sector');
  const codes = biome === 'gas' ? ['Tab', 'Enter'] : ['KeyL']; // over the gas giant, or the next biome
  for (let k = 0; k < 14; k++) {
    drawn();
    const t = performance.now();
    if (biome === 'shore') starwake.rogueSpace(seed, { leg: 'surface' });
    else for (const type of ['keydown', 'keyup']) for (const code of type === 'keyup' ? codes.toReversed() : codes) window.dispatchEvent(new KeyboardEvent(type, { code }));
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
    const kinds = beside ?? [biome, biome];
    for (const [n, tab] of tabs.entries()) await land(tab, kinds[n], 1); // the first of a kind compiles its shaders
    if (each) {
      const planets = new Map();
      for (let turn = 0; turn < 4; turn++) {
        for (let i = 1; i <= seeds; i++) {
          const found = [];
          for (const n of turn % 2 ? [1, 0] : [0, 1]) found[n] = await land(tabs[n], kinds[n], i * 7919);
          const planet = `${i} ${found[0].landmark}`;
          if (!planets.has(planet)) planets.set(planet, [[], []]);
          found.forEach(({ ms }, n) => planets.get(planet)[n].push(Math.round(ms)));
        }
      }
      for (const [planet, [a, b]] of planets) console.log(`${biome.padEnd(8)}${planet.padEnd(16)}${a.join(' ').padEnd(20)}| ${b.join(' ').padEnd(20)}best ${Math.min(...a)} / ${Math.min(...b)} ms, ${Math.min(...b) - Math.min(...a)} more`);
      continue;
    }
    const met = new Map();
    for (let i = 1; i <= seeds; i++) {
      const [a, b] = [await land(tabs[0], kinds[0], i * 7919), await land(tabs[1], kinds[1], i * 7919)], pair = `${a.landmark} / ${b.landmark}`;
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
