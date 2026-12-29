// The Storm Fort's bubble, its great coils and what it does to whoever flies inside
// (docs/superpowers/specs/2026-12-25-storm-fort-design.md). Its darts, bolts and balls: stormfort.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { GATES } from '../src/gen/warships/stormfort.js';
import { BOLT, ARC, BUBBLE, PULSE, PULSE_LASTS, ROUNDS, bubbleTakes, inBubble, inLane } from '../src/sim/stormfortfight.js';
import { isGuarded } from '../src/sim/stages.js';
import { bossBar, bossTags } from '../src/ui/hud.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace, run, shoot } from './simkit.js';

const coilsOf = (boss) => boss.parts.filter((p) => p.role === 'stormcoil');
const layers = (ship) => ship.dmg.hull + ship.dmg.shield;
const did = (events, what) => events.filter((e) => e.type === 'storm' && e.what === what);

/** The same with one wingman, in a squadron sector. */
function paired() {
  const sim = bossSim({ boss: 'stormfort', number: 8, wing: 1, mates: 1, seed: 2 }), { boss, player } = sim, [mate] = sim.wing;
  sim.obstacleGrid.clear();
  landed(boss);
  boss.ai.wait = Infinity;
  const hold = (seconds, you, them, each = () => {}) => run(sim, seconds, () => {
    for (const [s, at] of [[player, you], [mate, them]]) {
      s.flight.position.copy(boss.flight.position).add(at);
      s.flight.velocity.set(0, 0, 0);
      s.dmg.hull = s.dmg.hullMax;
    }
    each();
    return controls(sim, { throttle: -1 });
  });
  return { sim, boss, player, mate, hold };
}

/** A Storm Fort in open space whose round has stopped; `hold(seconds, at, ship)` keeps you `at` from its middle and gives the events. */
function met({ seed = 3 } = {}) {
  const sim = openSpace(arena({}, {}, seed)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -420), 'stormfort'));
  boss.ai.wait = Infinity;
  sim.invincible = false;
  const hold = (seconds, at) => run(sim, seconds, () => {
    sim.player.flight.position.copy(boss.flight.position).add(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    return controls(sim, { throttle: -1 });
  });
  return { sim, boss, hold };
}
const OUTSIDE = new Vector3(0, 30, 400), OVER = new Vector3(0, 200, 60), LANE = new Vector3(0, 30, 114);

test('fire from outside does part of its harm to the hull, more with each great coil lost; from inside, all of it', () => {
  const harm = (at, lost = 0) => { // a shot of yours into the top of its keep, with you `at`
    const { sim, boss } = met(), top = boss.flight.position.clone().add(new Vector3(0, 100, 1)), was = boss.dmg.hull;
    coilsOf(boss).slice(0, lost).forEach((c) => { c.alive = false; });
    shoot(sim, top, top.clone().setY(top.y - 60), { damage: 4, hold: boss.flight.position.clone().add(at) }); // too little for its hull to harden against
    return was - boss.dmg.hull;
  };
  const whole = harm(OVER);
  assert.ok(whole > 2);
  assert.ok(Math.abs(harm(LANE) - whole) < 1e-9, 'the lane is inside too');
  const shares = [0, 1, 2, 3, 4, 5, 6].map((lost) => harm(OUTSIDE, lost) / whole);
  assert.ok(Math.abs(shares[0] - BUBBLE.takes) < 1e-9, `${shares[0]}`);
  for (let i = 1; i < shares.length; i++) assert.ok(shares[i] > shares[i - 1] + 0.04, shares.map((v) => v.toFixed(2)).join());
  assert.equal(shares.at(-1), 1);
});

test('whose fire it is decides it by where they fly; what nobody is known to have fired is from outside', () => {
  const { boss } = met();
  assert.equal(bubbleTakes(boss, boss.flight.position.clone().add(OVER)), 1);
  assert.equal(bubbleTakes(boss, boss.flight.position.clone().add(OUTSIDE)), BUBBLE.takes);
  assert.equal(bubbleTakes(boss, undefined), BUBBLE.takes);
  const from = (off) => bubbleTakes(boss, boss.flight.position.clone().add(new Vector3(0, 0, off)));
  assert.equal(from(BUBBLE.near), BUBBLE.takes);
  assert.ok(from(510) < BUBBLE.takes && from(BUBBLE.most) < from(510), 'less from farther off');
  assert.ok(Math.abs(from(BUBBLE.most) - BUBBLE.takes * BUBBLE.far) < 1e-9);
  assert.equal(from(2000), from(BUBBLE.most), 'but never nothing');
  for (const c of coilsOf(boss)) c.alive = false;
  assert.equal(from(2000), 1, 'and all of it once the bubble is gone');
});

