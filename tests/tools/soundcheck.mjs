// `node tests/tools/soundcheck.mjs [<id> ...] [--group weapons,dock] [--which now,new,l1,l5] [--takes] [--layers]
//                                  [--pictures <dir>] [--budget] [--press] [--json <file>]`
//
// The sounds of docs/mockups/sound/sound.html (the sound design, 2026-12-23) measured, as nobody here can hear them: every
// row rendered off line in the installed Chrome, headless, and for each its peak (dBFS); its loudness, weighted as BS.1770
// does (the loudest 100 ms; for music the loudest 3 s); the same as a laptop's speakers have it (nothing under 200 Hz);
// the mean over the whole; the middle of its spectrum (Hz, by energy); and how long it lasts to 30 dB under its peak.
// A failure (it exits 1): silence, a peak at or over -0.5 dBFS, a sound that starts or stops dead, DC, a console error, any
// request. A fault in one of today's own sounds is named on its line and is not a failure.
//
// --takes: every take and side, not the first alone (music always has every take). --pictures: a sheet of waveforms and spectrograms for
// each group. --layers: how loud each layer of the band is alone. --budget: the mixed battle's sounds at once, and what a
// second of it costs the main thread to plan and the audio thread to render; over BUDGET times today's is a failure.
// --press: the page used live, every button pressed until it is heard, and its keys.
//
// CHROME names the browser when it is not in the usual place. Build the page first (docs/mockups/sound/build.mjs).
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome } from '../../scripts/shot-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), ids = [], opt = {};
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) ids.push(args[i]);
  else if (['--takes', '--budget', '--layers', '--press'].includes(args[i])) opt[args[i].slice(2)] = true;
  else opt[args[i].slice(2)] = args[++i];
}
const BUDGET = 3.5; // times what today's battle costs the audio thread (2.4 to 3.0 measured, on a busy machine)
const problems = [];
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) problems.push(`request: ${r.url()}`); });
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

  const items = await page.evaluate(() => soundPage.items);
  const groups = opt.group?.split(',');
  const wanted = items.filter((i) => (ids.length ? ids.includes(i.id) : !groups || groups.includes(i.group)));
  const jobs = [];
  for (const i of wanted) {
    const whiches = [...(i.silent ? [] : ['now']), ...(i.levels ? ['l1', 'l5'] : ['new'])].filter((w) => !opt.which || opt.which.split(',').includes(w));
    for (const which of whiches) {
      const takes = which !== 'now' && i.takes && (opt.takes || i.music) ? i.takes : [i.takes?.[0]];
      const stages = i.music && which !== 'now' ? i.stages.map((_, s) => s) : [undefined];
      const sides = i.sided && opt.takes && which !== 'now' ? ['compact', 'hegemony', 'bloom', 'rogue'] : [undefined];
      for (const take of takes) for (const stage of stages) for (const side of sides) {
        const options = { ...(take && { take }), ...(stage !== undefined && { stage }), ...(side && { side }) };
        jobs.push({ id: i.id, group: i.group, which, options, seconds: i.music ? 24 : 0, label: [i.id, which, take, side, stage !== undefined && i.stages[stage]].filter(Boolean).join(' ') });
      }
    }
  }
  const results = [];
  console.log('sound'.padEnd(44), ' peak   loud laptop  whole  centre  length');
  for (const job of jobs) {
    const m = await page.evaluate((j) => measure(j), job);
    results.push({ ...job, ...m });
    if (opt.layers && job.group === 'music' && job.which !== 'now') {
      const names = ['drone', 'pad', 'choir', 'brass', 'tune', 'strings', 'arp', 'bass', 'kick', 'hat', 'taiko', 'tick', 'heart', 'swarm'], parts = [];
      for (const only of names) { const one = await page.evaluate((j) => measure(j), { ...job, only, seconds: 12 }); if (one.loud > -60) parts.push(`${only} ${one.loud.toFixed(0)}`); }
      console.log(`    ${parts.join('  ')}`);
    }
    const bad = [m.loud < -55 && 'silent', m.peak > -0.5 && 'near clipping', Math.abs(m.dc) > 0.002 && `DC ${m.dc.toFixed(4)}`, m.start > 0.02 && 'click at start', m.end > 0.004 && 'cut off at its end', m.stops > 0 && `stops dead at ${m.stops.toFixed(2)} s`].filter(Boolean);
    if (job.which !== 'now') for (const b of bad) problems.push(`${job.label}: ${b}`);
    console.log(job.label.padEnd(44), m.peak.toFixed(1).padStart(5), m.loud.toFixed(1).padStart(6), m.small.toFixed(1).padStart(6), m.whole.toFixed(1).padStart(6), `${Math.round(m.centre)}`.padStart(6), m.length.toFixed(2).padStart(7), bad.length ? `  ${bad.join(', ')}` : '');
  }
  if (opt.json) writeFileSync(opt.json, JSON.stringify(results, null, 1));
  if (opt.pictures) {
    mkdirSync(opt.pictures, { recursive: true });
    for (const group of new Set(jobs.map((j) => j.group))) {
      const data = await page.evaluate((list) => picture(list), jobs.filter((j) => j.group === group));
      writeFileSync(join(opt.pictures, `${group}.png`), Buffer.from(data, 'base64'));
      console.log(join(opt.pictures, `${group}.png`));
    }
  }
  if (opt.budget) {
    const kinds = [['now', 'now', {}], ['proposed', 'new', {}], ['proposed, no echo', 'new', { room: false }]], best = {};
    for (let i = 0; i < 5; i++) { // turn about, so a busy machine is as hard on each; the best of each
      for (const [label, which, more] of kinds) {
        const b = await page.evaluate(async ([w, m]) => { const { planMs, renderMs, made, most } = await soundPage.render('mixed', w, {}, 24, m); return { plan: planMs, render: renderMs, made, most }; }, [which, more]);
        if (!best[label] || b.render < best[label].render) best[label] = b;
      }
    }
    const times = best.proposed.render / best.now.render;
    console.log(`the proposed battle costs the audio thread ${times.toFixed(1)} times today's (at most ${BUDGET})`);
    if (times > BUDGET) problems.push(`over budget: ${times.toFixed(1)} times today's`);
    for (const [label, b] of Object.entries(best)) {
      console.log(`${label.padEnd(20)} main thread ${(b.plan / 24).toFixed(1)} ms a second, audio thread ${(b.render / 24).toFixed(1)} ms a second${b.made ? `, ${Math.round(b.made.sources / 24)} sources and ${Math.round(b.made.nodes / 24)} nodes a second, ${b.most} sounds at once at most` : ''}`);
    }
  }
  if (opt.press) {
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
} finally {
  await browser.close();
}
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exitCode = 1;
} else console.log('\nno problems');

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
    const wl = weighted(l), wr = weighted(r), secs = job.seconds ? 3 : 0.1;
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
    // Stopped dead: loud one millisecond (within 26 dB of the loudest), and 26 dB down for the four after the next.
    const ms = Math.floor(rate / 1000), rms = new Float32Array(Math.floor(n / ms));
    for (let i = 0; i < rms.length; i++) { let e = 0; for (let j = i * ms; j < (i + 1) * ms; j++) e += l[j] * l[j] + r[j] * r[j]; rms[i] = Math.sqrt(e / ms); }
    const loudMs = rms.reduce((m, v) => Math.max(m, v), 0) * 0.05;
    let stops = 0;
    for (let i = 0; i + 6 < rms.length && !stops; i++) if (rms[i] > loudMs && Math.max(rms[i + 2], rms[i + 3], rms[i + 4], rms[i + 5]) < rms[i] * 0.05) stops = i / 1000;
    return { peak: db(peak), loud: loudest(secs, wl, wr), small: loudest(secs, thin(thin(wl)), thin(thin(wr))), whole: loudest(seconds - 0.05, wl, wr), centre: up / Math.max(down, 1e-12), length: (last - first) / rate, dc: sum / (2 * n), start, end, stops };
  };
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
