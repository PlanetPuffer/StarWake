// The parts of scripts/check-pr.mjs that tests/checkpr.test.js covers.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, posix } from 'node:path';
import { GUARDS, HEAP, QUICK_SECONDS, isPerf, isQuick, lengthOf, parseEvents } from './test-queue-lib.mjs';

export const MAX_LINES = 40;
const WIDTH = 200;

const areaOf = (path) => {
  const parts = path.split('/');
  if (parts.length === 1) return '(root)';
  return parts.slice(0, parts[0] === 'src' && parts.length > 2 ? 2 : 1).join('/');
};

/** One line an area of `files` (`{path, add, del}`), the biggest area first, its biggest files named. */
export function areas(files) {
  const by = new Map();
  for (const f of files) by.set(areaOf(f.path), [...(by.get(areaOf(f.path)) ?? []), f]);
  const size = (f) => f.add + f.del;
  const sum = (list, k) => list.reduce((n, f) => n + f[k], 0);
  return [...by].sort(([, a], [, b]) => sum(b, 'add') + sum(b, 'del') - sum(a, 'add') - sum(a, 'del')).map(([area, list]) => {
    const named = [...list].sort((a, b) => size(b) - size(a)).slice(0, 4).map((f) => `${basename(f.path)} +${f.add} -${f.del}`);
    return `${area}: ${list.length} file${list.length === 1 ? '' : 's'} +${sum(list, 'add')} -${sum(list, 'del')} (${named.join(', ')}${list.length > named.length ? ', ...' : ''})`;
  });
}

/** The attribution lines in `texts` (`[where, text]` pairs). */
export const attribution = (texts) => texts.flatMap(([where, text]) =>
  text.split('\n').filter((l) => /co-authored-by|generated with|claude-session:/i.test(l)).map((l) => `${where}: ${l.trim()}`));

/** The changed lines of a `git diff -U0`: `{file, sign, line, text}`, `line` in the old file for `-`, the new for `+`. */
export function parseDiff(diff) {
  const out = [];
  let file = null;
  let at = null;
  for (const l of diff.split('\n')) {
    const header = /^diff --git a\/.* b\/(.*)$/.exec(l);
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(l);
    if (header) {
      file = header[1];
      at = null;
    } else if (hunk) at = { '-': Number(hunk[1]), '+': Number(hunk[2]) };
    else if (at && (l[0] === '-' || l[0] === '+')) out.push({ file, sign: l[0], line: at[l[0]]++, text: l.slice(1) });
  }
  return out;
}

/** The first and last line of `export const BANDS = ...});` in `source`, or null. */
export function bandsRange(source) {
  const lines = source.split('\n');
  const from = lines.findIndex((l) => l.startsWith('export const BANDS'));
  if (from < 0) return null;
  const to = lines.findIndex((l, i) => i > from && l.startsWith('}'));
  return [from + 1, to < 0 ? lines.length : to + 1];
}

/**
 * The changed lines that may move a difficulty band or a performance limit: every line of tests/curve*.js (curvekit.js
 * among them) and tests/squadbands.js; in the timing tests, tests/benchkit.js and bench/, constants in capitals and
 * assertions. Comments and blanks are left out. First a line counting them by file, then the lines, those of curvekit's
 * BANDS block (`ranges`: `{old, new}` line ranges) ahead of the rest, so a cut report still shows them.
 */
export function limitChanges(changes, ranges = {}) {
  const limit = /\bassert\b|\bconst\s+[A-Z][A-Z0-9_]+\s*=/;
  const found = changes.filter(({ file, text }) => {
    if (/^\s*(\/\/|\/?\*|$)/.test(text)) return false;
    if (/^tests\/(curve[^/]*|squadbands)\.js$/.test(file)) return true;
    return (file === 'tests/benchkit.js' || file.startsWith('bench/') || (file.startsWith('tests/') && isPerf(file))) && limit.test(text);
  });
  if (!found.length) return [];
  const banded = ({ file, sign, line }) => {
    const range = sign === '-' ? ranges.old : ranges.new;
    return file === 'tests/curvekit.js' && !!range && line >= range[0] && line <= range[1];
  };
  const byFile = new Map();
  for (const { file } of found) byFile.set(file, (byFile.get(file) ?? 0) + 1);
  return [[...byFile].map(([file, n]) => `${file} ${n}`).join(', '),
    ...[...found.filter(banded), ...found.filter((c) => !banded(c))].map((c) => `${banded(c) ? 'BANDS ' : ''}${c.file} ${c.sign}${c.text}`)];
}

