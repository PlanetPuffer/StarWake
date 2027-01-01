// The packs of recorded music as they are wanted: each fetched once, from beside the page, and kept for every sound built.
import { readPack } from './pack.js';

const fromPage = (file) => (globalThis.document ? fetch(new URL(`music/${file}`, document.baseURI)) : Promise.reject(new Error('no page')));

/** The packs of the pieces of turns.js. `get(file)` gives a promise of a Response. One that fails is `broken`, without a word, until `again`. */
export function createPacks(get = fromPage) {
  const kept = new Map(); // by file: the pack; 'coming', or 'broken'
  const ask = async (file) => {
    try {
      const answer = await get(file);
      kept.set(file, answer.ok ? readPack(await answer.arrayBuffer()) : 'broken');
    } catch {
      kept.set(file, 'broken');
    }
  };
  return {
    /** Has `piece` fetched, if it has not been asked for. */
    want({ file }) {
      if (kept.has(file)) return;
      kept.set(file, 'coming');
      ask(file);
    },
    /** `piece`'s pack; or null: not asked for, still on its way, or broken. */
    of({ file }) {
      const pack = kept.get(file);
      return typeof pack === 'object' ? pack : null;
    },
    /** Whether `piece` may still come. */
    coming: ({ file }) => kept.get(file) === 'coming',
    /** `piece` could not be unpacked. */
    drop({ file }) { kept.set(file, 'broken'); },
    /** A new sector: what was broken may be asked for once more. */
    again() { for (const [file, pack] of kept) if (pack === 'broken') kept.delete(file); },
  };
}
