// The block that breaks off the prison barge in her last stage (sim/bargebreak.js), and the storm of it that swirls round her (sim/bargestorm.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BREAKS, blockPose, blockStands } from '../src/sim/bargebreak.js';
import { STORM, outerAt, stormAt } from '../src/sim/bargestorm.js';
import { flankTo } from '../src/sim/bargebroadside.js';
import { shipHit } from '../src/sim/boss.js';
import { DT } from './simkit.js';
import { V, bolts, forMate, meet, on, said } from './bargelinekit.js';
import { Quaternion } from 'three';
import { UNIT } from '../src/gen/warships/bargelayout.js';

const FAR = V(0, 900, 0);
const still = (m) => { m.boss.ai.swing?.set(0, 0, 0); };
/** She with a block gone and its storm turning, you at `at`. */
function storms(at, { seed = 3, ...with_ } = {}) {
  const m = meet(FAR, { stage: 4, seed, ...with_ });
  assert.ok(on(m, 12, () => m.ai.storm.mode === 'turns'));
  m.at = at.clone();
  m.hurt = 0;
  still(m);
  return m;
}
const side = (m) => m.ai.block.side;

test('in her last stage and no sooner a block breaks off, after a sign, the one or the other', () => {
  const sides = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const m = meet(FAR, { stage: 3, seed });
    on(m, 5);
    assert.equal(m.ai.block.mode, 'whole');
    m.boss.phase = 4;
    m.boss.dmg.hull = m.boss.dmg.hullMax * 0.24;
    assert.ok(on(m, 1, () => m.ai.block.mode === 'tears'));
    const from = m.sim.time;
    assert.ok(on(m, 5, () => m.ai.block.mode === 'loose'));
    assert.ok(m.sim.time - from >= BREAKS.tears - 0.1, 'the seam burns first');
    sides.add(side(m));
  }
  assert.equal(sides.size, 2);
});

test('what stood on it goes with it: its walls, its drum, its windows; what stood elsewhere stays', () => {
  const m = meet(FAR, { stage: 4 });
  const at = (x, y, z) => V(x, y, z).applyQuaternion(m.boss.flight.quaternion).add(m.boss.flight.position), meets = (s) => shipHit(m.boss, at(s * 190, 400, 100), at(s * 190, -400, 100), 1, 1) !== null;
  assert.ok(on(m, 5, () => m.ai.block.mode === 'tears'));
  const lost = side(m), drums = m.boss.parts.filter((p) => p.role === 'rocketdrum'), others = m.boss.parts.filter((p) => p !== drums[lost > 0 ? 0 : 1]);
  assert.ok(meets(1) && meets(-1), 'she is whole yet');
  assert.ok(!blockStands(m.ai, lost) && flankTo(m.boss, { position: at(lost * 400, 20, 0) }) === 0, 'but fires no more from there');
  assert.ok(on(m, 5, () => m.ai.block.mode === 'loose'));
  assert.ok(!meets(lost) && meets(-lost));
  assert.ok(!drums[lost > 0 ? 0 : 1].alive && others.every((p) => p.alive), 'its drum with it, and nothing else');
  assert.ok(Math.abs(flankTo(m.boss, { position: at(-lost * 400, 20, 0) })) === 1);
  const score = m.sim.score;
  on(m, 1);
  assert.equal(m.sim.score, score);
});

test('no broadside from the flank she has lost, however long you lie off it; the other fires on', () => {
  for (const s of [1, -1]) {
    const m = meet(FAR, { stage: 4, wants: ['broadside'], seed: 5 });
    assert.ok(on(m, 12, () => m.ai.block.mode === 'gone'));
    m.at = V(s * side(m) * 620, 20, 0);
    m.events.length = 0;
    on(m, 14);
    assert.equal(said(m, 'lights').length > 0, s === -1);
  }
});

test('the block goes out and away from her, over nothing of hers, and whoever it goes into is thrown clear, once', () => {
  const m = meet(FAR, { stage: 4 });
  assert.ok(on(m, 5, () => m.ai.block.mode === 'loose'));
  const out = (t) => blockPose(m.ai.block, t, V(), new Quaternion()).sub(m.ai.block.pos).applyQuaternion(m.ai.block.turn.clone().invert());
  assert.ok(Math.abs(out(0).x) < 28.6 * UNIT && side(m) * out(BREAKS.parts).x > 38.6 * UNIT, `${out(BREAKS.parts).x}`);
  m.at = V(side(m) * 42.9 * UNIT, 0, 0);
  m.hurt = 0;
  on(m, BREAKS.parts);
  assert.ok(m.hurt > 0);
  const { hurt } = m;
  on(m, STORM.gathers - 0.5);
  assert.equal(m.hurt, hurt, 'nor does it hurt while it gathers');
});

