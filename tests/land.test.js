// scripts/land.sh against a throwaway repository and stand-ins for `gh` and `npm`: two PRs tested as one and merged, and
// nothing merged when they do not fit, the suite fails or a PR moves on meanwhile; and PRs stacked on each other, whose
// branches are merged with main between the merges. Nothing here reaches GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(import.meta.dirname, '../scripts/land.sh');
const skip = process.platform === 'win32' && 'the stand-ins are shell scripts';

// PR n is branch b<n>; its state file holds the fields `gh pr view --jq` prints. A merge squashes it into origin's main; from
// then on each PR's head and whether it fits are origin's own, once it has been asked \$FAKE_LATE times and answered as before.
const GH = `#!/usr/bin/env bash
set -e
[ ! -e "$FAKE/down" ] || exit 1
git=(git -c user.name=t -c user.email=t@t)
case "$1 $2" in
  "auth token") echo token ;;
  "pr view")
    if [ -e "$FAKE/merged" ] && [ "$3" = "$FAKE_BLIP" ] && [ ! -e "$FAKE/blipped" ]; then touch "$FAKE/blipped"; exit 1; fi
    if [ -e "$FAKE/merged" ] && grep -q ^OPEN "$FAKE/pr$3"; then
      echo >> "$FAKE/asked$3"
      if [ "$(wc -l < "$FAKE/asked$3")" -gt "\${FAKE_LATE:-0}" ]; then
        fits=MERGEABLE; git -C "$FAKE/origin.git" --attr-source="$(git hash-object -t tree /dev/null)" merge-tree --write-tree main "b$3" >/dev/null || fits=CONFLICTING
        printf 'OPEN\t%s\tb%s\t%s\tmain\n' "$fits" "$3" "$(git -C "$FAKE/origin.git" rev-parse "b$3")" > "$FAKE/pr$3"
      fi
    fi
    case "$*" in
      *"--json title"*) echo "Title $3" ;;
      *"--json isDraft"*) echo false ;;
      *"--json state --jq .state"*) cut -f1 "$FAKE/pr$3" ;;
      *"--json mergeable"*) cut -f2-4 "$FAKE/pr$3" ;;
      *) cat "$FAKE/pr$3" ;;
    esac ;;
  "pr merge")
    [ "$3" != "$FAKE_MERGE_FAILS" ] || exit 1
    [ "$6" = "$(git -C "$FAKE/origin.git" rev-parse "b$3")" ]
    work="$FAKE/squash$3"; git clone -q "$FAKE/origin.git" "$work"; cd "$work"
    "\${git[@]}" merge -q --squash "origin/b$3"; "\${git[@]}" commit -qm "$8"; git push -q origin main
    touch "$FAKE/merged"; rm -f "$FAKE"/asked*; [ "$3" != "$FAKE_AFTER" ] || eval "$FAKE_THEN"
    sed -i.bak 's/^OPEN/MERGED/' "$FAKE/pr$3" ;;
  "api "*) grep -q "$(cut -d/ -f5 <<<"$2")" "$FAKE/before" 2>/dev/null && cut -d' ' -f2 "$FAKE/before" || true ;;
  "workflow run") echo "$5" > "$FAKE/suite" ;;
  "run list") [ ! -e "$FAKE/suite" ] || echo 77 ;;
  "run cancel") [ "$3" = 77 ] && rm "$FAKE/suite" ;;
esac
`;
// The suite: what it was run on goes in \$FAKE/tested. \$FAKE_DURING happens while it runs.
const NPM = `#!/usr/bin/env bash
[[ "$*" != *test:quick* ]] || [ -e "$FAKE/suite" ] || { echo 'the suite is not under way'; exit 1; }
[[ "$*" != *test:quick* ]] || exit "\${FAKE_QUICK:-0}"
[[ "$*" == *test:queue* ]] || exit 0
cat [abcs].txt > "$FAKE/tested"
printf 'commit x\n%s' "\${FAKE_NEAR:-}"
eval "$FAKE_DURING"
exit "\${FAKE_SUITE:-0}"
`;

