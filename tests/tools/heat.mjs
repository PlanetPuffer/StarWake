// What a second of the game costs, screen by screen, on a display of a given rate: `npm run heat` (or `node
// tests/tools/heat.mjs`) plays the built game in a headless Chrome on the real GPU and prints, for each second, the frames
// drawn, the GPU's milliseconds, the watts it draws (the whole machine's: close other things that draw), and the CPU's:
// the page's main thread, all of the page's process, Chrome's GPU process (what the page's drawing costs the CPU), and the
// watts the CPU spends on those two processes alone (what else runs hardly moves these: trust them before its milliseconds).
// macOS only (the GPU's time is what the kernel counts for Chrome's GPU process).
//
//   --scenes a,b        only these (--list names them)            --quality high,low   the qualities (default high)
//   --hz N              the display's rate (default 120)          --limit 60,display   the frame rate setting (default 60)
//   --rounds N          rounds, interleaved (default 3)           --seconds N          seconds a reading (default 4)
//   --ratio N           the device pixel ratio (default 2)        --size WxH           the window (default 1728x1000)
//   --html a=x.html,b=y.html   compare builds (each a dist/starwake.html) instead of this checkout's; one from before the
//                       setting ignores --limit
//   --hour H            the hour the day at your base goes on from (default 10)
//   --sound             with the sound on (`page` has its thread), to a speaker that is only a timer
//
// Each reading is the least of the rounds, the watts their middle one (what else runs sets the chip's clock, up or down) and
// then the least (whatever else draws only adds to them: with other builds running, trust that over many rounds),
// and the load is the machine's highest one-minute average beside them: past the number of cores, trust the frames before
// the CPU's milliseconds.
//
// Headless Chrome shows 60 frames a second whatever the screen, so the display is stood in for: the page's animation
// frames come from a timer at --hz (a page's timers keep up to about 200), and frames past 60 are drawn and never put on
// the page, which leaves out some of what a real 120 Hz screen costs. A page with CSS animations still runs those at 60.
// The GPU clocks itself down when it has little to do, so half the frames may take more than half the milliseconds: the
// watts say what that is worth.
import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { LIMIT, keeper, startChrome, within } from '../../scripts/chrome.mjs';
import { SCENES, builtPage, launch, openPage, root, setScene, toDock } from './gamepage.mjs';

/** Page code: animation frames `hz` times a second, each stamped with its refresh; one that comes late waits for the next. */
const DISPLAY = (hz) => `(() => {
  const period = 1000 / ${hz};
  let waiting = new Map(), id = 0, timer = 0, shown = -1;
  const tick = () => {
    timer = 0;
    shown = Math.max(shown + 1, Math.floor(performance.now() / period));
    const due = waiting;
    waiting = new Map();
    for (const fn of due.values()) fn(shown * period);
  };
  const plan = () => { timer ||= setTimeout(tick, Math.max(0, (Math.max(shown, Math.floor(performance.now() / period)) + 1) * period - performance.now())); };
  window.requestAnimationFrame = (fn) => { waiting.set(++id, fn); window.__asked = (window.__asked ?? 0) + 1; plan(); return id; };
  window.cancelAnimationFrame = (n) => { waiting.delete(n); };
})()`;

/** Page code: the frames each canvas draws, counted by the clears that begin them, in \`__frames\`: the game's, and any other's. */
const COUNT = `(() => {
  window.__frames = { game: 0, preview: 0 };
  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const gl = getContext.call(this, kind, ...rest);
    if (kind !== 'webgl2' || !gl || gl.__counted) return gl;
    gl.__counted = true;
    const name = this.id === 'game' ? 'game' : 'preview', { bindFramebuffer, clear } = gl;
    let screen = true;
    gl.bindFramebuffer = function (target, buffer) { if (target !== gl.READ_FRAMEBUFFER) screen = !buffer; bindFramebuffer.call(gl, target, buffer); };
    gl.clear = function (mask) { if (screen) __frames[name]++; clear.call(gl, mask); };
    return gl;
  };
})()`;

