// The pure parts of scripts/check-pr.mjs (scripts/check-pr-lib.mjs): areas, attribution, band and perf limit changes,
// which tests relate to a changed file, the PR's own "Not checked" and the report's length.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAX_LINES, areas, attribution, bandsRange, limitChanges, movedLimits, named, notChecked, parseDiff, privateLines, relatedTests, report, runTest, runWithin, timesCarried, unpushed, bearing, changedExports, changedKeys, namingTests, passedOver, clashes, slowRun, laysOutSurface, surfaceTests, kitTests, alwaysRun, walkerTests, exportsOf, readChanged } from '../scripts/check-pr-lib.mjs';

test('files are summed by area', () => {
  const got = areas([{ path: 'src/sim/a.js', add: 3, del: 1 }, { path: 'src/sim/b.js', add: 10, del: 0 }, { path: 'CLAUDE.md', add: 1, del: 1 }]);
  assert.deepEqual(got, ['src/sim: 2 files +13 -1 (b.js +10 -0, a.js +3 -1)', '(root): 1 file +1 -1 (CLAUDE.md +1 -1)']);
});

test('attribution lines are found in commits and the body', () => {
  assert.deepEqual(attribution([['commit abc1234', 'Fix\n\nCo-Authored-By: X <x@y>'], ['PR body', 'text\nGenerated with a tool\nmore']]),
    ['commit abc1234: Co-Authored-By: X <x@y>', 'PR body: Generated with a tool']);
  assert.deepEqual(attribution([['PR body', 'plain']]), []);
});

const diff = (file, from, to, ...lines) => [`diff --git a/${file} b/${file}`, `--- a/${file}`, `+++ b/${file}`, `@@ -${from} +${to} @@`, ...lines].join('\n');

test('every changed line of curvekit, a curve test or squadbands is shown, comments aside, BANDS first', () => {
  const kit = 'const A = 1;\nexport const BANDS = Object.freeze({\n  step: 1.2,\n});\nconst ACE = 2;';
  assert.deepEqual(bandsRange(kit), [2, 4]);
  const changes = parseDiff([diff('tests/curve.test.js', '9', '9', '-  within(0.9);', '+  within(0.8);'), diff('tests/squadbands.js', '1', '1', '-// old', '+// new'),
    diff('tests/curvekit.js', '198', '198', '+export const BOSSLESS_OVER = 1.4;'), diff('tests/curvekit.js', '3', '3', '+  step: 1.3,')].join('\n'));
  assert.deepEqual(limitChanges(changes, { old: [2, 4], new: [2, 4] }), ['tests/curve.test.js 2, tests/curvekit.js 2',
    'BANDS tests/curvekit.js +  step: 1.3,', 'tests/curve.test.js -  within(0.9);', 'tests/curve.test.js +  within(0.8);', 'tests/curvekit.js +export const BOSSLESS_OVER = 1.4;']);
});

test('a perf limit is a constant in capitals or an assertion of a timing file', () => {
  const changes = parseDiff(diff('tests/fleetperf.test.js', '1,3', '1,3', '-const ADDED_SHARE = 0.2;', '+const ADDED_SHARE = 0.4;', '+  const t = time();', '+  assert.ok(t < 9);'));
  assert.deepEqual(limitChanges(changes), ['tests/fleetperf.test.js 3', 'tests/fleetperf.test.js -const ADDED_SHARE = 0.2;', 'tests/fleetperf.test.js +const ADDED_SHARE = 0.4;', 'tests/fleetperf.test.js +  assert.ok(t < 9);']);
  assert.deepEqual(limitChanges(parseDiff(diff('tests/aim.test.js', '1', '1', '+assert.ok(1);'))), []);
});

