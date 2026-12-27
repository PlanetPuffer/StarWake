// scripts/new-build.sh against a throwaway repository and a stand-in `npm`: the worktree it makes pushes its own branch
// with a plain `git push`, whatever the user's global settings, and never follows main.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(import.meta.dirname, '../scripts/new-build.sh');
const skip = process.platform === 'win32' && 'the stand-in npm is a shell script';

test('a plain git push in a new build pushes to the branch of its name, not to main', { skip }, (t) => {
  const fake = realpathSync(mkdtempSync(join(tmpdir(), 'starwake-new-')));
  t.after(() => rmSync(fake, { recursive: true, force: true }));
  const global = join(fake, 'gitconfig');
  writeFileSync(global, '[user]\n\tname = t\n\temail = t@t\n[push]\n\tdefault = upstream\n');
  mkdirSync(join(fake, 'bin'));
  writeFileSync(join(fake, 'bin', 'npm'), '#!/bin/sh\n');
  chmodSync(join(fake, 'bin', 'npm'), 0o755);
  const env = { ...process.env, PATH: `${join(fake, 'bin')}:${process.env.PATH}`, GIT_CONFIG_GLOBAL: global, GIT_CONFIG_NOSYSTEM: '1' };
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', env }).trim();
  const main = join(fake, 'main'), tree = join(fake, 'StarWake-x');
  git(fake, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  git(fake, 'clone', '-q', 'origin.git', 'main');
  git(main, 'commit', '-qm', 'first', '--allow-empty');
  git(main, 'push', '-q', 'origin', 'HEAD:main');
  execFileSync('bash', [script, 'x'], { cwd: main, env });
  git(tree, 'commit', '-qm', 'work', '--allow-empty');
  git(tree, 'push', '-q');
  assert.equal(git(tree, 'ls-remote', 'origin', 'x').split('\t')[0], git(tree, 'rev-parse', 'HEAD'));
  assert.equal(git(main, 'ls-remote', 'origin', 'main').split('\t')[0], git(main, 'rev-parse', 'main'));
  assert.equal(git(tree, 'rev-parse', '--abbrev-ref', 'x@{upstream}'), 'origin/x');
  assert.equal(git(main, 'config', '--default', 'unset', 'push.default'), 'upstream', 'the main checkout keeps its own');
});
