// scripts/land.sh against a throwaway repository and stand-ins for `gh` and `npm`: two PRs tested as one and merged, and
// nothing merged when they do not fit, the suite fails or a PR moves on meanwhile. Nothing here reaches GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(import.meta.dirname, '../scripts/land.sh');
const skip = process.platform === 'win32' && 'the stand-ins are shell scripts';

// PR n is branch b<n>; its state file holds the fields `gh pr view --jq` prints. A merge squashes it into origin's main.
const GH = `#!/usr/bin/env bash
set -e
git=(git -c user.name=t -c user.email=t@t)
case "$1 $2" in
  "auth token") echo token ;;
  "pr view")
    case "$*" in
      *"--json title"*) echo "Title $3" ;;
      *"--json isDraft"*) echo false ;;
      *"--json state --jq .state"*) cut -f1 "$FAKE/pr$3" ;;
      *"--json mergeable"*) cut -f2-4 "$FAKE/pr$3" ;;
      *) cat "$FAKE/pr$3" ;;
    esac ;;
  "pr merge")
    [ "$3" != "$FAKE_MERGE_FAILS" ] || exit 1
    work="$FAKE/squash$3"; git clone -q "$FAKE/origin.git" "$work"; cd "$work"
    "\${git[@]}" merge -q --squash "origin/b$3"; "\${git[@]}" commit -qm "$8"; git push -q origin main
    sed -i.bak 's/^OPEN/MERGED/' "$FAKE/pr$3" ;;
esac
`;
// The suite: what it was run on goes in \$FAKE/tested. \$FAKE_DURING happens while it runs.
const NPM = `#!/usr/bin/env bash
[[ "$*" != *test:quick* ]] || exit "\${FAKE_QUICK:-0}"
[[ "$*" == *test:queue* ]] || exit 0
cat [abc].txt > "$FAKE/tested"
eval "$FAKE_DURING"
exit "\${FAKE_SUITE:-0}"
`;

