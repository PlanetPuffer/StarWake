// The Arsenal's later phases (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md, §2 to §5): how it moves, its
// torpedoes, its rocket lane, its end, and that it is never left unarmed. Its waves: arsenalwaves.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { difficulty } from '../src/sim/run.js';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { ROCKETS, TORPEDO, hatchOpen } from '../src/sim/arsenalfight.js';
import { RELOAD } from '../src/sim/launchdoors.js';
import { messageFor } from '../src/ui/messages.js';
import { bossFight } from './benchkit.js';
import { DT, arena, controls, inPhase, landed, openSpace, run } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const partsOf = (boss, role) => boss.parts.filter((p) => p.role === role);
const torpedoes = (sim) => { const out = []; sim.ordnance.forEachActive((o) => { if (o.torpedo) out.push(o); }); return out; };
const rockets = (sim, boss) => { const out = []; sim.projectiles.forEachActive((b) => { if (b.kind === 'rocket' && b.source === boss.id) out.push(b); }); return out; };

/** An Arsenal at rest in open space, its bow toward -z, the player unhurtable and held at `at` from it; in `phase`. */
function met({ at = [420, 0, 0], phase = 1, seed = 3 } = {}) {
  const sim = openSpace(arena({}, {}, seed));
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'arsenal'));
  sim.invincible = true;
  boss.flight.quaternion.identity();
  const still = boss.flight.position.clone(), where = new Vector3(...at).add(still);
  if (phase > 1) {
    boss.dmg.hull = boss.dmg.hullMax * [1, 0.59, 0.29][phase - 1];
    inPhase(boss, phase);
  }
  /** `seconds` on, it and the player held where they are, `each(events, t)` after every step. */
  const go = (seconds, each = () => {}, bowOn = false) => {
    for (let t = 0; t < seconds; t += DT) {
      boss.flight.position.copy(still);
      boss.flight.velocity.set(0, 0, 0);
      if (bowOn) boss.flight.quaternion.identity();
      sim.player.flight.position.copy(where);
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { throttle: -1 }));
      each(sim.drainEvents(), t);
    }
  };
  return { sim, boss, go, where };
}

test('it never rolls over: under way through every phase it stays upright, heeling a few degrees at most, its nose where it goes', () => {
  const sim = openSpace(arena({}, {}, 3));
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'arsenal'));
  sim.invincible = true;
  let heel = 0, drift = 0, turn = 0;
  const nose = new Vector3(), was = forwardOf(boss.flight.quaternion, new Vector3());
  for (let t = 0; t < 150; t += DT) {
    if (t > 50 && boss.phase < 2) inPhase(boss, 2);
    if (t > 100 && boss.phase < 3) inPhase(boss, 3);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: -1 }));
    sim.drainEvents();
    heel = Math.max(heel, upOf(boss.flight.quaternion, new Vector3()).angleTo(new Vector3(0, 1, 0)));
    forwardOf(boss.flight.quaternion, nose);
    if (t > 5) drift = Math.max(drift, nose.angleTo(boss.flight.velocity));
    turn = Math.max(turn, nose.angleTo(was) / DT);
    was.copy(nose);
  }
  assert.ok(heel > 0.03 && heel < 0.17, `it heels into its turns, a little: ${heel}`);
  assert.ok(drift < 0.15, `it does not slide sideways: ${drift}`);
  assert.ok(turn < 0.2, `it does not snap its nose: ${turn}`);
});

/** The side each leg flown on from one flown out shows a still player, over `seconds`, with the frames `gone` lost. */
function sidesShown(gone, seconds = 150) {
  const sim = openSpace(arena({}, {}, 3));
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'arsenal'));
  sim.invincible = true;
  for (const i of gone) {
    boss.ai.doors.frames[i].gone = true;
    partsOf(boss, 'frame')[i].alive = false;
  }
  const shown = [];
  for (let t = 0, legs = 0; t < seconds; t += DT) {
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: -1 }));
    sim.drainEvents();
    if (boss.ai.course.legs !== legs) shown.push(boss.ai.course.shown);
    legs = boss.ai.course.legs;
  }
  return shown;
}

