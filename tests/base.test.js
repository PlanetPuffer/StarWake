// What the save says of your base (src/sim/base.js): every price, limit and refusal, `Fix all`, the save's repair, and
// that no order of acts ever gains a credit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS, DEFENCES, SHIP_PRICES, SPOT_AT, TAUGHT, ZONES, allowed, baseAct, breakAt, brokenIn, fall, fixAll, keysOf, mergeBase, movesFor, newBase,
  placeOf, sceneOf, thingAt, tookOff, tryAct, yardOn, yardWork,
} from '../src/sim/base.js';
import { createRng } from '../src/core/rng.js';
import { mergeProgress, resetProgress } from '../src/sim/progress.js';
import { piecesOf } from '../src/render/base/build.js';

/** `acts` done in turn, each of which must be allowed; with `cost`, what they took in all. */
function run(base, ...acts) {
  let cost = 0;
  for (const act of acts) {
    const r = tryAct(base, act);
    assert.ok(r.ok, `${JSON.stringify(act)}: ${JSON.stringify(r.why)}`);
    base = r.base;
    cost += r.cost;
  }
  return { base, cost };
}
const buy = (at, id) => ({ do: 'buy', at, id }), up = (at) => ({ do: 'improve', at }), fix = (at) => ({ do: 'fix', at }), salvage = (at) => ({ do: 'salvage', at }), move = (at, to) => ({ do: 'move', at, to });
const price = (base, act) => tryAct(base, act).cost;
const why = (base, act, wallet) => tryAct(base, act, wallet).why;
/** A base with these lots and walls, built by buying them. */
const built = ({ lots = {}, walls = 0 } = {}) => {
  const acts = [];
  Object.entries(lots).forEach(([id, level], i) => { acts.push(buy(`l${i + 1}`, id)); for (let n = 1; n < level; n++) acts.push(up(`l${i + 1}`)); });
  for (let n = 1; n <= walls; n++) acts.push(buy(`wall${n}`));
  return run(newBase(), ...acts).base;
};
const lotOf = (base, id) => Object.keys(base.lots).find((l) => base.lots[l].id === id);

test('an old save gets the free start and loses nothing; a base with its free guns salvaged is not given them again', () => {
  for (const saved of [undefined, null, 4, 'x', {}, { starts: 'many' }, { starts: -2 }]) assert.deepEqual(mergeBase(saved), { base: newBase(), paidBack: 0 }, JSON.stringify(saved));
  const old = mergeProgress({ credits: 1234, best: 900, base: { starts: 2 } }, 7);
  assert.deepEqual([old.base, old.credits, old.best], [{ ...newBase(), starts: 2 }, 1234, 900]);
  const bare = run(breakAt(breakAt(newBase(), 's1'), 's3'), salvage('s1'), salvage('s3'));
  assert.equal(bare.cost, 0, 'the two given are salvaged for nothing');
  assert.deepEqual(mergeBase(bare.base).base.spots, {});
});

test('take-offs are counted while the comms still teach them, and no further', () => {
  let base = newBase();
  for (let i = 1; i <= 5; i++) assert.equal((base = tookOff(base)).starts, Math.min(TAUGHT, i));
  assert.equal(mergeBase({ starts: 99 }).base.starts, TAUGHT);
  assert.equal(resetProgress({ ...mergeProgress(null, 7), base }, 8).base.starts, TAUGHT, 'a fresh start has not forgotten how to fly');
});

test('every price: a defence at 1, 1.5 and 3 times its first; buildings, wall, armour and ships as listed', () => {
  assert.deepEqual(DEFENCES, { flak: 300, fieldgun: 400, popup: 500, pointdef: 500, smokegun: 500, mortar: 600, repairrig: 800, rocketcarrier: 900, battery: 900, flakbattery: 1000, beamtower: 1400, generator: 3000 });
  assert.deepEqual(BUILDINGS, { homes: [800, 4000, 12000], hangar: [3000, 12000, 36000], power: [1500, 5000, 13000], workshop: [1200, 4000, 10000], radar: [800, 3000, 8000], builders: [1500, 5000, 12000], gunnery: [1500, 5000, 13000], beacon: [2000, 6000, 14000], medical: [1000, 3500, 9000] });
  const b = built();
  assert.deepEqual([price(b, buy('o1', 'mortar')), price(run(b, buy('o1', 'mortar')).base, up('o1')), price(run(b, buy('o1', 'mortar'), up('o1')).base, up('o1'))], [600, 900, 1800]);
  assert.deepEqual(why(run(b, buy('o1', 'mortar'), up('o1'), up('o1')).base, up('o1')), { most: true });
  assert.equal(run(b, buy('wall2'), up('wall2'), up('wall2')).cost, 300 + 900 + 2400);
  assert.equal(run(b, buy('tower'), up('tower')).cost, 4000 + 12000);
  assert.equal(run(b, buy('ship', 'interceptor'), up('ship0'), up('ship0')).cost, 1500 * 5.5);
  assert.equal(SHIP_PRICES.grafter, 3000);
});