test('related tests: every quick importer of a changed source, the short ones first, then the changed, then the nearest; the slow ones named', () => {
  const ai = "import { x } from '../src/sim/ai.js';";
  const tests = {
    'tests/a.test.js': `${ai}\nimport '../src/sim/other.js';`, 'tests/b.test.js': "const m = await import('../src/sim/rare.js');", 'tests/c.test.js': "import '../src/sim/other.js';",
    'tests/short.test.js': ai, 'tests/untimed.test.js': ai, 'tests/new.test.js': '', 'tests/long.test.js': ai, 'tests/parts.test.js': ai, 'tests/changed.test.js': ai, 'tests/curve.test.js': ai, 'tests/aiperf.test.js': ai,
  };
  const times = { 'tests/a.test.js': 20, 'tests/b.test.js': 40, 'tests/short.test.js': 2, 'tests/long.test.js': 41, 'tests/parts.test.js': [[0, 30], [3, 20]], 'tests/changed.test.js': 90, 'tests/curve.test.js': 1, 'tests/aiperf.test.js': 1 };
  assert.deepEqual(relatedTests(tests, ['src/sim/ai.js', 'src/sim/rare.js'], ['tests/new.test.js', 'tests/changed.test.js'], times), {
    run: ['tests/short.test.js', 'tests/new.test.js', 'tests/b.test.js', 'tests/a.test.js', 'tests/untimed.test.js'],
    slow: ['tests/aiperf.test.js', 'tests/curve.test.js', 'tests/changed.test.js', 'tests/long.test.js', 'tests/parts.test.js'],
  });
});

test('the related tests run side by side, and none is begun once the time is up', async () => {
  let at = 0, most = 0, clock = 0;
  const run = async (f) => { most = Math.max(most, ++at); await null; clock += 1; at--; return f; };
  assert.deepEqual(await runWithin(['a', 'b', 'c', 'd', 'e', 'f', 'g'], run, { slots: 3, until: 4, now: () => clock }), { results: ['a', 'b', 'c', 'd', 'e', 'f'], left: ['g'] });
  assert.equal(most, 3);
});

test('a related test that fails is named, and one that runs on is stopped, in a checkout reached by a link too', { skip: process.platform === 'win32' && 'links' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'starwake-checkpr-')), tree = join(dir, 'link');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'real'));
  symlinkSync(join(dir, 'real'), tree);
  writeFileSync(join(tree, 'bad.test.js'), "require('node:test')('fine', () => {}); require('node:test')('broken', () => { throw new Error('no'); });");
  writeFileSync(join(tree, 'long.test.js'), "require('node:test')('for ever', () => new Promise((ok) => setTimeout(ok, 20000)));");
  const [bad, long] = await Promise.all([runTest(tree, 'bad.test.js', 20), runTest(tree, 'long.test.js', 2)]);
  assert.deepEqual([bad.counts.pass, bad.counts.fail, bad.failures.map((f) => f.name)], [1, 1, ['broken']]);
  assert.deepEqual(long, { file: 'long.test.js', stopped: true });
});

test('the tests left are named in at most three lines, and how many more', () => {
  const files = (n) => Array.from({ length: n }, (_, i) => `tests/quitelongname${i}.test.js`);
  assert.deepEqual(named('not run', []), []);
  assert.deepEqual(named('not run', files(2)), ['not run: 2: quitelongname0 quitelongname1']);
  const lines = named('not run', files(90)), shown = lines.join(' ').match(/quitelongname/g).length;
  assert.equal(lines.length, 3);
  assert.ok(lines.every((l) => l.length <= 198), 'none is cut by the report');
  assert.match(lines[2], new RegExp(` and ${90 - shown} more$`));
});

test('the times of the tests are refreshed by a PR of their own, and carried by no other', () => {
  const times = 'scripts/test-times.json';
  assert.deepEqual(timesCarried([times, 'src/sim/ai.js']), ['TAKE IT OUT: scripts/test-times.json is refreshed by a PR of its own (git checkout origin/main -- scripts/test-times.json)']);
  for (const other of ['tests/a.test.js', 'scripts/land.sh', 'bench/step.mjs']) assert.equal(timesCarried([times, other]).length, 1, other);
  assert.deepEqual([timesCarried([times]), timesCarried([times, 'docs/tools.md']), timesCarried(['src/sim/ai.js'])], [[], [], []]);
});

