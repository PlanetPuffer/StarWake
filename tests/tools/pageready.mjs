// How long the page takes: `node tests/tools/pageready.mjs [before=x.html after=y.html] [--rounds n] [--profile]` opens the
// built game (or the builds named) in turn in a headless Chrome on the GPU and prints, in ms from the page's own start and in
// the middle of the rounds: when the title answers a click (`ready`), when your base is drawn behind it (`base`), and the
// longest the page stood still in between (`held`). `--profile`: what the time goes on instead, by function, its callees in it.
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { builtPage, openPage } from './gamepage.mjs';

const args = process.argv.slice(2), rounds = Number(args[args.indexOf('--rounds') + 1]) || 5, profile = args.includes('--profile');
const named = args.filter((a) => a.includes('=')).map((a) => a.split('='));
const builds = named.length ? named : [['now', builtPage()]];
const WATCH = `(() => { window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); })()`;
const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];

const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  const seen = new Map(builds.map(([name]) => [name, []]));
  for (let i = 0; i < (profile ? 1 : rounds); i++) for (const [name, file] of builds) {
    const tab = await openPage(browser, resolve(file), { size: [1728, 1000], ratio: 2, scripts: [WATCH], profile });
    await tab.waitForFunction(() => window.starwake.sim, null, { timeout: 60000 });
    await tab.waitForTimeout(600);
    const at = await tab.evaluate(() => ({ ready: performance.getEntriesByName('ready')[0]?.startTime ?? performance.getEntriesByName('base')[0]?.startTime ?? null, base: performance.getEntriesByName('base')[0]?.startTime ?? null, long: window.__long }));
    seen.get(name).push({ ready: at.ready, base: at.base, held: Math.max(0, ...at.long.filter(([t]) => t > (at.ready ?? 0)).map(([, d]) => d)), whole: at.long.reduce((n, [, d]) => n + d, 0) });
    if (profile) console.log(await tab.stopProfile());
    await tab.context().close();
  }
  for (const [name, list] of seen) console.log(`${name.padEnd(10)} ready ${middle(list.map((s) => s.ready)).toFixed(0)}  base ${middle(list.map((s) => s.base)).toFixed(0)}  longest after ready ${middle(list.map((s) => s.held)).toFixed(0)}  page's own code in all ${middle(list.map((s) => s.whole)).toFixed(0)}`);
} finally {
  await browser.close();
}
