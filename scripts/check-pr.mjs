// `node scripts/check-pr.mjs <n> [--slow]`: what a coordinating session checks in a build's PR, in at most 40 lines: its state,
// the other open PRs it conflicts with and in which files (not those in which either
// conflicts with main already), files by area, commit authors, attribution lines, any difficulty band or performance limit changed (as the changed
// lines), lines added that must not be public (home and scratch paths, email addresses), changed tests whose numbers
// against a limit moved, the changelog fragment and checklist line, tests added and changed, the quick test files that relate to it run, with those of every change (first those that import an export whose body, or a function of its file that it calls,
// the PR changes, the quick ones for a minute past the time, those not run named; then those that name a role, boss or item whose numbers or fight it changes, the ones left listed to run before
// landing; then imports, run, the suite's sharing test for a change under tests/, the shader test for one of src/render,
// and first the quick ones that walk a changed table and, for what a view is made of, warmup; three at a time, two minutes, the slow ones named), the few longer
// files left out that read an exported name the PR changes (`--slow`: run those on GitHub, `npm run remote -- testfiles`,
// and wait, or none where they are so many that the whole suite is sooner done; where the PR changes how a planet's surface
// is laid out, every quick test file that makes one runs, and the slow ones are named first; where it changes the ship kit, kitgame and kitgpu), what the
// PR says it did not check, the GitHub suite's result for the head, and whether the branch's worktree here holds commits not pushed. It changes nothing on GitHub. The tests run in
// the PR's own worktree when that is at its head and clean, else in a temporary one (`npm ci`, removed afterwards).
// `gh` runs as PlanetPuffer.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ownCheckFiles, suiteLine } from './ci-lib.mjs';
import { github } from './github.mjs';
import { isQuick, lengthOf } from './test-queue-lib.mjs';
import { poolEnv, runsAlone, watchWait } from './test-slots.mjs';
import { TELLING, alwaysRun, areas, attribution, bandsRange, bearing, changedExports, changedKeys, namingTests, passedOver, clashes, limitChanges, movedLimits, named, notChecked, parseDiff, privateLines, laysOutSurface, readChanged, relatedTests, report, runTest, runWithin, slowRun, surfaceTests, timesCarried, unpushed, walkerTests } from './check-pr-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SLOTS = 3, MINUTES = 2, OVER = 1, LIMIT = 60; // the related tests: side by side, how long more are begun (and how much longer those that read what changed), and the seconds one may take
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

const [n, flag, ...more] = process.argv.slice(2);
if (!/^\d+$/.test(n ?? '') || (flag && flag !== '--slow') || more.length) {
  console.error('usage: node scripts/check-pr.mjs <n> [--slow]');
  process.exit(2);
}
const token = exec('gh', ['auth', 'token', '--user', 'PlanetPuffer']).trim();
const pr = JSON.parse(exec('gh', ['pr', 'view', n, '--json', 'state,mergeable,isDraft,title,headRefOid,headRefName,baseRefName,body,isCrossRepository'],
  { cwd: root, env: { ...process.env, GH_TOKEN: token } }));
const head = pr.headRefOid;
const others = JSON.parse(exec('gh', ['pr', 'list', '--state', 'open', '--limit', '100', '--json', 'number,headRefOid'],
  { cwd: root, env: { ...process.env, GH_TOKEN: token } })).filter((o) => o.number !== Number(n)).map((o) => ({ number: o.number, head: o.headRefOid }));
git('fetch', '-q', 'origin', pr.baseRefName, ...[n, ...others.map((o) => o.number)].map((k) => `refs/pull/${k}/head`));
const base = git('merge-base', `origin/${pr.baseRefName}`, head).trim();

const status = new Map(git('diff', '--no-renames', '--name-status', base, head).split('\n').filter(Boolean).map((l) => l.split('\t').reverse()));
const files = git('diff', '--no-renames', '--numstat', base, head).split('\n').filter(Boolean).map((l) => {
  const [add, del, path] = l.split('\t');
  return { path, add: Number(add) || 0, del: Number(del) || 0 };
});
const commits = git('log', '--format=%h%x00%an <%ae>%x00%B%x01', `${base}..${head}`).split('\x01').map((c) => c.trim()).filter(Boolean).map((c) => c.split('\0'));
const authors = new Map();
for (const [, who] of commits) authors.set(who, (authors.get(who) ?? 0) + 1);

