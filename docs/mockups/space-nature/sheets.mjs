// Lays draw.mjs's pictures out as the four sheets of the round: node docs/mockups/space-nature/sheets.mjs <pictures folder> <out folder>
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startChrome } from '../../../scripts/chrome.mjs';
import { writeSheet } from '../../../scripts/film/sheet.mjs';

const [from, to] = process.argv.slice(2).map((p) => resolve(p)), W = 1600, GAP = 4;
const url = (name) => { const f = join(from, `${name}.png`); if (!existsSync(f)) throw new Error(`no ${f}`); return `data:image/png;base64,${readFileSync(f).toString('base64')}`; };
/** Rows of { title, shots: [[picture, words]], tall (of their width), font }: the sheet's cells and its height. */
function lay(rows) {
  const cells = []; let y = 0;
  for (const { title, shots = [], tall = 0.62, font = 25, head = 62 } of rows) {
    if (title) { cells.push({ x: 0, y: y + head - 4, w: W, h: 0, title, font: 27 }); y += head; }
    const w = (W - GAP * (shots.length - 1)) / (shots.length || 1), h = Math.round(w * tall);
    shots.forEach(([name, says], i) => cells.push({ x: i * (w + GAP), y, w, h, url: url(name), says, font, ...crop(tall) }));
    if (shots.length) y += h + GAP;
  }
  return [[W, y], cells];
}
const crop = () => ({}); // (each cell has the pictures' own shape, 1280 by 800)
const STUFF = ['rock', 'ice', 'metal', 'carbon'];
const rocks = (l, near, title) => [{ title, shots: STUFF.map((s) => [`every-${s}-${l}-${near[s]}`, { rock: 'Rock', ice: 'Ice, under a red star', metal: 'Metal', carbon: 'Carbon' }[s]]), tall: 0.625 }, { shots: STUFF.map((s) => [`seat-${s}-${l}`, 'From your seat']), tall: 0.625, font: 20 }];
const worn = (l, says) => ({ shots: [[`worn-rock-${l}-50`, `Half shot: ${says}`], [`worn-rock-${l}-92`, 'About to break'], [`worn-ice-${l}-50`, 'Ice, half shot'], [`worn-metal-${l}-92`, 'Metal, about to break']], tall: 0.625, font: 20 });
const three = (name, end, words) => ['today', 'A', 'B', 'C'].map((l, i) => [`${name}-${l}-${end}`, words[i]]);

const SHEETS = {
  '1-asteroids': [
    { title: 'Asteroids today: one smooth lump for all four kinds' }, ...rocks('today', { rock: 0, ice: 2, metal: 2, carbon: 1 }).map(({ title, ...r }) => r),
    ...rocks('A', { rock: 3, ice: 2, metal: 2, carbon: 3 }, 'A (my pick). Split open: a dull crust, broken to show what is inside'), worn('A', 'crust falls off'),
    ...rocks('B', { rock: 3, ice: 1, metal: 2, carbon: 3 }, 'B. Weathered: craters, cracked glacier, melted iron, heaped rubble'), worn('B', 'hot cracks'),
    ...rocks('C', { rock: 3, ice: 3, metal: 3, carbon: 0 }, 'C. Cut: flat faces, coloured layers, clear split blocks, dark plates'), worn('C', 'pale breaks'),
  ],
  '2-small-stuff': [
    { title: 'Small stuff today: none (its rocks here are choice A of the asteroids)', shots: [['small-rock-today-seat', 'Rock field'], ['small-ice-today-seat', 'Ice field']], tall: 0.5 },
    { title: 'A (my pick). Rubble: every big rock in its own loose cloud of broken pieces', shots: [['small-rock-A-seat', 'Rock field'], ['small-ice-A-seat', 'Ice field']], tall: 0.5 },
    { title: 'B. Drift: chips floating all round you, everywhere in the field', shots: [['small-rock-B-seat', 'Rock field'], ['small-ice-B-seat', 'Ice field']], tall: 0.5 },
    { title: 'C. Dust lanes: thin dust from rock to rock, with grit in it', shots: [['small-rock-C-far', 'Rock field'], ['small-ice-C-far', 'Ice field']], tall: 0.5 },
  ],
  '3-rings-and-comet': [
    ...[['today', 'Rings today: flat stripes'], ['A', 'A (my pick). Grain: fine ringlets that turn to real rocks as you reach them'], ['B', 'B. Blocks: great blocks of ice, seen as blocks from far off'], ['C', 'C. Veils: smooth sheets of ice dust with waves in them']].map(([l, title]) => ({ title, shots: [[`rings-${l}-field`, 'From the field'], [`rings-${l}-over`, 'Over them'], [`rings-${l}-in`, 'Down in them']], tall: 0.6 })),
    { title: 'The comet\'s core (its glow and trail stay as they are)', shots: three('comet', 'near', ['Today', 'A (my pick). Split ice', 'B. Dirty cliffs', 'C. Two lumps']), tall: 0.75, font: 24 },
  ],
  '4-nebula': [
    ...[['today', 'Nebula today: one flat colour (its rocks here are choice A of the asteroids)'], ['A', 'A (my pick). Dark lanes: glowing gas cut by torn dark dust'], ['B', 'B. Thunderheads: heaped clouds, lit on the star\'s side'], ['C', 'C. Veils: long thin streaks of light']].map(([l, title]) => ({ title, shots: [1, 0].map((i) => [`nebula-${l}-${i}-seat`, 'From your seat']).concat([[`nebula-${l}-0-wide`, 'Toward the star']]), tall: 0.62, font: 20 })),
    { title: 'In all three a ship fades from sight as far off as it does today (measured)' },
  ],
};
const chrome = await startChrome({ gpu: false });
try { for (const [name, rows] of Object.entries(SHEETS)) { const [size, cells] = lay(rows); console.log(name, size, Math.round(await writeSheet(chrome.browser, join(to, `space-${name}.jpg`), size, cells, 1.4e6) / 1024), 'KB'); } } finally { await chrome.end(); }