function setup(t, files) {
  const fake = mkdtempSync(join(tmpdir(), 'starwake-land-'));
  t.after(() => rmSync(fake, { recursive: true, force: true }));
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
  const main = join(fake, 'main');
  git(fake, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  git(fake, 'clone', '-q', 'origin.git', 'main');
  writeFileSync(join(main, 'a.txt'), 'main\n');
  git(main, 'add', '-A');
  git(main, 'commit', '-qm', 'first');
  git(main, 'push', '-q', 'origin', 'HEAD:main');
  files.forEach(([file, text], i) => {
    const n = i + 1, tree = join(fake, `tree${n}`);
    git(main, 'worktree', 'add', '-q', '-b', `b${n}`, tree);
    writeFileSync(join(tree, file), text);
    git(tree, 'add', '-A');
    git(tree, 'commit', '-qm', 'work');
    git(tree, 'push', '-q', 'origin', `b${n}`);
    writeFileSync(join(fake, `pr${n}`), ['OPEN', 'MERGEABLE', `b${n}`, git(tree, 'rev-parse', 'HEAD'), 'main'].join('\t') + '\n');
  });
  mkdirSync(join(fake, 'bin'));
  for (const [name, text] of [['gh', GH], ['npm', NPM]]) {
    writeFileSync(join(fake, 'bin', name), text);
    chmodSync(join(fake, 'bin', name), 0o755);
  }
  const run = (env = {}, ...args) => spawnSync('bash', [script, ...args, ...files.map((_, i) => `${i + 1}`)], { cwd: main, encoding: 'utf8', env: { ...process.env, PATH: `${join(fake, 'bin')}:${process.env.PATH}`, FAKE: fake, LAND_WAIT: '0', ...env } });
  const start = (env = {}) => spawn('bash', [script, ...files.map((_, i) => `${i + 1}`)], { cwd: main, detached: true, stdio: 'ignore', env: { ...process.env, PATH: `${join(fake, 'bin')}:${process.env.PATH}`, FAKE: fake, LAND_WAIT: '0', ...env } });
  const log = () => git(main, 'ls-remote', 'origin', 'main') && git(join(fake, 'origin.git'), 'log', '--format=%s', 'main').split('\n');
  const tidy = () => {
    assert.ok(!existsSync(join(fake, 'StarWake-land-1-2')), 'its worktree is gone');
    assert.equal(git(main, 'branch', '--list', 'land-*'), '');
    assert.equal(git(main, 'ls-remote', '--heads', 'origin', 'land-1-2'), '');
  };
  return { fake, main, git, run, start, log, tidy };
}
const TWO = [['b.txt', 'one\n'], ['c.txt', 'two\n']];

test('land tests the PRs together, then merges each under its own title', { skip }, (t) => {
  const s = setup(t, TWO), r = s.run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(readFileSync(join(s.fake, 'tested'), 'utf8'), 'main\none\ntwo\n');
  assert.deepEqual(s.log(), ['Title 2 (#2)', 'Title 1 (#1)', 'first']);
  assert.match(r.stdout, /main is exactly what was tested/);
  s.tidy();
});

test('land says what went in when GitHub fails between two merges', { skip }, (t) => {
  const s = setup(t, TWO), r = s.run({ FAKE_MERGE_FAILS: '2' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /stopped at PR #2[^]*on main now: #1\. Main may hold what was not tested/);
  assert.deepEqual(s.log(), ['Title 1 (#1)', 'first']);
  s.tidy();
});

test('land counts a PR that went in though the tidying after it failed', { skip }, (t) => {
  const s = setup(t, TWO);
  writeFileSync(join(s.main, 'b.txt'), 'in the way of the pull\n');
  const r = s.run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /stopped at PR #1[^]*on main now: #1\./);
  assert.deepEqual(s.log(), ['Title 1 (#1)', 'first']);
  s.tidy();
});

test('land leaves alone a branch of its name that it did not make', { skip }, (t) => {
  const s = setup(t, TWO);
  s.git(s.main, 'push', '-q', 'origin', 'main:land-1-2');
  const r = s.run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /land-1-2 is being landed already/);
  assert.match(s.git(s.main, 'ls-remote', '--heads', 'origin', 'land-1-2'), /land-1-2/);
});

const MOVE_MAIN = 'git clone -q "$FAKE/origin.git" "$FAKE/other" && cd "$FAKE/other" && echo z > z && git add z && git -c user.name=t -c user.email=t@t commit -qm moved && git push -q origin main';
for (const [what, files, env, message, log = ['first']] of [
  ['two that do not fit together', [['a.txt', 'one\n'], ['a.txt', 'two\n']], {}, /PR #2 does not fit with PR #1: a\.txt/],
  ['the quick tests failed', TWO, { FAKE_QUICK: '1' }, /the quick tests failed on land-1-2/],
  ['the suite failed', TWO, { FAKE_SUITE: '1' }, /the suite failed on land-1-2/],
  ['one could not be merged after the other', TWO, { FAKE_DURING: 'echo loose > "$FAKE/tree2/loose"' }, /tree2 is not clean[^]*PR #2 cannot be merged: nothing was/],
  ['main moved meanwhile', TWO, { FAKE_DURING: MOVE_MAIN }, /main moved since they were tested/, ['moved', 'first']],
  ['one has a new commit since', TWO, { FAKE_DURING: 'sed -i.bak "s/[0-9a-f]\\{40\\}/$(printf "0%.0s" {1..40})/" "$FAKE/pr2"' }, /PR #2 has a new commit since it was tested/],
]) {
  test(`land merges nothing: ${what}`, { skip }, (t) => {
    const s = setup(t, files), r = s.run(env);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, message);
    assert.deepEqual(s.log(), log);
    if (env.FAKE_QUICK) assert.ok(!existsSync(join(s.fake, 'tested')), 'the suite was not asked for');
    s.tidy();
  });
}

for (const [signal, group] of [['SIGTERM', false], ['SIGTERM', true], ['SIGINT', true], ['SIGHUP', false]]) {
  test(`land stopped by ${signal}${group ? ', sent to all it runs too,' : ''} stops the suite and tidies its worktree and its branches away, here and on GitHub`, { skip }, async (t) => {
    const f = setup(t, TWO), at = join(f.fake, 'at');
    const land = f.start({ FAKE_DURING: 'echo $$ > "$FAKE/draft" && mv "$FAKE/draft" "$FAKE/at"; for _ in $(seq 300); do sleep 0.1; done' });
    while (!existsSync(at) && land.exitCode === null) await new Promise((ok) => setTimeout(ok, 50));
    const ended = once(land, 'exit');
    process.kill(group ? -land.pid : land.pid, signal);
    const [code] = await ended;
    assert.ok(code > 128, `exit ${code}`);
    f.tidy();
    assert.throws(() => process.kill(Number(readFileSync(at, 'utf8')), 0), 'the suite is stopped');
    assert.deepEqual(f.log(), ['first']);
  });
}

test('land --dry says each can merge and that they fit, and makes, runs and merges nothing', { skip }, (t) => {
  const s = setup(t, TWO), r = s.run({}, '--dry');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PR #1 can merge\nPR #2 can merge\nland: they fit onto main/);
  assert.ok(!existsSync(join(s.fake, 'tested')));
  assert.deepEqual(s.log(), ['first']);
  s.tidy();
});

test('land --dry names the pair that clashes, past one that does not, and what cannot merge', { skip }, (t) => {
  const s = setup(t, [['a.txt', 'one\n'], ['c.txt', 'two\n'], ['a.txt', 'three\n']]);
  writeFileSync(join(s.fake, 'tree2', 'loose'), '');
  const r = s.run({}, '--dry');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /PR #2 cannot be merged/);
  assert.match(r.stderr, /PR #3 does not fit with PR #1: a\.txt/);
  assert.deepEqual(s.log(), ['first']);
});
