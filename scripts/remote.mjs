// `npm run remote`: runs one of tests/tools on GitHub's runners, on a pushed branch, one job for each argument set, and
// prints what each printed. The figures are the same as here (same Node version, .github/workflows/measure.yml).
//
//   npm run remote -- fleetwar --branch my-branch -- --seeds 8 --from 1 -- --seeds 8 --from 9
//
// It starts when it is its turn: a suite's shards get GitHub's machines first, then the measurements asked for on this
// machine in their order, as many at once as fit on MEASURE_JOBS machines (scripts/ci-lib.mjs). It says what it waits for,
// asks GitHub every half minute, and after TURN_MINUTES starts all the same, on one machine.
//
// A tool's `--src` must be a folder of the branch; a file a tool writes (a picture, a track) stays on the runner.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir, uptime } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { REMOTE_USAGE, RUN_JOBS, TURN_MINUTES, checkTool, myTurn, parseRemote, testFileArgs } from './ci-lib.mjs';
import { github } from './github.mjs';
import { enqueue, finish, pidAlive, ticketsAhead } from './test-queue-lib.mjs';

const root = resolve(import.meta.dirname, '..');
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
let o;
try {
  o = parseRemote(process.argv.slice(2));
  o.branch ??= git('rev-parse', '--abbrev-ref', 'HEAD');
  checkTool(o.tool, readdirSync(join(root, 'tests/tools')));
} catch (e) {
  console.error(`${e.message}\n${REMOTE_USAGE}`);
  process.exit(2);
}
const say = (line) => console.error(`remote: ${line}`);
const hub = github(root);
const sha = hub.pushed(o.branch);
if (o.branch === git('rev-parse', '--abbrev-ref', 'HEAD') && git('rev-parse', 'HEAD') !== sha) say(`origin/${o.branch} is not your HEAD: measuring what is pushed, ${sha.slice(0, 7)}`);
if (o.tool === 'testfiles') { // a file that is not there fails on the runner, minutes later: ask the pushed commit first
  const there = (object) => spawnSync('git', ['-C', root, 'cat-file', '-e', object]).status === 0;
  if (!there(`${sha}^{commit}`)) git('fetch', '-q', 'origin', o.branch);
  try {
    o.sets = o.sets.map((set) => testFileArgs(set, (file) => there(`${sha}:${file}`)));
  } catch (e) {
    say(`${e.message} on ${o.branch} at ${sha.slice(0, 7)}: nothing was started`);
    process.exit(2);
  }
}

const queue = join(process.env.STARWAKE_QUEUE_DIR || join(resolve(root, git('rev-parse', '--git-common-dir')), 'starwake-test-queue'), 'measure');
const ticket = enqueue(queue, { pid: process.pid, branch: o.branch, worktree: root }), env = { pidAlive, bootedAt: Date.now() - uptime() * 1000 - 60000 };
const most = Math.min(RUN_JOBS, o.sets.length);
const inTurn = await myTurn({ ahead: () => ticketsAhead(queue, ticket, env), held: () => hub.heldBack(most), say, until: Date.now() + TURN_MINUTES * 60000 });

const id = `${Date.now().toString(36)}-${process.pid}`;
hub.gh('workflow', 'run', 'measure.yml', '--ref', o.workflowRef, '-f', `tool=${o.tool}`, '-f', `sha=${sha}`, '-f', `argsets=${JSON.stringify(o.sets)}`, '-f', `id=${id}`, '-f', `machines=${inTurn ? most : 1}`);
let run = await hub.dispatched(id);
finish(queue, ticket); // the next one can see it now
if (!run) throw new Error('the run did not appear: see the Actions tab');
run = await hub.wait(run, say);

const dir = mkdtempSync(join(tmpdir(), 'starwake-remote-'));
let bad = 0;
try {
  const found = hub.download(run, dir) ? readdirSync(dir, { recursive: true }) : [];
  const read = (name) => {
    const f = found.find((p) => basename(p) === name);
    return f === undefined ? null : readFileSync(join(dir, f), 'utf8');
  };
  o.sets.forEach((set, i) => {
    const meta = JSON.parse(read(`set-${i}.json`) ?? 'null');
    if (meta?.code !== 0) bad += 1;
    console.log(`=== ${o.tool} ${set.join(' ')} (${meta ? `exit ${meta.code}, ${meta.seconds} s` : 'no result'}) ===`);
    process.stdout.write(read(`set-${i}.txt`) ?? '');
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
say(`${o.tool} at ${sha.slice(0, 7)} on ${o.branch}: ${o.sets.length - bad} of ${o.sets.length} sets ran; ${run.html_url}`);
process.exitCode = bad || run.conclusion !== 'success' ? 1 : 0;
