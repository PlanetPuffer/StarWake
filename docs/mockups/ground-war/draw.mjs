// The ground war's pictures and their sheet, by the studio (no port, no save):
//   node docs/mockups/ground-war/draw.mjs <out folder> [front,siege,yard,units]
// Each picture as a JPEG, and with all four of them `ground-war.jpg`, the sheet for the owner.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStudio } from '../../../scripts/studio/open.mjs';
import { bytes, writeSheet } from '../../../scripts/film/sheet.mjs';

const WIDTH = 1400, HEAD = 58;
const PICTURES = {
  front60: { ground: 'desert', high: 760, title: 'The front line, 60 up' },
  front150: { ground: 'desert', high: 760, title: 'The front line, 150 up' },
  siege: { ground: 'desert', high: 540, title: 'The siege: break the wall, then the town behind it' },
  yard: { ground: 'ice', high: 580, title: 'The walker yard, coming in low: one walker asleep, one half built' },
  units: { ground: 'desert', high: 380, title: 'New units beside a tank' },
};
const NAMES = [['Tank', 0.055], ['Shield truck', 0.2], ['Bunker', 0.405], ['Command crawler', 0.575], ['Rocket carrier', 0.84]]; // and how far across each stands
const here = dirname(fileURLToPath(import.meta.url)), [out, which = Object.keys(PICTURES).join()] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const studio = await openStudio(join(here, 'design.js'), { size: [1280, 720], ratio: 2, extra: join(here, 'page.js') });
try {
  const { tab, browser } = studio, cells = [];
  let on = null, y = 0;
  await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
  for (const name of which.split(',')) {
    const { ground, high, title } = PICTURES[name];
    if (ground !== on) await studio.ground(on = ground);
    const url = await tab.evaluate(([n, size]) => war(n, size), [name, [WIDTH, high]]);
    writeFileSync(resolve(out, `${name}.jpg`), bytes(url));
    cells.push({ x: 0, y: y + HEAD, w: WIDTH, h: high, url, title, font: 32 });
    if (name === 'units') for (const [says, across] of NAMES) cells.push({ x: WIDTH * across, y: y + HEAD, w: 400, h: high, says, font: 28 });
    y += HEAD + high;
  }
  if (cells.length >= 4 && which === Object.keys(PICTURES).join()) {
    const half = WIDTH / 2 - 4, high = 320;
    for (const siege of [false, true]) cells.push({ x: siege ? half + 8 : 0, y: y + HEAD, w: half, h: high, font: 28, title: siege ? 'Siege, from above' : 'Front line, from above', url: await tab.evaluate(([s, size]) => warPlan(s, size), [siege, [half, high]]) });
    y += HEAD + high;
    const size = await writeSheet(browser, resolve(out, 'ground-war.jpg'), [WIDTH, y], cells, 1.2e6);
    console.log(`ground-war.jpg ${WIDTH}x${y}, ${(size / 1e6).toFixed(2)} MB`);
  }
} finally { await studio.close(); }
