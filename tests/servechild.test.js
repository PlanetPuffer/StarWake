// scripts/serve-child.mjs: serve.mjs started for a script or a test, on a port the system gives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServe } from '../scripts/serve-child.mjs';
import { isOwnerPort } from '../scripts/shot-lib.mjs';

test('servers started at the same moment each get a port of their own, never an owner\'s', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sw-serve-'));
  const page = join(dir, 'page.html');
  writeFileSync(page, '<main>stand-in</main>');
  const env = { STARWAKE_SAVE_DIR: join(dir, 'saves'), STARWAKE_PAGE: page };
  const servers = await Promise.all([startServe({ env }), startServe({ env })]);
  try {
    assert.notEqual(servers[0].port, servers[1].port);
    for (const { port } of servers) {
      assert.ok(port > 0 && !isOwnerPort(port), `port ${port}`);
      assert.match(await (await fetch(`http://127.0.0.1:${port}/`)).text(), /stand-in/);
    }
    await assert.rejects(startServe({ env, port: servers[0].port }), /exited with/);
  } finally {
    for (const { child } of servers) child.kill();
    rmSync(dir, { recursive: true, force: true });
  }
});
