// The ground war's pictures and their sheets, by the studio (no port, no save):
//   node docs/mockups/ground-war/draw.mjs <out folder> [front,vehicles,siege,yard,...]
// `front` and `vehicles` each make the owner's sheet of that name (`<name>.jpg`); any scene of page.js by its own name, one picture.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStudio } from '../../../scripts/studio/open.mjs';
import { bytes, writeSheet } from '../../../scripts/film/sheet.mjs';

const WIDTH = 1400, HEAD = 58, GAP = 6;
/** A sheet: rows of [title, high, [scene, label] ...], side by side. */
const SHEETS = {
  front: [['The front line, 60 up', 860, ['front60', '']], ['The front line, 150 up', 860, ['front150', '']]],
  vehicles: [
    ['Two hulls a side, a ring on each', 300, ['hegemony light', 'Hegemony light'], ['hegemony heavy', 'Hegemony heavy'], ['compact light', 'Compact light'], ['compact heavy', 'Compact heavy']],
    ['What goes on the ring, all at one scale', 330, ['attacker hegemony tank', '1. Cannon'], ['attacker hegemony flaktank', '2. Quick guns'], ['attacker hegemony siegegun', '3. Siege gun']],
    [null, 330, ['rocket rack', '4. Rocket rack'], ['great rockets', '5. Great rockets'], ['arc gun', '6. Arc gun']],
    ['The shield vehicle: A is my pick', 350, ['shield sheet', 'A. A wall of light'], ['shield links', 'B. Linked shields'], ['shield plates', 'C. Thrown plates']],
    ['The command crawler, its flares and its guard', 560, ['crawler', '']],
    [null, 340, ['compact crawler', "The Compact's crawler"], ['cairn', 'Your own at Cairn']],
  ],
  refs: [['refs', 420, ['ref compact tank', ''], ['ref compact stalker', ''], ['ref compact lander', '']]],
  garage: [['g', 700, ['garage 3', '']], [null, 460, ['garage 1', '']]],
  pick: [['crawler', 460, ['pale crawler', ''], ['pale crawler, over', '']], ['mounts', 320, ...['cannon', 'quick', 'rack', 'wall'].map((w) => [`pale A ${w}, seat`, ''])]],
  rough: ['A', 'B', 'C'].map((id) => [`${id}`, 250, ...['cannon, seat', 'heavy, seat', 'cannon, over', 'heavy, side'].map((s) => [`pale ${id} ${s}`, ''])]),
};
const GROUND = { yard: 'ice' };
const here = dirname(fileURLToPath(import.meta.url)), [out, which = 'front,vehicles'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const studio = await openStudio(join(here, 'units.js'), { size: [1280, 720], ratio: 2, extra: join(here, 'units-page.js') });
let on = null;
const picture = async (name, size) => {
  const ground = GROUND[name] ?? 'desert';
  if (ground !== on && !/^(cairn|garage)/.test(name)) await studio.ground(on = ground);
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
      for (const [i, [scene, label]] of row.entries()) {
        const x = i * (w + GAP);
        cells.push({ x, y, w, h: high, url: await picture(scene, [Math.round(w), high]), ...(i === 0 && title && { title }), font: 34 });
        if (label) cells.push({ x: x + 14, y, w, h: high, says: label, font: 32 });
      }
      y += high + GAP;
    }
    const size = await writeSheet(studio.browser, resolve(out, `${name}.jpg`), [WIDTH, y], cells, 1.2e6);
    console.log(`${name}.jpg ${WIDTH}x${y}, ${(size / 1e6).toFixed(2)} MB`);
  }
} finally { await studio.close(); }
