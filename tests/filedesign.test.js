// scripts/file-design.mjs: a picture or film copied into a designs folder, never over one unasked, and its row in the
// folder's README added or changed. All in a folder of the test's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileDesign, withRow } from '../scripts/file-design.mjs';

const README = `# Designs

Last updated: 1 January 2026.

| Folder | What | Where it stands |
|---|---|---|
| 1 Ships | A swallow | chosen |
| | A blade | sent |
| 2 Enemies | Fighters | built |

After the table.
`;
const DATE = new Date(2026, 11, 26);

test('a new row goes at the end of its folder, a row of the same words is changed, a new folder goes last', () => {
  const added = withRow(README, '1 Ships', 'A dart', 'sent', DATE);
  assert.ok(added.includes('| | A blade | sent |\n| | A dart | sent |\n| 2 Enemies |'), added);
  assert.ok(added.includes('Last updated: 26 December 2026.'));
  const changed = withRow(README, '1 Ships', 'A swallow', 'built', DATE);
  assert.ok(changed.includes('| 1 Ships | A swallow | built |\n| | A blade |'), changed);
  assert.equal(changed.split('\n').length, README.split('\n').length);
  assert.ok(withRow(README, '3 Home', 'A tank', 'sent', DATE).includes('| 2 Enemies | Fighters | built |\n| 3 Home | A tank | sent |\n\nAfter'));
});

test('the file is copied under its name, and not over one there unless asked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'designs-'));
  try {
    writeFileSync(join(dir, 'README.md'), README);
    writeFileSync(join(dir, 'shot.jpg'), 'one');
    const put = (more) => fileDesign({ file: join(dir, 'shot.jpg'), designs: dir, folder: '9 Home', name: 'Tank', row: 'A tank', state: 'sent', ...more });
    assert.equal(put(), join(dir, '9 Home', 'Tank.jpg'));
    writeFileSync(join(dir, 'shot.jpg'), 'two');
    assert.throws(() => put(), /already there/);
    assert.equal(readFileSync(join(dir, '9 Home', 'Tank.jpg'), 'utf8'), 'one');
    put({ replace: true, state: 'chosen' });
    assert.equal(readFileSync(join(dir, '9 Home', 'Tank.jpg'), 'utf8'), 'two');
    assert.equal(readFileSync(join(dir, 'README.md'), 'utf8').match(/A tank/g).length, 1);
    assert.throws(() => put({ folder: '../out' }), /inside/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
