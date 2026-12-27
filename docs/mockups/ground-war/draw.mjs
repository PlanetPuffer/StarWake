// The ground war's pictures and their sheets, by the studio (no port, no save):
//   node docs/mockups/ground-war/draw.mjs <out folder> [front,vehicles,units-2,crawler-2,walker-drop,siege,yard,...]
// `front`, `vehicles`, `units-2` (the Compact's, the Garage, a wave), `crawler-2`, `walker-drop` and `siege` each make the owner's sheet of that name (`<name>.jpg`); any scene by its own name, one picture.
// One sheet with Cairn in it (`vehicles`, `units-2`, `walker-drop`) a run, and last: once it stands there the page does not go back to a planet.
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
    ['The shield vehicle: a wall of light', 420, ['shield sheet', '']],
    ['The command crawler, its flares and its guard', 560, ['crawler', '']],
    [null, 340, ['crawler A high', "The Compact's crawler"], ['cairn', 'Your own at Cairn']],
  ],
  'crawler-2': [
    ["The Compact's command crawler: A is my pick", 330, ['crawler A high', 'A. Long guns'], ['crawler B high', 'B. One great gun'], ['crawler C high', 'C. Citadel']],
    ['The same three from near the ground', 250, ['crawler A low', 'A'], ['crawler B low', 'B'], ['crawler C low', 'C']],
    ['Each behind a tank of its own side, at one scale', 540, ['crawlers', '', [[0.08, 0.9, 'Hegemony'], [0.36, 0.9, 'A'], [0.6, 0.9, 'B'], [0.85, 0.9, 'C']]]],
    ['A under fire, its guard about it', 560, ['crawler at work', '', [[0.78, 0.98, 'Shield vehicle'], [0.12, 0.3, 'Flares']]]],
    ["The Hegemony's, without its old mast", 480, ['iron crawler high', '']],
  ],
  'walker-drop': [
    ["1. A heavy lifter brings a walker over Cairn's edge", 640, ['drop in', '']],
    ['2. It lets the walker down behind the attackers', 640, ['drop set', '']],
    ['3. The walker stands up; the lifter climbs away', 640, ['drop rise', '']],
    ['Both sides\' lifters, and their dropships, at one scale', 640, ['lifters', '', [[0.03, 0.12, 'Hegemony'], [0.53, 0.12, 'Compact']]]],
  ],
  'units-2': [
    ["The Compact's hull, with its weapons", 215, ['compact with cannon', 'Cannon'], ['compact with quick', 'Quick guns'], ['compact with rack', 'Rockets'], ['compact with wall', 'Shield']],
    ['The Garage at Cairn, last level: one on the lift', 540, ['garage 3', '']],
    ['A new wave: their dropships land behind the line', 610, ['wave', '']],
  ],
};
const GROUND = { yard: 'ice' }, AT_CAIRN = /^(cairn|garage|drop)/;
const here = dirname(fileURLToPath(import.meta.url)), [out, which = 'front,vehicles,units-2,siege'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const studio = await openStudio(join(here, 'units.js'), { size: [1280, 720], ratio: 2, extra: join(here, 'drop-page.js') });
let on = null;
const picture = async (name, size) => {
  const ground = GROUND[name] ?? 'desert';
  if (ground !== on && !AT_CAIRN.test(name)) await studio.ground(on = ground);
  return studio.tab.evaluate(([n, s]) => war(n, s), [name, size]);
};
try {
  await studio.tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
  for (const name of which.split(',')) {
    if (!SHEETS[name]) { writeFileSync(resolve(out, `${name}.jpg`), bytes(await picture(name, [WIDTH, 760]))); continue; }
    const cells = [], drawn = new Map(), wide = (row) => (WIDTH - GAP * (row.length - 1)) / row.length;
    // Cairn's scenes last: once it stands there the page does not go back to a planet.
    for (const last of [false, true]) for (const [, high, ...row] of SHEETS[name]) for (const [scene] of row) if (AT_CAIRN.test(scene) === last) drawn.set(scene, await picture(scene, [Math.round(wide(row)), high]));
    let y = 0;
    for (const [title, high, ...row] of SHEETS[name]) {
      const w = wide(row);
      if (title) y += HEAD;
      for (const [i, [scene, label, words = []]] of row.entries()) {
        const x = i * (w + GAP);
        cells.push({ x, y, w, h: high, url: drawn.get(scene), ...(i === 0 && title && { title }), font: 34 });
        for (const [a, c, says] of words) cells.push({ x: x + a * w, y, w: w * (1 - a), h: c * high, says, font: 30 });
        if (label) cells.push({ x: x + 14, y, w, h: high, says: label, font: 32 });
      }
      y += high + GAP;
    }
    const size = await writeSheet(studio.browser, resolve(out, `${name}.jpg`), [WIDTH, y], cells, 1.2e6);
    console.log(`${name}.jpg ${WIDTH}x${y}, ${(size / 1e6).toFixed(2)} MB`);
  }
} finally { await studio.close(); }
