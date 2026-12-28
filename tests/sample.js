// A sample: many runs of the sim, each by itself (a battle a seed, a duel a seed and side), of which a test asks something as
// a whole ("weak hands win an eighth to a half of forty"). It cannot be cut like a file's tests, as half the battles would be
// another, noisier question; so scripts/ci-suite.mjs flies a long file's runs in shares on several machines, and then runs the
// file itself once with all their results: the same tests asking the same of the same runs. Anywhere else the runs are
// flown here when first asked for. A file to be shared out does all its long work in samples declared as it loads, so
// not inside a test. (Not a test file itself.)
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync } from 'node:fs';

const env = process.env;
const [nth, shares] = (env.STARWAKE_SHARE || '').split('/').map(Number); // fly this share only, now
const given = env.STARWAKE_RUNS ? new Map(readFileSync(env.STARWAKE_RUNS, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.id, r.run])) : null; // all flown already
const declared = new Set();

/** `fly(key)`, noted with its seconds where the runner asks (STARWAKE_FLOWN). What JSON would lose is an error, wherever it is flown. */
function flown(id, key, fly) {
  const started = Date.now(), run = fly(key), text = JSON.stringify(run) ?? 'null';
  assert.deepEqual(JSON.parse(text), run, `${id}: a run gives only what JSON keeps`);
  if (env.STARWAKE_FLOWN) appendFileSync(env.STARWAKE_FLOWN, `{"id":${JSON.stringify(id)},"seconds":${(Date.now() - started) / 1000},"run":${text}}\n`);
  return JSON.parse(text);
}

/**
 * The sample `name` (its own in the file): `fly(key)` for each of `keys`, plain data that says all that sets a run apart.
 * Returns a function that gives the runs, in the order of `keys`.
 */
export function sample(name, keys, fly) {
  const ids = keys.map((key) => `${name} ${JSON.stringify(key)}`);
  ids.forEach((id, i) => {
    assert.ok(!declared.has(id), `${id}: flown twice`);
    if (shares && declared.size % shares === nth - 1) flown(id, keys[i], fly);
    declared.add(id);
  });
  if (env.STARWAKE_COUNT) appendFileSync(env.STARWAKE_COUNT, `${keys.length}\n`); // how many runs the file asks: its shares are sized by it (scripts/ci-suite.mjs)
  let runs = null;
  return () => (runs ??= ids.map((id, i) => {
    if (!given) return flown(id, keys[i], fly);
    assert.ok(given.has(id), `${id}: flown by no share`);
    return given.get(id);
  }));
}
