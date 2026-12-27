// A labelled grid of any pictures on one JPEG, to hold looks side by side that are not one scenario's before and after
// (`npm run shot -- <scenario> --sheet --before` does that): another ship from the same distance, say.
//
//   node scripts/picture-sheet.mjs <out.jpg> [--cols n] [--width px] <label=file.png[@x,y,w,h]> ...
//
// `@x,y,w,h` shows only that part of the picture, in its own pixels; a --width of cols times w keeps them one to one.
//
// Needs the installed Chrome, as `npm run shot` does (`CHROME` overrides it).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { findChrome } from './shot-lib.mjs';

const args = process.argv.slice(2), out = args.shift();
let cols = 3, width = 2400;
const cells = [];
while (args.length) {
  const a = args.shift();
  if (a === '--cols') cols = Number(args.shift());
  else if (a === '--width') width = Number(args.shift());
  else {
    const at = a.indexOf('=');
    const [, file, part] = a.slice(at + 1).match(/^(.*?)(?:@(\d+,\d+,\d+,\d+))?$/);
    cells.push({ label: a.slice(0, at), data: readFileSync(file).toString('base64'), crop: part?.split(',').map(Number) });
  }
}
if (!out || !cells.length) throw new Error('usage: node scripts/picture-sheet.mjs <out.jpg> [--cols n] [--width px] <label=file.png[@x,y,w,h]> ...');

const browser = await chromium.launch({ executablePath: findChrome() });
try {
  const page = await browser.newPage();
  const jpeg = await page.evaluate(async ({ cells, cols, width }) => {
    const bitmaps = await Promise.all(cells.map(async (c) => createImageBitmap(await (await fetch(`data:image/png;base64,${c.data}`)).blob(), ...(c.crop ?? []))));
    const w = Math.floor(width / cols), h = Math.round((w * bitmaps[0].height) / bitmaps[0].width), label = 22;
    const canvas = document.createElement('canvas');
    canvas.width = w * cols;
    canvas.height = (h + label) * Math.ceil(cells.length / cols);
    const g = canvas.getContext('2d');
    g.fillStyle = '#222';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.font = '16px sans-serif';
    bitmaps.forEach((b, i) => {
      const x = (i % cols) * w, y = Math.floor(i / cols) * (h + label);
      g.drawImage(b, x, y + label, w - 2, h);
      g.fillStyle = '#fff';
      g.fillText(cells[i].label, x + 6, y + 16);
    });
    return canvas.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, { cells, cols, width });
  writeFileSync(out, Buffer.from(jpeg, 'base64'));
  console.log(out);
} finally {
  await browser.close();
}
