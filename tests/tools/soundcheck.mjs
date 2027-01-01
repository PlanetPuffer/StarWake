// `node tests/tools/soundcheck.mjs [<id> ...] [--only game|page] [--group weapons,dock] [--which now,new,l1,l5] [--takes] [--layers]
//                                  [--apart <sounds>] [--against <checkout>] [--pictures <dir>] [--budget] [--press] [--live] [--json <file>]`
//
// The game's sounds measured, as nobody here can hear them: those it has (src/audio/sounds.js, the held ones, the band:
// soundgame.js), then those the sound design proposes (docs/mockups/sound/sound.html, 2026-12-23). Every row is rendered off
// line in the installed Chrome, headless, and for each its peak (dBFS); its loudness, weighted as BS.1770
// does (the loudest 100 ms, or 0.4 s beside the plain ones, as the baked were set by bakedlevels.mjs; for music and the held sounds the loudest 3 s); the same as a laptop's speakers have it (nothing under 200 Hz);
// the mean over the whole; the middle of its spectrum (Hz, by energy); and how long it lasts to 30 dB under its peak.
// A failure (it exits 1): silence, a peak at or over -0.5 dBFS, a sound that starts or stops dead, DC, a console error, any
// request. On the page, a fault in a sound of now is named on its line and is not a failure: the game's own rows have it.
//
// --against <checkout>: the game's sounds beside another checkout's (one with baked sounds), or, `plain`, beside what plays where one is not baked, and how many dB louder each is.
// --takes: every take and side, not the first alone (music always has every take). --pictures: a sheet of waveforms and spectrograms for
// each group. --layers: how loud each layer of the band is alone. --budget: the battle's sounds at once (and over a raid's band, and the Swarm's fight and the Gate's at their busiest), and what a
// second of it costs the main thread to plan and the audio thread to render, the game's and the proposed one's; over
// BUDGET times the yardstick (what the battle cost before the mix: render.js) is a failure.
// --apart gateSign: how far apart, by ear, the sounds whose names begin so are from each other and from every other warning of the
// game (soundshape.js `apart`: the share of either not in the other; the Devilfish's signs, the two nearest 0.54, are the yardstick); then how much of each still stands over
// each sound of another kind of the same name (`--over gate`) at the worst moment for it to begin. It checks nothing else.
// --press: the page used live, every button pressed until it is heard, and its keys. --live: the built game's sound
// through its screens: none made while it is off, and asleep in a menu (but for a menu's own, over 2 s after
// it), on a hidden tab and paused.
//
// CHROME names the browser when it is not in the usual place. Build the page first (docs/mockups/sound/build.mjs).
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { normal } from '../../src/audio/volume.js';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { builtPage, launch, openPage, setScene, toDock, SCENES } from './gamepage.mjs';
import { pageScript, watched } from './soundpage.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), ids = [], opt = {};
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) ids.push(args[i]);
  else if (['--takes', '--budget', '--layers', '--press', '--live'].includes(args[i])) opt[args[i].slice(2)] = true;
  else opt[args[i].slice(2)] = args[++i];
}
const BUDGET = 3.5;
const LIKE = 2; // dB a sound may be off the one it stands beside (--against)
const problems = [], results = [];
if (opt.live) await live();
else {
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
  try {
    if (opt.apart) await farApart(await gamePage(browser));
    else if (opt.only !== 'page') await check(await gamePage(browser), 'game');
    if (!opt.apart && opt.only !== 'game' && !opt.against) await check(await designPage(browser), 'page');
  } finally {
    await browser.close();
  }
  if (opt.json) writeFileSync(opt.json, JSON.stringify(results, null, 1));
}
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exitCode = 1;
} else console.log('\nno problems');

