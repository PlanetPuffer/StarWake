// Preloaded (`node --import`) into every test file's process by `npm run test:queue` and scripts/ci-suite.mjs: a file still
// running after STARWAKE_TEST_FILE_MINUTES (default 30) is killed, so the run fails with its name instead of hanging. A file with no
// time yet that the quick run takes on trust (STARWAKE_UNTIMED: `{ files, seconds, note }`) has only `seconds`, and its
// killing is written to `note`, so that it is not counted a failure. The timer is in a worker thread, which still fires
// when the file's own thread is stuck in a loop or in garbage collection. For ci-suite.mjs, which runs a file only the limit
// stopped once more, STARWAKE_LIMIT_NOTE gets a line `{ file, killed }` for that, and `{ file, failed }` for each test of
// it whose body fails, at once: what a busy process has said of its tests goes down with it. (Not by `import`: see test-part.mjs.)
import { appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileMinutes } from './test-queue-lib.mjs';

const { NODE_TEST_CONTEXT, STARWAKE_LIMIT_NOTE, STARWAKE_SHARE, STARWAKE_UNTIMED } = process.env;
if (NODE_TEST_CONTEXT || STARWAKE_SHARE) { // a test file's process, not the runner's
  const untimed = JSON.parse(STARWAKE_UNTIMED || 'null'), file = resolve(process.argv[1] ?? '');
  const short = untimed?.files.includes(file), note = short ? untimed.note : STARWAKE_LIMIT_NOTE, line = short ? file : JSON.stringify({ file, killed: true });
  new Worker("const { workerData: w } = require('node:worker_threads'); setTimeout(() => { if (w.note) require('node:fs').appendFileSync(w.note, w.line + '\\n'); process.kill(process.pid, 'SIGKILL'); }, w.ms);",
    { eval: true, execArgv: [], workerData: { ms: short ? untimed.seconds * 1000 : fileMinutes() * 60000, note, line } }).unref();
  if (NODE_TEST_CONTEXT && STARWAKE_LIMIT_NOTE) createRequire(import.meta.url)('node:test').afterEach((t) => { if (!t.passed) appendFileSync(STARWAKE_LIMIT_NOTE, `${JSON.stringify({ file, failed: t.name })}\n`); });
}
