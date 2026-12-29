// What the save says of your base (src/sim/base.js): every price, limit and refusal, `Fix all`, the save's repair, and
// that no order of acts ever gains a credit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS, DEFENCES, FEAST, QUIET, quieter, SHIP_PRICES, SPOT_AT, TAUGHT, ZONES, allowed, baseAct, berthsOf, breakAt, countOf, brokenIn, fall, fixAll, keysOf, mergeBase, movesFor, newBase, onDuty,
  placeOf, sceneOf, standingOf, thingAt, tookOff, tryAct, yardOn, yardWork,
} from '../src/sim/base.js';
import { createRng } from '../src/core/rng.js';
import { mergeProgress, resetProgress } from '../src/sim/progress.js';
import { piecesOf } from '../src/render/base/build.js';
import { BASES } from './basefightkit.js';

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
const buy = (at, id) => ({ do: 'buy', at, id }), up = (at) => ({ do: 'improve', at }), fix = (at) => ({ do: 'fix', at }), salvage = (at) => ({ do: 'salvage', at }), line = (at, to) => ({ do: 'line', at, to }), move = (at, to) => ({ do: 'move', at, to });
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
  assert.deepEqual(BUILDINGS, { homes: [800, 4000, 12000], hangar: [3000, 12000, 36000], power: [1500, 5000, 13000], workshop: [1200, 4000, 10000], radar: [800, 3000, 8000], builders: [1500, 5000, 12000], gunnery: [1500, 5000, 13000], beacon: [2000, 6000, 14000], medical: [1000, 3500, 9000], garage: [2000, 7000, 18000] });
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
  assert.equal(run(ships, buy('ship', 'wayfarer')).base.ships.length, 3, 'any number of ships may be had');
  assert.deepEqual(why(b, buy('l2', 'homes')), { built: true });
  assert.deepEqual(why(b, buy('l1', 'radar')), { taken: true });
  assert.deepEqual(why(b, buy('o1', 'generator')), { zone: true });
  assert.deepEqual(why(run(b, buy('wall1')).base, buy('w1', 'mortar')), { zone: true });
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

test('any defence may stand on any spot, but for the wall’s four light ones and the shield dome, which stays inside', () => {
  const all = Object.keys(DEFENCES).sort(), most = all.filter((id) => id !== 'generator');
  assert.deepEqual(Object.fromEntries(Object.entries(ZONES).map(([zone, ids]) => [zone, [...ids].sort()])), { inside: all, wall: ['beamtower', 'fieldgun', 'flak', 'pointdef'], outside: most, strip: most });
});

test('moving is free, whole or broken, to a free spot that takes it', () => {
  const b = built({ walls: 2 });
  const to = movesFor(b, 's1');
  assert.ok(['w1', 'i1', 's2', 'o1', 's3'].every((at) => to.includes(at)) && !to.includes('w3') && !to.includes('s1'));
  assert.deepEqual(movesFor(breakAt(b, 's1'), 's1'), to.filter((at) => at !== 's3'), 'a broken one not onto a taken spot');
  assert.ok(to.every((at) => ZONES[SPOT_AT[at].zone].includes('flak')));
  const r = run(breakAt(b, 's1'), move('s1', 'i2'));
  assert.deepEqual([r.cost, r.base.spots.i2], [0, { id: 'flak', level: 1, free: true, broken: true }]);
  assert.deepEqual(movesFor(b, 'wall1'), []);
  assert.deepEqual(why(b, move('s1', 'l1')), { zone: true });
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
  assert.deepEqual(base.ships.map((s) => s.look), Array.from({ length: 17 }, (_, i) => i), 'a seventeenth ship stays in the line');
  assert.equal(paidBack, (800 + 4000) / 4, 'the second Homes, broken');
  assert.deepEqual([base.quiet, base.yard, base.fell, base.tower], [6, { cleared: 0, next: null }, 'compact', {}]);
  assert.deepEqual(mergeBase(base), { base, paidBack: 0 });
  assert.equal(mergeProgress({ credits: 10, base: { spots: {}, lots: { l1: { id: 'homes', level: 1 }, l2: { id: 'homes', level: 1 } } } }, 7).credits, 810);
});

