// The Garage at Cairn (the ground war's design, §13d and §13e): its rules and money, its bay's repairs, its save, where its vehicles stand, that all drive round
// it, that what is solid of it is what is drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FILL, LEVEL, LOTS, SPOTS, TOWN_FOOT, WAYS, WAYS_BY_GARAGE, bare, offWall, offWay, CARTWAYS, wayNumber } from '../src/gen/baseplan.js';
import { GARAGE, GARAGE_PLACES, garageAt, garageStands, offGarage } from '../src/gen/garageplan.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { garaged } from '../src/render/base/garaged.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { BAY_PRICES, HEAVY, MAKES, VEHICLES, baseAct, bayOn, bayWork, brokenIn, fall, fixAll, hurtAt, mendTimes, mergeBase, movesFor, newBase, readyOf, sceneOf, tryAct, worth, yardOn } from '../src/sim/base.js';
import { standsOf } from '../src/sim/basestands.js';
import { laneFor, openAt } from '../src/sim/basevehicles.js';
import { mergeProgress } from '../src/sim/progress.js';
import { SIGNS } from '../src/ui/basemap.js';
import { baseMapModel } from '../src/ui/basemodel.js';
import { baseSim } from './basefightkit.js';
import { controls } from './simkit.js';

const run = (base, ...acts) => acts.reduce((b, act) => { const r = tryAct(b, act); assert.ok(r.ok, `${JSON.stringify(act)}: ${JSON.stringify(r.why)}`); return r.base; }, base);
const build = { do: 'buy', at: 'l10', id: 'garage' }, up = { do: 'improve', at: 'l10' }, bay = { do: 'bay', at: 'l10' }, buy = (id, make = 'compact') => ({ do: 'buy', at: 'veh', id, make });
const with3 = (...ids) => run(newBase(), build, up, up, ...ids.map((id) => buy(id))), cost = (base, act) => tryAct(base, act).cost;

test('the Garage is a tenth building with a lot of its own, which takes nothing else and which it cannot leave', () => {
  assert.deepEqual([build, up, up].map((act, i) => cost(run(newBase(), ...[build, up, up].slice(0, i)), act)), [2000, 7000, 18000]);
  assert.deepEqual(tryAct(newBase(), { ...build, id: 'homes' }).why, { zone: true });
  for (const { id } of LOTS) assert.deepEqual(tryAct(newBase(), { ...build, at: id }).why, { zone: true }, id);
  const base = run(newBase(), build, { do: 'buy', at: 'l1', id: 'homes' });
  assert.deepEqual(movesFor(base, 'l10'), []);
  assert.ok(!movesFor(base, 'l1').includes('l10'));
});

test('its bay is bought a level at a time, counts in what it is worth, and is kept as it is improved and mended', () => {
  const base = run(newBase(), build);
  assert.deepEqual([cost(base, bay), cost(run(base, bay), bay)], BAY_PRICES.slice(1));
  assert.deepEqual(tryAct(run(base, bay, bay), bay).why, { most: true });
  const best = run(base, bay, bay, up), broken = hit(best);
  assert.deepEqual(best.lots.l10, { id: 'garage', level: 2, bay: 3 });
  assert.equal(worth(best.lots.l10), 2000 + 7000 + 3000 + 8000);
  assert.deepEqual(tryAct(broken, bay).why, { fixFirst: true });
  assert.deepEqual(run(broken, { do: 'fix', at: 'l10' }).lots.l10, best.lots.l10);
  assert.deepEqual(tryAct(newBase(), bay).why, { unknown: true });
});
const hit = (base) => ({ ...base, lots: { ...base.lots, l10: { ...base.lots.l10, broken: true } } });

