// The flight HUD's mock-ups: today's HUD and three new layouts over the same frames of the real game.
//
//   npm run shot -- flight-hud --side <side> --seed 7 --sector 8 --gpu --fonts --size <WxH> --out <dir>/<side>-<WxH> > <dir>/<side>-<WxH>.log
//   node docs/mockups/flight-hud/make.mjs collect <dir>          the frames (as JPEGs; with today's HUD at one size) and what the HUD said in them, into this folder
//   node docs/mockups/flight-hud/make.mjs draw <out> [filter]    every picture (layout-state-side-size.png), from the installed Chrome
//   node docs/mockups/flight-hud/make.mjs test <out>             the reading test's screens, a different kit on each
//   node docs/mockups/flight-hud/make.mjs sheets <out> <dir>      a portrait sheet a layout, for a phone, from the pictures in <dir>
//
// index.html draws one picture: ?layout=a|b|c&state=quiet|tender|busy-dark|busy-sun|busy-sunlow&side=compact&size=1728x1117.
// The marks on ships (brackets, names, edge arrows) are the game's own, taken from its SVG; only what stands round them is redrawn.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';
import { CONSUMABLE_ICONS, MODULE_ICONS } from '../../../src/ui/deckmodel.js';

const here = dirname(fileURLToPath(import.meta.url));
const [what, dir, filter = ''] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
try {
  if (what === 'collect') {
    const states = {};
    mkdirSync(join(here, 'frames'), { recursive: true });
    const page = await browser.newPage();
    for (const log of readdirSync(dir).filter((f) => /^\w+-\d+x\d+\.log$/.test(f))) {
      const key = log.slice(0, -4);
      for (const line of readFileSync(join(dir, log), 'utf8').split('\n')) {
        if (!line.trim().startsWith('HUD {')) continue;
        const state = JSON.parse(line.trim().slice(4));
        states[`${state.name}-${key}`] = state;
        for (const kind of key === 'compact-1728x1117' ? ['bare', 'today'] : ['bare']) {
          const png = readFileSync(join(dir, key, `flight-hud-${state.name}-${kind}.png`)).toString('base64');
          const jpeg = await page.evaluate(async (b64) => {
            const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
            const c = document.createElement('canvas');
            c.width = bitmap.width; c.height = bitmap.height;
            c.getContext('2d').drawImage(bitmap, 0, 0);
            return c.toDataURL('image/jpeg', 0.86).split(',')[1];
          }, png);
          writeFileSync(join(here, 'frames', `${state.name}-${key}-${kind}.jpg`), Buffer.from(jpeg, 'base64'));
        }
      }
    }
    writeFileSync(join(here, 'data.js'), `// Written by make.mjs collect: what the HUD said in each frame, and the game's own icons.\nwindow.HUD = ${JSON.stringify({ states, icons: { ...MODULE_ICONS, ...CONSUMABLE_ICONS } })};\n`);
    console.log(Object.keys(states).join('\n'));
  } else if (what === 'test') {
    mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1728, height: 1117 } });
    for (const [name, layout, state, v] of [['1', 'today', 'busy-sun', 0], ['2', 'b', 'busy-dark', 1], ['3', 'a', 'busy-sun', 2], ['4', 'c', 'busy-sunlow', 3], ['5', 'today', 'busy-dark', 0], ['6', 'c', 'busy-dark', 4], ['7', 'b', 'busy-sun', 5], ['8', 'a', 'busy-dark', 6]]) {
      await page.goto(`${pathToFileURL(join(here, 'index.html'))}?layout=${layout}&state=${state}&v=${v}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: join(dir, `screen-${name}.png`) });
    }
  } else if (what === 'sheets') {
    mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    for (const layout of ['today', 'a', 'b', 'c']) {
      await page.goto(`${pathToFileURL(join(here, 'sheet.html'))}?layout=${layout}&from=${pathToFileURL(resolve(filter))}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: join(dir, `sheet-${layout}.jpg`), type: 'jpeg', quality: 88, fullPage: true });
    }
  } else {
    const { states } = new Function(`const window = {}; ${readFileSync(join(here, 'data.js'), 'utf8')}; return window.HUD;`)();
    mkdirSync(dir, { recursive: true });
    for (const key of Object.keys(states)) for (const layout of ['today', 'a', 'b', 'c']) {
      const name = `${layout}-${key}`, { width, height, side, name: state } = states[key];
      if (layout === 'today' && !key.endsWith('compact-1728x1117')) continue;
      if (!new RegExp(filter).test(name)) continue;
      const page = await browser.newPage({ viewport: { width, height } });
      page.on('pageerror', (e) => console.error(`${name}: ${e.message}`));
      await page.goto(`${pathToFileURL(join(here, 'index.html'))}?layout=${layout}&state=${state}&side=${side}&size=${width}x${height}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: join(dir, `${name}.png`) });
      console.log(name, await page.evaluate(() => window.report ?? ''));
      await page.close();
    }
  }
} finally {
  await browser.close();
}
