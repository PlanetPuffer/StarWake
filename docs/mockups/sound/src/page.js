// The listening page: its rows, and one thing playing at a time. Every press builds the sound afresh and hands it the
// clock; Stop lets go of all of it.
import { GROUPS, ITEMS, createHost } from './items.js';
import { TAKES } from './score.js';

const $ = (s, at = document) => at.querySelector(s);
const el = (tag, cls, to, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; to?.append(e); return e; };
const AHEAD = 0.15, TICK = 25; // seconds queued ahead of the clock, milliseconds between looks
const SETTLE = 0.3; // seconds a compressor just made takes to come up to its level: nothing plays before
const ENDING = 8; // seconds a piece goes on once it is won or lost
const START_VOLUME = 0.2;

let ctx = null, out = null, playing = null;
const volume = $('#volume'), stopButton = $('#stop'), status = $('#status');
volume.value = Math.round(START_VOLUME * 100);
const level = () => (volume.value / 100) ** 1.6; // quiet steps at the bottom

function context() {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = level(); out.connect(ctx.destination); }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}
function stop() {
  if (!playing) return;
  const { gain, host, timer, button } = playing;
  clearInterval(timer);
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  setTimeout(() => { gain.disconnect(); host.stop(); }, 150);
  button.setAttribute('aria-pressed', 'false');
  playing = null;
  stopButton.disabled = true;
  status.textContent = 'Nothing playing';
  document.querySelectorAll('.end').forEach((b) => { b.disabled = true; });
}
function play(item, which, options, button, label) {
  const again = playing?.button === button;
  button.focus(); // Safari leaves a clicked button without it, and the arrow keys start from there
  stop();
  if (again) return;
  const c = context(), gain = c.createGain();
  gain.connect(out);
  const host = createHost(c, gain), piece = item.build(host, which, options), cues = [...piece.cues], start = c.currentTime + SETTLE;
  const step = () => {
    const until = c.currentTime + AHEAD;
    while (cues.length && start + cues[0][0] < until) { const [at, fn] = cues.shift(); fn(Math.max(start + at, c.currentTime + 0.005)); }
    piece.run?.(until, c.currentTime);
    if (c.currentTime > start + piece.length) stop();
  };
  playing = { item, which, options, piece, host, gain, button, start, timer: setInterval(step, TICK) };
  step();
  button.setAttribute('aria-pressed', 'true');
  stopButton.disabled = false;
  status.textContent = `${item.name} · ${label}`;
  if (item.music && which !== 'now') button.closest('.row').querySelectorAll('.end').forEach((b) => { b.disabled = false; });
}

/** A strip of choices, one pressed; `pick(value)` as it changes. */
function strip(to, name, choices, value, pick) {
  const box = el('div', 'seg', to);
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', name);
  const buttons = choices.map(([id, text]) => {
    const b = el('button', '', box, text);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(id === value));
    b.addEventListener('click', () => { buttons.forEach((o) => o.setAttribute('aria-pressed', String(o === b))); pick(id); });
    return b;
  });
  return box;
}
const SIDES = [['compact', 'Compact'], ['hegemony', 'Hegemony'], ['bloom', 'Bloom'], ['rogue', 'Rogues']];
const LETTERS = ['A', 'B', 'C'];
const TAKE_NAMES = { bolt: 'bolt', crack: 'crack', thrum: 'thrum', iron: 'iron', choir: 'voices', engine: 'machine', march: 'march', tide: 'tide', drop: 'drop', fit: 'tools', chord: 'notes' };
const lettered = (takes) => takes.map((t, i) => [t, `${LETTERS[i]} · ${TAKE_NAMES[t]}`]);

