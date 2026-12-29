// A capital ship stood alone in the real game on the GPU, nothing before it, for a change to its hull, its paint or its light:
//   node tests/tools/capitallook.mjs <out dir> [views] [tones] [--of bastion,meridian] [--shots side,shade] [--levels '{"bays":3}']
// `views`: a picture from each place in VIEWS (`--shots` some of them), at rest, `--levels` improved to (what flies round it is not
// out). `tones`: how light its own pixels read (L*) from its lit flank, from ahead and from its shaded side, under three
// skies, as warshiplook.mjs `tones` reads a boss, for the two to be compared. Both with none named.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SKIES, STAGE, openGame, setScene, stagePage } from './gamepage.mjs';

const { values: o, positionals: [out, ...asked] } = parseArgs({ allowPositionals: true, options: { of: { type: 'string', default: 'bastion' }, shots: { type: 'string' }, levels: { type: 'string', default: '{}' } } });
if (!out) throw new Error('node tests/tools/capitallook.mjs <out dir> [views] [tones] [--of bastion,meridian] [--shots side,shade] [--levels {}]');
const want = (name) => asked.length === 0 || asked.includes(name);
mkdirSync(out, { recursive: true });

/** Each picture: how far round from its bow the star is, and where it is seen from. */
const VIEWS = {
  front: [0.9, { eye: [620, 330, -900], look: [0, 0, -40], fov: 42 }],
  side: [1.2, { eye: [1250, 90, 0], look: [0, 30, 0], fov: 42 }],
  behind: [2.3, { eye: [620, 240, 900], look: [0, 10, 60], fov: 42 }],
  below: [1.3, { eye: [760, -520, 420], look: [0, 0, 0], fov: 42 }],
  bay: [1.2, { eye: [330, 30, -230], look: [120, -20, -160], fov: 50 }],
  cleft: [1.2, { eye: [330, 190, -20], look: [0, 50, 0], fov: 50 }],
  mouth: [0.9, { eye: [230, 40, -600], look: [0, -30, -330], fov: 42 }],
  stern: [2.3, { eye: [330, 120, 560], look: [90, 0, 330], fov: 42 }],
  back: [1.2, { eye: [120, 260, -230], look: [0, 130, -60], fov: 42 }],
  shade: [-1.9, { eye: [1100, 120, -420], look: [0, 30, 0], fov: 42 }],
};
const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, await stagePage(), { size: [1280, 720], ratio: 1 });
  const stage = async (design, sky, bearing, levels = {}) => {
    await setScene(tab, STAGE(SKIES[sky], bearing));
    await tab.evaluate(([design, levels]) => { warships.capital(design, levels); warships.hold([0, 3000, 0], [0, 4000, 0], 30); }, [design, levels]);
  };
  for (const design of o.of.split(',')) {
    if (want('views')) for (const name of o.shots?.split(',') ?? Object.keys(VIEWS)) {
      const [bearing, from] = VIEWS[name];
      await stage(design, 'rose', bearing, JSON.parse(o.levels));
      writeFileSync(join(out, `${design}-${name}.jpg`), bytes(await tab.evaluate((v) => warships.snap(v), from)));
    }
    if (want('tones')) for (const name of ['front', 'side', 'shade']) for (const sky of ['rose', 'blue', 'dark']) {
      const [bearing, from] = VIEWS[name];
      await stage(design, sky, bearing);
      const all = await tab.evaluate(async (from) => {
        const w = warships, read = async (url) => { const b = await createImageBitmap(await (await fetch(url)).blob()), g = new OffscreenCanvas(b.width, b.height).getContext('2d'); g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height).data; };
        const hull = starwake.gfx.scene.getObjectByName('capital').getObjectByName('hull'), own = hull.material;
        const full = await read(w.snap(from));
        hull.material = new w.THREE.MeshBasicMaterial({ color: 0x00a000, toneMapped: false, fog: false }); // cut out by drawing it green
        const cut = await read(w.snap(from)), found = [], linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        hull.material = own;
        for (let k = 0; k < full.length; k += 4 * 5) {
          if (cut[k + 1] < 140 || cut[k + 1] - Math.max(cut[k], cut[k + 2]) < 100) continue;
          const y = 0.2126 * linear(full[k] / 255) + 0.7152 * linear(full[k + 1] / 255) + 0.0722 * linear(full[k + 2] / 255);
          found.push(y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);
        }
        return found.sort((a, b) => a - b);
      }, from);
      console.log(`${design} ${name.padEnd(6)} ${sky.padEnd(5)} half over L* ${all[all.length >> 1]?.toFixed(0)}, nine in ten over ${all[Math.floor(all.length * 0.1)]?.toFixed(0)}, black (under 10) ${((100 * all.filter((v) => v < 10).length) / all.length).toFixed(0)}%  (${all.length} pixels)`);
    }
  }
} finally {
  await browser.close();
}
