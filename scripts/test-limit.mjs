// Preloaded (`node --import`) into every test file's process by `npm run test:queue` and scripts/ci-suite.mjs: a file still
// running after STARWAKE_TEST_FILE_MINUTES (default 30) is killed, so the run fails with its name instead of hanging, and its
// killing is written to STARWAKE_LIMIT_NOTE, where that is set. A file with no
// time yet that the quick run takes on trust (STARWAKE_UNTIMED: `{ files, seconds, note }`) has only `seconds`, and its
// killing is written to `note`, so that it is not counted a failure. The timer is in a worker thread, which still fires
// when the file's own thread is stuck in a loop or in garbage collection.
import { resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileMinutes } from './test-queue-lib.mjs';

if (process.env.NODE_TEST_CONTEXT || process.env.STARWAKE_SHARE) { // a test file's process, not the runner's
  const untimed = JSON.parse(process.env.STARWAKE_UNTIMED || 'null'), file = resolve(process.argv[1] ?? '');
  const short = untimed?.files.includes(file);
  new Worker("const { workerData: w } = require('node:worker_threads'); setTimeout(() => { if (w.note) require('node:fs').appendFileSync(w.note, w.file + '\\n'); process.kill(process.pid, 'SIGKILL'); }, w.ms);",
    { eval: true, execArgv: [], workerData: { ms: short ? untimed.seconds * 1000 : fileMinutes() * 60000, note: short ? untimed.note : process.env.STARWAKE_LIMIT_NOTE, file } }).unref();
}