test("a wingman's fire counts by where the wingman flies, not where you do", () => {
  const LIGHT = 8; // within what its hull takes freely (staying.js), so that only the bubble's share tells
  const harm = (mateAt, youAt) => {
    const { sim, boss, player, mate } = paired(), top = boss.flight.position.clone().add(new Vector3(0, 100, 1)), was = boss.dmg.hull;
    sim.projectiles.spawn({ pos: top, vel: new Vector3(0, -600, 0), damage: LIGHT, owner: 'wing', source: mate.id, life: 0.2, radius: 0.6 });
    run(sim, 0.2, () => { for (const [s, at] of [[player, youAt], [mate, mateAt]]) { s.flight.position.copy(boss.flight.position).add(at); s.flight.velocity.set(0, 0, 0); } return controls(sim, { throttle: -1 }); });
    return was - boss.dmg.hull;
  };
  const inside = harm(OVER, OUTSIDE);
  assert.ok(inside > 1);
  assert.ok(Math.abs(harm(OUTSIDE, OVER) / inside - BUBBLE.takes) < 1e-6);
});

test('a hit on it says who fired, for the bubble to ripple where yours came through', () => {
  const { sim, boss } = met(), top = boss.flight.position.clone().add(new Vector3(0, 100, 1));
  const hits = shoot(sim, top, top.clone().setY(top.y - 60), { damage: 10, hold: boss.flight.position.clone().add(OUTSIDE) }).filter((e) => e.type === 'hit' && e.targetId === boss.id);
  assert.deepEqual(hits.map((e) => e.by), ['player']);
});

test('its bar says ARMORED only while your own fire is weakened', () => {
  const { sim, boss, hold } = met(), tags = () => bossTags(bossBar(sim));
  hold(DT, OUTSIDE);
  assert.equal(tags(), 'ARMORED');
  hold(DT, OVER);
  assert.equal(tags(), '');
  for (const c of coilsOf(boss)) c.alive = false;
  hold(DT, OUTSIDE);
  assert.equal(tags(), '');
});

test('the bubble bursts once, with the last great coil', () => {
  const { boss, hold } = met(), coils = coilsOf(boss);
  for (const c of coils.slice(1)) c.alive = false;
  assert.equal(did(hold(1, OUTSIDE), 'burst').length, 0);
  coils[0].alive = false;
  assert.equal(did(hold(1, OUTSIDE), 'burst').length, 1);
  assert.equal(did(hold(1, OUTSIDE), 'burst').length, 0);
  assert.equal(isGuarded(boss), false);
});

test('who holds still in the lane is struck by its arcs; over it or outside, nobody is', () => {
  const { sim, hold } = met(), had = layers(sim.player), events = hold(5, LANE);
  assert.ok(did(events, 'arc').length >= 2 && layers(sim.player) < had);
  for (const at of [OVER, OUTSIDE]) {
    const { hold } = met();
    assert.equal(did(hold(5, at), 'arcs').length, 0);
  }
});

test('its arcs come faster in each phase, and none while its pulse swells or goes out', () => {
  const laid = [1, 2, 3].map((phase) => {
    const { boss, hold } = met();
    Object.assign(boss, { phase });
    let arcs = 0, awake = 0; // spent, it throws nothing
    for (let i = 0; i < 40 / DT; i++) { boss.ai.brews = 0; arcs += did(hold(DT, LANE), 'arcs').length; awake += boss.ai.spent <= 0; }
    return arcs / awake;
  });
  assert.ok(laid[0] < laid[1] && laid[1] < laid[2], laid.join());
  const { boss, hold } = met();
  boss.ai.pulse = { t: -PULSE.tell, met: new Set(), serial: 1 };
  assert.equal(did(hold(PULSE.tell + PULSE_LASTS - DT, LANE), 'arcs').length, 0);
});

