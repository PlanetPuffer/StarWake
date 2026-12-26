// The build map: Cairn from above, flat and still, with one panel for what is picked. Drawn into the page by `home.map`.
import { BUILT, DEG, LANDINGS, LOTS, PADS, SECTIONS, SPOTS, STRIP, WALL, brink, edgeX } from './places.js';
import { SIGNS } from './signs.js';
import { STATES } from './states.js';

const NS = 'http://www.w3.org/2000/svg', INK = '#f1eaec', SOFT = '#a79fb0', ROSE = '#e48fb0', RED = '#ff6a5c', GOLD = '#ffd49a', BACK = '#0b0f18';
const CSS = `
  body { margin: 0; background: ${BACK}; color: ${INK}; font: 500 17px/1.4 "Chakra Petch", sans-serif; }
  .base { display: grid; grid-template: 68px minmax(0, 1fr) / minmax(0, 1fr) 420px; width: 100vw; height: 100vh; }
  .top { grid-column: 1 / -1; display: flex; align-items: center; gap: 44px; padding: 0 28px; background: #111622; }
  .top h1 { margin: 0 auto 0 0; font-size: 26px; font-weight: 700; } .top span { color: ${SOFT}; } .top b { margin-left: 8px; font-weight: 600; color: ${INK}; } .top .money b { color: ${GOLD}; }
  button { font: inherit; font-weight: 600; color: ${INK}; background: #232a3a; border: 0; padding: 11px 20px; cursor: pointer; } button.main { color: #17101a; background: ${ROSE}; } button small { font: inherit; opacity: 0.72; margin-left: 8px; }
  .map { position: relative; overflow: hidden; } .map > svg { display: block; width: 100%; height: 100%; }
  .panel { display: flex; flex-direction: column; gap: 6px; padding: 28px; background: #151b29; } .panel h2 { margin: 0; font-size: 27px; font-weight: 700; line-height: 1.2; } .panel p { margin: 0 0 14px; color: ${SOFT}; } .panel .foot { margin-top: auto; display: grid; }
  .row { display: grid; grid-template-columns: 34px 1fr auto; align-items: center; gap: 14px; padding: 10px 12px; margin: 0 -12px; } .row svg { width: 32px; height: 32px; } .row em { font-style: normal; color: ${GOLD}; } .row.no { opacity: 0.55; } .row.no em { color: ${INK}; }
  .row.on { grid-template-columns: 34px 1fr auto; background: #232b3e; box-shadow: inset 3px 0 ${ROSE}; } .row.on p { grid-column: 2 / -1; margin: -8px 0 4px; } .row.on button { grid-column: 2 / -1; justify-self: start; }
  .small { position: absolute; right: 10px; top: 10px; width: 92px; height: 78px; background: #0b0f18cc; }
  @media (max-width: 600px) {
    body { font-size: 16px; } .base { grid-template: auto 392px minmax(0, 1fr) / 100%; } .top { flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; } .top h1 { font-size: 21px; flex: 1 0 40%; margin: 0; } .top button { padding: 9px 14px; }
    .panel { padding: 14px 20px; gap: 2px; } .panel h2 { font-size: 21px; } .panel p { margin-bottom: 6px; } .row { padding: 7px 12px; }
  }`;
const node = (tag, attrs, to, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; to?.append(e); return e; };
const n1 = (v) => Math.round(v * 10) / 10, path = (pts, shut = true) => `M${pts.map(([x, z]) => `${n1(x)} ${n1(z)}`).join('L')}${shut ? 'Z' : ''}`;
const ringOf = (R, n = 90) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, r = typeof R === 'function' ? R(a) : R; return [Math.cos(a) * r, Math.sin(a) * r]; });
const sign = (id, to, k = 1, ink = INK, tone = ROSE) => { const g = node('g', { transform: `scale(${k})` }, to); node('path', { d: SIGNS[id][0], fill: tone }, g); node('path', { d: SIGNS[id][1], fill: ink }, g); return g; };
const pips = (n, to, y, gap = 6) => { for (let i = 0; i < n; i++) node('circle', { cx: (i - (n - 1) / 2) * gap, cy: y, r: 2.1, fill: GOLD }, to); };
const crack = (to, r) => { node('circle', { r, fill: 'none', stroke: RED, 'stroke-width': 2.4 }, to); node('path', { d: `M${-r * 0.3} ${-r}L${r * 0.2} ${-r * 0.35}L${-r * 0.25} ${r * 0.1}L${r * 0.3} ${r}`, fill: 'none', stroke: RED, 'stroke-width': 2.8 }, to); };

