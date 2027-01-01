// The packs of recorded music as they are wanted: each fetched from beside the page, the next fight's and the next sector's while this one is flown. A calm piece's is kept for
// every sound built from the sector before its own to the one after, a fight's from the start of the fight before it to the start of the one after; the page's own cache makes a second fetch cheap.
import { readPack } from './pack.js';

const fromPage = (file) => globalThis.fetch(new URL(`music/${file}`, document.baseURI));

/**
 * The packs of the pieces of turns.js. `get(file)` gives a promise of a Response; null, there is nowhere to fetch from: no page, or one opened from a file. One that fails is
 * broken, without a word, until the next `turn`; one that is not there (404) for good, and if that is the first answer of all, there is no music folder and nothing more is asked for.
 */
export function createPacks(get = globalThis.location?.protocol.startsWith('http') ? fromPage : null) {
  const kept = new Map(); // by file: `{ coming, pack }`; neither, it is broken
  let before = null, here = null, next = null; // the files of the last sector's piece, which may still be heard, of this one's and the next one's
  let fights = []; // the files of this fight's style, or the last's, and of the next one's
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
  /** Has this sector's pack fetched, once it is here the fights', and then the next sector's. */
  function fetch() {
    for (const file of [here, ...fights, next]) {
      want(file);
      if (kept.get(file)?.coming) return;
    }
  }
  /** Only the packs still wanted are kept; that one is broken is remembered, unless `mended`: then it may be asked for once more. */
  function prune(mended) {
    const wanted = [before, here, next, ...fights];
    for (const [name, { coming, pack }] of kept) if (coming || pack ? !wanted.includes(name) : mended) kept.delete(name);
  }
  return {
    fetch,
    /** `piece`'s pack; or null: not asked for, still on its way, or broken. */
    of: ({ file }) => kept.get(file)?.pack ?? null,
    /** Whether `piece` may still come. */
    coming: ({ file }) => kept.get(file)?.coming ?? false,
    /** Whether `piece` was asked for and will not come: broken, for this sector, or not there at all. */
    lost: ({ file }) => missing.has(file) || (kept.has(file) && !kept.get(file).coming && !kept.get(file).pack),
    /** `piece` could not be unpacked. */
    drop({ file }) { kept.set(file, { coming: false, pack: null }); },
    /** A new sector, whose piece is `piece`, and the next one's `coming`: only those, the last sector's and the fights' are kept, and what was broken may be asked for once more. */
    turn({ file }, coming) {
      if (file !== here) [before, here] = [here, file];
      next = coming.file;
      prune(true);
    },
    /** The styles of this fight, or of the last (null, none yet), and of the next. */
    fight(now, coming) {
      fights = [now, coming].filter(Boolean).map(({ file }) => file);
      prune(false);
    },
  };
}
