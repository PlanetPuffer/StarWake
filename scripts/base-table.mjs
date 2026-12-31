// The base's strength table in one command: makes the sets of tests/tools/basefight.mjs, flies them on GitHub through
// scripts/remote.mjs, joins the parts and prints won of fights by hand and place, size and sector, against the limits.
//
//   npm run basetable -- [--branch b] [--by bloom|navy] [--kinds ground,space,both] [--sizes assault,siege] [--sectors 5,8,12]
//     [--hands away,weak,average] [--sat] [--seeds 1-24] [--set '{"basepods.js":{"X":1}}'] [--against figures.json] [--yes]
//   npm run basetable -- --from <log of an earlier run, or a folder of downloaded parts> [--against figures.json] [--by bloom]
//
// Nobody (`away`) flies over everything built (the full base; on the ground, and above and below, with the Garage's light load), pilots over the one usual for the sector; no siege below sector 8. Above and
// below is flown the ways the spec measures (WAYS below). It says first what it will cost, at 10 s a fight, and past 240
// machine-minutes wants `--yes`. It saves the figures (shots/basetable/*.json, for a later `--against`) and remote's log beside
// them (for `--from`). A downloaded folder has no arguments: the place is read from the lines, where the Bloom's above and
// below flown from the ground alone cannot be told from the ground, and raids with no such sign are refused (give the log). The limits are read out of the tests that hold them.
import { spawn, execFileSync } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SECONDS = 10, MOST_MINUTES = 240, SEEDS = [1, 24];
/** A set's fights at most: 25 minutes. */
export const MOST_FIGHTS = 150;
/** The ways above and below is flown, by hand: `[ways, sectors (null: all asked)]` (the Bloom design's Built: `bloom-both`). */
const WAYS = { away: [[['ground', 'above'], null]], weak: [[['once'], null]], average: [[['once'], null], [['ground', 'above', 'between'], [8]]], good: [[['once'], null]] };

const flag = (args, name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args[i + 1]; };
const seedsOf = (text) => text.split('-').map(Number);

/** What a set of `basefight` arguments flies: its rows (`cells`: "way sector size") and its seeds. */
export function setOfArgs(args) {
  const list = (name, or) => flag(args, name, or).split(','), [from, to] = seedsOf(flag(args, 'seeds', '1-16'));
  const cells = list('way', 'ground').flatMap((way) => list('sectors', '5,8,12').flatMap((sector) => list('sizes', 'assault').map((size) => `${way} ${sector} ${size}`)));
  return { cells, seeds: to - from + 1 };
}
export const fightsOf = (args) => { const { cells, seeds } = setOfArgs(args); return cells.length * seeds; };

const plusOf = (sat, garage) => { const all = [...(sat ? ['sat:4'] : []), ...(garage ? ['garage:light'] : [])]; return all.length ? ['--plus', all.join('+')] : []; };

/** The argument sets for what is asked: each a product of sectors, sizes, ways and seeds, halved till it fits in MOST_FIGHTS. */
export function makeSets({ by, kinds, sizes, sectors, hands, seeds, sat, set }) {
  const out = [];
  const add = (who, kind, d) => {
    const n = d.sectors.length * d.sizes.length * d.ways.length * (d.seeds[1] - d.seeds[0] + 1);
    if (n > MOST_FIGHTS) {
      const key = ['sectors', 'sizes', 'ways'].find((k) => d[k].length > 1);
      const halves = key ? [d[key].slice(0, Math.ceil(d[key].length / 2)), d[key].slice(Math.ceil(d[key].length / 2))]
        : [[d.seeds[0], Math.floor((d.seeds[0] + d.seeds[1]) / 2)], [Math.floor((d.seeds[0] + d.seeds[1]) / 2) + 1, d.seeds[1]]];
      for (const half of halves) add(who, kind, { ...d, [key ?? 'seeds']: half });
      return;
    }
    out.push(['--hands', who, '--bases', who === 'away' ? 'full' : 'usual', '--kind', kind, ...(kind === 'both' ? ['--way', d.ways.join(',')] : []), '--sectors', d.sectors.join(','), '--sizes', d.sizes.join(','), '--seeds', d.seeds.join('-'),
      ...(by === 'bloom' ? ['--by', 'bloom'] : []), ...plusOf(sat, who === 'away' && kind !== 'space'), ...(set ? ['--set', set] : [])]);
  };
  for (const kind of kinds) for (const who of hands) for (const [ways, at] of kind === 'both' ? WAYS[who] : [[['ground'], null]]) {
    // (a siege at a low sector is not flown: it is a set of its own, over the sectors it is flown at)
    const here = sectors.filter((s) => !at || at.includes(s)), groups = new Map();
    for (const size of sizes) {
      const to = here.filter((s) => size !== 'siege' || s >= 8);
      if (to.length) groups.set(String(to), [...(groups.get(String(to)) ?? []), size]);
    }
    for (const [to, together] of groups) add(who, kind, { ways, sectors: to.split(',').map(Number), sizes: together, seeds });
  }
  return out;
}

