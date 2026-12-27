// The ground war's pictures and their sheets, by the studio (no port, no save):
//   node docs/mockups/ground-war/draw.mjs <out folder> [front,vehicles,siege,yard,...]
// `front`, `vehicles` and `siege` each make the owner's sheet of that name (`<name>.jpg`); any scene of page.js by its own name, one picture.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStudio } from '../../../scripts/studio/open.mjs';
import { bytes, writeSheet } from '../../../scripts/film/sheet.mjs';

const WIDTH = 1400, HEAD = 50, GAP = 6;
/** A sheet: rows of [title, high, [scene, label, [[x, y, word] ...]] ...], side by side; a word stands on the picture at (x, y), in shares of it. */
const SHEETS = {
  front: [['The front line, 60 up', 860, ['front60', '']], ['The front line, 150 up', 860, ['front150', '']]],
  siege: [
    ['Their town: your army at the breach, 60 up', 520, ['siege60', '']], ['From 150 up: the four under a shaft of light are what counts', 520, ['siege150', '']],
    ["The Compact's town, under attack", 420, ['pale150', '']], ['Your own town: their next wave lands behind their line', 450, ['held', '', [[0.455, 0.3, 'Dropship']]]],
    ['The gate', 270, ['gate', '']], ['The wall, before and after', 280, ['whole', 'Before'], ['broken', 'After']],
  ],
  vehicles: [
    ['Two hulls a side, a ring on each', 300, ['hegemony light', 'Hegemony light'], ['hegemony heavy', 'Hegemony heavy'], ['compact light', 'Compact light'], ['compact heavy', 'Compact heavy']],
    ['What goes on the ring, all at one scale', 330, ['attacker hegemony tank', '1. Cannon'], ['attacker hegemony flaktank', '2. Quick guns'], ['attacker hegemony siegegun', '3. Siege gun']],
    [null, 330, ['rocket rack', '4. Rocket rack'], ['great rockets', '5. Great rockets'], ['arc gun', '6. Arc gun']],
    ['The shield vehicle: A is my pick', 350, ['shield sheet', 'A. A wall of light'], ['shield links', 'B. Linked shields'], ['shield plates', 'C. Thrown plates']],
    ['The command crawler, its flares and its guard', 560, ['crawler', '']],
    [null, 340, ['compact crawler', "The Compact's crawler"], ['cairn', 'Your own at Cairn']],
  ],
};
const GROUND = { yard: 'ice' };
const here = dirname(fileURLToPath(import.meta.url)), [out, which = 'front,vehicles,siege'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const studio = await openStudio(join(here, 'design.js'), { size: [1280, 720], ratio: 2, extra: join(here, 'page.js') });
let on = null;
const picture = async (name, size) => {
  const ground = GROUND[name] ?? 'desert';
  if (ground !== on && name !== 'cairn') await studio.ground(on = ground);
  return studio.tab.evaluate(([n, s]) => war(n, s), [name, size]);
};
try {
  await studio.tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
  for (const name of which.split(',')) {
    if (!SHEETS[name]) { writeFileSync(resolve(out, `${name}.jpg`), bytes(await picture(name, [WIDTH, 760]))); continue; }
    const cells = [];
    let y = 0;
    for (const [title, high, ...row] of SHEETS[name]) {
      const w = (WIDTH - GAP * (row.length - 1)) / row.length;
      if (title) { y += HEAD; }
      for (const [i, [scene, label, words = []]] of row.entries()) {
        const x = i * (w + GAP);
        cells.push({ x, y, w, h: high, url: await picture(scene, [Math.round(w), high]), ...(i === 0 && title && { title }), font: 34 });
        for (const [a, b, says] of words) cells.push({ x: x + a * w, y, w: w * (1 - a), h: b * high, says, font: 30 });
        if (label) cells.push({ x: x + 14, y, w, h: high, says: label, font: 32 });
      }
      y += high + GAP;
    }
    const size = await writeSheet(studio.browser, resolve(out, `${name}.jpg`), [WIDTH, y], cells, 1.2e6);
    console.log(`${name}.jpg ${WIDTH}x${y}, ${(size / 1e6).toFixed(2)} MB`);
  }
} finally { await studio.close(); }
