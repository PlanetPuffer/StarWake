// The round's sheets: node docs/mockups/cairn-life/draw.mjs <out dir> [port] [hours] [places] [reacts]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeSheet } from '../../../scripts/film/sheet.mjs';
import { openLife } from './open.mjs';

const [out, ...asked] = process.argv.slice(2), want = (n) => !asked.length || asked.includes(n), W = 1400, G = 4, HALF = 698, HEAD = 54, MOST = 1.17e6; mkdirSync(out, { recursive: true });
let fights = '', life = await openLife({ size: [1400, 800], ratio: 1.5 });
/** Cells laid down the sheet row by row: `row(title, height, [[label, view], ...])`. */
function sheet() {
  const cells = []; let y = 0;
  return {
    async row(title, h, list, font = 26) { if (title) y += HEAD; const w = (W - G * (list.length - 1)) / list.length; for (const [i, [says, view]] of list.entries()) cells.push({ x: i * (w + G), y, w, h, url: typeof view === 'string' ? view : await life.shot(view, [Math.round(w), h]), says, font, ...(title && !i && { title }) }); y += h + G; },
    async end(name) { const bytes = await writeSheet(life.browser, `${out}/${name}`, [W, y - G], cells, MOST); console.log(`${out}/${name} ${W}x${y - G}, ${Math.round(bytes / 1000)} kB`); },
  };
}
const NONE = [], FAR = [['west', 4], ['north', 2], ['east', 3], ['south', 1]], port = (level, more = {}) => ({ level, posts: NONE, ...more });
try {
  if (want('port')) {
    const s = sheet(), small = { eye: [330, 330, 950], look: [96, 172, 450], fov: 30, time: 41 }, WHAT = ['1: one bay in the rock', '2: two bays', '3: three bays, a tower, a first pier', '4: two floors, a pier each side'];
    for (const [i, title] of [[0, 'The trade port, level by level'], [2, null]]) await s.row(title, 330, [0, 1].map((k) => [WHAT[i + k], { ...small, fov: 21, look: [94, 164, 450], what: port(i + k + 1) }]));
    await s.row(null, 560, [['5: the great arch, four piers, and ships on their pads', { ...small, what: port(5) }]]);
    await s.row('Level 5, close', 640, [['By day', { what: port(5), time: 41, eye: [-52, 226, 768], look: [104, 168, 450], fov: 54 }]]);
    await s.row(null, 560, [['In the evening', { what: port(5), time: 41, hour: 18.4, eye: [205, 236, 800], look: [92, 164, 440], fov: 50 }]]);
    await s.row(null, 250, [['Attack coming: the sirens turn', { what: { level: 5, posts: FAR, react: 'coming' }, time: 40.2, hour: 18.6, eye: [370, 316, 470], look: [10, 222, 60], fov: 36 }]]);
    await s.end('port.jpg');
  }
  if (want('places')) {
    const s = sheet(), post = (level, more) => ({ what: { level: 5, posts: [['south', level, more]], town: false }, time: 21, eye: [-120, 330, 1200], look: [-222, 246, 1004], fov: 38,  });
    await s.row('One outpost on its hill, four levels (guns only against what flies)', 300, [['I: houses, a strip, small planes', post(1)], ['II: more houses, two flak guns', post(2)]]);
    await s.row(null, 300, [['III: a watch tower, a big flak, a fighter', post(3)], ['IV: a stronghold: missiles, two ships', post(4)]]);
    await s.row(null, 300, [['Damaged: its newest level burnt', post(4, { hurt: true })], ['From your seat, Cairn behind it', { what: { level: 5, posts: FAR.map(([n, l]) => [n, n === 'south' ? 4 : l]) }, time: 21, eye: [-270, 326, 1210], look: [-120, 226, 800], fov: 60, ships: [{ at: [-262, 317, 1186], yaw: 2.8, roll: 0.25 }] }]]);
    const pad = (level, [x, y, z], e) => ({ what: { level: 5, posts: [['south', level]] }, time: 27, eye: [x + e * 18, y + 11, z + 18], look: [x - e * 10, y + 2, z - 10], fov: 58 });
    await s.row(null, 270, [['III: its fighter, close', pad(3, [-145, 260, 991], 1)], ['IV: its second ship', pad(4, [-308, 260, 1005], -1)]]);
    const town = { level: 5, posts: FAR };
    await s.row('The cliff', 420, [['The cargo lift, and the town\'s water', { what: town, time: 41, eye: [-250, 214, 600], look: [-112, 142, 392], fov: 50 }]]);
    await s.row('The air', 330, [['Shuttles between the terraces', { what: town, time: 24.5, eye: [120, 300, 190], look: [40, 232, 60], fov: 52 }], ['Birds scatter as you pass', { what: town, time: 30, eye: [-150, 196, 560], look: [-70, 176, 478], fov: 52, ships: [{ at: [-128, 189, 541], was: [-60, 176, 480], yaw: -0.9, roll: 0.4 }] }]]);
    await s.row('The strip', 330, [['A crew round a parked ship', { what: town, time: 26, eye: [19, 209, 317], look: [5, 200, 306], fov: 46 }], ['A tug takes one out', { what: town, time: 21, eye: [-108, 206, 292], look: [-121, 193, 276], fov: 56 }]]);
    await s.end('places.jpg');
  }
  if (want('reacts')) {
    const s = sheet(), what = { level: 5, posts: FAR };
    await s.row('The city reacts', 430, [['Attack coming: turning amber lights, searchlights, shutters', { what: { ...what, react: 'coming' }, time: 40.2, hour: 18.6, eye: [370, 316, 470], look: [10, 232, 60], fov: 46 }]]);
    await s.row(null, 430, [['After it: fire crews, cranes, scaffolding', { what: { ...what, react: 'after', state: 'broken' }, time: 20, hour: 16, eye: [231, 224, -106], look: [206, 202, -34], fov: 62 }]]);
    await s.row(null, 430, [['Won: fireworks, and the city out on the strip', { what: { ...what, react: 'won' }, time: 22.4, hour: 17.4, eye: [70, 206, 271], look: [-100, 210, 262], fov: 74 }]]);
    await s.end('reacts.jpg');
  }
  if (want('hours')) { // last: it leaves the dock
    const s = sheet(), what = { level: 5, posts: FAR }, at = { what, time: 41, eye: [330, 300, 900], look: [40, 220, 300], fov: 42 }, AT = 19.4;
    const HOURS = [['Dawn', 6.7], ['Morning', 8.4], ['Noon', 12], ['Sunset', 16.7], ['Dusk', 17.9], ['Midnight', 0]];
    for (const i of [0, 2, 4]) await s.row(i ? null : 'A day on Cairn, about 12 minutes long', 356, [0, 1].map((k) => [HOURS[i + k][0], { ...at, hour: HOURS[i + k][1] }]));
    const ground = await life.shot({ what, time: 64, hour: AT, eye: [-50, 316, 860], look: [-62, 318, 250], fov: 30 }, [HALF, 380]); await life.tab.evaluate((h) => life.toSpace(h), AT);
    const over = await life.tab.evaluate(([w, h]) => life.space({ side: 0.22, up: -0.3, fov: 62 }, [w, h]), [HALF, 380]);
    const url = (name) => `data:image/png;base64,${readFileSync(`${out}/${name}.png`, 'base64')}`; await life.close(); fights = execFileSync('node', [fileURLToPath(new URL('./night.mjs', import.meta.url)), out], { encoding: 'utf8', timeout: 110000 });
    life = await openLife({ size: [400, 300], ratio: 1 });
    await s.row('The same moment of a fight, noon and midnight', 392, [['Noon', url('ground-noon')], ['Midnight', url('ground-midnight')]]);
    await s.row(null, 392, [['Noon', url('air-noon')], ['Midnight', url('air-midnight')]]);
    await s.row('One solar system, the same hour from both', 380, [['From the ground, after dusk', ground], ['From space, over Cairn', over]]);
    await s.end('hours.jpg'); console.log(fights);
  }
} finally { await life.close(); }