/** `files`: a PR each, [file, its text, the PR it is stacked on (from main where none)]. */
function setup(t, files, { lists, was = 'base\n' } = {}) {
  const fake = mkdtempSync(join(tmpdir(), 'starwake-land-'));
  t.after(() => rmSync(fake, { recursive: true, force: true }));
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
  const main = join(fake, 'main');
  git(fake, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  git(fake, 'clone', '-q', 'origin.git', 'main');
  writeFileSync(join(main, 'a.txt'), 'main\n');
  if (lists) {
    writeFileSync(join(main, '.gitattributes'), 'list.md merge=union\n');
    writeFileSync(join(main, 'list.md'), was);
  }
  git(main, 'add', '-A');
  git(main, 'commit', '-qm', 'first');
  git(main, 'push', '-q', 'origin', 'HEAD:main');
  files.forEach(([file, text, under], i) => {
    const n = i + 1, tree = join(fake, `tree${n}`);
    git(main, 'worktree', 'add', '-q', '-b', `b${n}`, tree, ...(under ? [`b${under}`] : []));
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

test('land ends by naming again the figures the run found near their limits, whether it merged or not', { skip }, (t) => {
  const near = 'near its limit: a 1.99 of 2';
  for (const env of [{}, { FAKE_SUITE: '1' }]) {
    const s = setup(t, TWO), r = s.run({ FAKE_NEAR: `${near}\n`, ...env }), out = r.stdout.trimEnd().split('\n');
    assert.equal(r.status, env.FAKE_SUITE ? 1 : 0, r.stderr);
    assert.equal(out.at(-1), near, r.stdout);
    s.tidy();
  }
});

test('land takes two PRs that only add to a list merged by union, which GitHub calls a clash', { skip }, (t) => {
  const s = setup(t, [['list.md', 'base\none\n'], ['list.md', 'base\ntwo\n']], { lists: true }), r = s.run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(s.git(join(s.fake, 'origin.git'), 'show', 'main:list.md'), 'base\none\ntwo');
  assert.deepEqual(s.log(), ['Title 2 (#2)', 'Title 1 (#1)', 'first']);
  assert.match(r.stdout, /main is exactly what was tested/);
  s.tidy();
});

test('land refuses two PRs of which one deletes a line of a list the other changes beside, which union would bring back', { skip }, (t) => {
  const s = setup(t, [['list.md', 'two\n'], ['list.md', 'one\ntwo, mended\n']], { lists: true, was: 'one\ntwo\n' }), r = s.run();
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /PR #2 does not fit with PR #1: list\.md/);
  assert.deepEqual(s.log(), ['first']);
});

test('land says what went in when GitHub fails between two merges', { skip }, (t) => {
  const s = setup(t, TWO), r = s.run({ FAKE_MERGE_FAILS: '2' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /stopped at PR #2[^]*on main now: #1\. Left: #2\. Main may hold what was not tested/);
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
    if (env.FAKE_QUICK) assert.ok(!existsSync(join(s.fake, 'tested')), 'the suite was not waited for');
    assert.ok(!existsSync(join(s.fake, 'suite')), 'the run on GitHub was ended');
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

// Stacked PRs: 2 changes again the line 1 changed, which on main would clash once 1 is squashed.
const STACK = [['a.txt', 'one\n'], ['a.txt', 'two\n', 1]];
const files = (s) => s.git(join(s.fake, 'origin.git'), 'ls-tree', '-r', '--name-only', 'main').split('\n').map((f) => s.git(join(s.fake, 'origin.git'), 'show', `main:${f}`)).join(' ');
/** One more commit on PR n's branch, pushed, and its PR's head with it. */
function more(s, n, file, text) {
  const tree = join(s.fake, `tree${n}`), pr = join(s.fake, `pr${n}`);
  writeFileSync(join(tree, file), text);
  s.git(tree, 'add', '-A');
  s.git(tree, 'commit', '-qm', 'more');
  s.git(tree, 'push', '-q', 'origin', `b${n}`);
  writeFileSync(pr, readFileSync(pr, 'utf8').replace(/[0-9a-f]{40}/, s.git(tree, 'rev-parse', 'HEAD')));
}
/** Another PR into main, past land, that adds `file`. */
const elsewhere = (file) => `rm -rf "$FAKE/other"; git clone -q "$FAKE/origin.git" "$FAKE/other" && (cd "$FAKE/other" && echo z > ${file} && git add -A && git -c user.name=t -c user.email=t@t commit -qm moved && git push -q origin main)`;

for (const [what, prs, tested, end, before = () => {}, env = {}] of [
  ['two, though GitHub is slow to see the second fits', STACK, 'two\n', 'two', undefined, { FAKE_LATE: '20' }],
  ['three, each on the one before', [...STACK, ['a.txt', 'three\n', 2]], 'three\n', 'three'],
  ['two on the same one', [...STACK, ['c.txt', 'three\n', 1]], 'two\nthree\n', 'two three'],
  ['one not of the stack between them', [STACK[0], ['c.txt', 'other\n'], ['a.txt', 'two\n', 1]], 'two\nother\n', 'two other'],
  ['one not of the stack first', [['c.txt', 'other\n'], STACK[0], ['a.txt', 'two\n', 2]], 'two\nother\n', 'two other'],
  ['GitHub fails to answer once between the merges', STACK, 'two\n', 'two', undefined, { FAKE_BLIP: '2' }],
  ['two that share a commit of one merged before', [['a.txt', 'one\n'], ['c.txt', 'two\n', 1]], 'three\ntwo\nmore\n', 'three two\nmore', (s) => {
    // PR 0 is what b1 was cut to begin with: squashed into main, and main taken into both by restack.sh's way.
    const old = s.git(s.main, 'rev-parse', 'b1');
    s.git(s.main, 'merge', '-q', '--squash', 'b1');
    s.git(s.main, 'commit', '-qm', 'zero');
    s.git(s.main, 'push', '-q', 'origin', 'main');
    writeFileSync(join(s.fake, 'before'), `${old} ${s.git(s.main, 'rev-parse', 'main')}`);
    for (const n of [1, 2]) s.git(join(s.fake, `tree${n}`), 'merge', '-q', '--no-edit', '-s', 'ours', 'main');
    more(s, 1, 'a.txt', 'three\n');
    more(s, 2, 'c.txt', 'two\nmore\n');
  }],
  ['main has moved since they were cut', STACK, 'two\n', 'two z', (s) => execFileSync('bash', ['-c', elsewhere('z')], { env: { ...process.env, FAKE: s.fake } })],
  ['one on two that are not of one stack', [STACK[0], ['c.txt', 'other\n'], ['a.txt', 'two\n', 1]], 'two\nmine\n', 'two mine', (s) => {
    s.git(join(s.fake, 'tree3'), 'merge', '-q', '--no-edit', 'b2');
    more(s, 3, 'c.txt', 'mine\n');
  }],
]) {
  test(`land takes a stack in one run: ${what}`, { skip }, (t) => {
    const s = setup(t, prs);
    before(s);
    const r = s.run(env);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(readFileSync(join(s.fake, 'tested'), 'utf8'), tested);
    assert.equal(files(s), end);
    assert.deepEqual(s.log().slice(0, prs.length), prs.map((_, i) => `Title ${i + 1} (#${i + 1})`).reverse());
    assert.match(r.stdout, /main is exactly what was tested/);
    assert.equal(s.git(s.main, 'worktree', 'list').split('\n').length, 1, 'every worktree is gone');
    assert.equal(s.git(join(s.fake, 'origin.git'), 'branch', '--format=%(refname:short)'), 'main');
  });
}

for (const [what, prs, before, message, log = ['first']] of [
  ['the second holds an older commit of the first', STACK, (s) => more(s, 1, 'a.txt', 'one, mended\n'), /PR #2 and PR #1 share [0-9a-f]{8}, but neither holds the other's last commit/],
  ['the same, though nothing would clash and the first\'s mend be undone', [['b.txt', 'one\n'], ['c.txt', 'two\n', 1]], (s) => {
    s.git(join(s.fake, 'tree1'), 'rm', '-q', 'b.txt');
    more(s, 1, 'c.txt', 'two\n');
  }, /PR #2 and PR #1 share [0-9a-f]{8}/],
  ['both were on one merged before, whose squash the second has not', [['a.txt', 'one\n'], ['c.txt', 'two\n', 1]], (s) => {
    const old = s.git(s.main, 'rev-parse', 'b1');
    s.git(s.main, 'merge', '-q', '--squash', 'b1');
    s.git(s.main, 'commit', '-qm', 'zero');
    s.git(s.main, 'push', '-q', 'origin', 'main');
    writeFileSync(join(s.fake, 'before'), `${old} ${s.git(s.main, 'rev-parse', 'main')}`);
    s.git(join(s.fake, 'tree1'), 'merge', '-q', '--no-edit', '-s', 'ours', 'main');
    more(s, 1, 'a.txt', 'main\n');
  }, /PR #2 and PR #1 share [0-9a-f]{8}/, ['zero', 'first']],
  ['they are named the wrong way round', [['a.txt', 'one\n'], ['c.txt', 'two\n']], (s) => {
    s.git(join(s.fake, 'tree1'), 'merge', '-q', '--no-edit', 'b2');
    more(s, 1, 'a.txt', 'over two\n');
  }, /PR #2 is held by PR #1: name it before that one/],
  ['the second clashes with one between', [STACK[0], ['c.txt', 'other\n'], ['c.txt', 'mine\n', 1]], () => {}, /PR #3 does not fit with PR #2: c\.txt/],
]) {
  test(`land refuses a stack at once: ${what}`, { skip }, (t) => {
    const s = setup(t, prs);
    before(s);
    const r = s.run();
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, message);
    assert.ok(!existsSync(join(s.fake, 'tested')));
    assert.deepEqual(s.log(), log);
  });
}

for (const [what, env, message, end] of [
  ['GitHub goes quiet as the first goes in', { FAKE_AFTER: '1', FAKE_THEN: 'touch "$FAKE/down"' }, /GitHub does not say whether PR #1 went in: look/, 'one'],
  ['the first cannot be squashed', { FAKE_MERGE_FAILS: '1' }, /stopped at PR #1[^]*on main now: none of them\. Left: #1 #2\./, 'main'],
  ['the second cannot be squashed', { FAKE_MERGE_FAILS: '2' }, /stopped at PR #2[^]*on main now: #1\. Left: #2\./, 'one'],
  ['GitHub never says the second fits', { FAKE_LATE: '200' }, /stopped at PR #2[^]*on main now: #1\. Left: #2\./, 'one'],
  ['main moved as the first went in', { FAKE_AFTER: '1', FAKE_THEN: elsewhere('z') }, /PR #1 is merged, but main is not what was tested[^]*Left: #2\./, 'one z'],
  ['the second was pushed to as the first went in', { FAKE_AFTER: '1', FAKE_THEN: '(cd "$FAKE/origin.git" && git update-ref refs/heads/b2 "$(git -c user.name=t -c user.email=t@t commit-tree b2^{tree} -p b2 -m new)")' }, /merged with main, but not pushed[^]*on main now: #1\. Left: #2\./, 'one'],
  ['the second was committed to as the first went in', { FAKE_AFTER: '1', FAKE_THEN: 'git -C "$FAKE/tree2" -c user.name=t -c user.email=t@t commit -q --allow-empty -m new' }, /moved on from what was tested of PR #2[^]*on main now: #1\. Left: #2\./, 'one'],
  ['main moved as the second went in', { FAKE_AFTER: '2', FAKE_THEN: elsewhere('z') }, /PR #2 is merged, but main is not what was tested[^]*on main now: #1 #2\. Left: none/, 'two z'],
]) {
  test(`land stops within a stack and says what is left: ${what}`, { skip }, (t) => {
    const s = setup(t, STACK), r = s.run(env);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, message);
    assert.equal(files(s), end);
    assert.equal(existsSync(join(s.fake, 'tree2')), !end.startsWith('two'), 'what is left keeps its worktree');
    s.tidy();
  });
}

test('land merges nothing pushed to a PR, stacked or not, while the one before it went in', { skip }, (t) => {
  const s = setup(t, TWO), r = s.run({ FAKE_AFTER: '1', FAKE_THEN: '(cd "$FAKE/tree2" && echo untested > c.txt && git -c user.name=t -c user.email=t@t commit -qam new && git push -q origin b2)' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /PR #2 is at [0-9a-f]{7}, not [0-9a-f]{7}: it has moved on[^]*on main now: #1\. Left: #2\./);
  assert.equal(files(s), 'main one');
});

test('land takes what is left of a stack in a run of its own', { skip }, (t) => {
  const s = setup(t, STACK);
  assert.equal(s.run({ FAKE_MERGE_FAILS: '2' }).status, 1);
  const r = spawnSync('bash', [script, '2'], { cwd: s.main, encoding: 'utf8', env: { ...process.env, PATH: `${join(s.fake, 'bin')}:${process.env.PATH}`, FAKE: s.fake, LAND_WAIT: '0' } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(files(s), 'two');
});

test('land undoes nothing that came onto main, seen here, while it merged main into the second of a stack', { skip }, (t) => {
  // The third read of PR 2 after the first went in is after main was looked at: another checkout's fetch then moves origin/main here.
  const s = setup(t, STACK), r = s.run({ FAKE_AFTER: '1', FAKE_THEN: `cat > "$FAKE/bin/sed" <<'X'
#!/usr/bin/env bash
if [ ! -e "$FAKE/came" ] && [[ "$*" == *PR* ]]; then touch "$FAKE/came"; ${elsewhere('z')} >&2; git -C "$FAKE/main" fetch -q; fi
exec /usr/bin/sed "$@"
X
chmod +x "$FAKE/bin/sed"` });
  assert.ok(existsSync(join(s.fake, 'came')));
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /PR #2 is merged, but main is not what was tested/);
  assert.equal(files(s), 'two z');
});

test('land --dry names what a PR is stacked on', { skip }, (t) => {
  const s = setup(t, STACK), r = s.run({}, '--dry');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PR #2 is stacked on #1\nland: they fit/);
});
