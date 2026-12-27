// The standoff's sheet for the owner, from the scenes of scripts/film/scenes/standoff.mjs in the built game, on the GPU:
//   node docs/mockups/standoff/sheet.mjs <out.jpg>
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { startChrome } from '../../../scripts/chrome.mjs';
import { address, writeSheet } from '../../../scripts/film/sheet.mjs';
import { builtPage, openGame } from '../../../tests/tools/gamepage.mjs';

const film = join(dirname(fileURLToPath(import.meta.url)), '../../../scripts/film'), W = 1400, GAP = 4, HEAD = 46, SCREEN = [1440, 810];
// Rows of pictures: [scene, how far through it, what it says on it, how far down the screen the middle of the crop is].
const ROWS = [
  ['1. Two navies, nose to nose, about to make peace. Their guns are on each other.', 430, [['afar', 0.9, '', 0.52]]],
  ['2. You fly in the gap. You alone are free to move.', 540, [['gap', 0.35, '', 0.67]]],
  ['3. Rogues want the war to go on. They strike both ships. You shoot them down.', 400, [['rogues', 0.62, 'They strike', 0.5], ['hunt', 0.4, 'You hunt them', 0.6]]],
  ['4. Each hit makes a ship angrier. Its guns show it.', 330, [['hot', 0.02, 'Calm', 0.46], ['hot', 0.42, 'Angry', 0.46], ['hot', 0.97, 'About to fire', 0.46]]],
  ['5. LOST: one loses its temper, and both open fire with you between them.', 440, [['lost', 0.52, '', 0.53]]],
  ['6. WON: hold for two and a half minutes. Both lower their guns and turn away.', 380, [['won', 0.95, '', 0.5]]],
];

const { outputFiles: [{ text }] } = await build({ stdin: { contents: "import { roll } from './kit.js'; import { SCENES } from './scenes/standoff.mjs'; for (const s of Object.values(SCENES)) s.words = ''; roll(SCENES, 60); window.long = (id) => SCENES[id].seconds * 60;", resolveDir: film }, bundle: true, format: 'iife', write: false, target: 'es2022' });
const { browser, end } = await startChrome();
try {
  const tab = await openGame(browser, builtPage(), { size: SCREEN, ratio: 1 });
  await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
  await tab.addScriptTag({ content: text });
  const cells = [];
  let y = 0;
  for (const [title, h, shots] of ROWS) {
    y += HEAD;
    cells.push({ x: 0, y, w: 0, h: 0, title, font: 26 });
    const w = (W - GAP * (shots.length - 1)) / shots.length, wide = Math.min(SCREEN[0], (SCREEN[1] * w) / h), high = (wide * h) / w;
    for (const [i, [id, share, says, down]] of shots.entries()) {
      await tab.evaluate(([id, share]) => { film.start(id); film.steps(id, 0, Math.max(1, Math.round(long(id) * share)), long(id)); }, [id, share]);
      const clip = { x: (SCREEN[0] - wide) / 2, y: Math.min(SCREEN[1] - high, Math.max(0, SCREEN[1] * down - high / 2)), width: wide, height: high };
      cells.push({ x: i * (w + GAP), y, w, h, says, font: 26, url: address(await tab.screenshot({ type: 'jpeg', quality: 95, clip })) });
    }
    y += h;
  }
  const size = await writeSheet(browser, process.argv[2], [W, y], cells, 1.15e6);
  console.log(`${W}x${y}, ${(size / 1e6).toFixed(2)} MB`);
} finally { await end(); }
