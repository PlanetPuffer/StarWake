// Quick looks while drawing: node docs/mockups/enemy-looks/draft.mjs <out dir> <role,role> [side,side] [act]
// One sheet a role: each builder from its quarter, from ahead, and its cut-outs from ahead, the side, above and behind.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bytes, withPage } from './pagelib.mjs';

const [out, roles, sides = 'compact,hegemony,rogue', act = '0'] = process.argv.slice(2);
await withPage(out, async (page) => {
  for (const id of roles.split(',')) {
    const r = await page.evaluate((i) => window.enemyLooks.mid(i), id), tiles = [], d = r * 4.2;
    sides.split(',').forEach((side, i) => {
      const y = i * 420, ships = [{ id, side, state: { act: +act, speed: 0.6 } }], at = (v) => v.map((x) => x * d);
      tiles.push({ x: 0, y, w: 560, h: 416, eye: at([-0.62, 0.42, 0.72]), aim: [0, 0, 0], fov: 30, ships, label: `${id} ${side}` });
      tiles.push({ x: 564, y, w: 560, h: 416, eye: at([0.6, 0.3, -0.78]), aim: [0, 0, 0], fov: 30, ships, sunAt: [0.55, 0.7, -0.45] });
      [[0, 0, -1], [1, 0, 0], [0.001, 1, 0], [0, 0, 1]].forEach((v, j) => tiles.push({ x: 1128 + (j % 2) * 208, y: y + Math.floor(j / 2) * 208, w: 204, h: 204, flat: true, ratio: 1, eye: at(v), aim: [0, 0, 0], up: j === 2 ? [0, 0, -1] : [0, 1, 0], fov: 29, ships }));
    });
    writeFileSync(join(out, `${id}.jpg`), bytes(await page.evaluate((o) => window.enemyLooks.sheet(o), { tiles, w: 1540, h: 420 * sides.split(',').length, ratio: 1.5, type: 'image/jpeg' })));
    for (const side of sides.split(',')) console.log(JSON.stringify(await page.evaluate(([i, s]) => window.enemyLooks.count(i, s), [id, side])));
  }
});
