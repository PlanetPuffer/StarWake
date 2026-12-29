// The prison barge's broadside (sim/bargebroadside.js): each shot out of a window seen lit, in the order they lit, through nothing of hers;
// the gap between the two sheets is safe and the sheets are not; whom it is for, and when it may not begin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLANK, UNIT, WINDOWS } from '../src/gen/warships/bargelayout.js';
import { clearLine } from '../src/sim/bargebeam.js';
import { BROADSIDE, LIGHTS, SHOTS, flankTo } from '../src/sim/bargebroadside.js';
import { HOLD_BEAM } from '../src/sim/bargefight.js';
import { V, bolts, meet, on, said } from './bargelinekit.js';

const wants = ['broadside'], seen = (m) => { // every bolt of hers, where it was first seen, and when
  const at = new Map();
  return { at, each: (t) => { for (const b of bolts(m.sim)) { const k = `${b.index}:${b.serial}`; if (!at.has(k)) at.set(k, { t, from: b.pos.clone().sub(b.vel.clone().multiplyScalar(b.flown / b.vel.length())), way: b.vel.clone().normalize() }); } } };
};

test('the windows light from bow to stern, and fire in that order', () => {
  for (const side of [1, -1]) {
    const lights = LIGHTS[side];
    assert.equal(lights.length, WINDOWS[side].length);
    for (const a of lights) for (const b of lights) if (a.at[2] < b.at[2]) assert.ok(a.t < b.t);
    for (const s of SHOTS[side]) assert.ok(s.t + BROADSIDE.tell >= lights[s.i].t + BROADSIDE.tell, 'never before its window has been lit as long as the warning');
    assert.equal(SHOTS[side].length, lights.length * BROADSIDE.rounds);
  }
});

for (const [name, at, side] of [['right', V(420, -20, 0), 1], ['left', V(-480, 40, 60), -1], ['high off her right', V(420, 130, -120), 1]]) test(`every shot at one off her ${name} leaves a lit window and passes through nothing of hers`, () => {
  const m = meet(at, { wants }), all = seen(m);
  assert.equal(flankTo(m.boss, m.sim.player.flight), side);
  assert.ok(on(m, 15, () => said(m, 'window').length > 0 && m.ai.broadside.mode === 'rest', all));
  assert.equal(all.at.size, SHOTS[side].length, 'all of them');
  const { position, quaternion } = m.boss.flight; // (at rest or nearly: her own way is taken off through her frame)
  for (const { way } of all.at.values()) assert.ok(way.dot(V(side, 0, 0).applyQuaternion(quaternion)) > 0.5, 'outward');
  for (const s of SHOTS[side]) {
    const from = V(side * FLANK * UNIT, s.at[1] * UNIT, s.at[2] * UNIT);
    for (const [up, along] of [[0, 0], [0.55, 0.3], [-0.55, -0.3], [0.4, -0.3]]) {
      const to = from.clone().add(V(side * 700, 700 * Math.tan(up), 700 * Math.tan(along)));
      assert.ok(clearLine(m.boss, from.clone().applyQuaternion(quaternion).add(position), to.applyQuaternion(quaternion).add(position), 0), `${s.at} at ${up}, ${along}`);
    }
  }
});

test('one who stays is hit; one who moves into the gap between the decks is not', () => {
  const at = V(430, -20, 0), stays = meet(at, { wants });
  assert.ok(on(stays, 15, () => said(stays, 'window').length > 0 && stays.ai.broadside.mode === 'rest'));
  assert.ok(stays.hurt > 0, 'the fire is not safe');
  const goes = meet(at, { wants });
  on(goes, 15, () => goes.ai.broadside.laid);
  const up = goes.ai.broadside.deck === 0 ? 1 : -1;
  const y = at.y, t0 = goes.sim.time;
  assert.ok(on(goes, 15, () => goes.ai.broadside.mode === 'rest', { each: () => { goes.at.y = y + up * Math.min(24, (goes.sim.time - t0) * 60); } }));
  assert.ok(said(goes, 'window').length > 0);
  assert.equal(goes.hurt, 0, 'the gap is');
});

test('not at one off her bow, dead astern or hard against her, nor in her first stage; nor at one she holds', () => {
  for (const [at, stage] of [[V(0, 60, -900), 2], [V(0, 60, 900), 2], [V(420, -20, 0), 1]]) {
    const m = meet(at, { stage, wants });
    on(m, 6);
    assert.equal(said(m, 'lights').length, 0, `${at.toArray()}, stage ${stage}`);
  }
  const m = meet(V(420, 60, -100), { wants: ['grip'] });
  m.ai.grip.wait = HOLD_BEAM.tell;
  let both = 0;
  on(m, 20, () => false, { each: () => { if (m.ai.grip.mode !== 'rest') { m.ai.broadside.wait = 0; if (m.ai.broadside.mode !== 'rest') both++; } } });
  assert.ok(said(m, 'finds').length > 0);
  assert.equal(both, 0);
});

test('one gone out of sight before it is laid: her windows go dark, and that took no turn', () => {
  const m = meet(V(420, -20, 0), { wants });
  assert.ok(on(m, 5, () => m.ai.broadside.mode === 'lights'));
  m.at = V(0, 0, 9000);
  on(m, 0.3, () => false, { each: () => { m.ai.seen = false; } });
  if (m.ai.broadside.mode !== 'rest') m.sim.player.alive = false;
  on(m, 0.2);
  assert.equal(m.ai.broadside.mode, 'rest');
  assert.equal(m.ai.turns.on, null);
  assert.equal(said(m, 'window').length, 0);
});
