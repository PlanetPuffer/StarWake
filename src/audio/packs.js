// The packs of recorded music as they are wanted: each fetched from beside the page, the fights' and the next sector's while this one is flown. A calm piece's is kept
// from the sector before its own to the end of it; the page's own cache makes a second fetch cheap. The fights' and the places' round them are kept for a run;
// between runs those of the screens there are, and no fight's.
import { readPack } from './pack.js';
import { PLACES } from './turns.js';

const ALWAYS = [PLACES.over.file, PLACES.jump.file], LAUNCH = [PLACES.launch.file, PLACES.hangar.file], LAST = PLACES.won.file; // a run may be over at any moment, but won only in the story's last sector

const fromPage = (file) => globalThis.fetch(new URL(`music/${file}`, document.baseURI));

/**
 * The packs of the pieces of turns.js. `get(file)` gives a promise of a Response; null, there is nowhere to fetch from: no page, or one opened from a file. One that fails is
 * broken, without a word, until the next `turn`; one that is not there (404) for good, and if that is the first answer of all, there is no music folder and nothing more is asked for.
 */
export function createPacks(get = globalThis.location?.protocol.startsWith('http') ? fromPage : null) {
  const kept = new Map(); // by file: `{ coming, pack }`; neither, it is broken
  let here = null, next = null, last = null; // the files of this sector's piece, of the next one's, and of the run won's where this sector is the story's last
  let fights = []; // the files of the ordinary fights' styles, as they are wanted
  let screens = null; // between runs, and docked within one: the files of what its screens play; null, in flight
  let leaving = false, first = null; // from a take-off till its music is over, when the next sector's piece waits, as there is no room for two; and the one calm piece there is, the first sector's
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
    if (kept.get(file) !== own) return;
    if (own.pack && !wanted().includes(file)) kept.delete(file); // wanted no more since it was sent for
    fetch(); // it had the line to itself
  };
  /** The files wanted, the first to be fetched first. */
  const wanted = () => (screens ? [...screens, here, ...ALWAYS, next] : leaving ? [...LAUNCH, first, ...ALWAYS, ...fights, last] : [here, ...ALWAYS, ...fights, last, next]).filter(Boolean);
  const lost = (file) => !get || missing.has(file) || (missing.size > 0 && !came);
  /** What is not wanted goes, and what was broken may be asked for once more. */
  function tidy() {
    const files = wanted();
    for (const [name, { coming: due, pack }] of kept) if (!(due || pack) || !files.includes(name)) kept.delete(name);
  }
  /** Has the pack `file` fetched, if it has not been asked for. */
  function want(file) {
    if (kept.has(file) || lost(file)) return;
    const own = { coming: true, pack: null };
    kept.set(file, own);
    ask(file, own);
  }
  /** Has what is wanted fetched, one after the other: this sector's pack, the places', the fights' and the next sector's; between runs its screens' first. */
  function fetch() {
    for (const file of wanted()) {
      want(file);
      if (kept.get(file)?.coming) return;
    }
  }
  return {
    fetch,
    /** `piece`'s pack; or null: not asked for, still on its way, or broken. */
    of: ({ file }) => kept.get(file)?.pack ?? null,
    /** Whether `piece` may still come: it is on its way, or in the line. */
    coming: ({ file }) => kept.get(file)?.coming ?? (wanted().includes(file) && !lost(file)),
    /** `piece` could not be unpacked. */
    drop({ file }) { kept.set(file, { coming: false, pack: null }); },
    /** A new sector, whose piece is `piece`, the next one's `coming`, and whether the run can be won in it: only those, the fights' and the places' are kept, and what was broken may be asked for once more. */
    turn({ file }, coming, winnable = false) {
      [here, first, next, last] = [file, file, coming.file, winnable ? LAST : null];
      tidy();
    },
    /** Between runs, or docked within one, only what its screens play, `pieces`, is wanted beside the calm pieces, hyperspace and the run over; null, in flight again. */
    between(pieces) {
      screens = pieces?.map(({ file }) => file) ?? null;
      tidy();
    },
    /** You take off from your base: what the launch plays is wanted, and of the calm pieces only the one of the sector you fly to. */
    takeOff() {
      [leaving, first] = [true, next ?? here];
      tidy();
    },
    /** Its music is over: whether it was not before. */
    landed() {
      if (!leaving) return false;
      leaving = false;
      tidy();
      return true;
    },
    /** The ordinary fights' pieces, the first one's first. */
    fights(pieces) { fights = pieces.map(({ file }) => file); },
  };
}
