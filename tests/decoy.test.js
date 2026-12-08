// Consumables, part 4: the decoy. A beacon thrown out behind you that, for 6 s, every enemy that takes a quarry within
// 800 of it goes for instead of you (cloaked or not), the wing or the freighter, and that every enemy homing missile
// within 250 of it turns for. Nothing can shoot it down; one is out at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DECOY_DRAG, DECOY_LIFT, DECOY_THROW, createSim } from '../src/sim/world.js';
import { QUARRY_ROLES, quarry, sideQuarry } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { think } from '../src/sim/wing.js';
import { createRng } from '../src/core/rng.js';
import { DT, arena, controls, inRun, landed, run } from './simkit.js';
import { rivalOf } from './rivalkit.js';
import { rivalKit } from '../src/sim/pilots.js';

/** Hold ship `s` at `pos`, at rest, facing -z. */
const hold = (s, [x, y, z]) => {
  s.flight.position.set(x, y, z);
  s.flight.velocity.set(0, 0, 0);
  s.flight.quaternion.set(0, 0, 0, 1);
  return s;
};

/** A quiet arena, you held at the centre facing -z, carrying `count` decoys. */
function decoyArena(count = 1, seed = 5) {
  const sim = arena({}, {}, seed);
  hold(sim.player, [0, 0, 0]);
  sim.player.consumables = [{ id: 'decoy', count }];
  sim.player.pick = 0;
  return sim;
}
const useOne = (sim, extra = {}) => run(sim, DT, () => controls(sim, { useConsumable: true, ...extra }));
const used = (events) => events.filter((e) => e.type === 'consumable' || e.type === 'consumableRefused');
/** Throw a decoy, then hold it at `at` (and you at the centre) every step from here. */
function thrown(sim, at) {
  useOne(sim);
  assert.ok(sim.decoy?.alive, 'a decoy is out');
  return (extra = {}, cloaked = false) => () => {
    hold(sim.player, [0, 0, 0]);
    sim.player.cloaked = cloaked;
    if (sim.decoy) sim.decoy.flight.position.set(...at), sim.decoy.flight.velocity.set(0, 0, 0);
    return controls(sim, extra);
  };
}
const towards = (from, to) => to.clone().sub(from).normalize();
const missileAt = (sim, pos, target, vel = new Vector3(0, 0, 95)) => sim.ordnance.spawn({
  kind: 'missile', pos: new Vector3(...pos), vel, damage: 10, life: 8, turnRate: 2.5, speed: 95, target, targetId: target.id, owner: 'enemy', source: -1,
});

// ---- Using one ----

test('a press throws one out behind you, drifting on with your speed and slowing; one press is one use', () => {
  const sim = decoyArena(2);
  const f = sim.player.flight;
  f.velocity.copy(forwardOf(f.quaternion, new Vector3()).multiplyScalar(60));
  const ev = used(run(sim, DT, () => controls(sim, { useConsumable: true })));
  assert.deepEqual(ev, [{ type: 'consumable', id: 'decoy', amount: 6 }]);
  assert.deepEqual(sim.player.consumables, [{ id: 'decoy', count: 1 }]);
  const d = sim.decoy;
  const back = forwardOf(f.quaternion, new Vector3()).negate();
  assert.ok(d.flight.position.clone().sub(f.position).dot(back) > 0, 'behind you');
  const throwSpeed = d.flight.velocity.clone().sub(f.velocity).dot(back); // on top of your velocity as it was thrown
  assert.ok(Math.abs(throwSpeed - DECOY_THROW) < DECOY_THROW * 0.05, `thrown back at ${throwSpeed}`);
  const v0 = d.flight.velocity.length();
  run(sim, 1, () => controls(sim));
  assert.deepEqual(sim.player.consumables, [{ id: 'decoy', count: 1 }], 'the press is used once');
  const v1 = sim.decoy.flight.velocity.length();
  assert.ok(Math.abs(v1 / v0 - DECOY_DRAG) < 0.02, `it keeps ${(v1 / v0).toFixed(3)} of its speed a second`);
});