test('a leg flown out, it comes about to show the other side; with no frame left there, it keeps the one that has', () => {
  const whole = sidesShown([]);
  assert.ok(whole.length >= 4, String(whole));
  // the first four legs are each flown out here; a later one may be left for a missed point, which is not coming about
  whole.slice(1, 4).forEach((side, i) => assert.equal(side, -whole[i], String(whole)));
  for (const [side, gone] of [[1, [3, 4, 5]], [-1, [0, 1, 2]]]) {
    const shown = sidesShown(gone).slice(1);
    assert.ok(shown.length >= 3 && shown.every((s) => s === side), `${side}: ${shown}`);
  }
});

/** The steepest an Arsenal's nose may sit, from level: a great ship gains height on a long shallow climb. */
const STEEPEST = (20 * Math.PI) / 180;
const pitchOf = (ship) => Math.abs(Math.asin(forwardOf(ship.flight.quaternion, new Vector3()).y));

for (const [where, height] of [['well above', () => 600], ['well below', () => -600], ['changing height', (t) => 600 * Math.sin(t / 12)]]) {
  test(`with you ${where}, through every phase, its nose stays within 20 degrees of level, and its doors and turrets reach you`, () => {
    const sim = openSpace(arena({}, {}, 3));
    const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'arsenal'));
    sim.invincible = true;
    let steepest = 0;
    const launched = [0, 0, 0], shots = [0, 0, 0], hits = [0, 0, 0];
    for (let t = 0; t < 270; t += DT) {
      const phase = 1 + Math.floor(t / 90);
      if (boss.phase < phase) inPhase(boss, phase);
      sim.player.flight.position.set(0, height(t), 0);
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { throttle: -1 }));
      for (const e of sim.drainEvents()) {
        if (e.type === 'missile' && e.owner === 'enemy') launched[phase - 1] += e.count;
        if (e.type === 'shot' && e.owner === 'enemy') shots[phase - 1]++;
        if (e.type === 'ordnanceHit' && e.targetId === sim.player.id) hits[phase - 1]++;
      }
      steepest = Math.max(steepest, pitchOf(boss));
    }
    assert.ok(steepest <= STEEPEST, `steepest ${(steepest * 180) / Math.PI}`);
    for (const [what, counts] of [['missiles', launched], ['turret shots', shots], ['missiles home', hits]]) assert.ok(counts.every((n) => n > 0), `${what} by phase: ${counts}`);
  });
}

test('among the bodies and rocks of a real sector it arrives on a shallow slope and never noses up or down past 20 degrees', () => {
  for (const seed of [1, 6, 10]) {
    const sim = bossFight('arsenal', { seed }), boss = sim.boss;
    let steepest = pitchOf(boss);
    for (let t = 0; t < 45; t += DT) {
      for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { throttle: -1 }));
      sim.drainEvents();
      steepest = Math.max(steepest, pitchOf(boss));
    }
    assert.ok(steepest <= STEEPEST, `seed ${seed}: ${(steepest * 180) / Math.PI}`);
  }
});

test('with every frame on the side to you gone, the far side still fires, up over its hull', () => {
  const { sim, boss, go } = met();
  for (const i of [0, 1, 2]) {
    boss.ai.doors.frames[i].gone = true;
    partsOf(boss, 'frame')[i].alive = false;
  }
  let over = 0;
  const seen = new Set();
  go(6, () => sim.ordnance.forEachActive((o) => {
    if (o.kind === 'missile' && o.source === boss.id) { seen.add(o.index); over = Math.max(over, o.pos.y - boss.flight.position.y); }
  }));
  assert.ok(seen.size >= 8, `${seen.size}`);
  assert.ok(over > 45, `over the hull: ${over}`);
});

test('from the second phase a torpedo leaves a hatch every 14 s, its hatch lifting first, and a lost hatch\'s turn goes by', () => {
  const count = (lost, phase = 2) => {
    const { sim, boss, go } = met({ phase });
    for (const h of partsOf(boss, 'hatch').slice(0, lost)) h.alive = false;
    const seen = new Set(), times = [];
    go(60, (events, t) => { for (const o of torpedoes(sim)) if (!seen.has(`${o.index} ${o.serial}`)) { seen.add(`${o.index} ${o.serial}`); times.push(t); assert.equal(o.damage, TORPEDO.damage * difficulty(1).damage); } });
    return times;
  };
  assert.equal(count(0, 1).length, 0);
  const both = count(0);
  assert.equal(both.length, 5);
  assert.ok(Math.abs(both[0] - TORPEDO.first) < 0.1 && Math.abs(both[1] - both[0] - TORPEDO.every) < 0.1, `${both}`);
  assert.equal(count(1).length, 2);
  assert.equal(count(2).length, 0);
});