test('the PR\'s "Not checked" is its section, or else its lines that say so', () => {
  assert.deepEqual(notChecked('## Checks\n- ok\n\n## Not checked\n\n- the look\n- the feel\n\n## Semver\nminor'), ['- the look', '- the feel']);
  assert.deepEqual(notChecked('- Full suite passed.\n- Not seen: the dodge in motion.\n'), ['- Not seen: the dodge in motion.']);
  assert.deepEqual(notChecked('Not checked:\n\n- the look\n- the feel\n\nVersion: minor'), ['- the look', '- the feel']);
  assert.deepEqual(notChecked('**Checked**: x. Not tried: Safari.'), ['**Checked**: x. Not tried: Safari.']);
  assert.deepEqual(notChecked('all fine'), []);
});

test('the report is at most forty lines and each section says what it cut', () => {
  const many = (n, s) => Array.from({ length: n }, (_, i) => `${s} ${i}`);
  const out = report({ head: many(3, 'head'), sections: [['files', many(30, 'area')], ['bands', many(60, 'band')], ['related', many(20, 'r')], ['not checked', many(20, 'n')], ['authors', ['me']]] });
  assert.ok(out.length <= MAX_LINES, `${out.length} lines`);
  assert.ok(out.some((l) => /more/.test(l)));
  assert.ok(out.includes('authors: me'));
  const kept = report({ head: ['h'], sections: [['bands', many(20, 'band'), true], ['files', many(30, 'area')], ['r', many(30, 'r')]] });
  assert.ok(kept.includes('  band 19'), 'a kept section is cut after the others');
});

test('lines added that must not be public are found, whatever the name in them', () => {
  const home = ['', 'Users', 'someone', 'work'].join('/'), mail = ['some.one', 'firm.co.uk'].join('@'), windows = ['C:', 'Users', 'a.b', 'Desktop'].join('\\');
  const lines = [`+see ${home}`, `+mail ${mail}`, `+${windows}`, `+out to ${['', 'private', 'tmp', 'x'].join('/')}`,
    '+npm i three@0.170.0 and @types/node icon@2x.png', '+/Users/<name>/ is a placeholder', `-was ${home}`];
  const got = privateLines(parseDiff(diff('docs/a.md', '1', '1,6', ...lines)));
  assert.deepEqual(got.map((l) => l.split(':').slice(0, 2).join(':')), ['docs/a.md:1', 'docs/a.md:2', 'docs/a.md:3', 'docs/a.md:4']);
});

test('a changed test whose numbers against a limit moved is named', () => {
  const moved = diff('tests/a.test.js', '3,2', '3,2', '-  assert.ok(ms < 4, `took ${ms}`);', '-const MOST = 12;', '+  assert.ok(ms < 9, `took ${ms}`);', '+const MOST = 12;');
  const other = diff('tests/b.test.js', '3', '3', '-  const at = place(4);', '+  const at = place(5);');
  const reworded = diff('tests/c.test.js', '3', '3', '-  assert.equal(n, 2);', '+  assert.equal(count, 2);');
  assert.deepEqual(movedLimits(parseDiff([moved, other, reworded].join('\n'))), ['tests/a.test.js: assert.ok(ms < 4, `took ${ms}`); -> assert.ok(ms < 9, `took ${ms}`);']);
});

test("commits in the branch's worktree that the PR's head has not are said", (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'starwake-unpushed-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'work');
  git('commit', '-qm', 'first', '--allow-empty');
  const head = git('rev-parse', 'HEAD');
  assert.deepEqual(unpushed(git, 'work', head), []);
  git('commit', '-qm', 'second', '--allow-empty');
  assert.deepEqual(unpushed(git, 'work', head), ["NOT PUSHED: the worktree of work is 1 commit ahead of the PR's head"]);
  assert.deepEqual(unpushed(git, 'gone', head), []);
});

test('the exported names a change touches: a table that grew, a name that is gone, a function edited; comments aside', () => {
  const base = { 'src/a.js': 'export const RADIUS = {\n  a: 1,\n};\nexport const GONE = 2;\n// said\nexport function f() {\n  return 1;\n}\nfunction own() {}\nexport const SAME = 3;' };
  const head = { 'src/a.js': 'export const RADIUS = {\n  a: 1,\n  b: 2,\n};\n// said again\nexport function f() {\n  return 2;\n}\nfunction own() { return 0; }\nexport const SAME = 3;' };
  const changes = [{ file: 'src/a.js', sign: '+', line: 3, text: '  b: 2,' }, { file: 'src/a.js', sign: '-', line: 4, text: 'export const GONE = 2;' },
    { file: 'src/a.js', sign: '+', line: 5, text: '// said again' }, { file: 'src/a.js', sign: '+', line: 7, text: '  return 2;' },
    { file: 'src/a.js', sign: '+', line: 9, text: 'function own() { return 0; }' }];
  assert.deepEqual(changedExports(base, head, changes).map((n) => `${n.name} ${n.gone} ${n.table}`),
    ['RADIUS false true', 'GONE true false', 'f false false']);
});

