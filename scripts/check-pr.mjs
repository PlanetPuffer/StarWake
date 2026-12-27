// `node scripts/check-pr.mjs <n>`: what a coordinating session checks in a build's PR, in at most 40 lines: its state,
// files by area, commit authors, attribution lines, any difficulty band or performance limit changed (as the changed
// lines), lines added that must not be public (home and scratch paths, email addresses), changed tests whose numbers
// against a limit moved, the changelog fragment and checklist line, tests added and changed, the quick test files that relate to it run (three at a time, two minutes, the slow ones named), what the
// PR says it did not check, the GitHub suite's result for the head, and whether the branch's worktree here holds commits not pushed. It changes nothing on GitHub. The tests run in
// the PR's own worktree when that is at its head and clean, else in a temporary one (`npm ci`, removed afterwards).
// `gh` runs as PlanetPuffer.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ownCheckFiles, suiteLine } from './ci-lib.mjs';
import { github } from './github.mjs';
import { areas, attribution, bandsRange, limitChanges, movedLimits, notChecked, parseDiff, privateLines, relatedTests, report, runWithin, timesCarried, unpushed } from './check-pr-lib.mjs';
import { HEAP, parseEvents } from './test-queue-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SLOTS = 3, MINUTES = 2, LIMIT = 60; // the related tests: side by side, how long more are begun, and the seconds one may take
const exec = (cmd, args, opts) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const git = (...args) => exec('git', ['-C', root, ...args]);

/** The checkout to run the tests of `head` in: an existing clean one, or a temporary one (`done` removes it). */
function checkout(head) {
  for (const block of git('worktree', 'list', '--porcelain').split('\n\n')) {
    const tree = /^worktree (.*)$/m.exec(block)?.[1];
    if (tree && block.includes(`HEAD ${head}`) && existsSync(join(tree, 'node_modules')) && !exec('git', ['-C', tree, 'status', '--porcelain']).trim()) {
      return { tree, done: () => {} };
    }
  }
  const tree = mkdtempSync(join(tmpdir(), 'starwake-check-'));
  const done = () => git('worktree', 'remove', '--force', tree);
  git('worktree', 'add', '-q', '--detach', tree, head);
  try {
    exec('npm', ['ci', '--silent'], { cwd: tree, shell: process.platform === 'win32' });
  } catch (e) {
    done();
    throw e;
  }
  return { tree, done };
}

/** Run one test `file` in `tree`: its counts and failing tests, or `stopped` when it was still running after LIMIT. */
async function runTest(tree, file) {
  const env = { ...process.env }, script = (name) => pathToFileURL(join(root, 'scripts', name)).href;
  delete env.NODE_TEST_CONTEXT;
  const note = join(tmpdir(), `starwake-check-${process.pid}-${file.replace(/\W/g, '_')}`);
  env.STARWAKE_UNTIMED = JSON.stringify({ files: [join(tree, file)], seconds: LIMIT, note });
  const child = spawn(process.execPath, [HEAP, `--import=${script('test-limit.mjs')}`, '--test', `--test-reporter=${script('test-reporter.mjs')}`,
    '--test-reporter-destination=stdout', file], { cwd: tree, env, stdio: ['ignore', 'pipe', 'ignore'] });
  const chunks = [], code = await new Promise((ok, fail) => {
    child.stdout.on('data', (d) => chunks.push(d));
    child.once('error', fail).once('close', ok);
  });
  const stopped = existsSync(note);
  rmSync(note, { force: true });
  if (stopped) return { file, stopped };
  const { counts, failures } = parseEvents(Buffer.concat(chunks).toString());
  if (code !== 0 && !failures.length) failures.push({ name: `${file} exited ${code}` });
  return { file, counts, failures };
}

const n = process.argv[2];
if (!/^\d+$/.test(n ?? '')) {
  console.error('usage: node scripts/check-pr.mjs <n>');
  process.exit(2);
}
const token = exec('gh', ['auth', 'token', '--user', 'PlanetPuffer']).trim();
const pr = JSON.parse(exec('gh', ['pr', 'view', n, '--json', 'state,mergeable,isDraft,title,headRefOid,headRefName,baseRefName,body,isCrossRepository'],
  { cwd: root, env: { ...process.env, GH_TOKEN: token } }));
const head = pr.headRefOid;
git('fetch', '-q', 'origin', pr.baseRefName, `refs/pull/${n}/head`);
const base = git('merge-base', `origin/${pr.baseRefName}`, head).trim();

const status = new Map(git('diff', '--no-renames', '--name-status', base, head).split('\n').filter(Boolean).map((l) => l.split('\t').reverse()));
const files = git('diff', '--no-renames', '--numstat', base, head).split('\n').filter(Boolean).map((l) => {
  const [add, del, path] = l.split('\t');
  return { path, add: Number(add) || 0, del: Number(del) || 0 };
});
const commits = git('log', '--format=%h%x00%an <%ae>%x00%B%x01', `${base}..${head}`).split('\x01').map((c) => c.trim()).filter(Boolean).map((c) => c.split('\0'));
const authors = new Map();
for (const [, who] of commits) authors.set(who, (authors.get(who) ?? 0) + 1);