test('any number of vehicles may be had with a Garage that stands; its places say which are ready, in the order of the line, a heavy one taking two', () => {
  assert.deepEqual(tryAct(newBase(), buy('tank')).why, { need: 'garage', level: 1 });
  const base = run(newBase(), build, buy('tank'), buy('shield'), buy('flaktank'), buy('rack'));
  assert.deepEqual(readyOf(base), ['veh0', 'veh2'], 'a heavy one is passed over where one place is left');
  assert.deepEqual(readyOf(run(base, up)), ['veh0', 'veh1', 'veh2']);
  assert.deepEqual(readyOf(run(base, { do: 'line', at: 'veh1', to: 0 })), ['veh0'], 'it goes first, and takes both');
  assert.deepEqual(tryAct(hit(base), buy('tank')).why, { broken: 'garage' });
  assert.deepEqual(readyOf(hit(base)), ['veh0', 'veh2'], 'those of a broken one stand ready yet');
  for (const id of Object.keys(VEHICLES)) for (const make of MAKES) assert.equal(cost(base, buy(id, make)), VEHICLES[id]);
  for (const bad of [buy('stalker'), buy('tank', 'bloom'), { do: 'buy', at: 'veh0', id: 'tank', make: 'compact' }]) assert.deepEqual(tryAct(base, bad).why, { unknown: true });
  assert.deepEqual([1, 2].map((n) => cost(run(base, ...Array(n - 1).fill({ do: 'improve', at: 'veh0' })), { do: 'improve', at: 'veh0' })), [750, 1500]);
  assert.deepEqual(HEAVY.filter((id) => ATTACKERS[`compact ${id}`].boxes === undefined && ATTACKERS[`compact ${id}`].reach < 12), [], 'the heavy ones are');
});

test('they take none of the places the Homes give the defences', () => {
  const guns = { ...newBase(), spots: Object.fromEntries(['i1', 'i2', 'i3', 'i4'].map((id) => [id, { id: 'mortar', level: 1 }])) }, buyGun = { do: 'buy', at: 'i5', id: 'flak' };
  assert.deepEqual(tryAct(run(guns, build, buy('tank'), buy('tank')), buyGun).why, tryAct(guns, buyGun).why);
  assert.ok(tryAct(run({ ...guns, spots: { i1: guns.spots.i1 } }, build, buy('tank'), buy('tank')), buyGun).ok);
});

test('after a battle the bay makes the hurt whole first and then the wrecks, at the pace of its level; the yard never does', () => {
  const sectors = (level) => { // how many cleared till all six are whole: two hurt, two wrecked
    let base = with3('tank', 'flaktank', 'rack', 'tank', 'siegegun');
    base = { ...base, lots: { ...base.lots, l1: { id: 'builders', level: 3 }, l10: { ...base.lots.l10, bay: level } } };
    base = hurtAt(hurtAt(hurtAt(hurtAt(base, 'veh0', 0.3), 'veh1', 0), 'veh3', 0.8), 'veh4', 0);
    assert.deepEqual(yardOn(base), base, 'the yard has nothing to do');
    assert.deepEqual(fixAll(base).keys, []);
    assert.equal(brokenIn(base), 0);
    const seen = [];
    for (let n = 0; n < 20 && bayWork(base); n++) { base = bayOn(base); seen.push(base.vehicles.filter((v) => v.broken || v.hull !== undefined).length); }
    assert.deepEqual(base.vehicles, with3('tank', 'flaktank', 'rack', 'tank', 'siegegun').vehicles);
    return seen;
  };
  assert.deepEqual(sectors(1), [4, 2, 2, 1, 1, 0]);
  assert.deepEqual(sectors(2), [2, 1, 0]);
  assert.deepEqual(sectors(3), [2, 0]);
  const whole = with3('tank'), broken = hit(hurtAt(whole, 'veh0', 0.5));
  assert.equal(bayOn(whole), whole);
  assert.equal(bayOn(broken), broken, 'a broken Garage mends nothing');
  assert.equal(bayOn(newBase()).lots.l10, undefined);
});

