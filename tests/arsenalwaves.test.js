// The Arsenal's waves in the fight (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md, §2 to §6 and §12): its
// doors open and fire, the cap, what a frame blown up tears off, the bracket, and the deck guns between the waves.
// The doors' own rules: launchdoors.test.js; its hull and parts: arsenalboss.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { difficulty } from '../src/sim/run.js';
import { CAP, DOORS, MISSILE, TEAR, gunsTogether } from '../src/sim/launchdoors.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { DT, arena, controls, inPhase, landed, openDoors, openSpace, run } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const framesOf = (boss) => boss.parts.filter((p) => p.role === 'frame');
const flying = (sim, boss) => { const out = []; sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === boss.id) out.push(o); }); return out; };

/** An Arsenal `off` ahead in open space, the player still and unhurtable unless `mortal`; `asleep`: it does nothing. */
function met({ off = 420, asleep = false, seed = 3 } = {}) {
  const sim = openSpace(arena({}, {}, seed));
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -off), 'arsenal'));
  if (asleep) for (const e of sim.enemies) e.stun = 1000;
  sim.invincible = true;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss };
}

/** `sim` stepped `seconds`, the player at rest (or flown by `fly`), `each(events, t)` after every step. */
function go(sim, seconds, each = () => {}, fly = () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); }) {
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT, fly(t));
    each(sim.drainEvents(), t);
  }
}

/** `n` missiles out of its doors at once, as its rules would send them. */
function loose(sim, boss, n) {
  const { did } = boss.ai.doors;
  did.length = 0;
  for (let k = 0; k < n; k++) did.push({ type: 'launch', frame: k % 3, cell: Math.floor(k / 3) % DOORS, turn: MISSILE.turn });
  sim.act(boss, 'doors');
  did.length = 0;
}

test('a klaxon, then eight missiles one after another out of the open frame, on their way to you', () => {
  const { sim, boss } = met(), heard = [];
  go(sim, 2, (events) => heard.push(...events));
  assert.equal(ofType(heard, 'klaxon').length, 1);
  assert.equal(flying(sim, boss).length, 0, 'its lids are still swinging up');
  const times = [];
  go(sim, 3, (events, t) => { for (const e of ofType(events, 'missile')) times.push(...Array(e.count).fill(t)); });
  assert.equal(times.length, DOORS);
  assert.ok(times.at(-1) - times[0] > 0.8, 'a ripple, not a salvo');
  for (const o of flying(sim, boss)) {
    assert.equal(o.target, sim.player);
    assert.equal(o.turnRate, MISSILE.turn);
    assert.equal(o.damage, MISSILE.damage * difficulty(1).damage);
    assert.ok(o.ribbon);
  }
});

test('a wave of 24 from 420 off hits a ship sitting still with all of it, and one boosting across with none', () => {
  const hits = (boosts) => {
    const { sim, boss } = met({ asleep: true });
    loose(sim, boss, CAP);
    assert.equal(flying(sim, boss).length, CAP);
    const f = sim.player.flight, across = rightOf(f.quaternion, new Vector3());
    f.quaternion.setFromUnitVectors(forwardOf(f.quaternion, new Vector3()), across).multiply(f.quaternion.clone());
    let n = 0, from = null;
    go(sim, 8, (events) => { n += ofType(events, 'ordnanceHit').filter((e) => e.targetId === sim.player.id).length; }, (t) => {
      if (!boosts) { f.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); }
      if (from === null && flying(sim, boss).some((o) => o.pos.distanceTo(f.position) < 150)) from = t;
      return controls(sim, { aimDir: across, throttle: 1, boost: from !== null && t < from + 1.5 });
    });
    return n;
  };
  assert.equal(hits(false), CAP);
  assert.equal(hits(true), 0);
});

test('never more than 24 of its missiles fly, in any phase, over six seeds', () => {
  for (let seed = 1; seed <= 6; seed++) for (const phase of [1, 2, 3]) {
    const { sim, boss } = met({ seed });
    boss.dmg.hull = boss.dmg.hullMax * [1, 0.59, 0.29][phase - 1];
    inPhase(boss, phase);
    const f = sim.player.flight, round = new Vector3();
    let most = 0;
    go(sim, 25, () => { most = Math.max(most, flying(sim, boss).length); }, () => controls(sim, { aimDir: round.set(1, 0.2, 0.3).normalize(), throttle: 1 }));
    assert.ok(most <= CAP && most >= DOORS, `seed ${seed}, phase ${phase}: ${most}`);
  }
});

test('a missile shot down sets off those of its wave within 9, and theirs: by your bolts or your flares', () => {
  const line = () => {
    const { sim, boss } = met({ asleep: true });
    loose(sim, boss, 4);
    const all = flying(sim, boss);
    all.forEach((o, i) => { o.pos.set([0, 8, 16, 40][i], 0, -100); o.vel.set(0, 0, 0); o.speed = 0; o.target = null; o.prev.copy(o.pos); });
    return { sim, boss, far: all[3] };
  };
  const bolt = line();
  bolt.sim.projectiles.spawn({ pos: new Vector3(0, 0, -60), vel: new Vector3(0, 0, -600), damage: 5, owner: 'player', life: 1, radius: 0.6 });
  run(bolt.sim, 0.2, () => controls(bolt.sim));
  assert.deepEqual(flying(bolt.sim, bolt.boss), [bolt.far], 'the fourth is too far off');
  const flare = line();
  flare.sim.ordnance.shootDown(flying(flare.sim, flare.boss)[0]);
  assert.deepEqual(flying(flare.sim, flare.boss), [flare.far]);
  assert.equal(ofType(flare.sim.drainEvents(), 'ordnanceHit').length, 2, 'each one set off is seen to go');
});