/** The game's sounds, the baked ones with them, bundled from this checkout (and from `--against`). */
async function gamePage(browser) {
  const from = (at, name, file) => `import { ${name} } from ${JSON.stringify(join(resolve(at), 'src', 'audio', file))};\n`;
  /** The code that brings in a checkout's baked sounds as `name`. */
  const bakedOf = (at, name) => from(at, `createShelf as s${name}`, 'baked/shelf.js') + from(at, `bake as b${name}`, 'baked/bake.js') + from(at, `RECIPES as r${name}`, 'baked/recipes.js')
    + `const ${name} = { createShelf: s${name}, bake: b${name}, RECIPES: r${name} };\n`;
  const other = !opt.against || opt.against === 'plain' ? 'const before = {};' : `${from(opt.against, 'createAudio', 'audio.js')}${bakedOf(opt.against, 'baked')}const before = { make: createAudio, baked };`;
  const script = await pageScript(`import { install } from './soundgame.js';\n${bakedOf(root, 'here')}${other}\ninstall(here, before);`);
  const page = await watched(browser, problems);
  await page.addScriptTag({ content: script });
  await page.evaluate(measurer);
  return page;
}
async function designPage(browser) {
  const page = await watched(browser, problems);
  await page.addInitScript(() => {
    globalThis.contexts = 0;
    globalThis.AudioContext = class extends AudioContext { constructor(...a) { super(...a); globalThis.contexts++; globalThis.liveContext = this; } };
    globalThis.heard = () => 0; // the loudest sample of the last 40 ms of what a live context is sent
    const { connect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (to, ...a) {
      if (to === globalThis.liveContext?.destination) {
        const ear = to.context.createAnalyser(), d = new Float32Array(ear.fftSize);
        connect.call(this, ear);
        globalThis.heard = () => { ear.getFloatTimeDomainData(d); return d.reduce((m, v) => Math.max(m, Math.abs(v)), 0); };
      }
      return connect.call(this, to, ...a);
    };
  });
  await page.goto(pathToFileURL(join(root, 'docs', 'mockups', 'sound', 'sound.html')).href);
  await page.evaluate(measurer);
  return page;
}

/** `--apart` and `--over`. */
async function farApart(page) {
  const items = (await page.evaluate(() => soundPage.items)).filter((i) => i.group === 'sounds'), names = opt.apart.split(','), of = (i, list) => list.some((n) => i.id.startsWith(n));
  const signs = items.filter((i) => of(i, names)).map((i) => i.id), others = items.filter((i) => i.bus === 'warn' && !signs.includes(i.id) && !(opt.over && of(i, opt.over.split(',')))).map((i) => i.id);
  const { near, warned } = await page.evaluate(([a, b]) => pairs(a, b), [signs, others]);
  console.log(`${'how far apart (0 the same, 1 nothing alike)'.padEnd(44)} nearest of them                      nearest other warning`);
  const nearest = (row, list, self) => row.map((v, i) => [v, list[i]]).filter(([, id]) => id !== self).sort((x, y) => x[0] - y[0])[0];
  const show = ([v, id]) => `${v.toFixed(2)} ${id}`.padEnd(36);
  signs.forEach((id, i) => console.log(id.padEnd(44), show(nearest(near[i], signs, id)), show(nearest(warned[i], others))));
  results.push({ signs, near, others, warned });
  if (!opt.over) return;
  const fires = items.filter((i) => of(i, opt.over.split(',')) && !signs.includes(i.id)).map((i) => i.id);
  const over = await page.evaluate(([a, b]) => clearOver(a, b), [signs, fires]);
  console.log(`\n${'how much of it stands over another sound'.padEnd(44)} least`);
  signs.forEach((id, i) => console.log(id.padEnd(44), over[i].map((v, k) => [v, fires[k]]).sort((x, y) => x[0] - y[0]).slice(0, 3).map(([v, f]) => `${v.toFixed(2)} ${f}`.padEnd(30)).join('')));
  results.push({ fires, over });
}

/** Every row of `page` measured, and what the options ask for besides; `of` is `game` or `page`. */
async function check(page, of) {
  const items = await page.evaluate(() => soundPage.items);
  const groups = opt.group?.split(',');
  const wanted = items.filter((i) => (ids.length ? ids.includes(i.id) : !groups || groups.includes(i.group)));
  const jobs = [];
  for (const i of wanted) {
    const whiches = of === 'game' ? [...(opt.against ? ['before'] : []), 'now'] : [...(i.silent ? [] : ['now']), ...(i.levels ? ['l1', 'l5'] : ['new'])].filter((w) => !opt.which || opt.which.split(',').includes(w));
    for (const which of whiches) {
      const takes = which !== 'now' && i.takes && (opt.takes || i.music) ? i.takes : [i.takes?.[0]];
      const stages = i.stages && which !== 'now' ? i.stages.map((_, s) => s) : [undefined];
      const sides = i.sided && opt.takes && which !== 'now' ? ['compact', 'hegemony', 'bloom', 'rogue'] : [undefined];
      for (const take of takes) for (const stage of stages) for (const side of sides) {
        const options = { ...(take && { take }), ...(stage !== undefined && { stage }), ...(side && { side }) };
        jobs.push({ id: i.id, group: i.group, which, options, over: opt.against === 'plain' ? 0.4 : 0.1, seconds: i.seconds ?? (i.music ? 24 : i.held ? 3 : 0), label: [i.id, which, take, side, stage !== undefined && i.stages[stage]].filter(Boolean).join(' ') });
      }
    }
  }
  console.log(`${of === 'game' ? 'the game' : '\nthe page'}`.padEnd(of === 'game' ? 44 : 45), ' peak   loud laptop  whole  centre  length');
  let before = null;
  for (const job of jobs) {
    const m = await page.evaluate((j) => measure(j), job);
    results.push({ of, ...job, ...m });
    if (opt.layers && job.group === 'music' && job.which !== 'now') {
      const names = ['drone', 'pad', 'choir', 'brass', 'tune', 'strings', 'arp', 'bass', 'kick', 'hat', 'taiko', 'tick', 'heart'], parts = [];
      for (const only of names) { const one = await page.evaluate((j) => measure(j), { ...job, only, seconds: 12 }); if (one.loud > -60) parts.push(`${only} ${one.loud.toFixed(0)}`); }
      console.log(`    ${parts.join('  ')}`);
    }
    const bad = [m.loud < -58 && 'silent', m.peak > -0.5 && 'near clipping', Math.abs(m.dc) > 0.002 && `DC ${m.dc.toFixed(4)}`, m.start > 0.02 && 'click at start', !job.seconds && m.end > 0.004 && 'cut off at its end', m.stops > 0 && `stops dead at ${m.stops.toFixed(2)} s`].filter(Boolean);
    const louder = of === 'game' && job.which === 'now' && opt.against ? m.loud - before.loud : 0;
    if (Math.abs(louder) > LIKE) bad.push('not as loud as before');
    if (of === 'game' ? job.which === 'now' : job.which !== 'now') for (const b of bad) problems.push(`${job.label}: ${b}`);
    if (job.which === 'before') before = m;
    console.log(job.label.padEnd(44), m.peak.toFixed(1).padStart(5), m.loud.toFixed(1).padStart(6), m.small.toFixed(1).padStart(6), m.whole.toFixed(1).padStart(6), `${Math.round(m.centre)}`.padStart(6), m.length.toFixed(2).padStart(7), opt.against && job.which === 'now' ? `${louder > 0 ? '+' : ''}${louder.toFixed(1)}`.padStart(6) : '', bad.length ? `  ${bad.join(', ')}` : '');
  }
  if (opt.pictures) {
    mkdirSync(opt.pictures, { recursive: true });
    for (const group of new Set(jobs.map((j) => j.group))) {
      const data = await page.evaluate((list) => picture(list), jobs.filter((j) => j.group === group));
      writeFileSync(join(opt.pictures, `${of}-${group}.png`), Buffer.from(data, 'base64'));
      console.log(join(opt.pictures, `${of}-${group}.png`));
    }
  }
  if (opt.budget) {
    const kinds = of === 'game' ? [['the battle now', 'battle', 'now'], ["over a raid's band", 'raid battle', 'now'], ["the Swarm's fight", 'swarm battle', 'now'], ["the Gate's fight", 'gate battle', 'now'], ...(opt.against ? [['before', 'battle', 'before']] : [])] : [['proposed', 'mixed', 'new']], best = {};
    let yard = Infinity;
    for (let i = 0; i < 5; i++) { // turn about, so a busy machine is as hard on each; the best of each
      yard = Math.min(yard, await page.evaluate(() => soundPage.yardstick()));
      for (const [label, ...how] of kinds) {
        const b = await page.evaluate(async ([id, w]) => { const { planMs, renderMs, made, most } = await soundPage.render(id, w, {}, 24); return { plan: planMs, render: renderMs, made, most }; }, how);
        if (!best[label] || b.render < best[label].render) best[label] = b;
      }
    }
    for (const [label, b] of Object.entries(best)) {
      const times = b.render / yard;
      console.log(`${label.padEnd(20)} main thread ${(b.plan / 24).toFixed(1)} ms a second, audio thread ${(b.render / 24).toFixed(1)} ms a second, ${times.toFixed(1)} yardsticks (at most ${BUDGET})${b.made ? `, ${Math.round(b.made.sources / 24)} sources and ${Math.round(b.made.nodes / 24)} nodes a second, ${b.most} sounds at once at most` : ''}`);
      if (times > BUDGET) problems.push(`${label}: over budget, ${times.toFixed(1)} yardsticks`);
    }
  }
  if (opt.press && of === 'page') {
    const pressed = await page.evaluate(pressAll);
    problems.push(...pressed.wrong);
    console.log(`pressed ${pressed.n} buttons`);
    const now = () => page.evaluate(() => ({ status: document.querySelector('#status').textContent, on: document.querySelectorAll('.play[aria-pressed=true]').length, volume: Number(document.querySelector('#volume').value), focus: document.activeElement.dataset.item }));
    await page.focus('.play');
    const first = await now();
    await page.keyboard.press('Enter');
    if ((await now()).on !== 1) problems.push('Enter on a button does not play it');
    await page.keyboard.press('Escape');
    if ((await now()).on !== 0) problems.push('Escape does not stop');
    await page.keyboard.press('ArrowDown');
    if ((await now()).focus === first.focus) problems.push('the down arrow does not move to the next row');
    await page.keyboard.press('-');
    if ((await now()).volume >= first.volume) problems.push('- does not turn it down');
  }
}

/** The built game through its screens, its sound counted: contexts made, whether one runs, and the music timer's ticks. */
async function live() {
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: [...chromeArgs({ gpu: true }), '--disable-audio-output'] }); // no speaker, whose clock may stand still: a timer's
  try {
    const counted = `(() => {
      window.__sound = { made: [], ticks: 0 };
      window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); window.__sound.made.push(this); } };
      const { setInterval } = window;
      window.setInterval = (fn, ms, ...a) => setInterval(ms === 25 ? () => { window.__sound.ticks++; fn(); } : fn, ms, ...a);
      window.__hide = (on) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); document.dispatchEvent(new Event('visibilitychange')); };
    })()`;
    const tab = await openPage(browser, builtPage(), { size: [1280, 800], ratio: 1, scripts: [counted] });
    /** What the sound does over the next half second. */
    const now = async () => {
      const read = () => tab.evaluate(() => ({ made: __sound.made.length, ticks: __sound.ticks, states: __sound.made.map((c) => c.state), at: __sound.made.map((c) => c.currentTime) }));
      const a = await read();
      await tab.waitForTimeout(500);
      const b = await read();
      return { made: b.made, state: b.states.join(' ') || 'none', runs: b.at.some((t, i) => t > (a.at[i] ?? 0)), ticks: b.ticks - a.ticks };
    };
    const want = async (where, made, runs, ticks) => {
      const s = await now(), ok = s.made === made && s.runs === runs && (ticks ? s.ticks > 5 : s.ticks === 0);
      console.log(`${where.padEnd(44)} ${s.made} made, ${s.state}, ${s.runs ? 'running' : 'still'}, ${s.ticks} ticks in half a second${ok ? '' : '   WRONG'}`);
      if (!ok) problems.push(`${where}: wanted ${made} made, ${runs ? 'running' : 'still'}, ${ticks ? 'ticking' : 'no ticks'}`);
    };
    const slide = (name, to) => tab.evaluate(([n, v]) => { const s = document.getElementById(`set-${n}`); s.value = v; s.dispatchEvent(new Event('input')); }, [name, to]);
    /** A level of the hull bought in the Shop, with the credits for it or without. */
    const buyHull = (credits) => tab.evaluate((c) => {
      starwake.progress.credits = c;
      document.querySelector('.dock-tab[data-tab="shop"]').click();
      document.querySelector('.shop-cat[data-cat="upgrades"]').click();
      document.querySelector('.hcard-buy[data-key="track:hull"]').click();
      return starwake.progress.credits;
    }, credits);
    await want('sound off, title', 0, false, false);
    await toDock(tab);
    await buyHull(1e5);
    await want('sound off, dock, a level bought', 0, false, false);
    await launch(tab);
    await tab.evaluate(() => starwake.loop.setPaused(false));
    await want('sound off, flying', 0, false, false);
    await tab.keyboard.press('KeyM');
    await want('turned on, flying', 1, true, true);
    await tab.keyboard.press('Escape');
    await want('paused', 1, false, false);
    await tab.click('#btn-settings');
    await want('the settings page', 1, false, false);
    await slide('music', 60);
    await want('its music slider moved', 2, true, true);
    await tab.waitForTimeout(3500);
    await want('and 3.5 s on', 2, false, false);
    await slide('yours', 60);
    await want('the slider of your weapons moved', 2, true, false);
    await tab.waitForTimeout(2200);
    await want('and 2 s on', 2, false, false);
    await tab.keyboard.press('Escape');
    await want('back at the pause screen', 2, false, false);
    await tab.click('#btn-resume');
    await want('flying again', 2, true, true);
    await setScene(tab, SCENES.warp);
    await want('the route', 2, true, true);
    await tab.evaluate(() => __hide(true));
    await want('the route, on a hidden tab', 2, false, false);
    await tab.evaluate(() => __hide(false));
    await want('and back', 2, true, true);
    await tab.keyboard.press('KeyM');
    await want('turned off', 2, false, false);
    await tab.keyboard.press('KeyM');
    await want('and on again', 3, true, true);
    await tab.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
    await want('the run over', 3, false, false);
    await tab.reload();
    await tab.waitForFunction(() => window.starwake?.sim);
    await want('loaded with the sound on', 0, false, false);
    await tab.click('#btn-continue');
    await want('the dock', 0, false, false);
    if (await buyHull(1e5) === 1e5) problems.push('the dock sold no hull');
    await want('a level bought', 1, true, false);
    await tab.waitForTimeout(3000);
    await want('and 3 s on', 1, false, false);
    if (await buyHull(0) !== 0) problems.push('the dock sold a hull for nothing');
    await want('a level not to be paid for', 1, true, false);
    await tab.waitForTimeout(2200);
    await want('and 2 s on', 1, false, false);
    const kept = await tab.evaluate(() => JSON.stringify(starwake.audio.volume));
    if (kept !== JSON.stringify({ ...normal({ off: false }), music: 0.6, yours: 0.6 })) problems.push(`the volume was not kept: ${kept}`);
    await launch(tab);
    await setScene(tab, SCENES.space);
    await tab.evaluate(() => { starwake.loop.setPaused(false); });
    await tab.waitForTimeout(1500);
    await tab.evaluate(() => { // a shot that ends you, in a wave
      const { sim } = starwake, p = sim.player, up = p.flight.position.clone().set(0, 1, 0);
      sim.invincible = false;
      Object.assign(p.dmg, { shield: 0, hull: 1 });
      sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.multiplyScalar(-400).add(p.flight.velocity), damage: 1e6, owner: 'enemy', life: 1, radius: 1 });
    });
    await tab.waitForTimeout(3300); // the summary is up at 2.5 s, the ending out at 7
    await want('you fell: its ending over the summary', 1, true, false);
    await tab.waitForTimeout(5000);
    await want('and once it is out', 1, false, false);
  } finally {
    await browser.close();
  }
}

