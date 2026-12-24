// What drawing a frame costs the page's own code, two builds in turn: `node tests/tools/drawcost.mjs --against <a
// checkout, or origin's branch or commit>`, or `--html before=x.html,after=y.html`. For a change meant to spare the
// processor in drawing, with nothing drawn differently (the graphics chip's side is gpuframe.mjs's, a whole second of
// play heat.mjs's).
//
// `placed` is the matrices a frame composes from a place, turn and size, and those it multiplies. A checkout named by its
// folder is built there, over its dist/.
//
//   --scenes a,b     gamepage.mjs's (default fullbattle,battle,space); each is measured as it stands and again turned
//                    `away`, the way it faces behind it          --html a=x.html,...   (default: this checkout's build)
//   --rounds N       rounds, the builds in turn (default 6)      --frames N            frames a reading (default 120)
//   --size WxH       the window (default 1728x1000)              --ratio N             the device pixel ratio (default 2)
//   --software       draw with no graphics chip, as a machine without one must: on GitHub (`npm run remote -- drawcost
//                    --branch b -- --against main --software --size 480x270 --ratio 1`)
//
// Each build stands in the same scene, its fight held still, and draws it over and over at the screen's pace. For each:
//   million          processor instructions a frame of the page's process, all its threads (macOS; the least of the rounds)
//   ms               the time a frame takes the page's main thread (the least)
//   placed           matrices worked out a frame: one or two for every object three places
//   whole            the first two for a whole frame of play (the sim, the ships, the HUD and the drawing), as a yardstick
// Another program running hardly moves the instructions, and moves the milliseconds a lot.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { checkout } from './checkout.mjs';
import { SCENES, builtPage, openGame, root, setScene } from './gamepage.mjs';

const o = { scenes: ['fullbattle', 'battle', 'space'], html: null, against: null, rounds: 6, frames: 120, software: false, size: [1728, 1000], ratio: 2 };
for (let argv = process.argv.slice(2); argv.length;) {
  const flag = argv.shift(), value = () => argv.shift() ?? (() => { throw new Error(`${flag} needs a value`); })();
  if (flag === '--scenes') o.scenes = value().split(',');
  else if (flag === '--html') o.html = value().split(',').map((s) => s.split('='));
  else if (flag === '--against') o.against = value();
  else if (flag === '--size') o.size = value().split('x').map(Number);
  else if (flag === '--ratio') o.ratio = Number(value());
  else if (flag === '--rounds') o.rounds = Number(value());
  else if (flag === '--frames') o.frames = Number(value());
  else if (flag === '--software') o.software = true;
  else throw new Error(`unknown option ${flag}`);
}
for (const s of o.scenes) if (!SCENES[s]) throw new Error(`no scene "${s}"; there are: ${Object.keys(SCENES).join(', ')}`);
const dir = mkdtempSync(join(tmpdir(), 'starwake-drawcost-')), counter = join(dir, 'cpuwork');
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
if (o.against) {
  const base = checkout(o.against);
  try {
    execFileSync(process.execPath, [join(base.root, 'build.mjs')], { cwd: base.root, stdio: 'ignore' });
    copyFileSync(join(base.root, 'dist', 'starwake.html'), join(dir, 'before.html'));
  } finally {
    base.gone();
  }
  o.html = [['before', join(dir, 'before.html')], ['now', builtPage()]];
}
o.html ??= [['now', builtPage()]];

const counts = process.platform === 'darwin' && spawnSync('cc', [join(root, 'tests/tools/cpuwork.c'), '-o', counter]).status === 0;
/** The instructions process `pid` has run, in millions; NaN where they cannot be read. */
const instructions = (pid) => (counts ? Number(execFileSync(counter, [String(pid)], { encoding: 'utf8' })) / 1e6 : NaN);

