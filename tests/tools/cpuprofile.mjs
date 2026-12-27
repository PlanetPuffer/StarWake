// Where the page's CPU time goes in a running scene, function by function: `node tests/tools/cpuprofile.mjs [--scenes
// space,battle] [--seconds 6] [--top 25] [--html x.html]`. Plays the scene at 60 frames a second on High in a headless Chrome on the GPU and
// prints the functions with the most time of their own, and with what they call, in ms of each second. Ratios are to be
// trusted, not the milliseconds: a profiler slows what it watches. The built game's names are its own only if it is not
// minified (it is not). For the whole cost, Chrome's GPU process and the watts, see heat.mjs.
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SCENES, builtPage, openGame, setScene } from './gamepage.mjs';

const o = { scenes: ['space', 'battle'], seconds: 6, top: 25, html: null };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
  if (flag === '--scenes') o.scenes = value().split(',');
  else if (flag === '--seconds' || flag === '--top') o[flag.slice(2)] = Number(value());
  else if (flag === '--html') o.html = value();
  else throw new Error(`unknown option ${flag}`);
}
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, o.html ?? builtPage(), { size: [1728, 1000], ratio: 2 });
  const cdp = await tab.context().newCDPSession(tab);
  await cdp.send('Profiler.enable');
  for (const scene of o.scenes) {
    await setScene(tab, SCENES[scene]);
    await tab.evaluate(() => { starwake.sim.invincible = true; starwake.loop.setPaused(false); });
    await tab.waitForTimeout(1500);
    await cdp.send('Profiler.start');
    await tab.waitForTimeout(o.seconds * 1000);
    const { profile: { nodes, samples, timeDeltas } } = await cdp.send('Profiler.stop');
    const byId = new Map(nodes.map((n) => [n.id, n])), parent = new Map(nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])));
    const name = ({ callFrame: c }) => `${c.functionName || '(nameless)'}:${c.lineNumber + 1}`, own = new Map(), all = new Map();
    samples.forEach((id, i) => {
      const ms = timeDeltas[i] / 1000 / o.seconds, seen = new Set();
      own.set(name(byId.get(id)), (own.get(name(byId.get(id))) ?? 0) + ms);
      for (let at = id; at; at = parent.get(at)) { const n = name(byId.get(at)); if (!seen.has(n)) { seen.add(n); all.set(n, (all.get(n) ?? 0) + ms); } }
    });
    const list = (map) => [...map].filter(([n]) => !/^\((idle|root)\)/.test(n)).sort((a, b) => b[1] - a[1]).slice(0, o.top);
    const [mine, whole] = [list(own), list(all)];
    console.log(`${scene}: ms a second${' '.repeat(28)}of its own  |  with what it calls`);
    mine.forEach(([n, ms], i) => console.log(`  ${n.slice(0, 44).padEnd(46)}${ms.toFixed(1).padStart(6)}  |  ${whole[i] ? whole[i][0].slice(0, 44).padEnd(46) + whole[i][1].toFixed(1).padStart(6) : ''}`));
    await tab.evaluate(() => starwake.loop.setPaused(true));
  }
} finally {
  await browser.close();
}