const ROW = /^(idle|away|weak|average|good|shipward)\s+(?:(above|up|once|between)\s+)?sector (\d+)\s+(raid|assault|siege)\s+(\w+)(.*?)\s+won\s+(\d+) of (\d+) \(/;
/** The rows `basefight` printed. `kind` if known; else read from the lines. */
export function rowsOfText(text, kind = null) {
  const lines = text.split('\n'), found = lines.map((l) => ROW.exec(l)).filter(Boolean);
  const place = kind ?? (found.some((m) => m[2]) || /^ {4}markers /m.test(text) ? 'both' : /^ {4}cruiser:/m.test(text) ? 'space' : 'ground');
  if (!kind && place === 'ground' && found.some((m) => m[4] === 'raid')) throw new Error('a raid\'s lines do not say where it was fought: give remote\'s log, not the folder');
  return found.map(([, hands, way = 'ground', sector, size, base, rest, won, of]) => {
    const plus = rest.trim().replace(/^\+/, '').split(/\+| /).filter(Boolean);
    return { hands, kind: place, way, size, sector: Number(sector), base, extra: plus.filter((p) => p !== 'sat:4' && p !== 'garage:light').join(' '), sat: plus.includes('sat:4'), garage: plus.includes('garage:light'), won: Number(won), of: Number(of) };
  });
}

/** remote's printout in its sets: their rows, and the headers of those that did not run. */
export function partsOfLog(log) {
  const parts = [], failed = [], pieces = log.split(/^=== basefight (.*) \((exit \d+, \d+ s|no result)\) ===$/m);
  for (let i = 1; i < pieces.length; i += 3) {
    if (!pieces[i + 1].startsWith('exit 0,')) failed.push(`${pieces[i]} (${pieces[i + 1]})`);
    parts.push(rowsOfText(pieces[i + 2], /--kind (\w+)/.exec(pieces[i])?.[1] ?? 'ground'));
  }
  return { parts, failed };
}

// (in space the Garage is nothing: a row with it is the same fight as one without)
const keyOf = (r) => [r.hands, r.kind, r.way, r.size, r.sector, r.base, r.extra, r.sat, r.kind !== 'space' && r.garage].join(' ');
/** The parts' rows, those of the same fights added up. */
export function join(parts) {
  const by = new Map();
  for (const r of parts.flat()) {
    const at = by.get(keyOf(r));
    if (at) { at.won += r.won; at.of += r.of; } else by.set(keyOf(r), { ...r });
  }
  return [...by.values()];
}

/** The owner's limits, out of the words of the tests that hold them: a test reworded fails here, not silently. */
export function limits() {
  const read = (file, words) => {
    const found = words.exec(readFileSync(resolve(root, 'tests', file), 'utf8'));
    if (!found) throw new Error(`the limit is no longer in tests/${file}: ${words}`);
    return found.slice(1).map(Number);
  };
  const raid = read('basebandssizes.test.js', /a raid, .*win at least (\d+), (\d+) and (\d+) in 100/);
  const siege = read('basebandssizes.test.js', /a siege: (\d+), (\d+) and (\d+) in 100/);
  const inline = (file, title) => read(file, new RegExp(`${title}[^\\n]*\\n(?:.*\\n){0,3}?\\s*atLeast\\(all, won, ([\\d.]+)\\)`))[0] * 100;
  const weakSpace = inline('basebandsspace.test.js', 'in space, a weak pilot over the usual base'), weakBoth = inline('basebandsboth.test.js', 'a weak pilot over the usual base');
  const [weak, late] = read('basebandsweak.test.js', /a weak pilot with the usual base wins \((\d+) in 100 at sectors 5 and 8, (\d+) at 12\)/);
  const [good] = read('basebands.test.js', /a good pilot wins \((\d+) in 100\)/);
  const [ground] = read('basebands.test.js', /an average pilot with the usual base wins \((\d+) in 100\)/);
  const [space] = read('basebandsspace.test.js', /in space, an average pilot over the usual base wins (\d+) in 100/);
  const [both] = read('basebandsboth.test.js', /an average pilot over the usual base wins (\d+) in 100 assaults/);
  const [bothSiege] = read('basebandsboth.test.js', /sieges as he does one on the ground alone \((\d+) in 100\)/);
  const each = (i, assault, more = {}) => ({ raid: raid[i], siege: siege[i], assault, ...more });
  return {
    alone: { raid: read('basebandsships.test.js', /holds a raid (\d+) times of 24/), assault: read('basebandsboth.test.js', /wins (\d+) to (\d+) assaults of 24/), siege: read('basebandsboth.test.js', /(\d+) to (\d+) sieges of 24/), satAssault: read('basebandssat.test.js', /wins (\d+) to (\d+) assaults of 24/) },
    weak: { ground: each(0, weak, { late }), space: { assault: weakSpace }, both: { assault: weakBoth } },
    average: { ground: each(1, ground), space: { assault: space }, both: { assault: both, siege: bothSiege } },
    good: { ground: each(2, good), space: {}, both: {} },
  };
}

/** A row's limit, `{ low, high, say }` in shares, or null where the tests hold none for those fights: their sectors, their base. */
export function limitFor(r, l) {
  if (r.extra) return null;
  if (r.hands === 'away') {
    if (r.base !== 'full' || (r.kind !== 'space' && !r.garage)) return null;
    if (r.size === 'raid') return r.kind === 'ground' && !r.sat && r.sector >= 8 ? { low: l.alone.raid[0] / 24, high: 1, say: `>=${l.alone.raid[0]}/24` } : null;
    const band = r.sector >= 8 && l.alone[r.sat && r.size === 'assault' ? 'satAssault' : r.size];
    return band ? { low: band[0] / 24, high: band[1] / 24, say: `${band[0]}-${band[1]}/24` } : null;
  }
  // (no satellite is in the pilots' tests over the usual base, and above the ground their assaults are held at 8 and 12 alone)
  const of = r.base === 'usual' && !r.sat && (r.kind === 'ground' || r.sector >= 8) && l[r.hands]?.[r.kind];
  const least = of && (r.size === 'assault' && r.sector >= 11 && of.late ? of.late : of[r.size]);
  return least ? { low: least / 100, high: 1, say: `>=${least}%` } : null;
}

/** A difference of two shares over two standard errors of it (pooled), about 1 in 20 by chance alone. */
export function beyondChance(a, b) {
  const p = (a.won + b.won) / (a.of + b.of);
  return Math.abs(a.won / a.of - b.won / b.of) > 2 * Math.sqrt(p * (1 - p) * (1 / a.of + 1 / b.of));
}

/** Rows by hand and place, columns by size and sector. */
export function table(rows, { limits: l, against = null }) {
  const sizes = ['raid', 'assault', 'siege'], columns = [...new Set(rows.map((r) => `${r.size} ${r.sector}`))]
    .sort((a, b) => sizes.indexOf(a.split(' ')[0]) - sizes.indexOf(b.split(' ')[0]) || a.split(' ')[1] - b.split(' ')[1]);
  const nameOf = (r) => [r.hands, r.kind, ...(r.kind === 'both' ? [r.way] : []), ...(r.sat ? ['sat'] : []), ...(r.hands === 'away' && r.kind !== 'space' && !r.garage ? ['no-Garage'] : []), ...(r.extra ? [r.extra] : [])].join(' ');
  const cell = (r) => {
    const limit = limitFor(r, l), share = r.won / r.of, was = against?.find((o) => keyOf(o) === keyOf(r));
    const out = limit && (share < limit.low - 1e-9 || share > limit.high + 1e-9) ? ` ! ${limit.say}` : '';
    const d = was && (r.of === was.of ? r.won - was.won : `${Math.round(100 * (share - was.won / was.of))}%`);
    const change = was ? ` ${parseFloat(d) > 0 ? '+' : ''}${d}${beyondChance(was, r) ? '*' : ''}` : '';
    return `${r.won}/${r.of}${out}${change}`;
  };
  const names = [...new Set(rows.map(nameOf))];
  const grid = [['', ...columns], ...names.map((name) => [name, ...columns.map((c) => { const r = rows.find((o) => nameOf(o) === name && `${o.size} ${o.sector}` === c); return r ? cell(r) : '-'; })])];
  const wide = grid[0].map((_, i) => Math.max(...grid.map((g) => g[i].length)));
  return grid.map((g) => g.map((t, i) => t.padEnd(wide[i])).join('  ').trimEnd()).join('\n');
}

const KNOWN = {
  branch: /^[\w./-]+$/, by: /^(bloom|navy)$/, kinds: /^((ground|space|both)(,|$))+$/, sizes: /^((raid|assault|siege)(,|$))+$/, sectors: /^(([5-9]|1\d)(,|$))+$/,
  hands: /^((away|weak|average|good)(,|$))+$/, seeds: /^\d+-\d+$/, set: /^\{.*\}$/, from: /./, against: /./,
};

/** The sets flown by remote, its printout kept in `log`. */
function fly(branch, sets, log) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [resolve(root, 'scripts/remote.mjs'), 'basefight', '--branch', branch, ...sets.flatMap((s) => ['--', ...s])], { stdio: ['ignore', 'pipe', 'inherit'] });
    const file = createWriteStream(log);
    child.stdout.pipe(file);
    child.on('error', fail);
    file.on('close', () => done(readFileSync(log, 'utf8')));
  });
}

