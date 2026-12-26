// The round's sheets: node docs/mockups/cairn-life/draw.mjs <out dir> [port] [places] [people]
import { mkdirSync } from 'node:fs';
import { writeSheet } from '../../../scripts/film/sheet.mjs';
import { openLife } from './open.mjs';

const [out, ...asked] = process.argv.slice(2), want = (n) => !asked.length || asked.includes(n), W = 1400, G = 4, HALF = 698, HEAD = 54, MOST = 1.17e6; mkdirSync(out, { recursive: true });
const life = await openLife({ size: [1400, 800], ratio: 1.5 });
/** Cells laid down the sheet row by row: `row(title, height, [[label, view], ...])`. */
function sheet() {
  const cells = []; let y = 0;
  return {
    async row(title, h, list, font = 26) { if (title) y += HEAD; const w = (W - G * (list.length - 1)) / list.length; for (const [i, [says, view]] of list.entries()) cells.push({ x: i * (w + G), y, w, h, url: await life.shot(view, [Math.round(w), h]), says, font, ...(title && !i && { title }) }); y += h + G; },
    async end(name) { const bytes = await writeSheet(life.browser, `${out}/${name}`, [W, y - G], cells, MOST); console.log(`${out}/${name} ${W}x${y - G}, ${Math.round(bytes / 1000)} kB`); },
  };
}
const NONE = [], FAR = [['west', 4], ['north', 2], ['east', 3], ['south', 1]], port = (way, level, more = {}) => ({ way, level, posts: NONE, people: false, ...more }), SOUTH = [-222, 252, 1004];
try {
  if (want('port')) {
    const s = sheet(), view = { eye: [280, 300, 830], look: [84, 186, 440], fov: 30, time: 41, near: [[80, 190, 440], 260] }, WHAT = [['A 1: a ledge and a crane', 'B 1: one bay in the rock'], ['A 2: a first pier', 'B 2: two bays'], ['A 3: a second pier, a tower', 'B 3: three bays, a tower'], ['A 4: three piers, two halls', 'B 4: two floors, two halls'], ['A 5: the great harbour', 'B 5: the great arch']];
    for (let level = 1; level <= 5; level++) await s.row(level === 1 ? 'The trade port. A: piers over the drop     B: a harbour in the rock' : null, 246, ['A', 'B'].map((way, i) => [WHAT[level - 1][i], { ...view, what: port(way, level) }]));
    await s.row('Level 5, by day and in the evening', 470, [['A, the piers', { what: port('A', 5), time: 41, eye: [330, 262, 610], look: [70, 188, 440], fov: 46, near: [[80, 190, 460], 260] }]]);
    await s.row(null, 470, [['B, the harbour in the rock', { what: port('B', 5), time: 33, eye: [-30, 206, 660], look: [104, 172, 440], fov: 50, near: [[80, 190, 460], 260] }]]);
    await s.row(null, 330, ['A', 'B'].map((way, i) => [`${way} in the evening`, { what: port(way, 5), time: 41, evening: 1, eye: i ? [120, 214, 700] : [330, 290, 660], look: [80, 180, 440], fov: i ? 48 : 46, near: [[80, 190, 460], 260] }]));
    await s.end('port.jpg');
  }
  if (want('places')) {
    const s = sheet(), post = (level, more) => ({ what: { way: 'A', level: 5, posts: [['south', level, more]], town: false }, time: 21, eye: [-120, 330, 1200], look: [-222, 246, 1004], fov: 38, near: [SOUTH, 130] });
    await s.row('One outpost on its hill, four levels (guns only against what flies)', 300, [['I: houses, a strip, small planes', post(1)], ['II: more houses, two flak guns', post(2)]]);
    await s.row(null, 300, [['III: a watch tower, a big flak, a fighter', post(3)], ['IV: a stronghold: missiles, two ships', post(4)]]);
    await s.row(null, 300, [['Damaged: its newest level burnt', post(4, { hurt: true })], ['From your seat, Cairn behind it', { what: { way: 'B', level: 5, posts: FAR.map(([n, l]) => [n, n === 'south' ? 4 : l]) }, time: 21, eye: [-270, 326, 1210], look: [-120, 226, 800], fov: 60, ships: [{ at: [-262, 317, 1186], yaw: 2.8, roll: 0.25 }] }]]);
    const pad = (level, [x, y, z], e) => ({ what: { way: 'B', level: 5, posts: [['south', level]] }, time: 27, eye: [x + e * 18, y + 11, z + 18], look: [x - e * 10, y + 2, z - 10], fov: 58, near: [[x, y, z], 60] });
    await s.row(null, 270, [['III: its fighter, close', pad(3, [-145, 260, 991], 1)], ['IV: its second ship', pad(4, [-308, 260, 1005], -1)]]);
    const town = { way: 'B', level: 5, posts: FAR };
    await s.row('The cliff', 420, [['The cargo lift, and the town\'s water', { what: town, time: 41, eye: [-250, 214, 600], look: [-112, 142, 392], fov: 50, near: [[-110, 150, 400], 170] }]]);
    await s.row('The air', 330, [['Shuttles between the terraces', { what: town, time: 24.5, eye: [120, 300, 190], look: [40, 232, 60], fov: 52, near: [[40, 230, 60], 130] }], ['Birds scatter as you pass', { what: town, time: 30, eye: [-150, 196, 560], look: [-70, 176, 478], fov: 52, near: [[-90, 150, 430], 170], ships: [{ at: [-128, 189, 541], was: [-60, 176, 480], yaw: -0.9, roll: 0.4 }] }]]);
    await s.row('The strip', 330, [['A crew round a parked ship', { what: town, time: 26, eye: [19, 209, 317], look: [5, 200, 306], fov: 46, near: [[0, 200, 306], 40] }], ['A tug takes one out', { what: town, time: 21, eye: [-108, 206, 292], look: [-121, 193, 276], fov: 56, near: [[-115, 195, 280], 70] }]]);
    await s.end('places.jpg');
  }
  if (want('people')) {
    const s = sheet(), what = { way: 'B', level: 5, posts: FAR }, at = [18, 201, -218], from = (d, evening = 0, h = 0.42) => ({ what, time, evening, eye: [at[0] + 0.95 * d, at[1] + h * d, at[2] + 0.13 * d], look: at, fov: 66, near: [at, 90] });
    await life.shot({ what, eye: [0, 300, 0], look: at }, [10, 10]);
    const time = await life.tab.evaluate((p) => { let best = [1e9, 0]; for (let t = 10; t < 90; t += 0.5) { const d = window.life.mover('cart', t).map(({ at: [x, , z] }) => Math.hypot(x - p[0], z - p[2])).sort((a, b) => a - b); if (d[0] + d[1] < best[0]) best = [d[0] + d[1], t]; } return best[1]; }, at); // two carts there
    await s.row('Carts and people: a test, close by', 380, [['About 30 off', { ...from(30, 0, 0.36), fov: 50 }]]);
    const real = (d, e) => ({ ...from(d, e), zoom: 2.67 });
    await s.row('From your seat, at the size on your screen', 300, [60, 150, 300].map((d) => [`${d} off`, real(d, 0)]));
    await s.row(null, 300, [60, 150, 300].map((d) => [`${d} off, evening`, real(d, 1)]));
    await s.row('The city reacts', 430, [['Attack coming: sirens, searchlights, shutters, empty streets', { what: { ...what, react: 'coming' }, time: 40.2, evening: 0.8, eye: [370, 316, 470], look: [10, 232, 60], fov: 46 }]]);
    await s.row(null, 430, [['After it: fire crews, cranes, scaffolding', { what: { ...what, react: 'after', state: 'broken' }, time: 20, evening: 0.3, eye: [231, 224, -106], look: [206, 202, -34], fov: 62, near: [[205, 200, -20], 140] }]]);
    await s.row(null, 430, [['Won: fireworks, and the city out on the strip', { what: { ...what, react: 'won' }, time: 22.4, evening: 1, eye: [70, 206, 271], look: [-100, 210, 262], fov: 74 }]]);
    await s.end('people.jpg');
  }
} finally { await life.close(); }