test('a table frozen through a helper is a table too, and a call of another kind is not', () => {
  const found = exportsOf(['export const A = deepFreeze({', '});', 'export const B = freezeRows({', '});', 'export const C = Object.freeze([', ']);', 'export const D = make({', '});'].join('\n'));
  assert.deepEqual([...found].map(([name, d]) => `${name} ${d.table}`), ['A true', 'B true', 'C true', 'D false']);
});

test('the longer tests a change bears on: a name gone first, then a walked table, then the rarer name; quick and run ones left out', () => {
  const from = (names) => `import { ${names} } from '../src/a.js';\n`;
  const sources = {
    'tests/plain.test.js': from('f'), 'tests/walk.test.js': `${from('RADIUS as R')}Object.entries(R);`,
    'tests/gone.test.js': from('GONE'), 'tests/index.test.js': `${from('RADIUS')}RADIUS.a;`,
    'tests/quick.test.js': from('GONE'), 'tests/ran.test.js': from('GONE'), 'tests/star.test.js': "import * as a from '../src/a.js';\na.f();",
    'tests/other.test.js': "import { f } from '../src/b.js';", 'tests/shortbands.test.js': from('f'), // (a band: never in the quick step, however short)
  };
  const names = [{ file: 'src/a.js', name: 'RADIUS', table: true }, { file: 'src/a.js', name: 'GONE', gone: true }, { file: 'src/a.js', name: 'f' }];
  const got = bearing(sources, names, { 'tests/quick.test.js': 1, 'tests/plain.test.js': 50, 'tests/shortbands.test.js': 1 }, ['tests/ran.test.js']);
  assert.deepEqual(got.map((t) => `${t.file.slice(6, -8)}: ${t.why}`),
    ['gone: GONE (gone)', 'walk: RADIUS (walked)', 'index: RADIUS', 'plain: f', 'shortbands: f', 'star: f']);
});

test('--slow runs the named files on GitHub only for the pushed head, and says what failed', () => {
  const ran = [];
  const run = (stdout, status) => (cmd, args) => {
    ran.push(args);
    return args.includes('ls-remote') ? { stdout: 'abc\trefs/heads/b\n' } : { stdout, status };
  };
  assert.match(slowRun('.', 'b', 'def', ['tests/x.test.js'], run('', 0))[0], /not the PR's head/);
  assert.match(slowRun('.', 'b', 'abc', Array(13).fill('tests/x.test.js'), run('', 1))[0], /13 files.*nothing run.*test:queue -- --remote/);
  assert.ok(ran.every((args) => args.includes('ls-remote')), 'neither ran a file');
  const got = slowRun('.', 'b', 'abc', ['tests/x.test.js'], run('✔ fine (1ms)\n  ✖ it breaks (3.5ms)\n✖ failing tests:\n✖ it breaks (3.5ms)\n', 1));
  assert.match(got[0], /^on GitHub: FAILED \(exit 1\)/);
  assert.deepEqual(ran.at(-1).slice(-4), ['--branch', 'b', '--', 'tests/x.test.js']);
  assert.deepEqual(got.slice(1), ['FAIL it breaks']);
});

test('the open PRs a PR conflicts with are named with their files, but not for what main has against either', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'starwake-clashes-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = (branch, files, from = 'main') => {
    if (branch !== 'main') git('checkout', '-q', '-B', branch, from);
    for (const [name, text] of Object.entries(files)) writeFileSync(join(repo, name), `${text}\n`);
    git('add', '-A');
    git('commit', '-qm', branch);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '-b', 'main');
  const start = commit('main', { a: 'a', b: 'b', c: 'c' });
  const head = commit('mine', { a: 'mine', b: 'mine', c: 'mine' }, start);
  const same = commit('same', { a: 'theirs', b: 'theirs' }, start), apart = commit('apart', { d: 'd' }, start), third = commit('third', { c: 'third' }, start);
  const others = [{ number: 2, head: same }, { number: 3, head: apart }, { number: 4, head: third }];
  assert.equal(clashes(git, 'main', head, others), 'clashes with open PRs: #2 (a, b), #4 (c)');
  assert.equal(clashes(git, 'main', head, [others[1]]), 'clashes with open PRs: none');
  const many = Array.from({ length: 12 }, (_, i) => ({ number: 100 + i, head: same })), line = clashes(git, 'main', head, many);
  assert.deepEqual(report({ head: [line], sections: [] }), [line], 'every PR, however long the line');
  git('checkout', '-q', 'main');
  commit('main', { c: 'moved' }); // now this PR and the third conflict with main in c
  assert.equal(clashes(git, 'main', head, others), 'clashes with open PRs: #2 (a, b)');
  commit('main', { a: 'moved' }); // and this one in a too
  assert.equal(clashes(git, 'main', head, others), 'clashes with open PRs: #2 (b)');
});

