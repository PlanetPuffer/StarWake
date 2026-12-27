// scripts/restack.sh in a throwaway repository: a branch stacked on a PR that has been squashed into main takes main's
// changes without the false clashes, keeps what else landed, and is refused when it does not hold all of that PR.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(import.meta.dirname, '../scripts/restack.sh');
const skip = process.platform === 'win32' && 'a shell script';

// PR 7 (`base`) is squashed into main after another PR; `top` is stacked on it and has changed its line again.
function setup(t, extra = false) {
  const dir = mkdtempSync(join(tmpdir(), 'starwake-restack-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const tree = join(dir, 'tree');
  const git = (...a) => execFileSync('git', ['-C', tree, ...a], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = (file, text) => {
    writeFileSync(join(tree, file), text);
    git('add', '-A');
    git('commit', '-qm', file);
  };
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(dir, 'origin.git')]);
  execFileSync('git', ['clone', '-q', join(dir, 'origin.git'), tree], { stdio: 'ignore' });
  commit('a.txt', 'main\n');
  git('push', '-q', 'origin', 'HEAD:main');
  git('checkout', '-qb', 'base');
  commit('a.txt', 'base\n');
  git('push', '-q', 'origin', 'base:refs/pull/7/head');
  git('checkout', '-qb', 'top');
  commit('a.txt', 'top\n');
  git('checkout', '-q', 'main');
  commit('other.txt', 'landed before\n');
  git('merge', '-q', '--squash', 'base');
  if (extra) commit('more.txt', 'only in the squash\n'), git('reset', '-q', '--soft', 'HEAD~1');
  git('commit', '-qm', 'The base (#7)');
  const squash = git('rev-parse', 'HEAD');
  commit('later.txt', 'landed after\n');
  git('push', '-q', 'origin', 'main');
  git('checkout', '-q', 'top');
  const run = () => spawnSync('bash', [script, tree, squash], { encoding: 'utf8', env });
  return { tree, git, commit, run, read: (f) => readFileSync(join(tree, f), 'utf8') };
}

test('restack takes main in without the false clashes, and keeps what else landed', { skip }, (t) => {
  const s = setup(t), r = s.run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(s.read('a.txt'), 'top\n');
  assert.equal(s.read('other.txt'), 'landed before\n');
  assert.equal(s.read('later.txt'), 'landed after\n');
  assert.equal(s.git('rev-list', '--count', 'HEAD..origin/main'), '0');
});

test('restack refuses a branch that does not hold the last of the base', { skip }, (t) => {
  const s = setup(t);
  s.git('reset', '-q', '--hard', 'main~3');
  s.commit('a.txt', 'mine\n');
  const head = s.git('rev-parse', 'HEAD'), r = s.run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /does not hold the last commit of PR #7/);
  assert.equal(s.git('rev-parse', 'HEAD'), head);
});

test('restack refuses a squash that holds more than the base, which keeping the branch\'s files would drop', { skip }, (t) => {
  const s = setup(t, true), head = s.git('rev-parse', 'HEAD'), r = s.run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /is not that commit merged/);
  assert.equal(s.git('rev-parse', 'HEAD'), head);
});

test('restack names what truly clashes', { skip }, (t) => {
  const s = setup(t);
  s.commit('later.txt', 'mine\n');
  const r = s.run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /clashes[^]*later\.txt/);
});
