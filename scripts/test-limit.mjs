// Preloaded (`node --import`) into every test file's process by `npm run test:queue`: a file still running after
// STARWAKE_TEST_FILE_MINUTES (default 30) is killed, so the run fails with its name instead of hanging. The timer is in
// a worker thread, which still fires when the file's own thread is stuck in a loop or in garbage collection.
import { Worker } from 'node:worker_threads';
import { fileMinutes } from './test-queue-lib.mjs';

if (process.env.NODE_TEST_CONTEXT) { // a test file's process, not the runner's
  new Worker("const { workerData } = require('node:worker_threads'); setTimeout(() => process.kill(process.pid, 'SIGKILL'), workerData);",
    { eval: true, execArgv: [], workerData: fileMinutes() * 60000 }).unref();
}
