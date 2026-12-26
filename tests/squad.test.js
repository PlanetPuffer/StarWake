// The one mind for a side (the squadron duel design, §3 and §4.1's nerve; src/sim/squad.js): pure, a view in, orders
// out. Its leader and formation, whom it picks on, how many it sends at you, covering their own, pulling out and nerve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SQUAD, createSide, gain, leaderOf, lose, offsetOf, stepSide } from '../src/sim/squad.js';
import { DUEL_NERVE, DUEL_NERVE_GREEN } from '../src/sim/duel.js';

const DT = 1 / 60;
const at = (x, z = 0) => new Vector3(x, 0, z);
const member = (id, over = {}) => ({ id, pos: at(id * 10, -300), hull: 1, stubborn: false, hunter: false, hitByYou: false, chaser: -1, ...over });
const view = (members, yours = [], you = { id: 1000, pos: at(0), seen: true }) => ({ members, yours, you });
const mate = (id, health = 1, over = {}) => ({ id, pos: at(id), health, ...over });
const ids = (n) => Array.from({ length: n }, (_, i) => i + 1);
const onYou = (o) => [...o.orders].filter(([, v]) => !v.quarry && !v.spare && !v.leave).map(([id]) => id);
const on = (o, id) => [...o.orders].filter(([, v]) => v.quarry === id).map(([m]) => m);
const run = (side, v, seconds) => {
  let out;
  for (let t = 0; t < seconds; t += DT) out = stepSide(side, v, DT);
  return out;
};

test('the leader is the pilot with a score to settle, else the best, the first of equals', () => {
  const p = (id, tier, rival = false) => ({ id, tier, rival });
  assert.equal(leaderOf([p(1, 'rookie'), p(2, 'veteran'), p(3, 'regular', true)]).id, 3);
  assert.equal(leaderOf([p(1, 'rookie'), p(2, 'veteran'), p(3, 'veteran')]).id, 2);
});

test('they arrive in formation: the leader ahead, the rest in a vee behind, no two in one place', () => {
  const spots = ids(5).map((i) => offsetOf(i - 1));
  assert.deepEqual(spots[0], [0, 0, 0]);
  for (const s of spots.slice(1)) assert.ok(s[2] > 0, 'behind the leader');
  assert.equal(new Set(spots.map((s) => s.join())).size, 5);
});

test('two at a time go for the mate worst hurt, for FOCUS seconds, then choose again', () => {
  const side = createSide(ids(5));
  const yours = [mate(20, 0.9), mate(21, 0.4), mate(22, 0.7)];
  const out = run(side, view(ids(5).map((i) => member(i)), yours), 1);
  assert.equal(out.focus, 21);
  assert.equal(on(out, 21).length, 2);
  assert.ok(!on(out, 21).includes(1), 'the leader is not sent while others can be');
  yours[2].health = 0.1;
  assert.equal(run(side, view(ids(5).map((i) => member(i)), yours), SQUAD.focus - 2).focus, 21, 'held');
  assert.equal(run(side, view(ids(5).map((i) => member(i)), yours), 2).focus, 22, 'chosen again');
});

test('by turns: between mates hurt alike, the one picked longest ago', () => {
  const side = createSide(ids(3));
  const v = view(ids(3).map((i) => member(i)), [mate(20), mate(21)]);
  assert.equal(run(side, v, 1).focus, 20);
  assert.equal(run(side, v, SQUAD.focus).focus, 21);
  assert.equal(run(side, v, SQUAD.focus).focus, 20);
});

test('a flight of two picks on a mate with one, the other staying on you', () => {
  const side = createSide(ids(2));
  const out = run(side, view([member(1), member(2)], [mate(20)]), 1);
  assert.deepEqual(on(out, 20), [2]);
  assert.deepEqual(onYou(out), [1]);
});

