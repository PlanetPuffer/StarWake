// `npm run shot -- <scenario> [--side compact|hegemony|bloom] [--seed N] [--sector N] [--size WxH] [--out dir]
//                  [--port N] [--hour H] [--gpu] [--fonts] [--sheet] [--before dir]`   (`npm run shot -- --list` names the scenarios)
// `npm run shot -- --check [scenario ...]`
//
// A look at the game without a browser of your own: builds dist/ if it is stale, serves it on a free port (from 5290;
// never 5173, 5182 or 5183, which are the owner's), drives the installed Chrome headless with a fresh profile (no saved
// progress), sets up the scenario's game state, saves PNGs to `shots/` (gitignored) and prints their paths. The server
// and the browser are stopped when it ends, whatever happens. Exit code 1 on any failure, including a blank or black shot.
//
// Chrome is found in the usual places for macOS and Windows; set CHROME to its executable to use another. WebGL is drawn
// by software (SwiftShader) so every machine draws the same pixels; `--gpu` uses the real GPU instead. The page's web
// fonts are refused unless `--fonts` (a network fetch), which shows text at the widths a player sees.
//
// `--sheet` also writes `<out>/<scenario>-sheet.jpg`: all the shots, labelled, on one picture at most 1600 wide and
// under 300 KB, to look at instead of the PNGs. `--before <dir>` (another run's `--out`, say from main) puts each shot
// beside the same one from there, before on the left.
//
// `--hour H`: the hour at your base, 0 to 24, which stands still (noon unless given).
//
// `--check [scenario ...]` (none named: all of them) is for faults, not for looks: each scenario is played through with
// no picture taken, on the real GPU, in up to three browsers side by side, each at one at a time, and a scenario is given
// five minutes (and a second go in a fresh browser where the browser may be at fault, as a shot has). A scenario
// takes a slot of the machine's pool while it runs (test-slots.mjs). It ends with those that threw a page error, wrote `console.error` (a refused web font is none) or did not reach their
// state; exit code 1 if there is any.
//
// Determinism: `--seed N` seeds Math.random, restarted at the moment the run launches, and the loop is paused and driven
// in fixed steps, so the sector, its waves and its look repeat: two runs of boss and route gave byte-identical PNGs.
// Not repeatable: the ship's paint behind the title (drawn before the seed applies), and anything wall-clock timed that
// a shot might catch mid-way (CSS fades; a short wait lets them finish).
// Without --seed a random one is chosen and printed (`--check`: seed 1).
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMIT, keeper, lost, startChrome, within } from './chrome.mjs';
import { SCENARIOS } from './shot-scenarios.mjs';
import { fightSlot } from './test-slots.mjs';
import { SHEET, USAGE, checkReport, findChrome, holdHour, imageStats, isBlockedFont, isStale, parseArgs, pickPort, seededRandomSource, sheetLayout, sheetTries } from './shot-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist', 'starwake.html');
const CHECK_BROWSERS = 3, CHECK_SECONDS = 300; // --check: browsers side by side, and what one scenario may take
const STEP_TIMEOUT = 20000, BOOT_TIMEOUT = 60000; // the title stands over your whole base: drawn by software on a busy machine, that takes a while

const run = (cmd, args, opts = {}) => new Promise((ok, fail) => {
  const child = spawn(cmd, args, { stdio: 'inherit', ...opts });
  child.on('error', fail);
  child.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`${cmd} ${args.join(' ')} exited with ${code}`))));
});

/** Whether nothing listens on `port`. */
const portIsFree = (port) => new Promise((ok) => {
  const s = createServer();
  s.once('error', () => ok(false));
  s.listen(port, () => s.close(() => ok(true)));
});

/** Start serve.mjs on `port` with a throwaway saves folder; resolves with the child once it says it is listening. */
function startServer(port, saveDir) {
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, [join(root, 'serve.mjs')], { env: { ...process.env, PORT: String(port), STARWAKE_SAVE_DIR: saveDir }, stdio: ['ignore', 'pipe', 'inherit'] });
    child.once('error', fail);
    child.once('exit', (code) => fail(new Error(`the server exited with ${code}`)));
    const timer = setTimeout(() => { child.kill(); fail(new Error('the server did not start in 10 s')); }, 10000);
    child.stdout.on('data', (d) => { if (String(d).includes('Starwake on')) { clearTimeout(timer); ok(child); } });
  });
}

