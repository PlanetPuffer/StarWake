// The Gate (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Built"): its rig, its five stages and the changes between, the
// hole through it, what is shot off it and grows back, its mending and how it flies. Its attacks are gateattacks.test.js's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES, isShut, shipHit } from '../src/sim/boss.js';
import { GATE, TEARS, attacking, changeOf, gapAt, partOf } from '../src/sim/gatebody.js';
import { DOOR, REST, STAGES, UNIT, changeAt, createStand, standGate } from '../src/gen/warships/gate/rig.js';
import { PARTS } from '../src/gen/warships/gate/body.js';
import { bring, gateFight, hit, lineTo, partOn, pass, put, shootOff, still } from './gatekit.js';
import { begin } from '../src/sim/gateattacks.js';
import { DT } from './simkit.js';

const v = (x, y, z) => new Vector3(x, y, z), near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test('each of its changes begins at one stage and ends at the next', () => {
  for (let s = 1; s < STAGES.length; s++) {
    assert.deepEqual({ ...changeAt(s, 0, { ...REST }) }, { ...STAGES[s - 1] });
    assert.deepEqual({ ...changeAt(s, 1, { ...REST }) }, { ...STAGES[s] });
  }
});

test('it is as wide in each stage as it was drawn', () => {
  const wide = STAGES.map((s) => {
    const stand = standGate(s, createStand());
    let far = 0;
    for (const p of PARTS) if (p.solids) for (const b of p.solids) for (const e of [-1, 1]) far = Math.max(far, Math.hypot(...v(b.center[0], b.center[1], b.center[2] + e * b.half[2]).applyMatrix4(stand[p.on]).toArray().slice(0, 2)) * UNIT);
    return far;
  });
  assert.ok(wide[1] > wide[0] && wide[2] > wide[1], `it opens out: ${wide.map(Math.round)}`);
  near(wide[2] * 2, 2450, 250);
});

test('its hull and its parts stand in the sim', () => {
  const { sim, boss } = gateFight();
  assert.equal(boss.role, 'greatgate');
  assert.equal(boss.parts.length, PARTS.length);
  boss.parts.forEach((p, n) => assert.equal(partOf(p), PARTS[n]));
  pass(sim, 0.1);
  assert.equal(boss.phase, 1);
  assert.equal(isShut(partOn(boss, 'gatebow', 0)), true, 'its warships lie under their hoods');
  assert.equal(isShut(partOn(boss, 'gateeye', 'body')), true);
  assert.equal(isShut(partOn(boss, 'gatehorn', 1)), false);
});

test('shut, nothing goes through the middle of it; awake, your shots and you do', () => {
  const { sim, boss } = gateFight();
  pass(sim, 0.1);
  const through = () => [boss, ...boss.parts.filter((p) => p.alive && p.role !== 'gateeye')].some((s) => shipHit(s, v(90, 20, -900).add(boss.flight.position), v(90, 20, 900).add(boss.flight.position), 2, 1) !== null);
  assert.equal(through(), true);
  bring(sim, boss, 2);
  still(boss);
  assert.equal(boss.ai.at, 2);
  assert.equal(through(), false);
  const { player } = sim;
  put(sim, boss, v(90, 20, -300));
  player.dmg.hull = 1e6;
  for (let z = -300; z < 300; z += 10) {
    put(sim, boss, v(90, 20, z));
    pass(sim, 1 / 60);
    const off = player.flight.position.clone().sub(boss.flight.position);
    near(Math.hypot(off.x - 90, off.y - 20), 0, 1); // never pushed aside
  }
  assert.equal(player.dmg.hull, 1e6);
});

test('a petal shot off its shut door leaves a hole, and a shot through it meets the eye', () => {
  for (const stage of [1, 4]) {
    const { sim, boss } = gateFight();
    bring(sim, boss, stage);
    still(boss);
    pass(sim, 0.1);
    const eye = partOn(boss, 'gateeye', 'body');
    assert.equal(isShut(eye), true, `stage ${stage}: behind its door`);
    const petal = partOn(boss, 'gatepetal', 0), hole = petal.flight.position.clone().sub(boss.flight.position).multiplyScalar(0.7);
    shootOff(sim, boss, petal);
    pass(sim, 0.1);
    assert.equal(isShut(eye), false, `stage ${stage}`);
    const to = eye.flight.position.clone().sub(boss.flight.position), took = hit(sim, boss, to.clone().lerp(hole, 6), to);
    assert.ok(took > 11, `${took} of 10: a fifth more, as in its open eye`);
  }
});