test('Homes allow 4, 10, 18 and 26 defences, the free two among them; broken they allow four', () => {
  let { base } = run(newBase(), buy('o1', 'mortar'), buy('o2', 'popup'));
  assert.equal(allowed(base, 'defences'), 4);
  assert.deepEqual(why(base, buy('o3', 'popup')), { need: 'homes', level: 1 });
  base = run(base, buy('l1', 'homes'), buy('o3', 'popup')).base;
  for (const [level, n] of [[1, 10], [2, 18], [3, 26]]) assert.equal(allowed(level === 1 ? base : run(base, ...Array(level - 1).fill(up('l1'))).base, 'defences'), n);
  const hurt = breakAt(base, 'l1');
  assert.equal(allowed(hurt, 'defences'), 4);
  assert.deepEqual(why(hurt, buy('o4', 'popup')), { broken: 'homes' });
  assert.deepEqual(why(hurt, up('l1')), { fixFirst: true });
  const gun = breakAt(hurt, 'o1');
  assert.deepEqual(why(gun, fix('o1')), { broken: 'homes' }, 'nothing above what it still allows is fixed');
  run(gun, fix('l1'), fix('o1'));
});

test('the Power station, the Workshop and the Hangar limit their own; one of each building; nothing stands where it may not', () => {
  const b = built({ lots: { homes: 3 } });
  assert.deepEqual(why(b, buy('w1', 'beamtower')), { wall: 1 });
  assert.deepEqual(why(run(b, buy('wall1')).base, buy('w1', 'beamtower')), { need: 'power', level: 1 });
  assert.deepEqual(why(b, buy('i1', 'generator')), { need: 'power', level: 1 });
  assert.deepEqual(why(b, buy('i1', 'repairrig')), { need: 'workshop', level: 1 });
  const ships = run(b, buy('ship', 'wayfarer'), buy('ship', 'wayfarer')).base;
  assert.deepEqual(why(ships, buy('ship', 'wayfarer')), { need: 'hangar', level: 1 });
  assert.deepEqual(why(b, buy('l2', 'homes')), { built: true });
  assert.deepEqual(why(b, buy('l1', 'radar')), { taken: true });
  assert.deepEqual(why(b, buy('o1', 'flak')), { zone: true });
  assert.deepEqual(why(b, buy('l2', 'flak')), { zone: true });
  assert.deepEqual(why(b, buy('nowhere', 'flak')), { zone: true });
});

test('a gun goes on a section that is built and whole; broken, it takes the gun down, mended after it and not salvaged from under it', () => {
  const b = built({ walls: 1 }), armed = run(b, buy('w1', 'fieldgun')).base;
  assert.deepEqual(why(b, buy('w2', 'fieldgun')), { wall: 2 });
  const down = breakAt(armed, 'wall1');
  assert.ok(down.walls[1].broken && down.spots.w1.broken);
  assert.deepEqual(why(down, fix('w1')), { wallFirst: 1 });
  assert.deepEqual(why(down, salvage('wall1')), { gunOn: true });
  run(down, move('w1', 'o1'), fix('o1'), salvage('wall1'));
  run(down, fix('wall1'), fix('w1'));
});

test('moving is free, whole or broken, to a free spot that takes it', () => {
  const b = built({ walls: 2 });
  const to = movesFor(b, 's1');
  assert.ok(to.includes('w1') && to.includes('i1') && to.includes('s2') && !to.includes('w3') && !to.includes('o1') && !to.includes('s3'));
  assert.ok(to.every((at) => ZONES[SPOT_AT[at].zone].includes('flak')));
  const r = run(breakAt(b, 's1'), move('s1', 'i2'));
  assert.deepEqual([r.cost, r.base.spots.i2], [0, { id: 'flak', level: 1, free: true, broken: true }]);
  assert.deepEqual(movesFor(b, 'wall1'), []);
  assert.deepEqual(why(b, move('s1', 's3')), { zone: true });
});

