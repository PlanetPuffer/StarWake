// scripts/base-table.mjs: the sets it makes, the parts it joins, its marks against the limits and its rule for chance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST_FIGHTS, beyondChance, fightsOf, join, limitFor, limits, makeSets, partsOfLog, rowsOfText, setOfArgs, table } from '../scripts/base-table.mjs';

const ask = (over = {}) => ({ by: 'navy', kinds: ['ground', 'space', 'both'], sizes: ['assault', 'siege'], sectors: [5, 8, 12], hands: ['away', 'weak', 'average'], seeds: [1, 24], sat: false, set: null, ...over });
const flag = (set, name) => set[set.indexOf(`--${name}`) + 1];

test('nobody gets the full base and pilots the usual one; a siege is not flown at sector 5', () => {
  const sets = makeSets(ask());
  for (const set of sets) assert.equal(flag(set, 'bases'), flag(set, 'hands') === 'away' ? 'full' : 'usual');
  for (const set of sets) if (flag(set, 'sizes').includes('siege')) assert.ok(!flag(set, 'sectors').split(',').includes('5'), set.join(' '));
  assert.ok(sets.every((s) => !s.includes('--by')));
  // everything built, as the tests hold it: the Garage too, where there is a ground
  for (const s of sets) assert.equal(s.includes('--plus') ? flag(s, 'plus') : null, flag(s, 'hands') === 'away' && flag(s, 'kind') !== 'space' ? 'garage:light' : null);
});

test('above and below is flown the ways the spec measures, and no set is over 25 minutes', () => {
  const sets = makeSets(ask({ seeds: [1, 48] })), rows = sets.flatMap((s) => setOfArgs(s).cells.map((c) => `${flag(s, 'hands')} ${flag(s, 'kind')} ${c}`));
  for (const set of sets) assert.ok(fightsOf(set) <= MOST_FIGHTS && MOST_FIGHTS * 10 <= 25 * 60, `${fightsOf(set)}`);
  for (const way of ['ground', 'above']) assert.ok(rows.includes(`away both ${way} 12 siege`));
  assert.ok(rows.includes('weak both once 12 siege') && !rows.includes('weak both ground 8 assault'));
  for (const way of ['ground', 'above', 'once', 'between']) assert.ok(rows.includes(`average both ${way} 8 assault`));
  assert.ok(!rows.includes('average both above 12 assault'));
  // every fight is flown once: seeds split between sets add up
  const total = sets.reduce((n, s) => n + fightsOf(s), 0);
  assert.equal(total, 48 * (5 + 5 + 5 + 5 + 5 + 5 + 10 + 5 + 5 + 6));
});

test('the Bloom, the satellite and --set go to every set', () => {
  const sets = makeSets(ask({ by: 'bloom', sat: true, set: '{"a.js":{"B":1}}' }));
  for (const s of sets) assert.deepEqual([flag(s, 'by'), flag(s, 'plus').split('+')[0], flag(s, 'set')], ['bloom', 'sat:4', '{"a.js":{"B":1}}']);
});

const LINE = 'away    sector 8  assault full   won 21 of 24 ( 88%)  died   0%  tower fell  13%';
const ONCE = 'weak    once    sector 12 siege   usual +sat:4  won  9 of 24 ( 38%)  died   0%';

test('a log of remote gives each set its own arguments, so the parts of a row add up', () => {
  const log = [`=== basefight --hands away --kind space --seeds 1-24 (exit 0, 9 s) ===`, LINE, '    force: yours 0%', `=== basefight --hands away --kind space --seeds 25-48 (exit 0, 9 s) ===`, LINE.replace('21 of', '20 of'),
    `=== basefight --hands away --kind ground --seeds 1-24 (no result) ===`].join('\n');
  const { parts, failed } = partsOfLog(log), rows = join(parts);
  assert.equal(failed.length, 1);
  assert.deepEqual(rows.map((r) => [r.hands, r.kind, r.way, r.sector, r.size, r.won, r.of]), [['away', 'space', 'ground', 8, 'assault', 41, 48]]);
});