test('a surface is laid out anew by a plan, the ground, its sites, or a line of world.js that places something there', () => {
  const lays = (file, text = 'x = 1;') => laysOutSurface([{ file, sign: '+', line: 1, text }]);
  for (const f of ['src/gen/airfieldplan.js', 'src/gen/diverplan.js', 'src/gen/terrain.js', 'src/gen/sites.js']) assert.equal(lays(f), true, f);
  assert.equal(lays('src/sim/world.js', '  const plan = planAirfield(terrain, seed);'), true);
  assert.equal(lays('src/sim/world.js', '  for (const s of sites) keepOff(s);'), true);
  for (const line of ['planConvoyDistricts(t, seed)', 'createBaseTerrain()', 'clearings.push(...districtClear(d))']) assert.equal(lays('src/sim/world.js', line), true, line);
  assert.equal(lays('src/sim/world.js', '  player.hull -= damage;'), false);
  assert.equal(lays('src/sim/world.js', '  // what planSites leaves'), false);
  assert.equal(lays('src/sim/ai.js', '  planSites(a);'), false);
  assert.equal(lays('src/gen/palettes.js'), false);
});

test('a test makes a surface by its own words or through a helper, however many calls down, and by no helper that only has one elsewhere', () => {
  const sources = {
    'tests/kit.js': "const over = (seed) => createSim({ seed, surface: { biome: 'ice' } });\nexport const fight = (seed) => over(seed);\nexport const belt = () => createSim({ seed: 1 });\n",
    'tests/kit2.js': "import { fight } from './kit.js';\nexport function twice() { return [fight(1), fight(2)]; }\n",
    'tests/own.test.js': "const t = createTerrain(planSurface(1, 'rocky'));\n",
    'tests/short.test.js': 'createSim({ seed, surface, sector });\n',
    'tests/show.test.js': "stageShow({ id: 'walkercore' });\n",
    'tests/down.test.js': "createSim({ sector: { planet: true, stage: 'space' } });\n",
    'tests/kit.test.js': "import { fight } from './kit.js';\nfight(3);\n",
    'tests/deep.test.js': "import { twice } from './kit2.js';\ntwice();\n",
    'tests/all.test.js': "import * as kit from './kit.js';\nkit.fight(1);\n",
    'tests/belt.test.js': "import { belt } from './kit.js';\nbelt();\n",
    'tests/said.test.js': "// on a surface: { nothing }\nassert.equal(pay({ surface: sim.bonus }), 1);\nopenStructures(surface, 'silo');\n",
  };
  assert.deepEqual(surfaceTests(sources), ['all', 'deep', 'down', 'kit', 'own', 'short', 'show'].map((n) => `tests/${n}.test.js`));
});

