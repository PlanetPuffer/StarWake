// The worn hulls' pictures, on the warship stage: each ship that wears it, whole and close by, in two paints, as main
// draws it and as this does, each beside the empty stage (for measuring how light the hull is); the Dreadnought and the
// Arsenal at 390 wide on Low; and ten seconds along the Dreadnought.  node docs/mockups/worn-metal/draw.mjs <before.html>
// <after.html> <out dir> (each built with gamepage.mjs's stagePage()), then sheet.py <out dir> and measure.py <out dir>.
// Each ship is also seen from the sun's side (`sun`), where its paint is at its brightest.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { SKIES, STAGE, openGame, setScene } from '../../../tests/tools/gamepage.mjs';

const [before, after, out] = process.argv.slice(2).map((p) => resolve(p));
const COMPACT = { body: 0xd9d3c2, accent: 0x2b68b0, patch: 0xaaa595, dark: 0x343a44, metal: 0x8b929b };
const HEGEMONY = { body: 0x646b74, accent: 0x9a7040, patch: 0x4b5058, dark: 0x26292e, metal: 0x80868d };
const WARSHIP_VIEWS = (k) => ({ whole: { eye: [330 * k, 80 * k, -190 * k], look: [0, 0, -20 * k], fov: 46 }, close: { eye: [128 * k, 34 * k, -128 * k], look: [36 * k, -2 * k, -70 * k], fov: 46 } });
const CRUISER_VIEWS = { whole: { eye: [330, 100, -250], look: [0, 0, 0], fov: 46 }, close: { eye: [120, 45, -90], look: [15, 0, -20], fov: 46 } };
const SHIPS = [
  { name: 'dreadnought', views: WARSHIP_VIEWS(1), paints: { compact: { accent: 0x2f6db5, fire: 0x9fd8ff }, hegemony: { accent: 0x94683a, fire: 0xffb050 } } },
  { name: 'arsenal', views: WARSHIP_VIEWS(0.68), paints: { own: {}, hegemony: HEGEMONY } },
  { name: 'vigil', cruiser: true, views: CRUISER_VIEWS, paints: { compact: {}, hegemony: HEGEMONY } },
  { name: 'bombard', cruiser: true, views: CRUISER_VIEWS, paints: { hegemony: {}, compact: COMPACT } },
];
/** The ten seconds: where the eye is and what it looks at, at points along the way. */
const PATH = [[[150, 40, -250], [30, 0, -175]], [[128, 34, -110], [34, 0, -50]], [[126, 34, 40], [34, 0, 90]], [[118, 30, 175], [30, 0, 165]], [[95, 36, 300], [15, 0, 190]], [[35, 30, 330], [4, 0, 195]]];
const spline = (i, t) => [0, 1, 2].map((k) => { // Catmull and Rom's, through PATH
  const n = PATH.length - 1, s = Math.min(n - 1, Math.floor(t * n)), u = t * n - s, [a, b, c, d] = [s - 1, s, s + 1, s + 2].map((j) => PATH[Math.max(0, Math.min(n, j))][i][k]);
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
});

mkdirSync(out, { recursive: true });
const save = (name, url) => writeFileSync(join(out, `${name}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
for (const [when, file] of [['before', before], ['after', after]]) {
  const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  try {
    for (const [size, ratio, quality] of [[[1200, 750], 2, 'high'], [[390, 844], 2, 'low']]) {
      const tab = await openGame(browser, file, { size, ratio });
      await setScene(tab, STAGE(SKIES.blue, 1.0));
      await tab.evaluate((q) => { starwake.gfx.setQuality(q); warships.put('arsenal'); warships.hold([900, 900, 900], [0, 900, 1900], 30); }, quality);
      const snap = async (to, from) => save(to, await tab.evaluate((v) => warships.snap(v), from));
      // Toward the sun, as the stage's sky has it: the brightest light of the scene.
      const sun = await tab.evaluate(() => { let best; starwake.gfx.scene.traverse((o) => { if (o.isDirectionalLight && (!best || o.intensity > best.intensity)) best = o; }); const d = best.position.clone().sub(best.target.position).normalize(); return [d.x, d.y, d.z]; });
      const sunward = (at, far) => ({ eye: at.map((v, i) => v + sun[i] * far), look: at, fov: 46 });
      for (const ship of SHIPS) {
        // The Dreadnought's is at its number, on the flank the sun is on.
        const views = { ...ship.views, sun: sunward(ship.name === 'dreadnought' ? [Math.sign(sun[0]) * 45, -3, -78] : [0, 0, ship.cruiser ? -40 : 0], ship.cruiser ? 150 : 120) };
        for (const [paint, paints] of Object.entries(ship.paints)) {
          await tab.evaluate(([s, p]) => (s.cruiser ? warships.cruiser(s.name, p) : warships.put(s.name, 0, p)), [ship, paints]);
          for (const [view, from] of Object.entries(views)) {
            if (quality === 'low') {
              if (view === 'whole' && paint === Object.keys(ship.paints)[0]) await snap(`low-${ship.name}-${when}`, { ...from, fov: 70 });
              continue;
            }
            await snap(`${ship.name}-${paint}-${view}-${when}`, from);
            await tab.evaluate(() => { warships.S.ship.object.visible = false; });
            await snap(`${ship.name}-${paint}-${view}-${when}-empty`, from);
            await tab.evaluate(() => { warships.S.ship.object.visible = true; });
          }
        }
      }
      if (when === 'after' && quality === 'high') {
        await tab.evaluate(() => warships.put('dreadnought'));
        for (let f = 0; f < 300; f++) await snap(`film-${String(f).padStart(3, '0')}`, { eye: spline(0, f / 299), look: spline(1, f / 299), fov: 48 });
      }
      await tab.close();
    }
    console.log(when);
  } finally {
    await browser.close();
  }
}
