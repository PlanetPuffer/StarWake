// The prison barge's fire drums (sim/bargefuel.js): off the rack on her stern, astern; they stop, burn and go out, hurt whoever flies in,
// go off early when shot, hers with them; and none is left once she is gone. And that nobody finds a place by her where nothing comes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RACK, UNIT } from '../src/gen/warships/bargelayout.js';
import { BROADSIDE } from '../src/sim/bargebroadside.js';
import { FIRE_DRUMS, asternOf, fireAt, rackEnd } from '../src/sim/bargefuel.js';
import { TURNS } from '../src/sim/bargeturns.js';
import { V, meet, on, said, shoot } from './bargelinekit.js';

const ASTERN = V(0, 60, RACK.end * UNIT + 286), // as far behind her rack, however long she is
  OFF = 57 * UNIT, HARD = 37.7 * UNIT, // off her flank, and hard against it
  wants = ['fuel'], { rolls, burns, each } = FIRE_DRUMS;
const rolled = (m) => on(m, 12, () => m.ai.fuel.out.length === each);

test('from her third stage, at one dead astern: every drum off the end of its rack, one after another', () => {
  const early = meet(ASTERN, { stage: 2, wants });
  on(early, 6);
  assert.equal(said(early, 'rattles').length, 0);
  const m = meet(ASTERN, { stage: 3, wants });
  assert.ok(asternOf(m.boss, m.sim.player.flight));
  const gone = new Set();
  assert.ok(on(m, 12, () => {
    for (const d of m.ai.fuel.out) if (!gone.has(d)) { gone.add(d); assert.ok(d.from.distanceTo(rackEnd(m.boss, V())) < 5, 'where the rack ends'); }
    return gone.size === each;
  }));
  assert.equal(m.ai.fuel.left, 0);
  on(m, 12);
  assert.equal(m.ai.fuel.left, each, 'and the rack fills');
});

test('they stop where they are sent, burn there and go out by themselves', () => {
  const m = meet(ASTERN, { stage: 3, wants });
  rolled(m);
  on(m, rolls);
  const [d] = m.ai.fuel.out, was = d.pos.clone();
  on(m, 1.5);
  assert.ok(d.pos.distanceTo(was) < 1 && d.wide > FIRE_DRUMS.wide * 0.9);
  on(m, rolls + burns + 1);
  assert.equal(m.ai.fuel.out.length, 0);
  assert.equal(fireAt(rolls + burns), 0);
  let mines = 0;
  m.sim.ordnance.forEachActive((o) => { if (o.fuel) mines++; });
  assert.equal(mines, 0);
});

test('one in a fire is hurt, by a little at a time; one beside it is not', () => {
  for (const [off, harmed] of [[0, true], [FIRE_DRUMS.wide + 60, false]]) {
    const m = meet(ASTERN, { stage: 3, wants });
    rolled(m);
    m.at = null;
    const fires = m.ai.fuel.out, d = fires[0], f = m.sim.player.flight, away = d.to.clone().sub(m.boss.flight.position).normalize().multiplyScalar(off);
    const spot = d.to.clone().add(off ? V(0, 1, 0).multiplyScalar(off + 60).add(away) : away);
    m.hurt = 0;
    on(m, 6, () => false, { each: () => f.position.copy(spot) });
    assert.equal(m.hurt > 0, harmed, `${off}: ${m.hurt}`);
    assert.ok(m.hurt < 120);
  }
});

test('one shot goes off early, and one beside it with it', () => {
  const m = meet(ASTERN, { stage: 3, wants });
  assert.ok(on(m, 12, () => m.ai.fuel.out.length >= 3 && m.ai.fuel.out[2].t > 0.2));
  const d = m.ai.fuel.out[0], next = m.ai.fuel.out.slice(1).filter((e) => e.pos.distanceTo(d.pos) < FIRE_DRUMS.blast * 0.9);
  let n = 0;
  assert.ok(next.length > 0);
  assert.ok(on(m, 2, () => said(m, 'early').length > 0, { each: () => { if (n++ % 6 === 0) shoot(m, d.pos.clone().add(V(0, 60, 0)), d.pos, d.o.vel); } }));
  assert.ok(!m.ai.fuel.out.includes(d) && next.some((e) => m.ai.fuel.out.includes(e)), 'by itself at first');
  on(m, FIRE_DRUMS.chain + 0.1);
  assert.ok(next.every((e) => !m.ai.fuel.out.includes(e)), 'then those beside it');
});

