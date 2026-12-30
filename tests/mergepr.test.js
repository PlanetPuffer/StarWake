// scripts/merge-pr.sh against a throwaway repository and a stand-in `gh`: what it refuses, what `--dry` leaves alone,
// the steps of a merge, and that a failed step skips the rest. Nothing here reaches GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(import.meta.dirname, '../scripts/merge-pr.sh');
const skip = process.platform === 'win32' && 'the stand-in gh is a shell script';

// Answers as `gh` would: `pr view --jq` prints the state file's fields, `pr merge` squashes into origin's main.
const GH = `#!/usr/bin/env bash
set -e
case "$1 $2" in
  "auth token") echo token ;;
  "pr view") case "$*" in *"--json title"*) cat "$FAKE/title" 2>/dev/null || echo "The PR's title" ;; *)
    # A branch that holds main no longer clashes, as GitHub would find.
    if [ -e "$FAKE/lists" ] && git -C "$FAKE/origin.git" merge-base --is-ancestor main feature 2>/dev/null; then
      awk -F'\t' -v OFS='\t' -v h="$(git -C "$FAKE/origin.git" rev-parse feature)" '{$2="MERGEABLE";$4=h}1' "$FAKE/pr"
    else cat "$FAKE/pr"; fi ;; esac ;;
  "pr merge")
    echo "$@" >> "$FAKE/merged"
    [ -z "$FAKE_MERGE_FAILS" ] || exit 1
    work="$FAKE/squash"; git clone -q "$FAKE/origin.git" "$work"
    git -C "$work" merge -q --squash origin/feature
    git -C "$work" -c user.name=t -c user.email=t@t commit -qm squashed
    git -C "$work" push -q origin main
    [ -z "$FAKE_LATE_COMMIT" ] || git -C "$FAKE/tree" -c user.name=t -c user.email=t@t commit -qm late --allow-empty
    sed -i.bak 's/^OPEN/MERGED/' "$FAKE/pr" ;;
esac
`;

