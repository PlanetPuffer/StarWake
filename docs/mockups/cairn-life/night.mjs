// The same moments of the attack on Cairn at noon and at midnight, and how well the enemy stands out in each:
//   node docs/mockups/cairn-life/night.mjs <out dir>
// "Stands out": how far what is drawn in the enemy's place differs from what is drawn round it, 0 to 255, in light and in colour.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from '../../../tests/tools/gamepage.mjs';
import { openLife } from './open.mjs';

const out = process.argv[2]; mkdirSync(out, { recursive: true });
const life = await openLife({ size: [1280, 720], ratio: 1 }), { tab } = life;
try {
  await launch(tab);
  for (const what of ['ground', 'air']) {
    const foe = await tab.evaluate((w) => life.fight(w), what);
    for (const [name, hour] of [['noon', 12], ['sunset', 16.6], ['dusk', 18], ['midnight', 0]]) {
      const seen = await tab.evaluate((h) => life.fightAt(h), hour), png = await tab.screenshot({ type: 'png' }); writeFileSync(`${out}/${what}-${name}.png`, png);
      const marks = await tab.evaluate(async ([url, list]) => {
        const img = await createImageBitmap(await (await fetch(url)).blob()), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
        return list.map(({ role, x, y, r, d }) => {
          const R = Math.max(3, Math.min(60, r * 0.7)), S = Math.ceil(R * 2.6), px = g.getImageData(Math.round(x - S), Math.round(y - S), S * 2, S * 2).data, inn = [], round = [];
          for (let j = 0; j < S * 2; j++) for (let i = 0; i < S * 2; i++) { const k = (j * S * 2 + i) * 4, q = Math.hypot(i - S, j - S); (q < R ? inn : q > R * 1.7 && q < S ? round : []).push([px[k], px[k + 1], px[k + 2]]); }
          const mean = (l) => [0, 1, 2].map((k) => l.reduce((a, p) => a + p[k], 0) / l.length), m = mean(round), off = inn.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2])).sort((a, b) => a - b);
          return { role, d: Math.round(d), out: Math.round(off[Math.floor(off.length * 0.75)]), lum: Math.round(mean(inn).reduce((a, b) => a + b) / 3), back: Math.round(m.reduce((a, b) => a + b) / 3) };
        });
      }, [`data:image/png;base64,${png.toString('base64')}`, seen]);
      console.log(what, foe, name, marks.sort((a, b) => a.d - b.d).slice(0, 7).map((m) => `${m.role ?? '?'}@${m.d}: ${m.out} (${m.lum} on ${m.back})`).join(' | '));
    }
  }
} finally { await life.close(); }
