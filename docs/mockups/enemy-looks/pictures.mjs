// The enemy looks' pictures, drawn on the GPU by the game's own renderer code:
//   node docs/mockups/enemy-looks/pictures.mjs <out dir> <1|2|3> [sheet,roles,builders,fight,outlines,cost]
// `sheet`: a group's roles, new beside today. `roles`: each once large. `builders`: the three builders of two roles.
// `fight`: one squad 300 off as you see it, today and new. `outlines`: every role's cut-out at 40 px, unnamed.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bytes, withPage } from './pagelib.mjs';

const [out, group = '1', which = 'sheet,roles,builders,fight,outlines,cost'] = process.argv.slice(2), W = 1200, GAP = 6;
const GROUPS = {
  1: { roles: ['dart', 'strafer', 'rammer', 'sniper', 'minelayer', 'frigate', 'gunboat', 'dropship'], builders: ['gunboat', 'sniper'] },
};
const { roles, builders } = GROUPS[group], SIDES = ['compact', 'hegemony', 'rogue'], NAMES = { compact: 'Compact', hegemony: 'Hegemony', rogue: 'Rogue', frigate: 'Missile frigate' };
const name = (id) => NAMES[id] ?? id[0].toUpperCase() + id.slice(1);
const sideOf = (id) => SIDES[roles.indexOf(id) % 3];
const TURRETS = [-0.5, 0.35, -0.2, 0.2].map((yaw) => ({ yaw, pitch: 0.12, kick: 0, load: 0 }));

await withPage(out, async (page) => {
  const mid = Object.fromEntries(await page.evaluate((ids) => ids.map((i) => [i, window.enemyLooks.mid(i)]), roles));
  const ship = (id, o = {}) => ({ id, side: sideOf(id), ...o, state: { speed: 0.7, turrets: TURRETS, ...o.state } });
  const see = (id, dir, zoom = 1, aim = [0, 0, 0]) => ({ eye: dir.map((v) => v * mid[id] * 4.6), aim: aim.map((v) => v * mid[id]), fov: 27 / zoom });
  const save = async (file, tiles, w, h, o = {}) => writeFileSync(join(out, file), bytes(await page.evaluate((s) => window.enemyLooks.sheet(s), { tiles, w, h, type: 'image/jpeg', ...o })));
  const rows = (list, each) => { let y = 0; const tiles = list.flatMap((id) => { const row = each(id), h = row[0].h, w = Math.floor((W - GAP * (row.length - 1)) / row.length), at = y; y += h + GAP; return row.map((t, i) => ({ ...t, x: i * (w + GAP), y: at, w })); }); return [tiles, W, y - GAP]; };
  const quarter = [-0.6, 0.42, 0.72], ahead = [0.62, 0.32, -0.74], ahead_ = { sunAt: [0.55, 0.7, -0.45] };
  if (which.includes('sheet')) await save(`group-${group}-new-beside-today.jpg`, ...rows(roles, (id) => [{ h: 400, label: `${name(id)}: new`, ...see(id, quarter, 1.3), ships: [ship(id)] }, { h: 400, label: 'Today', ...see(id, quarter, 1.3), ships: [ship(id, { old: true })] }]));
  if (which.includes('roles')) for (const id of roles) await save(`${id}.jpg`, ...rows([id, id], (() => { let n = 0; return () => (n++ ? [{ h: 560, label: 'About to attack', size: 24, ...see(id, ahead, 0.95), ...ahead_, ships: [ship(id, { state: { act: 1 } })] }, { h: 560, label: 'At rest', size: 24, ...see(id, ahead, 0.95), ...ahead_, ships: [ship(id)] }] : [{ h: 760, label: `${name(id)}, ${NAMES[sideOf(id)]}`, ...see(id, quarter, 1.15), ships: [ship(id)] }]); })()));
  if (which.includes('builders')) await save(`group-${group}-three-builders.jpg`, ...rows(builders.flatMap((id) => SIDES.map((side) => [id, side])), ([id, side]) => [{ h: 400, label: `${name(id)}, ${NAMES[side]}`, ...see(id, quarter), ships: [ship(id, { side })] }, { h: 400, ...see(id, ahead), ...ahead_, ships: [ship(id, { side })] }]));
  if (which.includes('fight')) {
    // The game's own pixels (70 degrees over a screen 1080 high, two to a point) round a squad 300 off, enlarged three times.
    const h = 640, fov = (2 * Math.atan((h / 3) * ((2 * Math.tan((35 * Math.PI) / 180)) / 1080) / 2) * 180) / Math.PI, small = roles.filter((id) => mid[id] < 12);
    const spots = small.map((id, i) => ({ id, at: [((i % 4) - 1.5 + (i > 3 ? 0.4 : 0)) * 34, (i > 3 ? -17 : 17) + (i % 2) * 6, -300], turn: [[0.1, -0.35, 0.2, 0.15, -0.2, 0.25, -0.15, 0.3][i % 8], [2.6, -2.3, 2.9, 1.2, 2.3, -2.4, -0.8, 0.5][i % 8], [0.2, -0.3, 0.1, 0.15, -0.2, 0.25, 0.1, 0][i % 8]], length: 2, dist: 300, state: { act: i % 2 } }));
    const view = (old) => ({ eye: [0, 0, 0], aim: [0, 0, -300], fov, h, ratio: 2 / 3, ships: spots.map((s) => ship(s.id, { ...s, old })) });
    await save(`group-${group}-fight-300-off.jpg`, ...rows([0, 1], (n) => [{ ...view(Boolean(n)), label: n ? 'Today, the same places' : 'New, 300 off, enlarged three times' }]));
  }
  if (which.includes('outlines')) { // from ahead, the side, above and behind: a row a role, a column a builder and way
    const ways = [[0, 0, -1], [1, 0, 0], [0.001, 1, 0], [0, 0, 1]], S = 40, tiles = [];
    roles.forEach((id, r) => SIDES.forEach((side, b) => ways.forEach((d, j) => tiles.push({ x: (b * 4 + j) * 48 + b * 14, y: r * 48, w: S, h: S, flat: true, ratio: 4, eye: d.map((v) => v * mid[id] * 4.6), aim: [0, 0, 0], up: j === 2 ? [0, 0, -1] : [0, 1, 0], fov: 25, ships: [ship(id, { side, state: { act: 1 } })] }))));
    await save(`group-${group}-outlines-40px.png`, tiles, 12 * 48 + 28, roles.length * 48, { type: 'image/png' });
  }
  if (which.includes('cost')) for (const id of roles) for (const side of SIDES) console.log(JSON.stringify(await page.evaluate(([i, s]) => window.enemyLooks.count(i, s), [id, side])));
});