test('an arc holds still before it strikes, so moving off it in that time is enough', () => {
  const { sim, boss } = met(), at = LANE.clone();
  let hit = false, arcs = 0;
  const had = layers(sim.player), step = 60 * DT; // at the speed it cruises
  for (let i = 0; i < 6 / DT; i++) {
    const b = boss.ai.bolts.find((x) => x.of === ARC && x.t < 0 && x.t >= -x.hold);
    at.y += b ? step : Math.max(-step, Math.min(step, LANE.y - at.y));
    sim.player.flight.position.copy(boss.flight.position).add(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: -1 }));
    arcs += did(sim.drainEvents(), 'arc').length;
    hit ||= layers(sim.player) < had;
  }
  assert.ok(arcs >= 2 && !hit, `${arcs} arcs`);
});

test('an arc ends at the ring, not beyond it', () => {
  const { boss, hold } = met();
  hold(5, LANE);
  hold(ARC.grow + ARC.hold[0] - 0.05, LANE);
  for (const b of boss.ai.bolts) {
    const off = (b.to ?? b.mark).clone().sub(boss.flight.position), out = Math.hypot(off.x, off.z);
    assert.ok(out > 114 && out < 175, `${out.toFixed(0)} out`);
  }
});

test('nor over it or under it, for whoever climbs or dives out of the lane', () => {
  for (const speed of [-160, 120, 200]) {
    const { sim, boss } = met(), { flight } = sim.player, tall = [];
    let y = 0;
    for (let i = 0; i < 12 / DT; i++) {
      y = Math.abs(y) > 100 ? 0 : y + speed * DT;
      flight.position.copy(boss.flight.position).add(new Vector3(0, y, 90));
      flight.velocity.set(0, speed, 0);
      sim.step(DT, controls(sim, { throttle: -1 }));
      sim.player.dmg.hull = sim.player.dmg.hullMax;
      for (const e of did(sim.drainEvents(), 'arc')) tall.push(e.to.y - boss.flight.position.y);
    }
    assert.ok(tall.length > 0 && tall.every((v) => Math.abs(v) <= 45), `${speed}: ${tall.map((v) => v.toFixed(0))}`);
  }
});

test('in the lane its arcs come in place of its bolts and balls', () => {
  const { boss, hold } = met();
  Object.assign(boss.ai, { next: ROUNDS[0].at.findIndex((a) => a[1] === 'bolt'), wait: 0 });
  const events = hold(8, LANE);
  assert.deepEqual([did(events, 'gas').length, did(events, 'balls').length], [0, 0]);
  assert.ok(did(events, 'arc').length > 0);
});

test('a wingman in the lane is for its arcs too', () => {
  const { mate, hold } = paired(), had = layers(mate), events = hold(4, OUTSIDE, LANE);
  assert.ok(did(events, 'arcs').some((e) => e.mate === mate.id));
  assert.ok(layers(mate) < had);
});

test('and theirs come over and above yours: with a wingman beside you there you get as many as alone', () => {
  const count = (them) => {
    const { boss, mate, hold } = paired(), events = did(hold(60, LANE, them, () => { boss.ai.brews = 0; }), 'arcs');
    return [events.filter((e) => e.mate !== mate.id).length, events.filter((e) => e.mate === mate.id).length];
  };
  const [alone, none] = count(OUTSIDE), [yours, theirs] = count(LANE.clone().multiplyScalar(-1).setY(30));
  assert.equal(none, 0);
  assert.ok(yours >= 0.9 * alone && theirs >= 2, `${alone} alone, ${yours} and ${theirs}`);
});

test('with someone inside, its furnace swells and throws them out, up out of the lane; with nobody inside it never does', () => {
  const { sim, boss, hold } = met(), events = hold(PULSE.every - 0.5, LANE);
  assert.equal(did(events, 'swell').length, 0);
  assert.equal(did(hold(1, LANE), 'swell').length, 1, 'said before it comes');
  const from = sim.time;
  let threw = null;
  for (let i = 0; i < 3 / DT && !threw; i++) {
    sim.player.flight.position.copy(boss.flight.position).add(LANE);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: -1 }));
    if (boss.ai.pulse?.met.has(sim.player.id)) threw = sim.player.flight.velocity.clone();
  }
  assert.ok(threw && threw.y > 0.8 * threw.length() && threw.length() > 100, `${threw?.toArray().map((v) => v.toFixed(0))}`);
  assert.ok(sim.time - from > PULSE.tell - 0.6);
  const alone = met();
  assert.equal(did(alone.hold(PULSE.every * 2, OUTSIDE), 'swell').length, 0);
});

