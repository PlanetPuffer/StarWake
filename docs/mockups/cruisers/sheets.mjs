// The sheets of the cruisers' pictures, to read on a phone: a few pictures under each other, each with a big plain label.
//   node docs/mockups/cruisers/sheets.mjs <folder draw.mjs drew into> <out dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';

const [from, out] = process.argv.slice(2), WIDE = 1080, LABEL = 58;
const SHEETS = {
  ...Object.fromEntries(['vigil', 'bombard', 'trawler'].flatMap((ship) => ['a', 'b'].map((x) => [`${ship}-${x}`, ['front', 'side', 'behind'].map((v) => [`${ship} ${x}: ${v}`.toUpperCase(), `${ship}-${x}-${v}`])]))),
  sizes: [['VIGIL A, UNDER THE MERIDIAN', 'vigil-a-size'], ['BOMBARD A, UNDER THE BASTION', 'bombard-a-size'], ['TRAWLER A, UNDER THE HIVE-ARK', 'trawler-a-size']],
  'vigil-fight': [['VIGIL: STOPPING MISSILES', 'vigil-a-work'], ['VIGIL: HURT', 'vigil-a-hurt'], ['VIGIL: BROKEN UP', 'vigil-a-broken']],
  'bombard-fight': [['BOMBARD: CHARGING ITS GUN', 'bombard-a-charge'], ['BOMBARD: FIRING', 'bombard-a-work'], ['BOMBARD: HURT', 'bombard-a-hurt'], ['BOMBARD: BROKEN UP', 'bombard-a-broken']],
  'trawler-fight': [['TRAWLER: HAULING IN WRECKS', 'trawler-a-work'], ['TRAWLER: HURT', 'trawler-a-hurt'], ['TRAWLER: BROKEN UP', 'trawler-a-broken']],
  battle: [['A FLEET BATTLE, FROM YOUR SIDE', 'battle'], ['THE SAME ONE, FROM THEIRS', 'battle-theirs']],
};
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: findChrome() });
try {
  const page = await browser.newPage();
  for (const [name, cells] of Object.entries(SHEETS)) {
    const data = cells.map(([label, file]) => ({ label, url: `data:image/jpeg;base64,${readFileSync(join(from, `${file}.jpg`)).toString('base64')}` }));
    const jpeg = await page.evaluate(async ({ data, WIDE, LABEL }) => {
      const pictures = await Promise.all(data.map(async ({ url }) => createImageBitmap(await (await fetch(url)).blob())));
      const tall = Math.round((WIDE * pictures[0].height) / pictures[0].width), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
      Object.assign(canvas, { width: WIDE, height: (tall + LABEL) * data.length });
      g.fillStyle = '#16181c'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.font = '600 38px -apple-system, Helvetica, Arial, sans-serif'; g.fillStyle = '#fff'; g.imageSmoothingQuality = 'high';
      pictures.forEach((b, i) => { const y = i * (tall + LABEL); g.fillText(data[i].label, 16, y + 43); g.drawImage(b, 0, y + LABEL, WIDE, tall); });
      return canvas.toDataURL('image/jpeg', 0.88).split(',')[1];
    }, { data, WIDE, LABEL });
    writeFileSync(join(out, `${name}.jpg`), Buffer.from(jpeg, 'base64'));
  }
} finally { await browser.close(); }
