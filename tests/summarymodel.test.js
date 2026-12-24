// What the run-over screen says (src/ui/summarymodel.js; the run-over design, Part 1): the hero line for each kind of
// run, the wake, what the run brought (rank, mastery, the front), the squadron, the pilots' news and the Details.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEWS_FACE, WAKE_MAX, summaryModel } from '../src/ui/summarymodel.js';
import { mergeSummary } from '../src/sim/run.js';

const summary = (over = {}) => ({ ...mergeSummary({ sector: 3, score: 4340, best: 9000, sectorsCleared: 2, kills: 14, credits: 654, fromScore: 434, fromSectors: 200, fromChips: 20 }), was: 9000, ...over });
const war = (over = {}) => ({ name: 'Varga Shoals', side: 'compact', from: 22, to: 36, runs: 9, weight: 1, reasons: [], pilots: [], squadron: [], resolved: null, ...over });
const text = (runs) => runs.map((r) => (typeof r === 'string' ? r : r.b)).join('');
const under = (hero) => hero.under.map(text);
const details = (m) => Object.fromEntries(m.details.map((s) => [s.title, Object.fromEntries(s.rows)]));

test('nothing earned: the sector as the hero, no line saying it twice, zeros left out, nothing brought', () => {
  const m = summaryModel(mergeSummary({ sector: 1, best: 57393 }));
  assert.equal(m.hero.kind, 'sector');
  assert.equal(m.hero.big, 'Sector 1');
  assert.deepEqual(under(m.hero), ['Your best score is 57,393']);
  assert.equal(m.reached, null);
  assert.equal(m.kills, 0);
  assert.equal(m.credits, 0);
  assert.deepEqual([m.brought, m.crew, m.news.lines, m.word], [[], [], [], null]);
  assert.equal(m.details.find((s) => s.title === 'Credits').note, 'Nothing earned this time.');
  assert.deepEqual(under(summaryModel(mergeSummary({ sector: 1 })).hero), [], 'no best yet: no line');
});

test('a score, and a new best with what it beat; a summary saved without `was`, or a first best, says no "more than"', () => {
  const plain = summaryModel(summary());
  assert.deepEqual([plain.hero.kind, plain.hero.big, plain.hero.crown, plain.reached], ['score', '4,340', null, 3]);
  assert.deepEqual(under(plain.hero), ['Your best is 9,000']);
  const best = summaryModel(summary({ score: 84210, best: 84210, newBest: true, was: 57393 }));
  assert.deepEqual([best.hero.kind, best.hero.tone, best.hero.crown, best.hero.count], ['best', 'gold', 'New best', 84210]);
  assert.deepEqual(under(best.hero), ['26,817 more than your last best']);
  assert.deepEqual(under(summaryModel(summary({ newBest: true, was: 0 })).hero), []);
  const old = mergeSummary({ score: 30500, best: 30500, newBest: true, sector: 8 });
  assert.equal(Object.hasOwn(old, 'was'), false, 'a missing best-before stays missing');
  assert.deepEqual(under(summaryModel(old).hero), []);
});

test('a war won and lost: the war is the hero, the score under it, and no front bar; a war held keeps its bar', () => {
  const resolved = { won: true, runs: 17, path: [10, 100], next: 'Cinder Reach' };
  const won = summaryModel(summary({ war: war({ to: 100, resolved }), newBest: true }));
  assert.deepEqual([won.hero.kind, won.hero.tone, won.hero.big], ['won', 'gold', 'War won']);
  assert.deepEqual(under(won.hero), ['Varga Shoals is yours after 17 runs. Next front: Cinder Reach.', 'Score 4,340, a new best']);
  assert.ok(!won.brought.some((b) => b.kind === 'front'));
  const lost = summaryModel(summary({ score: 0, war: war({ to: -100, resolved: { ...resolved, won: false, runs: 1 } }) }));
  assert.deepEqual([lost.hero.kind, lost.hero.tone, lost.hero.big], ['lost', 'danger', 'War lost']);
  assert.deepEqual(under(lost.hero), ['Varga Shoals has fallen after 1 run. Next front: Cinder Reach.'], 'no score, no score line');
  assert.equal(lost.reached, 3, 'the hero does not say the sector, so the wake does');
  const [held] = summaryModel(summary({ war: war({ from: 5, to: 5 }) })).brought;
  assert.deepEqual([held.title, held.dir, held.lo, held.hi, held.now], ['The front held', 'held', 52.5, 52.5, 52.5]);
});

