// The jump between sectors broken off, in the built game in a headless Chrome with its own loop running and the mouse
// really locked: `node tests/tools/jumpbreaks.mjs [dist/starwake.html]` (`PHASES=strip,air` only those parts of the take-off, `visit` the visits to your base alone). Esc, the window left, the mouse lost, the page
// left, keys pressed, the quality and the window's size changed on the way; and eight jumps in a row for what they leave
// on the GPU; then the same on the way into a jump trap and out of it (see src/sim/snare.js), and first of all the take-off (see
// src/sim/takeoff.js), broken off on the strip, in the air, in the clouds and in space, and a visit to your base between two sectors: Esc
// on the way, the same choices after it, what four in a row leave, and the page left at each part of one, which banks it right. A line a case; it exits 1 if any fails.
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { builtPage, openPage, toDock } from './gamepage.mjs';
import { snareAhead, throughGate } from './snarepage.mjs';

const file = resolve(process.argv[2] ?? builtPage());
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
let failed = 0;
/** One line for `name`: whether the game stands as `want` says, key by key. */
async function is(tab, name, want) {
  const now = await tab.evaluate(() => ({
    mode: starwake.mode, sector: starwake.run?.sector ?? null, over: starwake.run?.over ?? null, locked: !!document.pointerLockElement,
    lit: starwake.jump.look.light > 0, tunnel: starwake.jump.look.cover > 0, phase: starwake.jump.phase,
    flown: starwake.sim.sector, off: starwake.takeoff?.phase ?? null, starts: starwake.progress.base?.starts, saved: JSON.parse(localStorage.getItem('starwake:progress') ?? 'null')?.base?.starts ?? null,
    button: [...document.querySelectorAll('#screen button')].map((b) => b.textContent).find((t) => /end run|hangar/i.test(t)),
  }));
  const wrong = Object.keys(want).filter((k) => now[k] !== want[k]);
  if (wrong.length) failed++;
  console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${name}${wrong.map((k) => `; ${k}: ${now[k]}, not ${want[k]}`).join('')}`);
}
const until = (tab, mode, timeout = 20000) => tab.waitForFunction((m) => starwake.mode === m && !starwake.jump.moving, mode, { timeout });
/** Through the gate, and a card picked: `ms` into the way out. */
async function away(tab, ms = 120) {
  await tab.evaluate(() => { starwake.sim.invincible = true; starwake.warpToRoute(); });
  await tab.waitForTimeout(1900); // until the cards can be picked
  await tab.keyboard.press('Digit1');
  await tab.waitForTimeout(ms);
}
async function resume(tab) {
  await tab.evaluate(() => [...document.querySelectorAll('#screen button')].find((b) => /resume/i.test(b.textContent)).click());
  await until(tab, 'playing');
}
const PAUSED = { mode: 'paused', locked: false, lit: false, tunnel: false };

/** A page launched, `Boost` held till the first sector is flown: the quick way. */
async function quickly(tab) {
  await tab.click('.dock-launch');
  await tab.keyboard.down('Space');
  await until(tab, 'playing');
  await tab.keyboard.up('Space');
}
/** On to `phase` of a take-off, its flight put where that begins. */
async function onTo(tab, phase) {
  if (phase !== 'strip') await tab.waitForFunction(() => starwake.takeoff.phase === 'air', null, { timeout: 20000 });
  if (phase === 'cloud' || phase === 'space') await tab.evaluate(() => { starwake.sim.player.flight.position.y = 545; });
  await tab.waitForFunction((p) => starwake.takeoff.phase === p, phase, { timeout: 30000 });
  await tab.waitForTimeout(phase === 'cloud' ? 100 : 900);
}
const memory = (tab) => tab.evaluate(() => { const { memory, programs } = starwake.gfx.renderer.info; return { textures: memory.textures, geometries: memory.geometries, programs: programs.length }; });
const PHASES = process.env.PHASES?.split(',') ?? ['strip', 'air', 'cloud', 'space', 'visit'];

/** The first sector flown with 5,000 in the bank, and the warp's screen up; what it shows. */
async function atWarp(tab) {
  await tab.evaluate(() => { starwake.progress.credits = 5000; });
  await quickly(tab);
  await tab.evaluate(() => { starwake.sim.invincible = true; starwake.sim.player.dmg.hull *= 0.6; starwake.warpToRoute(); });
  await tab.waitForTimeout(1900);
}
const choices = (tab) => tab.evaluate(() => [...document.querySelectorAll('.route-dest')].map((b) => b.getAttribute('aria-label') + b.style.left + b.style.top).join() + [...document.querySelectorAll('.route-offer-name')].map((o) => o.textContent));
/** Off to the base by its number, the last on the map. */
const toBase = async (tab) => tab.keyboard.press(`Digit${await tab.evaluate(() => document.querySelectorAll('.route-dest').length)}`);
const part = (tab, p) => tab.waitForFunction((p) => starwake.takeoff?.phase === p && !starwake.jump.moving, p, { timeout: 30000 });
/** Boost held till `mode`; the seconds it took. */
async function hurried(tab, mode) {
  const from = Date.now();
  await tab.keyboard.down('Space');
  await tab.waitForFunction((m) => starwake.mode === m, mode, { timeout: 30000 });
  await tab.keyboard.up('Space');
  return (Date.now() - from) / 1000;
}
const says = (ok, line) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`); };
const buyHomes = async (tab) => { for (const at of ['.bm-at[data-at="l3"]', '.bm-pick[data-row="homes"]', '.bm-row.on .bm-do', '.bm-do.mend']) await tab.click(at); };