test('a broken thing is fixed for a quarter of all it cost, or salvaged for a quarter of what was paid', () => {
  const b = run(built(), buy('o1', 'mortar'), up('o1')).base, hurt = breakAt(b, 'o1');
  assert.deepEqual(why(b, fix('o1')), { unknown: true });
  assert.deepEqual(why(b, salvage('o1')), { unknown: true }, 'a whole thing is moved, not sold');
  assert.equal(price(hurt, fix('o1')), Math.ceil((600 + 900) / 4));
  assert.equal(price(hurt, salvage('o1')), -Math.floor((600 + 900) / 4));
  assert.equal(price(breakAt(b, 's1'), fix('s1')), 75, 'a free gun’s first level counts as 300 when fixed');
  assert.equal(price(breakAt(b, 's1'), salvage('s1')), -0, 'and is salvaged for nothing');
  assert.equal(price(breakAt(run(b, up('s1')).base, 's1'), salvage('s1')), -Math.floor(450 / 4), '…but for a quarter of what its improving cost');
  const off = run(built({ lots: { workshop: 2 } }), buy('o1', 'mortar')).base;
  assert.equal(price(breakAt(off, 'o1'), fix('o1')), 600 / 4 * 0.8);
  assert.equal(price(breakAt(breakAt(off, 'o1'), 'l1'), fix('o1')), 150, 'a broken Workshop takes nothing off');
});

test('the tower’s fall marks what stood, at an eighth; what was broken keeps its quarter; whole, the mark is gone', () => {
  const b = run(built({ walls: 1 }), buy('w1', 'flak'), buy('tower'), buy('ship', 'gunship'), buy('o1', 'mortar')).base;
  const after = fall(breakAt(b, 'o1'), 'compact');
  assert.equal(after.fell, 'compact');
  assert.equal(after.quiet, 6);
  assert.deepEqual([after.walls[1].broken, after.spots.w1.broken, after.spots.o1.broken, after.tower.broken, after.ships[0].broken, after.spots.s1.broken], ['fell', 'fell', true, 'fell', 'fell', 'fell']);
  assert.equal(price(after, fix('wall1')), Math.ceil(300 / 8));
  assert.equal(price(after, fix('o1')), 150);
  assert.equal(price(after, fix('tower')), 500);
  assert.equal(price(after, salvage('tower')), -1000);
  const again = breakAt(run(after, fix('wall1')).base, 'wall1');
  assert.equal(price(again, fix('wall1')), 75);
  assert.equal(brokenIn(after), keysOf(after).length, 'all that stood');
});

test('Fix all pays Workshop, Homes, Power, Hangar, yard, walls, then the cheapest, and stops where the wallet does', () => {
  let b = built({ lots: { homes: 1, workshop: 1, builders: 1, radar: 1 }, walls: 1 });
  b = run(b, buy('w1', 'flak'), buy('o1', 'mortar')).base;
  for (const at of ['o1', 'wall1', lotOf(b, 'homes'), lotOf(b, 'radar'), lotOf(b, 'builders'), lotOf(b, 'workshop'), 's1']) b = breakAt(b, at);
  const all = fixAll(b);
  assert.deepEqual(all.keys, [lotOf(b, 'workshop'), lotOf(b, 'homes'), lotOf(b, 'builders'), 'wall1', 's1', 'w1', 'o1', lotOf(b, 'radar')]);
  assert.equal(all.cost, 300 + 180 + 338 + 68 + 68 + 68 + 135 + 180, 'the Workshop whole, all after it cheaper');
  const some = tryAct(b, { do: 'fixAll' }, 850);
  assert.ok(some.ok);
  assert.equal(some.cost, 300 + 180 + 338);
  assert.deepEqual(why(b, { do: 'fixAll' }, 100), { short: 200 });
  assert.deepEqual(why(newBase(), { do: 'fixAll' }), { unknown: true });
});

