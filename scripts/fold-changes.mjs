// Folds changelog fragments (changes/*.md, see changes/README.md) into CHANGELOG.md: each fragment's text goes right
// under "## [Unreleased]", oldest fragment first, and the fragment is deleted. The existing entries are not touched.
// Run when cutting a release (or whenever the owner wants the changelog current).
//
//   node scripts/fold-changes.mjs [--dry]
import { readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';

const dry = process.argv.includes('--dry');
const files = readdirSync('changes')
  .filter((f) => f.endsWith('.md') && f !== 'README.md')
  .sort((a, b) => statSync(`changes/${a}`).mtimeMs - statSync(`changes/${b}`).mtimeMs || a.localeCompare(b));
if (!files.length) { console.log('No fragments.'); process.exit(0); }
for (const f of files) {
  const bad = readFileSync(`changes/${f}`, 'utf8').match(/^### (?!(Added|Changed|Fixed|Removed)\b).*/m);
  if (bad) throw new Error(`changes/${f}: unknown heading "${bad[0]}" (use Added, Changed, Fixed or Removed)`);
}
const log = readFileSync('CHANGELOG.md', 'utf8');
const at = log.indexOf('## [Unreleased]');
if (at < 0) throw new Error('CHANGELOG.md has no "## [Unreleased]" section');
const bodyAt = log.indexOf('\n', at) + 1;
const added = files.map((f) => readFileSync(`changes/${f}`, 'utf8').trim()).join('\n\n');
const out = `${log.slice(0, bodyAt)}\n${added}\n${log.slice(bodyAt)}`;
if (dry) { console.log(out.slice(0, bodyAt + added.length + 200)); process.exit(0); }
writeFileSync('CHANGELOG.md', out);
for (const f of files) unlinkSync(`changes/${f}`);
console.log(`Folded ${files.length} fragment(s) into CHANGELOG.md.`);
