// A few test files run on GitHub, for one that passes here and fails there (a timing test, a layout), or for many seeds of
// a long one, without the whole suite:
//   npm run remote -- testfiles --branch <b> -- tests/fleetperf.test.js --times 3 -- capitaltablayout
// A file is named by its path or its bare name; `npm run remote` refuses one the pushed branch has not, before it starts.
// Files run one after another, `--times` over, `--only <pattern>` the tests whose name holds it. It prints what node --test
// says of each test and its diagnostics, and exits 1 if any fails.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { testFileArgs } from '../../scripts/ci-lib.mjs';

const root = resolve(import.meta.dirname, '../..');
const args = testFileArgs(process.argv.slice(2), (f) => existsSync(resolve(root, f)));
const flag = (name, otherwise) => {
  const i = args.indexOf(name);
  return i < 0 ? otherwise : args.splice(i, 2)[1];
};
const times = Number(flag('--times', 1)), only = flag('--only', null);
if (!(times > 0)) throw new Error('usage: node tests/tools/testfiles.mjs <test file or name> ... [--times n] [--only <pattern>]');
let bad = 0;
for (let k = 0; k < times; k++) {
  const run = spawnSync(process.execPath, ['--max-old-space-size=8192', '--test', '--test-concurrency=1', '--test-reporter=spec', ...(only ? [`--test-name-pattern=${only}`] : []), ...args], { cwd: root, stdio: 'inherit' });
  if (run.status !== 0) bad++;
}
if (times > 1) console.log(`${times - bad} of ${times} runs passed`);
process.exit(bad ? 1 : 0);
