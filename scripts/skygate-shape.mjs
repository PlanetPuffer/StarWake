// node scripts/skygate-shape.mjs: traces the broken Gate, as the game draws it at the end of the story's last sector, into
// src/gen/skygateshape.js: the mask the sky paints once the story is won (src/render/skygate.js). Run it after the Gate is redrawn.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const said = execFileSync(process.execPath, [join(root, 'scripts/shot.mjs'), 'gate-shape', '--gpu', '--seed', '1'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 24 });
const [, wide, high, runs] = said.match(/MASK (\d+) (\d+) ([0-9a-z.]+)/) ?? [];
if (!runs) throw new Error(`no mask:\n${said.slice(-800)}`);
writeFileSync(join(root, 'src/gen/skygateshape.js'), `// Traced by scripts/skygate-shape.mjs from the game's own model: never edit by hand. The broken Gate as the sky shows it (skygate.js):
// \`runs\` are the lengths, in base 36, of its empty and filled stretches by turns, the rows one after another from the top.
export const SKY_GATE_MASK = Object.freeze({
  wide: ${wide}, high: ${high},
  runs: '${runs}',
});
`);
console.log(`src/gen/skygateshape.js: ${wide} by ${high}, ${(runs.length / 1024).toFixed(1)}k`);