const press = (code) => `window.dispatchEvent(new KeyboardEvent('keydown', { code: '${code}' }))`;
const play = (code) => async (tab) => {
  await toDock(tab);
  await launch(tab);
  await setScene(tab, code);
};
const running = `starwake.sim.invincible = true; starwake.loop.setPaused(false);`;
const tabOf = (name, then = '') => async (tab) => {
  await toDock(tab);
  await tab.evaluate(`document.querySelector('#dock [data-act="tab"][data-tab="${name}"]').click(); ${then}`);
};
const toCity = async (tab) => {
  await toDock(tab);
  await tab.evaluate(`document.querySelector('#dock .dock-view').click()`);
};
/** Each screen: how to reach it (`open`), and page code that sets it going once the quality is set (`go`). */
const SCREENS = {
  ...Object.fromEntries(Object.entries(SCENES).filter(([name]) => name !== 'warp').map(([name, code]) => [name, { open: play(code), go: running }])),
  route: { open: play(SCENES.warp), go: running },
  paused: { open: play(SCENES.space), go: `${running} ${press('Escape')}` },
  pausedbattle: { open: play(SCENES.battle), go: `${running} ${press('Escape')}` },
  over: { open: play(SCENES.space), go: `${running} ${press('Escape')}; document.getElementById('btn-endrun').click();` },
  title: { open: async () => {}, go: '' },
  sides: { open: (tab) => tab.click('#screen'), go: '' },
  shop: { open: toDock, go: '' },
  loadout: { open: tabOf('loadout'), go: '' },
  encounters: { open: tabOf('encounters'), go: '', saved: { progress: { side: 'compact', defeated: { dart: 5, gunboat: 5, carrier: 1 } } } },
  war: { open: tabOf('war'), go: '' },
  takeoff: { // over your whole base, low, round the tower for as long as it is watched
    open: async (tab) => {
      await toDock(tab);
      await tab.evaluate(() => { starwake.showBase('full', 'strip'); document.querySelector('.dock-launch').click(); });
      await tab.waitForFunction(() => starwake.takeoff.phase === 'air', null, { timeout: 20000 });
      await tab.evaluate(() => {
        const sw = starwake, f = sw.sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, up = new V(0, 1, 0);
        setInterval(() => {
          const turn = Math.atan2(f.position.z, f.position.x) + 0.5, to = new V(Math.cos(turn) * 260, 270, Math.sin(turn) * 260);
          sw.aim.quaternion.rotateTowards(f.quaternion.clone().setFromRotationMatrix(new M().lookAt(f.position, to, up)), 0.05);
        }, 33);
      });
      await tab.waitForTimeout(9000); // in from the strip
    },
    go: '',
  },
  cityview: { open: toCity, go: '' }, // the dock's View city, turning
  citystill: { open: async (tab) => { await tab.emulateMedia({ reducedMotion: 'reduce' }); await toCity(tab); }, go: '' }, // …and at rest
};

function options(argv) {
  const o = { scenes: ['space', 'battle', 'city', 'route', 'paused', 'title', 'shop', 'encounters'], quality: ['high'], limit: ['60'], hz: 120, rounds: 3, seconds: 4, hour: 10, ratio: 2, size: [1728, 1000], html: null, sound: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
    if (flag === '--list') { console.log(Object.keys(SCREENS).join('\n')); process.exit(0); }
    else if (flag === '--scenes') o.scenes = value().split(',');
    else if (flag === '--quality') o.quality = value().split(',');
    else if (flag === '--limit') o.limit = value().split(',');
    else if (flag === '--hz') o.hz = Number(value());
    else if (flag === '--rounds') o.rounds = Number(value());
    else if (flag === '--seconds') o.seconds = Number(value());
    else if (flag === '--ratio') o.ratio = Number(value());
    else if (flag === '--size') o.size = value().split('x').map(Number);
    else if (flag === '--hour') o.hour = Number(value());
    else if (flag === '--sound') o.sound = true;
    else if (flag === '--html') o.html = value().split(',').map((s) => s.split('='));
    else throw new Error(`unknown option ${flag}`);
  }
  for (const s of o.scenes) if (!SCREENS[s]) throw new Error(`no screen "${s}"; there are: ${Object.keys(SCREENS).join(', ')}`);
  return o;
}

