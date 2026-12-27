// The same moment out of two builds or more, as the display shows it: `node tests/tools/lookpairs.mjs <out dir> --html
// now=a.html,new=b.html --scenes space,city`. For a change that draws fewer pixels, or smooths or sharpens them otherwise,
// which no count of pixels off can judge (gpuframe.mjs compares canvases; this the page, stretched over the display's own
// pixels by the browser). Saves each build's whole screen, `<scene>-<build>.png`, and prints how far each differs from the first.
//
//   --ratio N     device pixel ratio (default 2)          --size WxH    the window (default 1728x1000)
//   --turn N      also N frames of a slow turn (a fifth of a degree each), `<scene>-<build>-turn<i>.png`: do edges crawl?
//   --bare        without the flight display
//   --low         at Low, drawn as on a display with frames to spare (a 120 Hz one: headless shows 60)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SCENES, openGame, setScene } from './gamepage.mjs';

const o = { out: process.argv[2], scenes: ['space'], ratio: 2, size: [1728, 1000], html: [], turn: 0, bare: false, low: false };
const argv = process.argv.slice(3);
for (let i = 0; i < argv.length; i++) {
  const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
  if (flag === '--scenes') o.scenes = value().split(',');
  else if (flag === '--html') o.html = value().split(',').map((h) => h.split('='));
  else if (flag === '--ratio' || flag === '--turn') o[flag.slice(2)] = Number(value());
  else if (flag === '--size') o.size = value().split('x').map(Number);
  else if (flag === '--bare') o.bare = true;
  else if (flag === '--low') o.low = true;
  else throw new Error(`unknown option ${flag}`);
}
if (!o.out || !o.html.length) throw new Error('an output folder and --html name=file are needed');
mkdirSync(o.out, { recursive: true });

/** Page code: how far two PNGs are apart, a channel of 255 on average, and over blocks of 8 by 8, which the eye takes together. */
const apart = ([a, b]) => (async () => {
  const read = async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), canvas = new OffscreenCanvas(bitmap.width, bitmap.height), g = canvas.getContext('2d');
    g.drawImage(bitmap, 0, 0);
    return g.getImageData(0, 0, bitmap.width, bitmap.height);
  };
  const x = await read(a), y = await read(b), wide = x.width >> 3, blocks = new Float64Array(wide * (x.height >> 3));
  let sum = 0;
  for (let i = 0; i < x.data.length; i += 4) {
    const px = (i >> 2) % x.width, py = Math.floor((i >> 2) / x.width), d = x.data[i] + x.data[i + 1] + x.data[i + 2] - y.data[i] - y.data[i + 1] - y.data[i + 2];
    sum += Math.abs(d) / 3;
    if (px >> 3 < wide && py >> 3 < x.height >> 3) blocks[(py >> 3) * wide + (px >> 3)] += d / 192;
  }
  blocks.sort((p, q) => Math.abs(q) - Math.abs(p));
  return { mean: sum / (x.width * x.height), block: Math.abs(blocks[0]), over4: blocks.filter((d) => Math.abs(d) > 4).length };
})();

const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  const first = {};
  for (const [name, file] of o.html) { // one after the other: two at once hold each other up
    const tab = await openGame(browser, file, o);
    if (o.bare) await tab.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important; }' });
    const save = async (label) => {
      await tab.evaluate((low) => {
        const { gfx } = starwake;
        if (low) { gfx.setQuality('low'); gfx.setSpare?.(true); } // a build from before has no sharper Low
        gfx.render();
      }, o.low);
      const png = await tab.screenshot({ animations: 'disabled' });
      writeFileSync(join(o.out, `${label}.png`), png);
      return png.toString('base64');
    };
    for (const scene of o.scenes) {
      await setScene(tab, SCENES[scene]);
      const shot = await save(`${scene}-${name}`);
      if (first[scene]) {
        const d = await tab.evaluate(apart, [first[scene], shot]);
        console.log(`${scene.padEnd(14)}${name}: ${d.mean.toFixed(2)} of 255 apart on average; the furthest 8 by 8 block ${d.block.toFixed(1)}, ${d.over4} past 4`);
      } else first[scene] = shot;
      for (let i = 0; i < o.turn; i++) {
        await tab.evaluate(() => { const { camera } = starwake.gfx; camera.rotateY(Math.PI / 900); camera.updateMatrixWorld(); });
        await save(`${scene}-${name}-turn${i}`);
      }
    }
    await tab.context().close();
  }
} finally {
  await browser.close();
}