async function main(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].slice(2);
    if (argv[i] === '--sat' || argv[i] === '--yes') { opts[name] = true; continue; }
    const value = argv[++i];
    if (!argv[i - 1].startsWith('--') || !Object.hasOwn(KNOWN, name) || !KNOWN[name].test(value ?? '')) throw new Error(`not understood: ${argv[i - 1]} ${value ?? ''}`);
    opts[name] = value;
  }
  const l = limits(), was = opts.against ? JSON.parse(readFileSync(opts.against, 'utf8')) : null;
  const dir = resolve(root, 'shots/basetable');
  let parts, failed = [], by = opts.by ?? 'navy', name;
  if (opts.from) {
    name = basename(opts.from).replace(/\.log$/, '');
    if (statSync(opts.from).isDirectory()) {
      const files = readdirSync(opts.from, { recursive: true }).filter((f) => /^set-\d+\.txt$/.test(basename(f)));
      parts = files.map((f) => rowsOfText(readFileSync(resolve(opts.from, f), 'utf8')));
      console.log(`${files.length} downloaded parts: the place is read from their lines`);
    } else {
      const log = readFileSync(opts.from, 'utf8');
      ({ parts, failed } = partsOfLog(log));
      by = log.includes('--by bloom') ? 'bloom' : 'navy';
    }
  } else {
    const list = (key, or) => (opts[key] ?? or).split(',').filter(Boolean);
    const asked = { by, kinds: list('kinds', 'ground,space,both'), sizes: list('sizes', 'assault,siege'), sectors: list('sectors', '5,8,12').map(Number), hands: list('hands', 'away,weak,average'), seeds: opts.seeds ? seedsOf(opts.seeds) : SEEDS, sat: Boolean(opts.sat), set: opts.set ?? null };
    if (asked.seeds[1] < asked.seeds[0]) throw new Error(`--seeds ${opts.seeds}`);
    const sets = makeSets(asked), fights = sets.reduce((n, s) => n + fightsOf(s), 0), minutes = Math.ceil((fights * SECONDS) / 60);
    if (!fights) throw new Error('nothing to fly: a siege is not flown below sector 8');
    console.log(`${fights} fights in ${sets.length} sets, about ${minutes} machine-minutes`);
    if (minutes > MOST_MINUTES && !opts.yes) throw new Error(`over ${MOST_MINUTES} machine-minutes: ask for less, or say --yes`);
    const branch = opts.branch ?? execFileSync('git', ['-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
    name = `${branch.replaceAll('/', '-')}-${Date.now().toString(36)}`;
    mkdirSync(dir, { recursive: true });
    ({ parts, failed } = partsOfLog(await fly(branch, sets, resolve(dir, `${name}.log`))));
    console.log(`remote's printout: shots/basetable/${name}.log`);
    if (parts.length < sets.length) failed.push(`${sets.length - parts.length} sets printed nothing`);
  }
  const rows = join(parts);
  if (!rows.length) throw new Error('no rows: nothing to tabulate');
  console.log(`won of fights, ${by === 'bloom' ? 'the Bloom' : 'a navy'}. !: outside the limit beside it.${was ? ' *: a change over two standard errors of the difference.' : ''}`);
  if (was && was.by !== by) console.log(`against ${was.by === 'bloom' ? 'the Bloom' : 'a navy'}'s figures`);
  console.log(table(rows, { limits: l, against: was?.rows }));
  for (const f of failed) console.log(`DID NOT RUN, so its rows are short or missing: ${f}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, `${name}.json`), JSON.stringify({ by, rows }));
  console.log(`figures: shots/basetable/${name}.json`);
  if (failed.length) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(2); });