test('a wreck is made whole at once for a quarter of its price, or given up for as much; one that is only hurt is not sold a repair', () => {
  const base = hurtAt(with3('greatrockets', 'tank'), 'veh0', 0);
  assert.equal(cost(base, { do: 'fix', at: 'veh0' }), 450);
  assert.equal(cost(base, { do: 'salvage', at: 'veh0' }), -450);
  assert.deepEqual(run(base, { do: 'salvage', at: 'veh0' }).vehicles, [{ id: 'tank', make: 'compact', level: 1 }]);
  assert.deepEqual(tryAct(hit(base), { do: 'fix', at: 'veh0' }).why, { broken: 'garage' });
  for (const act of ['fix', 'salvage', 'mark']) assert.equal(tryAct(hurtAt(base, 'veh1', 0.4), { do: act, at: 'veh1' }).ok, false, act);
  assert.equal(tryAct({ ...base, lots: { ...base.lots, l1: { id: 'builders', level: 1 } } }, { do: 'mark', at: 'veh0' }).ok, false, 'the yard is not for them');
});

test('what the bay was on paid for or given up, it begins anew with the next', () => {
  const on = bayOn(hurtAt(with3('tank', 'tank'), 'veh0', 0));
  assert.equal(on.lots.l10.cleared, 1);
  for (const act of ['fix', 'salvage']) assert.equal(bayWork(hurtAt(run(on, { do: act, at: 'veh0' }), 'veh0', 0.5)).left, 2, act);
  assert.equal(run(hurtAt(on, 'veh1', 0), { do: 'fix', at: 'veh0' }).lots.l10.cleared, 1, 'with another wreck it goes on');
});

test('as the tower falls the Garage and those that stood ready are broken, and those in its store are not', () => {
  const base = run(newBase(), build, buy('tank'), buy('tank'), buy('rack')), fell = fall(base, 'hegemony');
  assert.deepEqual([fell.lots.l10.broken, ...fell.vehicles.map((v) => v.broken)], ['fell', 'fell', 'fell', undefined]);
  // One lost in the attack frees its place, and nobody of the store has stood in it.
  const worn = fall(hurtAt(base, 'veh0', 0), 'hegemony', undefined, readyOf(base));
  assert.deepEqual(worn.vehicles.map((v) => v.broken), [true, 'fell', undefined]);
});

test('the save keeps all of it, and drops what is none; an old one comes through as it was', () => {
  const base = bayOn(hurtAt(hurtAt(run(with3('tank', 'arcgun', 'rack'), bay, { do: 'improve', at: 'veh2' }), 'veh1', 0), 'veh0', 0.25));
  const worn = bayOn(hurtAt(run(newBase(), build, buy('tank')), 'veh0', 0.25));
  assert.equal(worn.lots.l10.cleared, 1);
  for (const b of [base, worn, fall(base, 'compact'), hit(base)]) assert.deepEqual(mergeBase(JSON.parse(JSON.stringify(b))), { base: b, paidBack: 0 });
  const odd = mergeBase({ lots: { l10: { id: 'garage', level: 2, bay: 9, cleared: 'x' } }, vehicles: [{ id: 'tank', make: 'compact', level: 1, hull: 7 }, { id: 'tank', make: 'bloom', level: 1 }, { id: 'ufo', make: 'compact', level: 1 }, null, { id: 'rack', make: 'hegemony', level: 4 }] }).base;
  assert.deepEqual([odd.lots.l10, odd.vehicles], [{ id: 'garage', level: 2 }, [{ id: 'tank', make: 'compact', level: 1 }]]);
  assert.equal(mergeBase({ lots: { l3: { id: 'garage', level: 1 } } }).base.lots.l10.id, 'garage', 'on another lot it goes home');
  assert.equal(JSON.stringify(mergeBase({}).base), JSON.stringify(newBase()));
  assert.ok(!('vehicles' in newBase()) && !('vehicles' in sceneOf(newBase())), 'nothing new in a save or a scene without one');
});

test('credits go through the same till', () => {
  const r = baseAct({ credits: 2600, base: newBase() }, build), s = baseAct(r.progress, buy('tank'));
  assert.deepEqual([r.progress.credits, s.progress.credits, baseAct(s.progress, buy('tank')).why], [600, 100, { short: 400 }]);
});

