// The owner's pictures: one for each idea (its front, its other state, beside your ship, its attack from your seat) and
// one of the three side by side.   node docs/mockups/wave-fort/pictures.mjs <out dir> [bell|choir|stack|contact ...]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openStudio } from '../../../scripts/studio/open.mjs';

const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error('node docs/mockups/wave-fort/pictures.mjs <out dir> [bell|choir|stack|contact ...]');
const wanted = (n) => !only.length || only.includes(n);
const studio = await openStudio('docs/mockups/wave-fort/design.js', { size: [1600, 900] });

/** Run `code` in the page with a fresh stage lit from `bearing`. */
const shoot = (code, arg, bearing = 0.9) => studio.tab.evaluate(`(() => { studio.stand(${bearing}); const w = waveFort, arg = ${JSON.stringify(arg ?? null)}; ${code} })()`);
const front = (name, from, aspect = 0) => shoot(`w.stage([[arg.name]]); w.frame([[arg.name]], arg.from, 1.04, arg.aspect); return w.take([], arg.aspect);`, { name, from, aspect });
const beside = (name, spot = [60, -110, -250]) => shoot(`
  const list = [[arg.name], ['your ship', { spot: arg.spot, yaw: -0.5 }]];
  w.stage(list);
  w.frame(list, [1, 0.14, -0.42], 1.04);
  return w.take([['you', arg.spot, 90, 34]]);`, { name, spot });
const save = async (file, title, words, rows) => {
  const url = await studio.tab.evaluate(([t, w, r]) => waveFort.compose(t, w, r), [title, words, rows]);
  writeFileSync(join(out, file), Buffer.from(url.split(',')[1], 'base64'));
  console.log(file);
};

try {
  await studio.sky('rose', 0.9);
  const fronts = {};
  fronts.bell = await front('bell', [0.62, 0.24, -1]);
  fronts.choir = await front('choir', [0.45, 0.42, -1]);
  fronts.stack = await front('stack open', [0.55, 0.3, -1]);

  if (wanted('bell')) {
    const attack = await shoot(`
      const [fort] = w.stage([['bell']]);
      const axis = [fort[0], fort[1]], z = fort[2] - 440, R = 150;
      const you = [axis[0], axis[1] - R + 7, z];
      w.stage([['bell'], ['your ship', { spot: you, yaw: Math.PI }]]);
      w.camera([you[0], you[1] + 17, z - 50], [fort[0], you[1] + 62, fort[2]], 62);
      // A front grows as it goes: the one that has reached you is the widest.
      const rings = [{ r: R, at: 8, gap: 0.25, open: -Math.PI / 2, wide: 15 }, { r: 128, at: 150, gap: 0.62, open: -Math.PI / 2 + 0.55, wide: 18 }, { r: 108, at: 290, gap: 0.75, open: -Math.PI / 2 - 0.65, wide: 17 }];
      for (const q of rings) w.ring({ c: [...axis, z + q.at], r: q.r, wide: q.wide, gap: q.gap, open: q.open });
      w.waves();
      return w.take([['you, in the gap', you, -84]]);`);
    await save('bell.jpg', '1. The Bell', ['A drum fort behind one dish of twelve armoured petals. Its horn sings into the dish.', 'Its sound goes past shields, straight to the hull.'], [
      [{ url: fronts.bell, label: 'Open: it fires' }],
      [{ url: await front('bell shut', [0.62, 0.24, -1]), label: 'Shut: an armoured bud' }, { url: await beside('bell'), label: 'Beside your ship' }],
      [{ url: attack, label: 'From your seat: three rings, fly through each gap' }],
    ]);
  }

  if (wanted('choir')) {
    const out_ = await shoot(`
      const list = [['choir out'], ['satellite 1', { spot: [-300, 70, -190], yaw: -0.7 }], ['satellite 2', { spot: [330, 40, -130], yaw: 0.8 }], ['satellite 3', { spot: [70, -100, -330], yaw: 0.15 }]];
      w.stage(list);
      w.frame(list, [0.15, 0.5, -1], 1.04);
      return w.take();`);
    const attack = await shoot(`
      const you = [0, 0, 0], a = [-150, 4, 235], b = [150, 4, 235];
      w.stage([['choir out', { spot: [0, 35, 640] }],
        ['satellite 1', { spot: a, yaw: Math.atan2(150, 235) }], ['satellite 2', { spot: b, yaw: -Math.atan2(150, 235) }],
        ['satellite 3', { spot: [-250, 120, 520], yaw: 0.4 }], ['your ship', { spot: you, yaw: Math.PI }]]);
      w.camera([0, 66, -74], [0, -8, 170], 62);
      w.voices({ c: [a, b], wave: 46, shifts: [0, 0.5], from: 75, far: 340, tall: 9, y: -3 });
      w.waves();
      return w.take([['you', you, 66], ['quiet lane', [0, -3, 62], 70], ['loud where they cross', [-80, -3, 40], 90]]);`);
    await save('choir.jpg', '2. The Choir', ['A many-sided fort on a docking spine. Three small satellites leave its rim,', 'take station round you and sing. Fly the quiet lanes between.'], [
      [{ url: fronts.choir, label: 'At rest: all three in their cradles' }],
      [{ url: out_, label: 'Its singers leave' }, { url: await beside('choir', [60, -70, -250]), label: 'Beside your ship' }],
      [{ url: attack, label: 'From your seat: two voices cross, fly the quiet lane' }],
    ]);
  }

  if (wanted('stack')) {
    const attack = await shoot(`
      const [fort] = w.stage([['stack open']]);
      const low = fort[1] - 3.0 * 8, high = fort[1] + 12.6 * 8, z = fort[2] - 540, you = [fort[0] + 230, (low + high) / 2, z];
      w.stage([['stack open'], ['your ship', { spot: you, yaw: Math.PI }]]);
      w.camera([you[0], you[1] + 8, z - 30], [fort[0] + 140, you[1] - 2, fort[2]], 62);
      for (const y of [low, high]) for (const r of [185, 320, 445, 515, 562]) w.level({ c: [fort[0], y, fort[2]], r, wide: r > 400 ? 50 : 42 });
      w.waves();
      return w.take([['you', you, -110], ['wave over you', [fort[0] + 330, high, fort[2] - 320], 80], ['wave under you', [fort[0] + 330, low, fort[2] - 320], -110]]);`);
    await save('stack.jpg', '3. The Stack', ['A tall mast with five sounding discs, each at its own height.', 'Its waves are flat sheets: fly between the levels.'], [
      [{ url: fronts.stack, label: 'Discs open: it fires' }],
      [{ url: await front('stack', [0.55, 0.3, -1]), label: 'Discs shuttered' }, { url: await beside('stack'), label: 'Beside your ship' }],
      [{ url: attack, label: 'From your seat: two discs fire, stay between' }],
    ]);
  }

  if (wanted('contact')) {
    const three = [['bell', [0.62, 0.24, -1]], ['choir', [0.45, 0.42, -1]], ['stack open', [0.55, 0.3, -1]]];
    const urls = [];
    for (const [name, from] of three) urls.push(await front(name, from, 0.8));
    await save('contact.jpg', 'Three wave forts', ['All attack with sound, which goes past shields to the hull.'], [urls.map((url, i) => ({ url, label: ['1. The Bell', '2. The Choir', '3. The Stack'][i] }))]);
  }
} finally { await studio.close(); }