test('a wallet that is short is told by how much, and pays nothing', () => {
  const p = { ...mergeProgress(null, 7), credits: 550 };
  assert.deepEqual(baseAct(p, buy('l1', 'homes')).why, { short: 250 });
  const r = baseAct(p, buy('o1', 'popup'));
  assert.deepEqual([r.ok, r.progress.credits, r.progress.base.spots.o1], [true, 50, { id: 'popup', level: 1 }]);
  assert.equal(p.credits, 550);
});

test('a damaged save is repaired: the unknown dropped, the misplaced moved or paid back', () => {
  const { base, paidBack } = mergeBase({
    spots: {
      zz: { id: 'flak', level: 1 }, i1: { id: 'cannon', level: 1 }, i2: { id: 'flak', level: 9 }, i3: { id: 'beamtower', level: 1 }, w2: { id: 'flak', level: 1 },
      w3: { id: 'flak', level: 1, broken: 'yes' }, s1: { id: 'mortar', level: 1, free: true }, s2: { id: 'flak', level: 1, free: true }, s3: { id: 'flak', level: 1, free: true }, s4: { id: 'flak', level: 1, free: true },
    },
    lots: { l1: { id: 'homes', level: 1 }, l2: { id: 'homes', level: 2, broken: true }, l3: { id: 'flak', level: 1 } },
    walls: { 3: { level: 1, broken: true }, 4: { level: 1, broken: 1 }, 9: { level: 1 } },
    ships: [{ ship: 'kite', level: 1 }, ...Array(17).fill({ ship: 'wayfarer', level: 1 })],
    tower: { level: 1 }, quiet: 99, yard: { cleared: -3, next: 'o1' }, fell: 'compact',
  });
  assert.equal(base.spots.zz, undefined);
  assert.equal(base.spots.i1?.id === 'cannon', false);
  assert.ok(base.spots.w3.broken, 'a gun on a broken section is broken');
  assert.equal(Object.values(base.spots).filter((t) => t.free).length, 2);
  assert.ok(Object.values(base.spots).every((t) => !t.free || t.id === 'flak'));
  for (const [at, t] of Object.entries(base.spots)) assert.ok(ZONES[SPOT_AT[at].zone].includes(t.id), `${t.id} at ${at}`);
  assert.deepEqual(Object.values(base.lots).map((t) => t.id), ['homes']);
  assert.equal(base.ships.length, 16);
  assert.equal(paidBack, (800 + 4000) / 4 + 1500 + 1400, 'the second Homes, broken; the seventeenth ship, whole; and a beam tower with no wall to take it');
  assert.deepEqual([base.quiet, base.yard, base.fell, base.tower], [6, { cleared: 0, next: null }, 'compact', {}]);
  assert.deepEqual(mergeBase(base), { base, paidBack: 0 });
  assert.equal(mergeProgress({ credits: 10, base: { spots: {}, lots: { l1: { id: 'homes', level: 1 }, l2: { id: 'homes', level: 1 } } } }, 7).credits, 810);
});