const show = (rev, path = 'tests/curvekit.js') => {
  try {
    return exec('git', ['-C', root, 'show', `${rev}:${path}`], { stdio: ['ignore', 'pipe', 'ignore'] });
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

process.env.STARWAKE_POOL = poolEnv(root, pr.headRefName);
let related, telling, grounds = [];
const { tree, done } = checkout(head);
try {
  const sources = Object.fromEntries(readdirSync(join(tree, 'tests')).filter((f) => f.endsWith('.test.js'))
    .map((f) => [`tests/${f}`, readFileSync(join(tree, 'tests', f), 'utf8')]));
  const changed = [...status].filter(([p, s]) => s !== 'D' && /^(src|scripts)\//.test(p)).map(([p]) => p);
  const changedTests = [...status].filter(([p, s]) => s !== 'D' && isTest(p)).map(([p]) => p);
  const times = JSON.parse(readFileSync(join(tree, 'scripts/test-times.json'), 'utf8'));
  const laid = laysOutSurface(changes);
  const surface = laid ? surfaceTests(Object.fromEntries(['tests', 'tests/tools'].flatMap((dir) => readdirSync(join(tree, dir))
    .filter((f) => /\.m?js$/.test(f)).map((f) => [`${dir}/${f}`, readFileSync(join(tree, dir, f), 'utf8')])))) : [];
  const code = changes.filter((c) => /^(src|scripts)\/.*\.m?js$/.test(c.file)), paths = [...new Set(code.map((c) => posix.normalize(c.file)))];
  const at = (rev) => Object.fromEntries(paths.filter((p) => status.get(p) !== (rev === base ? 'A' : 'D')).map((p) => [p, show(rev, p)]));
  const before = at(base), after = at(head), names = changedExports(before, after, code), users = readChanged(sources, before, after, code, times);
  const read = (p) => (existsSync(join(tree, p)) ? readFileSync(join(tree, p), 'utf8') : '');
  const always = [...alwaysRun([...status.keys()], read), ...walkerTests(sources, names, times)], must = [...surface, ...always];
  const keys = changedKeys((p) => show(base, p), (p) => show(head, p), code), naming = namingTests(sources, keys);
  const { run, slow } = relatedTests(sources, changed, changedTests, times, surface, always, naming, users);
  grounds = slow.filter((f) => surface.includes(f));
  const unwatch = watchWait(JSON.parse(process.env.STARWAKE_POOL), process.pid, (line) => console.error(`check-pr ${line}`));
  const limit = (f) => (must.includes(f) ? Math.max(LIMIT, 4 * lengthOf(times[f] ?? 0)) : LIMIT); // 40 s files, three side by side
  const { results, left } = await runWithin(run, (f) => runTest(tree, f, limit(f)), { slots: SLOTS, must, until: Date.now() + MINUTES * 60000, over: { files: users.filter((f) => isQuick(f, times)), ms: OVER * 60000 } });
  unwatch();
  const ran = results.filter((r) => !r.stopped), stopped = results.filter((r) => r.stopped).map((r) => r.file), sum = (k) => ran.reduce((all, r) => all + r.counts[k], 0);
  telling = bearing(sources, names, times, ran.map((r) => r.file))
    .map((t) => ({ ...t, seconds: Math.round(lengthOf(times[t.file] ?? 0)) }));
  const unread = users.filter((f) => !ran.some((r) => r.file === f)), told = (files) => files.filter((f) => !unread.includes(f));
  related = [...passedOver(sources, keys), ...(laid ? [`a planet's surface is laid out anew: all ${surface.length} test files that make one run (${grounds.length} slow: below)`] : []),
    `ran ${ran.length} of ${run.length + slow.length} files: ${sum('pass')} pass, ${sum('fail')} fail of ${sum('tests')}`,
    ...ran.flatMap((r) => r.failures.map((f) => `FAIL ${r.file.slice(6)}: ${f.name}`)),
    ...named('read what changed, NOT run', unread),
    ...named('compares what this PR changes: run these before landing', told(naming).filter((f) => !ran.some((r) => r.file === f)), 6),
    ...named(`not run, ${MINUTES} minutes were up`, told(left).filter((f) => !naming.includes(f))),
    ...named('stopped by their time limit', told(stopped).filter((f) => !naming.includes(f))),
    ...named('not run (slow)', told(slow).filter((f) => !naming.includes(f)))];
} finally {
  done();
}

const first = telling.slice(0, TELLING);
const far = [...new Set([...grounds, ...first.map((t) => t.file)])].filter((f) => !runsAlone(f)); // a timing test times the machine it is on: not on GitHub
let bears = [
  ...named('makes a surface, too slow for here (--slow, or the whole suite on GitHub)', grounds.filter((f) => !runsAlone(f))),
  ...named('makes a surface, timing: run it here, npm run t', grounds.filter(runsAlone)),
  ...first.filter((t) => !grounds.includes(t.file)).map((t) => `${t.file.slice(6, -8)} (${runsAlone(t.file) ? 'timing: run it here, npm run t' : t.seconds ? `${t.seconds} s` : 'new'}): ${t.why}`),
  ...(telling.length > first.length ? [`and ${telling.length - first.length} more that read a changed name`] : []),
];
if (flag === '--slow' && far.length) {
  if (pr.isCrossRepository) bears.unshift('--slow: not for a PR from a fork');
  else bears = [...slowRun(root, pr.headRefName, head, far), ...bears];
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
    clashes(git, `origin/${pr.baseRefName}`, head, others),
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
    ['longer tests the change bears on, not run here (--slow: on GitHub)', bears, true],
    ['the PR says not checked', notChecked(pr.body)],
  ],
}).join('\n'));