test('never more than two on you, whoever they are; the rest are kept off you', () => {
  for (const n of [3, 4, 5]) {
    const side = createSide(ids(n));
    const out = run(side, view(ids(n).map((i) => member(i, { hunter: true }))), 2);
    assert.equal(onYou(out).length, 2, `${n} with no mates`);
    assert.equal([...out.orders.values()].filter((o) => o.spare).length, n - 2);
    assert.equal(out.focus, null);
  }
});

test('a side of rookies in a duel comes for you one at a time, two still on a mate, one sworn to you before any', () => {
  const side = createSide(ids(4), DUEL_NERVE_GREEN);
  const out = run(side, view(ids(4).map((i) => member(i)), [mate(20), mate(21)]), 1);
  assert.equal(onYou(out).length, 1);
  assert.equal(on(out, 20).length, 2);
  const sworn = run(createSide(ids(4), DUEL_NERVE_GREEN), view(ids(4).map((i) => member(i, i === 3 ? { sworn: 1000 } : {})), [mate(20)]), 1);
  assert.deepEqual(onYou(sworn), [3]);
  assert.equal(onYou(run(createSide(ids(5), DUEL_NERVE), view(ids(5).map((i) => member(i)), [mate(20)]), 1)).length, SQUAD.onYou, 'any other tier two');
});

test('with one place on you, the last you hit has it, no more often than SWAP, and keeps it', () => {
  const side = createSide(ids(4), DUEL_NERVE_GREEN), members = ids(4).map((i) => member(i)), yours = [mate(20)], v = view(members, yours);
  const comes = (o) => [...o.orders].filter(([, x]) => (!x.quarry && !x.spare) || x.quarry === 1000).map(([id]) => id);
  const [a, b] = on(run(side, v, 1), 20);
  const hit = (id) => {
    for (const m of members) m.hitByYou = m.id === id;
    stepSide(side, v, DT);
    for (const m of members) m.hitByYou = false;
    return comes(run(side, v, 0.5));
  };
  assert.deepEqual(hit(a), [a], 'drawn off the mate');
  assert.deepEqual(hit(b), [b], 'the last you hit');
  assert.deepEqual(hit(a), [b], 'not again so soon');
  run(side, v, SQUAD.swap);
  assert.deepEqual(hit(a), [a]);
});

test('a third one hit, two drawn off a mate on you, takes the place of the one longest there and keeps it', () => {
  const side = createSide(ids(5)), members = ids(5).map((i) => member(i)), v = view(members, [mate(20)]);
  const comes = (o) => [...o.orders].filter(([, x]) => (!x.quarry && !x.spare) || x.quarry === 1000).map(([id]) => id).sort();
  const pickers = on(run(side, v, 1), 20);
  for (const m of members) m.hitByYou = pickers.includes(m.id);
  assert.deepEqual(comes(stepSide(side, v, DT)), pickers.toSorted());
  const third = members.find((m) => !pickers.includes(m.id));
  for (const m of members) m.hitByYou = m === third;
  stepSide(side, v, DT);
  third.hitByYou = false;
  const after = comes(run(side, v, 1));
  assert.equal(after.length, 2);
  assert.ok(after.includes(third.id), 'not taken back');
});

test('with one place on you and one sworn to you in it, a cover whose chaser you are does not make it two', () => {
  const side = createSide(ids(4), DUEL_NERVE_GREEN), members = ids(4).map((i) => member(i, i === 1 ? { sworn: 1000, stubborn: true } : {})), v = view(members, [mate(20)]);
  run(side, v, 1);
  Object.assign(members[3], { hull: 0.1, chaser: 1000 });
  const out = stepSide(side, v, DT);
  assert.deepEqual(out.fell, [4]);
  assert.deepEqual([...out.orders].filter(([, o]) => o.quarry === 1000 || (!o.quarry && !o.spare && !o.back)).map(([id]) => id), [1]);
});