/** Page code: `frames` animation frames, each doing `what`. */
const run = (tab, what, frames) => tab.evaluate(`(async () => {
  const sw = starwake;
  for (let i = 0; i < ${frames}; i++) { await new Promise(requestAnimationFrame); ${what}; }
})()`);
const DRAW = 'sw.gfx.render()', PLAY = 'sw.advance(1 / 60)';
/** Page code: the ship turned about on the spot, its fight a sixtieth of a second on. */
const ABOUT = `(() => {
  const sw = starwake, f = sw.sim.player.flight, up = f.position.clone().set(0, 1, 0);
  f.quaternion.multiply(f.quaternion.clone().setFromAxisAngle(up, Math.PI));
  f.velocity.set(0, 0, 0);
  sw.aim.reset(f.quaternion);
  sw.advance(1 / 60);
})()`;
/** How many matrices a frame's drawing composes and multiplies. */
const placings = (tab) => tab.evaluate(() => {
  const sw = starwake, proto = sw.gfx.camera.matrix.constructor.prototype, { compose, multiplyMatrices } = proto;
  let composed = 0, multiplied = 0;
  proto.compose = function (...a) { composed++; return compose.apply(this, a); };
  proto.multiplyMatrices = function (...a) { multiplied++; return multiplyMatrices.apply(this, a); };
  sw.gfx.render();
  Object.assign(proto, { compose, multiplyMatrices });
  return `${composed}+${multiplied}`;
});

const builds = [];
try {
  for (const [name, file] of o.html) {
    const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: !o.software }) });
    builds.push({ name, browser });
    const tab = await openGame(browser, file, o), system = await browser.newBrowserCDPSession(), cdp = await tab.context().newCDPSession(tab);
    await cdp.send('Performance.enable');
    const pids = (await system.send('SystemInfo.getProcessInfo')).processInfo.filter((p) => p.type === 'renderer').map((p) => p.id);
    const read = async () => {
      const { metrics } = await cdp.send('Performance.getMetrics');
      return [pids.reduce((sum, pid) => sum + instructions(pid), 0), metrics.find((m) => m.name === 'TaskDuration').value * 1000];
    };
    Object.assign(builds.at(-1), { tab, read });
  }
  console.log(`a frame, the least of ${o.rounds} rounds of ${o.frames}, ${o.size.join('x')} at ${o.ratio}x${o.software ? ', drawn in software' : ''}`);
  console.log(['scene'.padEnd(18), 'build'.padEnd(10), 'million', 'ms', 'placed', 'whole million', 'whole ms', 'load'].map((s, i) => (i < 2 ? s : s.padStart(15))).join(''));
  for (const scene of o.scenes) {
    for (const { tab } of builds) await setScene(tab, SCENES[scene]);
    for (const way of ['', ' away']) {
      for (const b of builds) {
        if (way) await b.tab.evaluate(ABOUT);
        await run(b.tab, DRAW, 200); // compiled, by the browser's compiler and the page's
        b.placed = await placings(b.tab);
        b.least = [Infinity, Infinity, Infinity, Infinity];
      }
      const measure = async (b, what, at) => {
        const from = await b.read();
        await run(b.tab, what, o.frames);
        (await b.read()).forEach((v, i) => { b.least[at + i] = Math.min(b.least[at + i], (v - from[i]) / o.frames); });
      };
      for (let r = 0; r < o.rounds; r++) for (const b of r % 2 ? builds : [...builds].reverse()) await measure(b, DRAW, 0);
      for (let r = 0; r < 2; r++) for (const b of builds) await measure(b, PLAY, 2);
      for (const { name, least, placed } of builds) console.log([(scene + way).padEnd(18), name.padEnd(10), least[0].toFixed(2).padStart(15), least[1].toFixed(3).padStart(15), placed.padStart(15), least[2].toFixed(2).padStart(15), least[3].toFixed(3).padStart(15), loadavg()[0].toFixed(1).padStart(15)].join(''));
    }
  }
} finally {
  for (const { browser } of builds) await browser.close();
}