test('a torpedo is shot down by one bolt; beside the ship that tears 3% off the hull, farther off none', () => {
  for (const [beside, share] of [[true, TORPEDO.tears], [false, 0]]) {
    const { sim, boss, go } = met({ phase: 2 });
    go(TORPEDO.first + 0.1);
    const [o] = torpedoes(sim);
    assert.ok(o);
    boss.dmg.shield = 0;
    boss.dmg.staying.seal = 0;
    o.pos.set(0, 60, -600);
    if (!beside) o.pos.set(300, 60, -600);
    o.prev.copy(o.pos);
    o.vel.set(0, 0, 0);
    o.speed = 0;
    o.target = null;
    const hull = boss.dmg.hull;
    sim.projectiles.spawn({ pos: o.pos.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -600, 0), damage: 1, owner: 'player', life: 1, radius: 0.6 });
    run(sim, 0.1, () => controls(sim));
    assert.equal(torpedoes(sim).length, 0);
    assert.ok(Math.abs(hull - boss.dmg.hull - share * boss.dmg.hullMax) < 0.5, `${hull - boss.dmg.hull}`);
  }
});

test('off its bow, a lane is laid for 1.2 s and 12 rockets fly straight down it, 6 with a box gone, none with both', () => {
  const volley = (lost, at = [0, 0, -500]) => {
    const { sim, boss, go } = met({ at });
    for (const p of partsOf(boss, 'rockets').slice(0, lost)) p.alive = false;
    for (const d of boss.ai.doors.frames) d.gone = true; // the doors are not what is tested
    let warned = null, first = null;
    const all = new Map();
    go(ROCKETS.every / 2 + 4, (events, t) => {
      if (warned === null && ofType(events, 'rocketLane').length) warned = t;
      for (const b of rockets(sim, boss)) if (!all.has(`${b.index} ${b.serial}`)) { first ??= t; all.set(`${b.index} ${b.serial}`, b.vel.clone()); }
    }, true);
    return { warned, first, all: [...all.values()] };
  };
  const { warned, first, all } = volley(0);
  assert.equal(all.length, ROCKETS.count);
  assert.ok(first - warned >= ROCKETS.tell - DT, `told ${first - warned} s ahead`);
  for (const vel of all) assert.ok(Math.abs(vel.length() - ROCKETS.speed) < 1);
  assert.equal(volley(1).all.length, ROCKETS.count / 2);
  assert.equal(volley(2).all.length, 0);
  assert.equal(volley(0, [420, 0, 0]).all.length, 0, 'beside it, never');
});

test('with the ship under way, every rocket flies down the lane that was shown', () => {
  const sim = openSpace(arena({}, {}, 3));
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'arsenal'));
  sim.invincible = true;
  boss.flight.quaternion.identity();
  for (const d of boss.ai.doors.frames) d.gone = true;
  let lane = null, seen = 0;
  for (let t = 0; t < ROCKETS.every / 2 + 4; t += DT) {
    if (!lane) sim.player.flight.position.copy(boss.flight.position).addScaledVector(new Vector3(0, 0, -1).applyQuaternion(boss.flight.quaternion), 450);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: -1 }));
    lane ??= ofType(sim.drainEvents(), 'rocketLane')[0] ?? null;
    for (const b of rockets(sim, boss)) {
      const off = b.pos.clone().sub(lane.pos);
      assert.ok(off.addScaledVector(lane.dir, -off.dot(lane.dir)).length() <= lane.width / 2, `${off.length()} off the lane`);
      seen++;
    }
  }
  assert.ok(seen > 0);
});

test('a hatch lifts before its torpedo leaves and is down again after', () => {
  const { boss, go } = met({ phase: 2 });
  go(TORPEDO.first - TORPEDO.tell / 2);
  assert.ok(hatchOpen(boss, 0) > 0.3 && hatchOpen(boss, 0) < 0.8 && hatchOpen(boss, 1) === 0, `${hatchOpen(boss, 0)}`);
  go(TORPEDO.tell);
  assert.equal(hatchOpen(boss, 0), 1);
  go(3);
  assert.equal(hatchOpen(boss, 0), 0);
});

