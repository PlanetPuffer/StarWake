// Your capital falling in a fleet battle (the fleet battles design, §6, "Built: PR 5"). The battle is lost but the
// sector goes on: a warp hole opens and the fight does not stop. Fly through the hole for the next sector with what
// your kills earned, no clear bonus and no standing; or stay: kills pay as usual, you cannot land, the rival capital
// cannot be destroyed, and crippling it pays half a capital raid's clear, still with no standing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLEAR_BONUS } from '../src/sim/world.js';
import { BOSS_CLEAR_SHARE, capitalPay } from '../src/sim/bosspay.js';
import { TURRETS, BAY } from '../src/sim/capitalraid.js';
import { holdsAboard, takesIn } from '../src/sim/landing.js';
import { battleSector, capitalsOf, fleetOf, fly, launched } from './battlekit.js';
import { breakPart } from './capitalkit.js';
import { approach, flyIn } from './landingkit.js';
import { DT, controls } from './simkit.js';

/** A battle flown past its opening and 20 s on. */
const battle = (options) => {
  const sim = battleSector(options);
  launched(sim);
  fly(sim, 20);
  return sim;
};

/** `sim`'s battle with your capital's bar dropped, flown until the warp hole opens: the events seen. */
function fall(sim) {
  capitalsOf(sim).ours.hullBar.hp = 1;
  const seen = [];
  fly(sim, 60, (e) => {
    seen.push(e);
    return e.type === 'gateOpen';
  });
  return seen;
}

/** Fly through `sim`'s open gate or warp hole: the events. */
function through(sim) {
  const { pos, normal } = sim.gate, f = sim.player.flight, seen = [];
  f.position.copy(pos).addScaledVector(normal, -6);
  fly(sim, 2, (e) => {
    seen.push(e);
    return e.type === 'warp';
  }, () => {
    f.velocity.copy(normal).multiplyScalar(60);
    return controls(sim);
  });
  return seen;
}

/**
 * Every turret and bay of `cap`'s broken by you, one at a time: its turrets first, then (once the doors its broken
 * batteries jam have swung open, a Bastion's) its bays. The events.
 */
function cripple(sim, cap) {
  const seen = [];
  for (const p of cap.parts) if (p.alive && TURRETS.has(p.role)) seen.push(...breakPart(sim, p));
  fly(sim, 3, (e) => seen.push(e) && false);
  for (const p of cap.parts) if (p.alive && p.role === BAY) seen.push(...breakPart(sim, p));
  return seen;
}

test('your capital falls: a warp hole opens and the fight goes on (the phase stays the battle\'s, not a calm gate)', () => {
  const sim = battle();
  const seen = fall(sim);
  assert.equal(seen.find((e) => e.type === 'battleOver')?.won, false);
  const open = seen.find((e) => e.type === 'gateOpen');
  assert.equal(open?.hole, true, 'a warp hole, not a gate');
  assert.equal(sim.gate.hole, true);
  assert.equal(sim.phase, 'battle', 'the fight goes on');
  assert.equal(sim.cleared, false);
  fly(sim, 30);
  assert.equal(sim.phase, 'battle', 'still on, 30 s later');
  assert.ok(fleetOf(sim, capitalsOf(sim).theirs).length > 0, "the rival's fleet still flies");
});

test('leave through the warp hole: the run moves on with what your kills earned, no clear bonus, no standing', () => {
  const sim = battle();
  fall(sim);
  const score = sim.score;
  const seen = through(sim);
  assert.ok(seen.some((e) => e.type === 'warp'), 'through the hole');
  assert.equal(sim.phase, 'warped');
  assert.equal(seen.some((e) => e.type === 'sectorClear'), false, 'no clear bonus');
  assert.equal(sim.score, score, 'nothing paid for leaving');
  assert.equal(sim.cleared, false);
});

test('your capital takes no one in once its bar is down: aboard, you are launched; flying, you cannot land', () => {
  const sim = battle();
  const { ours } = capitalsOf(sim);
  const bay = ours.plan.bays.findIndex((b) => Math.abs(b.open[0]) === 1);
  approach(sim, ours, 20, { bay });
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  ours.hullBar.hp = 1;
  const seen = [];
  fly(sim, 60, (e) => {
    seen.push(e);
    return e.type === 'launch';
  });
  assert.equal(seen.find((e) => e.type === 'launch')?.forced, true, 'launched as it falls');
  assert.equal(sim.player.landing, null);
  assert.ok(ours.alive && ours.finishedBy === null, 'before it breaks up');
  assert.equal(holdsAboard(ours, sim.ship.side), false);
  assert.equal(takesIn(ours, sim.ship.side), false);
});

test('the rival capital cannot be destroyed once yours has fallen: its bar never moves again', () => {
  const sim = battle();
  const { theirs } = capitalsOf(sim);
  fall(sim);
  const hp = theirs.hullBar.hp;
  fly(sim, 40);
  assert.equal(theirs.hullBar.hp, hp);
  assert.equal(theirs.core, null);
  assert.ok(theirs.alive);
});

test("stay and cripple the rival capital: half a capital raid's clear (its bonus and its capital's share), no flawless, the sector still not cleared", () => {
  const sim = battle();
  const { theirs } = capitalsOf(sim);
  fall(sim);
  const hole = sim.gate;
  const seen = cripple(sim, theirs);
  fly(sim, 2, (e) => {
    seen.push(e);
    return e.type === 'sectorClear';
  });
  assert.ok(theirs.crippled, 'crippled');
  const clear = seen.find((e) => e.type === 'sectorClear');
  assert.equal(clear?.battle, 'lost');
  assert.equal(clear.crippled, true);
  assert.equal(clear.role, theirs.design);
  assert.equal(clear.bonus, Math.round((CLEAR_BONUS * 8) / 2));
  assert.equal(clear.boss, Math.round((10 * capitalPay(8) * BOSS_CLEAR_SHARE) / 2));
  assert.equal(clear.flawless, false);
  assert.equal(seen.some((e) => e.type === 'supply'), false, 'no supply drop');
  assert.equal(sim.cleared, false, 'not a cleared sector: no credits, mastery or standing for it');
  assert.equal(sim.defeated[theirs.design], undefined, 'no boss downed (see run.js masteryGained)');
  assert.equal(sim.phase, 'gate', 'the fight is over');
  assert.equal(sim.gate, hole, 'the warp hole stays where it is');
  assert.equal(seen.filter((e) => e.type === 'gateOpen').length, 0);
  assert.ok(through(sim).some((e) => e.type === 'warp'));
});

test('a rival capital already crippled as yours falls: the crippled clear comes at once', () => {
  const sim = battle();
  const { theirs } = capitalsOf(sim);
  cripple(sim, theirs);
  assert.ok(theirs.crippled);
  const seen = fall(sim);
  fly(sim, 1, (e) => seen.push(e) && false);
  assert.equal(seen.find((e) => e.type === 'sectorClear')?.crippled, true);
  assert.equal(sim.phase, 'gate');
});

test('debug: J after your capital has fallen cripples the rival (unscored); Shift+J drops your capital\'s bar so it falls', () => {
  const sim = battle();
  const { ours, theirs } = capitalsOf(sim);
  sim.loseBattle();
  assert.ok(ours.hullBar.hp > 0 && ours.hullBar.hp < ours.hullBar.max * 0.05, 'its last broadside');
  fly(sim, 60, (e) => e.type === 'gateOpen');
  assert.equal(sim.battleOver, 'lost');
  sim.skipWave();
  sim.step(DT, controls(sim));
  assert.ok(theirs.crippled);
  assert.equal(sim.phase, 'gate');
});
