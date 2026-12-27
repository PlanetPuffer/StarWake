// A copy of the source, the tests and the scripts they import with some constants changed, for a tool's `--set` (fleetwar.mjs, basefight.mjs).
import { cpSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');

/** The folder of a copy with `sets`' constants of `src/sim` (`{ file: { NAME: value } }`) in it; whoever asked removes it. */
export function tuned(sets) {
  const at = mkdtempSync(join(tmpdir(), 'starwake-tuned-'));
  for (const dir of ['src', 'tests', 'scripts', 'package.json']) cpSync(join(root, dir), join(at, dir), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(at, 'node_modules'));
  for (const [file, values] of Object.entries(sets)) {
    const path = join(at, 'src/sim', file);
    let text = readFileSync(path, 'utf8');
    for (const [name, value] of Object.entries(values)) {
      const line = new RegExp(`^(export )?const ${name} = [^;]*;`, 'm');
      if (!line.test(text)) throw new Error(`no ${name} in ${file}`);
      text = text.replace(line, `$1const ${name} = ${JSON.stringify(value)};`);
    }
    writeFileSync(path, text);
  }
  return at;
}