/** The base from above over `box` (its viewBox). `hurt`: what is broken; `picked`: a spot's `zone` and number. */
function ground(state, box, { hurt = { wall: [], spots: [] }, picked = null, spots = true } = {}) {
  const svg = node('svg', { viewBox: box.join(' '), preserveAspectRatio: 'xMidYMid slice' }), g = svg, edge = edgeX(STRIP.z);
  node('path', { d: path(ringOf((a) => brink(a))), fill: '#242331' }, g);
  for (const [x, z, r] of LANDINGS) { node('circle', { cx: x, cy: z, r, fill: '#2d2a38' }, g); const s = node('g', { transform: `translate(${x} ${z}) rotate(${(Math.atan2(-z, -x) / DEG) + 90})` }, g); for (const y of [12, -4]) node('path', { d: `M-14 ${y}L0 ${y - 13}L14 ${y}`, fill: 'none', stroke: '#6d6577', 'stroke-width': 4 }, s); }
  node('path', { d: path(WALL), fill: '#2f2c3c' }, g);
  for (const [R, ink] of [[122, '#3a3647'], [96, '#443f52'], [69, '#4f495e'], [44, '#5b546b']]) node('path', { d: path(ringOf(R, 14)), fill: ink }, g);
  node('path', { d: `M${STRIP.from} ${STRIP.z - 10}H${edge + STRIP.past}V${STRIP.z + 10}H${STRIP.from}Z`, fill: '#4b4557' }, g); for (const k of [-1, 1]) node('path', { d: `M${STRIP.from + 40} ${STRIP.z + k * 3.6}H${edge + STRIP.past - 6}`, stroke: GOLD, 'stroke-width': 1.6 }, g);
  node('path', { d: 'M13 0L-3 3.4L-8 10L-9 3L-9 -3L-8 -10L-3 -3.4Z', fill: '#ffffff', transform: `translate(${STRIP.from + 30} ${STRIP.z})` }, g);
  PADS.forEach(([x, z], i) => { node('rect', { x: x - 10, y: z - 10, width: 20, height: 20, rx: 3, fill: '#3a3647' }, g); if (i < state.pads) node('path', { d: 'M9 0L-2 2.6L-6 7L-6.6 0L-6 -7L-2 -2.6Z', fill: '#c9d2e0', transform: `translate(${x} ${z})` }, g); });
  SECTIONS.forEach(({ sides }, n) => { // the wall: a line for one not built, a band as thick as its level for one that is, red and open where it is broken
    const pts = [...sides.map((i) => WALL[i]), WALL[(sides.at(-1) + 1) % WALL.length]], level = state.wall[n], down = hurt.wall.includes(n), gone = level === 0;
    const trim = ([a, b], k) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * k) / l, a[1] + ((b[1] - a[1]) * k) / l]; }; pts[0] = trim([pts[0], pts[1]], 7); pts[pts.length - 1] = trim([pts.at(-1), pts.at(-2)], 7);
    node('path', { d: path(pts, false), fill: 'none', stroke: down ? RED : gone ? '#6d6577' : '#d9cfd3', 'stroke-width': gone ? 2 : 4 + level * 2.6, 'stroke-dasharray': gone ? '3 7' : down ? '16 11' : 'none', 'stroke-linejoin': 'round' }, g);
  });
  const heart = node('g', {}, g); node('path', { d: 'M0 -30C15 -14 15 12 7 26H-7C-15 12 -15 -14 0 -30Z', fill: INK }, heart); node('circle', { cy: -2, r: 7.4, fill: '#ffb27a' }, heart);
  if (!spots) return svg;
  LOTS.forEach(([x, z], i) => { const name = BUILT[i], level = state.lots[name], s = node('g', { transform: `translate(${n1(x)} ${n1(z)})` }, g); node('rect', { x: -21, y: -21, width: 42, height: 42, rx: 7, fill: level ? '#1a1f2e' : 'none', stroke: level ? 'none' : '#8b8296', 'stroke-width': 1.8 }, s); if (level) { sign(name, node('g', { transform: 'translate(0 -4)' }, s), 1.12); pips(level, s, 15); } });
  const all = [...['inside', 'outside', 'strip'].flatMap((zone) => SPOTS[zone].map((at, i) => [zone, i, at, state.spots[zone][i]])), ...SECTIONS.flatMap(({ gun }, i) => (state.wall[i] && !hurt.wall.includes(i) ? [['wall', i, WALL[gun], state.wallGuns[i]]] : []))];
  for (const [zone, i, [x, z], id] of all) { // the marked spots
    const s = node('g', { transform: `translate(${n1(x)} ${n1(z)})` }, g), on = picked?.[0] === zone && picked[1] === i, bad = hurt.spots.includes(`${zone}${i}`);
    if (on) node('circle', { r: 23, fill: ROSE, opacity: 0.25 }, s);
    node('circle', { r: 15.5, fill: id ? '#1a1f2e' : zone === 'wall' ? '#242331' : 'none', stroke: on ? ROSE : id ? 'none' : '#8b8296', 'stroke-width': on ? 3 : 1.8 }, s);
    if (id) { sign(id, node('g', { transform: 'translate(0 -3)' }, s), 0.8, bad ? '#8f8794' : INK, bad ? '#5d5664' : ROSE); if (!bad) pips(1 + ((i + zone.length) % 2), s, 11.4, 5); }
    if (bad) crack(s, 15.5);
  }
  return svg;
}