test('the front in words over its bar, forward and back, the rival named', () => {
  const front = (from, to, side = 'compact') => summaryModel(summary({ war: war({ from, to, side }) })).brought.at(-1);
  assert.deepEqual([front(22, 36).title, front(22, 36).dir, front(22, 36).lo, front(22, 36).hi, front(22, 36).now], ['The front moved forward 14', 'fwd', 61, 68, 68]);
  assert.deepEqual([front(-7, -12).title, front(-7, -12).dir, front(-7, -12).now], ['The front fell back 5', 'back', 44]);
  assert.equal(front(0, 5).rivalName, 'Hegemony');
  assert.equal(front(0, 5, 'hegemony').rivalName, 'Compact');
});

test('the wake marks the sectors passed, smaller past 18, at most 40', () => {
  const wake = (sector) => summaryModel(summary({ sector })).wake;
  assert.deepEqual(wake(1), { passed: 0, many: false });
  assert.deepEqual(wake(18), { passed: 17, many: false });
  assert.deepEqual(wake(19), { passed: 18, many: true });
  assert.deepEqual(wake(200), { passed: WAKE_MAX - 1, many: true });
});

test('your rank: the title, a promotion said as one, the bar and what is left; none at the top', () => {
  const rank = (standing) => summaryModel(summary({ standing })).brought[0];
  const held = rank({ side: 'compact', gained: 3, points: 104, rank: 4, reached: false });
  assert.deepEqual([held.title, held.up, held.note, held.bar], ['Captain', false, '46 standing to Major', { now: 8, was: 2 }]);
  const up = rank({ side: 'compact', gained: 54, points: 104, rank: 4, reached: true });
  assert.deepEqual([up.title, up.up, up.bar], ['Promoted to Captain', true, { now: 8, was: null }]);
  const top = rank({ side: 'hegemony', gained: 12, points: 420, rank: 10, reached: false });
  assert.deepEqual([top.title, top.bar, top.note], ['Grand Marshal', null, null]);
  assert.deepEqual(summaryModel(summary({ standing: null })).brought, []);
});

test("mastery is one ship's: the one that reached a rank, else the most gained, the others counted; none left at the top", () => {
  const line = (ship, gained, points, rank, reached = false) => ({ ship, gained, points, rank, reached });
  const part = (...mastery) => summaryModel(summary({ mastery })).brought[0];
  const most = part(line('gunship', 2, 12, 1), line('interceptor', 5, 5, 0));
  assert.deepEqual([most.title, most.note, most.more], ['Interceptor mastery', '5 points to mastery 1', 'and 1 more ship']);
  const up = part(line('gunship', 2, 30, 2, true), line('interceptor', 9, 9, 0), line('wayfarer', 1, 1, 0));
  assert.deepEqual([up.title, up.up, up.note, up.more], ['Gunship mastery 2', true, '30 points to mastery 3', 'and 2 more ships']);
  const top = part(line('tendership', 4, 72, 3, true));
  assert.deepEqual([top.title, top.bar, top.note, top.more], ['Tender mastery 3', null, null, null]);
});

test('a ship with no perks yet has no mastery to show: neither on the face nor in the Details', () => {
  const m = summaryModel(summary({ standing: null, mastery: [{ ship: 'grafter', gained: 9, points: 13, rank: 1, reached: true }, { ship: 'wayfarer', gained: 2, points: 2, rank: 0, reached: false }] }));
  assert.equal(m.brought.find((b) => b.kind === 'mastery').title, 'Wayfarer mastery');
  assert.ok(!JSON.stringify([m.brought, m.details]).includes('Grafter'));
});

test('the squadron as people, a card for each fate, a mate with no kills said without them', () => {
  const squadron = [
    { id: 'a', name: 'Ana Voss', callsign: 'KITE', kills: 11, fate: 'flew' },
    { id: 'b', name: 'Piers Hallam', callsign: 'XENON', kills: 1, fate: 'downed', out: 2 },
    { id: 'c', name: 'Odile Marsh', callsign: 'PLUMB', kills: 0, fate: 'killed' },
  ];
  assert.deepEqual(summaryModel(summary({ war: war({ squadron }) })).crew, [
    { callsign: 'KITE', small: 'Ana Voss · 11 kills', fate: 'flew', word: 'Came home' },
    { callsign: 'XENON', small: 'Piers Hallam · 1 kill', fate: 'downed', word: 'Shot down, back in 2 runs' },
    { callsign: 'PLUMB', small: 'Odile Marsh', fate: 'killed', word: 'Killed' },
  ]);
});

