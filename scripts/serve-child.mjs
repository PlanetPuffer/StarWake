// serve.mjs as a child of a script or a test (`shot`, tests/saveserver.test.js).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const serve = fileURLToPath(new URL('../serve.mjs', import.meta.url));

/**
 * Starts serve.mjs on `port` (0: whichever the system gives, so two started at once never clash, and never one of the
 * owner's, which lie below the range it gives from) with `env` over this process's. Resolves `{ child, port }`, the
 * port read from what it says once listening; the caller ends `child`.
 */
export function startServe({ port = 0, env = {} } = {}) {
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, [serve], { env: { ...process.env, ...env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
    const timer = setTimeout(() => { child.kill(); fail(new Error('the server did not start in 10 s')); }, 10000);
    child.once('error', fail);
    child.once('exit', (code) => { clearTimeout(timer); fail(new Error(`the server exited with ${code}`)); });
    let said = '';
    child.stdout.on('data', (d) => {
      said += d;
      const on = /Starwake on \S+:(\d+)\n/.exec(said);
      if (on) { clearTimeout(timer); ok({ child, port: Number(on[1]) }); }
    });
  });
}
