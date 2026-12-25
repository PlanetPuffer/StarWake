// The wear trial's pictures, on the warship stage: the Dreadnought in three builds under the same light at three
// distances, ten seconds along its side to its engines, a slow pass to measure shimmer by, and a cruiser of each side
// as it is and worn.  node docs/mockups/wear-try/draw.mjs <before.html> <first.html> <second.html> <out dir>
// (each built with gamepage.mjs's stagePage()), then sheet.py <out dir>.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { SKIES, STAGE, openGame, setScene } from '../../../tests/tools/gamepage.mjs';

const [before, first, second, out] = process.argv.slice(2).map((p) => resolve(p));
const VIEWS = {
  close: { eye: [128, 34, -128], look: [36, -2, -70], fov: 46 },
  fight: { eye: [330, 80, -190], look: [0, 0, -20], fov: 46 },
  far: { eye: [900, 210, -430], look: [0, 0, 0], fov: 40 },
};
/** The ten seconds: where the eye is and what it looks at, at points along the way. */
const PATH = [[[150, 40, -250], [30, 0, -175]], [[128, 34, -110], [34, 0, -50]], [[126, 34, 40], [34, 0, 90]], [[118, 30, 175], [30, 0, 165]], [[95, 36, 300], [15, 0, 190]], [[35, 30, 330], [4, 0, 195]]];
const spline = (i, t) => [0, 1, 2].map((k) => { // Catmull and Rom's, through PATH
  const n = PATH.length - 1, s = Math.min(n - 1, Math.floor(t * n)), u = t * n - s, [a, b, c, d] = [s - 1, s, s + 1, s + 2].map((j) => PATH[Math.max(0, Math.min(n, j))][i][k]);
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
});
const CRUISER = { close: { eye: [150, 55, -90], look: [20, 0, -20], fov: 46 }, fight: { eye: [330, 100, -250], look: [0, 0, 0], fov: 46 } };

mkdirSync(out, { recursive: true });
const save = (name, url) => writeFileSync(join(out, `${name}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
for (const [name, file] of [['before', before], ['first', first], ['second', second]]) {
  const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  try {
    const tab = await openGame(browser, file, { size: [1200, 750], ratio: 2 });
    await setScene(tab, STAGE(SKIES.blue, 1.0));
    const snap = async (file, from) => save(file, await tab.evaluate((v) => warships.snap(v), from));
    await tab.evaluate(() => { warships.put('dreadnought'); warships.hold([900, 900, 900], [0, 900, 1900], 30); });
    for (const [view, from] of Object.entries(VIEWS)) await snap(`${view}-${name}`, from);
    // A slow pass: the eye creeps, so that whatever flickers from frame to frame is the hull's marks and not the way it moves.
    for (let f = 0; f < 24; f++) await snap(`slow-${name}-${String(f).padStart(2, '0')}`, { eye: [330, 80, -190 + 0.35 * f], look: [0, 0, -20 + 0.35 * f], fov: 46 });
    if (name === 'second') {
      for (let f = 0; f < 300; f++) await snap(`film-${String(f).padStart(3, '0')}`, { eye: spline(0, f / 299), look: spline(1, f / 299), fov: 48 });
      for (const ship of ['bombard', 'vigil']) for (const worn of [0, 1]) {
        await tab.evaluate(([s, w]) => warships.cruiser(s, w), [ship, worn]);
        for (const [view, from] of Object.entries(CRUISER)) await snap(`${ship}-${view}-${worn}`, from);
      }
    }
    console.log(name);
  } finally {
    await browser.close();
  }
}
