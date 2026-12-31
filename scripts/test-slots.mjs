// One pool of test slots for every checkout of this repository on this machine: each test file's process of `npm run t`,
// `test:quick`, `test:queue` and check-pr takes a slot before it runs (scripts/test-limit.mjs), so several builders at
// once do not swamp it. `<dir>/state.json` holds who waits and who runs, read and written under a lock that is a queue of
// tickets (test-queue-lib.mjs: first come first served, a dead holder's turn is taken over). A request of a process that
// is gone is dropped by the next to look, so a killed run leaves nothing behind.
//
// Order: a landing's requests (branch `land-<n>...`) go first, else first come first served. A timing test (`alone`) has
// the pool to itself: others pass it while it waits, for PATIENCE_MS, then nothing more starts until it has run. A run of
// several timing files takes the pool for one at a time, so a landing gets in between, and counts its wait from the first.
// STARWAKE_SLOTS sets the number of slots (default: two fewer than the cores).
//
// The tools of tests/tools that fly fights take a slot too, one for each process that flies them: `await holdSlot()` at the
// top of the tool (the slot is its own till it ends), or `fightSlot()` in what spawns its `--one` children, one a child.
// Nothing is taken on GitHub, or by a process started by one that holds a slot. A tool may hold its slot far longer than a
// test: once a timing test has waited long, no further tool starts, but tests go on until the tools there are have ended.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism, uptime } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { enqueue, finish, isLive, pidAlive, startedOf, ticketsAhead } from './test-queue-lib.mjs';

export const PATIENCE_MS = 120000;
export const POLL_MS = 400;
export const poolSize = (env = process.env, cores = availableParallelism()) => Number(env.STARWAKE_SLOTS) || Math.max(2, cores - 2);
/** A test file that must have the machine to itself: those package.json's `test` runs one at a time. */
export const runsAlone = (file) => /.perf\.test\.js$/.test(file.replace(/.*[/\\]/, ''));
export const isLanding = (branch) => /^land-\d/.test(branch);

/** The folder of the queue and the pool of the checkout `root`, shared by all its worktrees. */
export const sharedDir = (root, env = process.env) => env.STARWAKE_QUEUE_DIR
  || join(realpathSync(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim())), 'starwake-test-queue');

/** What a test run of the checkout `root` on `branch` tells its test processes: the STARWAKE_POOL of their environment. */
export const poolEnv = (root, branch, env = process.env) => JSON.stringify({
  dir: join(sharedDir(root, env), 'slots'), size: poolSize(env), landing: isLanding(branch), branch, worktree: root, runner: process.pid,
});

/** The waiting ones in the order they are served. */
const inOrder = (requests) => requests.filter((r) => !r.held).sort((a, b) => !!b.landing - !!a.landing || a.at - b.at || a.id - b.id);

/** The ids of the waiting `requests` that may start now, of a pool of `size`. */
export function grantable(requests, size, now = Date.now(), patience = PATIENCE_MS) {
  const held = requests.filter((r) => r.held), out = new Set();
  if (held.some((r) => r.alone)) return out;
  const tools = held.some((r) => r.tool);
  let taken = held.length, noTools = false;
  for (const r of inOrder(requests)) {
    if (r.alone) {
      if (!taken) return out.add(r.id);
      if (now - r.at < patience) continue;
      if (!tools) break; // the door is shut until it has run
      noTools = true; // shut to tools only, for a test would stand idle till they end
    } else if (taken < size && !(noTools && r.tool)) {
      out.add(r.id);
      taken += 1;
    }
  }
  return out;
}

const nap = new Int32Array(new SharedArrayBuffer(4));
const clock = Date.now.bind(Date); // a test may replace Date
const bootedAt = clock() - uptime() * 1000 - 60000;

/** `change(state)` on the pool in `dir`, alone, its dead dropped first; returns what `change` returns. */
function locked(dir, change) {
  const locks = join(dir, 'lock'), env = { pidAlive, bootedAt };
  const ticket = enqueue(locks, { pid: process.pid, at: clock() });
  try {
    while (ticketsAhead(locks, ticket, env).length) Atomics.wait(nap, 0, 0, 5);
    const file = join(dir, 'state.json');
    let state = { next: 1, requests: [] };
    try {
      state = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      // none yet
    }
    state.requests = state.requests.filter((r) => isLive(r, env));
    const out = change(state);
    writeFileSync(`${file}.new`, JSON.stringify(state));
    renameSync(`${file}.new`, file);
    return out;
  } finally {
    finish(locks, ticket);
  }
}

