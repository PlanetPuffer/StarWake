// index.html?map=a|b|c [&tab] : one of the three maps on the warp screen, or as the hangar's War tab; map=a1|a2: the simple
// ones (see simple.js).
import { CHOICES, loadArt } from './kit.js';
import { chart } from './chart.js';
import { table } from './table.js';
import { SETS, loadFlat, simple, strip } from './simple.js';
import { view } from './view.js';

const ask = new URLSearchParams(location.search), which = ask.get('map') ?? 'a', tab = ask.has('tab'), at = document.getElementById.bind(document);
const el = (tag, cls, parent, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; parent.appendChild(e); return e; };
const stage = at('stage'), map = at('map'), k = Math.min(innerWidth / 1600, innerHeight / 900);
stage.style.transform = `scale(${k}) translateX(-50%)`;

const box = (e, x, y, w, h) => Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, ...(h ? { height: `${h}px` } : {}) });
const plain = /^a[12]$/.test(which), set = ask.get('set') ?? 'three', line = Number(ask.get('line') ?? 18);
await (plain ? loadFlat() : loadArt());
await Promise.all(['600 18px "Chakra Petch"', '700 18px "Chakra Petch"', '500 14px "IBM Plex Mono"', '600 14px "IBM Plex Mono"', '600 22px "Chakra Petch"', '600 22px "IBM Plex Mono"'].map((f) => document.fonts.load(f)));

/** The destinations' buttons, at the `spots` (their top middles) a map gives. */
const buttons = (spots) => CHOICES.forEach((c, i) => {
  const b = el('button', `go${i === 0 ? ' on' : ''}`, map, `<span class="k">${i + 1}</span><p>${c.name}<small>${c.what}</small></p>`);
  Object.assign(b.style, { left: `${spots[i][0]}px`, top: `${spots[i][1]}px` });
});

const draw = { a: chart, b: table, c: view }[which];
if (tab) {
  stage.style.background = '#050a14';
  document.querySelector('h1').textContent = 'WAR · LORRICK VERGE';
  at('war').textContent = 'CAMPAIGN 1 · 4 RUNS · LINE +18 OF 100';
  box(map, 230, 110, 1140, 638);
  map.className = 'framed';
  draw(map, 1140, 638, { tab: true });
} else {
  at('war').textContent = `WAR · LORRICK VERGE · LINE ${line < 0 ? '−' : '+'}${Math.abs(line)} · THIS RUN +3`;
  const w = 960, h = 538, x = 177, y = 98;
  box(map, x, y, w, h);
  map.className = which === 'b' ? '' : 'framed';
  if (plain) simple(map, w, h, { least: which === 'a2', set, line });
  else buttons(draw(map, w, h, { tab: false }));
  const shop = el('div', '', stage, '<b>WARP SHOP</b><i>CREDITS 1,240</i><div>REPAIR KIT<span>190</span></div><div>WING BEACON<span>315</span></div><div>DECOY<span>150</span></div><div>SCANNER PULSE<span>150</span></div>');
  shop.id = 'shop';
  box(shop, x + w + 16, y, 270);
  const detail = el('div', '', stage, `<span class="k">1</span>${strip(set).map((t, i) => `<span${i === 3 ? ' style="color:var(--gate)"' : ''}>${t}</span>`).join('')}`);
  detail.id = 'detail';
  box(detail, x, y + h + 10, w);
  const hint = el('div', '', stage, `CLICK A DESTINATION OR PRESS 1–${plain ? SETS[set].length : 3}`);
  hint.id = 'hint';
  hint.style.top = `${y + h + 108}px`;
}
window.ready = true;
