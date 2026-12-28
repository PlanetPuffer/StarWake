// The owner's sheets of the three choices, from the stills scenes.mjs gives of each of pages.mjs's pages (`--pictures 2`, one folder a choice).
//
//   node docs/mockups/ground-war/sizes/sheets.mjs <folder with today/, A/ and B/>      (sizes.jpg, sizes-2.jpg, battle.jpg in it)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { keeper } from '../../../../scripts/chrome.mjs';
import { address, writeSheet } from '../../../../scripts/film/sheet.mjs';

const dir = resolve(process.argv[2]), CHOICES = [['today', 'Today'], ['A', 'A: sizes only'], ['B', 'B: sizes and shapes']], W = 1600;
const NAMES = ['Flak tank', 'Tank', 'Rocket rack', 'Siege gun', 'Shield vehicle', 'Great rockets', 'Arc gun'];
/** Of the picture of `scene` as `choice` has it, the part [x, y, w, h] of 1280 by 720. */
function part(choice, scene, [x, y, w, h]) {
  const to = join(dir, choice, `part-${scene}.jpg`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, choice, `scenes-${scene}-1.jpg`), '-vf', `crop=${2 * w}:${2 * h}:${2 * x}:${2 * y}`, '-q:v', '2', to]);
  return address(readFileSync(to));
}
/** The strips' places in the pictures, and how far along the sheet the middle of each of the seven is. */
const FAR = [70, 258, 1190, 172], LOW = [70, 262, 1190, 172], HEAD = 62, FOOT = 50;
const AT = { one: [85, 308, 538, 772, 1000, 1232, 1460], low: [90, 322, 545, 770, 1000, 1220, 1440] };
function line(scene) {
  const cells = [];
  let y = 0;
  for (const [id, crop, at, from] of [[scene, FAR, AT.one, 'from 150 up, 250 off'], [`${scene}low`, LOW, AT.low, 'from 60 up, 150 off']]) for (const [choice, name] of CHOICES) {
    const h = Math.round((W * crop[3]) / crop[2]);
    y += HEAD;
    cells.push({ x: 0, y, w: W, h, url: part(choice, id, crop), title: `${name}, ${from}`, font: 36 });
    y += h;
    NAMES.forEach((says, i) => cells.push({ x: at[i] - 115, y, w: 230, h: FOOT, says, centre: true, font: 33 }));
    y += FOOT;
  }
  return [cells, y];
}
function battle() {
  const crop = [110, 215, 1100, 440], h = Math.round((W * crop[3]) / crop[2]);
  return [CHOICES.map(([choice, name], i) => ({ x: 0, y: i * (h + 70) + 70, w: W, h, url: part(choice, 'battle', crop), title: name.split(':')[0], font: 42 })), 3 * (h + 70)];
}
const chrome = keeper(async (browser) => browser);
await chrome.use('the sheets', async (_, browser) => {
  for (const [name, [cells, high]] of [['sizes', line('one')], ['sizes-2', line('two')], ['battle', battle()]]) console.log(name, high, await writeSheet(browser, join(dir, `${name}.jpg`), [W, high], cells, 1.6e6));
});
await chrome.end();