test('lines alone tell the place: a way or markers above and below, a cruiser space, else the ground', () => {
  assert.equal(rowsOfText(LINE)[0].kind, 'ground');
  assert.equal(rowsOfText(`${LINE}\n    cruiser: here in 24`)[0].kind, 'space');
  const [once] = rowsOfText(`${ONCE}\n    cruiser: here in 24`);
  assert.deepEqual([once.kind, once.way, once.sector, once.size, once.base, once.extra, once.sat, once.won, once.of], ['both', 'once', 12, 'siege', 'usual', '', true, 9, 24]);
  const [alone] = rowsOfText(LINE.replace('full ', 'full  +sat:4+garage:light '));
  assert.deepEqual([alone.sat, alone.garage, alone.extra], [true, true, '']);
  assert.throws(() => rowsOfText(LINE.replace('assault', 'raid   ')), /give remote's log/);
  assert.equal(join([[row()], [row({ sat: true })]]).length, 2);
});

test('every limit is read out of the tests that hold it', () => {
  const l = limits();
  assert.deepEqual(l.alone, { raid: [23], assault: [18, 20], siege: [10, 14], satAssault: [20, 22] });
  assert.deepEqual([l.weak.space.assault, l.weak.both.assault], [70, 70]);
  assert.deepEqual([l.average.ground.assault, l.average.space.assault, l.average.both.assault, l.average.both.siege], [90, 80, 80, 60]);
  assert.deepEqual([l.weak.ground.assault, l.weak.ground.late, l.weak.ground.siege, l.good.ground.siege, l.average.ground.raid], [70, 55, 35, 85, 90]);
});

const row = (over) => ({ hands: 'away', kind: 'ground', way: 'ground', size: 'assault', sector: 8, base: 'full', extra: '', sat: false, garage: true, won: 21, of: 24, ...over });

test('a figure outside its limit is marked with the limit beside it, scaled to the fights flown', () => {
  const l = limits();
  assert.deepEqual(limitFor(row(), l), { low: 0.75, high: 20 / 24, say: '18-20/24' });
  assert.equal(limitFor(row({ sat: true }), l).say, '20-22/24');
  assert.equal(limitFor(row({ sector: 5 }), l), null);
  assert.equal(limitFor(row({ hands: 'weak', base: 'usual', sector: 12 }), l).say, '>=55%');
  assert.equal(limitFor(row({ hands: 'away', base: 'usual' }), l), null);
  // no limit where no test holds one: another base, another sector, a satellite over the usual base
  assert.equal(limitFor(row({ garage: false }), l), null);
  assert.equal(limitFor(row({ kind: 'space', garage: false }), l).say, '18-20/24');
  for (const over of [{ kind: 'space', sector: 5 }, { kind: 'both', sector: 5 }, { sat: true }]) assert.equal(limitFor(row({ hands: 'average', base: 'usual', ...over }), l), null);
  assert.equal(limitFor(row({ hands: 'weak', base: 'usual', kind: 'space' }), l).say, '>=70%');
  const text = table([row(), row({ sector: 12, won: 19 })], { limits: l });
  assert.match(text, /21\/24 ! 18-20\/24/);
  assert.doesNotMatch(text, /19\/24 !/);
});

test('a change is marked when it is over two standard errors of the difference', () => {
  assert.equal(beyondChance({ won: 12, of: 24 }, { won: 21, of: 24 }), true);
  assert.equal(beyondChance({ won: 18, of: 24 }, { won: 21, of: 24 }), false);
  assert.equal(beyondChance({ won: 24, of: 24 }, { won: 24, of: 24 }), false);
  const text = table([row({ won: 12 })], { limits: limits(), against: [row({ won: 21 })] });
  assert.match(text, /12\/24 ! 18-20\/24 -9\*/);
});