/** Runs in the page: every button pressed as a listener would; what went wrong. */
async function pressAll() {
  const wrong = [], wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), all = (q, at = document) => [...at.querySelectorAll(q)];
  let n = 0;
  if (globalThis.contexts) wrong.push('an AudioContext before anything was pressed');
  for (const b of all('.play')) {
    b.click();
    n++;
    for (let i = 0; i < 60 && globalThis.heard() < 1e-4; i++) await wait(25);
    if (globalThis.heard() < 1e-4) wrong.push(`${b.getAttribute('aria-label')}: nothing heard`);
    if (b.getAttribute('aria-pressed') !== 'true') wrong.push(`${b.getAttribute('aria-label')}: does not play`);
    if (all('.play[aria-pressed=true]').length !== 1) wrong.push(`${b.getAttribute('aria-label')}: more than one plays`);
    const row = b.closest('.row');
    if (b.classList.contains('now') || !row.querySelector('.end')) continue;
    for (const c of all('.seg button:not(.end)', row)) { c.click(); n++; await wait(40); }
    for (const c of all('.end', row)) { if (c.disabled) wrong.push(`${b.getAttribute('aria-label')}: ${c.textContent} is off while it plays`); c.click(); n++; await wait(120); }
  }
  for (const c of all('.shared button')) { c.click(); n++; await wait(40); }
  document.querySelector('.play').click();
  await wait(600);
  document.querySelector('#stop').click();
  await wait(400);
  if (globalThis.heard() > 1e-4) wrong.push('still heard after Stop');
  if (all('[aria-pressed=true].play').length) wrong.push('Stop does not stop');
  if (globalThis.contexts !== 1) wrong.push(`${globalThis.contexts} AudioContexts`);
  return { n, wrong };
}

