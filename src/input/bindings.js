// Key bindings: every game action a key does, its default key, and the keys the player has bound. Keys are physical
// (KeyboardEvent.code), so a binding stays on the same key whatever the layout; the label is that key's US-layout
// name. The mouse is not bound here, nor are the debug keys (debugkeys.js), the route screen's 1–3 or the dock's arrows.
// Esc always pauses whatever pause is bound to (main.js), so a player can never lock themselves out. Shift is the one
// modifier that may be bound, and only to the brake: held with any other key it changes nothing.
//
// The live bindings are one per page, set at boot from storage and by the Controls section: the input reads actions
// through keyOf / actionOf, and every hint that names a key names keyText's.

/** The actions in the order the Controls section lists them, with their default keys. */
export const ACTIONS = Object.freeze([
  { id: 'throttleUp', label: 'Throttle up', key: 'KeyW' },
  { id: 'throttleDown', label: 'Throttle down', key: 'KeyS' },
  { id: 'rollLeft', label: 'Roll left', key: 'KeyA' },
  { id: 'rollRight', label: 'Roll right', key: 'KeyD' },
  { id: 'boost', label: 'Boost', key: 'Space' },
  { id: 'brake', label: 'Slow down (hold)', key: 'ShiftLeft' },
  { id: 'module1', label: 'Module 1', key: 'KeyQ' },
  { id: 'module2', label: 'Module 2', key: 'KeyE' },
  { id: 'module3', label: 'Module 3', key: 'KeyC' },
  { id: 'ability', label: 'Side ability', key: 'KeyX' },
  { id: 'useConsumable', label: 'Use consumable', key: 'KeyF' },
  { id: 'nextConsumable', label: 'Next consumable', key: 'KeyR' },
  { id: 'secondary1', label: 'Secondary 1', key: 'Digit1' },
  { id: 'secondary2', label: 'Secondary 2', key: 'Digit2' },
  { id: 'secondary3', label: 'Secondary 3', key: 'Digit3' },
  { id: 'secondary4', label: 'Secondary 4', key: 'Digit4' },
  { id: 'pause', label: 'Pause', key: 'Escape' },
  { id: 'sound', label: 'Sound on / off', key: 'KeyM' },
  { id: 'tuning', label: 'Tuning panel', key: 'Backquote' },
].map(Object.freeze));
export const ACTION_IDS = Object.freeze(ACTIONS.map((a) => a.id));
const LABELS = Object.fromEntries(ACTIONS.map((a) => [a.id, a.label]));
/** Module slots 0–2's actions (a ship with two never reads the third). */
export const MODULE_ACTIONS = Object.freeze(['module1', 'module2', 'module3']);
/** Secondary loadout slots 0–3's actions. */
export const SECONDARY_ACTIONS = Object.freeze(['secondary1', 'secondary2', 'secondary3', 'secondary4']);

/** The plain debug keys (debugkeys.js): never bound. Their Tab layer sits on bound keys and ignores bindings. */
export const DEBUG_CODES = Object.freeze(['KeyI', 'KeyK', 'KeyJ', 'KeyL', 'KeyT', 'KeyY', 'KeyO', 'KeyN', 'KeyP']);
const MODIFIER_CODES = new Set([
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'OSLeft', 'OSRight',
  'CapsLock', 'NumLock', 'ScrollLock', 'Fn', 'FnLock', 'ContextMenu', 'AltGraph',
]);
/** Shift's code in a binding: either Shift key is this one. */
export const SHIFT = 'ShiftLeft';
const oneShift = (code) => (code === 'ShiftRight' ? SHIFT : code);
const BROWSER_CODE = /^F([1-9]|1[0-2])$/;

const NAMES = {
  Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Escape: 'Esc', Enter: 'Enter', Backspace: 'Backspace',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End',
  PageUp: 'PgUp', PageDown: 'PgDn', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  AltLeft: 'Alt', AltRight: 'Alt', MetaLeft: 'Meta', MetaRight: 'Meta', CapsLock: 'Caps Lock',
};

/** A physical key's readable name: KeyQ is Q, Digit3 is 3, Numpad5 is Num 5, Backquote is `; an unknown one its code. */
export function keyLabel(code) {
  if (NAMES[code]) return NAMES[code];
  const m = /^(?:Key|Digit)(.)$/.exec(code) ?? /^Numpad(\d)$/.exec(code);
  if (m) return code.startsWith('Numpad') ? `Num ${m[1]}` : m[1];
  return code;
}

/** A string shaped as a KeyboardEvent.code a key can send (a corrupt save's 'banana' is not). */
const isKeyCode = (code) => typeof code === 'string'
  && (Object.hasOwn(NAMES, code) || /^(Key[A-Z]|Digit\d|Numpad\w+|F\d{1,2}|Intl\w+|Tab)$/.test(code));

/** The two keys only one action may have, and what each can only do. */
const OWN_KEYS = { Escape: 'can only pause', [SHIFT]: 'can only slow down' };