/** The GPU time process `pid` has used so far, in ms, as the kernel counts it. */
function gpuMs(pid) {
  const out = spawnSync('ioreg', ['-c', 'AGXDeviceUserClient', '-r', '-w', '0', '-d', '1'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout;
  let ns = 0, found = false;
  for (const client of out.split('+-o ')) {
    if (!client.includes(`"pid ${pid},`)) continue;
    found = true;
    for (const [, n] of client.matchAll(/"accumulatedGPUTime"=(\d+)/g)) ns += Number(n);
  }
  if (!found) throw new Error('no GPU time for Chrome: this tool reads what macOS counts on an Apple GPU');
  return ns / 1e6;
}

const readers = {}; // each reader's program, built the first time; null: it would not build
function built(name, ...libraries) {
  if (readers[name] === undefined) {
    const dir = mkdtempSync(join(tmpdir(), 'starwake-heat-')), program = join(dir, name);
    process.on('exit', () => rmSync(dir, { recursive: true }));
    spawnSync('cc', [join(root, `tests/tools/${name}.c`), '-o', program, ...libraries]);
    readers[name] = existsSync(program) ? program : null;
  }
  return readers[name];
}

/** The watts the graphics chip draws over `seconds` (see gpuwatts.c), NaN where it cannot be read. */
async function gpuWatts(seconds) {
  const reader = built('gpuwatts', '-framework', 'CoreFoundation', '-lIOReport');
  return reader ? promisify(execFile)(reader, [String(seconds)]).then((r) => Number(r.stdout), () => NaN) : NaN;
}

/** The joules the CPU has spent on the processes `pids` so far (see cpujoules.c), NaN where it cannot be read. */
function cpuJoules(pids) {
  const reader = built('cpujoules'), lines = reader ? spawnSync(reader, pids.map(String), { encoding: 'utf8' }).stdout.trim().split('\n') : [];
  return lines.length === pids.length ? lines.reduce((sum, line) => sum + Number(line.split(' ')[0]) / 1e9, 0) : NaN;
}

/** One screen of the build in `file`, `{ frames, asked, gpu, watts, main, page, chrome, cpuwatts }` a second, in a browser of its own. */
async function read(file, name, quality, limit, o) {
  const screen = SCREENS[name];
  // A Chrome that stalls or crashes is ended and the reading taken again in a fresh one (scripts/chrome.mjs).
  const camera = keeper((browser) => browser, () => startChrome({ args: o.sound ? ['--disable-audio-output'] : [] }));
  const measure = async (browser) => {
    const saved = { ...screen.saved, frameRate: limit, ...(o.sound && { volume: { music: 1, effects: 1, off: false }, muted: false }) }; // `muted`: a build from before the two volumes
    const scripts = [DISPLAY(o.hz), COUNT, `for (const [k, v] of Object.entries(${JSON.stringify(saved)})) localStorage.setItem('starwake:' + k, JSON.stringify(v));`];
    const tab = await openPage(browser, file, { ...o, scripts, passes: true });
    await screen.open(tab);
    await tab.evaluate(`if (starwake.gfx.quality !== '${quality}') starwake.gfx.setQuality('${quality}'); ${screen.go}`);
    await tab.waitForTimeout(1500);
    const system = await browser.newBrowserCDPSession(), cdp = await tab.context().newCDPSession(tab);
    await cdp.send('Performance.enable');
    const sample = async () => {
      const { processInfo } = await system.send('SystemInfo.getProcessInfo');
      const { metrics } = await cdp.send('Performance.getMetrics');
      const gpu = processInfo.find((p) => p.type === 'GPU');
      return {
        t: performance.now(), ...(await tab.evaluate(() => ({ frames: __frames.game + __frames.preview, asked: window.__asked ?? 0 }))),
        main: metrics.find((m) => m.name === 'TaskDuration').value * 1000,
        page: processInfo.filter((p) => p.type === 'renderer').reduce((sum, p) => sum + p.cpuTime, 0) * 1000,
        chrome: gpu.cpuTime * 1000, gpu: gpuMs(gpu.id), cpuwatts: cpuJoules([gpu, ...processInfo.filter((p) => p.type === 'renderer')].map((p) => p.id)),
      };
    };
    const a = await sample();
    const drawn = (await Promise.all([gpuWatts(o.seconds), tab.waitForTimeout(o.seconds * 1000)]))[0];
    const b = await sample(), seconds = (b.t - a.t) / 1000;
    return { ...Object.fromEntries(Object.keys(b).map((k) => [k, (b[k] - a[k]) / seconds])), watts: drawn, load: loadavg()[0] };
  };
  try {
    return await camera.use(`${name} ${quality} ${limit}`, (browser) => within(LIMIT.set + o.seconds, 'a reading', measure(browser)));
  } finally {
    await camera.end();
  }
}

const COLUMNS = ['frames', 'asked', 'gpu', 'watts', 'least', 'main', 'page', 'chrome', 'cpuwatts', 'load'];
const o = options(process.argv.slice(2));
if (process.platform !== 'darwin') throw new Error('macOS only: it reads the GPU time the kernel counts');
o.html ??= [['now', builtPage()]];
cpuJoules([process.pid]); // its reader built before the first second is timed
console.log(`a second on a ${o.hz} Hz display, ${o.size.join('x')} at ${o.ratio}x, the least of ${o.rounds} (watts: the middle, load: the most); ms but for the frames and the animation frames asked for`);
console.log(['screen'.padEnd(13), 'build'.padEnd(24), ...COLUMNS.map((c) => c.padStart(c.length > 7 ? 10 : 8))].join(''));
for (const scene of o.scenes) {
  const rows = o.html.flatMap(([name, file]) => o.quality.flatMap((q) => o.limit.map((l) => ({ label: `${name} ${q} ${l}`, args: [file, scene, q, l, o], readings: [] }))));
  for (let r = 0; r < o.rounds; r++) for (const row of rows) row.readings.push(await read(...row.args));
  for (const { label, readings } of rows) {
    const reading = COLUMNS.map((c) => {
      const list = readings.map((x) => x[c === 'least' ? 'watts' : c]).sort((a, b) => a - b);
      return list[c.endsWith('watts') ? list.length >> 1 : c === 'load' ? list.length - 1 : 0];
    });
    console.log([scene.padEnd(13), label.padEnd(24), ...reading.map((v, i) => v.toFixed(i < 2 ? 0 : COLUMNS[i] === 'cpuwatts' ? 2 : 1).padStart(COLUMNS[i].length > 7 ? 10 : 8))].join(''));
  }
}
