// The prison barge's waves (sim/bargewaves.js), her riot line and her elites by turns, and the elites themselves (sim/bargeelites.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNIT } from '../src/gen/warships/bargelayout.js';
import { MAX_ENEMIES } from '../src/sim/world.js';
import { ELITES, pairMark } from '../src/sim/bargeelites.js';
import { WAVES } from '../src/sim/bargewaves.js';
import { mayBegin } from '../src/sim/bargeturns.js';
import { clearLine } from '../src/sim/bargebeam.js';
import { QUARRY_ROLES } from '../src/sim/ai.js';
import { KITS } from '../src/sim/kits.js';
import { DT } from './simkit.js';
import { V, meet, on, shoot } from './bargelinekit.js';

const AT = V(620, 60, -420);
const pair = (m) => m.ai.elites.ships.filter((s) => s.alive);
const out = (m) => on(m, 25, () => m.ai.elites.ships.length > 0 && m.ai.elites.mode === 'rest');
const called = (m) => m.events.filter((e) => e.what === 'riot' || e.what === 'elites').map((e) => e.what);
const flying = (sim) => sim.enemies.filter((e) => e.alive && !e.mount).length;
/** Every ship of hers down but `but`. */
const fell = (m, but = 0) => m.sim.enemies.filter((e) => e.carrier === m.boss.id && e.alive && !e.mount).slice(but).forEach((e) => hit(m, e));
/** `e` shot from close over it: down, unless told otherwise. */
const hit = (m, e, damage = 1e6) => shoot(m, e.flight.position.clone().add(V(0, 12, 0)), e.flight.position, e.flight.velocity, damage);

test('none in her first stage; in each after it they come, the last too', () => {
  for (const stage of [1, 2, 3, 4]) {
    const m = meet(AT, { stage, wants: ['elites'] });
    on(m, 6, () => { m.boss.dmg.hull = m.boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.01); return false; });
    assert.equal(called(m).length, stage === 1 ? 0 : 1, `stage ${stage}`);
  }
});

test('either comes first, then they come turn about', () => {
  const firsts = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const m = meet(AT, { seed });
    Object.assign(m.ai.waves, { kind: null, wait: null });
    assert.ok(on(m, 4, () => called(m).length > 0));
    firsts.add(called(m)[0]);
    if (seed > 2) continue;
    on(m, 40, () => called(m).length === 4, { each: () => fell(m) });
    const all = called(m);
    assert.equal(all.length, 4);
    assert.ok(all.every((k, i) => i === 0 || k !== all[i - 1]), `${all}`);
  }
  assert.equal(firsts.size, 2);
});

test('the next comes a set time after the last began, however fast that is shot down', () => {
  const m = meet(AT, { wants: ['line'] });
  let first = null, next = null;
  on(m, 25, () => next !== null, { each: () => {
    fell(m);
    if (first === null && called(m).length === 1) first = m.sim.time;
    if (called(m).length === 2) next = m.sim.time;
  } });
  assert.ok(Math.abs(next - first - WAVES.every) < 0.3, `${next - first} s`);
});

test('…and no sooner than that is down to one', () => {
  const m = meet(AT, { wants: ['elites'] });
  assert.ok(out(m));
  on(m, WAVES.every + 4);
  assert.deepEqual(called(m), ['elites'], 'two still fly');
  fell(m, 1);
  assert.ok(on(m, 16, () => called(m).length === 2), 'and with one left the line comes');
});

test('then she lets you have a breath, longer the longer they took to beat, and those left over count among the next', () => {
  const rests = [2, 24, 70].map((late) => {
    const m = meet(AT, { wants: ['elites'], sector: 8 });
    assert.ok(out(m));
    on(m, late);
    const since = m.sim.time;
    fell(m, 1);
    assert.ok(on(m, 40, () => called(m).length === 2));
    assert.ok(m.ai.line.size + 1 <= 9, 'one round of them at the most');
    return m.sim.time - since;
  });
  assert.ok(rests[0] < 10, `beaten at once, ${rests[0]} s`);
  assert.ok(rests[1] > rests[0] && rests[1] > 11 && rests[1] < 17, `${rests[1]} s`);
  assert.ok(Math.abs(rests[2] - WAVES.most) < 1.5, `never longer than ${WAVES.most}: ${rests[2]} s`);
});

const stageTo = (m, stage) => { m.boss.phase = stage; m.boss.dmg.hull = m.boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.01); };