/** Why `code` may never be `action`'s key, or null. Esc is pause's alone and Shift the brake's; the rest are no action's. */
function codeRefusal(action, code) {
  if (code === SHIFT) return action === 'brake' ? null : `Shift ${OWN_KEYS[SHIFT]}`;
  if (MODIFIER_CODES.has(code)) return `${keyLabel(code)} is a modifier: it cannot be bound on its own`;
  if (!isKeyCode(code)) return 'That key cannot be bound'; // a media or system key, or none at all
  if (code === 'Escape') return action === 'pause' ? null : 'Esc always pauses: it can only be the pause key';
  if (code === 'Tab') return 'Tab moves between buttons';
  if (BROWSER_CODE.test(code)) return `${code} is the browser's`;
  if (DEBUG_CODES.includes(code)) return `${keyLabel(code)} is a debug key`;
  return null;
}

/**
 * Why a key press (a KeyboardEvent, or anything with its `code` and modifier flags) may not be bound to `action`, or
 * null: a modifier alone (but Shift, for the brake), a key with Shift, Ctrl, Alt or Meta held (bindings are single
 * keys), or a reserved key.
 */
export function pressRefusal(action, press) {
  const { code } = press;
  if (!MODIFIER_CODES.has(code) && (press.shiftKey || press.ctrlKey || press.altKey || press.metaKey)) {
    return 'Single keys only: no Shift, Ctrl, Alt or Meta';
  }
  return codeRefusal(action, oneShift(code));
}

/** The default bindings, a fresh object: action id → code. */
export const defaultBindings = () => Object.fromEntries(ACTIONS.map((a) => [a.id, a.key]));

/**
 * Bind `action` to the key pressed (`press` a KeyboardEvent-like or a code): `{ bindings, swapped }`, where a key
 * another action held swaps the two (`swapped` is that action, or null), or `{ bindings, refused }` with the same
 * bindings and the reason, for a refused key or a swap that would hand the other action a key it may not have (Esc or
 * Shift).
 */
export function rebind(bindings, action, press) {
  const p = typeof press === 'string' ? { code: press } : press;
  const refused = pressRefusal(action, p);
  if (refused) return { bindings, refused };
  const old = bindings[action], code = oneShift(p.code);
  if (old === code) return { bindings, swapped: null };
  const other = ACTION_IDS.find((id) => id !== action && bindings[id] === code) ?? null;
  if (other && codeRefusal(other, old)) {
    return { bindings, refused: `${keyLabel(code)} is ${LABELS[other]}'s key, and ${keyLabel(old)} ${OWN_KEYS[old]}: give ${LABELS[other]} another key first` };
  }
  const next = { ...bindings, [action]: code };
  if (other) next[other] = old;
  return { bindings: next, swapped: other };
}

/**
 * Bindings from a save, per action: a saved key is kept if it is a key that action may have and no earlier action
 * kept it; any other action (missing from an older save, or corrupt) gets its default, or, if a kept key took that,
 * the first default key still free. So the result never shares a key, and a junk save is the defaults.
 */
export function mergeBindings(saved) {
  const s = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const out = {};
  const used = new Set();
  for (const id of ACTION_IDS) {
    const code = oneShift(s[id]);
    if (codeRefusal(id, code) === null && !used.has(code)) {
      out[id] = code;
      used.add(code);
    }
  }
  const free = new Set(ACTIONS.map((a) => a.key).filter((code) => !used.has(code)));
  const waiting = [];
  for (const a of ACTIONS) {
    if (out[a.id] !== undefined) continue;
    if (free.has(a.key)) {
      out[a.id] = a.key;
      free.delete(a.key);
    } else waiting.push(a.id);
  }
  for (const id of waiting) {
    const code = [...free].find((c) => codeRefusal(id, c) === null);
    if (code === undefined) return defaultBindings(); // only Esc or Shift is left, and it is not this action's: no game rebind makes this
    out[id] = code;
    free.delete(code);
  }
  return Object.fromEntries(ACTION_IDS.map((id) => [id, out[id]]));
}

let live = defaultBindings();
/** Make `bindings` the ones the game reads. */
export function setBindings(bindings) {
  live = { ...bindings };
}
/** The bindings the game reads now (a copy). */
export const currentBindings = () => ({ ...live });
/** The key bound to `action`. */
export const keyOf = (action) => live[action];
/** The readable name of the key bound to `action`. */
export const keyText = (action) => keyLabel(live[action]);
/** The action bound to the key `code`, or null. */
export const actionOf = (code) => ACTION_IDS.find((id) => live[id] === oneShift(code)) ?? null;
/**
 * The action a key press (a KeyboardEvent) asks for, or null: a Ctrl, Alt or Meta chord is none (it is the browser's),
 * but with Shift held a key is the same action, since Shift is the brake.
 */
export const pressAction = (e) => (e.ctrlKey || e.altKey || e.metaKey ? null : actionOf(e.code));
