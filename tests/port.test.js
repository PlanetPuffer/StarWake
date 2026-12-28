// The trade port on Cairn's cliff (the port's design, 2026-12-26, §3): what it costs and pays, when it is paid, that a hit breaks its
// top level alone, how raids go for it, and that it stands where it is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleAlone, worthTaking } from '../src/sim/baseattack.js';
import { PORT_PAYS, PORT_PRICES, breakAt, fall, keysOf, mergeBase, newBase, portPays, sceneOf, standingOf, thingAt, tryAct, yardOn } from '../src/sim/base.js';
import { atWarp, advanceRun, createRun, endRun, mergeSummary, restartSector, routeCards, runCredits } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { summaryModel } from '../src/ui/summarymodel.js';

const port = (level, broken) => ({ ...newBase(), port: { level, ...(broken && { broken }) } });
const act = (base, what, wallet) => tryAct(base, { do: what, at: 'port' }, wallet);
/** A sector over, as the run reads one. */
const over = (extra = {}) => ({
  score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null, battleOver: null, battleStatus: () => null,
  player: { alive: true, dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 }, ...extra,
});
const runOn = (base, seed = 5) => ({ ...createRun(seed, [], 'wayfarer', 'compact'), base, boss: null, territory: { kind: 'open', sides: ['rogue'] } });
const progressOf = (base) => ({ ...startingProgress(1), base });
const on = (run, sim = over()) => { const r = atWarp(run, sim); return { ...advanceRun(r, sim, routeCards(r)[0]), boss: null, territory: { kind: 'open', sides: ['rogue'] } }; };

test('five levels, 800 to 9,000, paying 10 to 100 a sector', () => {
  assert.deepEqual([[...PORT_PRICES], [...PORT_PAYS]], [[800, 1800, 4000, 6000, 9000], [0, 10, 25, 50, 75, 100]]);
  let base = newBase();
  assert.equal(portPays(base), 0);
  for (let level = 1; level <= 5; level++) {
    const r = act(base, level === 1 ? 'buy' : 'improve');
    assert.deepEqual([r.ok, r.cost], [true, PORT_PRICES[level - 1]]);
    base = r.base;
    assert.deepEqual([thingAt(base, 'port').level, portPays(base)], [level, PORT_PAYS[level]]);
  }
  assert.deepEqual(act(base, 'improve').why, { most: true });
  assert.deepEqual(act(base, 'buy').why, { taken: true });
  assert.deepEqual(act(newBase(), 'buy', 700), { ok: false, why: { short: 100 }, cost: 800 });
});

test('broken, it pays what the level under it pays, is mended for a quarter of the top level alone, and improved only then', () => {
  for (let level = 1; level <= 5; level++) {
    const hit = breakAt(port(level), 'port');
    assert.equal(portPays(hit), PORT_PAYS[level - 1]);
    assert.equal(act(hit, 'fix').cost, PORT_PRICES[level - 1] / 4);
    assert.deepEqual(act(hit, 'fix').base, port(level));
    assert.deepEqual(act(hit, 'improve').why, { fixFirst: true });
    assert.deepEqual(breakAt(hit, 'port'), hit, 'nothing more of it can break');
    assert.equal(act(fall(port(level), 'compact'), 'fix').cost, PORT_PRICES[level - 1] / 8, 'by the tower’s fall');
  }
  const shop = { ...port(3, true), lots: { l1: { id: 'workshop', level: 2 } } };
  assert.equal(act(shop, 'fix').cost, 800, 'less the Workshop’s 20%');
});

test('it is never salvaged, moved or put in the store', () => {
  for (const base of [port(5), port(5, true)]) for (const a of [{ do: 'salvage' }, { do: 'move', to: 'store' }, { do: 'move', to: 'l1' }, { do: 'line', to: 0 }]) assert.equal(tryAct(base, { ...a, at: 'port' }).ok, false, a.do);
});

test('the yard and Fix all mend it as anything else, and the scene shows what is mended', () => {
  const base = { ...port(4, true), lots: { l1: { id: 'builders', level: 3 } } };
  assert.deepEqual(sceneOf(base).port, { level: 4, broken: true, mending: true });
  assert.deepEqual(yardOn(base).port, { level: 4 });
  assert.deepEqual(tryAct(base, { do: 'fixAll' }).base.port, { level: 4 });
  assert.equal(sceneOf(newBase()).port, null);
});