/** Runs in the page: `measure(job)` and `picture(jobs)`. */
function measurer() {
  const db = (x) => 20 * Math.log10(Math.max(x, 1e-7));
  /** BS.1770's two filters (a shelf over 1.5 kHz, a high pass at 38 Hz) over `d`, at 44.1 kHz. */
  function weighted(d) {
    const out = new Float32Array(d.length);
    let src = d;
    for (const [b0, b1, b2, a1, a2] of [[1.5308412300498355, -2.6509799951536985, 1.1690790799210682, -1.6636551132560204, 0.7125954280732254], [1, -2, 1, -1.9891696736297957, 0.9891990357870394]]) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < src.length; i++) {
        const x = src[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        out[i] = y;
      }
      src = out;
    }
    return out;
  }
  /** What a laptop's speakers leave of `d`: a second-order high pass at 200 Hz (run twice). */
  function thin(d) {
    const w = 2 * Math.PI * 200 / 44100, al = Math.sin(w) / 1.4142, c = Math.cos(w), a0 = 1 + al, out = new Float32Array(d.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < d.length; i++) { const x = d[i], y = ((1 + c) / 2 * (x - 2 * x1 + x2) + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; }
    return out;
  }
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len;
      for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c;
        re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m;
      }
    }
  }
  const N = 2048, win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  function spectrum(d, at) {
    const re = new Float32Array(N), im = new Float32Array(N), p = new Float32Array(N / 2);
    for (let i = 0; i < N; i++) re[i] = (d[at + i] ?? 0) * win[i];
    fft(re, im);
    for (let i = 0; i < N / 2; i++) p[i] = re[i] * re[i] + im[i] * im[i];
    return p;
  }
  // The same small differences every time, so two runs measure the same.
  const seeded = () => { let s = 12345; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  globalThis.rendered = async (job) => {
    const real = Math.random, rnd = seeded();
    Math.random = rnd;
    try { return await soundPage.render(job.id, job.which, job.options, job.seconds, { rnd, only: job.only }); } finally { Math.random = real; }
  };
  globalThis.measure = async (job) => {
    const { data: [l, r], rate, seconds } = await rendered(job), n = l.length;
    let peak = 0, sum = 0;
    for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); sum += l[i] + r[i]; }
    const wl = weighted(l), wr = weighted(r), secs = job.seconds ? 3 : job.over;
    const loudest = (secs, wl, wr) => {
      const w = Math.floor(secs * rate), hop = Math.floor(w / 4);
      let best = 0;
      for (let a = 0; a + w <= n; a += hop) { let e = 0; for (let i = a; i < a + w; i++) e += wl[i] * wl[i] + wr[i] * wr[i]; best = Math.max(best, e / w); }
      return -0.691 + 10 * Math.log10(Math.max(best, 1e-12));
    };
    let up = 0, down = 0;
    for (let a = 0; a + N < n; a += N) { const p = spectrum(l, a), q = spectrum(r, a); for (let i = 1; i < N / 2; i++) { up += (p[i] + q[i]) * i * rate / N; down += p[i] + q[i]; } }
    // How long it lasts: from its first to its last 10 ms within 30 dB of its peak.
    const w = Math.floor(rate / 100), floor = peak * 0.0316;
    let first = n, last = 0;
    for (let i = 0; i < n; i++) if (Math.abs(l[i]) > floor || Math.abs(r[i]) > floor) { first = Math.min(first, i); last = i; }
    let start = 0, end = 0;
    for (let i = 0; i < 4; i++) start = Math.max(start, Math.abs(l[i]), Math.abs(r[i]));
    if (!job.seconds && job.id !== 'mixed') for (let i = n - w; i < n; i++) end = Math.max(end, Math.abs(l[i]), Math.abs(r[i]));
    // Stopped dead: loud one millisecond (within 26 dB of the loudest), and 26 dB down for the twenty after the next: a
    // low drum's own wave is as quiet for four between its beats, fifty a second.
    const ms = Math.floor(rate / 1000), rms = new Float32Array(Math.floor(n / ms));
    for (let i = 0; i < rms.length; i++) { let e = 0; for (let j = i * ms; j < (i + 1) * ms; j++) e += l[j] * l[j] + r[j] * r[j]; rms[i] = Math.sqrt(e / ms); }
    const loudMs = rms.reduce((m, v) => Math.max(m, v), 0) * 0.05;
    let stops = 0;
    for (let i = 0; i + 22 < rms.length && !stops; i++) if (rms[i] > loudMs && Math.max(...rms.subarray(i + 2, i + 22)) < rms[i] * 0.05) stops = i / 1000;
    return { peak: db(peak), loud: loudest(secs, wl, wr), small: loudest(secs, thin(thin(wl)), thin(thin(wr))), whole: loudest(seconds - 0.05, wl, wr), centre: up / Math.max(down, 1e-12), length: (last - first) / rate, dc: sum / (2 * n), start, end, stops };
  };
  const seen = new Map();
  /** The picture of sound `id` as it is rendered (soundshape.js). */
  async function gridOf(id) {
    if (seen.has(id)) return seen.get(id);
    const { shape } = soundPage, { data, rate, seconds } = await rendered({ id, which: 'now', options: {}, seconds: 0 }), grid = shape.blank(seconds - 0.4), wide = shape.SLICE * rate;
    for (let t = 0; t < grid.length; t++) for (const d of data) for (const at of [0.25, 0.75]) {
      const p = spectrum(d, Math.round((t + at) * wide - N / 2));
      for (let i = 2; i < N / 2; i++) shape.put(grid, t, i * rate / N, p[i]);
    }
    seen.set(id, grid);
    return grid;
  }
  const table = async (a, b, fn) => { const out = []; for (const x of a) { const row = []; for (const y of b) row.push(fn(await gridOf(x), await gridOf(y))); out.push(row); } return out; };
  globalThis.pairs = async (signs, others) => ({ near: await table(signs, signs, soundPage.shape.apart), warned: await table(signs, others, soundPage.shape.apart) });
  globalThis.clearOver = (signs, fires) => table(signs, fires, (a, b) => soundPage.shape.clear(a, b, 2.5)); // what a warning turns the blasts down by (mix.js DUCKS)
  globalThis.picture = async (jobs) => {
    const W = 380, H = 150, cols = 4, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = cols * W; c.height = Math.ceil(jobs.length / cols) * H;
    g.fillStyle = '#04060c'; g.fillRect(0, 0, c.width, c.height);
    for (let j = 0; j < jobs.length; j++) {
      const { data: [l, r], rate, seconds } = await rendered(jobs[j]), x0 = (j % cols) * W + 6, y0 = Math.floor(j / cols) * H, w = W - 12, n = l.length;
      g.fillStyle = '#e6edf7'; g.font = '11px sans-serif';
      g.fillText(`${jobs[j].label}  ${seconds.toFixed(1)} s`, x0, y0 + 12);
      g.strokeStyle = '#9fe2ff'; g.beginPath();
      for (let x = 0; x < w; x++) { let lo = 0, hi = 0; for (let i = Math.floor(x * n / w); i < (x + 1) * n / w; i++) { const v = (l[i] + r[i]) / 2; lo = Math.min(lo, v); hi = Math.max(hi, v); } g.moveTo(x0 + x, y0 + 38 - hi * 22); g.lineTo(x0 + x, y0 + 38.6 - lo * 22); }
      g.stroke();
      const top = y0 + 64, h = 80, img = g.createImageData(w, h);
      for (let x = 0; x < w; x++) {
        const p = spectrum(l, Math.max(0, Math.floor(x * n / w) - N / 2));
        for (let y = 0; y < h; y++) { // 40 Hz at the foot to 12 kHz at the top, by octaves
          const f = 40 * 300 ** (1 - y / h), v = Math.max(0, Math.min(1, (10 * Math.log10(p[Math.max(1, Math.round(f * N / rate))] + 1e-9) + 25) / 65)), i = (y * w + x) * 4;
          img.data[i] = 255 * v ** 1.6; img.data[i + 1] = 226 * v ** 1.1; img.data[i + 2] = 60 + 195 * v ** 0.7; img.data[i + 3] = 255;
        }
      }
      g.putImageData(img, x0, top);
    }
    return c.toDataURL('image/png').split(',')[1];
  };
}
