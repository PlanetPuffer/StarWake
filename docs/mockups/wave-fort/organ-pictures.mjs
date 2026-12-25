// The Organ's pictures: the fort (organ2.jpg), its sound (organ-attacks.jpg), and its two guards and turrets
// (organ-guards-1.jpg on).
//   node docs/mockups/wave-fort/organ-pictures.mjs <out dir> [organ2|organ-attacks|organ-guards ...]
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
  const shot = (code, aspect) => studio.tab.evaluate(([code, aspect]) => { const o = window.organ; o.clear(); const made = new Function('o', 'w', 'aspect', code)(o, waveFort, aspect) ?? {}; const { marks = [], sound = [] } = Array.isArray(made) ? { marks: made } : made; waveFort.redraw(); waveFort.blasts(sound, o.turn); return waveFort.take(marks, aspect); }, [code, aspect]);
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

  if (wanted('organ2')) await sheet('organ2', 'The Organ, less boxy', ['A bank of flared horns, a raked blade, a deep keel.'], [
    [['From the front quarter', 1.5, fort('', '{}', '[0.45, 0.16, -1]')]],
    [['From the side', 1.15, fort('{ yaw: Math.PI / 2 }', '{}', '[0, 0.1, -1]')], ['From behind', 1.15, fort('{ yaw: Math.PI }', '{}', '[-0.3, 0.24, -1]')]],
    [['Keel open: 3 Forks and 2 Anvils leave', 1.5, `const f = o.fort(); f.pose({ bay: 1, rails: 1, drop: 1, fly: 0.08 }); const u = w.UNIT, at = (p) => p.map((x) => x * u); w.camera(at([17, -33, -13]), at([-0.5, -21.5, 3]), 40);`]],
    [['Six satellites out, berths shut', 1.5, fort('', '{ out: [1, 1, 1, 1, 1, 1], shut: [1, 1, 1, 1, 1, 1] }', '[0.3, 0.16, -1]')]],
    [['Your ship before the great horn', 1.5, `const you = [92, -34, -112]; const ship = o.ship(you, Math.PI - 0.7); const f = o.fort(); w.frame([ship, f.horns[0].g], [0.22, 0.12, -1], 1.12, aspect); return [['your ship', o.middle(ship), 90, 44]];`]],
  ]);

  if (wanted('organ-attacks')) {
    // The great horn's mouth, where you were heading, and where you are once you have boosted clear.
    const horns = `const mouth = [14, 3, -100], aim = [-4, -24, -540], f = o.fort(); f.pose({ glow: [1, 0.35, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], shake: [1], t: 0.08 });`;
    const view = () => `w.camera([10, 2, -640], [4, -20, -200], 44);`;
    await sheet('organ-attacks', 'The sound', ['No lanes, no quiet spots: fly out of its way.'], [
      [['The horns shudder and throw a blast ahead of you', 1.6, `${horns} const you = [-4, -24, -540]; o.ship(you, Math.PI); ${view()} return { marks: [['your ship', you, -90, 30]], sound: [{ ...o.flight(mouth, aim, 0.42), r: 38 }, { ...o.flight(mouth, aim, 0.3), r: 27, strength: 0.45 }] };`]],
      [['Boost clear: the blast passes where you would be', 1.6, `${horns} const you = [-50, -24, -530]; o.ship(you, Math.PI + 1.05); o.wake([-6, -25, -540], [-46, -24, -531], 0.8); ${view()} return { marks: [['your ship', you, -90, 30]], sound: [{ ...o.flight(mouth, aim, 0.93), r: 30 }, { ...o.flight(mouth, aim, 0.83), r: 26, strength: 0.4 }] };`]],
      [['Satellites throw smaller ones from the sides', 1.6, `const f = o.fort(); f.pose({ out: [1, 1, 1, 1, 1, 1], shut: [1, 1, 1, 1, 1, 1] }); const you = [0, -60, -430]; o.ship(you, Math.PI); w.camera([24, 60, -620], [-6, -30, -230], 50); const sat = (i) => { const p = f.berths[i].sat.position; return [p.x * w.UNIT, p.y * w.UNIT, p.z * w.UNIT]; }; return { marks: [['your ship', you, -90, 30]], sound: [{ ...o.flight(sat(0), you, 0.55), r: 30 }, { ...o.flight(sat(5), you, 0.62), r: 30 }] };`]],
    ]);
  }

  if (wanted('organ-guards')) {
    const one = (kind, yaw, pitch = 0) => `const g = o.guard('${kind}', [0, 0, 0], ${yaw}, ${pitch}); g.aim(0.5); w.frame([g.body], [0, 0.16, -1], 1.08, aspect);`;
    const alone = (kind, title, aspect) => [
      [[title, aspect, one(kind, -0.62)], ['from the side', aspect, one(kind, -Math.PI / 2)]],
      [['from behind', aspect, one(kind, Math.PI - 0.3)], ['from below', aspect, one(kind, -0.35, 1.05)]],
    ];
    const pair = (side) => `const ship = o.ship([0, -1.5, 0], Math.PI - 0.5); const a = o.guard('fork', [-10, 0, 0], -0.55, 0, '${side}'), b = o.guard('anvil', [11, 0, 0], 0.55, 0, '${side}'); b.aim(-0.3); w.frame([a.body, ship, b.body], [0, 0.24, -1], 1.14, aspect); return [['Fork', [-10, 3.8, 0], 100], ['your ship', o.middle(ship), 110], ['Anvil', [11, 3, 0], 90]];`;
    // The five just off the rails, stood clear before the keel so each is seen whole against the dark.
    const leaving = `const f = o.fort(); f.pose({ bay: 1, rails: 1, drop: 1 }); f.leaving.forEach((g, i) => { g.body.position.set((i - 2) * 2.7, -44 + Math.abs(i - 2) * 0.9, -22 + Math.abs(i - 2) * 1.2); g.body.rotation.y = (i - 2) * -0.22 - 0.25; }); w.frame(f.leaving.map((g) => g.body), [0.1, -0.22, -1], 1.5, aspect);`;
    const gun = (lift) => `const t = o.turret(0.75, ${lift}); w.frame([t], [0.25, 0.22, -1], 1.15, aspect);`;
    await sheet('organ-guards', 'The two guards', ['They leave five at a time: 3 Forks, 2 Anvils. 25 aboard.'], [
      ...alone('fork', 'THE FORK: light, quick', 0.9),
      ...alone('anvil', 'THE ANVIL: heavy, slow', 1.15),
      [['Side by side with your ship', 1.6, pair('')]],
      [['Five leave the bay: Fork, Anvil, Fork, Anvil, Fork', 1.6, leaving]],
      [['In Compact blue', 1.6, pair('compact')]],
      [['In Hegemony orange', 1.6, pair('hegemony')]],
      [['A blast passes: both ring and fire faster', 1.6, `const a = o.guard('fork', [7, 0.6, 0], -0.45), b = o.guard('anvil', [-6, -0.8, 0], 0.45); a.ringing(0.12, 1); b.ringing(0.31, 1); b.aim(-0.4); w.frame([a.body, b.body], [0, 0.18, -1], 1.22, aspect);`]],
      [['Fort turret, level', 1.2, gun(0)], ['lifted nearly straight up', 1.2, gun(1.45)]],
    ]);
  }
} finally { await studio.close(); }