test('rockets hurt a ship that sits in the lane and miss one that has left it', () => {
  const hurt = (leaves) => {
    const { sim, boss } = met({ at: [0, 0, -500] });
    for (const d of boss.ai.doors.frames) d.gone = true;
    sim.invincible = false;
    for (const t of partsOf(boss, 'turret')) t.alive = false;
    const still = boss.flight.position.clone(), where = new Vector3(0, 0, -500).add(still);
    let hits = 0, told = false;
    for (let t = 0; t < ROCKETS.every / 2 + 4; t += DT) {
      boss.flight.position.copy(still);
      boss.flight.velocity.set(0, 0, 0);
      boss.flight.quaternion.identity();
      if (leaves && told) where.x = Math.min(40, where.x + 40 * DT);
      sim.player.flight.position.copy(where);
      sim.player.flight.velocity.set(0, 0, 0);
      boss.ai.doors.reload.age = null;
      boss.ai.doors.next = 99;
      sim.step(DT, controls(sim, { throttle: -1 }));
      const events = sim.drainEvents();
      told ||= ofType(events, 'rocketLane').length > 0;
      hits += ofType(events, 'playerHit').length;
      sim.player.dmg.hull = sim.player.dmg.hullMax;
      sim.player.dmg.shield = 0;
    }
    return hits;
  };
  assert.ok(hurt(false) >= 10);
  assert.equal(hurt(true), 0);
});

test('as it dies its missiles and torpedoes lose you and fly on, and its magazines go up from bow to stern', () => {
  const { sim, boss, go } = met({ phase: 2 });
  go(TORPEDO.first + 2);
  let flying = 0;
  sim.ordnance.forEachActive((o) => { if (o.source === boss.id && o.target) flying++; });
  assert.ok(flying > 1, `${flying} flying`);
  boss.dmg.shield = 0;
  boss.dmg.staying.seal = 0;
  boss.dmg.hull = 1;
  for (const p of boss.parts) p.stun = 100;
  sim.projectiles.spawn({ pos: new Vector3(0, 0, -800), vel: new Vector3(0, 0, 900), damage: 500, owner: 'player', life: 1, radius: 1 });
  const blasts = [];
  for (let t = 0; t < 2.2; t += DT) {
    sim.step(DT, controls(sim));
    for (const e of ofType(sim.drainEvents(), 'explode')) if (e.id === -1) blasts.push(e.pos.z);
  }
  assert.equal(boss.alive, false);
  let left = 0;
  sim.ordnance.forEachActive((o) => { if (o.source === boss.id) { left++; assert.equal(o.target, null); } });
  assert.ok(left > 0);
  assert.ok(blasts.length >= 7);
  for (let i = 1; i < 7; i++) assert.ok(blasts[i] > blasts[i - 1], `${blasts}`);
});

test('with every part gone something still fires within 8 s', () => {
  const { boss, go } = met();
  for (const p of boss.parts) p.alive = false;
  for (const d of boss.ai.doors.frames) d.gone = true;
  boss.ai.doors.next = 1; // as its last frame's loss leaves it
  let first = null;
  go(8, (events, t) => { if (first === null && ofType(events, 'missile').length) first = t; });
  assert.ok(first !== null && first < RELOAD.every + 2, `${first}`);
});

test('the comms are told of the doors by the first klaxon alone, and a torpedo is told from a missile', () => {
  const { go } = met({ phase: 2 });
  const klaxons = [], torpedoes = [];
  go(20, (events) => {
    klaxons.push(...ofType(events, 'klaxon'));
    torpedoes.push(...ofType(events, 'missile').filter((ev) => ev.torpedo));
  });
  assert.ok(klaxons.length > 1 && torpedoes.length > 0);
  assert.deepEqual(klaxons.map((ev) => ev.first === true), klaxons.map((_, i) => i === 0));
  assert.match(messageFor(klaxons[0], {}).news.text, /DOORS OPENING/);
  assert.equal(messageFor(klaxons[1], {}), null);
});