// ---------- where it stands ----------

/** Every corner drawn of the Garage in `state`, as [x, height over the plateau, z]. */
const corners = (state) => { const { s } = drawPiece('garage', piecesOf(state).garage, bare); return Array.from({ length: s.pos.length / 3 }, (_, i) => [s.pos[3 * i], s.pos[3 * i + 1] - LEVEL, s.pos[3 * i + 2]]); };

test('it is clear of the wall, the carts, the guns and what the town grows by, at every level', () => {
  for (const state of ['garage1', 'garage2', 'garage3', 'garagebroken']) for (const [x, y, z] of corners(BASE_STATES[state])) {
    if (y < 1) continue;
    const at = `${state}: ${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}`;
    assert.ok(offWall(x, z) > (y < 14 ? 11 : 9), `the wall, ${at}`);
    if (y < 12) assert.ok(CARTWAYS.every((way) => offWay(way, x, z) > 4), `a cart, ${at}`);
    for (const s of SPOTS) assert.ok(Math.hypot(x - s.x, z - s.z) > s.r, `${s.id}, ${at}`);
    for (const f of FILL) assert.ok(Math.hypot(x - f.x, z - f.z) > 17, `${f.what}, ${at}`);
  }
});

test('its solids are what is drawn: every wall within them, and they reach no further out', () => {
  for (const state of ['garage1', 'garage2', 'garage3']) {
    const { x, z, solids } = standsOf(BASE_STATES[state]).find((s) => s.at === 'l10'), all = corners(BASE_STATES[state]).filter(([, y]) => y > 3);
    const inside = ([a, y, b], more) => solids.some(({ center: [p, q, r], half, turn }) => { const c = 2 * Math.asin(turn.y), dx = a - x - p, dz = b - z - r, u = dx * Math.cos(c) - dz * Math.sin(c), v = dx * Math.sin(c) + dz * Math.cos(c); return Math.abs(u) < half[0] + more && Math.abs(v) < half[2] + more && Math.abs(y - q) < half[1] + more; });
    const out = all.filter((p) => !inside(p, 2.5));
    assert.ok(out.length < all.length * 0.12, `${state}: ${out.length} of ${all.length} stand out`);
  }
});

test('whoever attacks goes round it: the same ways by number, each clear of it, and the lanes too', () => {
  assert.deepEqual(WAYS_BY_GARAGE.map(({ from, section, breach }) => [from, section, breach]), WAYS.map(({ from, section, breach }) => [from, section, breach]));
  WAYS_BY_GARAGE.forEach((way, w) => {
    assert.equal(wayNumber(way), w);
    assert.equal(wayNumber(WAYS[w]), w);
    for (const [kind, i] of [...[0, 1, 3, 4, 5].map((k) => ['tank', k]), ['siegegun', 2], ['siegegun', 6], ['flaktank', 2], ['flaktank', 6], ['shield', 0], ['stalker', 0]]) { // (a landing of seven: sim/smallforce.js)
      const { points, breach, hold } = laneFor(w, kind, i, false, WAYS_BY_GARAGE);
      points.forEach((p, k) => { if (Math.abs(k - breach) > 6) assert.ok(offGarage(p.x, p.z) > 6, `${way.from} ${way.section}, ${kind}: ${p.x.toFixed(0)}, ${p.z.toFixed(0)}, ${offGarage(p.x, p.z).toFixed(1)} off`); });
      const last = points.at(-1);
      if (kind === 'tank' || kind === 'stalker') assert.ok(Math.hypot(last.x, last.z) < TOWN_FOOT + 16, `${way.from} ${way.section}, ${kind} ${i}: it comes to the tower`);
      else assert.ok(hold < breach, `${way.from} ${way.section}, ${kind} ${i}: it stays outside the wall`);
    }
  });
  const [x, z] = garageAt([5, 0]);
  assert.ok(openAt(x, z) && !openAt(x, z, 7, true), 'where there is none its ground is open, as it was');
  assert.notDeepEqual(laneFor(9, 'tank', 0).points.at(-9), laneFor(9, 'tank', 0, false, WAYS_BY_GARAGE).points.at(-9), 'each set has lanes of its own');
});