test('one that goes off early hurts what of hers is beside it: a rogue, and her own hull if it is still by her stern', () => {
  const m = meet(ASTERN, { stage: 3, wants });
  assert.ok(on(m, 12, () => m.ai.fuel.out.length > 0 && m.ai.fuel.out[0].t > 0.05));
  const { boss, sim } = m, [d] = m.ai.fuel.out, own = sim.spawnEnemy('strafer', d.pos.clone().add(V(0, 30, 0)), undefined, 0, { fenced: true }), far = sim.spawnEnemy('strafer', d.pos.clone().add(V(0, 400, 0)), undefined, 0, { fenced: true });
  const was = [own, far, boss].map((s) => s.dmg.hull + s.dmg.shield);
  d.goes = 0; // as another beside it sets it off
  on(m, 0.02);
  assert.equal(said(m, 'early').length, 1);
  const took = [own, far, boss].map((s, i) => was[i] - (s.alive ? s.dmg.hull + s.dmg.shield : 0));
  assert.ok(took[0] > 0 && took[2] > 0, `${took}`);
  assert.equal(took[1], 0, 'one farther off is not');
});

test('dead astern of her tower, off either flank and hard against it, what is meant for there begins every cycle of it', () => {
  for (const [at, what, { every }] of [[ASTERN, 'rattles', FIRE_DRUMS], [V(OFF, -20, 40), 'lights', BROADSIDE], [V(-OFF, -20, 40), 'lights', BROADSIDE], [V(HARD, -10, 40), 'lights', BROADSIDE], [V(-HARD, -10, 40), 'lights', BROADSIDE]]) for (const stage of [3, 4]) {
    const m = meet(at, { stage, wants: ['grip', 'broadside', 'fuel', 'rockets', 'scrap'] }), came = [0];
    m.ai.block.side = at.x > 0 ? -1 : 1; // (the flank she keeps in her last stage: bargestorm.test.js has the other)
    on(m, 50, () => false, { each: (t) => { if (said(m, what).length >= came.length) came.push(t); m.boss.dmg.hull = m.boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.01); m.boss.phase = stage; } });
    const gaps = [...came.slice(1), 50].map((t, i) => t - came[i]), cycle = every[stage - 1] + 6; // (its rest, its warning, and as long as it flies or rolls)
    assert.ok(came.length > 3 && gaps.every((g) => g < cycle), `${at.toArray()}, stage ${stage}: ${gaps.map((g) => g.toFixed(0))}, of ${cycle}`);
  }
});

test('no place in the air for another: nothing rolls, and that took no turn', () => {
  const m = meet(ASTERN, { stage: 3, wants });
  assert.ok(on(m, 5, () => said(m, 'rattles').length > 0));
  while (m.sim.ordnance.spawn({ kind: 'mine', pos: V(0, 9000, 0), vel: V(), life: 60, arm: Infinity, owner: 'enemy' }));
  on(m, FIRE_DRUMS.tell + 0.1);
  assert.deepEqual([said(m, 'rolls').length, m.ai.fuel.mode, m.ai.turns.on, m.ai.turns.last], [0, 'rest', null, null]);
});

test('two that hold or close a way are never on at once, and there is a gap between them', () => {
  const m = meet(V(-500, 60, 100), { stage: 3, wants: ['grip', 'broadside', 'fuel', 'rockets', 'line'], sector: 8 });
  m.ai.rockets.winds = 0;
  let was = null, ended = -1e9, begun = 0;
  on(m, 60, () => false, { each: () => {
    m.boss.dmg.hull = m.boss.dmg.hullMax * 0.49; m.boss.phase = 3;
    const { on: now } = m.ai.turns, { grip, broadside, fuel } = m.ai;
    assert.ok([grip, broadside, fuel].filter((a) => a.mode !== 'rest').length <= 1);
    if (now && !was) { begun++; assert.ok(m.sim.time - ended > TURNS.gap - 0.1 || m.ai.turns.ended !== ended, `${now}`); }
    if (!now && was) ended = m.ai.turns.ended;
    was = now;
  } });
  assert.ok(begun >= 3, `${begun}`);
});
