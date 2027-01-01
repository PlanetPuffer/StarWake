// The settings page, opened from the title, the pause screen and the corner button (settingsbutton.js): Sound,
// Graphics and Controls, a tab each. The markup
// is in the page template; this makes a row for each slider, shows what the settings now are and says what was asked
// for. Nothing is kept here: a press is handed to main.js, which sets it back through `setVolume` and the rest.
// Tab and the arrows reach everything: Up and Down go from control to control, Left and Right too but on a slider,
// which they move, and on the tabs, which they turn. Escape (main.js, `leavesSettings`) leaves the page. A short window
// scrolls the rows: the edge that hides more of them fades (the browser brings a focused control clear of it, by
// the styles' scroll padding).
import { KINDS, silent } from '../audio/volume.js';
import { keyText } from '../input/bindings.js';
import { createControls } from './controls.js';

/** The keys the page's own buttons, sliders and tabs take. */
const PAGE_KEYS = new Set(['Enter', 'NumpadEnter', 'Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** Whether the key `code`, doing `action`, leaves the page: Escape, or a pause key the page has no use of its own for. */
export const leavesSettings = (code, action) => code === 'Escape' || (action === 'pause' && !PAGE_KEYS.has(code));

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  parent?.appendChild(e);
  return e;
}

/** One slider's row in `list`; `example` gives it a button that plays one. */
function row(list, id, label, { caution, example } = {}) {
  const line = el('div', 'set-vol', list);
  line.dataset.kind = id;
  const name = el('label', 'set-name', line, label);
  name.setAttribute('for', `set-${id}`);
  if (caution) el('small', 'caution', name, caution);
  const slider = el('input', null, line);
  Object.assign(slider, { id: `set-${id}`, type: 'range', min: '0', max: '100', step: '5' });
  el('output', null, line);
  if (example) {
    const play = el('button', 'set-play', line);
    play.setAttribute('type', 'button');
    play.setAttribute('aria-label', `Play an example of ${label}`);
    play.dataset.play = id;
  }
}

/**
 * @param root  the page's element (`#settings`), hidden until opened
 * @param on    `onVolume(id, to)` as a slider moves (`to` 0 to 1), `onSound(on)`, `onNormal()`, `onSample(id)`,
 *              `onQuality(q)`, `onFrameRate(r)`, `onStrange('full' | 'less')`, `onBindings(bindings)`, `onBack()`
 * @param keys  where a rebind hears its key (the window)
 */
export function createSettings(root, on, keys = window) {
  const list = root.querySelector('#set-sliders');
  list.replaceChildren();
  row(list, 'overall', 'Overall');
  el('hr', null, list);
  for (const [id, { label, caution }] of Object.entries(KINDS)) row(list, id, label, { caution, example: true });
  const sliders = [...list.querySelectorAll('input')];
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  const controls = createControls(root.querySelector('#controls'), { keys, onChange: on.onBindings });

  const draw = (slider, level) => {
    const percent = Math.round(level * 100);
    slider.value = percent;
    slider.style.setProperty('--at', `${percent}%`);
    slider.parentElement.querySelector('output').textContent = `${percent}%`;
  };
  /** Press the one of `group`'s buttons whose value is `value`. */
  const press = (group, value) => {
    for (const b of root.querySelectorAll(`[data-pick="${group}"] button`)) b.setAttribute('aria-pressed', String(b.value === value));
  };

  for (const slider of sliders) {
    slider.addEventListener('input', () => on.onVolume(slider.parentElement.dataset.kind, slider.value / 100));
  }
  const picks = { sound: (v) => on.onSound(v === 'on'), quality: on.onQuality, frameRate: on.onFrameRate, strange: on.onStrange };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const group = b.parentElement.dataset.pick;
    if (group) picks[group](b.value);
    else if (b.dataset.play) on.onSample(b.dataset.play);
    else if (b.dataset.tab) select(b.dataset.tab);
    else if (b.classList.contains('set-normal')) on.onNormal();
    else if (b.classList.contains('set-back')) on.onBack();
  });

  const body = root.querySelector('.set-body');
  const edges = () => {
    body.classList.toggle('more-above', body.scrollTop > 0);
    body.classList.toggle('more-below', body.scrollTop + body.clientHeight < body.scrollHeight - 1);
  };
  body.addEventListener('scroll', edges);
  if (globalThis.ResizeObserver) {
    const sizes = new ResizeObserver(edges);
    for (const e of [body, ...panels]) sizes.observe(e);
  }
  function select(name) {
    controls.close(); // a rebind waiting for a key is dropped
    for (const tab of tabs) {
      const chosen = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', String(chosen));
      tab.tabIndex = chosen ? 0 : -1;
    }
    for (const panel of panels) panel.hidden = panel.dataset.panel !== name;
    if (name === 'controls') controls.open();
  }

  root.addEventListener('keydown', (e) => {
    const across = { ArrowLeft: -1, ArrowRight: 1 }[e.code], step = { ArrowUp: -1, ArrowDown: 1 }[e.code] ?? across;
    if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
    if (across && e.target.type === 'range') return; // the slider's own
    e.preventDefault();
    if (across && e.target.dataset.tab) {
      const next = tabs[(tabs.indexOf(e.target) + across + tabs.length) % tabs.length];
      select(next.dataset.tab);
      next.focus();
      return;
    }
    const stops = [...root.querySelectorAll('button, input')].filter((c) => c.tabIndex >= 0 && !c.closest('[hidden]'));
    stops[(stops.indexOf(e.target) + step + stops.length) % stops.length].focus();
  });

  // Everything the page covers, made inert while it is open: else Tab walks on into it and Enter presses what is unseen.
  let covered = [];
  const cover = () => {
    for (let n = root; n !== document.body && n.parentElement; n = n.parentElement) {
      for (const other of n.parentElement.children) {
        if (other === n || other.hasAttribute('inert')) continue;
        other.setAttribute('inert', '');
        covered.push(other);
      }
    }
  };
  const uncover = () => {
    for (const e of covered) e.removeAttribute('inert');
    covered = [];
  };

  return {
    get isOpen() { return !root.hidden; },
    /** Open on the Sound tab, the focus on it. */
    open() {
      root.hidden = false;
      cover();
      select('sound');
      tabs[0].focus();
    },
    close() {
      controls.close();
      root.hidden = true;
      uncover();
    },
    /** The sliders and the switch as `volume` (volume.js) now has them; the switch's line names the bound sound key. */
    setVolume(volume) {
      for (const slider of sliders) draw(slider, volume[slider.parentElement.dataset.kind]);
      press('sound', silent(volume) ? 'off' : 'on');
      root.querySelector('[data-sound-key]').textContent = keyText('sound');
    },
    setQuality: (q) => press('quality', q),
    setFrameRate: (r) => press('frameRate', r),
    setStrange: (less) => press('strange', less ? 'less' : 'full'),
  };
}
