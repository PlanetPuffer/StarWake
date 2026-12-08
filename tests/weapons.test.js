import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSecondary, stepSecondary, spendCharge, resetSecondary, overcharge, lanceDamage } from '../src/sim/weapons.js';

const DT = 1 / 60;
const enemy = (id) => ({ id, alive: true });

/** Step `state` for `seconds` with the given inputs; returns every non-null result. */
function hold(state, seconds, inputs) {
  const out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const r = stepSecondary(state, { held: true, target: null, candidates: [], ...inputs }, DT);
    if (r) out.push(r);
  }
  return out;
}
const release = (state, inputs = {}) => stepSecondary(state, { held: false, target: null, candidates: [], ...inputs }, DT);

test('a seeker held on a target for the lock time is locked, and its release fires a locked missile', () => {
  const s = createSecondary('seeker', 1); // lock 0.8 s
  const t = enemy(1);
  assert.deepEqual(hold(s, 0.7, { target: t }), []);
  assert.equal(s.phase, 'locking');
  assert.equal(s.lockTarget, t);
  hold(s, 0.15, { target: t });
  assert.equal(s.phase, 'locked');
  const r = release(s, { target: t });
  assert.deepEqual(r, { fire: 'seeker', target: t });
  assert.equal(s.phase, 'idle');
});

test('a seeker released early fires a straight missile', () => {
  const s = createSecondary('seeker', 5); // lock 0.4 s
  const t = enemy(1);
  hold(s, 0.2, { target: t });
  assert.deepEqual(release(s, { target: t }), { fire: 'seeker', target: null });
  // With nothing targeted at all, the release still fires, straight.
  hold(s, 1, {});
  assert.deepEqual(release(s), { fire: 'seeker', target: null });
});

test('a lock is lost when the target dies or changes', () => {
  const s = createSecondary('seeker', 1);
  const a = enemy(1), b = enemy(2);
  hold(s, 1, { target: a });
  assert.equal(s.phase, 'locked');
  hold(s, 0.1, { target: b });
  assert.equal(s.phase, 'locking', 'a new target starts a new lock');
  assert.equal(s.lockTarget, b);
  assert.ok(s.lockT < 0.2);
  hold(s, 1, { target: b });
  assert.equal(s.phase, 'locked');
  b.alive = false;
  hold(s, DT, { target: b }); // even if the caller still names it
  assert.equal(s.phase, 'locking');
  assert.equal(s.lockTarget, null);
  assert.deepEqual(release(s), { fire: 'seeker', target: null });
});

test('a swarm held over three candidates paints them one per interval and releases two missiles each', () => {
  const s = createSecondary('swarm', 1); // 3 targets, one per 0.25 s, 2 per target
  const a = enemy(1), b = enemy(2), c = enemy(3), d = enemy(4);
  const candidates = [a, b, c, d];
  hold(s, DT, { candidates });
  assert.deepEqual(s.painted, [a], 'the first paint lands on the press');
  hold(s, 0.25, { candidates });
  assert.deepEqual(s.painted, [a, b]);
  hold(s, 0.25, { candidates });
  assert.deepEqual(s.painted, [a, b, c]);
  hold(s, 1, { candidates });
  assert.deepEqual(s.painted, [a, b, c], 'level 1 paints at most three');
  const r = release(s);
  assert.equal(r.fire, 'swarm');
  assert.deepEqual(r.targets, [a, b, c]);
  assert.equal(s.stats.perTarget, 2);
  assert.deepEqual(s.painted, []);
});

test('a painted enemy that dies is dropped, and a swarm with nothing painted fires nothing', () => {
  const s = createSecondary('swarm', 1);
  const a = enemy(1), b = enemy(2);
  hold(s, 0.3, { candidates: [a, b] });
  a.alive = false;
  hold(s, DT, { candidates: [b] });
  assert.deepEqual(s.painted, [b]);
  assert.deepEqual(release(s).targets, [b]);
  hold(s, 1, { candidates: [] });
  assert.equal(release(s), null);
  assert.equal(s.charges, s.stats.charges, 'nothing spent');
});

test('a lance released early fires nothing and keeps its charge', () => {
  const s = createSecondary('lance', 1); // 1.2 s
  hold(s, 1.0, {});
  assert.equal(s.phase, 'charging');
  assert.ok(s.chargeT > 0.95 && s.chargeT < 1.05);
  assert.equal(release(s), null);
  assert.equal(s.charges, 1);
  assert.equal(s.chargeT, 0);
});

test('a lance released at its charge time fires the minimum shot', () => {
  const s = createSecondary('lance', 5); // 0.7 s
  hold(s, 0.5, {});
  assert.equal(overcharge(s), 0, 'not yet charged: no overcharge');
  s.chargeT = s.stats.chargeTime; // exactly charged (a sum of steps lands either side of it)
  assert.equal(overcharge(s), 0, 'no overcharge yet');
  assert.deepEqual(release(s), { fire: 'lance', over: 0 });
});

test('held past its charge time the lance overcharges, linearly, to full over its overcharge time', () => {
  const s = createSecondary('lance', 1); // 1.2 s, then 1.5 s more
  hold(s, 1.2 + 0.75, {});
  assert.ok(Math.abs(overcharge(s) - 0.5) < 1e-6, `halfway: ${overcharge(s)}`);
  const half = release(s);
  assert.equal(half.fire, 'lance');
  assert.ok(Math.abs(half.over - 0.5) < 1e-6);
  hold(s, 1.2 + 1.5 - DT, {});
  assert.ok(overcharge(s) < 1, 'not quite full a step short of it');
  hold(s, 2 * DT, {}); // a sum of steps lands either side of the exact time: one past it is surely full
  assert.equal(overcharge(s), 1, 'full');
  assert.deepEqual(release(s), { fire: 'lance', over: 1 });
});