test('one at a time: a press while one is out says DECOY OUT and spends nothing; once it ends the next goes', () => {
  const sim = decoyArena(2);
  useOne(sim);
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumableRefused', id: 'decoy', reason: 'decoy' }]);
  assert.deepEqual(sim.player.consumables, [{ id: 'decoy', count: 1 }], 'a refused use spends nothing');
  run(sim, 6.1, () => controls(sim));
  assert.equal(sim.decoy, null);
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumable', id: 'decoy', amount: 6 }]);
  assert.deepEqual(sim.player.consumables, [{ id: 'decoy', count: 0 }], 'used up, it stays on the bar at 0');
});

test('it lasts 6 s', () => {
  const sim = decoyArena();
  useOne(sim);
  run(sim, 5.9, () => controls(sim));
  assert.ok(sim.decoy?.alive, 'still out at 5.9 s');
  const d = sim.decoy;
  run(sim, 0.2, () => controls(sim));
  assert.equal(sim.decoy, null);
  assert.equal(d.alive, false);
});

test('over a surface it is held above the ground', () => {
  const sim = inRun('rocky', 6, 1);
  sim.invincible = true;
  sim.player.consumables = [{ id: 'decoy', count: 1 }];
  sim.player.pick = 0;
  run(sim, DT, () => controls(sim, { useConsumable: true }));
  const p = sim.decoy.flight.position;
  p.y = sim.terrain.surfaceAt(p.x, p.z) - 5;
  sim.decoy.flight.velocity.set(0, -30, 0);
  run(sim, DT, () => controls(sim));
  assert.ok(p.y >= sim.terrain.surfaceAt(p.x, p.z) + DECOY_LIFT - 1e-9, 'held over the ground');
  assert.ok(sim.decoy.flight.velocity.y >= 0, 'no longer sinking');
});

// ---- The quarry ----

test('every role that takes a quarry within 800 of it goes for it, whatever the distances, and the rest stay on you', () => {
  for (const role of QUARRY_ROLES) {
    const sim = decoyArena();
    const at = new Vector3(0, 0, -100), ship = role === 'rival' ? sim.spawnRival(rivalOf({ tier: 'regular', kit: rivalKit(1, 'regular') }), at) : sim.spawnEnemy(role, at);
    const e = hold(ship, [0, 0, -100]); // 100 from you, 750 from it
    const keep = thrown(sim, [0, 0, 650]);
    run(sim, DT, keep());
    assert.equal(sideQuarry(e, sim), sim.decoy, role);
    assert.equal(quarry(e, sim), sim.decoy.flight, `${role} flies at it`);
  }
  for (const role of ['sniper', 'minelayer', 'leech', 'jelly']) {
    const sim = decoyArena();
    const e = hold(sim.spawnEnemy(role, new Vector3(0, 0, -100)), [0, 0, -100]);
    run(sim, DT, thrown(sim, [0, 0, 100])());
    assert.equal(sideQuarry(e, sim), null, role);
  }
});

test('enemies within 800 fire at it, and keep firing at it while you cloak', () => {
  for (const cloaked of [false, true]) {
    const sim = decoyArena();
    const e = sim.spawnEnemy('dart', new Vector3(0, 0, -300));
    e.dmg.hull = e.dmg.hullMax = 1e6;
    const at = [300, 0, -100];
    const keep = thrown(sim, at);
    const shots = run(sim, 5, keep({}, cloaked)).filter((x) => x.type === 'shot' && x.owner === 'enemy');
    assert.ok(shots.length > 0, `cloaked ${cloaked}: it never fired`);
    const decoy = new Vector3(...at);
    for (const s of shots) {
      const angle = s.dir.angleTo(towards(s.pos, decoy));
      assert.ok(angle < 0.35, `cloaked ${cloaked}: a shot ${angle.toFixed(2)} rad off the decoy`);
    }
  }
});

