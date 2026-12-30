// The check for drawing mistakes (scripts/studio/check.js) and for a model too dark to read (scripts/studio/tones.mjs),
// over the game's kit models or a mockup's:
//
//   node tests/tools/modelcheck.mjs [name ...] [--from <module.js>] [--no-tones] [--pictures <dir>]
//
// `name`: only the models whose name starts so. `--from`: a module that exports `MODELS` (check.js says what a model
// is), for a mockup; without it, every model the game draws with the ship kit (scripts/studio/kitmodels.js).
// How light a model reads is measured by the rule the warship designs state, of every model with paint of its own; the
// smaller ships were never asked it, so theirs is a figure to weigh, not a fault. `--no-tones`: the geometry only, with no browser. `--pictures`: a picture of each fault, a sheet a model.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { findChrome } from '../../scripts/shot-lib.mjs';
import { checkModel, report } from '../../scripts/studio/check.js';
import { pictures } from '../../scripts/studio/picture.js';
import { toneLine, tones } from '../../scripts/studio/tones.mjs';

const args = process.argv.slice(2), names = [];
let from = resolve(import.meta.dirname, '../../scripts/studio/kitmodels.js'), dir = null, tone = true;
while (args.length) {
  const a = args.shift();
  if (a === '--from') from = resolve(args.shift());
  else if (a === '--pictures') dir = resolve(args.shift());
  else if (a === '--no-tones') tone = false;
  else if (a.startsWith('--')) throw new Error('usage: node tests/tools/modelcheck.mjs [name ...] [--from <module.js>] [--no-tones] [--pictures <dir>]');
  else names.push(a);
}
const { MODELS } = await import(pathToFileURL(from).href);
const models = MODELS.filter((m) => m.draw || m.pieces || m.warship || m.walker || m.soup || m.stood).filter((m) => !names.length || names.some((n) => m.name.startsWith(n)));
if (!models.length) throw new Error(`no model is named so: ${names.join(', ')}`);

const results = models.map((model) => { const result = checkModel(model); console.log(report(result)); return result; });
console.log(`\n${results.filter((r) => r.findings.length).length} of ${results.length} models have something to look at, ${results.reduce((n, r) => n + r.findings.length, 0)} findings`);
if (dir) {
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath: findChrome() }), page = await browser.newPage();
  for (const r of results.filter((r) => r.findings.length)) {
    await pictures(page, r.findings.slice(0, 8).map((f) => ({ title: r.name, words: f.says, shot: f.picture() })), join(dir, `${r.name.replaceAll(' ', '-')}.png`));
  }
  await browser.close();
  console.log(`pictures in ${dir}`);
}
if (tone) {
  // Only what says what it is painted: how the game builds it, or paints of its own.
  const painted = models.filter((m) => m.show || m.warship || m.palette || m.paints);
  console.log('');
  const got = painted.length ? await tones(from, painted) : [];
  for (const t of got) console.log(toneLine(t));
  console.log(`\n${got.filter((t) => t.dim.length).length} of ${got.length} too dark${painted.length < models.length ? `; ${models.length - painted.length} not measured, having no paint of their own (a mockup says \`palette\`)` : ''}`);
}