test('leaving its bubble for a moment does not start its furnace afresh; hidden from it, it has nobody to throw out', () => {
  const { boss, hold } = met();
  hold(6, OVER);
  hold(1, OUTSIDE);
  assert.ok(Math.abs(boss.ai.brews - 5) < 0.1, `${boss.ai.brews}`);
  const dark = met();
  Object.defineProperty(dark.sim.player, 'cloaked', { get: () => true, set() {} });
  assert.equal(did(dark.hold(2 * PULSE.every, OVER), 'swell').length, 0);
});

test('the pulse comes to you as its wave does, and once that has gone by there is nothing to fly into', () => {
  const comes = (off) => {
    const { sim, boss, hold } = met(), had = layers(sim.player);
    boss.ai.pulse = { t: 0, met: new Set(), serial: 1 };
    for (let i = 1; i < 1 / DT; i++) { hold(DT, new Vector3(0, off, 0)); if (layers(sim.player) < had) return i * DT; }
    return null;
  };
  assert.ok(Math.abs(comes(240) - comes(140) - 100 / PULSE.speed) < 2.1 * DT, `${comes(140)}, ${comes(240)}`);
  for (const late of [0.3, PULSE_LASTS + DT]) {
    const { sim, boss, hold } = met(), had = layers(sim.player);
    boss.ai.pulse = { t: 0, met: new Set(), serial: 1 };
    hold(late, OUTSIDE);
    hold(0.5, new Vector3(0, 120, 0));
    assert.equal(layers(sim.player), had, `in at ${late.toFixed(2)}`);
  }
});

test('in a gate the ring holds you: the pulse hurts, and throws you into none of its walls', () => {
  for (const [r, speed] of [[150, 60], [165, 0], [175, 60], [175, 110]]) {
    const { sim, boss } = met(), { flight } = sim.player, out = new Vector3(...GATES[0]).applyQuaternion(boss.flight.quaternion), had = layers(sim.player);
    flight.position.copy(boss.flight.position).addScaledVector(out, r);
    flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), out.clone().negate());
    flight.velocity.copy(out).multiplyScalar(-speed);
    boss.ai.arcT = 99;
    boss.ai.pulse = { t: r / PULSE.speed - 2 * DT, met: new Set(), serial: 1 };
    run(sim, 0.7, () => controls(sim, { throttle: speed ? 0.5 : -1 }));
    const lost = had - layers(sim.player);
    assert.ok(lost > 5 && lost < 1.5 * PULSE.damage, `${r} out at ${speed}: ${lost.toFixed(0)}`);
  }
});

test('the pulse reaches as far as its bubble and no farther, and strikes each ship once', () => {
  for (const [off, struck] of [[BUBBLE.radius - 12, 1], [BUBBLE.radius + 12, 0]]) {
    const { sim, boss, hold } = met(), at = new Vector3(0, off, 0);
    boss.ai.pulse = { t: -DT, met: new Set(), serial: 1 };
    const had = layers(sim.player);
    let hits = 0, was = had;
    for (let i = 0; i < 1 / DT; i++) {
      hold(DT, at);
      if (layers(sim.player) < was - 1) hits++;
      was = layers(sim.player);
    }
    assert.equal(hits, struck, `${off} out`);
    assert.equal(boss.ai.pulse, null, 'and it is over');
  }
});

test('its bubble holds the ring, and its lane is inside it', () => {
  const { boss } = met(), at = (v) => boss.flight.position.clone().add(v);
  assert.ok(inBubble(boss, at(LANE)) && inLane(boss, at(LANE)));
  assert.ok(inBubble(boss, at(OVER)) && !inLane(boss, at(OVER)));
  assert.ok(!inBubble(boss, at(OUTSIDE)));
  assert.ok(BUBBLE.radius > boss.radius);
});

test('three bolts in a row for whoever keeps past its range, one for whoever does not', () => {
  for (const [off, laid] of [[300, 1], [600, 3]]) {
    const { boss, hold } = met();
    Object.assign(boss.ai, { next: ROUNDS[0].at.findIndex((a) => a[1] === 'bolt'), wait: 0 });
    hold(DT, new Vector3(0, 40, off));
    assert.equal(boss.ai.bolts.filter((b) => b.of === BOLT).length, laid, `${off} off`);
  }
});