/** The pixels of a PNG, drawn in the page (no image library here): the stats `imageStats` judges. */
async function checkPng(page, png) {
  const rgba = await page.evaluate(async (b64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const w = 160;
    const h = Math.max(1, Math.round((bitmap.height / bitmap.width) * w));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.drawImage(bitmap, 0, 0, w, h);
    return Array.from(g.getImageData(0, 0, w, h).data);
  }, png.toString('base64'));
  return imageStats(rgba);
}

/** Compose the shots (beside those of `before`, if given) into one labelled JPEG at `file`, drawn in a blank page. */
async function writeSheet(browser, { shots, before, size, file, says, columns, kb = SHEET.bytes / 1024 }) {
  const paired = before !== null;
  const b64 = (path) => (existsSync(path) ? readFileSync(path).toString('base64') : null);
  const pictures = shots.flatMap((shot) => {
    const name = basename(shot, '.png');
    return paired
      ? [{ label: `${name}: before`, data: b64(join(before, basename(shot))) }, { label: `${name}: after`, data: b64(shot) }]
      : [{ label: says.get(shot) ?? name, data: b64(shot) }];
  });
  const page = await browser.newPage();
  const jpeg = await page.evaluate(async ({ pictures, layout, tries, bytes, label }) => {
    const full = document.createElement('canvas');
    full.width = layout.width;
    full.height = layout.height;
    const g = full.getContext('2d');
    g.fillStyle = '#222';
    g.fillRect(0, 0, full.width, full.height);
    g.font = '16px sans-serif';
    g.textBaseline = 'middle';
    for (let i = 0; i < pictures.length; i++) {
      const { x, y, w, h } = layout.cells[i];
      const { data, label: text } = pictures[i];
      if (data) { // whole, in the middle of its place: a part of the page has a shape of its own
        const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), fit = Math.min(w / picture.width, h / picture.height);
        g.drawImage(picture, x + (w - picture.width * fit) / 2, y + (h - picture.height * fit) / 2, picture.width * fit, picture.height * fit);
      }
      g.fillStyle = '#fff';
      g.fillText(data ? text : `${text} (no such shot)`, x + 6, y - label / 2);
      g.fillStyle = '#888';
      g.fillRect(x, y - label, 1, h + label);
    }
    const small = document.createElement('canvas');
    for (const { scale, quality } of tries) {
      small.width = Math.round(full.width * scale);
      small.height = Math.round(full.height * scale);
      small.getContext('2d').drawImage(full, 0, 0, small.width, small.height);
      const data = small.toDataURL('image/jpeg', quality).split(',')[1];
      if (data.length * 0.75 < bytes) return data;
    }
    return null;
  }, { pictures, layout: sheetLayout(shots.length, size, paired, columns), tries: sheetTries(), bytes: kb * 1024, label: SHEET.label });
  await page.close();
  if (!jpeg) throw new Error('the contact sheet would not fit its size limit');
  writeFileSync(file, Buffer.from(jpeg, 'base64'));
}

/** The game booted in a context of its own of `browser`, at `port`: `{ context, page, problems }`, `problems` growing as the page complains. */
async function openGame(browser, opts, seed, port, problems = []) {
  const context = await browser.newContext({ viewport: opts.size, deviceScaleFactor: 1, serviceWorkers: 'block' });
  // three.js comes from a CDN in the page's import map: serve it from node_modules so a shot needs no network.
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', '');
    const file = join(root, 'node_modules', 'three', rel);
    return existsSync(file) ? route.fulfill({ path: file, contentType: 'text/javascript' }) : route.abort();
  });
  // The page's web fonts (Google Fonts) are refused too, so a shot looks the same online or off, and never waits on the network.
  if (!opts.fonts) await context.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  await context.addInitScript(seededRandomSource(seed));
  await context.addInitScript(holdHour(opts.hour));
  await context.addInitScript(`window.__shotSeed = ${seed};`);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !isBlockedFont(m.text(), m.location().url)) problems.push(`console: ${m.text()}`); });
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.starwake?.sim, null, { timeout: BOOT_TIMEOUT });
  const gl = await page.evaluate(() => {
    const g = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
    if (!g) return null;
    const x = g.getExtension('WEBGL_debug_renderer_info');
    return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'WebGL';
  });
  if (!gl) throw new Error('this Chrome has no WebGL headless; try --gpu, or set CHROME to another browser');
  return { context, page, problems, gl };
}