async function visits() {
  const watched = async () => { const tab = await openPage(browser, file, { size: [1200, 700], ratio: 1, scripts: [] }); tab.on('pageerror', (e) => says(false, `the page: ${e.message}`)); await toDock(tab); await atWarp(tab); return tab; };
  const tab = await watched(), before = await choices(tab);
  await toBase(tab);
  await tab.waitForTimeout(100);
  await tab.evaluate(() => document.exitPointerLock());
  await tab.waitForFunction(() => starwake.mode === 'paused', null, { timeout: 20000 });
  await is(tab, 'visit: Esc in the tunnel holds as you come out before the strip', { ...PAUSED, sector: 1, over: false, off: 'coming', button: 'End run' });
  await tab.evaluate(() => document.getElementById('btn-resume').click());
  await part(tab, 'coming');
  await is(tab, 'visit: and Resume flies on', { mode: 'takeoff', locked: true, off: 'coming' });
  const inn = await hurried(tab, 'docked');
  says(inn < 3.2, `visit: Boost held is down on the strip in ${inn.toFixed(1)} s`);
  const back = await tab.evaluate(() => starwake.gfx.camera.position.distanceTo(starwake.sim.player.flight.position) / starwake.sim.player.radius);
  says(back > 3, `visit: the camera is well behind the ship on the strip: ${back.toFixed(1)} of its radius`);
  await is(tab, 'visit: down, the run still in the sector left', { mode: 'docked', sector: 1, over: false, locked: false, off: null });
  says(await tab.evaluate(() => { const was = starwake.sim.time; starwake.advance(0.1); return starwake.sim.time === was; }), 'visit: nothing moves behind the build map');
  await buyHomes(tab);
  const paid = await tab.evaluate(() => ({ spent: starwake.run.baseSpent, bank: starwake.progress.credits, saved: Object.keys(starwake.progress.base.lots).length, had: starwake.run.base.lots.l3?.id, offered: !!document.querySelector('.bm-do.mend') }));
  says(paid.spent > 800 && paid.bank === 5000 && paid.saved === 0 && paid.had === 'homes' && !paid.offered, `visit: Homes and the hull bought, on the run alone: ${JSON.stringify(paid)}`);
  await tab.keyboard.press('Escape'); // what is picked is let go
  await tab.keyboard.press('Escape');
  if (await tab.evaluate(() => starwake.mode === 'docked')) await tab.keyboard.press('Escape');
  await part(tab, 'strip');
  await is(tab, 'visit: Esc with nothing picked takes off', { mode: 'takeoff', locked: true, off: 'strip' });
  await tab.evaluate(() => document.exitPointerLock());
  await is(tab, 'visit: paused there it is the run that would end', { mode: 'paused', button: 'End run' });
  await tab.evaluate(() => document.getElementById('btn-resume').click());
  const out = await hurried(tab, 'route');
  says(out < 3, `visit: Boost held on the strip is back at the choices in ${out.toFixed(1)} s`);
  await tab.waitForTimeout(1300);
  says(await choices(tab) === before, 'visit: the same choices in the same places, the same shop');
  await is(tab, 'visit: and the same sector left', { mode: 'route', sector: 1, over: false, locked: false, off: null });
  await toBase(tab);
  await part(tab, 'coming');
  await tab.evaluate(() => { starwake.settleJump(); starwake.warpToRoute(); });
  await tab.waitForTimeout(1900);
  says(await choices(tab) === before, "visit: the tools' way out of it, and the choices dealt again, are the same");
  const left = [];
  for (let i = 0; i < 4; i++) {
    await toBase(tab);
    await part(tab, 'coming');
    await hurried(tab, 'docked');
    await tab.click('.bm-do.leave');
    await part(tab, 'strip');
    await hurried(tab, 'route');
    await tab.waitForTimeout(1300);
    left.push(await memory(tab));
  }
  const grown = (k) => left.at(-1)[k] - left[1][k];
  says(grown('textures') <= 2 && grown('geometries') <= 12 && await choices(tab) === before, `visit: what four in a row leave: textures ${left.map((l) => l.textures).join(' ')}; geometries ${left.map((l) => l.geometries).join(' ')}; programs ${left.map((l) => l.programs).join(' ')}`);
  await tab.keyboard.press('Digit1');
  await until(tab, 'playing');
  await is(tab, 'visit: and a card picked after them is flown', { mode: 'playing', sector: 2, flown: 2, locked: true, off: null, starts: 1 });
  says(await tab.evaluate((spent) => starwake.run.baseSpent === spent && starwake.run.base.lots.l3.id === 'homes', paid.spent), 'visit: what was bought goes on with the run');
  await tab.context().close();
  // The page left at each part of a second visit, 800 and the hull paid on the first.
  for (const at of ['tunnel', 'coming', 'docked', 'strip', 'air', 'space', 'route']) {
    const tab = await watched(), off = () => tab.click('.bm-do.leave');
    await toBase(tab);
    await part(tab, 'coming');
    await hurried(tab, 'docked');
    await buyHomes(tab);
    await off();
    await part(tab, 'strip');
    await hurried(tab, 'route');
    await tab.waitForTimeout(1300);
    if (at !== 'route') await toBase(tab);
    if (at === 'tunnel') await tab.waitForTimeout(200);
    else if (at !== 'route') {
      await part(tab, 'coming');
      if (at !== 'coming') await hurried(tab, 'docked');
      if (['strip', 'air', 'space'].includes(at)) { await off(); await onTo(tab, at); }
    }
    const [now, spent] = await tab.evaluate(() => { const spent = starwake.run.baseSpent, mode = `${starwake.mode} ${starwake.takeoff?.phase ?? ''}`; window.dispatchEvent(new Event('pagehide')); return [mode, spent]; });
    await tab.waitForTimeout(1200);
    const { progress, last } = await tab.evaluate(() => ({ progress: JSON.parse(localStorage.getItem('starwake:progress')), last: JSON.parse(localStorage.getItem('starwake:lastRun')) }));
    const earned = last.fromScore + last.fromSectors + last.fromChips + last.fromTwists + last.fromRescues + last.fromWar;
    says(spent > 800 && last.baseSpent === spent && last.credits === earned - spent && progress.credits === 5000 + last.credits && progress.base.lots.l3?.id === 'homes', `visit: the page left (${at}: ${now.trim()}): ${spent} paid once, ${progress.credits} banked`);
    await is(tab, `visit: and the run is over`, { mode: 'summary', over: true, off: null });
    await tab.context().close();
  }
}

