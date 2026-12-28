// The Dreadnought's roll (sim/dreadnought.js ROLL; the warship bosses design, §6): from sector 4 on, in its second stage,
// it rolls slowly to bring the gun row nearer you to bear on you over it or under it, and is level again before its beam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_FORMS, shipGap, shipHit } from '../src/sim/boss.js';
import { aboard } from '../src/sim/course.js';
import { ROLL, WARN } from '../src/sim/dreadnought.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { rollLevels } from '../src/render/warshipview.js';
import { DT, arena, controls, inPhase, landed } from './simkit.js';

const DEG = 180 / Math.PI;
const OVER = [45, 180, 0], UNDER = [170, -180, 0], ABEAM = [380, 0, 0], ABOVE = [380, 80, 0]; // off its middle, as it would lie level: to its right, up, astern
const leanOf = ({ flight: { quaternion: q } }) => Math.atan2(rightOf(q, new Vector3()).y, upOf(q, new Vector3()).y) * DEG;

/** Where `[right, up, aft]` of `boss` is, were it level. */
function levelAt(boss, [x, y, z]) {
  const nose = forwardOf(boss.flight.quaternion, new Vector3()).setY(0).normalize();
  return new Vector3(-nose.z, 0, nose.x).multiplyScalar(x).addScaledVector(nose, -z).setY(y).add(boss.flight.position);
}

/** A Dreadnought met at `sector`, in its stage `phase`, its beam and its racks quiet. `fly(seconds, at, watch)`: on, the player held `at` a place off it. */
function fight({ sector = 4, phase = 2, seed = 5 } = {}) {
  const sim = arena({}, {}, seed, { sector: { number: sector, boss: 'dreadnought' } });
  for (const e of sim.enemies) e.alive = false;
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -900), 'dreadnought')), f = sim.player.flight;
  inPhase(boss, phase);
  const fly = (seconds, at, watch = () => {}) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      for (const e of sim.enemies) if (e !== boss && e.mount?.host !== boss) e.alive = false;
      boss.ai.salvo = 1e9;
      f.position.copy(levelAt(boss, at));
      f.velocity.copy(boss.flight.velocity);
      sim.step(DT, controls(sim));
      watch(sim.drainEvents(), i * DT);
    }
  };
  return { sim, boss, fly };
}

test('from its second form on it rolls in its second stage, and at sectors 1 to 3 never', () => {
  assert.deepEqual(BOSS_FORMS.dreadnought.map((f) => f.rolls), [false, true, true]);
  for (const [sector, phase] of [[1, 2], [3, 2], [4, 1]]) {
    const { boss, fly } = fight({ sector, phase });
    fly(8, OVER);
    assert.equal(boss.ai.roll.rate, null, `sector ${sector}, stage ${phase}`);
  }
  const last = fight({ phase: 3 });
  last.fly(8, OVER, () => assert.ok(Math.abs(leanOf(last.boss)) < 0.5, `${leanOf(last.boss).toFixed(1)}° in its last stage`));
});

test('with you over a gun row it brings that row up, 20° and no more, about 4° a second, easing in and out', () => {
  for (const sector of [4, 8]) for (const s of [1, -1]) {
    const { boss, fly } = fight({ sector }), leans = [leanOf(boss)];
    fly(12, [s * OVER[0], OVER[1], 0], () => leans.push(leanOf(boss)));
    const rates = [0, ...leans.slice(1).map((l, i) => (l - leans[i]) / DT)], jolt = Math.max(...rates.slice(1).map((r, i) => Math.abs(r - rates[i])));
    const most = Math.max(...leans.map((l) => s * l)), said = `sector ${sector}, side ${s}`;
    assert.ok(most > 18 && most < ROLL.most * DEG + 0.2, `${said}: it rolled ${most.toFixed(1)}°`);
    assert.ok(Math.max(...rates.map(Math.abs)) < 4.5, `${said}: ${Math.max(...rates.map(Math.abs)).toFixed(1)}° a second`);
    assert.ok(jolt < 0.3, `${said}: its rate jumped ${jolt.toFixed(2)}° a second in a step`);
    assert.ok(s * leans.at(-1) > 18, `${said}: it stays over`);
  }
});

test('with you under it that row comes down, a little over its deck it lies level, and as you cross over it rolls the other way', () => {
  const { boss, fly } = fight();
  fly(10, UNDER);
  assert.ok(leanOf(boss) < -18, `under: ${leanOf(boss).toFixed(1)}`);
  fly(12, ABOVE);
  assert.ok(Math.abs(leanOf(boss)) < 1.5, `abeam, over its deck: ${leanOf(boss).toFixed(1)}`);
  fly(10, OVER);
  fly(5, [12, OVER[1], 0]);
  assert.ok(leanOf(boss) > 15, `just short of the middle it holds: ${leanOf(boss).toFixed(1)}`);
  fly(14, [-OVER[0], OVER[1], 0]);
  assert.ok(leanOf(boss) < -18, `crossed: ${leanOf(boss).toFixed(1)}`);
});

