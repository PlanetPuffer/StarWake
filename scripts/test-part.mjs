// Preloaded (`node --import`) into a long test file's process by scripts/ci-suite.mjs: of the file's own tests, counted
// from 0 in the order it makes them, runs those of STARWAKE_TEST_PART (`<first>-<end>`: up to but not with `end`, or with
// no end all the rest). Nothing may `import` node:test before it: its exports are fixed from then on, and every test runs. It works on a file that imports `{ test }`; one that takes the default import runs whole in every part.
import { createRequire, syncBuiltinESMExports } from 'node:module';

const [first, end] = process.env.STARWAKE_TEST_PART.split('-').map((n) => (n ? Number(n) : Infinity));
const runner = createRequire(import.meta.url)('node:test');
const whole = runner.test;
let made = 0;
runner.test = Object.assign((...args) => { const at = made++; return at >= first && at < end ? whole(...args) : Promise.resolve(); }, whole);
syncBuiltinESMExports();
