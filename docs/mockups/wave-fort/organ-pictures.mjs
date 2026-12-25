// The Organ's pictures: the fort (organ3.jpg), its Anvil (anvil-1..3.jpg) and its blast (organ-blast.jpg).
//   node docs/mockups/wave-fort/organ-pictures.mjs <out dir> [organ3|anvil|organ-blast ...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openStudio } from '../../../scripts/studio/open.mjs';
import { PAGE } from './organ-page.mjs';

const [out = 'dist/wave-fort', ...only] = process.argv.slice(2), wanted = (n) => !only.length || only.includes(n);
mkdirSync(out, { recursive: true });
const studio = await openStudio('docs/mockups/wave-fort/design.js', { size: [1600, 1000] });
try {
  await studio.sky('rose', 0.9);
  await studio.tab.evaluate(PAGE);
  const shot = (code, aspect) => studio.tab.evaluate(([code, aspect]) => { const o = window.organ; o.clear(); const made = new Function('o', 'w', 'aspect', code)(o, waveFort, aspect) ?? {}; const { marks = [], sound = [], hud = [] } = Array.isArray(made) ? { marks: made } : made; waveFort.redraw(); waveFort.blasts(sound, o.turn); return waveFort.take(marks, aspect, hud); }, [code, aspect]);
  // A phone reads no picture taller than about twice its width: rows past that go on a further, numbered page.
  const sheet = async (name, title, words, rows) => {
    const pages = [[]];
    let height = 0;
    for (const row of rows) {
      const tall = 1600 / row.length / row[0][1] + 78;
      if (height && height + tall > 3050) { pages.push([]); height = 0; }
      pages.at(-1).push(row);
      height += tall;
    }
    for (const [i, page] of pages.entries()) {
      const made = [];
      for (const row of page) { const panels = []; for (const [label, aspect, code] of row) panels.push({ label, url: await shot(code, aspect) }); made.push(panels); }
      const many = pages.length > 1, url = await studio.tab.evaluate(([t, l, r]) => waveFort.compose(t, l, r), [many ? `${title} (${i + 1} of ${pages.length})` : title, i ? [] : words, made]);
      const file = join(out, `${name}${many ? `-${i + 1}` : ''}.jpg`);
      writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      console.log(file);
    }
  };
  const fort = (opts, pose, dir, fill = 1.03) => `const f = o.fort(${opts}); f.pose(${pose}); w.frame([f.root], ${dir}, ${fill}, aspect);`;

  if (wanted('organ3')) {
    // As it fires: the aft-canted banks burst to hold it, the keel's puff to correct.
    const holding = `const f = o.fort(); f.pose({ jets: [1, 1, 1, 0.8, 0.8, 1, 1, 0.9, 0.9], glow: [1, 0.35], t: 0.3 }); w.frame([f.root], [0.12, 0.95, -0.3], 1.02, aspect);`;
    await sheet('organ3', 'The Organ', ['A ram, a command tower, a long engine house; banks of jets to hold it.'], [
      [['From the side', 1.6, fort('{ yaw: -Math.PI / 2 }', '{}', '[0, 0.06, -1]', 1.02)]],
      [['Jets firing as a blast leaves: they hold it still', 1.6, holding]],
      [['From the front quarter', 1.1, fort('', '{}', '[0.45, 0.16, -1]')], ['From behind', 1.1, fort('{ yaw: Math.PI }', '{}', '[-0.45, 0.3, -1]')]],
    ]);
  }

  if (wanted('anvil')) {
    const one = (yaw, roll = 0) => `const g = o.guard('anvil', [0, 0, 0], ${yaw}, 0, '', ${roll}); g.aim(0); w.frame([g.body], [0, 0.12, -1], 1.08, aspect);`;
    await sheet('anvil', 'The Anvil, redrawn', ['A long wedge: tines forward, engines aft, flat under.'], [
      [['From the front quarter', 1.25, one(-0.65)], ['From the side', 1.25, one(-Math.PI / 2)]],
      [['From above', 1.25, one(-Math.PI / 2, 1.35)], ['From below', 1.25, one(-Math.PI / 2, -1.35)]],
      [['Beside the Fork and your ship', 1.6, `const ship = o.ship([0, -1.5, 0], Math.PI - 0.6); const a = o.guard('anvil', [11.5, 0, 0], 0.95), b = o.guard('fork', [-10, 0, 0], -0.55); a.aim(-0.5); w.frame([a.body, ship, b.body], [0, 0.3, -1], 1.14, aspect); return [['Anvil', [11.5, 3, 0], 90], ['your ship', o.middle(ship), 110], ['Fork', [-10, 3.8, 0], 110]];`]],
      [['Braking: its flank jets', 1.6, `const g = o.guard('anvil', [0, 0, 0], -0.75); w.anvilJets(g); w.frame([g.body], [0, 0.55, -1], 1.3, aspect);`]],
    ]);
    const trio = (kind, side) => `const g = o.guard('${kind}', [0, 0, 0], -0.75, 0, '${side}'); g.aim(0.4); w.frame([g.body], [0, 0.24, -1], 1.08, aspect);`;
    const paints = (kind, name, aspect) => [[`${name}: Compact`, aspect, trio(kind, 'compact')], ['Hegemony', aspect, trio(kind, 'hegemony')], ['Bloom', aspect, trio(kind, 'bloom')]];
    // Both as your seat's camera sees them that far off, and that picture enlarged.
    const far = (d, zoom) => `const you = [0, 0, -${d}]; const a = o.guard('anvil', [6, 0, 0], -1.0), b = o.guard('fork', [-7, 0, 0], -0.4); w.camera([0, 3, -${d}], [0, 0, 0], ${zoom > 1 ? `2 * Math.atan(Math.tan((35 * Math.PI) / 180) / ${zoom}) * 180 / Math.PI` : 70});`;
    await sheet('anvil-3', 'In each side\'s paint, and far off', [], [
      paints('anvil', 'Anvil', 1),
      paints('fork', 'Fork', 0.85),
      [['300 off, as on screen', 1.25, far(300, 1)], ['the same, enlarged 8 times', 1.25, far(300, 8)]],
      [['600 off, as on screen', 1.25, far(600, 1)], ['the same, enlarged 8 times', 1.25, far(600, 8)]],
    ]);
  }

  // The blast: filling, leaving, then from the side, from your seat and from a satellite.
  if (wanted('organ-blast')) {
    // The fort side on, its great horn toward the picture's left, throwing that way.
    const side = (flown, charge) => `const f = o.fort({ yaw: -Math.PI / 2 }); f.pose({ glow: [${charge}], shake: [${charge}], t: 0.31 }); const mouth = [95, 3, 14], to = [1100, 3, 14];`;
    const near = `w.camera([190, 40, -440], [170, -5, 0], 40);`;
    const seat = (flown) => `const f = o.fort(); f.pose({ glow: [0], t: 0.3 }); const mouth = [14, 3, -95], you = [0, -20, -520]; o.ship(you, Math.PI); o.seat(you, Math.PI); return { hud: [['+', 0.5, 0.47, '#bfe6ff']], sound: [o.flight(mouth, you, ${flown} / Math.hypot(14, 23, 425))] };`;
    const sat = `const f = o.fort(); f.pose({ out: [1, 1, 1, 1, 1, 1], shut: [1, 1, 1, 1, 1, 1], t: 0.3 }); const p = f.berths[0].sat.position, from = [p.x * w.UNIT, p.y * w.UNIT, p.z * w.UNIT - 12], to = [from[0] + 260, from[1] - 40, from[2] - 420]; w.camera([from[0] - 150, from[1] + 50, from[2] - 130], [from[0] + 30, from[1] - 10, from[2] - 68], 58); return { sound: [o.flight(from, to, 190 / Math.hypot(260, 40, 420), 0.7)] };`;
    await sheet('organ-blast', 'The blast, with its weight', ['Only the front hurts: radius 8 + 0.04 a unit flown.'], [
      [['1 s before: the mouth fills', 1.25, `${side(0, 1)} ${near}`], ['Leaving: squeezed into the front', 1.25, `${side(35, 0)} ${near} return { sound: [o.flight(mouth, to, 32 / 1005)] };`]],
      [['From the side: the front, its ripples, its column', 2, `${side(330, 0)} w.camera([260, 90, -700], [200, -20, 0], 40); return { sound: [o.flight(mouth, to, 330 / 1005)] };`]],
      [['From your seat: on its way', 1.25, seat(300)], ['Thrown by a satellite', 1.25, sat]],
    ]);
  }

} finally { await studio.close(); }
