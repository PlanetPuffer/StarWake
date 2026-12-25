// Preloaded (`node --import`) into a long test file's process by scripts/ci-suite.mjs: of the file's own tests, in the
// order it makes them, runs those of part STARWAKE_TEST_PART (`k/n`: the k-th, the k+n-th, ...), so its n parts between
// them run each test once. It works on a file that imports `{ test }`; one that takes the default import runs whole in every part.
import { createRequire, syncBuiltinESMExports } from 'node:module';

const [k, n] = process.env.STARWAKE_TEST_PART.split('/').map(Number);
const runner = createRequire(import.meta.url)('node:test');
const whole = runner.test;
let made = 0;
runner.test = Object.assign((...args) => (made++ % n === k - 1 ? whole(...args) : Promise.resolve()), whole);
syncBuiltinESMExports();