/** origin, a main checkout and a worktree on `feature` one commit ahead; `pr` is what gh says of PR 7. */
function setup(t, { state = 'OPEN', mergeable = 'MERGEABLE', head, base = 'main', lists, was = 'base\n', theirs = 'base\ntheirs\n', ours = 'base\nmain\n', clash } = {}) {
  const fake = mkdtempSync(join(tmpdir(), 'starwake-merge-'));
  t.after(() => rmSync(fake, { recursive: true, force: true }));
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
  const main = join(fake, 'main');
  const tree = join(fake, 'tree');
  git(fake, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  git(fake, 'clone', '-q', 'origin.git', 'main');
  writeFileSync(join(main, 'package.json'), '{"scripts":{"build":"node -e \\"require(\'fs\').writeFileSync(\'built\',\'\')\\""}}');
  writeFileSync(join(main, '.gitignore'), 'built\n');
  if (lists) {
    writeFileSync(join(main, '.gitattributes'), 'list.md merge=union\n');
    writeFileSync(join(main, 'list.md'), was);
  }
  git(main, 'add', '-A');
  git(main, 'commit', '-qm', 'first');
  git(main, 'push', '-q', 'origin', 'HEAD:main');
  git(main, 'worktree', 'add', '-q', '-b', 'feature', tree);
  writeFileSync(join(tree, 'new.txt'), 'x\n');
  git(tree, 'add', '-A');
  git(tree, 'commit', '-qm', 'work');
  if (lists) {
    writeFileSync(join(fake, 'lists'), '');
    writeFileSync(join(tree, 'list.md'), theirs);
    if (clash) writeFileSync(join(tree, 'package.json'), '{}');
    git(tree, 'commit', '-qam', 'their line');
    writeFileSync(join(main, 'list.md'), ours);
    if (clash) writeFileSync(join(main, 'package.json'), '[]');
    git(main, 'commit', '-qam', 'main line');
    git(main, 'push', '-q', 'origin', 'main');
  }
  git(tree, 'push', '-q', 'origin', 'feature');
  writeFileSync(join(fake, 'pr'), [state, mergeable, 'feature', head ?? git(tree, 'rev-parse', 'HEAD'), base].join('\t') + '\n');
  mkdirSync(join(fake, 'bin'));
  writeFileSync(join(fake, 'bin', 'gh'), GH);
  chmodSync(join(fake, 'bin', 'gh'), 0o755);
  const run = (args, env = {}) => spawnSync('bash', [script, ...args], { cwd: main, encoding: 'utf8', env: { ...process.env, PATH: `${join(fake, 'bin')}:${process.env.PATH}`, FAKE: fake, ...env } });
  const untouched = () => {
    assert.ok(!existsSync(join(fake, 'merged')), 'gh pr merge was not run');
    assert.ok(existsSync(tree));
    assert.match(git(main, 'ls-remote', '--heads', 'origin', 'feature'), /feature/);
  };
  return { fake, main, tree, git, run, untouched };
}

for (const [what, pr, message] of [
  ['a PR that is not open', { state: 'CLOSED' }, /is CLOSED, not OPEN/],
  ['a PR that is not mergeable', { mergeable: 'CONFLICTING' }, /CONFLICTING, not MERGEABLE/],
  ['a PR into another branch', { base: 'other' }, /into other, not main/],
  ['a PR whose head is not the worktree\'s', { head: '0'.repeat(40) }, /PR's head is 0000000/],
]) {
  test(`merge-pr refuses ${what}`, { skip }, (t) => {
    const s = setup(t, pr);
    const r = s.run(['7']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, message);
    s.untouched();
  });
}

test('merge-pr refuses a dirty worktree, a missing one, and a main checkout off main', { skip }, (t) => {
  const s = setup(t);
  writeFileSync(join(s.tree, 'loose'), '');
  assert.match(s.run(['7']).stderr, /not clean/);
  s.untouched();
  rmSync(join(s.tree, 'loose'));
  s.git(s.main, 'checkout', '-q', '-b', 'elsewhere');
  assert.match(s.run(['7']).stderr, /main checkout is on elsewhere/);
  s.git(s.main, 'checkout', '-q', 'main');
  s.git(s.tree, 'checkout', '-q', '--detach');
  assert.match(s.run(['7']).stderr, /no worktree has feature/);
});

test('merge-pr --dry says what it would do and does none of it', { skip }, (t) => {
  const s = setup(t);
  const r = s.run(['7', '--dry']);
  assert.equal(r.status, 0, r.stderr);
  for (const step of [/squash/, /pull/, /build/, /remove the worktree/, /delete branch feature/]) assert.match(r.stdout, step);
  s.untouched();
});

for (const [what, pr] of [
  ['code too', { clash: true }],
  ['a list where a line was deleted or changed, which union would bring back', { was: 'one\ntwo\n', theirs: 'two\n', ours: 'one\ntwo, mended\n' }],
]) {
  test(`merge-pr refuses a clash over ${what}`, { skip }, (t) => {
    const s = setup(t, { mergeable: 'CONFLICTING', lists: true, ...pr });
    assert.match(s.run(['7']).stderr, /CONFLICTING, not MERGEABLE/);
    s.untouched();
  });
}

test('merge-pr merges main into a PR that GitHub calls a clash only over a union list, then squashes it', { skip }, (t) => {
  const s = setup(t, { mergeable: 'CONFLICTING', lists: true });
  const dry = s.run(['7', '--dry']);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /merge main into feature/);
  s.untouched();
  const r = s.run(['7'], { LAND_WAIT: '0' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(s.git(s.main, 'show', 'HEAD:list.md'), 'base\nmain\ntheirs');
  assert.ok(!existsSync(s.tree));
});

test('merge-pr squashes, pulls, builds and removes the worktree and both branches', { skip }, (t) => {
  const s = setup(t);
  const r = s.run(['7', 'A title']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(readFileSync(join(s.fake, 'merged'), 'utf8'), /--squash --match-head-commit \w{40} --subject A title \(#7\)/);
  assert.ok(existsSync(join(s.main, 'new.txt')), 'main pulled');
  assert.ok(existsSync(join(s.main, 'built')), 'main rebuilt');
  assert.ok(!existsSync(s.tree));
  assert.equal(s.git(s.main, 'branch', '--list', 'feature'), '');
  assert.equal(s.git(s.main, 'ls-remote', '--heads', 'origin', 'feature'), '');
});

test('merge-pr skips every step after one that fails', { skip }, (t) => {
  const s = setup(t);
  const r = s.run(['7'], { FAKE_MERGE_FAILS: '1' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /failed at: squash/);
  assert.ok(!existsSync(join(s.main, 'built')));
  assert.ok(existsSync(s.tree));
  assert.match(s.git(s.main, 'ls-remote', '--heads', 'origin', 'feature'), /feature/);
});

test('merge-pr keeps the worktree and branch when a commit arrives while it merges', { skip }, (t) => {
  const s = setup(t);
  const r = s.run(['7'], { FAKE_LATE_COMMIT: '1' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /commits the PR did not have/);
  assert.ok(existsSync(s.tree));
  assert.equal(s.git(s.main, 'log', '-1', '--format=%s', 'feature'), 'late');
});

for (const [title, subject] of [
  ['DO NOT MERGE: the walker', 'the walker'],
  ['[WIP] Draft: do not merge - the walker', 'the walker'],
  ['Drafting shields (DO NOT MERGE)', 'Drafting shields (DO NOT MERGE)'],
  ['Wipe-out rounds', 'Wipe-out rounds'],
  ['DO NOT MERGE YET: the walker', 'the walker'],
  ['WIP the walker', 'the walker'],
  ['Do not merge wings while docked', 'Do not merge wings while docked'],
]) {
  test(`merge-pr squashes "${title}" as "${subject}"`, { skip }, (t) => {
    const s = setup(t);
    writeFileSync(join(s.fake, 'title'), `${title}\n`);
    const r = s.run(['7']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(readFileSync(join(s.fake, 'merged'), 'utf8').endsWith(`--subject ${subject} (#7)\n`), readFileSync(join(s.fake, 'merged'), 'utf8'));
  });
}