/** Who holds and who waits, as the pool stands. */
export const standing = (dir) => locked(dir, (s) => s.requests);

/** A line for who waits: how full the pool is and with what. */
export function waitLine(requests, size) {
  const held = requests.filter((r) => r.held), alone = inOrder(requests).find((r) => r.alone);
  const by = held.map((r) => `${r.what} (${r.branch}, pid ${r.pid})`).slice(0, 3).join(', ');
  return `waiting for a test slot: ${held.length} of ${size} held${held.some((r) => r.alone) ? ' by a timing test' : ''}: ${by}${held.length > 3 ? ', ...' : ''}${alone ? `; ${alone.what} waits to run alone` : ''}`;
}

/** Every `every` ms, while the run of process `runner` waits with nothing held, `say` the line why; `look(its requests)` sees each time. Returns the stop. */
export function watchWait({ dir, size }, runner, say, { every = 10000, look } = {}) {
  let said = '';
  const timer = setInterval(() => {
    const all = standing(dir), mine = all.filter((r) => r.runner === runner);
    look?.(mine);
    const line = mine.length && !mine.some((r) => r.held) ? waitLine(all, size) : said;
    if (line !== said) say((said = line));
  }, every);
  return () => clearInterval(timer);
}

/**
 * Wait for a slot in the pool `dir` of `size`, as `info` (`what`, `branch`, `landing`, `alone`, `runner`); resolves with
 * the release, whose `child(pid)` names the test run it covers (which outlives a runner killed outright, and keeps the
 * slot while it does). `onWait(requests)` is called while it waits; `gone()` true gives up (null).
 */
export async function acquire({ dir, size }, info, { onWait, gone = () => false, poll = POLL_MS, patience = PATIENCE_MS, since = clock() } = {}) {
  if (gone()) return null;
  mkdirSync(dir, { recursive: true });
  const pid = process.pid, started = startedOf(pid) ?? undefined;
  const id = locked(dir, (s) => {
    s.requests.push({ ...info, id: s.next, pid, started, at: since });
    return s.next++;
  });
  const release = () => locked(dir, (s) => {
    s.requests = s.requests.filter((r) => r.id !== id);
  });
  release.child = (child) => {
    const childStarted = startedOf(child, { fresh: true }) ?? undefined; // (read before the pool is locked)
    return locked(dir, (s) => Object.assign(s.requests.find((r) => r.id === id) ?? {}, { child, childStarted }));
  };
  for (;;) {
    if (gone()) {
      release();
      return null;
    }
    let requests = null;
    const held = locked(dir, (s) => {
      const mine = s.requests.find((r) => r.id === id);
      if (grantable(s.requests, size, clock(), patience).has(id)) return (mine.held = true);
      requests = s.requests;
      return false;
    });
    if (held) return release;
    onWait?.(requests);
    await new Promise((ok) => setTimeout(ok, poll));
  }
}

let saidWaiting = false;
const none = { env: {}, child() {}, release() {} };

/**
 * A slot for one process that flies fights, waited for: `{ env, child(pid), release() }`, `env` what the process must be
 * started with so that it takes no second one, `child(pid)` as `acquire`'s. Said once, on stderr, when it has to wait.
 */
export async function fightSlot({ env = process.env, root = resolve(import.meta.dirname, '..'), say = (line) => console.error(line) } = {}) {
  if (env.GITHUB_ACTIONS) return none;
  let dir, branch;
  try {
    dir = join(sharedDir(root, env), 'slots');
    branch = execFileSync('git', ['-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return none; // a copy that is no checkout (tests/tools/tuned.mjs): whoever made it holds the slots
  }
  if (env.STARWAKE_IN_SLOT === dir) return none;
  const size = poolSize(env), what = basename(process.argv[1] ?? 'node');
  const release = await acquire({ dir, size }, { what, branch, landing: isLanding(branch), tool: true, runner: process.pid }, {
    onWait: (all) => {
      if (!saidWaiting) say(`${what}: ${waitLine(all, size)}`);
      saidWaiting = true;
    },
  });
  return { env: { STARWAKE_IN_SLOT: dir }, child: release.child, release };
}

/** This process takes one slot until it ends, however it ends (a killed one's is dropped by the next to look). */
export async function holdSlot(options) {
  const slot = await fightSlot(options);
  Object.assign(process.env, slot.env);
  process.on('exit', slot.release);
}