test('a frigate within 800 launches its missiles at it', () => {
  const sim = decoyArena();
  const e = sim.spawnEnemy('frigate', new Vector3(0, 0, -350));
  e.dmg.hull = e.dmg.hullMax = 1e6;
  const keep = thrown(sim, [300, 0, -300]);
  const targets = new Set();
  run(sim, 5.5, () => {
    sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy') targets.add(o.target); });
    return keep()();
  });
  assert.deepEqual([...targets], [sim.decoy]);
});

test("a decoyed frigate's swarm, which seeks you, holds fire while you cloak", () => {
  const swarmsOnYou = (cloaked) => {
    const sim = decoyArena();
    const e = hold(sim.spawnEnemy('frigate', new Vector3(400, 0, -700)), [400, 0, -700]); // 400 from it, past its pull
    e.dmg.hull = e.dmg.hullMax = 1e6;
    sim.armKit(e, { primary: null, secondaries: ['swarm'], level: 1 });
    const keep = thrown(sim, [0, 0, -700]);
    const onYou = new Set();
    run(sim, 5.5, () => {
      hold(e, [400, 0, -700]);
      sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy' && o.target === sim.player) onYou.add(o); });
      return keep({}, cloaked)();
    });
    return onYou.size;
  };
  assert.ok(swarmsOnYou(false) > 0, 'seen, its swarm seeks you');
  assert.equal(swarmsOnYou(true), 0, 'cloaked, nothing seeks you');
});

test('a decoyed rail elite fires its slugs at the decoy while you cloak', () => {
  for (const cloaked of [false, true]) {
    const sim = decoyArena();
    const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -300));
    e.dmg.hull = e.dmg.hullMax = 1e6;
    sim.armKit(e, { primary: 'rail', secondaries: [], level: 1 });
    const keep = thrown(sim, [200, 0, -150]);
    const slugs = run(sim, 5.5, keep({}, cloaked)).filter((x) => x.type === 'shot' && x.weapon === 'rail');
    assert.ok(slugs.length > 0, `cloaked ${cloaked}: no slug fired`);
  }
});

test('enemies outside 800 of it keep their quarry: you, or a wingman nearer them', () => {
  const sim = decoyArena();
  const far = hold(sim.spawnEnemy('dart', new Vector3(0, 0, -300)), [0, 0, -300]); // 1100 from it
  const [w, other] = landed(sim.callWing({ elite: false }));
  hold(other, [0, 0, 5000]);
  hold(w, [-900, 0, -100]);
  const onWing = hold(sim.spawnEnemy('strafer', new Vector3(-900, 0, -200)), [-900, 0, -200]); // 100 from the wingman, 1400 from it
  const keep = thrown(sim, [0, 0, 800]);
  run(sim, DT, () => {
    hold(w, [-900, 0, -100]);
    hold(other, [0, 0, 5000]);
    return keep()();
  });
  assert.equal(sideQuarry(far, sim), null);
  assert.equal(quarry(far, sim), sim.player.flight);
  assert.equal(sideQuarry(onWing, sim), w);
});

test('it outranks a wingman beside the enemy, and a raid held on its freighter', () => {
  const sim = decoyArena();
  const [w, other] = sim.callWing({ elite: false });
  hold(other, [0, 0, 5000]);
  hold(w, [0, 0, -310]);
  const e = hold(sim.spawnEnemy('dart', new Vector3(0, 0, -300)), [0, 0, -300]);
  e.ai.quarry = w;
  e.ai.quarryT = Infinity; // held, as a distress call's raid is on its freighter
  const keep = thrown(sim, [0, 0, 400]); // 700 from it, the wingman 10
  run(sim, DT, () => {
    hold(w, [0, 0, -310]);
    return keep()();
  });
  assert.equal(sideQuarry(e, sim), sim.decoy);
  assert.equal(e.ai.quarry, w, 'the hold beneath is untouched');
  assert.equal(e.ai.quarryT, Infinity);
});