test('a change to the ship kit runs the tests that have every kit ship drawn, however long they take and first', () => {
  const kit = ['tests/kitgame.test.js', 'tests/kitgpu.test.js'];
  assert.deepEqual(['src/gen/shipkit/parts.js', 'src/gen/shipkit/deep/x.js', 'src/render/kitship.js'].map((f) => kitTests(['a.js', f])), [kit, kit, kit]);
  assert.deepEqual(kitTests(['src/gen/shipplan.js', 'src/render/actors.js']), []);
  const got = relatedTests({ 'tests/near.test.js': "import '../src/render/kitship.js';", 'tests/kitgame.test.js': '', 'tests/kitgpu.test.js': '' }, ['src/render/kitship.js'], [],
    { 'tests/near.test.js': 1, 'tests/kitgame.test.js': 50, 'tests/kitgpu.test.js': 13 }, [], kit);
  assert.deepEqual(got, { run: [...kit, 'tests/near.test.js'], slow: [] });
});

test('a changed or added test runs the suite’s sharing test, a changed renderer the shader one', () => {
  const run = (file) => alwaysRun([file], () => '').filter((f) => /cilib|shadernan/.test(f));
  assert.deepEqual(['tests/new.test.js', 'tests/kit.js', 'tests/tools/a.mjs'].map(run), Array(3).fill(['tests/cilib.test.js']));
  assert.deepEqual(['src/render/a.js', 'src/render/deep/b.js'].map(run), Array(2).fill(['tests/shadernan.test.js']));
  assert.deepEqual(['src/sim/a.js', 'docs/a.md', 'scripts/a.mjs'].map(run), Array(3).fill([]));
});

test('the import and run tests are run for any change, the kit’s with them for the kit', () => {
  const none = () => '';
  assert.deepEqual(alwaysRun(['docs/a.md'], none), ['tests/imports.test.js', 'tests/run.test.js']);
  assert.deepEqual(alwaysRun(['src/render/kitship.js'], none), ['tests/imports.test.js', 'tests/run.test.js', 'tests/kitgame.test.js', 'tests/kitgpu.test.js', 'tests/shadernan.test.js']);
});

test('a change to what buildView calls, or to what that draws with, runs the warm-up test (#689)', () => {
  const sources = {
    'src/render/view.js': [
      "import { rocks } from './rocks.js';",
      "import { shapes } from './shapes.js';",
      "import { plan } from '../gen/plan.js';",
      "import { REACH } from '../sim/world.js';",
      "import { elsewhere } from './elsewhere.js';",
      'function* space() { yield rocks(REACH); }',
      'export function* buildView() { yield* space(); plan(); [shapes].map((f) => f()); }',
      'export function other() { return elsewhere(); }',
    ].join('\n'),
    'src/render/rocks.js': "import { grain } from './grain.js';\nimport { dice } from '../core/dice.js';",
    'src/render/grain.js': '', 'src/render/shapes.js': '', 'src/render/elsewhere.js': '', 'src/gen/plan.js': '', 'src/sim/world.js': '',
  };
  const warm = (file) => alwaysRun([file], (path) => sources[path] ?? '').includes('tests/warmup.test.js');
  for (const file of ['view', 'rocks', 'grain', 'shapes'].map((n) => `src/render/${n}.js`).concat('src/gen/plan.js')) assert.equal(warm(file), true, file);
  for (const file of ['src/render/elsewhere.js', 'src/sim/world.js', 'src/core/dice.js', 'docs/a.md']) assert.equal(warm(file), false, file);
});

test('the quick tests that walk a changed table run before the nearer importers, past the time (#687)', () => {
  const from = (names, more) => `import { ${names} } from '../src/sim/ai.js';\n${more}`;
  const sources = {
    'tests/list.test.js': from('ROLES', 'for (const r of Object.keys(ROLES)) r;'), 'tests/long.test.js': from('ROLES', 'Object.keys(ROLES);'),
    'tests/row.test.js': from('ROLES', 'ROLES.a;'), 'tests/near.test.js': "import '../src/sim/near.js';", 'tests/call.test.js': from('f', 'f.map(1);'),
  };
  const names = [{ file: 'src/sim/ai.js', name: 'ROLES', table: true }, { file: 'src/sim/ai.js', name: 'f', table: false }];
  const times = { 'tests/list.test.js': 1, 'tests/long.test.js': 30, 'tests/row.test.js': 1, 'tests/near.test.js': 1, 'tests/call.test.js': 1 };
  const walked = walkerTests(sources, names, times);
  assert.deepEqual(walked, ['tests/list.test.js']);
  assert.equal(relatedTests(sources, ['src/sim/ai.js', 'src/sim/near.js'], [], times, [], walked).run[0], 'tests/list.test.js');
});