/** A walk of `steps` random acts and breakings from a full wallet, reloading as it goes. */
function walk(seed, steps) {
  const rng = createRng(seed).fork('cairn').next, START = 2_000_000, done = {};
  let p = { ...mergeProgress(null, 7), credits: START }, paid = 0, got = 0;
  const any = (list) => list[Math.floor(rng() * list.length)];
  const PLACES = [...Object.keys(SPOT_AT), ...Array.from({ length: 9 }, (_, i) => `l${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `wall${i + 1}`), 'ship', 'tower'];
  const IDS = [...Object.keys(DEFENCES), ...Object.keys(BUILDINGS), ...Object.keys(SHIP_PRICES)];
  for (let i = 0; i < steps; i++) {
    const roll = rng(), there = keysOf(p.base), at = there.length && roll > 0.3 ? any(there) : any(PLACES);
    if (roll < 0.3) {
      const fits = IDS.filter((id) => tryAct(p.base, buy(at, id)).ok);
      const r = baseAct(p, buy(at, fits.length ? any(fits) : any(IDS)));
      if (r.ok) { p = r.progress; paid += r.cost; }
    } else if (roll < 0.36) p = { ...p, base: breakAt(p.base, at) };
    else if (roll < 0.362) p = { ...p, base: fall(p.base, 'compact') };
    else if (roll < 0.4) p = mergeProgress(JSON.parse(JSON.stringify(p)), 7);
    else {
      const act = any([up(at), up(at), fix(at), fix(at), salvage(at), move(at, any(PLACES)), { do: 'fixAll' }]);
      if (act.do === 'move') act.to = any([...movesFor(p.base, at), act.to]);
      const r = baseAct(p, act);
      if (!r.ok) continue;
      p = r.progress;
      done[act.do] = (done[act.do] ?? 0) + 1;
      if (r.cost > 0) paid += r.cost;
      else got -= r.cost;
    }
    assert.equal(p.credits, START - paid + got, `seed ${seed}, step ${i}: the wallet`);
    assert.ok(got <= paid / 4, `seed ${seed}, step ${i}: salvage gave ${got} of ${paid} paid`);
    assert.ok(p.credits >= 0 && Number.isInteger(p.credits), `seed ${seed}, step ${i}: ${p.credits}`);
    if (i % 97 === 0) {
      assert.deepEqual(mergeBase(JSON.parse(JSON.stringify(p.base))), { base: p.base, paidBack: 0 }, `seed ${seed}, step ${i}: a base that play made is left as it is`);
      for (const at of keysOf(p.base)) if (placeOf(at) === 'spot') assert.ok(ZONES[SPOT_AT[at].zone].includes(thingAt(p.base, at).id));
    }
  }
  return done;
}

test('no order of buying, improving, moving, breaking, falling, fixing, salvaging and reloading ever gains a credit', () => {
  for (const seed of [1, 2, 3, 4]) {
    const done = walk(seed, 6000);
    for (const what of ['improve', 'fix', 'salvage', 'move', 'fixAll']) assert.ok(done[what] > 5, `seed ${seed} did ${done[what]} of ${what}`);
  }
});

test('a purchase changes only its own pieces of the scene', () => {
  const changed = (a, b) => Object.entries(piecesOf(sceneOf(b))).filter(([name, part]) => JSON.stringify(part) !== JSON.stringify(piecesOf(sceneOf(a))[name])).map(([name]) => name);
  const b = built();
  assert.deepEqual(changed(b, run(b, buy('wall2')).base), ['fill', 'wall2']);
  assert.deepEqual(changed(b, run(b, buy('o1', 'popup')).base), ['fill', 'outside']);
  assert.deepEqual(piecesOf(sceneOf(newBase())).fill.owned, 0, 'the two given are not what you bought');
});

test('the yard’s mark stays on what it was on, and goes with it', () => {
  const two = run(built(), buy('ship', 'wayfarer'), buy('ship', 'gunship')).base;
  const base = { ...breakAt(breakAt(two, 'ship0'), 'ship1'), yard: { cleared: 0, next: 'ship1' } };
  assert.equal(run(base, fix('ship0')).base.yard.next, 'ship1', 'a mended ship stays in the list');
  assert.equal(run(base, salvage('ship0')).base.yard.next, 'ship0', 'a salvaged one leaves it');
  assert.equal(run(base, fix('ship1')).base.yard.next, null);
  assert.equal(run(base, salvage('ship1')).base.yard.next, null);
  const gun = { ...breakAt(newBase(), 's1'), yard: { cleared: 0, next: 's1' } };
  assert.equal(run(gun, move('s1', 's2')).base.yard.next, 's2');
});

test('a reset takes what was built with the credits', () => {
  const p = { ...mergeProgress(null, 7), credits: 0, base: { ...built({ walls: 2, lots: { homes: 1 } }), starts: 2 } };
  assert.deepEqual(resetProgress(p, 8).base, { ...newBase(), starts: 2 });
});

test('a gun on a broken section is told to fix it, not to build it', () => {
  assert.deepEqual(why(breakAt(built({ walls: 1 }), 'wall1'), buy('w1', 'flak')), { wallFirst: 1 });
});

// ---------- the Builders' yard ----------

/** Broken: wall 2 (75 to fix), a field gun outside (100) and Homes (200); with a yard at `level`. */
const hurtTown = (level, more = {}) => ({
  ...newBase(), walls: { 2: { level: 1, broken: true } }, lots: { l1: { id: 'homes', level: 1, broken: true }, ...(level && { l2: { id: 'builders', level, ...more } }) },
  spots: { ...newBase().spots, o1: { id: 'fieldgun', level: 1, broken: true } },
});
const worked = (base, sectors) => Array.from({ length: sectors }).reduce((b) => yardOn(b), base);

test('the yard mends one thing every 3, 2 or 1 sectors cleared, the cheapest first, and tells which and when', () => {
  for (const [level, every] of [[1, 3], [2, 2], [3, 1]]) {
    let base = hurtTown(level);
    for (const at of ['wall2', 'o1', 'l1']) {
      for (let left = every; left > 0; left--) {
        assert.deepEqual(yardWork(base), { at, left }, `level ${level}`);
        assert.ok(thingAt(base, at).broken);
        base = yardOn(base);
      }
      assert.ok(!thingAt(base, at).broken, `${at} is whole`);
    }
    assert.equal(brokenIn(base), 0);
    assert.equal(yardWork(base), null, 'nothing left to do');
    assert.equal(yardOn(base), base, 'and no sector counts while nothing is broken');
  }
});

test('no yard, or a broken one, mends nothing; its tower’s fall stops it till it is paid for', () => {
  for (const base of [hurtTown(0), hurtTown(3, { broken: true }), fall(hurtTown(3), 'compact')]) {
    assert.equal(yardWork(base), null);
    assert.equal(yardOn(base), base);
  }
});

test('the thing marked is mended before the cheapest, and the mark goes with it; only what could be paid for may be marked', () => {
  const mark = (at) => ({ do: 'mark', at });
  const base = run(hurtTown(1), mark('l1')).base;
  assert.deepEqual(yardWork(base), { at: 'l1', left: 3 });
  assert.equal(run(base, mark('l1')).base.yard.next, null, 'marked again, it is the cheapest again');
  const after = worked(base, 3);
  assert.deepEqual([thingAt(after, 'l1').broken, after.yard], [undefined, { cleared: 0, next: null }]);
  assert.deepEqual(tryAct(hurtTown(1), mark('s1')).why, { unknown: true }, 'whole: nothing to mend');
  assert.deepEqual(tryAct(hurtTown(0), mark('l1')).why, { need: 'builders', level: 1 });
  assert.deepEqual(tryAct(hurtTown(2, { broken: true }), mark('l1')).why, { broken: 'builders' });
  const onWall = breakAt({ ...hurtTown(1), walls: { 2: { level: 1 } }, spots: { ...newBase().spots, w2: { id: 'flak', level: 1 } } }, 'wall2');
  assert.deepEqual(tryAct(onWall, mark('w2')).why, { wallFirst: 2 }, 'a gun waits for its section');
  assert.equal(mergeBase(JSON.parse(JSON.stringify(base))).base.yard.next, 'l1', 'the save keeps it');
});

test('with Homes broken the yard mends no fifth defence, and mends Homes', () => {
  const spots = Object.fromEntries(['s1', 's2', 's3', 's4', 'i1'].map((at) => [at, { id: 'flak', level: 1, ...(at === 'i1' && { broken: true }) }]));
  const base = { ...newBase(), spots, lots: { l1: { id: 'homes', level: 3, broken: true }, l2: { id: 'builders', level: 3 } } };
  assert.equal(yardWork(base).at, 'l1', 'the dearer of the two, but the gun has no home');
  const next = yardOn(base);
  assert.equal(yardWork(next).at, 'i1');
  assert.equal(yardWork({ ...base, yard: { cleared: 0, next: 'i1' } }).at, 'l1', 'marked before Homes broke, it waits');
});

test('what the yard is on stands in scaffolding, and nothing else', () => {
  const lit = (base) => { const s = sceneOf(base); return [...Object.entries(s.lots), ...Object.entries(s.spots), ...Object.entries(s.walls), ['tower', s.tower]].filter(([, t]) => t.mending).map(([at]) => at); };
  assert.deepEqual(lit(hurtTown(1)), ['2']);
  assert.deepEqual(lit(yardOn(hurtTown(3))), ['o1']);
  assert.deepEqual(lit(hurtTown(0)), []);
  const fell = { ...fall({ ...newBase(), tower: { level: 2 }, lots: { l2: { id: 'builders', level: 1 } } }, 'compact'), fell: null };
  assert.equal(sceneOf(fell).tower.level, undefined, 'broken armour is not seen');
  assert.equal(sceneOf({ ...newBase(), tower: { level: 3 } }).tower.level, 3);
});