test("the wingmen's nudge for an enemy on the freighter goes while a decoy has that enemy", () => {
  const sim = decoyArena();
  const [w, other] = sim.callWing({ elite: false });
  hold(other, [0, 0, 5000]);
  hold(w, [0, 0, -200]);
  const raider = hold(sim.spawnEnemy('dart', new Vector3(0, 0, -300)), [0, 0, -300]); // 100 from the wingman
  const plain = hold(sim.spawnEnemy('dart', new Vector3(90, 0, -200)), [90, 0, -200]); // 90 from it
  const freighter = { alive: true, wing: true, freighter: true, flight: { position: new Vector3(0, 0, -900), velocity: new Vector3() } };
  sim.freighters.push(freighter);
  raider.ai.quarry = freighter;
  const pick = () => {
    Object.assign(w.mind, { think: 0, doing: 'escort', foe: null });
    think(w, sim, createRng(1), DT);
    return w.mind.foe;
  };
  assert.equal(pick(), raider, 'nudged: 100 at 0.8 is under 90');
  sim.decoy = { id: -2, alive: true, left: 6, reach: 800, pull: 250, radius: 1, flight: { position: new Vector3(0, 0, -350), velocity: new Vector3() } };
  assert.equal(pick(), plain, 'decoyed, it is not on the freighter');
});

// ---- Missiles ----

test('enemy homing missiles within 250 of it turn for it and go off on it harmlessly; those farther keep on', () => {
  const sim = decoyArena();
  const [w, other] = sim.callWing({ elite: false });
  hold(other, [0, 0, 5000]);
  hold(w, [0, 0, 600]);
  const at = [0, 0, 300];
  const keep = thrown(sim, at);
  const near = missileAt(sim, [200, 0, 300], sim.player);       // 200 from it
  const nearWing = missileAt(sim, [0, 150, 300], w);            // 150 from it, after a wingman
  const far = missileAt(sim, [-400, 0, 300], sim.player);       // 400 from it
  run(sim, DT, keep());
  assert.equal(near.target, sim.decoy);
  assert.equal(near.targetId, sim.decoy.id);
  assert.equal(nearWing.target, sim.decoy);
  assert.equal(far.target, sim.player);
  const ev = run(sim, 4, () => {
    hold(w, [0, 0, 600]);
    return keep()();
  });
  assert.equal(near.active, false, 'it reached the decoy');
  const decoy = new Vector3(...at);
  const pops = ev.filter((x) => x.type === 'ordnanceHit' && x.targetId === null && x.pos.distanceTo(decoy) < 12);
  assert.ok(pops.length >= 2, `${pops.length} went off on it`);
  assert.equal(sim.decoy.alive, true, 'nothing shoots it down');
  assert.equal(w.dmg.hull, w.dmg.hullMax, 'the wingman was spared');
});

test('a missile on the decoy when it ends flies on unguided', () => {
  const sim = decoyArena();
  const keep = thrown(sim, [0, 0, 300]);
  const m = missileAt(sim, [0, 200, 300], sim.player, new Vector3(0, 95, 0)); // climbing away from it
  run(sim, DT, keep());
  assert.equal(m.target, sim.decoy);
  sim.decoy.left = 0.2;
  run(sim, 0.3, keep());
  assert.equal(sim.decoy, null);
  assert.equal(m.active, true);
  assert.equal(m.target, null, 'it has lost its target');
  const v = m.vel.clone();
  run(sim, 0.5, keep());
  assert.ok(m.vel.distanceTo(v) < 1e-9, 'it no longer turns');
});

