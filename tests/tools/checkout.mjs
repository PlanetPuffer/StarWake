// The base a tool compares this checkout with (stepcost.mjs and drawcost.mjs, their --against).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const here = resolve(import.meta.dirname, '../..');

/** The checkout `ref` names: a folder, or a git ref checked out in one of its own (`gone` drops it). */
export function checkout(ref) {
  if (existsSync(ref)) return { root: resolve(ref), gone() {} };
  const git = (...a) => execFileSync('git', ['-C', here, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  // Shallow only where the clone is already (GitHub's runner): `--depth` would cut the history of a whole one, for every worktree.
  git('fetch', '-q', ...(git('rev-parse', '--is-shallow-repository') === 'true' ? ['--depth', '1'] : []), 'origin', ref);
  const sha = git('rev-parse', 'FETCH_HEAD'), dir = mkdtempSync(join(tmpdir(), 'starwake-base-')), root = join(dir, 'base');
  const gone = () => {
    rmSync(dir, { recursive: true, force: true });
    git('worktree', 'prune');
  };
  try {
    git('worktree', 'add', '-q', '--detach', root, sha);
    cpSync(join(here, 'node_modules'), join(root, 'node_modules'), { recursive: true });
  } catch (e) {
    gone();
    throw e;
  }
  return { root, gone };
}