/** The scenario's steps on `page`; a step that fails says which it was and what the page last said. */
async function play(page, scenario, opts, seed, ctx, problems) {
  for (const step of scenario.steps({ side: opts.side, seed, sector: opts.sector })) {
    try {
      await within(LIMIT.set, 'the step', doStep(page, step, ctx));
    } catch (e) { // the same error, so that a browser that failed is still known for one
      const [first, ...rest] = e.message.split('\n'); // (of a browser's failing only the first line is told)
      const said = problems.length && !ctx.check ? `; page said: ${problems.slice(-3).join(' | ').replaceAll('\n', ' ')}` : '';
      e.message = [`at step ${JSON.stringify(step).slice(0, 200)}: ${first}${said}`, ...rest].join('\n');
      throw e;
    }
  }
}

/** `--check`: each of `names` played through, `CHECK_BROWSERS` side by side, each with its own server and saves; `{ name, problems, failed, seconds }`. */
async function check(names, opts, seed, saveDir, servers) {
  const queue = [...names], results = [];
  const ports = [];
  for (let i = 0; i < Math.min(CHECK_BROWSERS, names.length); i++) {
    const saves = join(saveDir, String(i));
    const port = await pickPort(portIsFree, ports.length ? ports.at(-1) + 1 : undefined);
    servers.push(await startServer(port, saves));
    ports.push(port);
  }
  await Promise.all(ports.map(async (port, i) => {
    let chrome = null;
    const drop = async (failed) => { const old = chrome; chrome = null; if (failed) old?.kill(); await old?.end(); };
    for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
      const slot = await fightSlot({ root }); // one of the machine's, for each scenario: timing tests have it to themselves
      const from = Date.now();
      let problems, failed;
      for (let again = false; ; again = true) {
        problems = [];
        failed = undefined;
        let retry = false;
        try {
          rmSync(join(saveDir, String(i)), { recursive: true, force: true }); // no scenario finds another's saves
          chrome ??= await startChrome(); // on the real GPU: nothing is compared, and software takes ten times as long
          await within(CHECK_SECONDS, 'the scenario', (async () => {
            const game = await openGame(chrome.browser, opts, seed, port, problems);
            await play(game.page, SCENARIOS[name], opts, seed, { check: true }, problems);
            await game.page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))); // what the last step broke is said by now
            await game.context.close();
          })());
        } catch (e) {
          retry = lost(e, chrome?.browser);
          failed = e.message.split('\n')[0];
          await drop(true); // whatever it left half done goes with its browser
        }
        if (!retry || again) break;
      }
      const seconds = (Date.now() - from) / 1000;
      slot.release();
      results.push({ name, problems, failed, seconds });
      console.log(`${results.length}/${names.length} ${name} ${seconds.toFixed(0)} s${failed || problems.length ? ' FAILED' : ''}`);
    }
    await drop(false);
  }));
  return results.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name));
}

