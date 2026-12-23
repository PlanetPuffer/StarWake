// A measurement on a GitHub runner (.github/workflows/measure.yml); started by `npm run remote` (scripts/remote.mjs).
// Everything it is given comes in the environment and reaches the tool as an argument list, never through a shell.
//
//   node scripts/ci-run.mjs plan   check TOOL and ARGSETS; write the jobs' indexes to GITHUB_OUTPUT
//   node scripts/ci-run.mjs run    run TOOL with the INDEX-th set in the checkout TARGET, into ci-results/
import { spawnSync } from 'node:child_process';
import { appendFileSync, closeSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { argSets, checkTool } from './ci-lib.mjs';
import { HEAP } from './test-queue-lib.mjs';

const target = resolve(process.env.TARGET ?? '.');
const tool = checkTool(process.env.TOOL ?? '', readdirSync(join(target, 'tests/tools')));
const sets = argSets(process.env.ARGSETS ?? '');
const mode = process.argv[2];

if (mode === 'plan') {
  appendFileSync(process.env.GITHUB_OUTPUT, `indexes=${JSON.stringify(sets.map((_, i) => i))}\n`);
} else if (mode === 'run') {
  const i = Number(process.env.INDEX);
  if (!sets[i]) throw new Error(`no argument set ${process.env.INDEX}`);
  const out = resolve('ci-results');
  mkdirSync(out, { recursive: true });
  const file = join(out, `set-${i}.txt`);
  const fd = openSync(file, 'w');
  const started = Date.now();
  const r = spawnSync(process.execPath, [HEAP, join(target, 'tests/tools', `${tool}.mjs`), ...sets[i]], { cwd: target, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  const code = r.status ?? 1;
  writeFileSync(join(out, `set-${i}.json`), JSON.stringify({ index: i, code, seconds: Math.round((Date.now() - started) / 1000) }));
  process.stdout.write(readFileSync(file));
  process.exitCode = code;
} else {
  console.error('usage: node scripts/ci-run.mjs plan | run');
  process.exit(2);
}