// What a public repository must not hold, by its shape alone: a home folder, a scratch or temporary folder, an email address.
const PRIVATE = [
  /(?:\/(?:Users|home)\/|\b[A-Za-z]:\\+Users\\+)[A-Za-z0-9._-]+/,
  /\/private\/(?:tmp|var\/folders)\/|\/tmp\/claude|AppData\\+Local\\+Temp/,
  /[\w.+-]+@(?!(?:[\w-]+\.)*(?:example|users\.noreply\.github)\.)(?:[\w-]+\.)+(?!(?:png|jpe?g|svg|gif|webp)\b)[a-z]{2,}\b/i,
];
/** The added lines of `changes` (see parseDiff) that must not be public, as `file:line: text`. */
export const privateLines = (changes) => changes.filter((c) => c.sign === '+' && PRIVATE.some((p) => p.test(c.text)))
  .map((c) => `${c.file}:${c.line}: ${c.text.trim()}`);

const NUMBER = /(?<![\w.])\d+(?:\.\d+)?(?:e\d+)?/g;
/**
 * The test lines of `changes` whose numbers against a limit moved: an assertion, a comparison or a constant in capitals
 * that reads the same before and after but for its numbers, as `file: was -> is`.
 */
export function movedLimits(changes) {
  const limit = (c) => /^tests\//.test(c.file) && /\bassert\b|[^=<>-][<>]=?\s*-?\d|\bconst\s+[A-Z][A-Z0-9_]+\s*=/.test(c.text) && !/^\s*\/\//.test(c.text);
  const shape = (c) => `${c.file}|${c.text.trim().replace(NUMBER, '#')}`;
  const added = new Map();
  for (const c of changes) if (c.sign === '+' && limit(c)) added.set(shape(c), [...(added.get(shape(c)) ?? []), c.text.trim()]);
  return changes.filter((c) => c.sign === '-' && limit(c)).flatMap((c) => {
    const is = added.get(shape(c))?.shift();
    return is === undefined || is === c.text.trim() ? [] : [`${c.file}: ${c.text.trim()} -> ${is}`];
  });
}

const imports = (source, dir) => [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g)]
  .map((m) => posix.normalize(posix.join(dir, m[1])));
const isSlow = (file) => isPerf(file) || /^tests\/curve[^/]*\.test\.js$/.test(file);

/** The longest (seconds) a related test may take, by scripts/test-times.json, to be run here. */
const RELATED_SECONDS = 40;

/** The files under src/gen that lay out a planet's surface, and what a line of world.js that places something there names. */
const LAYOUT = /^src\/gen\/(\w*plan|terrain|sites|convoys|ruins|landmarks|districts|overlays|props|walkerpath|diverloop)\.js$/;
const PLACES = /\bplan(Surface|Sites|ConvoySites|ConvoyDistricts|Airfield|FieldSites|Beat|Loop|Landmark|Ruins|Hazards)\b|\b(createTerrain|createBaseTerrain|createProps|districtClear|surfacePlan|siting|sites|structures)\b/;
const COMMENT = /^\s*(\/\/|\/?\*|$)/;

/** Whether the `changes` (see parseDiff) change how a planet's surface is laid out. */
export const laysOutSurface = (changes) => changes.some((c) => !COMMENT.test(c.text) && (LAYOUT.test(c.file) || (c.file === 'src/sim/world.js' && PLACES.test(c.text))));

/** The tests that draw every kit ship, for a change (of the files `changed`) to the kit or to how it is drawn: run however long they take, as a landing (#636) was lost on them. */
export const kitTests = (changed) => (changed.some((f) => /^src\/(gen\/shipkit\/.*|render\/kitship)\.js$/.test(f)) ? ['tests/kitgame.test.js', 'tests/kitgpu.test.js'] : []);
const VIEW = 'src/render/view.js';
/**
 * The source files that make a view: view.js, what buildView (and what it uses of view.js) calls or hands on of its imports,
 * constants aside, and what those are drawn with under src/render. `read(path)` gives a file of the PR's head.
 */