test('level off its side is no blind spot: it tips its deck or its belly to you, whichever is less, and those small turrets bear with the row', () => {
  for (const [y, tips] of [[0, -1], [-30, 1], [30, -1], [-100, 1]]) for (const s of [1, -1]) {
    const { sim, boss, fly } = fight(), at = [s * ABEAM[0], y, 0], said = `${y} up, side ${s}`;
    const bearing = (role) => boss.parts.filter((p) => p.role === role && sim.player.flight.position.clone().sub(p.flight.position).normalize().dot(p.mount.up) > p.mount.cone).length;
    fly(DT, at);
    if (Math.abs(y) <= 30) assert.equal(bearing('turret'), 0, `${said}: level, none bears`);
    fly(6, at);
    assert.equal(bearing('turret'), 2, said);
    assert.equal(bearing('broadside'), 4, said);
    assert.ok(Math.abs(leanOf(boss)) < 16, `${said}: ${leanOf(boss).toFixed(1)}`);
    if (Math.abs(y) <= 30) assert.equal(Math.sign(s * leanOf(boss)), tips, `${said}: ${leanOf(boss).toFixed(1)}`);
  }
});

test('its small turrets gone, off its side it lies level; one pair gone, it tips the other', () => {
  const gone = fight();
  for (const p of gone.boss.parts) if (p.role === 'turret') p.alive = false;
  gone.fly(8, ABEAM);
  assert.ok(Math.abs(leanOf(gone.boss)) < 1, `${leanOf(gone.boss).toFixed(1)}`);
  const half = fight();
  for (const p of half.boss.parts) if (p.role === 'turret' && p.mount.up.y > 0) p.alive = false;
  half.fly(8, ABEAM);
  assert.ok(leanOf(half.boss) > 8, `${leanOf(half.boss).toFixed(1)}`);
  half.fly(8, [380, 67, 0]);
  assert.ok(leanOf(half.boss) > 19, `as far as it goes, where that is enough: ${leanOf(half.boss).toFixed(1)}`);
});

test('it does not roll after one no gun of the row could reach however far over: off its bow or its stern, or low between its rows', () => {
  for (const at of [[0, 0, -500], [20, 30, 450], [20, 40, -500], [90, 150, -500], [0, 110, 0], [28, 110, 16], [30, -220, 0]]) {
    const { boss, fly } = fight();
    fly(8, at, () => assert.ok(Math.abs(leanOf(boss)) < 1, `at ${at}: ${leanOf(boss).toFixed(1)}`));
  }
});

test('its second stage coming in mid turn, heeled over and still rolling, jolts nothing: it takes that roll up and brings it back', () => {
  for (const wait of [0.8, 2, 8]) {
    const { boss, fly } = fight({ phase: 1 }), leans = [];
    fly(wait, OVER, () => leans.push(leanOf(boss)));
    const from = Math.abs(leans.at(-1));
    assert.ok(from > 5, `${wait} s in it heels ${from.toFixed(1)}`);
    inPhase(boss, 2);
    fly(12, ABOVE, () => leans.push(leanOf(boss)));
    const rates = leans.slice(1).map((l, i) => (l - leans[i]) / DT).slice(Math.round(wait / DT) - 3), jolt = Math.max(...rates.slice(1).map((r, i) => Math.abs(r - rates[i])));
    assert.ok(jolt < 1, `${wait} s in: its rate jumped ${jolt.toFixed(2)}° a second in a step`);
    assert.ok(Math.max(...leans.map(Math.abs)) < Math.max(20, from + 8), `it went on to ${Math.max(...leans.map(Math.abs)).toFixed(1)}`);
    const fast = rates.filter((r) => Math.abs(r) > ROLL.rate * DEG + 0.3).length * DT;
    assert.ok(fast < 0.7, `it rolled on faster than its own for ${fast.toFixed(1)} s`);
    assert.ok(Math.abs(leans.at(-1)) < 1.5, `level: ${leans.at(-1).toFixed(1)}`);
  }
});

test('a row with no gun left is not brought up, and it does not roll after one it cannot see', () => {
  const bare = fight();
  for (const p of bare.boss.parts) if (p.role === 'broadside' && p.mount.offset.x > 0) p.alive = false;
  bare.fly(8, OVER);
  assert.ok(Math.abs(leanOf(bare.boss)) < 1.5, `no guns: ${leanOf(bare.boss).toFixed(1)}`);
  const hid = fight();
  hid.fly(8, OVER, () => { hid.sim.player.cloaked = true; });
  assert.ok(Math.abs(leanOf(hid.boss)) < 1.5, `unseen: ${leanOf(hid.boss).toFixed(1)}`);
});