test('each stage after her second brings its round at once, with no rest and no wait', () => {
  const m = meet(AT, { wants: ['elites'], sector: 8 });
  assert.ok(out(m));
  for (const [stage, late] of [[3, 30], [4, 1]]) { // a long rest owed, then the set time still to run
    on(m, late);
    fell(m, 1);
    on(m, 0.1);
    const n = called(m).length;
    stageTo(m, stage);
    assert.ok(on(m, 3, () => called(m).length === n + 1), `stage ${stage}: ${called(m)}`);
    assert.ok(on(m, 25, () => m.ai.waves.fought > 0), 'all of them out');
  }
  assert.deepEqual(called(m), ['elites', 'riot', 'elites'], 'turn about');
});

test('…but not while more than one of the last round flies, and then only one round for it', () => {
  const m = meet(AT, { wants: ['elites'], sector: 8 });
  assert.ok(out(m));
  stageTo(m, 3);
  on(m, 8);
  assert.deepEqual(called(m), ['elites'], 'three still fly');
  fell(m, 1);
  assert.ok(on(m, 3, () => called(m).length === 2), 'as soon as one is left');
  on(m, 0.1);
  fell(m);
  on(m, WAVES.every - 1);
  assert.equal(called(m).length, 2, 'the one after it waits its time');
});

test('one left of an earlier round still counts when its kind has come again: two of hers flying, no round', () => {
  const m = meet(AT, { wants: ['line'], sector: 8 }), hers = () => m.sim.enemies.filter((e) => e.alive && e.carrier === m.boss.id && !e.mount);
  const kept = [];
  for (const [round, kind] of [['riot', 'line'], ['elites', 'elites'], ['riot', 'line']].entries()) {
    assert.ok(on(m, 60, () => called(m).length === round + 1), kind[0]);
    assert.ok(on(m, 25, () => m.ai.waves.fought > 0));
    const fresh = hers().filter((e) => !kept.includes(e));
    if (kind[1] === 'line') kept.push(fresh.pop());
    fresh.forEach((e) => hit(m, e));
  }
  on(m, 40);
  assert.equal(hers().length, 2, `the first line's and the last's: ${hers().map((e) => [e.role, Boolean(e.riot), kept.indexOf(e)])} ${called(m)}`);
  assert.equal(called(m).length, 3, `${called(m)}`);
  hit(m, hers()[0]);
  assert.ok(on(m, 25, () => called(m).length === 4));
});

test('with little room a smaller wave comes, never past the most ships in a fight; with next to none it waits for room', () => {
  const crowded = (others) => {
    const m = meet(AT, { wants: ['line'] });
    for (let i = 0; i < others; i++) m.sim.spawnEnemy('dart', V(0, 1200, 40 * i), undefined, i, { fenced: true });
    return m;
  };
  const few = crowded(3);
  assert.ok(on(few, 20, () => few.ai.line.mode === 'stands', { each: () => assert.ok(flying(few.sim) <= MAX_ENEMIES) }));
  assert.equal(few.ai.line.ships.length, 4);
  const none = crowded(5), { sim } = none;
  on(none, 6);
  assert.equal(called(none).length, 0);
  for (const e of sim.enemies.filter((x) => x.role === 'dart').slice(0, 2)) hit(none, e);
  assert.ok(on(none, 6, () => called(none).length === 1), 'as soon as there is room');
});

test('a line that is due has the next turn before her other attacks', () => {
  const m = meet(AT, { wants: ['line'] }), { turns } = m.ai;
  turns.ended = m.sim.time; // the gap after another attack
  on(m, DT);
  assert.ok(!mayBegin(turns, 'broadside', m.sim.player, m.sim.time + 2 * DT + 0.01) || turns.on === 'line');
  assert.ok(on(m, 3, () => called(m).length === 1));
});

test('two elites, three from sector 8, out of the hatch and through nothing of hers', () => {
  for (const [sector, many] of [[4, 2], [8, 3]]) {
    const m = meet(AT, { wants: ['elites'], sector }), was = new Map();
    let first = null;
    assert.ok(on(m, 25, () => m.ai.elites.ships.length > 0 && m.ai.elites.mode === 'rest', { each: () => {
      for (const s of pair(m)) {
        const p = s.flight.position.clone(), from = was.get(s.id);
        if (from && !(s.mount?.shut)) assert.ok(clearLine(m.boss, from, p, 0), `${p.clone().sub(m.boss.flight.position).toArray().map(Math.round)}`);
        first ??= p.clone().sub(m.boss.flight.position);
        was.set(s.id, p);
      }
      if (pair(m).length) assert.ok(m.ai.hatch.open > 0.3, 'the hatch is up');
    } }));
    assert.equal(pair(m).length, many);
    assert.ok(first.z > 38 * UNIT && first.z < 44 * UNIT && Math.abs(first.x) < 11.4 * UNIT, 'the first is seen in the hatch');
  }
});