test('one held off that you hit takes the place of the one longest on you, no more often than SWAP', () => {
  const side = createSide(ids(4));
  const members = ids(4).map((i) => member(i));
  const before = onYou(run(side, view(members), 2));
  const out4 = members.find((m) => !before.includes(m.id));
  out4.hitByYou = true;
  const after = onYou(stepSide(side, view(members), DT));
  assert.ok(after.includes(out4.id) && after.length === 2);
  out4.hitByYou = false;
  const other = members.find((m) => !after.includes(m.id));
  other.hitByYou = true;
  assert.ok(!onYou(stepSide(side, view(members), DT)).includes(other.id), 'not again so soon');
  assert.ok(onYou(run(side, view(members), SQUAD.swap)).includes(other.id));
});

test('one hurt under a quarter pulls out, holding nothing, and is gone after LEAVE; a stubborn one stays', () => {
  const side = createSide(ids(5));
  const members = ids(5).map((i) => member(i));
  run(side, view(members), 1);
  members[1].hull = 0.2;
  members[2].hull = 0.2;
  members[2].stubborn = true;
  const out = stepSide(side, view(members), DT);
  assert.deepEqual(out.pulled, [2]);
  assert.ok(out.orders.get(2).leave > 0);
  assert.equal(out.orders.get(3).leave, undefined);
  let gone = [];
  for (let t = 0; t < SQUAD.leave + 0.1; t += DT) gone.push(...stepSide(side, view(members.filter((m) => !gone.includes(m.id))), DT).gone);
  assert.deepEqual(gone, [2]);
});

test('covering their own: the nearest turns on whoever is chasing the one pulling out', () => {
  const side = createSide(ids(4));
  const members = ids(4).map((i) => member(i, { pos: at(i * 100) }));
  const yours = [mate(20, 1, { pos: at(330) })];
  run(side, view(members, yours), 1);
  Object.assign(members[1], { hull: 0.1, chaser: 20 });
  const out = stepSide(side, view(members, yours), DT);
  assert.equal(out.orders.get(3).quarry, 20, 'the nearest to the chaser');
  // Chased by you: the nearest to you comes for you by name, whatever its habit would pick, and takes one of your places.
  const side2 = createSide(ids(5)), five = ids(5).map((i) => member(i, { pos: at(i * 100) }));
  run(side2, view(five, yours), 1);
  Object.assign(five[4], { hull: 0.1, chaser: 1000 });
  const you = stepSide(side2, view(five, yours), DT);
  assert.equal(you.orders.get(1).quarry, 1000);
  assert.ok(onYou(you).length <= 1);
});

test('hitting one that picks on your mate draws it off them onto you, and no other takes its place till they choose again', () => {
  const side = createSide(ids(5));
  const members = ids(5).map((i) => member(i)), yours = [mate(20, 0.5)];
  const [picker] = on(run(side, view(members, yours), 1), 20);
  members[picker - 1].hitByYou = true;
  const out = stepSide(side, view(members, yours), DT);
  assert.equal(out.orders.get(picker).quarry, 1000, 'on you');
  assert.equal(on(out, 20).length, 1, 'no replacement');
  assert.ok(on(out, 1000).length + onYou(out).length <= 2, 'still two at most on you');
  members[picker - 1].hitByYou = false;
  assert.equal(on(run(side, view(members, yours), 2), 20).length, 1, 'held');
  assert.equal(on(run(side, view(members, yours), SQUAD.focus), 20).length, 2, 'chosen again');
});

test('one not to hand when its side breaks (a rider holds it) leaves as soon as it is back', () => {
  const side = createSide(ids(3));
  const members = ids(3).map((i) => member(i));
  lose(side, 2);
  assert.ok(stepSide(side, view([members[0]]), DT).broke);
  const out = stepSide(side, view([members[0], members[2]]), DT);
  assert.ok(out.orders.get(3).leave > 0);
  assert.deepEqual(run(side, view([members[0], members[2]]), SQUAD.leave + 1).orders.size, 0);
});

