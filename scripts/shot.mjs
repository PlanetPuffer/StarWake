// `npm run shot -- <scenario> [--side compact|hegemony|bloom] [--seed N] [--sector N] [--size WxH] [--out dir]
//                  [--port N] [--hour H] [--gpu] [--fonts] [--sheet] [--before dir]`   (`npm run shot -- --list` names the scenarios)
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
// Determinism: `--seed N` seeds Math.random, restarted at the moment the run launches, and the loop is paused and driven
// in fixed steps, so the sector, its waves and its look repeat: two runs of boss and route gave byte-identical PNGs.
// Not repeatable: the ship's paint behind the title (drawn before the seed applies), and anything wall-clock timed that
// a shot might catch mid-way (CSS fades; a short wait lets them finish).
// Without --seed a random one is chosen and printed.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMIT, keeper, startChrome, within } from './chrome.mjs';
import { SCENARIOS } from './shot-scenarios.mjs';
import { SHEET, USAGE, findChrome, holdHour, imageStats, isStale, parseArgs, pickPort, seededRandomSource, sheetLayout, sheetTries } from './shot-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist', 'starwake.html');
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
  if (!scenario) {
    console.error(`no scenario "${opts.scenario}"; there are: ${Object.keys(SCENARIOS).join(', ')}`);
    return 1;
  }
  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 32);
  const out = resolve(root, opts.out);
  const before = opts.before === null ? null : resolve(root, opts.before);
  if (before !== null && (before === out || !existsSync(before))) {
    console.error(before === out ? '--before and --out are the same folder: this run would overwrite what it compares with' : `no such folder: ${before}`);
    return 1;
  }

  const saveDir = mkdtempSync(join(tmpdir(), 'starwake-shot-'));
  let server = null;
  let camera = null;
  const cleanup = () => {
    try { server?.kill(); } catch { /* already gone */ }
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
    const port = opts.port ?? await pickPort(portIsFree);
    server = await startServer(port, saveDir);
    console.log(`${opts.scenario}: side ${opts.side}, seed ${seed}, sector ${opts.sector}, ${opts.size.width}x${opts.size.height}, http://localhost:${port}`);

    // A Chrome that stalls or crashes is ended and the scenario run again in a fresh one (scripts/chrome.mjs).
    camera = keeper(async (browser) => {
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
      const problems = [];
      page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
      await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.starwake?.sim, null, { timeout: BOOT_TIMEOUT });
      const gl = await page.evaluate(() => {
        const g = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
        if (!g) return null;
        const x = g.getExtension('WEBGL_debug_renderer_info');
        return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'WebGL';
      });
      if (!gl) throw new Error('this Chrome has no WebGL headless; try --gpu, or set CHROME to another browser');
      console.log(`  WebGL: ${gl}`);
      return { page, problems };
    }, () => startChrome({ gpu: opts.gpu }));

    let taken = 0;
    await camera.use(`shot ${opts.scenario}`, async ({ page, problems }, browser) => {
      const ctx = { out, scenario: opts.scenario, shots: [], says: new Map() };
      const steps = scenario.steps({ side: opts.side, seed, sector: opts.sector });
      for (const step of steps) {
        try {
          await within(LIMIT.set, 'the step', doStep(page, step, ctx));
        } catch (e) { // the same error, so that a browser that failed is still known for one
          const [first, ...rest] = e.message.split('\n'); // (of a browser's failing only the first line is told)
          const said = problems.length ? `; page said: ${problems.slice(-3).join(' | ').replaceAll('\n', ' ')}` : '';
          e.message = [`at step ${JSON.stringify(step).slice(0, 200)}: ${first}${said}`, ...rest].join('\n');
          throw e;
        }
      }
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
