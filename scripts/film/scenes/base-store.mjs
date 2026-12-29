// The store's screen in the hangar's Cairn tab (src/ui/basemap.js), worked with a drawn pointer: a gun bought straight onto a spot and swapped
// with the store, dragged out and back, bought into the store and sold, one fixed there, and the defending ships on duty and in reserve.
import { eye, f, sector, sw } from '../kit.js';

const gun = (id, level = 1, more = {}) => ({ id, level, ...more });
const BASE = () => ({
  lots: { l1: { id: 'homes', level: 2 }, l3: { id: 'hangar', level: 2 }, l5: { id: 'power', level: 1 } },
  walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 1 }])),
  spots: { i2: gun('mortar', 2), w2: gun('fieldgun'), w4: gun('beamtower'), o1: gun('popup'), o4: gun('rocketcarrier'), i5: gun('battery', 2), s1: gun('flak', 2), s3: gun('flak') },
  store: [gun('fieldgun', 3), gun('fieldgun'), gun('pointdef', 2), gun('smokegun'), gun('flakbattery', 1, { broken: true })],
  ships: [['nightjar', 3], ['nightjar', 2], ['gunship', 3], ['interceptor', 2], ['interceptor', 1], ['wayfarer', 2], ['wayfarer', 1], ['wayfarer', 1], ['mattock', 1], ['interceptor', 1]]
    .map(([ship, level], look) => ({ ship, level, look })),
  yard: { cleared: 0, next: null },
});

const $ = (q) => document.querySelector(q);
const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const send = (el, type, [x, y], more = {}) => {
  const Kind = type === 'click' ? MouseEvent : PointerEvent;
  el.dispatchEvent(new Kind(type, { bubbles: true, clientX: x, clientY: y, button: 0, detail: type === 'click' ? 1 : 0, ...more }));
};
let pointer, at, todo, held;
/** The pointer drawn, for the film has none of its own. */
function arrow() {
  if (pointer?.isConnected) return;
  pointer = document.createElement('div');
  pointer.innerHTML = '<svg width="22" height="30" viewBox="0 0 22 30"><path d="M2 2V24L8 19L12 28L16 26L12 18H20Z" fill="#fff" stroke="#000" stroke-width="1.6"/></svg>';
  pointer.style.cssText = 'position:fixed;left:0;top:0;z-index:120;pointer-events:none';
  document.body.append(pointer);
}
function point(to) {
  at = to;
  pointer.style.transform = `translate(${to[0] - 2}px,${to[1] - 2}px)`;
  if ($('.bm')) send($('.bm'), 'pointermove', to, held ? { buttons: 1 } : {});
}
/** `steps` to do on the screen that is up, the pointer at rest: see tab. */
export function hand(steps) {
  todo = steps.map((s) => [...s]);
  held = null;
  arrow();
  point([640, 420]);
}
/** The dock open on Cairn with `base`, the pointer at rest, `steps` to do: `[second, 'click', what]` or `[second, 'drag', what, onto, till]`. */
export function tab(steps, base = BASE()) {
  sw.run.over = false;
  sector();
  sw.run.over = true;
  sw.progress.credits = 24500;
  Object.assign(sw.progress.base, base);
  sw.showRunOver({ sector: 9 }, { still: true });
  $('#btn-continue').click();
  $('.dock-tab[data-tab="cairn"]').click();
  hand(steps);
}
/** Out of the dock, for a scene of another kind that may come after: the pointer away, and a run under way. */
export const away = () => pointer?.remove();
export const leaveDock = () => { away(); if (sw.run?.over) $('.dock-launch').click(); };
/** What of tab's steps is due at share `u` of a scene of `seconds`. */
export function work(seconds, u) {
  const now = u * seconds, step = todo[0];
  if (!step) return;
  const [when, kind, what, onto, till] = step;
  if (held) {
    const k = Math.min(1, (now - held.from) / (till - held.from)), to = middle($(onto));
    point([held.start[0] + (to[0] - held.start[0]) * k, held.start[1] + (to[1] - held.start[1]) * k]);
    if (k >= 1) { held = null; send($(onto), 'pointerup', to); todo.shift(); }
    return;
  }
  const el = $(what);
  if (!el) throw new Error(`nothing at ${what}, ${now.toFixed(1)} s in`);
  const to = middle(el), left = when - now;
  if (left > 0.05) {
    const k = Math.min(1, (1 / 60) / Math.min(left, 0.9));
    point([at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k]);
    return;
  }
  point(to);
  if (kind === 'drag') { send(el, 'pointerdown', to); held = { from: now, start: to }; return; }
  for (const type of ['pointerdown', 'pointerup', 'click']) send(el, type, to); // (as a mouse does)
  todo.shift();
}

const spot = (key) => `.bm-at[data-at="${key}"]`, top = (go) => `.bm-open[data-go="${go}"]`, named = (key) => `.bm-pick[data-go="${key}"]`, priced = (id) => `.bm-pick[data-row="${id}"] ~ .bm-do`;
const doing = (act) => `.bm-panel .bm-do[data-do*="${act}"]`, move = (k) => `.bm-do[data-k="${k}"]`;
const scene = (words, seconds, steps) => ({ words, seconds, set: () => tab(steps), fly: (u) => work(seconds, u), eye: () => eye, at: () => f.position });

export const SCENES = {
  buy: scene('One click: bought and standing', 6, [[1.2, 'click', spot('w6')], [3, 'click', priced('flak')]]),
  swap: scene('Swap with the store', 6, [[1, 'click', spot('i2')], [3.2, 'click', priced('store0')]]),
  drag: scene('Drag out, drag back', 8, [[1.2, 'drag', named('store0'), spot('i3'), 3.6], [4.8, 'drag', spot('i3'), '.bm-panel h3', 7]]),
  sell: scene('Buy into the store. Sell, asked twice', 8, [[1.2, 'click', priced('mortar')], [3.6, 'click', doing('salvage')], [5.6, 'click', doing('salvage')]]),
  fix: scene('Fix it in store, put it up', 7, [[1, 'click', doing('fix')], [3.2, 'click', named('store4')], [5.2, 'click', spot('i4')]]),
  ships: scene('Ships: on duty and in reserve', 11, [
    [1, 'click', top('ship')], [2.4, 'click', named('ship3')], [3.8, 'click', move('up')], [5.2, 'click', move('reserve')], [7, 'click', '.bm-row:not([data-ship="ship0"]) .bm-do.gold'], [8.4, 'drag', named('ship2'), named('ship0'), 10],
  ]),
};
