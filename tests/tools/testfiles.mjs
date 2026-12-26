// A few test files run on GitHub, for one that passes here and fails there (a timing test, a layout), or for many seeds of
// a long one, without the whole suite:
//   npm run remote -- testfiles --branch <b> -- tests/fleetperf.test.js --times 3 -- tests/capitaltablayout.test.js
// Files run one after another, `--times` over, `--only <pattern>` the tests whose name holds it. It prints what node --test
// says of each test and its diagnostics, and exits 1 if any fails.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, otherwise) => {
  const i = args.indexOf(name);
  return i < 0 ? otherwise : args.splice(i, 2)[1];
};
const times = Number(flag('--times', 1)), only = flag('--only', null);
if (!args.length || args.some((f) => !/^tests\/[\w-]+\.test\.js$/.test(f)) || !(times > 0)) throw new Error('usage: node tests/tools/testfiles.mjs tests/<name>.test.js ... [--times n] [--only <pattern>]');
let bad = 0;
for (let k = 0; k < times; k++) {
  const run = spawnSync(process.execPath, ['--max-old-space-size=8192', '--test', '--test-concurrency=1', '--test-reporter=spec', ...(only ? [`--test-name-pattern=${only}`] : []), ...args], { cwd: resolve(import.meta.dirname, '../..'), stdio: 'inherit' });
  if (run.status !== 0) bad++;
}
if (times > 1) console.log(`${times - bad} of ${times} runs passed`);
process.exit(bad ? 1 : 0);
