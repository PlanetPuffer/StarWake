// The wear trial's pictures: the Dreadnought stood in two builds of the warship stage, under the same light, at three
// distances and along its side.  node docs/mockups/wear-try/draw.mjs <before.html> <after.html> <out dir>
// (build each with gamepage.mjs's stagePage(), one in a checkout of main), then sheet.py <out dir>.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { SKIES, STAGE, openGame, setScene } from '../../../tests/tools/gamepage.mjs';

const [before, after, out] = process.argv.slice(2).map((p) => resolve(p));
const VIEWS = {
  close: { eye: [128, 34, -128], look: [36, -2, -70], fov: 46 },
  fight: { eye: [330, 80, -190], look: [0, 0, -20], fov: 46 },
  far: { eye: [900, 210, -430], look: [0, 0, 0], fov: 40 },
};
const FRAMES = 135; // 4.5 s at 30 a second
mkdirSync(out, { recursive: true });
const save = (name, url) => writeFileSync(join(out, `${name}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
for (const [name, file] of [['before', before], ['after', after]]) {
  const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  try {
    const tab = await openGame(browser, file, { size: [1200, 750], ratio: 2 });
    await setScene(tab, STAGE(SKIES.blue, 1.0));
    await tab.evaluate(() => { warships.put('dreadnought'); warships.hold([900, 900, 900], [0, 900, 1900], 30); });
    for (const [view, from] of Object.entries(VIEWS)) save(`${view}-${name}`, await tab.evaluate((v) => warships.snap(v), from));
    for (let f = 0; f < FRAMES; f++) {
      const t = f / (FRAMES - 1), z = -190 + 340 * t;
      save(`film-${name}-${String(f).padStart(3, '0')}`, await tab.evaluate((v) => warships.snap(v), { eye: [132 - 20 * Math.sin(Math.PI * t), 36, z - 40], look: [30, 0, z + 10], fov: 48 }));
    }
    console.log(name);
  } finally {
    await browser.close();
  }
}