const money = (n) => n.toLocaleString('en-CA');
const INSIDE = [['flak', 'Flak gun', 300], ['popup', 'Pop-up gun', 500], ['smokegun', 'Smoke gun', 500], ['mortar', 'Siege mortar', 600], ['repairrig', 'Repair rig', 800], ['battery', 'Missile battery', 900], ['flakbattery', 'Flak battery', 1000, 'A wall of bursts across a landing ground.'], ['generator', 'Shield dome', 3000]];
/** The whole screen in a middle base with `credits`, a section of wall with its gun and a battery broken (a quarter of their price, a fifth off for its Workshop II); `picked`: with an empty spot inside the wall picked. */
export function map({ picked = false, phone = false, credits = 2750 } = {}) {
  const state = STATES.middle, hurt = { wall: [7], spots: ['inside1'] }, spot = ['inside', 7], html = (s) => { const d = document.createElement('div'); d.innerHTML = s; return d.firstElementChild; };
  const guns = [...Object.values(state.spots).flat(), ...state.wallGuns].filter(Boolean).length;
  document.head.append(html(`<style>${CSS}</style>`)); document.body.replaceChildren();
  const page = html('<div class="base"></div>'), count = (k, v, kind = '') => `<span class="${kind}">${k}<b>${v}</b></span>`;
  page.append(html(`<div class="top"><h1>Cairn</h1>${count('Credits', money(credits), 'money')}${count('Defences', `${guns} of 18`)}${count('Ships', '4 of 4')}<button>Fix all<small>300</small></button></div>`));
  const frame = html('<div class="map"></div>'), [x, z] = SPOTS.inside[7];
  frame.append(ground(state, phone ? [x - 195, z - 175, 390, 392] : [-565, -412, 1130, 806], { hurt, picked: picked ? spot : null }));
  if (phone) { const small = html('<div class="small"></div>'), over = ground(state, [-530, -530, 1060, 920], { hurt, spots: false }); over.style.cssText = 'width:100%;height:100%'; node('rect', { x: x - 195, y: z - 175, width: 390, height: 392, fill: 'none', stroke: ROSE, 'stroke-width': 14 }, over); small.append(over); frame.append(small); }
  const panel = html('<div class="panel"></div>'), row = (id, name, price, line) => { const short = price - credits, r = html(`<div class="row${line ? ' on' : ''}${short > 0 ? ' no' : ''}"><svg viewBox="-13 -13 26 26"></svg><span>${name}</span><em>${short > 0 ? `Short ${money(short)}` : money(price)}</em>${line ? `<p>${line}</p><button class="main">Buy</button>` : ''}</div>`); sign(id, r.firstElementChild); return r; };
  if (picked) panel.append(html('<h2>Empty spot</h2>'), html('<p>Inside the wall</p>'), ...(phone ? INSIDE.slice(3) : INSIDE).map((i) => row(...i)));
  else {
    panel.append(html('<h2>Three things are broken</h2>'), html('<p>They mend by themselves in time.</p>'));
    for (const [id, name, price] of [['battery', 'Missile battery', 180], ['wall', 'Wall 8', 60], ['flak', 'Flak gun on it', 60]]) { const r = html(`<div class="row"><svg viewBox="-13 -13 26 26"></svg><span>${name}</span><button>Fix<small>${price}</small></button></div>`); if (id === 'wall') node('path', { d: 'M-12 7V-3H-8V-7H-3V-3H3V-7H8V-3H12V7Z', fill: INK }, r.firstElementChild); else sign(id, r.firstElementChild); panel.append(r); }
    panel.append(html('<div class="foot"><button class="main">Take off</button></div>'));
  }
  page.append(frame, panel); document.body.append(page);
}
window.base = { map };
