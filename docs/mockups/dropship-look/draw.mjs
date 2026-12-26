// Draws the dropships' pictures: node docs/mockups/dropship-look/draw.mjs <out dir> [sheet] [look [claw|jaw|raft] ...]
// `sheet` is the owner's; `look` a quick one of each ship flying, half open, landed, behind and above, to work from.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bytes, onYard } from './bench.mjs';
import { NAVIES, WAYS } from './design.js';
import { aboard } from './scene.js';

const [out, ...asked] = process.argv.slice(2), only = Object.keys(WAYS).filter((w) => asked.includes(w)), ways = only.length ? only : Object.keys(WAYS);
mkdirSync(out, { recursive: true });
await onYard(async (tab) => {
  const shot = (o, size) => tab.evaluate(([o, s]) => yard.shot(o, s), [o, size]), ground = (x, z) => tab.evaluate(([x, z]) => yard.height(x, z), [x, z]);
  /** `cells` ({ x, y, w, h, url, title (over it), says (on it, at its foot), font }) laid out as one picture. */
  const sheet = async (name, [w, h], cells, quality = 0.88) => writeFileSync(join(out, name), bytes(await tab.evaluate(async ([w, h, cells, quality]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    for (const { x, y, w: a, h: b, url, title, says, font = 30 } of cells) {
      if (url) g.drawImage(await createImageBitmap(await (await fetch(url)).blob()), x, y, a, b);
      g.fillStyle = '#fff';
      if (title) { g.font = `700 ${Math.round(font * 1.15)}px system-ui`; g.fillText(title, x + 18, y - font * 0.95); }
      if (says) { g.font = `600 ${font}px system-ui`; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 10; for (let i = 0; i < 2; i++) g.fillText(says, x + 18, y + b - font * 0.95); g.shadowBlur = 0; }
    }
    return c.toDataURL('image/jpeg', quality);
  }, [w, h, cells, quality])));
  const X = 420, Z = -10, y0 = await ground(X, Z);
  /** A ship over the landing ground, the eye [right, up, back] of it as it faces the wall. */
  const view = (way, side, act, high, [ex, ey, ez], look, fov, size, more = {}) => shot({ things: aboard(way, side, { at: [X, Z], high: y0 + high, yaw: Math.PI / 2, tilt: more.tilt ?? [0, 0], pose: { act, burn: more.burn ?? (act ? 0 : 15), turrets: more.turrets ?? [{ yaw: 0.5, pitch: 0.25 }, { yaw: -0.4, pitch: 0.3 }] }, load: more.load }), eye: [X + ez, y0 + ey, Z + ex], look: [X + look[2], y0 + look[1], Z + look[0]], fov, shade: [[X, Z], 75] }, size);
  if (asked.includes('look')) for (const way of ways) {
    const cells = [], w = 700, h = 440;
    for (const [r, side] of NAVIES.entries()) for (const [i, a] of [[0, 45, [-62, 62, -62], [0, 62, 0], 50], [0.72, 0, [-58, 34, -66], [0, 14, -4], 52], [1, 0, [-50, 20, -72], [0, 14, -4], 52], [0.3, 30, [58, 70, 74], [0, 46, 0], 50]].entries()) cells.push({ x: (i % 2) * w, y: r * 2 * h + Math.floor(i / 2) * h, w, h, url: await view(way, side, ...a, [w, h]) });
    await sheet(`look-${way}.jpg`, [w * 2, h * 4], cells, 0.8);
  }
});
