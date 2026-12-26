// Draws the pictures of the vehicles that attack Cairn: node docs/mockups/vehicle-look/draw.mjs <out dir> [A] [B] [C] [seat] [outlines] [facts]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { openPage, root, toDock } from '../../../tests/tools/gamepage.mjs';

const TITLES = { A: 'A. Twin hulls', B: 'B. Lifters', C: 'C. Splayed arms' }, NAVY = { compact: 'Compact', hegemony: 'Hegemony' }, KINDS = ['tank', 'siege', 'flak'], WORDS = ['Tank', 'Siege gun', 'Flak track'];
const [out, ...asked] = process.argv.slice(2), wants = (n) => !asked.length || asked.includes(n), sides = Object.keys(NAVY);
mkdirSync(out, { recursive: true }); mkdirSync(join(root, 'dist'), { recursive: true });
const { outputFiles: [{ text }] } = await build({ entryPoints: [join(root, 'docs/mockups/vehicle-look/page.js')], bundle: true, format: 'esm', write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
const file = join(root, 'dist', 'vehicle-look.html');
writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script')));
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const tab = await openPage(browser, file, { size: [1400, 800], ratio: 2 });
  tab.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
  tab.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
  await toDock(tab);
  await tab.waitForFunction(() => starwake.landWhole, null, { timeout: 90000 });
  await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
  const look = (o, size) => tab.evaluate(([o, s]) => yard.look(o, s), [o, size]), ground = (x, z) => tab.evaluate(([x, z]) => yard.height(x, z), [x, z]);
  /** `cells` ({ x, y, w, h, url, title, words: [[text, x share]] }) laid out as one picture. */
  const sheet = async (name, [w, h], cells) => {
    const url = await tab.evaluate(async ([w, h, cells]) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
      g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
      for (const { x, y, w: a, h: b, url, title, words = [], font = 34, ink = '#fff' } of cells) {
        if (url) g.drawImage(await createImageBitmap(await (await fetch(url)).blob()), x, y, a, b);
        g.fillStyle = ink; g.font = `600 ${font}px system-ui`; g.textAlign = 'left';
        if (title) g.fillText(title, x + 18, y - font * 0.78);
        g.textAlign = 'center'; g.font = `600 ${Math.round(font * 0.9)}px system-ui`;
        if (words.length) { g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 8; for (const [t, at] of words) g.fillText(t, x + a * at, y + b - font); g.shadowBlur = 0; }
      }
      return c.toDataURL('image/jpeg', 0.9);
    }, [w, h, cells]);
    writeFileSync(join(out, name), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  };
  if (wants('facts')) for (const f of await tab.evaluate(() => yard.facts())) console.log(JSON.stringify(f));
  for (const way of ['A', 'B', 'C'].filter(wants)) {
    // Both navies' three on the east landing ground, the wall behind them; then the three packed, under the ship they come in.
    const [X, Z] = [405, -10], y = await ground(X, Z), cells = [];
    for (const [i, side] of sides.entries()) cells.push({ x: 0, y: 60 + i * 810, w: 1400, h: 750, title: i ? `${NAVY[side]}` : `${TITLES[way]}: ${NAVY[side]}`, words: WORDS.map((t, n) => [t, [0.2, 0.5, 0.8][n]]), url: await look({ things: KINDS.map((kind, n) => ({ name: `${way} ${side} ${kind}`, at: [X, Z + (1 - n) * 14.5], yaw: -Math.PI / 2 - 0.62 })), eye: [X + 27, y + 11.5, Z], look: [X - 4, y + 1.6, Z], fov: 52 }, [1400, 750]) });
    for (const [i, side] of sides.entries()) cells.push({ x: i * 702, y: 1680, w: 698, h: 430, font: 28, title: 'Packed, beside their dropship', url: await look({ things: [{ name: `dropship ${side}`, at: [X - 2, Z + 14], yaw: 0, up: 5 }, ...KINDS.map((kind, n) => ({ name: `${way} ${side} ${kind}`, act: 0, at: [X + 16, Z + 3 + n * 10.5], yaw: 0 }))], eye: [X + 46, y + 24, Z - 14], look: [X + 5, y + 2, Z + 13], fov: 46 }, [698, 430]) });
    await sheet(`direction-${way}.jpg`, [1400, 2110], cells);
  }
  if (wants('seat')) {
    // Two squads going for the wall's east side, their other ships over the city; you come in from over the landing ground, about 250 off.
    const cells = [], spots = [[334, 48], [314, 12], [336, -26], [362, 30], [352, 2], [368, -34]], eye = [548, 300, -100], to = [334, 222, 6];
    for (const [r, way] of ['A', 'B', 'C'].entries()) {
      const force = (side) => [...spots.map((at, i) => ({ name: `${way} ${side} ${KINDS[i % 3]}`, at, yaw: Math.PI / 2 + [0.1, -0.05, 0, 0.12, 0, -0.1][i] })), { name: `dropship ${side}`, at: [392, 74], yaw: Math.PI / 2 - 0.3, up: 30 },
        { name: `gunboat ${side}`, seen: [-8, 28, 105], yaw: 2.3, roll: 0.2 }, { name: `strafer ${side}`, seen: [-19, 19.5, 72], yaw: 2.6, roll: 0.35 }, { name: `frigate ${side}`, seen: [78, 33, 118], yaw: 1.1, roll: -0.15 }];
      const y = 56 + r * 922, view = (side, part, size) => look({ things: force(side), eye, look: to, fov: 70, part }, size);
      cells.push({ x: 0, y, w: 1400, h: 540, title: `${TITLES[way]}, from your seat`, url: await view('hegemony', [0.5, 0.52, 1.25], [1400, 540]) });
      for (const [i, side] of sides.toReversed().entries()) cells.push({ x: i * 702, y: y + 544, w: 698, h: 316, font: 30, words: [[`${NAVY[side]}, closer`, 0.24]], url: await view(side, [0.475, 0.555, 4.6], [698, 316]) });
    }
    await sheet('from-your-seat.jpg', [1400, 2766], cells);
  }
  if (wants('outlines')) {
    const cells = [], [w, h] = [230, 210], left = 20;
    for (const [r, way] of ['A', 'B', 'C'].entries()) for (const [s, side] of sides.entries()) for (const [n, kind] of KINDS.entries()) for (const [v, from] of ['above', 'side'].entries()) {
      const x = left + v * 690 + n * w, y = 110 + r * 480 + s * h;
      cells.push({ x, y, w, h, url: await tab.evaluate(([m, f, w, h]) => yard.outline(m, f, [w, h], 14), [`${way} ${side} ${kind}`, from, w, h]), font: 26, ...(!s && { title: n || v ? WORDS[n] : `${way}  ${WORDS[n]}` }) });
    }
    cells.push({ x: 20, y: 60, title: 'From above: Compact, then Hegemony', font: 28 }, { x: 710, y: 60, title: 'From the side', font: 28 });
    await sheet('outlines.jpg', [1400, 1510], cells);
  }
} finally { await browser.close(); }