function row(item, box, shared) {
  const r = el('div', 'row', box), options = item.music ? { stage: 0 } : {};
  const all = () => ({ ...shared, ...options });
  const name = el('div', 'name', r, item.name);
  if (item.kind) el('small', '', name, item.kind === 'none' ? '' : item.kind);
  if (item.side && item.side !== 'any') el('small', '', name, item.side);
  const buttons = el('div', 'plays', r);
  const button = (which, text) => {
    const b = el('button', which === 'now' ? 'play now' : 'play', buttons, text);
    b.type = 'button';
    b.dataset.item = item.id;
    b.dataset.which = which;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `${item.name}: ${text}`);
    b.addEventListener('click', () => play(item, which, all(), b, text));
    return b;
  };
  if (item.silent) el('span', 'silent', buttons, 'Now: silent');
  else button('now', 'Now');
  if (item.levels) { button('l1', 'Level 1'); button('l5', 'Level 5'); } else button('new', 'Proposed');
  const more = el('div', 'more', r);
  const change = (key) => (v) => {
    options[key] = v;
    if (playing?.item === item && playing.which !== 'now') { Object.assign(playing.options, options); if (playing.piece.change) playing.piece.change(ctx.currentTime); }
  };
  if (item.stages) strip(more, `${item.name}: stage`, item.stages.map((s, i) => [i, s]), 0, change('stage'));
  if (item.takes) { options.take = item.takes[0]; strip(more, `${item.name}: take`, lettered(item.takes), item.takes[0], change('take')); }
  if (item.sides) { options.side = 'hegemony'; strip(more, `${item.name}: whose tune`, SIDES, 'hegemony', change('side')); }
  if (item.moods) strip(more, `${item.name}: who is winning`, [['winning', 'Winning'], ['even', 'Even'], ['losing', 'Losing']], 'even', change('mood'));
  if (item.music) {
    const last = el('div', 'seg', more);
    last.setAttribute('role', 'group');
    last.setAttribute('aria-label', `${item.name}: your hull, and how it ends`);
    const hurt = el('button', '', last, 'Hull nearly gone');
    hurt.type = 'button';
    hurt.setAttribute('aria-pressed', 'false');
    hurt.addEventListener('click', () => { const on = hurt.getAttribute('aria-pressed') !== 'true'; hurt.setAttribute('aria-pressed', String(on)); change('hurt')(on); });
    for (const [won, text] of [[true, 'You win'], [false, 'You lose']]) {
      const b = el('button', 'end', last, text);
      b.type = 'button';
      b.disabled = true;
      b.addEventListener('click', () => { if (playing?.item !== item) return; playing.piece.end?.(ctx.currentTime + 0.05, won); playing.piece.length = ctx.currentTime - playing.start + ENDING; });
    }
  }
  if (!more.children.length) more.remove();
}

const main = $('main'), nav = $('nav');
for (const g of GROUPS) {
  const s = el('section', '', main), shared = {};
  s.id = g.id;
  const a = el('a', '', nav, g.title);
  a.href = `#${g.id}`;
  el('h2', '', s, g.title);
  if (g.note) el('p', 'note', s, g.note);
  const set = (key) => (v) => {
    shared[key] = v;
    if (playing?.item.group !== g.id) return;
    const { button } = playing; // from the top, the new way
    stop();
    button.click();
  };
  const bar = el('div', 'shared', s);
  if (g.id === 'music') strip(bar, 'Where you are', [['belt', 'Belt'], ['ringed', 'Ringed'], ['corona', 'Corona'], ['nebula', 'Nebula'], ['wrecks', 'Wrecks']], 'belt', set('place'));
  if (g.id === 'arrivals') {
    shared.take = 'drop';
    strip(bar, 'Take', lettered(['drop', 'crack']), 'drop', set('take'));
    strip(bar, 'Whose', [['compact', 'Compact'], ['hegemony', 'Hegemony'], ['bloom', 'Bloom']], 'hegemony', set('flies'));
    strip(bar, 'How near', [['near', 'Near'], ['far', 'Far']], 'near', set('near'));
    strip(bar, 'Which side', [['left', 'Left'], ['middle', 'Middle'], ['right', 'Right']], 'middle', set('side2'));
  }
  if (g.id === 'dock') {
    shared.take = 'fit';
    strip(bar, 'Take', lettered(['fit', 'chord']), 'fit', set('take'));
    strip(bar, 'Your side (a rank)', SIDES, 'compact', set('side'));
  }
  if (g.id === 'warnings') strip(bar, 'Whose boss', SIDES, 'hegemony', set('side'));
  if (!bar.children.length) bar.remove();
  const box = el('div', 'rows', s);
  for (const item of ITEMS.filter((i) => i.group === g.id)) row(item, box, shared);
}

