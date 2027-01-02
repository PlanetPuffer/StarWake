// The packs of recorded music as they are wanted: each fetched from beside the page, the fight's and the next sector's while this one is flown, and kept for
// every sound built from the sector before its own to the one after; the page's own cache makes a second fetch cheap.
import { readPack } from './pack.js';
import { FIGHT } from './turns.js';

const fromPage = (file) => globalThis.fetch(new URL(`music/${file}`, document.baseURI));

/**
 * The packs of the pieces of turns.js. `get(file)` gives a promise of a Response; null, there is nowhere to fetch from: no page, or one opened from a file. One that fails is
 * broken, without a word, until the next `turn`; one that is not there (404) for good, and if that is the first answer of all, there is no music folder and nothing more is asked for.
 */
export function createPacks(get = globalThis.location?.protocol.startsWith('http') ? fromPage : null) {
  const kept = new Map(); // by file: `{ coming, pack }`; neither, it is broken
  let before = null, here = null, next = null; // the files of the last sector's piece, which may still be heard, of this one's and the next one's
  const missing = new Set(); // files that are not there
  let came = false; // whether any pack has
  const ask = async (file, own) => {
    try {
      const answer = await get(file);
      if (answer.status === 404) missing.add(file);
      if (answer.ok) own.pack = readPack(await answer.arrayBuffer());
      came ||= answer.ok;
    } catch { /* broken */ }
    own.coming = false;
    if (kept.get(file) === own) fetch(); // it had the line to itself
  };
  /** Has the pack `file` fetched, if it has not been asked for. */
  function want(file) {
    if (!get || kept.has(file) || missing.has(file) || (missing.size > 0 && !came)) return;
    const own = { coming: true, pack: null };
    kept.set(file, own);
    ask(file, own);
  }
  /** Has this sector's pack fetched, once it is here the fight's, and then the next sector's. */
  function fetch() {
    for (const file of [here, FIGHT.file, next]) {
      want(file);
      if (kept.get(file)?.coming) return;
    }
  }
  return {
    fetch,
    /** `piece`'s pack; or null: not asked for, still on its way, or broken. */
    of: ({ file }) => kept.get(file)?.pack ?? null,
    /** Whether `piece` may still come. */
    coming: ({ file }) => kept.get(file)?.coming ?? false,
    /** `piece` could not be unpacked. */
    drop({ file }) { kept.set(file, { coming: false, pack: null }); },
    /** A new sector, whose piece is `piece`, and the next one's `coming`: only those, the last sector's and the fight's are kept, and what was broken may be asked for once more. */
    turn({ file }, coming) {
      if (file !== here) [before, here] = [here, file];
      next = coming.file;
      for (const [name, { coming: soon, pack }] of kept) if (![before, here, next, FIGHT.file].includes(name) || !(soon || pack)) kept.delete(name);
    },
  };
}