test('a fight on a base with a Garage has it on the ground, broken or not; one without has not', () => {
  const [x, z] = garageAt([5, 0]), fought = (base) => baseSim({ base, by: 'compact' }), lots = { l10: { id: 'garage', level: 3 } }, on = { ...BASE_STATES.fight, lots: { ...BASE_STATES.fight.lots, ...lots } };
  for (const [base, has] of [[BASE_STATES.fight, false], [on, true], [hit(on), true]]) {
    const sim = fought(base);
    assert.equal(sim.terrain.open(x, z, 4), !has, 'the rigs’ ground');
    for (let t = 0; t < 90 && !sim.baseFight.vehicles.length; t += 1 / 30) sim.step(1 / 30, controls(sim));
    assert.ok(sim.baseFight.vehicles.length > 0);
    assert.ok(sim.baseFight.vehicles.every((v) => Boolean(v.lane.way.garage) === has), 'the ways they come by');
  }
});

test('its vehicles stand on its floors, clear of each other, the heavy ones at the wide door; the hurt are on the lift and by it', () => {
  const sizes = (v) => { const { reach } = ATTACKERS[`compact ${v.heavy ? 'shield' : 'tank'}`]; return reach; };
  for (const level of [1, 2, 3]) for (let heavy = 0; heavy * 2 <= GARAGE_PLACES[level]; heavy++) for (let light = 0; light + heavy * 2 <= GARAGE_PLACES[level]; light++) {
    const list = [...Array(heavy).fill({ heavy: true, hurt: false, ready: true }), ...Array(light).fill({ heavy: false, hurt: false, ready: true })], stands = garageStands(level, list);
    assert.ok(stands.every(Boolean), `level ${level}, ${heavy} heavy and ${light} light: each has its place`);
    stands.forEach((a, i) => stands.slice(i + 1).forEach((b, j) => { if (Math.abs(a.at[1] - b.at[1]) < 6) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) > (sizes(list[i]) + sizes(list[i + 1 + j])) * 0.62, `level ${level}, ${heavy} and ${light}: ${JSON.stringify(a.at)} and ${JSON.stringify(b.at)}`); }));
  }
  const hurt = garaged(BASE_STATES.garagehurt);
  assert.deepEqual(hurt.map((v) => [v.on, v.hurt > 0]).filter(([on]) => on === 'lift' || on === 'pad'), [['lift', true], ['pad', true]]);
  assert.deepEqual(garaged(BASE_STATES.garagebroken), [], 'none is seen in a ruin');
  const half = garaged(BASE_STATES.garage3).filter((v) => v.on === 'apron').length;
  assert.ok(half >= 1 && half <= 3, `${half} of five stand before it`);
});

// ---------- the base's screen ----------

