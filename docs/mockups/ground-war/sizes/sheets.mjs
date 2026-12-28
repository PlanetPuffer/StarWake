// The owner's sheets of the three choices, from the stills scenes.mjs gives of each of pages.mjs's pages (`--pictures 2`, one folder a choice).
//
//   node docs/mockups/ground-war/sizes/sheets.mjs <folder with today/, A/ and B/>      (sizes.jpg, sizes-2.jpg, battle.jpg in it)
//   node docs/mockups/ground-war/sizes/sheets.mjs <folder with colours/> colours       (of the colours, from B's page's scenes battle0 to 3, far0 to 3, one3 and two3: battle.jpg, far.jpg, kinds.jpg in it)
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
const WORN = ["Today's colours", '1: no pools of light', '2: a tone for each kind', '3: a colour for each weapon'], PICK = 3;
/** The four colours of one moment one under the other, `crop` of the picture. */
function worn(scene, crop) {
  const h = Math.round((W * crop[3]) / crop[2]);
  return [WORN.map((title, i) => ({ x: 0, y: i * (h + 84) + 84, w: W, h, url: part('colours', `${scene}${i}`, crop), title, font: 54 })), 4 * (h + 84)];
}
/** All seven kinds of each navy in the pick. */
function kinds() {
  const cells = [], h = Math.round((W * FAR[3]) / FAR[2]);
  ['one', 'two'].forEach((id, k) => {
    const y = 84 + k * (h + 84 + FOOT);
    cells.push({ x: 0, y, w: W, h, url: part('colours', `${id}${PICK}`, FAR), title: ['Compact', 'Hegemony'][k], font: 54 });
    NAMES.forEach((says, i) => cells.push({ x: AT.one[i] - 115, y: y + h, w: 230, h: FOOT, says, centre: true, font: 33 }));
  });
  return [cells, 2 * (h + 84 + FOOT)];
}
const SHEETS = process.argv[3] === 'colours' ? { battle: () => worn('battle', [110, 215, 1100, 440]), far: () => worn('far', [0, 0, 1280, 720]), kinds } : { sizes: () => line('one'), 'sizes-2': () => line('two'), battle };
const chrome = keeper(async (browser) => browser);
await chrome.use('the sheets', async (_, browser) => {
  for (const [name, make] of Object.entries(SHEETS)) { const [cells, high] = make(); console.log(name, high, await writeSheet(browser, join(dir, `${name}.jpg`), [W, high], cells, 1.6e6)); }
});
await chrome.end();
