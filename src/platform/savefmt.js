// The save slot format, shared by the game (the dock's Saves panel) and serve.mjs (which keeps one file per save in
// `saves/`). Pure and dependency-free, so the server can import it as is.
//
//   { format: 'starwake-save', version: 1, name: 'Before the boss', savedAt: <ms>,
//     keys: { progress: {...}, loadouts: {...}, tuning: {...}, bindings: {...}, quality, frameRate, lastRun, volume, ... } }
//
// `keys` holds every `<namespace>:*` entry of localStorage, JSON-decoded, under its short name. Validation here is
// structural only; what the values mean is the merge functions' job (see savemerge.js), so a bad file is refused
// before anything is written and an odd one is repaired by the same code that repairs a saved game.

export const SAVE_FORMAT = 'starwake-save';
export const SAVE_VERSION = 1;
/** The slot the game writes by itself, after each run and when the page closes. */
export const AUTOSAVE_ID = 'autosave';
export const AUTOSAVE_NAME = 'Autosave';
/** The slot a Load first copies the current game into, so a Load never destroys progress. */
export const BACKUP_ID = 'before-load';
export const BACKUP_NAME = 'Before last load';
/** The largest save file accepted, in characters. A real one is a few KB. */
export const MAX_SAVE_BYTES = 1_000_000;
export const MAX_NAME = 40;

const KEY_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const SAVE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** A save id (and its file name, `<id>.json`): lower-case letters, digits and hyphens only, so it can never leave the saves folder. */
export const isSaveId = (id) => typeof id === 'string' && SAVE_ID.test(id);

/** The id a save name makes ('Before the boss!' -> 'before-the-boss'), or null when the name has no letter or digit. */
export function slugify(name) {
  if (typeof name !== 'string') return null;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  return isSaveId(slug) ? slug : null;
}

/** A tidy display name (control characters out, spaces collapsed, at most MAX_NAME long), or null if nothing is left. */
export function cleanName(name) {
  if (typeof name !== 'string') return null;
  const n = name.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
  return n === '' ? null : n;
}

/** A save object from the browser's `keys` (short name -> value). */
export function buildSave(name, keys, savedAt = Date.now()) {
  return { format: SAVE_FORMAT, version: SAVE_VERSION, name, savedAt, keys };
}

/** Whether the game in `keys` has anything to lose: one with nothing banked yet is not worth an autosave (a fresh port must not overwrite a good one). */
export const worthSaving = ({ progress: p }) => (p?.best ?? 0) > 0 || (p?.credits ?? 0) > 0 || (p?.bestGiven ?? 0) > 0 || Boolean(p?.voyage?.ship);

const no = (message) => ({ ok: false, message });

/** Check a parsed save object: `{ ok: true, save }` with a clean copy, or `{ ok: false, message }` in plain words. */
export function checkSave(obj) {
  if (!isRecord(obj) || obj.format !== SAVE_FORMAT) return no('This is not a Starwake save file.');
  if (!Number.isInteger(obj.version) || obj.version < 1) return no('This save file has no valid version.');
  if (obj.version > SAVE_VERSION) return no('This save is from a newer version of Starwake. Update the game, then try again.');
  const name = cleanName(obj.name);
  if (name === null) return no('This save file has no name.');
  if (typeof obj.savedAt !== 'number' || !Number.isFinite(obj.savedAt) || obj.savedAt < 0) return no('This save file has no valid date.');
  if (!isRecord(obj.keys)) return no('This save file holds no game data.');
  const keys = {};
  for (const key of Object.keys(obj.keys)) {
    if (!KEY_NAME.test(key)) return no('This save file has an entry the game does not recognise.');
    keys[key] = obj.keys[key];
  }
  if (!isRecord(keys.progress)) return no('This save file has no game progress in it.');
  return { ok: true, save: buildSave(name, keys, obj.savedAt) };
}

/** Parse the text of a save file: as checkSave, with a message for text that is not JSON or is too large. */
export function parseSave(text) {
  if (typeof text !== 'string' || text.length === 0) return no('This file is empty.');
  if (text.length > MAX_SAVE_BYTES) return no('This file is too large to be a Starwake save.');
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return no('This file is not readable as a Starwake save (it is not valid JSON).');
  }
  return checkSave(obj);
}

/** What the Saves list shows of a checked save: `{ name, savedAt, credits, best, side, ships }`, read loosely (the list only displays). */
export function describeSave(save) {
  const p = save.keys.progress;
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return {
    name: save.name,
    savedAt: save.savedAt,
    credits: num(p.credits),
    best: num(p.best),
    side: typeof p.side === 'string' ? p.side : null,
    ships: isRecord(p.fleet) ? Object.keys(p.fleet).length : 1,
  };
}

function ownedNames(backing, namespace) {
  const prefix = `${namespace}:`;
  const names = [];
  for (let i = 0; i < (backing?.length ?? 0); i++) {
    const k = backing.key(i);
    if (typeof k === 'string' && k.startsWith(prefix)) names.push(k.slice(prefix.length));
  }
  return names;
}

/** Every `<namespace>:*` entry as `{ short name: value }`. Entries that are not JSON are skipped. */
export function readAll(backing, namespace) {
  const keys = {};
  try {
    for (const name of ownedNames(backing, namespace)) {
      if (!KEY_NAME.test(name)) continue;
      try {
        keys[name] = JSON.parse(backing.getItem(`${namespace}:${name}`));
      } catch {
        // not JSON: left out
      }
    }
  } catch {
    // Storage refused: an empty save.
  }
  return keys;
}

/** Replace every `<namespace>:*` entry with `keys`. Returns false if storage refused, with the old entries put back. */
export function writeAll(backing, namespace, keys) {
  const prefix = `${namespace}:`;
  let old = null;
  try {
    old = ownedNames(backing, namespace).map((name) => [`${prefix}${name}`, backing.getItem(`${prefix}${name}`)]);
    for (const [k] of old) backing.removeItem(k);
    for (const [name, value] of Object.entries(keys)) backing.setItem(`${prefix}${name}`, JSON.stringify(value));
    return true;
  } catch {
    try {
      for (const name of ownedNames(backing, namespace)) backing.removeItem(`${prefix}${name}`);
      for (const [k, v] of old ?? []) backing.setItem(k, v);
    } catch {
      // Storage is refusing everything: nothing more can be done.
    }
    return false;
  }
}