async function doStep(page, step, ctx) {
  if (step.click) await page.click(step.click, { timeout: STEP_TIMEOUT });
  else if (step.key) {
    const press = async () => page.keyboard.press(step.key);
    if (step.until) {
      let n = 0;
      while (!(await page.evaluate(step.until))) {
        if (n++ >= (step.max ?? 10)) throw new Error(`${step.key} ${n - 1} times did not make ${step.until} true`);
        await press();
      }
    } else await press();
  } else if (step.wait !== undefined) await page.waitForTimeout(step.wait);
  else if (step.hover) await page.hover(step.hover, { timeout: STEP_TIMEOUT });
  else if (step.settle !== undefined) await page.evaluate((s) => { starwake.loop.setPaused(true); starwake.advance(s); }, step.settle);
  else if (step.call) {
    const result = await page.evaluate(`(async () => (${step.call}))()`);
    if (typeof result === 'string' && result.startsWith('FAIL')) throw new Error(result);
    if (typeof result === 'string' && result !== 'ok') console.log(`  ${result}`);
  } else if (step.shot) {
    await page.waitForTimeout(150); // the DOM's own transitions
    if (ctx.check) { // no picture: the part of the page it would be of has to be there
      if (step.of) await page.locator(step.of).first().waitFor({ state: 'attached', timeout: STEP_TIMEOUT });
      return;
    }
    const file = join(ctx.out, step.shot === ctx.scenario ? `${ctx.scenario}.png` : `${ctx.scenario}-${step.shot}.png`);
    const box = step.of ? await page.locator(step.of).first().boundingBox() : null;
    const png = await page.screenshot({ path: file, timeout: 3 * BOOT_TIMEOUT, ...(box && { clip: { x: box.x, y: box.y, width: box.width, height: step.tall ?? box.height } }) });
    const stats = await checkPng(page, png);
    if (stats.blank) throw new Error(`${file} is blank or black (mean ${stats.mean.toFixed(1)}, spread ${stats.spread.toFixed(1)}); WebGL did not draw`);
    ctx.shots.push(file);
    if (step.say) ctx.says.set(file, step.say);
    console.log(`  ${file}`);
  } else throw new Error(`unknown step ${JSON.stringify(step)}`);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    return 1;
  }
  if (opts.list) {
    const width = Math.max(...Object.keys(SCENARIOS).map((n) => n.length));
    for (const [name, s] of Object.entries(SCENARIOS)) console.log(`${name.padEnd(width)} ${s.describe}`);
    return 0;
  }
  const scenario = SCENARIOS[opts.scenario];
  const unknown = opts.check ? opts.names.find((n) => !SCENARIOS[n]) : scenario ? undefined : opts.scenario;
  if (unknown !== undefined) {
    console.error(`no scenario "${unknown}"; there are: ${Object.keys(SCENARIOS).join(', ')}`);
    return 1;
  }
  const seed = opts.seed ?? (opts.check ? 1 : Math.floor(Math.random() * 2 ** 32)); // a check says the same each time
  const out = resolve(root, opts.out);
  const before = opts.before === null ? null : resolve(root, opts.before);
  if (before !== null && (before === out || !existsSync(before))) {
    console.error(before === out ? '--before and --out are the same folder: this run would overwrite what it compares with' : `no such folder: ${before}`);
    return 1;
  }

  const saveDir = mkdtempSync(join(tmpdir(), 'starwake-shot-'));
  const servers = [];
  let camera = null;
  const cleanup = () => {
    for (const server of servers) try { server.kill(); } catch { /* already gone */ }
    try { rmSync(saveDir, { recursive: true, force: true }); } catch { /* best effort */ }
  };
  process.once('exit', cleanup);
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { cleanup(); process.exit(130); });

  try {
  findChrome(); // no Chrome: said before anything is built
  if (isStale(dist, [join(root, 'src'), join(root, 'build.mjs'), join(root, 'package.json')])) {
    console.log('dist is stale: building');
    await run(process.execPath, [join(root, 'build.mjs')], { cwd: root });
  }
    if (opts.check) {
      const from = Date.now();
      const names = opts.names.length ? [...new Set(opts.names)] : Object.keys(SCENARIOS);
      const results = await check(names, opts, seed, saveDir, servers);
      const { text, code } = checkReport(results, (Date.now() - from) / 1000);
      console.log(`side ${opts.side}, seed ${seed}, sector ${opts.sector}\n${text}`);
      return code;
    }
    const port = opts.port ?? await pickPort(portIsFree);
    servers.push(await startServer(port, saveDir));
    console.log(`${opts.scenario}: side ${opts.side}, seed ${seed}, sector ${opts.sector}, ${opts.size.width}x${opts.size.height}, http://localhost:${port}`);

    // A Chrome that stalls or crashes is ended and the scenario run again in a fresh one (scripts/chrome.mjs).
    camera = keeper(async (browser) => {
      const game = await openGame(browser, opts, seed, port);
      console.log(`  WebGL: ${game.gl}`);
      return game;
    }, () => startChrome({ gpu: opts.gpu }));

    let taken = 0;
    await camera.use(`shot ${opts.scenario}`, async ({ page, problems }, browser) => {
      const ctx = { out, scenario: opts.scenario, shots: [], says: new Map() };
      await play(page, scenario, opts, seed, ctx, problems);
      if (problems.length) console.log(`  page messages: ${problems.slice(0, 3).join(' | ')}`);
      if (opts.sheet) {
        const file = join(out, `${opts.scenario}-sheet.jpg`);
        await within(LIMIT.sheet, 'the sheet to be drawn', writeSheet(browser, { shots: ctx.shots, before, size: opts.size, file, says: ctx.says, ...scenario.sheet }));
        console.log(`  sheet: ${file}`);
      }
      taken = ctx.shots.length;
    });
    console.log(`${taken} shot${taken === 1 ? '' : 's'} in ${out}`);
    return 0;
  } catch (e) {
    console.error(`shot failed: ${e.message}`);
    return 1;
  } finally {
    await camera?.end();
    cleanup();
  }
}

process.exitCode = await main();