/** What is at `at`, all that is to be kept of it, in words; and so of every gun, ship and section owned, wherever it is. */
const said = (base, at) => { const { id, level, look = '', broken = '', free = '' } = thingAt(base, at); return `${id} ${level} ${look} ${broken} ${free}`; };
const bagOf = (base) => keysOf(base).filter((at) => placeOf(at) !== 'lot').map((at) => said(base, at)).sort();

/** A walk of `steps` random acts and breakings from a full wallet, reloading as it goes. */
function walk(seed, steps) {
  const rng = createRng(seed).fork('cairn').next, START = 2_000_000, done = {};
  let p = { ...mergeProgress(null, 7), credits: START }, paid = 0, got = 0;
  const any = (list) => list[Math.floor(rng() * list.length)];
  const PLACES = [...Object.keys(SPOT_AT), ...Array.from({ length: 9 }, (_, i) => `l${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `wall${i + 1}`), 'ship', 'store', 'port', 'tower'];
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
      const act = any([up(at), up(at), fix(at), fix(at), salvage(at), move(at, any(PLACES)), move(at, 'store'), line(at, Math.floor(rng() * p.base.ships.length)), { do: 'fixAll' }]);
      if (act.do === 'move' && act.to !== 'store') act.to = any([...movesFor(p.base, at), act.to]);
      const r = baseAct(p, act);
      if (!r.ok) continue;
      const bag = bagOf(p.base), lost = act.do === 'salvage' && placeOf(at) !== 'lot' ? bag.splice(bag.indexOf(said(p.base, at)), 1) : [];
      if (['move', 'line', 'salvage'].includes(act.do)) assert.deepEqual(bagOf(r.progress.base), bag, `seed ${seed}, step ${i}: ${JSON.stringify(act)} loses ${lost} alone`);
      for (const what of ['defences', 'beamtower', 'generator', 'repairrig']) for (const only of [undefined, (t) => !t.broken]) { // no act puts more up past a limit
        const n = countOf(r.progress.base, what, only), was = countOf(p.base, what, only);
        assert.ok(n <= was || n <= allowed(r.progress.base, what), `seed ${seed}, step ${i}: ${JSON.stringify(act)} takes ${what} from ${was} to ${n}`);
      }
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
    for (const what of ['improve', 'fix', 'salvage', 'move', 'line', 'fixAll']) assert.ok(done[what] > 5, `seed ${seed} did ${done[what]} of ${what}`);
  }
});

test('a purchase changes only its own pieces of the scene', () => {
  const changed = (a, b) => Object.entries(piecesOf(sceneOf(b))).filter(([name, part]) => JSON.stringify(part) !== JSON.stringify(piecesOf(sceneOf(a))[name])).map(([name]) => name);
  const b = built();
  assert.deepEqual(changed(b, run(b, buy('wall2')).base), ['fill', 'wall2']);
  assert.deepEqual(changed(b, run(b, buy('o1', 'popup')).base), ['fill', 'outside']);
  assert.deepEqual(changed(b, run(b, buy('port')).base), ['port', 'cranes', 'fill']);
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
  const lit = (base) => { const s = sceneOf(base); return [...Object.entries(s.lots), ...Object.entries(s.spots), ...Object.entries(s.walls), ['port', s.port], ['tower', s.tower]].filter(([, t]) => t?.mending).map(([at]) => at); };
  assert.deepEqual(lit(hurtTown(1)), ['2']);
  assert.deepEqual(lit(yardOn(hurtTown(3))), ['o1']);
  assert.deepEqual(lit(hurtTown(0)), []);
  const fell = { ...fall({ ...newBase(), tower: { level: 2 }, lots: { l2: { id: 'builders', level: 1 } } }, 'compact'), fell: null };
  assert.equal(sceneOf(fell).tower.level, undefined, 'broken armour is not seen');
  assert.equal(sceneOf({ ...newBase(), tower: { level: 3 } }).tower.level, 3);
});

// ---------- the store, and the ships' line ----------

/** A base with Homes I, a wall at section 1 and 2, `n` more flak guns in the store. */
const stocked = (n = 1) => run(built({ lots: { homes: 1 }, walls: 2 }), ...Array(n).fill(buy('store', 'flak'))).base;

test('any number of defences may be bought into the store; the buildings limit what stands', () => {
  const { base, cost } = run(newBase(), ...Array(30).fill(buy('store', 'flak')), buy('store', 'beamtower'), buy('store', 'generator'), buy('store', 'repairrig'));
  assert.deepEqual([base.store.length, cost, base.store.at(-3)], [33, 30 * 300 + 1400 + 3000 + 800, { id: 'beamtower', level: 1 }]);
  assert.deepEqual(why(base, move('store30', 'i1')), { need: 'power', level: 1 });
  assert.deepEqual(why(base, move('store32', 'i1')), { need: 'workshop', level: 1 });
  assert.deepEqual(why(base, buy('store', 'homes')), { unknown: true });
  assert.deepEqual(why(base, buy('store3', 'flak')), { unknown: true });
  const full = run(base, move('store0', 'i1'), move('store0', 'i2')).base; // the four that stand without Homes
  assert.deepEqual([full.store.length, why(full, move('store0', 'i3'))], [31, { need: 'homes', level: 1 }]);
});

test('what stood on a spot goes into the store as it was, whether what comes is bought, moved or from the store', () => {
  const base = run(stocked(0), up('s1'), buy('w1', 'fieldgun')).base, was = { id: 'flak', level: 2, free: true };
  const bought = run(base, buy('s1', 'mortar'));
  assert.deepEqual([bought.cost, bought.base.spots.s1, bought.base.store], [600, { id: 'mortar', level: 1 }, [was]]);
  const back = run(bought.base, move('store0', 's1'));
  assert.deepEqual([back.cost, back.base.spots.s1, back.base.store], [0, was, [{ id: 'mortar', level: 1 }]]);
  const dragged = run(base, move('w1', 's1')).base;
  assert.deepEqual([dragged.spots.w1, dragged.spots.s1, dragged.store], [undefined, { id: 'fieldgun', level: 1 }, [was]]);
  const down = run(breakAt(base, 'w1'), move('w1', 'store')).base;
  assert.deepEqual([down.spots.w1, down.store], [undefined, [{ id: 'fieldgun', level: 1, broken: true }]]);
  assert.deepEqual(run(base, buy('s1', 'flak')).base.spots.s1, { id: 'flak', level: 1 }, 'its own kind too');
});

test('broken stays broken in the store, and only what is whole goes from it onto a spot', () => {
  const base = run(breakAt(stocked(0), 's1'), move('s1', 'store')).base;
  assert.deepEqual(movesFor(base, 'store0'), []);
  assert.deepEqual(why(base, move('store0', 's1')), { fixFirst: true });
  assert.deepEqual(why(breakAt(base, 's3'), move('s3', 's1')), undefined);
  const fixed = run(base, fix('store0'));
  assert.equal(fixed.cost, 75);
  assert.ok(movesFor(fixed.base, 'store0').includes('s1'));
});

test('no act on a base past its limit has more stand there; one for one it may be changed, and no whole one goes in a broken one’s place', () => {
  const homes = run(built({ lots: { homes: 1 } }), ...['i1', 'i2', 'i3', 'i4', 'o1', 'o2', 'o3', 'o4'].map((at) => buy(at, 'mortar')), buy('store', 'flak')).base; // ten: all that Homes I allow
  assert.deepEqual(why(homes, move('store0', 'i5')), { need: 'homes', level: 2 });
  assert.deepEqual(why(homes, buy('i5', 'flak')), { need: 'homes', level: 2 });
  assert.deepEqual(movesFor(homes, 'store0'), Object.keys(homes.spots).sort((a, b) => Object.keys(SPOT_AT).indexOf(a) - Object.keys(SPOT_AT).indexOf(b)), 'the taken spots alone');
  const hurt = breakAt(homes, 'l1');
  run(hurt, move('i1', 'i5'), move('store0', 'i2'));
  assert.deepEqual(why(hurt, move('store0', 'i5')), { broken: 'homes' });
  const gun = breakAt(hurt, 'i1');
  assert.deepEqual(why(gun, move('store0', 'i1')), { broken: 'homes' }, 'a whole one for a broken one');
  assert.deepEqual(why(gun, fix('i1')), { broken: 'homes' });
  const down = run(gun, move('i1', 'store')).base, brought = run(down, fix('store1')).base; // …nor by the store
  assert.deepEqual(why(brought, move('store1', 'i1')), { broken: 'homes' });
  // A kind with a limit of its own: a beam tower past it may be changed for another, a flak gun not for one.
  const power = run(built({ lots: { homes: 1, power: 1 } }), buy('i1', 'beamtower'), buy('i2', 'beamtower'), buy('store', 'beamtower')).base;
  assert.deepEqual(why(power, move('store0', 's1')), { need: 'power', level: 2 });
  run(power, move('store0', 'i1'));
});

test('a section of wall that falls breaks its gun, which may be mended in the store but not go back till the section stands', () => {
  const base = breakAt(run(stocked(0), buy('w1', 'fieldgun')).base, 'wall1');
  assert.deepEqual(why(base, fix('w1')), { wallFirst: 1 });
  const { base: down } = run(base, move('w1', 'store'), fix('store0'));
  assert.deepEqual(why(down, move('store0', 'w1')), { wallFirst: 1 });
  assert.deepEqual(why(down, move('store0', 'w3')), { wall: 3 });
  run(down, fix('wall1'), move('store0', 'w1'));
});

test('what is in the store sells for a quarter of all it cost, whole or broken; a gun given is not sold as it was given', () => {
  const base = run(stocked(1), up('store0'), move('s1', 'store'), move('s3', 'store'), up('store2')).base;
  assert.equal(price(base, salvage('store0')), -(300 + 450) / 4 | 0);
  assert.deepEqual(why(base, salvage('store1')), { given: true });
  assert.equal(price(base, salvage('store2')), -Math.floor(450 / 4));
  assert.deepEqual(why(stocked(1), salvage('s1')), { unknown: true }, 'nothing whole is sold where it stands');
  assert.deepEqual(run(base, salvage('store0')).base.store, base.store.slice(1));
});

test('Fix all, and the count of what is broken, leave the store out; the yard mends it after all else', () => {
  let base = breakAt(run(built({ lots: { homes: 1, builders: 3 } }), buy('o1', 'mortar')).base, 's1');
  base = breakAt(run(base, move('s1', 'store')).base, 'o1');
  assert.deepEqual([brokenIn(base), fixAll(base).keys, yardWork(base)], [1, ['o1'], { at: 'o1', left: 1 }], 'the dearer, for it stands');
  assert.deepEqual(yardWork(run(base, { do: 'mark', at: 'store0' }).base), { at: 'store0', left: 1 });
  const next = yardOn(base);
  assert.deepEqual([yardWork(next), tryAct(next, { do: 'fixAll' }).ok], [{ at: 'store0', left: 1 }, false]);
  assert.equal(yardOn(next).store[0].broken, undefined);
});

test('the yard’s mark goes with its thing into the store, along it and out of it', () => {
  const base = { ...breakAt(breakAt(stocked(2), 's1'), 's3'), yard: { cleared: 0, next: 's1' } };
  const down = run(base, move('s1', 'store')).base;
  assert.equal(down.yard.next, 'store2');
  assert.equal(run(down, move('store0', 'i1')).base.yard.next, 'store1');
  assert.equal(run(down, salvage('store1')).base.yard.next, 'store1');
  assert.equal(run(down, buy('store', 'flak'), move('s3', 'store')).base.yard.next, 'store2');
  assert.equal(run(down, fix('store2')).base.yard.next, null);
  assert.equal(run(base, buy('s1', 'mortar')).base.yard.next, 'store2', 'and as another takes its spot');
  const ships = run(built(), ...['wayfarer', 'gunship', 'nightjar'].map((id) => buy('ship', id))).base;
  assert.equal(run({ ...breakAt(ships, 'ship0'), yard: { cleared: 0, next: 'ship0' } }, line('ship0', 2)).base.yard.next, 'ship2');
});

test('the tower’s fall breaks what stands and who is on duty, not the store nor the reserve', () => {
  const base = run(stocked(1), ...Array(4).fill(buy('ship', 'wayfarer'))).base, after = fall(base, 'compact');
  assert.deepEqual(after.store, base.store);
  assert.deepEqual(after.ships.map((s) => s.broken), ['fell', 'fell', undefined, undefined]);
  assert.ok(standingOf(base).every((at) => thingAt(after, at).broken === 'fell'));
  assert.deepEqual(onDuty(after), ['ship2', 'ship3'], 'and the reserve steps up');
});

test('on duty are the first whole ships of the line, as many as the Hangar has places, whole or broken', () => {
  const twenty = run(built(), ...Array(20).fill(buy('ship', 'wayfarer'))).base, at = (level, broken = false) => ({ ...twenty, lots: level ? { l1: { id: 'hangar', level, ...(broken && { broken }) } } : {} });
  for (const [level, n] of [[0, 2], [1, 4], [2, 8], [3, 16]]) {
    assert.deepEqual(onDuty(at(level)), Array.from({ length: n }, (_, i) => `ship${i}`));
    assert.deepEqual(onDuty(at(level, true)).length, n);
  }
  const hurt = breakAt(breakAt(at(1), 'ship1'), 'ship7');
  assert.deepEqual(onDuty(hurt), ['ship0', 'ship2', 'ship3', 'ship4'], 'a broken one is passed over');
  assert.deepEqual(onDuty(run(hurt, fix('ship1')).base), ['ship0', 'ship1', 'ship2', 'ship3'], 'fixed, it has its old place again');
  const moved = run(at(1), line('ship9', 3)).base;
  assert.deepEqual([moved.ships[3].look, onDuty(moved).at(-1), moved.ships[4].look], [9, 'ship3', 3], 'who had the place is the first in reserve');
  assert.deepEqual(berthsOf(hurt), [0, 2, 3, 4, 1, 7].map((i, berth) => ({ i, berth })));
  assert.equal(berthsOf(at(3)).length, 16);
  assert.equal(berthsOf(breakAt(at(3), 'ship4')).length, 16, 'never more than there are berths');
  for (const bad of [-1, 20, 1.5, undefined, 3]) assert.deepEqual(why(at(1), line('ship3', bad)), { unknown: true });
});

test('a ship keeps its own number wherever it stands in the line, and a new one gets the next', () => {
  const { base } = run(built(), ...['wayfarer', 'gunship', 'nightjar'].map((id) => buy('ship', id)), line('ship2', 0), buy('ship', 'mattock'));
  assert.deepEqual(base.ships.map((s) => [s.ship, s.look]), [['nightjar', 2], ['wayfarer', 0], ['gunship', 1], ['mattock', 3]]);
  assert.deepEqual(sceneOf(base).ships.map((s) => [s.i, s.berth, s.look]), [[0, 0, 2], [1, 1, 0]], 'who is in reserve is not to be seen');
});

test('any broken ship can be mended, however many are owned; with the Hangar broken, only while fewer than two are whole', () => {
  const many = breakAt(run(built({ lots: { homes: 1, hangar: 3 } }), ...Array(17).fill(buy('ship', 'wayfarer'))).base, 'ship3');
  run(many, fix('ship3'));
  assert.deepEqual(why(breakAt(many, 'l2'), fix('ship3')), { broken: 'hangar' });
  run({ ...many, lots: {} }, fix('ship3'));
  const few = breakAt({ ...many, ships: many.ships.slice(2, 5) }, 'ship0');
  run(breakAt(few, 'l2'), fix('ship1'));
});

test('an old save loses nothing: read once it has a store and its ships’ numbers, and read again it is the same', () => {
  for (const [name, now] of Object.entries(BASES)) {
    const { store, ...old } = structuredClone(now);
    old.ships = old.ships.map(({ look, ...s }) => s);
    const once = mergeBase(old);
    assert.deepEqual(once, { base: { ...now, store: [] }, paidBack: 0 }, name);
    assert.deepEqual(mergeBase(JSON.parse(JSON.stringify(once.base))), once, `${name}, again`);
  }
});

test('a save’s defence that can stand nowhere goes into the store, and one over a limit stays standing', () => {
  const spots = Object.fromEntries(Object.keys(SPOT_AT).filter((at) => SPOT_AT[at].zone === 'inside').map((at) => [at, { id: 'mortar', level: 1 }]));
  const walled = mergeBase({ spots: { ...spots, o1: { id: 'generator', level: 2, broken: true } }, store: [{ id: 'flak', level: 3 }, { id: 'homes', level: 1 }, null, { id: 'flak', level: 7 }] });
  assert.deepEqual([walled.base.store, walled.paidBack], [[{ id: 'flak', level: 3 }, { id: 'generator', level: 2, broken: true }], 0]);
  const marked = mergeBase({ spots: { w1: { id: 'flak', level: 1 }, ...spots, ...Object.fromEntries(Object.keys(SPOT_AT).filter((at) => /^[os]/.test(at)).map((at) => [at, { id: 'mortar', level: 1 }])) }, store: [{ id: 'popup', level: 1, broken: true }], yard: { cleared: 0, next: 'store0' } }).base;
  assert.deepEqual([marked.store.map((t) => t.id), marked.yard.next], [['popup', 'flak'], 'store0'], 'what comes to it goes behind what was there');
  for (const lots of [{}, { l1: { id: 'homes', level: 3, broken: true } }]) {
    const { base } = mergeBase({ ...BASES.full, lots });
    assert.deepEqual([Object.keys(base.spots).length, base.store, base.ships.length], [26, [], 16]);
  }
});

test('the feast for an attack won: a sector less at each gate, over runs, gone with the tower; an old save has none', () => {
  let base = { ...newBase(), feast: FEAST };
  assert.equal(sceneOf(base).feast, FEAST);
  assert.equal(mergeBase(JSON.parse(JSON.stringify(base))).base.feast, FEAST, 'the save keeps it');
  assert.equal(fall({ ...base, spots: { ...base.spots } }, 'hegemony', onDuty(base)).feast, 0);
  const left = Array.from({ length: FEAST + 1 }, () => (base = quieter(base)).feast);
  assert.deepEqual(left, [3, 2, 1, 0, 0]);
  assert.equal(base.quiet, 0);
  assert.equal(quieter(base), base, 'nothing of it to make anew');
  assert.deepEqual(['quiet', 'fell', 'feast'].map((k) => quieter({ ...base, quiet: 1, fell: 'hegemony', feast: 2 })[k]), [0, null, 1]);
  const old = JSON.parse(JSON.stringify(newBase()));
  delete old.feast;
  assert.deepEqual(mergeBase(old), { base: newBase(), paidBack: 0 });
  for (const feast of [undefined, -1, null, {}, 'x']) assert.equal(mergeBase({ ...old, feast }).base.feast, 0, String(feast));
  assert.equal(mergeBase({ ...old, feast: 99 }).base.feast, FEAST);
});