test('each of its parts goes as it is seen to go, so that a shot led by it meets it', () => {
  for (const stage of [3, 4]) {
    const { sim, boss } = gateFight({ flies: true, off: v(0, 0, -900) });
    bring(sim, boss, stage);
    pass(sim, 2);
    let most = 0;
    for (let k = 0; k < 60; k++) {
      const were = boss.parts.map((p) => p.flight.position.clone());
      pass(sim, DT / 2);
      boss.parts.forEach((p, n) => {
        const went = p.flight.position.clone().sub(were[n]).divideScalar(DT);
        most = Math.max(most, went.distanceTo(boss.flight.velocity));
        near(p.flight.velocity.distanceTo(went), 0, 20);
      });
    }
    assert.ok(most > 100, 'they turn with their ring');
  }
});

test('its ring is solid: you are pushed out of it', () => {
  const { sim, boss } = gateFight();
  pass(sim, 0.1);
  put(sim, boss, v(340, 200, -118));
  pass(sim, 0.05);
  const { z } = sim.player.flight.position.clone().sub(boss.flight.position);
  assert.ok(z < -122, `it is at ${z}`);
});

test('any hit counts on its hull, in every stage: half of one on a part', () => {
  const { sim, boss } = gateFight();
  pass(sim, 0.1);
  for (let stage = 1; stage <= 5; stage++) {
    if (stage > 1) { bring(sim, boss, stage); still(boss); pass(sim, 0.1); }
    assert.ok(hit(sim, boss, ...lineTo(boss, boss)) > 0, `its hull, in stage ${stage}`);
    const part = boss.parts.find((p) => p.alive && !isShut(p) && p.role === (stage < 5 ? 'gatehorn' : 'gatepetal'));
    const was = part.dmg.hull, took = hit(sim, boss, ...lineTo(boss, part));
    assert.ok(part.dmg.hull < was, `a part, in stage ${stage}`);
    assert.ok(took > 0, `…and its hull with it, in stage ${stage}`);
  }
});

test('its eye is a fifth softer than its hull, and its heart half as soft again', () => {
  for (const [stage, role, on, soft] of [[2, 'gateeye', 'body', 1.2], [5, 'gateheart', 'heart', 1.5]]) {
    const { sim, boss } = gateFight();
    bring(sim, boss, stage);
    still(boss);
    pass(sim, 0.1);
    near(hit(sim, boss, ...lineTo(boss, partOn(boss, role, on))) / hit(sim, boss, ...lineTo(boss, boss)), soft, 0.02);
  }
});

test('great guns shot off do not grow back while their bow is off', () => {
  const { sim, boss } = gateFight(), alive = (role) => partOn(boss, role, 2).alive;
  bring(sim, boss, 2);
  still(boss);
  pass(sim, 0.1);
  shootOff(sim, boss, partOn(boss, 'gategun', 2));
  pass(sim, 20);
  shootOff(sim, boss, partOn(boss, 'gatebow', 2));
  pass(sim, GATE.closes + 1, () => assert.ok(alive('gatebow') || !alive('gategun')));
  assert.ok(alive('gatebow') && alive('gategun'), 'both, as soon as it is there');
});

test('a hood grown back lies over its warship again', () => {
  const { sim, boss } = gateFight(), shut = () => isShut(partOn(boss, 'gatebow', 2));
  pass(sim, 0.1);
  shootOff(sim, boss, partOn(boss, 'gatehood', 2));
  pass(sim, 0.1);
  assert.equal(shut(), false);
  pass(sim, GATE.closes + 1);
  assert.equal(partOn(boss, 'gatehood', 2).alive, true);
  assert.equal(shut(), true);
});

test('its hull is hurt while it changes, and it says it is changing', () => {
  const { sim, boss } = gateFight();
  boss.dmg.hull = BOSS_PHASES.greatgate[1].at * boss.dmg.hullMax + 1;
  hit(sim, boss, v(200, 340, -900), v(200, 340, 0), 60);
  pass(sim, 1);
  assert.equal(boss.phase, 2);
  assert.ok(boss.ai.change > 0.5);
  assert.ok(boss.dmg.staying.seal <= 0);
  assert.ok(hit(sim, boss, v(200, 340, -900), v(200, 340, 0)) > 0);
  pass(sim, changeOf(1));
  assert.equal(boss.ai.change, null);
  assert.equal(boss.ai.at, 2);
});