function viewMakers(read) {
  const source = bare(read(VIEW)), own = new Map(declarations(source)), used = new Set(['buildView']);
  const text = () => [...used].map((name) => own.get(name) ?? '').join('\n');
  for (let size = 0; size < used.size;) {
    size = used.size;
    const so = text();
    for (const name of own.keys()) if (says(so, name)) used.add(name);
  }
  const all = text(), called = reads(source, posix.dirname(VIEW)).filter(([, name, local]) => !/^[A-Z0-9_]+$/.test(name) && says(all, local));
  const found = new Set([VIEW, ...called.map(([from]) => from)]);
  for (const file of found) { // (a Set is walked to its end, the ones added on the way too)
    if (file !== VIEW) for (const next of imports(read(file), posix.dirname(file))) if (next.startsWith('src/render/')) found.add(next);
  }
  return found;
}
/** The test that has everything a view makes compiled before it is seen: a landing (#689) was lost on it, a little over the quick limit. */
const warmTests = (changed, read) => {
  const makers = viewMakers(read);
  return changed.some((f) => makers.has(f)) ? ['tests/warmup.test.js'] : [];
};

/** The checks that read files as text, so no import leads to them: of the test files (cilib) and of the renderer's shaders. */
const READERS = [[/^tests\//, 'tests/cilib.test.js'], [/^src\/render\/.*\.js$/, 'tests/shadernan.test.js']];
const readerTests = (changed) => READERS.filter(([of]) => changed.some((f) => of.test(f))).map(([, test]) => test);
/** The test files check-pr runs for any change of `changed` paths, whether or not one of them is imported: GUARDS, the kit's, the view's warm-up and the READERS. */
export const alwaysRun = (changed, read) => [...GUARDS, ...kitTests(changed), ...warmTests(changed, read), ...readerTests(changed)];

/** What source that makes a planet's surface says: a sim asked for one (or a run's planet leg), or its ground built. */
const MAKES = /\bsurface\s*:\s*(\{|\w+\s*[?&|,}])|[{,]\s*surface\s*[,}]|\bstage:\s*'surface'|\bplanet:\s*true|\bcreate\w*Terrain\(|\bplanSurface\(|\bbuildBase\(|\bstageShow\b/;
const bare = (source) => source.replace(/^\s*(\/\/|\/?\*).*$|\s\/\/ .*$/gm, '');
const says = (text, word) => new RegExp(`(?<![\\w$.])${word.replace(/[.$]/g, '\\$&')}(?![\\w$])`).test(text);

/** A module's top-level declarations, exported or not, as `[name, its text]`. */
function declarations(source) {
  const lines = source.split('\n'), found = [];
  for (const [i, line] of lines.entries()) {
    const name = DECLARED.exec(line)?.[2];
    if (!name) continue;
    let to = i + 1;
    while (to < lines.length && !TOP.test(lines[to])) to += 1;
    found.push([name, lines.slice(i, to).join('\n')]);
  }
  return found;
}

/**
 * The test files of `sources` (`{path: text}`, the tests and their helpers) that make a planet's surface: by their own words,
 * or by using something of a helper's that does (a kit's function that flies over one, and what calls that).
 */
export function surfaceTests(sources) {
  const modules = Object.entries(sources).map(([path, source]) => {
    const text = bare(source);
    return { path, text, imports: reads(text, posix.dirname(path)), decls: path.endsWith('.test.js') ? [] : declarations(text) };
  });
  const makers = new Set(), uses = (m, text) => m.imports.filter(([from, name]) => makers.has(`${from} ${name}`)).some(([, , local]) => says(text, local));
  for (let grew = true; grew;) {
    grew = false;
    for (const m of modules) {
      for (const [name, text] of m.decls) {
        const key = `${m.path} ${name}`;
        if (!makers.has(key) && (MAKES.test(text) || uses(m, text) || m.decls.some(([other]) => other !== name && makers.has(`${m.path} ${other}`) && says(text, other)))) {
          makers.add(key);
          grew = true;
        }
      }
    }
  }
  return modules.filter((m) => m.path.endsWith('.test.js') && (MAKES.test(m.text) || uses(m, m.text))).map((m) => m.path).sort();
}

/**
 * The tests to run for a change, in order: of the changed test files (`changedTests`) and those of `sources` (`{path: text}`)
 * that import a changed file, first the short ones (as in the quick step), then the changed, then the nearest: a changed file
 * counts for less the more tests import it. Those that `times` puts over RELATED_SECONDS, the curves and the timing tests
 * are only named (`slow`), but not those of `always`, which run before the others (check-pr puts walkerTests among them).
 * After `always` and the changed tests come those of `read` (see readChanged) and then of `naming` (see namingTests),
 * imported or not, each in its own order.
 */
export function relatedTests(sources, changed, changedTests, times, surface = [], always = [], naming = [], read = []) {
  const importers = Object.entries(sources).filter(([f]) => !changedTests.includes(f))
    .map(([f, text]) => ({ f, hits: new Set(imports(text, posix.dirname(f)).filter((i) => changed.includes(i))) })).filter((t) => t.hits.size);
  const near = ({ hits }) => [...hits].reduce((sum, i) => sum + 1 / importers.filter((t) => t.hits.has(i)).length, 0);
  const short = (f) => f in times && lengthOf(times[f]) < QUICK_SECONDS;
  const nearness = new Map([...[...surface, ...always, ...naming, ...read].map((f) => [f, 0]), ...importers.map((t) => [t.f, near(t)]), ...changedTests.map((f) => [f, Infinity])]);
  const must = (f) => surface.includes(f) || always.includes(f); // all of them run, however long that takes: so before the others
  const first = [...new Set([...read, ...naming])];
  const rank = (f) => (!first.length ? 0 : changedTests.includes(f) ? -1 : first.includes(f) ? first.indexOf(f) : first.length);
  const found = [...nearness].sort(([a, x], [b, y]) => must(b) - must(a) || rank(a) - rank(b) || short(b) - short(a) || (x === y ? a.localeCompare(b) : y - x)).map(([f]) => f);
  const slow = found.filter((f) => !always.includes(f) && (isSlow(f) || (f in times && lengthOf(times[f]) > RELATED_SECONDS)));
  return { run: found.filter((f) => !slow.includes(f)), slow };
}

const DECLARED = /^(export\s+)?(?:default\s+)?(?:async\s+)?(?:const|let|var|class|function)\b\s*\*?\s*([A-Za-z_$][\w$]*)/;
const TOP = /^(?:export|import|const|let|var|class|function|async|\/\/|\/\*)\b|^\/[/*]/;

/** The top-level declarations of a module, by name: the lines each takes, whether it is exported, and whether it is a table (an object or array written out, frozen or not). */
function declarationsOf(source) {
  const lines = source.split('\n'), found = new Map();
  const listed = new Set([...source.matchAll(/^export\s*\{([^}]*)\}(?!\s*from)/gm)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0])));
  for (const [i, line] of lines.entries()) {
    const m = DECLARED.exec(line);
    if (!m) continue;
    let to = i + 1;
    while (to < lines.length && !TOP.test(lines[to])) to += 1;
    found.set(m[2], { from: i + 1, to, exported: !!m[1] || listed.has(m[2]), table: /=\s*(?:(?:Object\.)?\w*[fF]reeze\w*\(\s*)?[[{]/.test(line) });
  }
  return found;
}

export const exportsOf = (source) => new Map([...declarationsOf(source)].filter(([, d]) => d.exported));

const NOT_CODE = /^\s*(\/\/|\/?\*|$)/;
/** Whether a changed line of `changes` in `file` lies within a declaration, of its lines before (`old`) or after (`now`). */
function touched(changes, file) {
  const lines = changes.filter((c) => c.file === file && !NOT_CODE.test(c.text));
  const within = (range, sign) => !!range && lines.some((c) => c.sign === sign && c.line >= range.from && c.line <= range.to);
  return (old, now) => within(old, '-') || within(now, '+');
}

/**
 * The exported names a change touches, as `{ file, name, gone, table }` (`table`: a table whose rows moved): those of the
 * modules of `base` and `head` (`{path: text}`) with a line of `changes` (see parseDiff) within them, comments aside.
 */
export function changedExports(base, head, changes) {
  const out = [];
  for (const file of new Set(changes.map((c) => c.file))) {
    if (!(file in base)) continue; // new: nothing there could have read it
    const was = exportsOf(base[file]), is = exportsOf(head[file] ?? ''), hit = touched(changes, file);
    for (const [name, old] of was) {
      const now = is.get(name);
      if (!now) out.push({ file, name, gone: true, table: false });
      else if (hit(old, now)) out.push({ file, name, gone: false, table: now.table });
    }
  }
  return out;
}

/** The exported names that call a function of their own file that the change touches, as `{ file, name }`. */
function callers(base, head, changes) {
  const out = [];
  for (const file of new Set(changes.map((c) => c.file))) {
    if (!(file in base) || !(file in head)) continue;
    const was = declarationsOf(base[file]), is = declarationsOf(head[file]), hit = touched(changes, file);
    const moved = [...is].filter(([name, now]) => hit(was.get(name), now)).map(([name]) => name);
    const lines = head[file].split('\n');
    for (const [name, d] of is) {
      if (!d.exported) continue;
      const body = lines.slice(d.from - 1, d.to).filter((l) => !NOT_CODE.test(l)).join('\n');
      if (moved.some((f) => f !== name && new RegExp(`(?<![\\w$])(?<!(?<!\\.\\.)\\.)${f.replace(/\$/g, '\\$')}\\s*\\(`).test(body))) out.push({ file, name });
    }
  }
  return out;
}

/** What a test imports from the sources, as `[module, name, what it is called there]`. */
function reads(source, dir) {
  const out = [], at = (path) => posix.normalize(posix.join(dir, path));
  for (const m of source.matchAll(/(?:\bimport\s*\{([^}]*)\}\s*from|\{([^{}]*)\}\s*=\s*await\s+import\s*\()\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    for (const one of (m[1] ?? m[2]).split(',')) {
      const [name, local = name] = one.trim().split(/\s*(?::|\s+as\s+)\s*/);
      if (name) out.push([at(m[3]), name, local]);
    }
  }
  for (const m of source.matchAll(/\bimport\s*\*\s*as\s+([\w$]+)\s+from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    for (const use of source.matchAll(new RegExp(`(?<![\\w$.])${m[1]}\\.([A-Za-z_$][\\w$]*)`, 'g'))) out.push([at(m[2]), use[1], `${m[1]}.${use[1]}`]);
  }
  return out;
}

const walks = (source, local) => {
  const n = local.replace(/[.$]/g, '\\$&');
  return new RegExp(`Object\\.(?:keys|values|entries)\\(\\s*${n}(?![\\w$.[])|\\bof\\s+${n}(?![\\w$.[(])|(?<![\\w$.])${n}\\.(?:map|filter|every|some|forEach|reduce|flatMap|entries)\\(`).test(source);
};

/** Who of `sources` (`{path: text}`) reads which of `names` (see changedExports): for each file, `file name` to whether it walks that table. */
function readersOf(sources, names) {
  const byKey = new Map(names.map((n) => [`${n.file} ${n.name}`, n])), found = new Map();
  for (const [file, text] of Object.entries(sources)) {
    for (const [from, name, local] of reads(text, posix.dirname(file))) {
      const key = `${from} ${name}`;
      if (!byKey.has(key)) continue;
      const mine = found.get(file) ?? found.set(file, new Map()).get(file);
      mine.set(key, mine.get(key) || (byKey.get(key).table && walks(text, local)));
    }
  }
  return found;
}

/** The tables of the game's roles, bosses and items, by the export that holds each: a row's key is the thing's name. */
export const NAMED_TABLES = Object.freeze({ ROLE_STATS: 'src/sim/ai.js', BOSS_PHASES: 'src/sim/boss.js', ITEMS: 'src/sim/arsenal.js', STRUCTURES: 'src/gen/sites.js' });

/** The rows of the table `name` of the module `source`, as `{ key, from, to }` (lines from 1). */
function rows(source, name) {
  const table = exportsOf(source).get(name);
  if (!table) return [];
  const lines = source.split('\n'), out = [];
  for (let at = table.from; at < table.to; at++) {
    const key = /^ {2}'?([\w-]+)'?\s*:/.exec(lines[at])?.[1];
    if (key) out.push({ key, from: at + 1, to: table.to });
    if (key && out.length > 1) out.at(-2).to = at;
  }
  return out;
}

/** A name that more test files than this use (`carrier`, `rival`) makes no list anyone would run. */
const NAMED_MOST = 40;

/** The test files of `sources` that name `key` as a thing of the game. */
function namers(sources, key) {
  const names = new RegExp(`(['"\`])${key}\\1|\\.${key}(?![\\w$])|(?<![\\w$.])${key}:`);
  return Object.keys(sources).filter((f) => names.test(sources[f]));
}

/** A line for each of `keys` that namingTests passes over, so that no list of it is not taken for nothing to compare. */
export const passedOver = (sources, keys) => keys.map((key) => [key, namers(sources, key).length])
  .filter(([, n]) => n > NAMED_MOST).map(([key, n]) => `${key}: named by ${n} test files, too many to list`);

/**
 * The roles, bosses and items whose numbers or fight a PR changes: those of NAMED_TABLES with a line of `changes` (see
 * parseDiff) in their row, comments aside, and those a changed file of src/sim is named after: exactly, or, a boss,
 * whose fight takes several files, by the start of its name (stormfortfight.js: stormfort; droneship.js is no drone's).
 * `base(path)` and `head(path)` give a file's text.
 */
export function changedKeys(base, head, changes) {
  const out = new Set(), all = new Set(), split = new Set();
  const code = changes.filter((c) => !COMMENT.test(c.text));
  for (const [name, path] of Object.entries(NAMED_TABLES)) {
    const was = rows(base(path), name), is = rows(head(path), name);
    for (const { key } of is) {
      all.add(key);
      if (name === 'BOSS_PHASES') split.add(key);
    }
    for (const c of code.filter((c) => c.file === path)) {
      const row = (c.sign === '-' ? was : is).find((r) => c.line >= r.from && c.line <= r.to);
      if (row) out.add(row.key);
    }
  }
  for (const c of code) {
    const file = /^src\/sim\/(\w+)\.js$/.exec(c.file)?.[1];
    const own = file && (all.has(file) ? file : [...split].filter((key) => file.startsWith(key)).sort((a, b) => b.length - a.length)[0]);
    if (own) out.add(own);
  }
  return [...out].sort();
}

/**
 * The tests of `sources` (`{path: text}`) that name one of `keys` in their text (quoted, or as a property or a row's key:
 * not as a plain word), as such a test may set it against another. A key that more than NAMED_MOST tests name is passed over (see passedOver):
 * those not named after one of them first (a comparison is rarely in a thing's own tests), then by how few name the key.
 */
export function namingTests(sources, keys) {
  const readers = keys.map((key) => namers(sources, key)).filter((files) => files.length <= NAMED_MOST);
  const score = new Map();
  for (const files of readers) for (const f of files) score.set(f, (score.get(f) ?? 0) + 1 / files.length);
  const own = (f) => keys.some((key) => basename(f).startsWith(key));
  return [...score.keys()].sort((a, b) => own(a) - own(b) || score.get(b) - score.get(a) || a.localeCompare(b));
}

/**
 * The quick tests of `sources` that walk a table among `names` that changed: a list of its rows (every role, every item) is
 * out of date as soon as one is added or gone, however many other tests import its module (#687 landed on that).
 */
export const walkerTests = (sources, names, times) => [...readersOf(sources, names)]
  .filter(([file, mine]) => [...mine.values()].some(Boolean) && isQuick(file, times)).map(([file]) => file);

/**
 * The tests of `sources` that import by name an export the change touched, in its own body or in a function of its file
 * that it calls (of `base`, `head` and `changes` as changedExports takes them), the ones to run first: the rarer the name
 * the sooner (a long test of a rare name before the hundreds that read `createSim`), then the quick, then the shorter.
 */
export function readChanged(sources, base, head, changes, times) {
  const found = readersOf(sources, [...changedExports(base, head, changes), ...callers(base, head, changes)]);
  const count = new Map();
  for (const mine of found.values()) for (const key of mine.keys()) count.set(key, (count.get(key) ?? 0) + 1);
  return [...found].map(([file, mine]) => ({ file, slow: !isQuick(file, times), readers: Math.min(...[...mine.keys()].map((k) => count.get(k))), seconds: lengthOf(times[file] ?? 0) }))
    .sort((a, b) => a.readers - b.readers || a.slow - b.slow || a.seconds - b.seconds || a.file.localeCompare(b.file)).map((t) => t.file);
}

/** A name that more tests than this read says little of any one of them. */
const COMMON = 30;
/** How many of the files the change bears on are named (and run by `--slow`). */
export const TELLING = 8;

/**
 * Of the tests of `sources` (`{path: text}`) that are too long for the quick step and not in `ran`, those that read an
 * exported name of `names` (see changedExports), the most telling first, as `{ file, why }`: a name that is gone, then a
 * table that moved and is walked, then the rarer the name the more.
 */
export function bearing(sources, names, times, ran = []) {
  const byKey = new Map(names.map((n) => [`${n.file} ${n.name}`, n])), found = readersOf(sources, names), readers = new Map();
  for (const mine of found.values()) for (const key of mine.keys()) readers.set(key, (readers.get(key) ?? 0) + 1);
  return [...found].filter(([file]) => !ran.includes(file) && !(file in times && isQuick(file, times))).map(([file, mine]) => {
    const why = [...mine].map(([key, walked]) => {
      const { name, gone } = byKey.get(key), n = readers.get(key);
      const score = gone ? 100 + 1 / n : walked ? 10 + 1 / n : n > COMMON ? 0 : 1 / n;
      return { score, says: `${name}${gone ? ' (gone)' : walked ? ' (walked)' : ''}` };
    }).filter((w) => w.score).sort((a, b) => b.score - a.score);
    return { file, score: why.reduce((sum, w) => sum + w.score, 0), why: why.map((w) => w.says).slice(0, 3).join(', ') };
  }).filter((t) => t.score).sort((a, b) => b.score - a.score || a.file.localeCompare(b.file)).map(({ file, why }) => ({ file, why }));
}

/**
 * `run(file)` for each of `files` in order, `slots` side by side: `{ results, left }`. None is begun after `until` (ms) but
 * those of `must`, and those of `over.files` for `over.ms` more.
 */
export async function runWithin(files, run, { slots, until, must = [], over = { files: [], ms: 0 }, now = Date.now }) {
  const left = [...files], results = [];
  const may = (f) => now() < until || must.includes(f) || (over.files.includes(f) && now() < until + over.ms);
  await Promise.all(Array.from({ length: slots }, async () => {
    for (let i = left.findIndex(may); i >= 0; i = left.findIndex(may)) results.push(await run(...left.splice(i, 1)));
  }));
  return { results, left };
}

/** Run one test `file` of the checkout `tree`: its counts and failing tests, or `stopped` when it was still running after `seconds`. */
export async function runTest(tree, file, seconds) {
  const cwd = realpathSync(tree), env = { ...process.env }, script = (name) => new URL(name, import.meta.url).href; // (real: test-limit.mjs knows a file by the path node runs it by)
  delete env.NODE_TEST_CONTEXT;
  const note = join(tmpdir(), `starwake-check-${process.pid}-${file.replace(/\W/g, '_')}`);
  env.STARWAKE_UNTIMED = JSON.stringify({ files: [join(cwd, file)], seconds, note });
  const child = spawn(process.execPath, [HEAP, `--import=${script('test-limit.mjs')}`, '--test', `--test-reporter=${script('test-reporter.mjs')}`,
    '--test-reporter-destination=stdout', file], { cwd, env, stdio: ['ignore', 'pipe', 'ignore'] });
  const chunks = [], code = await new Promise((ok, fail) => {
    child.stdout.on('data', (d) => chunks.push(d));
    child.once('error', fail).once('close', ok);
  });
  const stopped = existsSync(note);
  rmSync(note, { force: true });
  if (stopped) return { file, stopped };
  const { counts, failures } = parseEvents(Buffer.concat(chunks).toString());
  if (code !== 0 && !failures.length) failures.push({ name: `exited ${code} with no failing test reported` });
  return { file, counts, failures };
}

/** Past so many, `--slow` runs none: a job each, four at a time, they take longer than the whole suite does on its sixteen machines. */
const SLOW_MOST = 12;
/**
 * Run `files` on GitHub for the pushed `branch` (`npm run remote -- testfiles`, from the checkout `root`) and wait: a line
 * for the outcome, the failing tests, and where the whole output is.
 */
export function slowRun(root, branch, head, files, run = spawnSync) {
  const pushed = run('git', ['-C', root, 'ls-remote', 'origin', `refs/heads/${branch}`], { encoding: 'utf8' }).stdout.split('\t')[0];
  if (pushed !== head) return [`--slow: origin/${branch} is not the PR's head: nothing run`];
  if (files.length > SLOW_MOST) return [`--slow: ${files.length} files, longer than the whole suite: nothing run; in its checkout, npm run test:queue -- --remote`];
  const got = run(process.execPath, [join(root, 'scripts/remote.mjs'), 'testfiles', '--branch', branch, ...files.flatMap((f) => ['--', f])], // a job each
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });
  const log = join(tmpdir(), `starwake-check-slow-${process.pid}.log`);
  writeFileSync(log, got.stdout ?? '');
  const failed = [...new Set((got.stdout ?? '').split('\n').filter((l) => /^\s*✖ (?!failing tests)/.test(l)).map((l) => `FAIL ${l.trim().slice(2).replace(/ \([\d.]+m?s\)$/, '')}`))];
  return [`on GitHub: ${got.status === 0 ? `all ${files.length} passed` : `FAILED (exit ${got.status})`}; output ${log}`, ...failed];
}

/** The test `files` by their short names after `why`, in at most `most` lines of the report, how many more there are at the end; none for none. */
export function named(why, files, most = 3) {
  const lines = files.length ? [`${why}: ${files.length}:`] : [];
  for (const [i, f] of files.entries()) {
    const name = basename(f, '.test.js'), more = ` and ${files.length - i} more`;
    if (lines.at(-1).length + name.length + more.length + 4 > WIDTH) {
      if (lines.length === most) return [...lines.slice(0, -1), lines.at(-1) + more];
      lines.push('  ');
    }
    lines[lines.length - 1] += ` ${name}`;
  }
  return lines;
}

/** The warning when a PR of these changed `paths` carries the tests' times beside work of its own, else none: every branch that did clashed with the next. */
export function timesCarried(paths) {
  const times = ['scripts/test-times.json', 'scripts/test-runs.json'], carried = paths.filter((p) => times.includes(p));
  return carried.length && paths.some((p) => !times.includes(p) && !/^(docs|changes)\//.test(p))
    ? carried.map((p) => `TAKE IT OUT: ${p} is refreshed by a PR of its own (git checkout origin/main -- ${p})`) : [];
}

/** The PR body's "Not checked" section or list, or else the lines that say something was not checked or seen. */
export function notChecked(body) {
  const lines = body.split(/\r?\n/);
  const label = /^\s*(#+\s*|\*\*)?(what (was|is) )?not (checked|verified|seen|tried|done)\b/i;
  const start = lines.findIndex((l) => label.test(l) && (/^\s*(#|\*\*)/.test(l) || /:\s*$/.test(l)));
  if (start >= 0) {
    const headed = /^\s*(#|\*\*)/.test(lines[start]);
    const rest = lines.slice(start + 1);
    while (rest.length && !rest[0].trim()) rest.shift();
    const end = rest.findIndex((l) => (headed ? /^\s*(#|\*\*)/.test(l) : !/^\s*([-*]|\d+\.)\s|^\s+\S/.test(l)));
    return [lines[start].split(':').slice(1).join(':').replace(/\*\*/g, ''), ...rest.slice(0, end < 0 ? rest.length : end)]
      .map((l) => l.trim()).filter(Boolean);
  }
  return lines.filter((l) => /\bnot (checked|verified|seen|tried)\b/i.test(l)).map((l) => l.trim());
}

/** The warning when `branch`'s worktree holds commits that the PR's `head` has not, else none. `git(...args)` gives git's output. */
export function unpushed(git, branch, head) {
  const held = git('worktree', 'list', '--porcelain').split('\n').includes(`branch refs/heads/${branch}`);
  const ahead = held ? Number(git('rev-list', '--count', `${head}..refs/heads/${branch}`)) : 0;
  return ahead ? [`NOT PUSHED: the worktree of ${branch} is ${ahead} commit${ahead === 1 ? '' : 's'} ahead of the PR's head`] : [];
}

/** The files a merge of `a` and `b` would conflict in (`git` throws what it says with its exit status). */
function conflicts(git, a, b) {
  try {
    git('merge-tree', '--write-tree', '--name-only', '--no-messages', a, b);
    return [];
  } catch (e) {
    if (e.status !== 1) throw e;
    return e.stdout.split('\n').slice(1).filter(Boolean); // after the tree's id
  }
}

/**
 * One line: which of the `others` (`{ number, head }`) `head` conflicts with, and in which files, leaving out the files
 * in which either conflicts with `main` already.
 */
export function clashes(git, main, head, others) {
  const mine = conflicts(git, main, head);
  const found = others.flatMap((o) => {
    const met = conflicts(git, head, o.head);
    if (!met.length) return [];
    const old = new Set([...mine, ...conflicts(git, main, o.head)]), files = met.filter((f) => !old.has(f));
    return files.length ? [{ number: o.number, files: files.map((f) => posix.basename(f)) }] : [];
  });
  const each = found.map(({ number, files }) => `#${number} (${files.join(', ')})`);
  return `clashes with open PRs: ${each.join(', ') || 'none'}`;
}

/**
 * The report: the `head` lines, whole, then each section (`[title, lines, keep]`; one line sits beside its title). At most
 * MAX_LINES: the longest sections are cut first, a `keep` one only after all the others, each saying how many lines it
 * left out.
 */
export function report({ head, sections }) {
  const longest = Math.max(...sections.map(([, l]) => l.length), 1);
  let cap = longest;
  let kept = longest;
  const build = () => [...head, ...sections.flatMap(([title, lines, keep]) => {
    if (lines.length <= 1) return [`${title}: ${lines[0] ?? 'none'}`];
    const most = keep ? kept : cap;
    const shown = lines.length > most ? [...lines.slice(0, most - 1), `... ${lines.length - most + 1} more`] : lines;
    return [`${title}:`, ...shown.map((l) => `  ${l}`)];
  }).map((l) => (l.length > WIDTH ? `${l.slice(0, WIDTH - 3)}...` : l))];
  let out = build();
  while (out.length > MAX_LINES && (cap > 2 || kept > 2)) {
    if (cap > 2) cap -= 1;
    else kept -= 1;
    out = build();
  }
  return out.slice(0, MAX_LINES);
}