test('staying over a gun row is not safe: level, none of its great guns reaches you there, and rolled over they do', () => {
  const { sim, boss, fly } = fight(), guns = boss.parts.filter((p) => p.role === 'broadside'), ids = new Set(guns.map((p) => p.id));
  const bearing = () => guns.filter((p) => sim.player.flight.position.clone().sub(p.flight.position).normalize().dot(p.mount.up) > p.mount.cone).length;
  fly(DT, OVER);
  assert.equal(bearing(), 0, 'level');
  let shells = 0;
  fly(25, OVER, (events) => { shells += events.filter((e) => (e.type === 'shot' || e.type === 'flakMark') && ids.has(e.id)).length; });
  assert.ok(bearing() >= 2, `${bearing()} bear`);
  assert.ok(shells >= 12, `${shells} shells`);
});

test('the row it brings to you warns as it settles, rested or not, with its whole warning, and once for each time it comes', () => {
  const { sim, boss, fly } = fight(), b = boss.ai.broadsides.right, warned = [];
  let from = Infinity, settled = null;
  const watch = () => {
    if (b.from !== from && b.from < Infinity) warned.push({ at: sim.time, tells: b.from - sim.time });
    from = b.from;
    if (settled === null && leanOf(boss) > 18.9) settled = sim.time;
  };
  fly(3, OVER);
  b.rest = 60; // long yet
  fly(7, OVER, watch);
  assert.equal(warned.length, 1, `it warned ${warned.length} times`);
  assert.ok(warned[0].at - settled < 1, `${(warned[0].at - settled).toFixed(2)} s after it was over`);
  assert.ok(Math.abs(warned[0].tells - WARN) < 2 * DT, `${warned[0].tells.toFixed(2)} s of warning`);
  assert.ok(b.rest > 1, `then it rests as it did: ${b.rest.toFixed(1)} s`);
  const firing = fight(), row = firing.boss.ai.broadsides.right, froms = new Set();
  firing.fly(4, OVER);
  row.rest = 0; // it fires on the way over, and is firing as it settles
  firing.fly(5, OVER, () => froms.add(row.from));
  froms.delete(Infinity);
  assert.equal(froms.size, 1, 'one firing already does not fire again at once');
});

test('gone level and come again that row warns again; brought up and its last stage coming in, or you lost, it does not warn as it levels', () => {
  const again = fight(), { boss, fly } = again, b = boss.ai.broadsides.right;
  fly(8, OVER);
  fly(8, ABOVE);
  assert.ok(Math.abs(leanOf(boss)) < 1.5);
  b.rest = 60;
  fly(8, OVER);
  assert.ok(b.rest < 10, `come again: ${b.rest.toFixed(1)} s of rest`);
  for (const [name, change, held] of [['last stage', (w) => inPhase(w.boss, 3), () => {}], ['lost', () => {}, (w) => { w.sim.player.cloaked = true; }]]) {
    const w = fight(), row = w.boss.ai.broadsides.right;
    w.fly(3, OVER);
    change(w);
    row.rest = 60;
    w.fly(6, OVER, () => held(w));
    assert.ok(Math.abs(leanOf(w.boss)) < 1.5, name);
    assert.ok(row.rest > 50, `${name}: ${row.rest.toFixed(1)} s of rest`);
  }
});

test('to and fro over the edge of where it comes up, it warns no oftener than it rests', () => {
  for (const [low, high] of [[54, 56], [54, 74]]) {
    const { boss, fly } = fight(), b = boss.ai.broadsides.right, froms = new Set(), at = (deg) => [41 + 170 * Math.cos(deg / DEG), 27 + 170 * Math.sin(deg / DEG), 0];
    fly(8, at(high)); // up, and its first warning on the way
    for (let i = 0; i < 40; i++) fly(1, at(i % 2 ? low : high), () => froms.add(b.from));
    froms.delete(Infinity);
    const gaps = [...froms].slice(1).map((t, i) => t - [...froms][i]);
    assert.ok(gaps.length >= 4 && Math.min(...gaps) > 5.9, `${low} to ${high}: ${gaps.map((g) => g.toFixed(1))} s apart`);
  }
});

test('between its deck and its belly it keeps to one: you drifting a little up and down there do not rock it', () => {
  const { boss, fly } = fight(), sides = new Set();
  fly(8, [380, -10, 0]);
  for (let i = 0; i < 6; i++) fly(1, [380, i % 2 ? -4 : -18, 0], () => sides.add(boss.ai.roll.pair));
  assert.equal(sides.size, 1);
});

