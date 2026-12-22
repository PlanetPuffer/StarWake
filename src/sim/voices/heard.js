// The lines you have heard (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2.3), as one short string kept in
// saved progress (`heard`): four characters a line, a hash of its words as written (so a reworded line is a new one, and
// two lines must not share a hash: tests/voices.test.js), oldest first, with RUN_MARK between runs. A run keeps its own
// (`said`), the same without marks, until it banks.
import { hashSeed } from '../../core/rng.js';

/** The most lines remembered. */
export const HEARD_MAX = 400;
const RUN_MARK = '|';
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const KEY = 4;

/** A line's key: KEY characters from the hash of its words as written, its names not filled in. */
export function lineKey(text) {
  let h = hashSeed(text), key = '';
  for (let i = 0; i < KEY; i++, h >>>= 6) key += DIGITS[h & 63];
  return key;
}

/** The keys of the lines of one run, oldest first. */
export const keysIn = (said) => said.match(/.{4}/g) ?? [];
/** The runs of `heard`, oldest first, each its lines' keys, oldest first. */
export const heardRuns = (heard) => heard.split(RUN_MARK).filter(Boolean).map(keysIn);

/** `heard` once a run that heard `said` banks: its lines the newest, one heard before no longer where it was, the last HEARD_MAX kept. A run that heard nothing is no run of it. */
export function bankHeard(heard, said) {
  if (!said) return heard;
  const now = keysIn(said), again = new Set(now);
  const runs = [...heardRuns(heard).map((run) => run.filter((k) => !again.has(k))), now];
  let over = runs.reduce((n, run) => n + run.length, 0) - HEARD_MAX;
  for (const run of runs) if (over > 0) over -= run.splice(0, over).length;
  return runs.filter((run) => run.length > 0).map((run) => run.join('')).join(RUN_MARK);
}

/** What was heard from whatever was saved: its whole runs of whole lines, no line twice, the last HEARD_MAX; nothing for a save from before it. */
export function mergeHeard(saved) {
  if (typeof saved !== 'string') return '';
  return saved.split(RUN_MARK).filter((run) => run.length % KEY === 0 && /^[A-Za-z0-9+/]+$/.test(run)).reduce(bankHeard, '');
}