test('a part shot off leaves a gap, softer, that closes; the part comes back at half its strength, once', () => {
  const { sim, boss } = gateFight();
  pass(sim, 0.1);
  const hood = partOn(boss, 'gatehood', 2), n = boss.parts.indexOf(hood), full = hood.dmg.hullMax, hull = boss.dmg.hull;
  shootOff(sim, boss, hood);
  near((hull - boss.dmg.hull) / boss.dmg.hullMax, TEARS.gatehood, 0.002);
  const gap = boss.ai.gaps[n], at = gapAt(boss, n, v(0, 0, 0)).sub(boss.flight.position);
  assert.equal(gap.state, 'gap');
  const soft = hit(sim, boss, at.clone().multiplyScalar(2.2), at), hard = hit(sim, boss, ...lineTo(boss, boss));
  near(soft / hard, GATE.soft, 0.02);
  hit(sim, boss, at.clone().multiplyScalar(2.2), at);
  const { shut } = gap;
  pass(sim, GATE.held - 1.5);
  assert.equal(gap.shut, shut, 'a hit holds it open');
  pass(sim, GATE.closes + GATE.held);
  assert.equal(gap.state, 'whole');
  const back = boss.parts[n];
  assert.notEqual(back, hood);
  assert.equal(back.alive, true);
  near(back.dmg.hullMax, full / 2, 0.01);
  assert.ok(back.flight.position.distanceTo(hood.flight.position) < 1, 'where it was');
  shootOff(sim, boss, back);
  assert.equal(gap.state, 'gone');
  assert.equal(boss.parts.length, PARTS.length);
});

test('each of its parts pays once: not again grown back, nor what is lost already when its ring dies', () => {
  const { sim, boss } = gateFight();
  sim.combo = 1;
  const kills = [], step = sim.step;
  sim.step = (...a) => { step(...a); kills.push(...sim.drainEvents().filter((e) => e.type === 'kill')); };
  const paid = (part) => { const n = kills.length; shootOff(sim, boss, part); pass(sim, 0.05); return kills.slice(n).reduce((sum, k) => sum + k.points, 0); };
  pass(sim, 0.1);
  const horn = partOn(boss, 'gatehorn', 3), n = boss.parts.indexOf(horn);
  assert.ok(paid(horn) > 0);
  pass(sim, GATE.closes + 1);
  assert.equal(paid(boss.parts[n]), 0, 'grown back');
  assert.ok(paid(partOn(boss, 'gatehood', 2)) > 0);
  const lost = kills.length;
  bring(sim, boss, 5);
  const withRing = kills.slice(lost).filter((k) => k.points > 0).map((k) => k.role).sort();
  assert.deepEqual(withRing, ['gatebow', 'gatebow', 'gatebow', 'gategun', 'gategun', 'gategun', 'gatehood', 'gatehood', 'gatehorn', 'gatehorn'], 'the rest of its ring, each once');
});

test('hoods shot off asleep bare the warship under them, and a bow takes its great guns with it', () => {
  const { sim, boss } = gateFight();
  pass(sim, 0.1);
  const shoot = (part) => shootOff(sim, boss, part);
  shoot(partOn(boss, 'gatehood', 2));
  pass(sim, 0.05);
  assert.equal(isShut(partOn(boss, 'gatebow', 2)), false);
  assert.equal(isShut(partOn(boss, 'gatebow', 0)), true);
  shoot(partOn(boss, 'gatebow', 2));
  assert.equal(partOn(boss, 'gategun', 2).alive, false);
  assert.equal(partOn(boss, 'gategun', 0).alive, true);
});

test('it mends when nobody has hit it for 8 seconds, never past its stage\'s mark', () => {
  const { sim, boss } = gateFight();
  bring(sim, boss, 2);
  still(boss);
  hit(sim, boss, v(200, 340, -900), v(200, 340, 0), 400);
  const low = boss.dmg.hull, most = BOSS_PHASES.greatgate[1].at * boss.dmg.hullMax;
  pass(sim, GATE.after - 1);
  assert.equal(boss.dmg.hull, low);
  pass(sim, 3);
  assert.ok(boss.dmg.hull > low);
  boss.dmg.hull = most - 5;
  pass(sim, 3);
  assert.equal(boss.dmg.hull, most);
});

test('it mends nothing while an attack has its body: whoever is in its fire is fighting it', () => {
  const { sim, boss } = gateFight();
  bring(sim, boss, 2);
  still(boss);
  hit(sim, boss, v(200, 340, -900), v(200, 340, 0), 400);
  const mended = (seconds) => { const was = boss.dmg.hull; pass(sim, seconds); return boss.dmg.hull - was; };
  mended(GATE.after);
  const low = boss.dmg.hull;
  begin(boss, 'barrel', sim.player);
  let held = 0, free = 0;
  for (let t = 0; t < 14 && boss.ai.act; t += DT) { const on = attacking(boss); if (on) held += mended(DT / 2); else free += mended(DT / 2); }
  assert.ok(boss.dmg.hull > low && free > 0, 'it mends till its sign');
  assert.ok(held < 0.4, `${held}`); // (a step of it as the sign is given)
});