test('nerve: a side breaks at half, and a side of two under half, so not for one hurt pilot', () => {
  const broken = (n, loses, pulls = 0, leader = false) => {
    const side = createSide(ids(n));
    const members = ids(n).map((i) => member(i));
    for (let i = 0; i < pulls; i++) members[n - 1 - i].hull = 0.1;
    for (let i = 0; i < loses; i++) lose(side, leader && i === 0 ? 1 : i + 2);
    return stepSide(side, view(members.filter((m) => !side.out.has(m.id))), DT).broke;
  };
  assert.ok(!broken(2, 0, 1), 'two: one hurt');
  assert.ok(broken(2, 1), 'two: one down');
  assert.ok(broken(3, 1), 'three: one down is half');
  assert.ok(!broken(4, 1), 'four: one down');
  assert.ok(broken(4, 1, 0, true), 'four: the leader down costs 2');
  assert.ok(broken(5, 1, 1), 'five: one down and one out is 2.5');
  assert.ok(!broken(5, 1), 'five: one down');
  assert.ok(broken(5, 2), 'five: two down');
});

test('nerve: shot down on the way out costs the rest; downing one of yours gives 0.5 back, never past the start', () => {
  const side = createSide(ids(5));
  const members = ids(5).map((i) => member(i));
  gain(side);
  assert.equal(side.nerve, 5);
  members[2].hull = 0.1;
  stepSide(side, view(members), DT);
  assert.equal(side.nerve, 4);
  lose(side, 3);
  assert.equal(side.nerve, 3.5);
  gain(side);
  assert.equal(side.nerve, 4);
  lose(side, 1);
  assert.equal(side.nerve, 2, 'the leader 2');
});

test('once it breaks all of them pull out together, a stubborn one too, and jump after LEAVE', () => {
  const side = createSide(ids(3));
  const members = [member(1, { stubborn: true }), member(2), member(3)];
  lose(side, 2);
  const live = view([members[0], members[2]], [mate(20)]);
  const out = stepSide(side, live, DT);
  assert.ok(out.broke && side.broken);
  assert.deepEqual([...out.orders.values()].map((o) => o.leave > 0), [true, true]);
  assert.equal(stepSide(side, live, DT).broke, false, 'said once');
  const gone = [];
  for (let t = 0; t < SQUAD.leave + 0.1; t += DT) gone.push(...stepSide(side, live, DT).gone);
  assert.deepEqual([...new Set(gone)].sort(), [1, 3]);
});

test('the leader lost, the rest fight on by the same orders; the same view gives the same orders', () => {
  const play = () => {
    const side = createSide(ids(5));
    const members = ids(5).map((i) => member(i));
    run(side, view(members, [mate(20)]), 1);
    lose(side, 1);
    return run(side, view(members.slice(1), [mate(20)]), 3);
  };
  const out = play();
  assert.equal(on(out, 20).length, 2);
  assert.equal(onYou(out).length, 2);
  assert.deepEqual([...out.orders], [...play().orders]);
});

test('two you drew off a mate and one covering a friend from you are still two on you', () => {
  const side = createSide(ids(5)), hurt = { id: 20, pos: at(20), health: 0.4 };
  const seen = (over) => view(ids(5).map((i) => member(i, over(i))), [hurt]);
  run(side, seen(() => ({})), 1);
  const picked = [...side.pickers];
  stepSide(side, seen((i) => ({ hitByYou: picked.includes(i) })), DT);
  assert.equal(side.drawn.size, 2);
  const free = ids(5).filter((i) => !picked.includes(i)), leaving = free[2];
  const out = stepSide(side, seen((i) => (i === leaving ? { hull: 0.1, chaser: 1000 } : { pos: at(picked.includes(i) ? 900 : i) })), DT);
  assert.ok(side.cover && !picked.includes(side.cover.by), 'the set-up: a third covers');
  assert.ok(on(out, 1000).length + onYou(out).length <= 2, `${on(out, 1000)} and ${onYou(out)} on you`);
});
