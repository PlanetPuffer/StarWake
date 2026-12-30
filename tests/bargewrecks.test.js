// The prison barge among the wrecks of the rogues' space (src/sim/wreckcourse.js; docs/superpowers/specs/2026-12-29-prison-barge-design.md, Built PR 5): she comes
// in clear space and in view, no part of her goes through a wreck, she is always on her way, her waves find theirs, and one who hides is still fought.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { HANDS, amongPieces, shooter } from './handskit.js';
import { clearOfWrecks, rogueEnd } from './roguebosskit.js';
import { DT, controls } from './simkit.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { bossPhase } from '../src/sim/boss.js';
import { arriving } from '../src/sim/hyperspace.js';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
/** Fly `seconds` of it by `pilot`, her hull going down steadily to a tenth over them; `watch(sim, boss, seconds since she came)` each step once she is there. */
function fly(sim, pilot, seconds, watch) {
  Object.assign(sim.player.dmg, { hull: 1e7, hullMax: 1e7 }); // never down
  const events = [];
  let since = 0;
  while (since < seconds) {
    sim.step(DT, pilot(sim));
    events.push(...sim.drainEvents());
    const { boss } = sim;
    if (!boss) { assert.ok(sim.time < 20, 'she never came'); continue; }
    boss.dmg.hull = boss.dmg.hullMax * Math.max(0.1, 1 - since / seconds);
    boss.phase = bossPhase('barge', boss.dmg.hull, boss.dmg.hullMax);
    watch?.(sim, boss, since);
    since += DT;
  }
  return events;
}
const still = (sim) => controls(sim);
const flown = (seed) => amongPieces(shooter(HANDS.average, seed, { hunts: true, tires: true }));

test('over the shore she comes ahead of you, off your nose and in view, all of her clear of the wrecks', () => {
  let seen = 0, aside = 0;
  for (const seed of [...SEEDS, 9, 10, 11, 12, 32, 63, 123]) {
    const sim = rogueEnd({ seed });
    fly(sim, still, 0.1, (_, boss) => {
      const { position, quaternion } = sim.player.flight, to = boss.flight.position.clone().sub(position), far = to.length(), { x, y, z } = to.applyQuaternion(quaternion.clone().invert());
      assert.ok(far > 750, `seed ${seed}: ${far.toFixed(0)} off`);
      if (Math.hypot(x, y) / -z > 0.25 || z > 0) aside++;
      if (z < 0 && Math.abs(y / z) < 0.6 && Math.abs(x / z) < 1.05 && far < 1200) seen++;
      assert.ok(clearOfWrecks(sim, boss) > 0, `seed ${seed}: in a wreck`);
      assert.ok(boss.flight.position.length() + boss.radius <= sim.plan.arena, `seed ${seed}: past the edge`);
    });
  }
  assert.ok(aside >= 14, `off the nose in ${aside} of 15`);
  assert.ok(seen >= 12, `in view in ${seen} of 15`);
});

for (const alone of [false, true]) test(`no part of her goes through a wreck, and she is always on her way${alone ? ', where there is no shore' : ''}`, (t) => {
  for (const seed of [...SEEDS, 24, 54, 56, 58, 570]) { // (the last five once held her still, or had the ring hauled into her)
    let least = Infinity, slow = 0, n = 0;
    const sim = rogueEnd({ seed, alone });
    fly(sim, flown(seed), 75, (s, boss) => {
      if (n++ % 6) return;
      least = Math.min(least, clearOfWrecks(s, boss));
      if (!arriving(boss) && boss.flight.velocity.length() < 5) slow += 6 * DT;
    });
    t.diagnostic(`seed ${seed}: ${least.toFixed(0)} from a wreck at the nearest, ${slow.toFixed(1)} s all but still, ${sim.boss.ai.course.legs} legs`);
    assert.ok(least > 0, `seed ${seed}: ${(-least).toFixed(0)} into a wreck`);
    assert.ok(slow < 8, `seed ${seed}: still ${slow.toFixed(1)} s`);
    assert.ok(sim.boss.ai.course.legs >= 3, `seed ${seed}: ${sim.boss.ai.course.legs} legs`);
  }
});