test('every test that makes a surface is run, before the others and past the time, the slow ones only named', async () => {
  const tests = { 'tests/near.test.js': "import '../src/gen/sites.js';", 'tests/ground.test.js': '', 'tests/long.test.js': '' };
  const times = { 'tests/near.test.js': 1, 'tests/ground.test.js': 20, 'tests/long.test.js': 500 };
  const got = relatedTests(tests, ['src/gen/sites.js'], [], times, ['tests/ground.test.js', 'tests/long.test.js']);
  assert.deepEqual(got, { run: ['tests/ground.test.js', 'tests/near.test.js'], slow: ['tests/long.test.js'] });
  let clock = 0;
  const ran = await runWithin(['a', 'b', 'c', 'd'], (f) => { clock += 1; return f; }, { slots: 1, until: 1, must: ['a', 'b', 'c'], now: () => clock });
  assert.deepEqual(ran, { results: ['a', 'b', 'c'], left: ['d'] });
});

test('the tests that name a boss, role or item the PR changes run first, a comparison before its own tests', () => {
  const boss = (organ, fort) => `export const BOSS_PHASES = Object.freeze({\n  organ: Object.freeze([${organ}]),\n  stormfort: Object.freeze([\n    ${fort},\n  ]),\n  maelstrom: 1,\n});\n`;
  const items = "export const ITEMS = {\n  'rail-gun': { damage: 2 },\n  pulse: { damage: 1 },\n};\n";
  const roles = "export const ROLE_STATS = {\n  drone: { hull: 1 },\n};\n";
  const at = (fort, rail) => (p) => ({ 'src/sim/boss.js': boss(1, fort), 'src/sim/arsenal.js': items.replace('2', rail), 'src/sim/ai.js': roles }[p] ?? '');
  const line = (file, sign, n, text) => ({ file, sign, line: n, text });
  assert.deepEqual(changedKeys(at(1, 2), at(2, 2), [line('src/sim/boss.js', '-', 4, '    1,'), line('src/sim/boss.js', '+', 4, '    2,')]), ['stormfort']);
  assert.deepEqual(changedKeys(at(1, 2), at(1, 3), [line('src/sim/arsenal.js', '+', 2, "  'rail-gun': { damage: 3 },")]), ['rail-gun']);
  assert.deepEqual(changedKeys(at(1, 2), at(1, 2), [line('src/sim/boss.js', '+', 3, '  // the organ'), line('src/sim/organfight.js', '+', 9, 'const x = 1;'),
    line('src/sim/stormcloud.js', '+', 1, 'calm: 1'), line('src/render/organview.js', '+', 1, 'x'), line('src/sim/droneship.js', '+', 1, 'x')]), ['organ'], 'by its own file of the sim, comments aside; a role only by its whole name');
  const sources = { 'tests/stormfort.test.js': "spawn('stormfort')", 'tests/stormfortfight.test.js': 'BOSS_PHASES.stormfort', 'tests/organfight.test.js': "['organ', 'stormfort']", 'tests/other.test.js': 'stormforts' };
  const naming = namingTests(sources, ['stormfort']);
  assert.deepEqual(naming, ['tests/organfight.test.js', 'tests/stormfort.test.js', 'tests/stormfortfight.test.js']);
  const near = { ...sources, 'tests/near.test.js': "import '../src/sim/boss.js';" }, times = { 'tests/near.test.js': 2, 'tests/organfight.test.js': 32, 'tests/stormfort.test.js': 90 };
  assert.deepEqual(relatedTests(near, ['src/sim/boss.js'], [], times, [], [], naming), {
    run: ['tests/organfight.test.js', 'tests/stormfortfight.test.js', 'tests/near.test.js'], slow: ['tests/stormfort.test.js'] });
  assert.deepEqual(relatedTests(near, ['src/sim/boss.js'], ['tests/near.test.js'], times, [], [], naming).run.slice(0, 2), ['tests/near.test.js', 'tests/organfight.test.js'], "the PR's own tests before them");
  assert.deepEqual(namingTests({ 'tests/word.test.js': 'the rival comes', 'tests/quoted.test.js': "spawn('rival')", 'tests/dot.test.js': 'ROLE_STATS.rival.hull', 'tests/row.test.js': '{ rival: 1 }' }, ['rival']),
    ['tests/dot.test.js', 'tests/quoted.test.js', 'tests/row.test.js'], 'named as a thing of the game, not as a word');
  const many = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`tests/m${i}.test.js`, "'carrier'"]));
  assert.deepEqual(namingTests({ ...many, 'tests/fort.test.js': "'stormfort'" }, ['carrier', 'stormfort']), ['tests/fort.test.js'], 'a name most tests use tells nothing');
  assert.deepEqual(passedOver({ ...many, 'tests/fort.test.js': "'stormfort'" }, ['carrier', 'stormfort']), ['carrier: named by 41 test files, too many to list'], 'and says so');
  assert.equal(named('compares', Array.from({ length: 90 }, (_, i) => `tests/quitelongname${i}.test.js`), 6).length, 6);
});