test("other pilots' news: your side's first, two lines and a count; a mate's downing said on their card only", () => {
  const pilots = [
    { id: 'a', side: 'hegemony', name: 'Aldrek Ashgrave', callsign: 'ANVIL', what: 'killed' },
    { id: 'b', side: 'hegemony', name: 'Borek Brask', callsign: 'KILN', what: 'downed', out: 2 },
    { id: 'c', side: 'compact', name: 'Lisette Lucerne', callsign: 'LARK', what: 'promoted', tier: 'veteran' },
    { id: 'd', side: 'compact', name: 'Neve Novaline', callsign: 'HALO', what: 'joined', tier: 'rookie' },
    { id: 'm', side: 'compact', name: 'Bram Teo', callsign: 'ORCA', what: 'downed', out: 2 },
  ];
  const m = summaryModel(summary({ war: war({ pilots, squadron: [{ id: 'm', name: 'Bram Teo', callsign: 'ORCA', kills: 0, fate: 'downed', out: 2 }] }) }));
  assert.equal(m.news.lines.length, NEWS_FACE);
  assert.deepEqual(m.news.lines.map((n) => `${n.callsign} ${n.text}`), ['LARK is now a veteran', 'HALO joined your side, a rookie']);
  assert.equal(m.news.more, 2);
  assert.deepEqual(details(m).Pilots, {
    'LARK (Lisette Lucerne)': 'is now a veteran', 'HALO (Neve Novaline)': 'joined your side, a rookie',
    'ANVIL (Aldrek Ashgrave)': 'of the Hegemony was killed', 'KILN (Borek Brask)': 'of the Hegemony was shot down, out 2 runs',
  });
});

test('flying for no side: the wake, the score and the mastery, no rank, front or squadron', () => {
  const m = summaryModel(summary({ mastery: [{ ship: 'wayfarer', gained: 6, points: 19, rank: 1, reached: false }] }));
  assert.deepEqual(m.brought.map((b) => b.kind), ['mastery']);
  assert.deepEqual([m.crew, m.news.lines], [[], []]);
});

test("the Details: the credits by source, below zero too, what moved the front and its sums, standing and every ship's mastery", () => {
  const m = summaryModel(summary({
    credits: -346, fromScore: 312, fromSectors: 250, fromChips: 0, fromRescues: 200, fromTwists: 90, fromWar: 500, spent: 1408,
    standing: { side: 'compact', gained: 5, points: 152, rank: 5, reached: true },
    mastery: [{ ship: 'gunship', gained: 2, points: 12, rank: 1, reached: true }, { ship: 'interceptor', gained: 3, points: 3, rank: 0, reached: false }],
    war: war({ from: 10, to: 18, weight: 0.75, reasons: [{ key: 'rivalCleared', count: 2, move: 14 }, { key: 'frontLost', count: 1, move: -9 }, { key: 'borderCleared', count: 1, move: 3.5 }] }),
  }));
  const d = details(m);
  assert.equal(m.credits, -346);
  assert.deepEqual(d['The run'], { 'Sectors cleared': '2', 'Best score': '9,000' });
  assert.deepEqual(d['Credits −346'], { Score: '+312', 'Sectors cleared': '+250', 'Twists and bounties': '+90', Rescues: '+200', 'The war': '+500', 'Warp shop': '−1,408' });
  assert.deepEqual(d['The front · Varga Shoals'], {
    '2 rival sectors cleared': '+14', '1 front line lost': '−9', '1 border cleared': '+3.5', 'A short run': '×0.75', 'The line now': '+18 of 100', 'Runs in this war': '9',
  });
  assert.deepEqual(d['Rank and mastery'], { 'Standing · Compact': '+5 · 152 in all', 'Mastery · Gunship': '+2 · rank 1 reached', 'Mastery · Interceptor': '+3 · 3 in all' });
});

test("a resolved war's Details: its runs, the line's path (cut ones starting with …) and the next front", () => {
  const front = (resolved) => details(summaryModel(summary({ war: war({ to: 100, resolved }) })))['The front · Varga Shoals'];
  const d = front({ won: true, runs: 4, path: [10, 40, 70, 100], next: 'Cinder Reach' });
  assert.deepEqual([d['War won'], d["The line's path"], d['Next front']], ['in 4 runs', '0 → +10 → +40 → +70 → +100', 'Cinder Reach']);
  assert.equal(front({ won: false, runs: 41, path: [10, 100], next: 'X' })["The line's path"], '… → +10 → +100');
});

test("a pilot's line wears their side's mark, your own side's the ally's", () => {
  const word = (side) => summaryModel(summary({ war: war(), word: { callsign: 'KITE', side, text: 'Home.' } })).word;
  assert.equal(word('compact').mark, 'ally');
  assert.equal(word('hegemony').mark, 'hegemony');
  assert.equal(summaryModel(summary({ word: null })).word, null);
});

test('a saved summary keeps a whole pilot line and its best-before, and drops a broken one', () => {
  const word = { callsign: 'VESPER', side: 'compact', text: 'Out already?' };
  assert.deepEqual(mergeSummary({ word, was: 12.7 }).word, word);
  assert.equal(mergeSummary({ was: 12.7 }).was, 12);
  for (const bad of [{ ...word, side: 'x' }, { ...word, text: '' }, { side: 'compact', text: 'hi' }, 'line', 4]) assert.equal(mergeSummary({ word: bad }).word, null, JSON.stringify(bad));
});
