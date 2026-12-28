// The breaking wreck, the last duel's first place (src/sim/starwakewreck.js): its pieces stand clear of each other, the Starwake sews every
// gap without touching one, its wound closes only unhurt, whoever is between two pieces as they shut is caught and whoever left is not, and it ends clean.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { hullGap } from '../src/sim/boss.js';
import { CORNERS, GAPS, NEEDLE, TEAR, WOUND, WRECK } from '../src/sim/starwakewreck.js';
import { DT, controls } from './simkit.js';
import { starwakeSim } from './starwakekit.js';

/** The duel in the wreck, its pieces come, you still in the open corner and not to be hurt by its guns. */
function laid() {
  const sim = starwakeSim({ dark: false, answers: [] }), { wreck } = sim.starwake;
  sim.starwake.great.nextAt = wreck.needle.nextAt = Infinity;
  run(sim, WRECK.gathers + 0.2);
  return { sim, wreck, foe: sim.starwake.foe };
}
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) { each(t); sim.step(DT, controls(sim, { throttle: 0 })); events.push(...sim.drainEvents()); }
  return events;
}
const what = (events) => events.filter((e) => e.type === 'starwakeWreck').map((e) => e.what);
/** A place in the middle of gap `i`: `along` it, `over` it, from its middle; in the world. */
function inGap(wreck, i, along = 0, over = 0) {
  const g = GAPS[i], [a, b] = [g.a, g.b].map((c) => wreck.pieces.find((p) => p.corner === c)), p = a.home.clone().add(b.home).multiplyScalar(0.5).setComponent(g.across, 0);
  p.setComponent(g.along, p.getComponent(g.along) + along).setComponent(g.over, p.getComponent(g.over) + over);
  return p.applyQuaternion(wreck.turn).add(wreck.at);
}
/** You held in gap `i`, the ship by its end, and it sews; `off(t)` where in the gap you are, [along, over]. Its steps are given to `each`. */
function sews(i, { end = 1, off = () => [0, 0], each = () => {} } = {}) {
  const { sim, wreck, foe } = laid(), you = sim.player, n = wreck.needle;
  sim.invincible = true;
  const hold = () => { const t = n.mode === 'tight' ? n.t : 0; you.flight.position.copy(inGap(wreck, i, ...off(t))); you.flight.velocity.set(0, 0, 0); };
  hold();
  foe.flight.position.copy(inGap(wreck, i, end * (NEEDLE.long - 20), 0));
  n.nextAt = 0;
  const events = run(sim, 9, () => { hold(); if (n.mode !== 'none') n.nextAt = Infinity; each(sim, wreck, foe); });
  return { sim, wreck, events, n };
}

test('six pieces, each in a corner of its own, stand 100 and more apart as they turn', () => {
  const { sim, wreck } = laid(), at = new Vector3();
  assert.equal(wreck.pieces.length, 6);
  assert.equal(new Set(wreck.pieces.map((p) => p.corner)).size, 6);
  for (const p of wreck.pieces) assert.equal(CORNERS[p.corner].horn, p.o.arc % 2 === 1);
  let least = Infinity;
  for (let k = 0; k < 5; k++) {
    run(sim, 9, () => { sim.starwake.foe.dmg.hull = sim.starwake.foe.dmg.hullMax; sim.player.dmg.hull = sim.player.dmg.hullMax; });
    for (const { o } of wreck.pieces) for (const s of o.hull.solids) {
      at.copy(s.center).applyQuaternion(o.flight.quaternion).add(o.flight.position);
      for (const other of sim.solidHulls) if (other !== o) least = Math.min(least, hullGap(other, at) - Math.max(s.half.x ?? 0, s.half.y ?? 0, s.half.z ?? 0));
    }
  }
  assert.ok(least > 60, `nearest ${least.toFixed(0)}`);
});

test('it sews every gap from either end and touches no piece', () => {
  for (let i = 0; i < GAPS.length; i++) for (const end of [1, -1]) {
    let least = Infinity, sewn = false;
    const { events } = sews(i, { end, each: (sim, wreck, foe) => { if (!wreck.sewing) return; sewn = true; for (const h of sim.solidHulls) least = Math.min(least, hullGap(h, foe.flight.position)); } });
    assert.ok(sewn, `gap ${i} from ${end} is sewn`);
    assert.ok(least > 9, `gap ${i} from ${end}: ${least.toFixed(1)} from a piece`);
    assert.deepEqual(what(events).filter((w) => ['sews', 'tight', 'shut'].includes(w)), ['sews', 'tight', 'shut']);
  }
});

test('whoever is between them as they shut is caught; up out of the gap they are not; nor at an end whose thread is cut', () => {
  assert.equal(sews(0).n.struck, true);
  assert.equal(sews(0, { off: (t) => [0, Math.min(200, t * 80)] }).n.struck, false, 'up and out, at a stock ship\'s boost and less');
  for (const end of [1, -1]) {
    let cut = 0;
    const { n } = sews(0, { end, off: () => [end * 200, 0], each: (sim, wreck) => { if (wreck.needle.mode === 'tight' && cut === 0) for (const k of [0, 1]) { cut++; sim.ordnance.kill(wreck.needle.knots[k].shell); } } });
    assert.equal(cut, 2);
    assert.equal(n.struck, false, `the end it began at, ${end}, stays open`);
  }
});

test('its wound closes when nobody hits it, and any hit holds it', () => {
  const { sim, wreck, foe } = laid(), max = foe.dmg.hullMax;
  sim.invincible = true;
  foe.dmg.hull = 0.9 * max;
  wreck.still = 0;
  const far = () => { sim.player.flight.position.copy(wreck.at).addScaledVector(new Vector3(1, 1, 1).normalize().applyQuaternion(wreck.turn), 600); };
  assert.ok(what(run(sim, WOUND.after + 0.1, far)).includes('mends'));
  assert.ok(Math.abs(foe.dmg.hull - (0.9 + WOUND.back) * max) < 1);
  run(sim, WOUND.after - 1, far);
  assert.ok(wreck.closing > 0.7);
  sim.starwake.struck(1);
  assert.equal(wreck.closing, 0);
  foe.dmg.hull = 0.99 * max;
  run(sim, WOUND.after + 0.1, far);
  assert.equal(foe.dmg.hull, max);
});

test('at its mark it fires nothing, the jump is torn open, and nothing of the wreck is left', () => {
  const { sim, foe } = laid();
  foe.dmg.hull = WRECK.to * foe.dmg.hullMax;
  sim.starwake.gun.next = null;
  const events = run(sim, TEAR.through + 4), told = what(events), from = events.findIndex((e) => e.what === 'tears'), to = events.findIndex((e) => e.what === 'through');
  assert.deepEqual(told.filter((w) => ['tears', 'in', 'through'].includes(w)), ['tears', 'in', 'through']);
  assert.ok(!events.slice(from, to).some((e) => e.type === 'shot' && e.id === foe.id));
  assert.equal(sim.gateWreck, null);
  assert.equal(sim.starwake.wreck, null);
  assert.equal(sim.solidHulls.length, 0);
  assert.equal(foe.hidden, false);
  assert.ok(foe.flight.position.distanceTo(sim.player.flight.position) < 700);
});
