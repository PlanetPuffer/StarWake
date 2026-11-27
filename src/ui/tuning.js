// Tuning panel (` by default; a bound key): a slider for every number the sim reads, the
// invert-Y switch, the sector seed (rebuild it, or roll a new one), copy/reset, and the debug key list.
import { randomSeed } from '../core/rng.js';
import { TUNING_ZERO_OK } from '../sim/tuning.js';

/** Panel sections, in order. A test checks they list every numeric tuning key exactly once. */
export const TUNING_GROUPS = [
  ['Aim', ['mouseSensitivity', 'aimAssist', 'cursorSteerRate']],
  ['Flight', ['maxSpeed', 'minSpeed', 'accel', 'pitchRate', 'yawRate', 'rollRate', 'alignRate']],
  ['Boost', ['boostSpeed', 'boostMax', 'boostDrain', 'boostRefill', 'boostRefillDelay', 'boostMinStart', 'boostFov']],
  ['Pulse blasters', ['fireRate', 'boltSpeed', 'boltDamage', 'boltLife']], // the drone's bolts share their speed and life
  ['Enemies', ['enemyBoltSpeed', 'enemyBoltDamage', 'enemySpread']],
  ['Player · applies at the next sector', ['playerHull', 'playerShield', 'shieldRegen']],
];

/** Slider range for a tuning key: up to three times its default, never zero unless zero is a real setting. */
export function sliderSpec(key, def) {
  const step = def >= 20 ? 1 : def >= 2 ? 0.1 : 0.01;
  return { min: TUNING_ZERO_OK.has(key) ? 0 : step, max: def > 0 ? def * 3 : 1, step };
}

const formatValue = (v, step) => (step >= 1 ? String(Math.round(v)) : v.toFixed(step >= 0.1 ? 1 : 2));

function el(tag, attrs, parent, text) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

/**
 * @param root     the panel element (hidden until opened)
 * @param tuning   the live tuning object the sim reads; sliders write into it
 * @param defaults the values Reset restores
 * @param getSeed  current sector seed
 * @param onSeed(seed)  rebuild the sector with this seed (the one typed in, or a new random one)
 * @param onChange()    a value changed (persist it)
 * @param onClose()     the close button was pressed
 * @param debugKeys()   [[key, description], ...] for the reference list, read as the panel opens
 */
export function createTuningPanel(root, { tuning, defaults, getSeed, onSeed, onChange, onClose, debugKeys }) {
  root.replaceChildren();
  const head = el('header', { class: 'tuning-head' }, root);
  el('h2', {}, head, 'Tuning');
  const close = el('button', { type: 'button', class: 'tuning-close', 'aria-label': 'Close tuning panel' }, head, '×');
  close.addEventListener('click', onClose);

  const body = el('div', { class: 'tuning-body' }, root);

  const seedRow = el('form', { class: 'tuning-seed' }, body);
  el('label', { for: 'tuning-seed' }, seedRow, 'Sector seed');
  const seedInput = el('input', { id: 'tuning-seed', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false' }, seedRow);
  el('button', { type: 'submit' }, seedRow, 'Rebuild');
  const newSeed = el('button', { type: 'button' }, seedRow, 'New seed');
  newSeed.addEventListener('click', () => onSeed(randomSeed()));
  seedRow.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = seedInput.value.trim();
    const seed = Number(text);
    const ok = /^\d+$/.test(text) && seed <= 0xffffffff;
    seedInput.classList.toggle('invalid', !ok);
    if (ok) onSeed(seed);
  });

  const controls = el('section', {}, body);
  el('h3', {}, controls, 'Controls');
  const invertRow = el('label', { class: 'tuning-check' }, controls);
  const invert = el('input', { type: 'checkbox' }, invertRow);
  el('span', {}, invertRow, 'Invert mouse Y');
  invert.addEventListener('change', () => {
    tuning.invertY = invert.checked;
    onChange();
  });

  const sliders = [];
  for (const [title, keys] of TUNING_GROUPS) {
    const section = el('section', {}, body);
    el('h3', {}, section, title);
    for (const key of keys) {
      const spec = sliderSpec(key, defaults[key]);
      const row = el('label', { class: 'tuning-row' }, section);
      el('span', { class: 'tuning-key' }, row, key);
      const range = el('input', { type: 'range', min: spec.min, max: spec.max, step: spec.step }, row);
      const out = el('output', {}, row);
      range.addEventListener('input', () => {
        tuning[key] = Number(range.value);
        out.textContent = formatValue(tuning[key], spec.step);
        onChange();
      });
      sliders.push({ key, range, out, spec });
    }
  }

  const actions = el('div', { class: 'tuning-actions' }, body);
  const copy = el('button', { type: 'button' }, actions, 'Copy settings');
  const reset = el('button', { type: 'button' }, actions, 'Reset');
  const note = el('span', { class: 'tuning-note', 'aria-live': 'polite' }, actions);
  const fallback = el('textarea', { class: 'tuning-json', rows: 6, readonly: '' }, body);
  fallback.hidden = true;

  copy.addEventListener('click', () => {
    const json = JSON.stringify(tuning, null, 2);
    const showText = () => {
      fallback.value = json;
      fallback.hidden = false;
      fallback.select();
      note.textContent = 'Copy the selected text';
    };
    try {
      navigator.clipboard.writeText(json).then(() => { note.textContent = 'Copied'; }, showText);
    } catch {
      showText();
    }
  });
  reset.addEventListener('click', () => {
    Object.assign(tuning, defaults);
    onChange();
    panel.refresh();
    note.textContent = 'Defaults restored';
  });

  const keys = el('section', {}, body);
  el('h3', {}, keys, 'Debug keys');
  const list = el('dl', { class: 'tuning-keys' }, keys);
  /** The key list, drawn as each opening finds it: some of its keys are bound ones, which a rebind changes. */
  function drawKeys() {
    list.replaceChildren();
    for (const [k, desc] of debugKeys()) {
      el('dt', {}, list, k);
      el('dd', {}, list, desc);
    }
  }

  const panel = {
    refresh() {
      seedInput.value = String(getSeed());
      seedInput.classList.remove('invalid');
      invert.checked = tuning.invertY;
      for (const s of sliders) {
        s.range.value = String(tuning[s.key]);
        s.out.textContent = formatValue(tuning[s.key], s.spec.step);
      }
    },
    open() {
      panel.refresh();
      drawKeys();
      note.textContent = '';
      fallback.hidden = true;
      root.hidden = false;
    },
    close() {
      root.hidden = true;
      if (root.contains(document.activeElement)) document.activeElement.blur();
    },
  };
  root.hidden = true;
  return panel;
}