try {
  if (PHASES.includes('visit')) await visits();
  for (const phase of PHASES.filter((p) => p !== 'visit')) {
    const tab = await openPage(browser, file, { size: [1200, 700], ratio: 1, scripts: [] });
    await toDock(tab);
    await tab.click('.dock-launch');
    await onTo(tab, phase);
    const there = { sector: null, over: null, starts: 0 };
    await is(tab, `take-off, ${phase}: no run yet`, { ...there, mode: 'takeoff', off: phase, locked: true });
    await tab.keyboard.press('Escape');
    await tab.evaluate(() => document.exitPointerLock());
    await tab.waitForTimeout(200);
    await is(tab, `take-off, ${phase}: Esc`, { ...there, mode: 'paused', off: phase, locked: false, button: 'Back to the hangar' });
    await tab.keyboard.press('Backquote'); // the tuning panel is a run's
    await is(tab, `take-off, ${phase}: no tuning panel`, { ...there, mode: 'paused' });
    await tab.waitForTimeout(1300); // Chrome gives the mouse back no sooner
    await tab.click('#btn-resume');
    await tab.waitForTimeout(300);
    await is(tab, `take-off, ${phase}: on again`, { ...there, mode: 'takeoff' });
    await tab.evaluate(() => window.dispatchEvent(new Event('blur')));
    await tab.waitForTimeout(200);
    await is(tab, `take-off, ${phase}: the window left`, { ...there, mode: 'paused', locked: false });
    await tab.evaluate(() => { window.dispatchEvent(new Event('focus')); document.querySelector('#settings [data-pick="quality"] button[aria-pressed="false"]').click(); });
    await tab.setViewportSize({ width: 900, height: 600 });
    await tab.waitForTimeout(300);
    await tab.click('#btn-resume');
    await tab.waitForTimeout(300);
    await is(tab, `take-off, ${phase}: the quality and the window changed`, { ...there, mode: 'takeoff' });
    await tab.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await is(tab, `take-off, ${phase}: the page left banks nothing`, { ...there, mode: 'takeoff', saved: 0 });
    if (await tab.evaluate(() => localStorage.getItem('starwake:lastRun') ?? 'null') !== 'null') { failed++; console.log('FAIL a run was banked'); }
    const left = [];
    for (let i = 0; i < 3; i++) { // back, and off again to the same place
      await tab.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); document.getElementById('btn-endrun').click(); });
      await tab.waitForTimeout(400);
      if (!i) await is(tab, `take-off, ${phase}: back to the hangar`, { ...there, mode: 'hangar', off: null, lit: false, tunnel: false });
      left.push(await memory(tab));
      if (i === 2) break;
      await tab.click('.dock-launch');
      await onTo(tab, phase);
    }
    const grown = left[2].textures - left[1].textures, shapes = left[2].geometries - left[1].geometries;
    if (grown > 2 || shapes > 12) failed++;
    console.log(`${grown > 2 || shapes > 12 ? 'FAIL' : 'ok  '} take-off, ${phase}: what turning back leaves: textures ${left.map((l) => l.textures).join(' ')}; geometries ${left.map((l) => l.geometries).join(' ')}; programs ${left.map((l) => l.programs).join(' ')}`);
    await quickly(tab);
    await is(tab, `take-off, ${phase}: then Boost held on the strip`, { mode: 'playing', sector: 1, off: null, starts: 1, saved: 1, lit: false });
    await tab.context().close();
  }
  if (PHASES.includes('air')) {
    const tab = await openPage(browser, file, { size: [1200, 700], ratio: 1, scripts: [] });
    await toDock(tab);
    await tab.click('.dock-launch');
    await onTo(tab, 'air');
    await tab.evaluate(() => { starwake.sim.player.flight.position.set(-1100, 300, -300); });
    await tab.waitForTimeout(4000);
    await tab.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); document.getElementById('btn-endrun').click(); });
    const whole = await tab.evaluate(() => starwake.landWhole);
    if (!whole) failed++;
    console.log(`${whole ? 'ok  ' : 'FAIL'} take-off: back to the hangar from far out: the land is whole behind it`);
    await tab.context().close();
  }
  if (PHASES.includes('cloud')) {
    const tab = await openPage(browser, file, { size: [1200, 700], ratio: 1, scripts: [] });
    await toDock(tab);
    await tab.click('.dock-launch');
    await onTo(tab, 'air');
    await tab.evaluate(() => { const lost = starwake.gfx.renderer.getContext().getExtension('WEBGL_lose_context'); lost.loseContext(); setTimeout(() => lost.restoreContext(), 1000); });
    await tab.waitForTimeout(1500);
    await until(tab, 'playing', 60000); // all the way, hands off
    await is(tab, 'take-off: the picture lost and given back in the air, and on by itself', { mode: 'playing', sector: 1, off: null, starts: 1 });
    await tab.context().close();
  }
  if (process.env.PHASES) process.exit(failed ? 1 : 0);

  const tab = await openPage(browser, file, { size: [1200, 700], ratio: 1, scripts: [] });
  await toDock(tab);
  await quickly(tab);
  await is(tab, 'launched', { sector: 1, flown: 1, locked: true, lit: false });
  await away(tab);
  await is(tab, 'on the way out, the run is still the sector left', { mode: 'jump', sector: 1, flown: 1 });
  for (const key of ['Digit2', 'KeyQ', 'Space', 'KeyF']) await tab.keyboard.press(key);
  await until(tab, 'playing');
  await is(tab, 'keys pressed on the way', { sector: 2, flown: 2, locked: true, lit: false });
  await away(tab);
  await tab.keyboard.press('Escape');
  await until(tab, 'paused');
  await is(tab, 'Esc on the way: paused in the next sector', { ...PAUSED, sector: 3, flown: 3 });
  await resume(tab);
  await away(tab);
  await tab.evaluate(() => window.dispatchEvent(new Event('blur')));
  await tab.waitForTimeout(500);
  await tab.evaluate(() => window.dispatchEvent(new Event('focus')));
  await until(tab, 'paused');
  await is(tab, 'the window left and come back to', { ...PAUSED, sector: 4 });
  await resume(tab);
  await away(tab);
  await tab.evaluate(() => document.exitPointerLock());
  await until(tab, 'paused');
  await tab.waitForTimeout(500);
  await is(tab, 'the mouse lost on the way', { ...PAUSED, sector: 5 });
  await resume(tab);
  await away(tab);
  await tab.evaluate(() => starwake.gfx.setQuality('low'));
  await tab.setViewportSize({ width: 900, height: 600 });
  await until(tab, 'playing');
  await is(tab, 'the quality and the window changed on the way', { sector: 6, flown: 6, lit: false });
  await tab.evaluate(() => starwake.gfx.setQuality('high'));
  const left = [];
  for (let i = 0; i < 8; i++) {
    await away(tab);
    await until(tab, 'playing');
    left.push(await tab.evaluate(() => { const { memory, programs } = starwake.gfx.renderer.info; return { textures: memory.textures, programs: programs.length, geometries: memory.geometries }; }));
  }
  const grown = left.at(-1).textures - left[0].textures;
  if (grown > 6) failed++;
  console.log(`${grown > 6 ? 'FAIL' : 'ok  '} eight more jumps: textures ${left.map((l) => l.textures).join(' ')}; programs ${left.map((l) => l.programs).join(' ')}; geometries ${left.map((l) => l.geometries).join(' ')}`);
  await away(tab);
  await tab.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await is(tab, 'the page left on the way: the sector left is banked', { mode: 'summary', sector: 14, flown: 14, over: true, locked: false });
  await tab.context().close();

  const other = await openPage(browser, file, { size: [1200, 700], ratio: 1, scripts: [] });
  await toDock(other);
  await other.click('.dock-launch');
  await other.keyboard.down('Space');
  await other.waitForFunction(() => starwake.mode === 'jump');
  await other.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await until(other, 'playing');
  await is(other, 'the page left on the way to the first sector, and come back to', { sector: 1, over: false });
  await other.context().close();

  // The jump trap: a sector jumped to whose next jump a Snare takes, flown from a fresh launch each time.
  const trapTab = async () => {
    const t = await openPage(browser, file, { size: [1200, 700], ratio: 1, scripts: [] });
    await toDock(t);
    await quickly(t);
    return t;
  };
  /** Picks the card the trap lies on, `ms` into the way out. */
  const taken = async (t, ms) => {
    const { sector, key } = await snareAhead(t);
    await t.keyboard.press(key);
    await t.waitForTimeout(ms);
    return sector;
  };
  let t = await trapTab();
  let n = await taken(t, 1300);
  await is(t, 'torn: the run is still the sector left', { mode: 'jump', sector: n, phase: 'torn' });
  await t.keyboard.press('Escape');
  await until(t, 'paused');
  await is(t, 'Esc as it tears: paused in the trap', { ...PAUSED, sector: n + 1, flown: n + 1 });
  await resume(t);
  await throughGate(t);
  await t.waitForTimeout(700);
  await t.evaluate(() => window.dispatchEvent(new Event('blur')));
  await t.waitForTimeout(500);
  await t.evaluate(() => window.dispatchEvent(new Event('focus')));
  await until(t, 'paused');
  await is(t, 'the window left on the way out of the trap: paused in the sector picked', { ...PAUSED, sector: n + 1 });
  if (await t.evaluate(() => Boolean(starwake.sim.snare))) { failed++; console.log('FAIL still in the trap'); }
  await t.context().close();

  t = await trapTab();
  n = await taken(t, 1300);
  await t.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await is(t, 'the page left as it tears: the sector left is banked', { mode: 'summary', sector: n, over: true, locked: false });
  await t.context().close();

  t = await trapTab();
  n = await taken(t, 100);
  await until(t, 'playing');
  await throughGate(t);
  await t.waitForTimeout(900);
  await is(t, 'out through the gate: the tunnel, with no route to choose', { mode: 'jump', sector: n + 1, tunnel: true });
  await t.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await is(t, 'the page left on the way out of the trap: banked at the sector picked', { mode: 'summary', sector: n + 1, over: true, locked: false });
  await t.context().close();
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