test('all that is on it and all that is hit of it goes with it: each gun and rack where the hull has it, and the near edge of the deck met higher up', () => {
  const { boss, fly } = fight();
  fly(10, OVER);
  assert.ok(leanOf(boss) > 18);
  const q = boss.flight.quaternion;
  for (const p of boss.parts.filter((x) => x.role === 'rack' || x.role === 'broadside')) {
    const at = new Vector3(...p.mount.offset.toArray()).applyQuaternion(q).add(boss.flight.position);
    assert.ok(p.flight.position.distanceTo(at) < p.radius, `${p.role} ${p.mount.order} is ${p.flight.position.distanceTo(at).toFixed(1)} off its place`);
    assert.ok(p.mount.up.angleTo(p.mount.normal.clone().applyQuaternion(q)) < 1e-6);
  }
  const down = (s) => shipHit(boss, levelAt(boss, [s * 50, 200, 12]), levelAt(boss, [s * 50, -200, 12]), 0, 1);
  assert.ok(down(1) < down(-1) - 0.05, 'the near edge of its gun deck is hit higher up than the far one');
});

test('it does nobody close alongside harm as it rolls: its deck comes up slowly, and nothing of it jumps', () => {
  const { sim, boss, fly } = fight();
  sim.invincible = false;
  for (const p of boss.parts) p.stun = 1000;
  let hurt = 0, near = Infinity;
  const f = sim.player.flight;
  fly(1, OVER);
  f.position.copy(levelAt(boss, [70, 60, 0]));
  f.velocity.copy(boss.flight.velocity);
  for (let i = 0; i < 8 / DT; i++) {
    const before = boss.parts[0].flight.position.clone().sub(boss.flight.position);
    f.quaternion.copy(boss.flight.quaternion);
    sim.step(DT, controls(sim));
    hurt += sim.drainEvents().filter((e) => e.type === 'playerHit').length;
    near = Math.min(near, shipGap(boss, f.position, 1));
    assert.ok(boss.parts[0].flight.position.clone().sub(boss.flight.position).distanceTo(before) < 0.6, 'a gun moved over half a unit in a step');
  }
  assert.equal(hurt, 0);
  assert.ok(near > 0);
});

test('its stage ending in mid roll jumps nothing, and its beam waits until it is level', () => {
  const { boss, fly } = fight();
  fly(10, OVER);
  const from = leanOf(boss);
  assert.ok(from > 18);
  inPhase(boss, 3);
  boss.ai.beam.timer = 0.5; // sooner than it ever is
  let last = from, charged = null, step = 0;
  fly(9, OVER, () => {
    const now = leanOf(boss);
    step = Math.max(step, Math.abs(now - last));
    last = now;
    if (charged === null && boss.ai.beam.mode !== 'idle') charged = now;
  });
  assert.ok(step < 0.08, `${step.toFixed(3)}° in a step`);
  assert.ok(charged !== null && Math.abs(charged) < 1.5, `it charged at ${charged?.toFixed(1)}°`);
  assert.ok(Math.abs(last) < 1.5, `level: ${last.toFixed(1)}`);
});

test('the room over its deck stays over it: one low over its racks is not in its way, rolled or not', () => {
  const { boss, fly } = fight();
  const deck = [60, 140, 230], at = [40, 130, 0];
  assert.equal(aboard(boss, levelAt(boss, at), deck), true);
  fly(10, at);
  assert.ok(leanOf(boss) > 15);
  assert.equal(aboard(boss, levelAt(boss, at), deck), true);
});

test('the same fight is the same step for step', () => {
  const flown = () => {
    const { boss, fly } = fight({ seed: 11 }), out = [];
    fly(6, OVER);
    fly(6, UNDER, () => out.push(...boss.flight.quaternion.toArray(), ...boss.parts[3].flight.position.toArray()));
    return out;
  };
  assert.deepEqual(flown(), flown());
});

test('its jets show it: as its right side comes up those there blow down and the left\'s blow up, and with it still none does', () => {
  const { boss, fly } = fight(), { thrusters } = boss.plan, out = [];
  assert.equal(thrusters.length, 16);
  assert.ok(rollLevels(boss, out).every((l) => l === 0), 'lit before it rolls');
  fly(3, OVER);
  rollLevels(boss, out);
  thrusters.forEach(({ at, dir }, i) => assert.equal(out[i] > 0.9, (at[0] > 0) === (dir[1] < 0), `the jet at ${at}`));
  fly(9, OVER);
  assert.ok(rollLevels(boss, out).every((l) => l === 0), 'lit with it still, rolled over');
});