test('then it swirls round her: an arm, a hole, an arm pass over one who stays, and he is hurt in the arms alone', () => {
  const m = storms(V(0, STORM.over + 380, 0)), runs = [];
  let was = 0;
  on(m, 25, () => {
    const { arm } = stormAt(m.boss, m.sim.player.flight.position), hurt = m.hurt > was;
    was = m.hurt;
    if (runs.at(-1)?.arm !== arm) runs.push({ arm, t: 0, hurt: 0 });
    runs.at(-1).t += DT;
    if (hurt) runs.at(-1).hurt++;
    return false;
  });
  const whole = runs.slice(1, -1);
  assert.ok(whole.length >= 6);
  for (const r of whole) assert.ok(r.arm ? r.hurt >= 4 && r.t < 4 : r.hurt === 0 && r.t > 1.7, JSON.stringify(r));
});

test('there is always time to get in or out by a hole, and her bow and stern are open', () => {
  const each = (2 * Math.PI) / STORM.arms, hole = ((1 - STORM.full) * each - STORM.lags) / STORM.turns; // one that is over the whole way in at once
  for (const z of [0, 300, 500]) assert.ok((outerAt(z) - STORM.inner) / 130 < hole + STORM.lags / STORM.turns, `${z}`);
  assert.ok(hole > 0.9);
  const m = storms(V(0, 0, -700));
  on(m, 8, () => { assert.ok(!stormAt(m.boss, m.sim.player.flight.position).inside); return false; });
  assert.equal(m.hurt, 0);
});

test('you hear an arm come before it is on you, each time; and it hurts a squadmate in it, said to be his', () => {
  const m = storms(V(0, STORM.over + 380, 0), { wing: 1 });
  let last = -9, arms = 0, was = false;
  const { mate, keeps } = forMate(m, 'storm', V(0, STORM.over + 380, 120)), had = mate.dmg.hull;
  m.events.length = 0;
  on(m, 20, () => {
    const { arm } = stormAt(m.boss, m.sim.player.flight.position);
    if (m.events.at(-1)?.what === 'sweeps' && m.events.length > arms) { last = m.sim.time; arms = m.events.length; }
    if (arm && !was && m.sim.time > 3) assert.ok(m.sim.time - last > 0.3, `${m.sim.time - last}`);
    was = arm;
    return false;
  }, { each: keeps });
  assert.ok(said(m, 'sweeps').length >= 3);
  assert.ok(mate.dmg.hull < had);
  assert.ok(said(m, 'caught').length >= 1 && said(m, 'caught').every((e) => e.mate));
});

test('the drum on the block that goes fires no more from when its seam burns', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const m = meet(V(700, 500, -200), { stage: 3, seed, wants: ['rockets'] });
    assert.ok(on(m, 10, () => m.ai.rockets.part !== null));
    const own = m.ai.rockets.own;
    m.ai.block.side = own === 1 ? -1 : 1;
    if (own > 1) continue; // the middle one stands
    m.boss.phase = 4;
    assert.ok(on(m, 1, () => m.ai.block.mode === 'tears'));
    on(m, 0.1);
    const left = m.boss.parts[own].ai.left;
    assert.notEqual(m.ai.rockets.own, own, 'its turn is over');
    on(m, BREAKS.tears - 0.3);
    assert.equal(m.boss.parts[own].ai.left, left);
  }
});

test('she holds nobody where it passes', () => {
  const m = storms(V(0, STORM.over + 380, 0));
  m.ai.grip.wait = 0;
  on(m, 8);
  assert.equal(said(m, 'finds').length, 0);
});

test('with her end it is over at once', () => {
  const m = storms(V(0, STORM.over + 380, 0)), { boss, sim } = m;
  boss.dmg.hull = 1;
  if (boss.dmg.staying) Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  const x = -side(m) * 180, at = V(x, 0, 0).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
  sim.projectiles.spawn({ pos: at.clone().add(V(0, 250, 0)), vel: V(0, -900, 0), damage: 1e5, owner: 'player', life: 1, radius: 2 });
  assert.ok(on(m, 0.6, () => !boss.alive));
  m.hurt = 0;
  on(m, 6);
  assert.equal(m.hurt, 0);
  assert.equal(bolts(sim).length, 0);
});