const show = (rev) => {
  try {
    return exec('git', ['-C', root, 'show', `${rev}:tests/curvekit.js`], { stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
};
const limits = limitChanges(parseDiff(git('diff', '--no-renames', '-U0', base, head, '--', 'tests', 'bench')),
  { old: bandsRange(show(base)), new: bandsRange(show(head)) });

const changes = parseDiff(git('diff', '--no-renames', '-U0', base, head)), unpublic = privateLines(changes);

const isTest = (p) => /^tests\/[^/]+\.test\.js$/.test(p);
const tests = (letter) => [...status].filter(([p, s]) => s === letter && isTest(p)).map(([p]) => p);
const list = (paths) => (paths.length ? `${paths.length}: ${paths.map((p) => p.slice('tests/'.length)).join(', ')}` : 'none');
const fragment = [...status].some(([p, s]) => s !== 'D' && /^changes\/(?!README).*\.md$/.test(p));
const checklist = /^\+- \[[ x]\] /m.test(git('diff', '-U0', base, head, '--',
  'docs/verify-checklist.md', // branches cut before docs/verify/ still have their lines here
  'docs/verify/*.md', ':(exclude)docs/verify/README.md'));

let related;
const { tree, done } = checkout(head);
try {
  const sources = Object.fromEntries(readdirSync(join(tree, 'tests')).filter((f) => f.endsWith('.test.js'))
    .map((f) => [`tests/${f}`, readFileSync(join(tree, 'tests', f), 'utf8')]));
  const changed = [...status].filter(([p, s]) => s !== 'D' && /^(src|scripts)\//.test(p)).map(([p]) => p);
  const changedTests = [...status].filter(([p, s]) => s !== 'D' && isTest(p)).map(([p]) => p);
  const times = JSON.parse(readFileSync(join(tree, 'scripts/test-times.json'), 'utf8'));
  const { run, slow } = relatedTests(sources, changed, changedTests, times);
  const { results, left } = await runWithin(run, (f) => runTest(tree, f), { slots: SLOTS, until: Date.now() + MINUTES * 60000 });
  const ran = results.filter((r) => !r.stopped), sum = (k) => ran.reduce((all, r) => all + r.counts[k], 0);
  const named = (why, files) => (files.length ? [`${why}: ${list(files)}`] : []);
  related = [`ran ${ran.length} of ${run.length + slow.length} files: ${sum('pass')} pass, ${sum('fail')} fail of ${sum('tests')}`,
    ...ran.flatMap((r) => r.failures.map((f) => `FAIL ${r.file.slice(6)}: ${f.name}`)),
    ...named(`not run, ${MINUTES} minutes were up`, left),
    ...named(`stopped after ${LIMIT} s`, results.filter((r) => r.stopped).map((r) => r.file)),
    ...named('not run (slow)', slow)];
} finally {
  done();
}

let suite;
try {
  suite = [suiteLine(github(root).suite(head))];
  const own = ownCheckFiles([...status.keys()]);
  if (pr.isCrossRepository || own.length) {
    suite.unshift(`DO NOT TAKE ON TRUST: ${pr.isCrossRepository ? 'from a fork' : `the PR changes ${own.join(', ')}`}`);
  }
} catch (e) {
  suite = [`not read: ${e.message.split('\n')[0]}`];
}

console.log(report({
  head: [
    `PR #${n}: ${pr.title}`,
    `${pr.state}${pr.isDraft ? ' (draft)' : ''}, ${pr.mergeable}; ${pr.headRefName} ${head.slice(0, 7)} into ${pr.baseRefName}; ${files.length} files in ${commits.length} commit${commits.length === 1 ? '' : 's'}`,
    ...(pr.isCrossRepository ? [] : unpushed(git, pr.headRefName, head)),
    ...timesCarried([...status.keys()]),
  ],
  sections: [
    ['files', areas(files)],
    ['GitHub suite on this head', suite],
    ['authors', [[...authors].map(([who, k]) => `${who} (${k})`).join(', ')]],
    ['attribution lines', attribution([...commits.map(([h, , body]) => [`commit ${h}`, body]), ['PR body', pr.body]])],
    ['bands and perf limits changed', limits, true],
    [`private lines added (${unpublic.length})`, unpublic, true],
    ['test numbers against a limit moved', movedLimits(changes), true],
    ['changelog fragment / checklist line', [`${fragment ? 'yes' : 'no'} / ${checklist ? 'yes' : 'no'}`]],
    ['tests added', [list(tests('A'))]],
    ['tests changed', [list(tests('M'))]],
    ['tests deleted', [list(tests('D'))]],
    ['related tests', related, true],
    ['the PR says not checked', notChecked(pr.body)],
  ],
}).join('\n'));
