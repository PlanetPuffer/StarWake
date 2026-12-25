// The sheets of the capitals' pictures, to read on a phone: a few pictures under each other, each with a big plain label.
//   node docs/mockups/capital-look/sheets.mjs <folder draw.mjs drew into> <out dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';

const [from, out] = process.argv.slice(2), WIDE = 1080, LABEL = 58;
const VIEW = { side: 'FROM THE SIDE', quarter: 'FROM THE FRONT', behind: 'FROM BEHIND', close: 'CLOSE, AT THE BAYS', hurt: 'HURT' };
const NAVY = [['meridian', [['meridian', 'MERIDIAN, TODAY'], ['talon', 'THE TALON'], ['lyre', 'THE LYRE']]], ['bastion', [['bastion', 'BASTION, TODAY'], ['axe', 'THE AXE'], ['anvil', 'THE ANVIL']]]];
const SHEETS = {
  ...Object.fromEntries(NAVY.flatMap(([ship, list]) => Object.entries(VIEW).map(([v, says], i) => [`${ship}-${i + 1}-${v}`, list.map(([n, label]) => [`${label}: ${says}`, `${n}-${v}`])]))),
  'with-cruisers': [['TALON WITH THE VIGIL', 'talon-family'], ['LYRE WITH THE VIGIL', 'lyre-family'], ['AXE WITH THE BOMBARD', 'axe-family'], ['ANVIL WITH THE BOMBARD', 'anvil-family']],
  'three-sides': [['TODAY, WITH THE HIVE-ARK', 'together-today'], ['AXE, TALON AND HIVE-ARK', 'together-talon'], ['ANVIL, LYRE AND HIVE-ARK', 'together-lyre']],
};
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: findChrome() });
try {
  const page = await browser.newPage();
  for (const [name, cells] of Object.entries(SHEETS)) {
    const data = cells.map(([label, file]) => ({ label, url: `data:image/jpeg;base64,${readFileSync(join(from, `${file}.jpg`)).toString('base64')}` }));
    const jpeg = await page.evaluate(async ({ data, WIDE, LABEL }) => {
      const pictures = await Promise.all(data.map(async ({ url }) => createImageBitmap(await (await fetch(url)).blob())));
      const { width, height } = pictures[0], cut = 0.08, sw = width * (1 - 2 * cut), tall = Math.round((WIDE * height) / sw), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
      Object.assign(canvas, { width: WIDE, height: (tall + LABEL) * data.length });
      g.fillStyle = '#16181c'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.font = '600 38px -apple-system, Helvetica, Arial, sans-serif'; g.fillStyle = '#fff'; g.imageSmoothingQuality = 'high';
      pictures.forEach((b, i) => { const y = i * (tall + LABEL); g.fillText(data[i].label, 16, y + 43); g.drawImage(b, width * cut, 0, sw, height, 0, y + LABEL, WIDE, tall); }); // its empty sides cut off
      return canvas.toDataURL('image/jpeg', 0.86).split(',')[1];
    }, { data, WIDE, LABEL });
    writeFileSync(join(out, `${name}.jpg`), Buffer.from(jpeg, 'base64'));
  }
} finally { await browser.close(); }