test('your missiles are not pulled', () => {
  const sim = decoyArena();
  const e = hold(sim.spawnEnemy('dart', new Vector3(300, 0, 300)), [300, 0, 300]);
  e.stun = 100;
  const keep = thrown(sim, [0, 0, 300]);
  const mine = sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(100, 0, 300), vel: new Vector3(95, 0, 0), damage: 10, life: 8, turnRate: 2.5, speed: 95, target: e, targetId: e.id, owner: 'player' });
  run(sim, DT, keep());
  assert.equal(mine.target, e);
});

// ---- Never shot down ----

test('shots pass through it, and a rammer that reaches it goes off on it', () => {
  const sim = decoyArena();
  const at = [0, 0, 300];
  const keep = thrown(sim, at);
  sim.projectiles.spawn({ pos: new Vector3(0, 6, 300), vel: new Vector3(0, -300, 0), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  let bolt = null;
  sim.projectiles.forEachActive((b) => { bolt = b; });
  run(sim, 0.1, keep());
  assert.equal(bolt.active, true, 'the bolt flew on through it');
  assert.ok(bolt.pos.y < -20, `it is past it, at ${bolt.pos.y.toFixed(1)}`);
  const r = hold(sim.spawnEnemy('rammer', new Vector3(0, 0, 302)), [0, 0, 302]);
  const ev = run(sim, DT, keep());
  assert.equal(r.alive, false);
  assert.ok(ev.some((x) => x.type === 'explode' && x.id === r.id));
  assert.equal(sim.decoy.alive, true);
});

// ---- After 6 s ----

test('after 6 s everything reverts: the quarry, the hold beneath, and new missiles home on you', () => {
  const sim = decoyArena();
  const [w, other] = sim.callWing({ elite: false });
  hold(other, [0, 0, 5000]);
  hold(w, [0, 0, -310]);
  const held = hold(sim.spawnEnemy('dart', new Vector3(0, 0, -300)), [0, 0, -300]);
  held.ai.quarry = w;
  held.ai.quarryT = Infinity;
  const free = hold(sim.spawnEnemy('strafer', new Vector3(100, 0, -150)), [100, 0, -150]);
  const keep = thrown(sim, [0, 0, 300]);
  const step = () => {
    hold(w, [0, 0, -310]);
    hold(held, [0, 0, -300]);
    hold(free, [100, 0, -150]);
    return keep()();
  };
  run(sim, DT, step);
  assert.equal(sideQuarry(held, sim), sim.decoy);
  assert.equal(sideQuarry(free, sim), sim.decoy);
  run(sim, 6, step);
  assert.equal(sim.decoy, null);
  assert.equal(sideQuarry(held, sim), w, 'back on what it was held on');
  assert.equal(sideQuarry(free, sim), null);
  assert.equal(quarry(free, sim), sim.player.flight, 'back on you');
  const m = missileAt(sim, [0, 0, 250], sim.player);
  run(sim, DT, step);
  assert.equal(m.target, sim.player, 'no pull once it is gone');
});

// ---- Deterministic ----

test('the sim is deterministic with a decoy thrown', () => {
  const trace = () => {
    const sim = createSim({ seed: 17, environment: 'belt', sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0, consumables: [{ id: 'decoy', count: 2 }], pick: 0 } });
    sim.invincible = true;
    const out = [];
    for (let i = 0; i < 60 * 14; i++) {
      sim.step(DT, controls(sim, { useConsumable: i === 240 || i === 700, throttle: 0.5 }));
      sim.drainEvents();
    }
    for (const e of sim.enemies) if (e.alive) out.push([e.role, ...e.flight.position.toArray().map((x) => Math.round(x * 1e4))]);
    return { out, count: sim.player.consumables, shots: sim.projectiles.activeCount, ordnance: sim.ordnance.activeCount };
  };
  const a = trace();
  assert.ok(a.out.length > 0, 'a fight to trace');
  assert.deepEqual(trace(), a);
});