test('an old save has none; a damaged one is repaired', () => {
  assert.equal(mergeBase({ starts: 2 }).base.port, null);
  for (const bad of [4, 'x', {}, { level: 0 }, { level: 6 }, { level: 2.5 }, { broken: true }]) assert.equal(mergeBase({ port: bad }).base.port, null, JSON.stringify(bad));
  for (const good of [{ level: 5 }, { level: 1, broken: true }, { level: 3, broken: 'fell' }]) assert.deepEqual(mergeBase({ port: { ...good, junk: 1 } }).base.port, good);
});

test('paid once a cleared sector as it is left, by the port as it then stands; nothing for one lost or for the time in it', () => {
  const run = runOn(port(3)), progress = progressOf(port(3)), zero = runCredits(runOn(newBase()), over());
  assert.equal(runCredits(run, over()) - zero, 0, 'not yet left');
  const left = atWarp(run, over());
  assert.equal(runCredits(left, over()) - zero, 50, 'for the wallet at that warp');
  assert.equal(atWarp(left, over()).portPay, 50, 'asked again, or back from a visit, once');
  assert.equal(on(on(run)).portPay, 100);
  assert.equal(endRun(run, over(), progress).summary.fromPort, 50, 'closed or shot down after the clear, before the gate');
  assert.equal(endRun(left, over(), progress).summary.fromPort, 50, 'and at the gate, once');
  assert.equal(endRun(run, over({ cleared: false }), progress).summary.fromPort, 0, 'a sector lost pays nothing');
  const twice = endRun(on(run), over({ cleared: false }), progress);
  assert.deepEqual([twice.summary.fromPort, twice.progress.credits - progress.credits], [50, twice.summary.credits], 'and it is banked');
  assert.equal(restartSector(on(run), {}).portPay, 50, 'a sector begun again keeps what the ones behind paid');
  assert.equal(endRun(runOn(null), over(), progress).summary.fromPort, 0, 'a run with no base');
});

test('improved or fixed at the gate, it pays the more from the next sector, never for those flown', () => {
  const left = atWarp(runOn(port(1)), over());
  const next = advanceRun({ ...left, base: port(5) }, over(), routeCards(left)[0]);
  assert.equal(next.portPay, 10);
  assert.equal(atWarp(next, over()).portPay, 110);
});

test('hit in the fight just won it pays a level less, though the yard mends it at that gate, and an attack skipped at that warp has not touched it', () => {
  const yard = { lots: { l1: { id: 'builders', level: 3 } } }, base = { ...port(4), ...yard }, by = 'hegemony';
  const settled = { over: 'won', towerShare: () => 1, settle: () => ({ by, fell: false, broken: 1, base: breakAt(base, 'port') }) };
  const left = atWarp({ ...runOn(base), fight: { by } }, over({ baseFight: settled, groundFight: settled }));
  assert.deepEqual([left.portPay, left.base.port], [50, { level: 4 }]);
  assert.deepEqual(left.yardMended, { at: 'port', thing: 'port' });
});

test('in an attack skipped it is one thing inside the wall, hit once at most; broken, or with a level standing, it is worth coming for or not', () => {
  const some = { ...port(5), lots: { l1: { id: 'homes', level: 1 } }, spots: { i1: { id: 'mortar', level: 1 }, o1: { id: 'mortar', level: 1 } } };
  let hits = 0, outside = 0;
  for (let seed = 0; seed < 400; seed++) {
    const { base } = settleAlone(some, { by: 'compact', force: 2, seed });
    if (base.port.broken) hits++;
    if (base.spots.o1.broken) outside++;
    assert.equal(base.port.level, 5);
    const again = settleAlone({ ...port(5, true) }, { by: 'compact', force: 9, seed });
    assert.deepEqual([again.base.port, again.broken], [{ level: 5, broken: true }, Math.min(1, again.broken)], 'broken already it is not picked');
  }
  assert.ok(hits > 20 && outside > 2 * hits, `${hits} hits on the port, ${outside} on a gun outside`);
  assert.deepEqual([worthTaking(port(2, true)), worthTaking(port(1, true)), worthTaking(newBase())], [true, false, false]);
  assert.ok(keysOf(port(1)).includes('port') && standingOf(port(1)).includes('port'));
});

test('the run-over screen says what it paid, only when it did', () => {
  const rows = (s) => summaryModel(mergeSummary(s)).details.flatMap(({ rows: r }) => r).filter(([label]) => label === 'Trade port');
  assert.deepEqual(rows({ fromPort: 250, fromSectors: 500, credits: 750 }), [['Trade port', '+250']]);
  assert.deepEqual(rows({ fromSectors: 500, credits: 500 }), []);
});