test('they are the real thing: an elite\'s hull and a kit of their own, in ships of the rogues\' pool, not the same each time', () => {
  const flown = new Set();
  for (let seed = 1; seed <= 8; seed++) {
    const m = meet(AT, { wants: ['elites'], seed, sector: 8 });
    assert.ok(out(m));
    for (const s of pair(m)) {
      assert.ok(s.elite && s.kit?.secondaries.length > 0 && s.side === 'rogue');
      assert.ok(Object.hasOwn(KITS, s.role) && QUARRY_ROLES.includes(s.role), s.role);
      flown.add(s.role);
    }
  }
  assert.ok(flown.size >= 3, `${[...flown]}`);
});

test('they fight you: they come at you and hurt you, and keep by each other', () => {
  let hurt = 0, near = 0, all = 0;
  for (const seed of [1, 2, 3]) {
    const m = meet(V(700, 260, 0), { wants: ['elites'], seed });
    assert.ok(out(m));
    m.hurt = 0;
    on(m, 20, () => false, { each: () => {
      const [a, b] = pair(m);
      if (!a || !b) return;
      all++;
      if (a.flight.position.distanceTo(b.flight.position) < 400) near++;
    } });
    hurt += m.hurt;
  }
  assert.ok(hurt > 60, `${hurt} of hull in a minute`);
  assert.ok(near > 0.75 * all, `${near} of ${all} steps near each other`);
});

test('whoever hits one of them has the other after them: a squadmate too', () => {
  const m = meet(AT, { wants: ['elites'], wing: 1 }), [mate] = m.sim.wing;
  assert.ok(out(m));
  const [a, b] = pair(m), { position, velocity } = a.flight;
  m.sim.projectiles.spawn({ pos: position.clone().add(V(0, 12, 0)), vel: V(0, -1200, 0).add(velocity), damage: 0.1, owner: 'wing', source: mate.id, life: 1, radius: 1 });
  on(m, 0.1);
  assert.ok(a.pair.by === mate.id, 'he hit it');
  assert.ok(pairMark(b, m.sim) === mate && b.ai.quarry === mate);
  mate.alive = false;
  on(m, 0.1);
  assert.ok(pairMark(b, m.sim) !== mate);
});

test('each place is paid for once, however often they come', () => {
  const m = meet(AT, { wants: ['elites'] }), pays = [];
  for (let round = 0; round < 2; round++) {
    Object.assign(m.ai.waves, { kind: 'elites', wait: 0 });
    assert.ok(on(m, 25, () => pair(m).length === 2 && m.ai.elites.mode === 'rest'));
    const was = m.sim.score;
    fell(m);
    on(m, 0.1);
    pays.push(m.sim.score - was);
  }
  assert.ok(pays[0] > 0 && pays[1] === 0, `${pays}`);
});

test('her fall ends them, wherever they came from', () => {
  const m = meet(AT, { wants: ['elites'] });
  assert.ok(out(m));
  fell(m, 1);
  assert.ok(on(m, 15, () => m.ai.line.mode === 'stands'));
  const all = m.sim.enemies.filter((e) => e.alive && e.carrier === m.boss.id);
  assert.ok(all.some((e) => e.pair) && all.length > 4, 'one of the pair and a line');
  m.boss.phase = 4;
  m.boss.dmg.hull = 1;
  Object.assign(m.boss.dmg.staying, { marks: [], seal: 0 });
  shoot(m, m.boss.flight.position.clone().add(V(182, 200, 0)), m.boss.flight.position.clone().add(V(182, 0, 0)), V(), 1e6);
  assert.ok(on(m, 1, () => !m.boss.alive), 'she is down');
  on(m, 0.1);
  assert.ok(all.every((e) => !e.alive || e.disarmed), 'dark at once');
  on(m, 4);
  assert.ok(all.every((e) => !e.alive));
});
