// The owner's pictures: one for each look (docked, satellites out, one satellite close, beside your ship) and one of the
// two attacks from your seat.   node docs/mockups/wave-fort/pictures.mjs <out dir> [spire|split|attacks ...]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openStudio } from '../../../scripts/studio/open.mjs';

const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error('node docs/mockups/wave-fort/pictures.mjs <out dir> [spire|split|attacks ...]');
const wanted = (n) => !only.length || only.includes(n);
const UNIT = 7.7, HEIGHTS = { spire: [-12.4, -6.4, -0.4, 5.6, 11.6, 17.6], split: [-12, -6, 0, 6, 12, 18] };

async function studioAt(size, work) {
  const studio = await openStudio('docs/mockups/wave-fort/design.js', { size });
  /** Run `code` in the page with a fresh stage lit from `bearing`. */
  const shoot = (code, arg, bearing = 0.9) => studio.tab.evaluate(`(() => { studio.stand(${bearing}); const w = waveFort, arg = ${JSON.stringify(arg ?? null)}; ${code} })()`);
  const save = async (file, title, words, rows) => {
    const url = await studio.tab.evaluate(([t, w, r]) => waveFort.compose(t, w, r), [title, words, rows]);
    writeFileSync(join(out, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log(file);
  };
  try { await studio.sky('rose', 0.9); await work(shoot, save); } finally { await studio.close(); }
}

const LOOKS = [
  { id: 'spire', title: 'A. The Spire', words: ['A wedge mast, six satellites on folding arms at six heights.', 'A docked satellite: that height sings.'], from: [0.8, 0.16, -1], side: [1, -1, -1, 1, -1, 1], near: [1.2, 0.5, -1] },
  { id: 'split', title: 'B. The Split Tower', words: ['The tower is its satellites: six wedges that close into one blade.', 'They slide out and leave a bare spine.'], from: [0.5, 0.16, -1], side: [-1, 1, -1, 1, -1, 1], near: [0.75, 0.42, -1] },
];

await studioAt([1600, 1600], async (shoot, save) => {
  for (const look of LOOKS) {
    if (!wanted(look.id)) continue;
    const { id } = look, tall = 0.66;
    const docked = await shoot(`w.stage([[arg.id]]); w.frame([[arg.id]], arg.from, 1.04, arg.tall); return w.take([], arg.tall);`, { id, from: look.from, tall });
    const spread = await shoot(`
      const list = [[arg.id + ' bare'], ...arg.spots.map((spot, i) => [arg.id + ' satellite ' + (i + 1), { spot, yaw: -0.3 * arg.side[i] }])];
      w.stage(list);
      w.frame(list, arg.from, 1.03, arg.tall);
      return w.take([], arg.tall);`, { id, side: look.side, from: [0.2, 0.14, -1], tall, spots: HEIGHTS[id].map((y, i) => [look.side[i] * (id === 'split' ? 172 : 140), y * UNIT + (i ? 0 : 34), -50]) });
    const close = await shoot(`const n = arg.id + ' satellite 3'; w.stage([[n]]); w.frame([[n]], arg.near, 1.06, 1); return w.take([], 1);`, { id, near: look.near });
    const beside = await shoot(`
      const list = [[arg.id], ['your ship', { spot: [-110, -120, -200], yaw: -0.5 }]];
      w.stage(list);
      w.frame(list, [1, 0.12, -0.55], 1.06, 1);
      return w.take([['your ship, to scale', [-110, -120, -200], 80, 34]], 1);`, { id });
    await save(`${id}.jpg`, look.title, look.words, [
      [{ url: docked, label: 'Docked' }, { url: spread, label: 'Satellites out' }],
      [{ url: close, label: 'One satellite' }, { url: beside, label: 'Beside your ship' }],
    ]);
  }
});

// The two attacks from the seat, drawn with the Split Tower.
if (wanted('attacks')) await studioAt([1600, 900], async (shoot, save) => {
  const band = 6 * UNIT, BEARING = -0.2;
  const wall = await shoot(`
    const [fort] = w.stage([['split away']]), band = arg.band;
    const y = (i) => fort[1] + arg.heights[i] * arg.unit, gap = y(2), z = fort[2] - 420, you = [fort[0] + 4, gap + 14, z - 230];
    w.stage([['split away'], ['your ship', { spot: you, yaw: Math.PI }]]);
    // Camera, ship and silent band in one line, so the ship is seen in the gap it is in.
    w.camera([fort[0] - 30, gap + 15, you[2] - 100], [fort[0], fort[1] + 4, fort[2]], 50);
    arg.heights.forEach((h, i) => { if (i !== 2) w.front({ y0: y(i) - band * 0.46, y1: y(i) + band * 0.46, line: (s) => [fort[0] + (s - 0.5) * 360, z + 150 * (s - 0.5) ** 2] }); });
    w.waves();
    return w.take([['you, in the silent band', you, -52]]);`, { band, heights: HEIGHTS.split, unit: UNIT }, BEARING);
  const two = await shoot(`
    const you = [0, 0, 0], a = [-200, 6, 190], b = [200, 6, 190], toYou = (p) => Math.atan2(-p[0], -p[2]) + Math.PI;
    w.stage([['split two away', { spot: [0, -55, 660] }], ['split satellite 2', { spot: a, yaw: toYou(a) }], ['split satellite 5', { spot: b, yaw: toYou(b) }], ['your ship', { spot: you, yaw: Math.PI }]]);
    w.camera([0, 190, -200], [0, -6, 140], 56);
    // One front from each, a single curve that has come as far as the edge of the lane.
    for (const p of [a, b]) {
      const side = Math.sign(p[0]), c = [p[0], 40], R = Math.abs(p[0]) - 62;
      w.front({ y0: -20, y1: 26, line: (s) => { const t = (s - 0.5) * 2.2; return [c[0] - side * R * Math.cos(t), c[1] + R * Math.sin(t)]; } });
    }
    w.waves();
    return w.take([['you, in the quiet lane', you, -62]]);`, null, BEARING);
  await save('attacks.jpg', 'The two attacks', ['Sound goes past shields, straight to the hull.'], [
    [{ url: wall, label: '1. The tower: a wall in six bands. A missing satellite leaves a gap.' }],
    [{ url: two, label: '2. Two satellites: one front each. Stay in the lane between.' }],
  ]);
});
