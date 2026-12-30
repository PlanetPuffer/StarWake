// `npm run bands -- [--branch <b>] [--workflow-ref <ref>]`: every difficulty band file (tests/curve*.test.js, bloomspace,
// territorywaves) on GitHub for a pushed branch (default: the one checked out), in four sets of about the same time, by
// scripts/remote.mjs. It prints at the end each set's passes and failures, and for each failing test its name and its
// assertion's line; the whole output is in a file it names. Exits 1 if any fails or a set gave no result. Run it in the
// background: it takes many minutes.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bandFiles, bandSets, readBands } from './bands-lib.mjs';

const root = resolve(import.meta.dirname, '..');
const sets = bandSets(bandFiles(readdirSync(join(root, 'tests'))), JSON.parse(readFileSync(join(root, 'scripts/test-times.json'), 'utf8')));
const run = spawnSync(process.execPath, [join(root, 'scripts/remote.mjs'), 'testfiles', ...process.argv.slice(2), ...sets.flatMap((files) => ['--', ...files])], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'], maxBuffer: 1 << 28 });
const read = readBands(run.stdout ?? '');
if (!read.length) process.exit(run.status || 1); // it never ran: what remote said is above

const log = join(mkdtempSync(join(tmpdir(), 'starwake-bands-')), 'bands.log');
writeFileSync(log, run.stdout);
let bad = read.length !== sets.length;
read.forEach(({ pass, fail, failed }, i) => {
  bad ||= fail !== 0;
  console.log(`set ${i + 1}: ${pass === null ? 'NO RESULT' : `${pass} passed, ${fail} failed`} (${sets[i].map((f) => f.slice('tests/'.length, -'.test.js'.length)).join(' ')})`);
  for (const f of failed) console.log(`  FAIL ${f.name}\n    ${f.at}: ${f.says}`);
});
console.log(`bands: ${bad ? 'FAILED' : 'all passed'}; the whole output: ${log}`);
process.exitCode = bad || run.status ? 1 : 0;
