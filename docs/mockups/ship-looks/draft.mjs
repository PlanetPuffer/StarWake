// Quick looks while drawing: node docs/mockups/ship-looks/draft.mjs <out dir> <id> [side] [view,view]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { buildPage } from './build.mjs';

const [out, id, side = 'compact', which = 'all'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const file = join(out, 'page.html');
await buildPage(file);
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 90000);
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => console.log('error', e.stack.slice(0, 800)));
  await page.goto(`file://${encodeURI(file)}`);
  const turrets = [[-0.7, 0.1], [0.7, 0.1], [-0.5, 0], [0.5, 0]].map(([yaw, pitch]) => ({ yaw, pitch, kick: 0, load: 0 }));
  const views = {
    quarter: { eye: [-6.5, 4.6, 8.5], aim: [0, -0.2, 0], fov: 34, w: 1000, h: 700 },
    front: { eye: [6.5, 3.2, -8.5], aim: [0, -0.1, 0], fov: 34, w: 1000, h: 700 },
    top: { eye: [0, 14, 0.01], aim: [0, 0, 0], fov: 34, w: 700, h: 700 },
    cruise: { eye: [0, 3.2, 11], aim: [0, 0, -40], fov: 70, w: 1000, h: 640 },
    boost: { eye: [0, 3.2, 11], aim: [0, 0, -40], fov: 88, w: 1000, h: 640, length: 5.6, state: { boost: 1, speed: 1 } },
    rear: { eye: [0, 3.2, 11], aim: [0, 0, 0], fov: 32, w: 1000, h: 640 },
    dark: { eye: [0, 3.2, 11], aim: [0, 0, 0], fov: 32, w: 1000, h: 640, sunAt: [0.3, 0.35, -0.9] },
    turn: { eye: [0, 3.2, 11], aim: [0, 0, 0], fov: 32, w: 1000, h: 640, state: { pitch: 1, yaw: 1, roll: 1, speed: 0.7 } },
    brake: { eye: [0, 3.2, 11], aim: [0, 0, 0], fov: 32, w: 1000, h: 640, length: 0.6, state: { brake: 1, act: 1, speed: 0.1 } },
    push: { eye: [0, 3.2, 11], aim: [0, 0, 0], fov: 32, w: 1000, h: 640, length: 5.6, state: { boost: 1, speed: 1 } },
  };
  for (const [name, v] of Object.entries(views)) {
    if (which !== 'all' && !which.split(',').includes(name)) continue;
    const url = await page.evaluate((o) => window.shipLooks.sheet({ w: o.w, h: o.h, tiles: [{ x: 0, y: 0, ...o }] }), { ...v, ships: [{ id, side, length: v.length ?? 2.1, state: { turrets, ...v.state } }] });
    writeFileSync(join(out, `${id}-${name}.png`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  console.log(JSON.stringify(await page.evaluate(([id, side]) => {
    const { redrawn, today, THREE } = window.shipLooks;
    const size = (o) => {
      const p = o.children[0].geometry.attributes.position, b = new THREE.Box3().setFromBufferAttribute(p), round = (v) => v.toArray().map((x) => +x.toFixed(2));
      let far = 0;
      for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
      return { min: round(b.min), max: round(b.max), far: +far.toFixed(2) };
    };
    const n = redrawn(id, { side });
    return { now: today(id, { side }).userData.count, fresh: n.userData.count, afar: redrawn(id, { side, fine: false }).userData.count, ...size(n) };
  }, [id, side])));
} finally {
  clearTimeout(stop);
  await browser.close();
}