test('the tests that import what the PR changed, its body or a function of its file that it calls, run first: the rarer the name, then the quick (#730)', () => {
  const was = ['function odds(k) {', '  return k;', '}', 'export function cards(k) {', '  return [...odds(k)];', '}', 'export function deal(n) {', '  return n;', '}', 'export function idle(o) {', '  return o.odds(1);', '}'];
  const is = was.map((l) => (l === '  return k;' ? '  return k + 1;' : l === '  return n;' ? '  return n + 1;' : l));
  const changes = parseDiff(diff('src/sim/run.js', '2', '2', '-  return k;', '+  return k + 1;'))
    .concat(parseDiff(diff('src/sim/run.js', '8', '8', '-  return n;', '+  return n + 1;')));
  const read = (names) => `import { ${names} } from '../src/sim/run.js';`;
  const sources = {
    'tests/long.test.js': read('deal'), 'tests/called.test.js': read('cards'), 'tests/own.test.js': read('deal'), 'tests/also.test.js': read('deal'),
    'tests/rare.test.js': read('cards as c'), 'tests/method.test.js': read('idle'), 'tests/far.test.js': "import '../src/sim/run.js';",
  };
  const times = { 'tests/long.test.js': 30, 'tests/called.test.js': 2, 'tests/own.test.js': 5, 'tests/also.test.js': 6, 'tests/rare.test.js': 4, 'tests/method.test.js': 1, 'tests/far.test.js': 1 };
  // `cards` (two read it) calls the changed `odds`; `deal` (three) is changed itself; `o.odds()` is another's
  const got = readChanged(sources, { 'src/sim/run.js': was.join('\n') }, { 'src/sim/run.js': is.join('\n') }, changes, times);
  assert.deepEqual(got, ['tests/called.test.js', 'tests/rare.test.js', 'tests/own.test.js', 'tests/also.test.js', 'tests/long.test.js']);
  const all = relatedTests(sources, ['src/sim/run.js'], ['tests/far.test.js'], times, [], [], ['tests/method.test.js'], got);
  assert.deepEqual(all.run, ['tests/far.test.js', ...got, 'tests/method.test.js']);
});

test('the tests that read what changed may be begun for a while past the time', async () => {
  let clock = 0;
  const ran = await runWithin(['a', 'b', 'c', 'd', 'e'], (f) => { clock += 1; return f; }, { slots: 1, until: 2, over: { files: ['a', 'b', 'c', 'd'], ms: 1 }, now: () => clock });
  assert.deepEqual(ran, { results: ['a', 'b', 'c'], left: ['d', 'e'] });
});

test('a test that may not be begun any more does not hold back one that may', async () => {
  const ran = await runWithin(['changed', 'user'], (f) => f, { slots: 2, until: 0, over: { files: ['user'], ms: 5 }, now: () => 1 });
  assert.deepEqual(ran, { results: ['user'], left: ['changed'] });
});