test('one who sits among the wrecks is still fought: she comes round to where she sees them, and her waves find them', (t) => {
  let harmed = 0;
  for (const seed of SEEDS) {
    const sim = rogueEnd({ seed, alone: true }), hide = new Vector3();
    const ring = sim.greatPieces.reduce((a, b) => (b.pos.length() < a.pos.length() ? b : a));
    hide.copy(ring.pos).add(new Vector3(0, 0, 0));
    const hers = new Set();
    let taken = 0, was = null, far = 0, near = Infinity;
    const events = fly(sim, (s) => { s.player.flight.position.copy(hide); return controls(s, { brake: true }); }, 90, (s, boss) => {
      const { hull, shield } = s.player.dmg;
      if (was !== null) taken += Math.max(0, was - hull - shield);
      was = hull + shield;
      for (const e of s.enemies) if (e.alive && e.carrier === boss.id) { hers.add(e); if (!e.mount) near = Math.min(near, e.flight.position.distanceTo(hide)); }
      far += boss.flight.position.distanceTo(hide) > 1300 ? DT : 0;
    });
    const did = {};
    for (const e of events) if (e.type === 'barge') did[e.what] = (did[e.what] ?? 0) + 1;
    const lost = [...hers].filter((e) => !e.alive).length;
    t.diagnostic(`seed ${seed}: harm ${taken.toFixed(0)}, ${far.toFixed(0)} s over 1300 off, of hers ${hers.size}, ${lost} lost to the wrecks, to ${near.toFixed(0)} of them; ${JSON.stringify(did)}`);
    if (taken > 0) harmed++;
    assert.ok((did.riot ?? 0) + (did.elites ?? 0) >= 1 && near < 200, `seed ${seed}: her waves`);
  }
  assert.ok(harmed >= 7, `${harmed} of 8 harmed`);
});

test('nobody is out of her reach for good: from the other side of the wrecks she comes round to them', (t) => {
  for (const [seed, y] of [[1, -950], [3, 950], [5, -950]]) {
    const sim = rogueEnd({ seed, alone: true }), way = y / 10;
    let off = 0, near = Infinity, least = Infinity, n = 0;
    while (!sim.boss || (sim.time < 330 && near > 1000)) {
      const p = sim.player.flight.position;
      p.set(p.x * (1 - DT / 8), Math.abs(y - p.y) < 2 ? y : p.y + way * DT, p.z * (1 - DT / 8));
      Object.assign(sim.player.dmg, { hull: 1e7, hullMax: 1e7 });
      sim.step(DT, controls(sim, { brake: true }));
      sim.drainEvents();
      if (!sim.boss) continue;
      sim.boss.dmg.hull = sim.boss.dmg.hullMax;
      if (sim.time < 30) { off = Math.max(off, sim.boss.flight.position.distanceTo(p)); continue; }
      near = sim.boss.flight.position.distanceTo(p);
      if (n++ % 12 === 0) least = Math.min(least, clearOfWrecks(sim, sim.boss));
    }
    t.diagnostic(`seed ${seed}, at ${y}: ${off.toFixed(0)} off, then ${near.toFixed(0)} after ${sim.time.toFixed(0)} s; ${least.toFixed(0)} from a wreck at the nearest`);
    assert.ok(off > 1250, `seed ${seed}: never out of it`);
    assert.ok(near <= 1000, `seed ${seed}: still ${near.toFixed(0)} off`);
    assert.ok(least > 0, `seed ${seed}: into a wreck`);
  }
});

test('the gangs at work leave you alone beside her as they did before her, and no more ships fight at once than ever', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = rogueEnd({ seed, alone: true }), states = () => sim.gangs.crews.map((g) => g.state).join(), was = states(), up = new Vector3(0, 780, 0);
    let most = 0, waves = 0;
    fly(sim, (s) => { s.player.flight.position.copy(up); return controls(s, { brake: true }); }, 60, (s, boss) => {
      const free = s.enemies.filter((e) => e.alive && (!e.mount || e.riot || e.pair) && !ROLE_STATS[e.role].moored && !e.gang);
      most = Math.max(most, free.length);
      waves += free.some((e) => e.carrier === boss.id) ? 1 : 0;
    });
    assert.ok(waves > 0, `seed ${seed}: none of hers came`);
    assert.ok(most <= sim.fieldMax, `seed ${seed}: ${most} of ${sim.fieldMax}`);
    assert.equal(states(), was, `seed ${seed}`);
  }
});

test('your wing fights her there, and with her down the way out opens', () => {
  let harm = 0, sim;
  for (const seed of [2, 3, 4, 5]) {
    sim = rogueEnd({ seed });
    const hulls = () => [sim.boss, ...sim.boss.parts].reduce((n, p) => n + Math.max(0, p.dmg.hull), 0);
    let start = null;
    sim.invincible = true;
    for (let t = 0; t < 50; t += DT) {
      sim.step(DT, controls(sim)); // you fire at nothing yourself
      sim.drainEvents();
      if (sim.boss && start === null) { start = hulls(); assert.ok(sim.callWing().length > 0, 'no wing'); }
    }
    harm += start - hulls();
  }
  assert.ok(harm > 0, 'they did nothing to her');
  for (let t = 0; t < 60 && sim.phase === 'boss'; t += DT) { if (sim.boss?.alive) sim.boss.dmg.hull = Math.min(1, sim.boss.dmg.hull); sim.step(DT, flown(2)(sim)); sim.drainEvents(); }
  assert.notEqual(sim.phase, 'boss', 'she never fell');
  for (let t = 0; t < 30 && !sim.cleared && sim.phase !== 'gate'; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(sim.cleared || sim.phase === 'gate', `phase ${sim.phase}`);
});
