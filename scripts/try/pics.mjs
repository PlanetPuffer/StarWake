// Scratch: `node scripts/try/pics.mjs <script.mjs> [--size WxH] [--out dir] [--only a,b]`: serves the built game on 5895 and hands the page to the script's default export ({ page, shot, evaluate }).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome, seededRandomSource } from '../shot-lib.mjs';
const root = resolve(import.meta.dirname, '../..'), args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const [width, height] = opt('size', '1080x1350').split('x').map(Number), out = resolve(root, opt('out', 'shots/try')), PORT = 5895;
mkdirSync(out, { recursive: true });
const b = spawnSync(process.execPath, [join(root, 'build.mjs')], { stdio: 'inherit' }); if (b.status) process.exit(1);
const save = mkdtempSync(join(tmpdir(), 'sw-try-'));
const server = spawn(process.execPath, [join(root, 'serve.mjs')], { env: { ...process.env, PORT: String(PORT), STARWAKE_SAVE_DIR: save }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.on('data', (d) => String(d).includes('Starwake on') && ok()));
let browser;
try {
  browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: +opt('ratio', 1), serviceWorkers: 'block' });
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => { const f = join(root, 'node_modules/three', new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', '')); return existsSync(f) ? route.fulfill({ path: f, contentType: 'text/javascript' }) : route.abort(); });
  await context.addInitScript(seededRandomSource(4242));
  await context.addInitScript('window.__shotSeed = 4242;');
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  page.on('console', (m) => { if (['error', 'warning', 'log'].includes(m.type()) && !/ERR_FAILED/.test(m.text())) console.log('  page:', m.text().slice(0, 900)); });
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.starwake?.sim);
  const launch = async (side, sector, changes = '{}') => {
    await page.click('#screen'); await page.click(`#sides button[data-side="${side}"]`); await page.waitForTimeout(400);
    await page.evaluate(`(() => { window.__shotReseed(4242); document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); starwake.settleJump(); starwake.jumpToSector(${sector}, ${changes}); starwake.advance(1); starwake.sim.invincible = true; })()`);
  };
  const only = opt('only', '')?.split(',').filter(Boolean);
  await (await import(resolve(args[0]))).default({ page, launch, only, want: (n) => !only.length || only.includes(n), shot: async (name) => { await page.waitForTimeout(120); const path = join(out, `${name}.png`); await page.screenshot({ path }); console.log(path); } });
} finally { await browser?.close().catch(() => {}); server.kill(); rmSync(save, { recursive: true, force: true }); }
