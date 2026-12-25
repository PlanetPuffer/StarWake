// How light each model reads, by the warship designs' rule (the Arsenal's figures, unless a model asks its own: the
// Ghost's spec asks 35 and 27): half of its own pixels,
// seen from four sides, over a lightness (CIE L*) under two of the game's skies, and over a lower one under the dimmest.
import { openStudio } from './open.mjs';

/** What the Arsenal's spec asks: under the rose and the blue sky, and under the dark one. A design may ask more (`tone` on its model). */
export const TONE = Object.freeze({ bright: 32, dim: 25 });
const EYES = [[[1, 0.3, -0.9], 0.9], [[1, 0.1, 0], 1.1], [[-1, 0.3, 0.9], -2.5], [[-0.3, -0.55, -1], 0.9]];
const middle = (count) => { let left = count.reduce((a, b) => a + b, 0) / 2; return count.findIndex((n) => (left -= n) <= 0); };

/** For each of `models` (check.js) in the open `studio`: `{ name, half: { rose, blue, dark }, dim: [{ sky, half, asked }] }`. */
export async function tonesIn(studio, models) {
  const counts = new Map(models.map((m) => [m.name, {}]));
  for (const sky of ['rose', 'blue', 'dark']) {
    await studio.sky(sky, EYES[0][1]);
    for (const [eye, bearing] of EYES) {
      const got = await studio.tab.evaluate(([names, eye, bearing]) => {
        studio.stand(bearing);
        return names.map((name) => { studio.put(name); return studio.tone(eye); });
      }, [models.map((m) => m.name), eye, bearing]);
      got.forEach((count, i) => { const of = counts.get(models[i].name); of[sky] = of[sky] ? of[sky].map((n, l) => n + count[l]) : count; });
    }
  }
  return models.map((m) => {
    const asked = { ...TONE, ...m.tone }, half = Object.fromEntries(Object.entries(counts.get(m.name)).map(([sky, count]) => [sky, middle(count)]));
    const dim = Object.entries(half).map(([sky, v]) => ({ sky, half: v, asked: sky === 'dark' ? asked.dim : asked.bright })).filter((s) => s.half < s.asked);
    return { name: m.name, half, dim };
  });
}

/** The same for `models` that `module` exports, in a studio of their own. */
export async function tones(module, models) {
  const studio = await openStudio(module);
  try { return await tonesIn(studio, models); } finally { await studio.close(); }
}

/** One of `tones` in plain words. */
export const toneLine = ({ name, half, dim }) => `${name}: ${dim.length ? `too dark: ${dim.map((s) => `half of it under L* ${s.half} (asked ${s.asked}) under the ${s.sky} sky`).join(', ')}` : 'reads'} (half over ${half.rose} rose, ${half.blue} blue, ${half.dark} dark)`;