test('its ring dead, its arcs lie where they were and its heart goes on; they stop shots and are nobody\'s', () => {
  const { sim, boss } = gateFight();
  bring(sim, boss, 5);
  const { husk } = boss.ai;
  assert.ok(boss.dmg.hull / boss.dmg.hullMax > BOSS_PHASES.greatgate[4].at - 0.01, 'its ring takes none of its hull with it');
  assert.ok(husk && sim.solidHulls.includes(husk));
  const arc = husk.hull.solids[0].center, [from, to] = [arc.clone().setZ(-900), arc.clone().setZ(900)].map((p) => p.applyQuaternion(husk.flight.quaternion).add(husk.flight.position));
  sim.projectiles.spawn({ pos: from, vel: to.clone().sub(from).setLength(2000), damage: 50, owner: 'player', life: 0.8, radius: 0.6 });
  const whole = boss.dmg.hull;
  let far = -Infinity;
  pass(sim, 0.8, () => sim.projectiles.forEachActive((b) => { if (b.damage === 50) far = Math.max(far, b.pos.z - husk.flight.position.z); }));
  assert.ok(far < 200, `stopped by it: as far as ${far}`);
  assert.ok(boss.dmg.hull >= whole);
  for (const p of boss.parts) assert.equal(p.alive, ['gatepetal', 'gateeye', 'gateheart'].includes(p.role), p.role);
  assert.equal(isShut(partOn(boss, 'gateheart', 'heart')), false);
  assert.ok(boss.hull.reach < 500, 'small');
  const was = husk.flight.position.clone();
  boss.ai.fly.hold = null;
  pass(sim, 4);
  assert.ok(boss.flight.position.distanceTo(was) > 200);
  assert.ok(husk.flight.position.distanceTo(was) < 40);
});

test('killed, it breaks open and stands there: its parts are dead, its wreck and its dead ring still stop you, and one event says so', () => {
  const { sim, boss } = gateFight();
  bring(sim, boss, 5);
  still(boss);
  boss.ai.whole = 'done';
  pass(sim, DT);
  boss.dmg.hull = 1;
  const at = boss.flight.position.clone();
  hit(sim, boss, v(170, 300, -900), v(170, 300, 0), 60);
  assert.equal(sim.boss, null);
  assert.ok(boss.parts.every((p) => !p.alive));
  assert.equal(sim.capitalWrecks.length, 0, 'no pieces of it adrift');
  const said = [];
  pass(sim, GATE.opens + 6, () => said.push(...sim.drainEvents().filter((e) => e.type === 'greatgate' && e.what === 'open')));
  const w = sim.gateWreck;
  assert.equal(said.length, 1);
  assert.equal(said[0].id, w.id);
  assert.equal(w.ai.body.open, 1);
  assert.ok(sim.solidHulls.includes(w) && sim.solidHulls.includes(w.ai.husk));
  assert.ok(w.flight.position.distanceTo(at) < 120, 'where it was');
  assert.ok(!sim.enemies.includes(w), 'nothing to shoot at');
});

test('it never stops: it comes by you again and again, and rolls all the time', () => {
  for (const stage of [1, 2, 3, 4, 5]) {
    const { sim, boss } = gateFight();
    if (stage > 1) bring(sim, boss, stage);
    boss.ai.fly.hold = null;
    pass(sim, 4);
    let least = Infinity, passes = 0, nearest = Infinity, most = 0;
    pass(sim, 60, () => {
      put(sim, { flight: { position: sim.startPoint, quaternion: boss.flight.quaternion } }, v(0, 0, 0));
      least = Math.min(least, boss.flight.velocity.length());
      const d = boss.flight.position.distanceTo(sim.player.flight.position);
      nearest = Math.min(nearest, d);
      most = Math.max(most, d);
      passes = boss.ai.fly.count;
    });
    assert.ok(least > 40, `stage ${stage}: as slow as ${least}`);
    assert.ok(passes >= 1, `stage ${stage}: ${passes} passes`);
    assert.ok(nearest < 1000, `stage ${stage}: no nearer than ${nearest}`);
    assert.ok(most < 2600, `stage ${stage}: as far as ${most}`);
    assert.ok(boss.ai.fly.spin > 0.1);
  }
});

test('the same seed flies the same fight', () => {
  const fly = () => { const { sim, boss } = gateFight({ flies: true, seed: 11 }); pass(sim, 20); return [...boss.flight.position.toArray(), ...boss.flight.quaternion.toArray()]; };
  assert.deepEqual(fly(), fly());
});