const model = (base, asked, more = {}) => baseMapModel({ ...mergeProgress(null), credits: 5000, ...more, base }, asked);
const rows = (m) => m.panel.parts.map(({ title, rows: r }) => [title, r.map((x) => x.id)]);
test('the screen: a tenth place, what it is, its levels and its bay, and each vehicle with what it hits in the words of the defences', () => {
  const none = model(newBase(), { pick: 'l10' }), base = with3('tank', 'shield'), m = model(base, { pick: 'l10' }, { side: 'compact' });
  assert.deepEqual([none.places.filter((p) => p.kind === 'lot').length, none.panel.title, none.panel.sub, none.panel.buttons.map((b) => b.label)], [10, 'Garage', 'Not built', ['Build']]);
  assert.match(m.panel.sub, /3 of 6 places in use/);
  assert.deepEqual(m.panel.buttons.map((b) => [b.label, b.price]), [['Repair bay II', '3,000']]);
  const sale = m.panel.parts.at(-1);
  assert.deepEqual(sale.rows.map((r) => [r.id, r.hits.words]), [['tank', 'HITS GROUND'], ['flaktank', 'HITS AIR'], ['siegegun', 'HITS GROUND'], ['rack', 'HITS GROUND'], ['shield', 'HITS NOTHING, SHIELDS OTHERS'], ['arcgun', 'HITS GROUND AND AIR'], ['greatrockets', 'HITS GROUND']]);
  assert.ok(sale.rows.every((r) => SIGNS[r.id] && r.line && r.btn.act.make === 'compact') && sale.choice === null, 'a navy’s pilot has its own make');
  const free = model(base, { pick: 'l10', make: 'hegemony' }).panel.parts.at(-1);
  assert.deepEqual([free.choice.map((c) => c.on), free.rows[0].btn.act.make], [[false, true], 'hegemony'], 'any other has either');
  assert.ok(!rows(model(newBase(), { pick: 'l3' })).flat(2).includes('garage'), 'no other lot offers one');
});

test('the screen: ready, broken and in store, and what may be done with each', () => {
  let base = run(newBase(), build, buy('tank'), buy('tank'), buy('flaktank'), buy('rack'));
  base = hurtAt(hurtAt(base, 'veh3', 0), 'veh0', 0.6);
  const m = model(base, { pick: 'veh0' });
  assert.deepEqual(rows(m).slice(0, 3), [['Ready', ['tank', 'tank']], ['Broken', ['rack']], ['In store', ['flaktank']]]);
  assert.ok(m.panel.parts[0].rows[0].tags.includes('40% hurt'));
  assert.match(m.panel.line, /1 vehicle whole in 2 sectors/);
  assert.equal(m.places.find((p) => p.at === 'l10').on, true, 'a vehicle’s place on the map is the Garage');
  const [away] = m.panel.parts[0].rows[0].moves, back = m.panel.parts[2].rows[0].btn;
  assert.deepEqual([away.label, back.label], ['To store', 'Make ready']);
  assert.deepEqual(readyOf(run(base, away.act)).map((at) => run(base, away.act).vehicles[at.slice(3)].id), ['tank', 'flaktank']);
  assert.equal(readyOf(run(base, back.act))[0], 'veh0');
  assert.deepEqual(model(hit(base), { pick: 'l10' }).panel.buttons.map((b) => b.label), ['Fix', 'Salvage']);
  assert.equal(model(base).panel.title, 'In store', 'a wreck is its bay’s, not among what is broken of the base');
});

test('the screen says when each that is hurt is whole, and what the bay does in an attack', () => {
  let base = run(with3('tank', 'tank', 'rack', 'siegegun'), bay);
  assert.match(model(base, { pick: 'l10' }).panel.line, /^Repair bay II: 3 quick repairs an attack, then 20 s each\. After it, hurt ones whole in 1 sector, then a wreck\.$/);
  base = hurtAt(hurtAt(hurtAt(base, 'veh0', 0.6), 'veh1', 0), 'veh2', 0);
  assert.deepEqual(mendTimes(base), { veh0: 1, veh1: 2, veh2: 3 });
  for (let n = 1, b = base; n <= 3; n++) { b = bayOn(b); assert.equal(Object.keys(mendTimes(b)).length, 3 - n); }
  const tags = Object.fromEntries(model(base, { pick: 'l10' }).panel.parts.flatMap((p) => p.rows).filter((r) => r.tags).map((r) => [r.id + r.tags.join(), r.tags]));
  assert.ok(Object.values(tags).some((t) => t.includes('40% hurt') && t.includes('whole in 1 sector')) && Object.values(tags).some((t) => t.includes('broken') && t.includes('whole in 3 sectors')), JSON.stringify(tags));
  assert.deepEqual(mendTimes({ ...base, lots: { ...base.lots, l10: { ...base.lots.l10, broken: true } } }), {});
});