volume.addEventListener('input', () => { if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.02); });
stopButton.addEventListener('click', stop);
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') stop();
  else if (e.key === '-' || e.key === '=' || e.key === '+') { volume.value = Number(volume.value) + (e.key === '-' ? -5 : 5); volume.dispatchEvent(new Event('input')); }
  else if (e.key.startsWith('Arrow') && document.activeElement?.tagName === 'BUTTON') { // along a row, and to the row above or below
    const plays = [...document.querySelectorAll('button:not(:disabled)')], here = document.activeElement, i = plays.indexOf(here);
    let to = null;
    if (e.key === 'ArrowRight') to = plays[i + 1];
    else if (e.key === 'ArrowLeft') to = plays[i - 1];
    else {
      const rows = [...document.querySelectorAll('.row')], at = rows.indexOf(here.closest('.row'));
      to = rows[at + (e.key === 'ArrowDown' ? 1 : -1)]?.querySelector('.play');
    }
    if (to) { e.preventDefault(); to.focus(); to.scrollIntoView({ block: 'nearest' }); }
  }
});

const CHUNK = 0.1; // seconds queued at a time in an offline render
/** For tests/tools/soundcheck.mjs: row `id` rendered off line, `seconds` of it, as `[left, right]` and what it cost. */
globalThis.soundPage = {
  items: ITEMS.map(({ id, name, group, levels, music, silent, sided, stages, takes, placed }) => ({ id, name, group, levels, music, silent, sided, stages, takes: takes ?? (group === 'arrivals' && placed ? ['drop', 'crack'] : group === 'dock' ? ['fit', 'chord'] : null) })),
  takes: TAKES,
  async render(id, which, options = {}, seconds = 0, { room = true, rnd = Math.random, then, only } = {}) {
    const item = ITEMS.find((i) => i.id === id), rate = 44100;
    const probe = new OfflineAudioContext(2, 1, rate); // its length is only known once built
    const long = seconds || Math.min(40, item.build(createHost(probe, probe.destination, { room: false }), which, options).length), ask = long + SETTLE;
    const off = new OfflineAudioContext(2, Math.ceil(ask * rate), rate), host = createHost(off, off.destination, { rnd, room });
    const piece = item.build(host, which, options);
    if (only) for (const [name, g] of Object.entries(host.fresh.band.layers)) if (name !== only) g.disconnect(); // one layer of the band alone
    const cues = [...piece.cues, ...(then ?? []).map(([at, what, arg]) => [at, (t) => piece[what](t, arg)])].map(([at, fn]) => [at + SETTLE, fn]).sort((a, b) => a[0] - b[0]);
    let most = 0, planMs = 0;
    const plan = (t) => { // everything due in the next CHUNK, as the game queues it: a little ahead, never the whole piece
      const t0 = performance.now();
      while (cues.length && cues[0][0] < t + CHUNK) { const [at, fn] = cues.shift(); fn(at); }
      piece.run?.(t + CHUNK, 0);
      if (which !== 'now') most = Math.max(most, host.fresh.mix.playing(t));
      planMs += performance.now() - t0;
    };
    plan(0);
    for (let i = 1; i * CHUNK < ask; i++) off.suspend(i * CHUNK).then(() => { plan(i * CHUNK); off.resume(); });
    const t1 = performance.now(), buf = await off.startRendering();
    const from = Math.floor(SETTLE * rate);
    return { seconds: long, rate, data: [buf.getChannelData(0).subarray(from), buf.getChannelData(1).subarray(from)], planMs, renderMs: performance.now() - t1 - planMs, made: which === 'now' ? null : { ...host.fresh.kit.made }, most };
  },
};
