// A picture or film put in the designs folder beside the repository, under a plain name, with its row in that folder's
// README added or changed.
//
//   node scripts/file-design.mjs <file> --in "<folder>" --name "<name>" --row "<what it is>" --state "<sent, chosen, built>"
//     [--designs <dir>] [--replace]
//
// The file goes to `<designs>/<folder>/<name>.<its ending>`; one there already is never written over without
// `--replace`. A row of the same folder and the same words has its state changed; else the row is added at the end of
// its folder's. `--designs`: the folder, `../StarWake Designs` beside the main checkout unless said.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const cells = (line) => line.split('|').slice(1, -1).map((c) => c.trim());

/** The README with the row of `what` in `folder` at `state`, dated `today`. */
export function withRow(readme, folder, what, state, today = new Date()) {
  const lines = readme.split('\n'), top = folder.split('/')[0];
  const rule = lines.findIndex((l) => /^\|[-| :]+\|$/.test(l));
  if (rule < 0) throw new Error('the README has no table');
  const row = (name) => `| ${name}${name ? ' ' : ''}| ${what} | ${state} |`;
  let at = '', end = rule + 1, last = -1, found = -1;
  for (; lines[end]?.startsWith('|'); end++) {
    const [name, words] = cells(lines[end]);
    at = name || at;
    if (at !== top) continue;
    last = end;
    if (words === what) found = end;
  }
  if (found >= 0) lines[found] = row(cells(lines[found])[0]);
  else if (last >= 0) lines.splice(last + 1, 0, row(''));
  else lines.splice(end, 0, row(top));
  return lines.join('\n').replace(/Last updated: [^.\n]+\./, `Last updated: ${today.getDate()} ${MONTHS[today.getMonth()]} ${today.getFullYear()}.`);
}

/** See the header; returns where the file went. */
export function fileDesign({ file, designs, folder, name, row, state, replace = false }) {
  for (const [key, value] of Object.entries({ file, folder, name, row, state })) if (!value) throw new Error(`no ${key} given`);
  if ([row, state].some((v) => /[|\n]/.test(v))) throw new Error('a row holds no | and is one line');
  const to = resolve(designs, folder, `${name}${extname(file)}`);
  if (relative(resolve(designs), to).startsWith('..') || /[/\\]/.test(name)) throw new Error('the folder and name must stay inside the designs folder');
  if (existsSync(to) && !replace) throw new Error(`${to} is already there (--replace writes over it)`);
  // The README first: one that cannot take the row leaves nothing copied.
  const readme = join(designs, 'README.md'), text = withRow(readFileSync(readme, 'utf8'), folder, row, state);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(file, to);
  writeFileSync(readme, text);
  return to;
}

/** `../StarWake Designs` beside the main checkout, from this one or a worktree of it. */
function beside() {
  const here = dirname(fileURLToPath(import.meta.url));
  const common = execFileSync('git', ['-C', here, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  return resolve(common, '../..', 'StarWake Designs');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), file = args[0]?.startsWith('--') ? undefined : args.shift(), o = {};
  while (args.length) {
    const flag = args.shift().slice(2);
    if (!['in', 'name', 'row', 'state', 'designs', 'replace'].includes(flag)) throw new Error(`no option --${flag}`);
    o[flag] = flag === 'replace' ? true : args.shift();
  }
  console.log(fileDesign({ file, designs: o.designs ?? beside(), folder: o.in, name: o.name, row: o.row, state: o.state, replace: o.replace }));
}