test('a lance held past full overcharge stays at full: it never fires on its own and never fizzles', () => {
  const s = createSecondary('lance', 1);
  assert.deepEqual(hold(s, 10, {}), [], 'nothing fires while held');
  assert.equal(s.phase, 'charging');
  assert.equal(s.chargeT, s.stats.chargeTime + s.stats.overchargeTime, 'the charge stops at full');
  assert.equal(overcharge(s), 1);
  assert.deepEqual(release(s), { fire: 'lance', over: 1 });
  assert.equal(s.charges, 1, 'the world spends the charge, not the release');
});

test('a lance held to its cap is at full overcharge whatever its times: (1.2 + 1.6) - 1.2 is not exactly 1.6', () => {
  for (const overchargeTime of [1.5, 1.6, 1.4, 1.25 / 1.2]) {
    const s = createSecondary('lance', 1, 0, { ...createSecondary('lance', 1).stats, overchargeTime });
    hold(s, 5, {});
    assert.equal(overcharge(s), 1, `full at ${overchargeTime}`);
    assert.deepEqual(release(s), { fire: 'lance', over: 1 });
  }
});

test("the lance's damage: the minimum shot at no overcharge, 1.5x halfway, 2x full", () => {
  for (const level of [1, 3, 5]) {
    const st = createSecondary('lance', level).stats;
    assert.equal(lanceDamage(st, 0), st.damage);
    assert.ok(Math.abs(lanceDamage(st, 0.5) - st.damage * 1.5) < 1e-9);
    assert.ok(Math.abs(lanceDamage(st, 1) - st.damage * 2) < 1e-9);
  }
  assert.equal(lanceDamage(createSecondary('lance', 1).stats, 1), 720);
  assert.equal(lanceDamage(createSecondary('lance', 5).stats, 1), 1320);
});

test("a lance with no overcharge time (a kit's) stops at its charge time and always fires the minimum shot", () => {
  const stats = { ...createSecondary('lance', 1).stats, overchargeTime: 0 };
  const s = createSecondary('lance', 1, 0, stats);
  hold(s, 5, {});
  assert.equal(s.chargeT, stats.chargeTime);
  assert.equal(overcharge(s), 0);
  assert.deepEqual(release(s), { fire: 'lance', over: 0 });
});

test('flak, mines and EMP fire on press, once per press', () => {
  for (const id of ['flak', 'mines', 'emp']) {
    const s = createSecondary(id, 1);
    assert.deepEqual(hold(s, 0.5, {}), [{ fire: id }], `${id} fires once while held`);
    assert.equal(release(s), null);
  }
});

test('charges refill one at a time at the recharge rate and never exceed the maximum', () => {
  const s = createSecondary('flak', 5); // 3 charges, 3 s each (the new primaries design, §4)
  assert.equal(s.charges, 3);
  for (let i = 0; i < 2; i++) spendCharge(s);
  assert.equal(s.charges, 1);
  release(s);
  for (let i = 0; i < Math.round(2.9 / DT); i++) release(s);
  assert.equal(s.charges, 1);
  for (let i = 0; i < Math.round(0.2 / DT); i++) release(s);
  assert.equal(s.charges, 2, 'one charge after 3 s');
  for (let i = 0; i < Math.round(20 / DT); i++) release(s);
  assert.equal(s.charges, 3);
  assert.equal(s.rechargeT, 0, 'no credit builds up while full');
  spendCharge(s);
  for (let i = 0; i < Math.round(1 / DT); i++) release(s);
  assert.equal(s.charges, 2, 'a fresh spend from full starts the recharge from zero');
});

test('nothing fires at zero charges, and spending never goes below zero', () => {
  for (const id of ['seeker', 'swarm', 'lance', 'flak', 'mines', 'emp']) {
    const s = createSecondary(id, 1);
    while (s.charges > 0) spendCharge(s);
    spendCharge(s);
    assert.equal(s.charges, 0);
    const got = hold(s, 0.05, { target: enemy(1), candidates: [enemy(2)] });
    assert.deepEqual(got, [], id);
    assert.equal(s.phase, 'idle', id);
    assert.equal(release(s), null, id);
  }
});

test('resetSecondary drops a lock, paints and charge, and a still-held button is not a new press', () => {
  const seeker = createSecondary('seeker', 1);
  const t = enemy(1);
  hold(seeker, 1, { target: t });
  resetSecondary(seeker);
  assert.equal(seeker.phase, 'idle');
  assert.equal(seeker.lockTarget, null);
  assert.deepEqual(hold(seeker, 1, { target: t }), []);
  assert.equal(seeker.phase, 'idle', 'the hold must be released first');
  assert.equal(release(seeker), null);

  const swarm = createSecondary('swarm', 1);
  hold(swarm, 0.6, { candidates: [enemy(1), enemy(2)] });
  resetSecondary(swarm);
  assert.deepEqual(swarm.painted, []);
  assert.equal(release(swarm), null);

  const lance = createSecondary('lance', 1);
  hold(lance, 2, {});
  resetSecondary(lance);
  assert.equal(lance.chargeT, 0);
  assert.equal(release(lance), null);

  const flak = createSecondary('flak', 1);
  resetSecondary(flak);
  assert.deepEqual(hold(flak, 0.1, {}), [], 'a click weapon waits for a fresh press too');
});
