// The owner's pictures: a sheet for each shape (satellites docked; out, from the same view at the same size; from below
// with its bay open; beside your ship) and one of the three side by side.
//   node docs/mockups/wave-fort/pictures.mjs <out dir> [organ|hammerhead|citadel|contact2 ...]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openStudio } from '../../../scripts/studio/open.mjs';

const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error('node docs/mockups/wave-fort/pictures.mjs <out dir> [organ|hammerhead|citadel|contact2 ...]');
const wanted = (n) => !only.length || only.includes(n);

const LOOKS = [
  { id: 'organ', title: 'A. The Organ', words: ['A broad fortress faced with horns. Its sound comes out of them.'], from: [0.38, 0.22, -1] },
  { id: 'hammerhead', title: 'B. The Hammerhead', words: ['A long armoured hull with a wide head that carries the emitters.'], from: [0.16, 0.24, -1] },
  { id: 'citadel', title: 'C. The Citadel', words: ['A length of city wall on a deep keel, bastions and a keep on top.'], from: [0.36, 0.24, -1] },
];

const studio = await openStudio('docs/mockups/wave-fort/design.js', { size: [1600, 1000] });
/** Run `code` in the page with a fresh stage lit from `bearing`. */
const shoot = (code, arg, bearing = -0.2) => studio.tab.evaluate(`(() => { studio.stand(${bearing}); const w = waveFort, arg = ${JSON.stringify(arg ?? null)}; ${code} })()`);
const save = async (file, title, words, rows) => {
  const url = await studio.tab.evaluate(([t, w, r]) => waveFort.compose(t, w, r), [title, words, rows]);
  writeFileSync(join(out, file), Buffer.from(url.split(',')[1], 'base64'));
  console.log(file);
};

try {
  await studio.sky('rose', 0.9);
  const fronts = [];
  for (const look of LOOKS) {
    // The satellites out, each flown forward and outward from its berth; the camera that fits that fits the docked one too.
    const pair = await shoot(`
      const { unit, berths } = w.FORTS.find((f) => f.id === arg.id);
      const sats = berths.map((b) => {
        const n = [-Math.sin(b.yaw), 0, -Math.cos(b.yaw)], side = Math.sign(b.at[0]) || 1;
        return [arg.id + ' satellite ' + (berths.indexOf(b) + 1), { spot: [(b.at[0] + n[0] * 9 + side * 7) * unit, b.at[1] * 1.9 * unit, (b.at[2] + n[2] * 9 - 3) * unit], yaw: b.yaw }];
      });
      const list = [[arg.id + ' out'], ...sats.filter((s, i) => Math.cos(berths[i].yaw) > -0.5)];
      w.stage(list);
      w.frame(list, arg.from, 1.02);
      const away = w.take();
      w.stage([[arg.id]]);
      w.redraw();
      return { away, docked: w.take() };`, look);
    fronts.push(pair.docked);
    if (!wanted(look.id)) continue;
    const below = await shoot(`const n = arg.id + ' open'; w.stage([[n]]); w.frame([[n]], [arg.from[0], -0.85, -0.75], 1.0); return w.take();`, look);
    const beside = await shoot(`
      const { unit } = w.FORTS.find((f) => f.id === arg.id), ship = [-34 * unit, -18 * unit, -22 * unit];
      const list = [[arg.id], ['your ship', { spot: ship, yaw: -0.5 }]];
      w.stage(list);
      w.frame(list, [0.62, 0.2, -0.75], 1.12);
      return w.take([['your ship, to scale', ship, 70, 30]]);`, look);
    await save(`${look.id}.jpg`, look.title, look.words, [
      [{ url: pair.docked, label: 'Satellites docked' }],
      [{ url: pair.away, label: 'Satellites out: the fort is all still there' }],
      [{ url: below, label: 'From below: the guard bay open' }],
      [{ url: beside, label: 'Beside your ship' }],
    ]);
  }
  if (wanted('contact2')) {
    const urls = [];
    for (const look of LOOKS) urls.push(await shoot(`w.stage([[arg.id]]); w.frame([[arg.id]], arg.from, 1.02, 0.9); return w.take([], 0.9);`, look));
    await save('contact2.jpg', 'Three heavy forts', [], [urls.map((url, i) => ({ url, label: LOOKS[i].title }))]);
  }
} finally { await studio.close(); }
