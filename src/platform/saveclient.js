// The game's side of the save slots kept by serve.mjs (`saves/`). serve.mjs marks the pages it serves to this
// machine with `window.__starwakeSaves = true`; without the mark (the published single-file build) there is no client
// and the Saves panel is not shown.
import { AUTOSAVE_ID, MAX_SAVE_BYTES, parseSave } from './savefmt.js';

/**
 * The slots client, or null with no server. `fetchFn` and `beaconFn(url, body)` are the transports (injected for
 * tests). Every call resolves to a result, never throws: `{ ok: true, ... }` or `{ ok: false, message }`.
 */
export function createSaveClient(g, fetchFn, beaconFn) {
  if (!g?.__starwakeSaves) return null;
  const fail = (message) => ({ ok: false, message });
  const down = () => fail('The save folder could not be reached. Is the game server still running?');
  const url = (id) => `/saves/${encodeURIComponent(id)}`;
  return {
    /** Every file in the folder, newest first: `{ ok, saves: [{ id, name, savedAt, credits, best, side, ships } | { id, unreadable, message }] }`. */
    async list() {
      try {
        const r = await fetchFn('/saves', { cache: 'no-store' });
        if (!r.ok) return down();
        const body = await r.json();
        return Array.isArray(body?.saves) ? { ok: true, saves: body.saves } : down();
      } catch {
        return down();
      }
    },
    /** One save, checked: `{ ok, save }`. A file that is not a Starwake save is refused here, whatever the server said. */
    async read(id) {
      try {
        const r = await fetchFn(url(id), { cache: 'no-store' });
        if (!r.ok) return fail(r.status === 404 ? 'That save is gone.' : 'That save could not be read.');
        return parseSave(await r.text());
      } catch {
        return down();
      }
    },
    /** Write `save` as slot `id`. With `create`, a slot already there is refused (`{ exists: true }`). */
    async write(id, save, { create = false } = {}) {
      try {
        const r = await fetchFn(url(id) + (create ? '?new=1' : ''), { method: 'PUT', body: JSON.stringify(save), headers: { 'content-type': 'text/plain' } });
        if (r.status === 409) return { ...fail('A save with that name already exists.'), exists: true };
        return r.ok ? { ok: true } : fail('The save could not be written.');
      } catch {
        return down();
      }
    },
    /** The autosave, sent so it survives the page closing (sendBeacon). */
    beaconAutosave(save) {
      const text = JSON.stringify(save);
      if (text.length < MAX_SAVE_BYTES) beaconFn(url(AUTOSAVE_ID), text);
    },
  };
}