test('a missile your flare takes is gone: one turning back for a second pass never comes round again', () => {
  const chased = (flares) => {
    const sim = openSpace(arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] }));
    const boss = landed(sim.spawnBoss(new Vector3(0, 0, -900), 'arsenal'));
    for (const e of sim.enemies) e.stun = 1000;
    sim.step(DT, controls(sim));
    loose(sim, boss, 1);
    const [o] = flying(sim, boss), f = sim.player.flight;
    f.velocity.set(0, 0, 0);
    const ahead = forwardOf(f.quaternion, new Vector3());
    o.pos.copy(f.position).addScaledVector(ahead, -60); // gone by you, going away
    o.prev.copy(o.pos);
    o.vel.copy(ahead).multiplyScalar(-o.speed);
    o.climb = 0;
    let hits = 0, gone = null;
    for (let t = 0; t < 8; t += DT) {
      f.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { throttle: -1, modules: [flares && t < 2 * DT] }));
      hits += ofType(sim.drainEvents(), 'ordnanceHit').filter((e) => e.targetId === sim.player.id).length;
      if (gone === null && flying(sim, boss).length === 0) gone = t;
      else if (gone !== null) assert.equal(flying(sim, boss).length, 0, 'taken, it stays gone');
    }
    return { hits, gone };
  };
  assert.equal(chased(false).hits, 1, 'left alone it comes round and hits');
  const taken = chased(true);
  assert.equal(taken.hits, 0);
  assert.ok(taken.gone !== null);
});

test('a frame blown with its missiles in it tears 7.5% off the hull, an empty one half that, and neither fires again', () => {
  for (const [spent, share, full] of [[0, TEAR.full, true], [DOORS - 1, TEAR.empty, false]]) {
    const { sim, boss } = met({ asleep: true }), [frame] = framesOf(boss);
    boss.dmg.shield = 0;
    openDoors(boss);
    boss.ai.doors.frames[0].rounds = DOORS - spent;
    frame.dmg.hull = 1;
    const up = frame.mount.up.clone(), hull = boss.dmg.hull;
    sim.projectiles.spawn({ pos: frame.flight.position.clone().addScaledVector(up, 40), vel: up.clone().multiplyScalar(-500), damage: 20, owner: 'player', life: 1, radius: 0.6 });
    const events = run(sim, 0.2, () => controls(sim));
    assert.equal(frame.alive, false);
    assert.ok(Math.abs(hull - boss.dmg.hull - share * boss.dmg.hullMax) < 1, `${hull - boss.dmg.hull}`);
    const [blow] = ofType(events, 'frameBlow');
    assert.equal(blow.full, full);
    assert.equal(blow.rounds, DOORS - spent);
    assert.equal(boss.ai.doors.frames[0].gone, true);
  }
  const { sim, boss } = met();
  framesOf(boss)[0].alive = false; // (as the world's destroy leaves it)
  boss.ai.doors.frames[0].gone = true;
  const opened = [];
  go(sim, 20, (events) => { for (const e of ofType(events, 'klaxon')) opened.push(...e.frames); });
  assert.ok(opened.length >= 3 && !opened.includes(0), `opened ${opened}`);
});

test("your missile on its way to a frame that shuts flies on to it, and strikes the lid: a hit on the hull", () => {
  const { sim, boss } = met({ asleep: true }), [frame] = framesOf(boss);
  openDoors(boss);
  boss.dmg.shieldMax = boss.dmg.shield = 0; // it would be back before the missile is there
  const up = frame.mount.up.clone(), from = frame.flight.position.clone().addScaledVector(up, 120);
  const o = sim.ordnance.spawn({ kind: 'missile', pos: from, vel: up.clone().multiplyScalar(-100), damage: 40, life: 5, turnRate: 2, speed: 100, target: frame, targetId: frame.id, owner: 'player' });
  for (const f of boss.ai.doors.frames) f.age = null;
  const hull = boss.dmg.hull;
  run(sim, 0.3, () => controls(sim));
  assert.equal(o.target, frame, 'it has not lost it');
  run(sim, 1.5, () => controls(sim));
  assert.ok(boss.dmg.hull < hull);
  assert.equal(frame.dmg.hull, frame.dmg.hullMax);
});

test('a frame you hold that shuts drops the bracket to the hull, and it stays there while you still point at the lid', () => {
  const { sim, boss } = met({ asleep: true }), [frame] = framesOf(boss);
  const f = sim.player.flight, up = frame.mount.up.clone(), forward = new Vector3(0, 0, -1);
  const point = () => run(sim, 1, () => {
    f.position.copy(frame.flight.position).addScaledVector(up, 250);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(forward, up.clone().negate());
    return controls(sim);
  });
  openDoors(boss);
  point();
  assert.equal(sim.player.target, frame);
  for (const d of boss.ai.doors.frames) d.age = null;
  point();
  assert.equal(sim.player.target, boss);
  assert.equal(sim.player.closed, null);
});

test('the deck guns fire one at a time while a wave is out, and all that bear together after it, far faster', () => {
  const { sim, boss } = met({ off: 300 });
  const f = sim.player.flight;
  f.position.set(0, 90, 0);
  const seen = { singly: { shots: 0, time: 0 }, together: { shots: 0, time: 0 } };
  go(sim, 30, (events) => {
    const as = gunsTogether(boss.ai.doors) ? seen.together : seen.singly;
    as.time += DT;
    as.shots += ofType(events, 'shot').filter((e) => boss.parts.some((p) => p.id === e.id)).length;
  });
  const rate = (s) => s.shots / s.time;
  assert.ok(seen.together.time > 4 && rate(seen.together) > 2 * rate(seen.singly), `${rate(seen.together).toFixed(1)} a second together, ${rate(seen.singly).toFixed(1)} singly`);
});
