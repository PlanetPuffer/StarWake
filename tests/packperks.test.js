// The Shepherd's perks (src/sim/pack.js choose; the side ships design §2): whom its pack goes for by what it was
// taught, against the same fight without.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { GUARD_TIME, PILOT_BREAK } from '../src/sim/ai.js';
import { startingProgress, shipStats } from '../src/sim/progress.js';
import { DRONE, PACK_SOURCE, createPack } from '../src/sim/pack.js';
import { createDome } from '../src/sim/domes.js';
import { createRng } from '../src/core/rng.js';
import { TEMPER } from '../src/sim/wing.js';
import { DT, arena, controls, dartAhead, run } from './simkit.js';

const HANGAR = { hull: 1, engines: 1, boost: 1, rate: 1, range: 1, damage: 1, hangar: 1 };
/** A Shepherd whose pack's record has `taught` over it (its perks one at a time, where a rank below would come with them). */
function shepherd(taught = {}, loadout = {}) {
  const ship = shipStats({ ...startingProgress(7), side: 'compact', ship: 'shepherd', fleet: { shepherd: { tracks: HANGAR, secondarySlots: 1, moduleSlots: 1 } } }, 'shepherd');
  const sim = arena(loadout, {}, 5, { ship: { ...ship, pack: { ...ship.pack, ...taught } } });
  const spawn = sim.projectiles.spawn;
  sim.projectiles.spawn = (o) => (o.owner === 'player' && o.source !== PACK_SOURCE ? false : spawn(o)); // your own gun silenced
  return sim;
}
const out = (sim) => sim.pack.drones.filter((d) => d.alive);
const packShots = (events) => events.filter((e) => e.type === 'shot' && e.drone === true);
/** A tough dart held `ahead`, `right` and `up` of you, still. */
function held(sim, ahead, right = 0, up = 0) {
  const dart = dartAhead(sim, 200);
  dart.dmg.hull = dart.dmg.hullMax = 1e5;
  dart.at = new Vector3(right, up, -ahead);
  return dart;
}
/** Fly `seconds` with every dart of `held` kept in its place by you and `fire` on or off. Your target is the one before your nose, if any (the rest are held well off it). */
function fly(sim, seconds, { fire = false } = {}) {
  return run(sim, seconds, () => {
    const f = sim.player.flight;
    for (const e of sim.enemies) {
      if (!e.at) continue;
      e.flight.position.copy(e.at).applyQuaternion(f.quaternion).add(f.position);
      e.flight.velocity.copy(f.velocity);
    }
    return controls(sim, { fire });
  });
}
/** `sim`'s pack to step on its own, over ships in a state the world would not leave them in. */
const byItself = (sim, hidden = () => false) => createPack(sim, {
  rng: createRng(1), hidden, params: () => sim.playerParams, floor: null, bolt: { speed: 420, life: 1.1, radius: 0.6 }, emit: () => {},
});
const shotBy = (sim, e) => Object.assign(sim.hurtYou, { by: e.id, at: sim.time });
const on = (sim, e) => out(sim).filter((d) => d.target === e).length;
const home = (sim) => out(sim).every((d) => d.target === null && d.pos.distanceTo(sim.player.flight.position) < 45);
/** An enemy bolt through drone `d`, fired by `by`. */
const bolt = (sim, d, by = -1) => sim.projectiles.spawn({ pos: d.pos.clone().add(new Vector3(0, 8, 0)), vel: new Vector3(0, -600, 0), damage: 8, owner: 'enemy', life: 1, radius: 0.6, source: by });

test('Finish the job: the pack stays on the last ship you fired at when you stop, until it dies or passes the leash', () => {
  for (const finish of [false, true]) {
    const sim = shepherd({ finish });
    const dart = held(sim, 260);
    fly(sim, 3, { fire: true });
    assert.equal(on(sim, dart), 6);
    fly(sim, 4);
    assert.equal(on(sim, dart), finish ? 6 : 0);
    if (!finish) continue;
    dart.at.z = -(DRONE.leash + 40);
    fly(sim, 1);
    assert.equal(on(sim, dart), 0, 'past the leash');
    dart.at.z = -260;
    fly(sim, 1);
    assert.equal(on(sim, dart), 0, 'it got away: the job is over');
  }
});

test('Picket: drones that circle you fire at an enemy within 300 of you, and one farther is left', () => {
  for (const [picket, ahead, fires] of [[false, 200, false], [true, 200, true], [true, 330, false]]) {
    const sim = shepherd({ picket });
    const dart = held(sim, ahead);
    const shots = packShots(fly(sim, 3));
    assert.equal(shots.length > 20, fires, `${picket} ${ahead}: ${shots.length}`);
    assert.equal(dart.dmg.hull < 1e5, fires);
    assert.ok(home(sim), 'from your ring');
  }
});

test('Picket: a drone on its way to a target out of its reach fires at what is near you, and at its target once there', () => {
  const sim = shepherd({ picket: true });
  const far = held(sim, 640), near = held(sim, 0, 150);
  fly(sim, 0.8, { fire: true });
  assert.ok(near.dmg.hull < 1e5 && far.dmg.hull === 1e5);
  fly(sim, 8, { fire: true });
  assert.ok(far.dmg.hull < 1e5);
});

test('Guard: while you are not firing, the pack goes for whoever shot you lately within 600; your fire is still the order', () => {
  for (const guard of [false, true]) {
    const sim = shepherd({ guard });
    const mine = held(sim, 260), theirs = held(sim, 0, 300);
    fly(sim, 1);
    shotBy(sim, theirs);
    fly(sim, 1.2);
    assert.equal(on(sim, theirs), guard ? 6 : 0);
    shotBy(sim, theirs);
    fly(sim, 1.2, { fire: true });
    assert.equal(on(sim, mine), 6, 'your fire');
    fly(sim, GUARD_TIME + 4);
    assert.ok(home(sim), 'its time over');
  }
  const sim = shepherd({ guard: true });
  const far = held(sim, 640);
  shotBy(sim, far);
  fly(sim, 1.2);
  assert.equal(on(sim, far), 0, 'too far from you');
});

test('Guard comes before Finish the job', () => {
  const sim = shepherd({ finish: true, guard: true });
  const mine = held(sim, 260), theirs = held(sim, 0, 300);
  fly(sim, 1, { fire: true });
  shotBy(sim, theirs);
  fly(sim, 1.2);
  assert.equal(on(sim, theirs), 6);
  fly(sim, GUARD_TIME);
  assert.equal(on(sim, mine), 6, 'then back on the job');
});

test('Hunt: with nothing else to do, the pack hunts the nearest within 600, your target counted nearer, and never a ground target', () => {
  for (const hunt of [false, true]) {
    const picked = (...at) => {
      const sim = shepherd({ hunt });
      const darts = at.map(([ahead, right, grounded = false]) => Object.assign(held(sim, ahead, right), { grounded }));
      fly(sim, 1.2);
      return darts.map((e) => on(sim, e));
    };
    const all = hunt ? 6 : 0;
    assert.deepEqual(picked([0, 300], [0, -400]), [all, 0], 'the nearest');
    assert.deepEqual(picked([0, 300], [420, 0]), [0, all], 'your target');
    assert.deepEqual(picked([0, 640]), [0], 'past 600');
    assert.deepEqual(picked([0, 200, true]), [0], 'a ground target');
  }
});

test("Wingman's mind: firing or not, whoever last shot you or a drone first, else the nearest, your fire only a hint", () => {
  for (const [ahead, hinted] of [[500, false], [300, true]]) {
    const sim = shepherd({ mind: true });
    const near = held(sim, 0, 200), mine = held(sim, ahead);
    fly(sim, 2.2, { fire: true });
    assert.equal(on(sim, hinted ? mine : near), 6, `${ahead}`);
  }
  const sim = shepherd({ mind: true });
  const mine = held(sim, 260), near = held(sim, 0, 300), third = held(sim, 0, -400);
  fly(sim, 1.2, { fire: true });
  assert.equal(on(sim, mine), 6);
  shotBy(sim, third);
  fly(sim, 1.2, { fire: true });
  assert.equal(on(sim, third), 6, 'your attacker');
  bolt(sim, out(sim)[0], near.id);
  fly(sim, 1.2, { fire: true });
  assert.equal(on(sim, near), 6, "a drone's attacker since");
});

test("Wingman's mind still follows your fire onto what no wingman takes, and onto a target past its own reach", () => {
  const sim = shepherd({ mind: true });
  const ground = held(sim, 260), near = held(sim, 0, 200);
  ground.grounded = true;
  fly(sim, 1.2, { fire: true });
  assert.equal(on(sim, ground), 6);
  near.at.x = 900;
  ground.grounded = false;
  ground.at.z = -650;
  fly(sim, 1.2, { fire: true });
  assert.equal(on(sim, ground), 6);
});

test("Guard and Hunt stay a choice under Wingman's mind: a guardian takes who closes on you, a hunter your target", () => {
  const picked = (taught) => {
    const sim = shepherd({ mind: true, ...taught });
    const near = held(sim, 0, 200), mine = held(sim, 420), closing = held(sim, 0, -330);
    run(sim, 1.2, () => {
      const f = sim.player.flight;
      for (const e of [near, mine, closing]) {
        e.flight.position.copy(e.at).applyQuaternion(f.quaternion).add(f.position);
        e.flight.velocity.copy(f.position).sub(e.flight.position).multiplyScalar(e === closing ? 0.01 : -0.01);
      }
      return controls(sim);
    });
    return [near, mine, closing].findIndex((e) => on(sim, e) === 6);
  };
  assert.equal(picked({}), 0, 'the nearest');
  assert.equal(picked({ hunt: true }), 1, 'your target, nearer still');
  assert.equal(picked({ guard: true }), 2, 'who closes on you');
});

test('Pack tactics: the drones spread over the enemies about your target, where without it all are on yours', () => {
  for (const tactics of [false, true]) {
    const sim = shepherd({ tactics });
    const mine = held(sim, 260), beside = held(sim, 260, 60), other = held(sim, 260, -60);
    fly(sim, 5, { fire: true });
    if (tactics) assert.ok(on(sim, mine) > 0 && on(sim, mine) < 6 && on(sim, beside) + on(sim, other) + on(sim, mine) === 6, `${on(sim, mine)}`);
    else assert.equal(on(sim, mine), 6);
    fly(sim, 4);
    assert.ok(home(sim), 'and they come home when you stop');
  }
});

test("Pack tactics: each drone has its own roam and re-pick from the wing's ranges, the same from the same seed", () => {
  const tempers = () => shepherd({ tactics: true }).pack.drones.map((d) => d.temper);
  const a = tempers();
  assert.deepEqual(a, tempers());
  assert.equal(new Set(a.map((t) => t.roam)).size, a.length);
  for (const t of a) for (const k of ['roam', 'repick']) assert.ok(t[k] >= TEMPER[k][0] && t[k] <= TEMPER[k][1], k);
});

test('Pack tactics: a drone that is hit breaks off to your ring, holding fire, then goes back', () => {
  for (const tactics of [false, true]) {
    const sim = shepherd({ tactics });
    const dart = held(sim, 260);
    fly(sim, 3, { fire: true });
    const [d] = out(sim);
    bolt(sim, d);
    fly(sim, 1, { fire: true });
    assert.equal(d.target, tactics ? null : dart);
    assert.equal(on(sim, dart), tactics ? 5 : 6);
    fly(sim, PILOT_BREAK, { fire: true });
    assert.equal(d.target, dart);
  }
});

/** A cloak running, whatever fires. */
const cloak = (sim) => { sim.player.modules[0] = { id: 'cloak', active: 1, cooldown: 0, stats: {} }; };

test('with every rule it was taught, the pack takes nothing cloaked, one on one, yours to answer, or friendly', () => {
  const everything = [{ finish: true, picket: true, guard: true, hunt: true, mind: true }, { finish: true, picket: true, guard: true, hunt: true, tactics: true }];
  const cases = {
    cloaked: cloak,
    quarter: (sim, e) => { e.terms = 'quarter'; },
    'holding fire': (sim, e) => { e.holdUntil = Infinity; },
    friendly: (sim, e) => { e.friendly = true; },
    'one on one': (sim) => { sim.parley.single = sim.duellist; },
  };
  for (const taught of everything) {
    for (const [name, make] of Object.entries(cases)) {
      const sim = shepherd(taught);
      const dart = held(sim, 200), rival = dartAhead(sim, 600, 700);
      rival.pilot = { side: rival.side, id: 'x', callsign: 'X' };
      sim.duellist = { e: rival, far: 0 };
      run(sim, 2, () => {
        const f = sim.player.flight;
        dart.flight.position.copy(dart.at).applyQuaternion(f.quaternion).add(f.position);
        make(sim, dart);
        shotBy(sim, dart);
        return controls(sim);
      });
      assert.ok(out(sim).every((d) => d.target === null && d.mark === null), name);
      assert.equal(dart.dmg.hull, 1e5, name);
    }
  }
});

test('a cloak ends the job: the pack does not go back to it', () => {
  for (const taught of [{ finish: true }, { finish: true, tactics: true }]) {
    const sim = shepherd(taught);
    const dart = held(sim, 260);
    fly(sim, 2, { fire: true });
    assert.ok(on(sim, dart) > 0);
    run(sim, 0.5, () => { cloak(sim); return controls(sim); });
    sim.player.modules.length = 0;
    fly(sim, 1.2);
    assert.equal(on(sim, dart), 0);
  }
});

test('fired in bursts, a pack with Pack tactics goes out as one without does', () => {
  const sent = (taught) => {
    const sim = shepherd(taught);
    const dart = held(sim, 420);
    let sum = 0;
    for (let i = 0; i < 16; i++) {
      fly(sim, 0.4, { fire: true });
      sum += on(sim, dart);
      fly(sim, 0.2);
    }
    return sum / 16;
  };
  assert.equal(sent({}), 6);
  assert.equal(sent({ picket: true, guard: true, tactics: true }), 6);
});

test('left to itself the pack takes nothing your fire could not hurt: under a dome, jammed, sealed, or hidden in a storm', () => {
  const shut = {
    domed: (sim, e) => { sim.domes.splice(0, sim.domes.length, createDome(e.flight.position.clone(), 80, [{ id: e.id }])); },
    jammed: (sim, e) => { e.jam = 1; },
    sealed: (sim, e) => { sim.boss = e; e.dmg.staying = { seal: 9 }; },
    'in a storm': (sim, e) => { e.inStorm = true; },
  };
  for (const taught of [{ picket: true }, { hunt: true }, { guard: true }, { mind: true }, { hunt: true, tactics: true }]) {
    for (const [name, shutIt] of [['open', () => {}], ...Object.entries(shut)]) {
      const sim = shepherd(taught);
      const dart = held(sim, 200);
      let picked = 0;
      const pack = byItself(sim, (at) => dart.inStorm === true && at === dart.flight.position);
      dart.flight.position.copy(dart.at).add(sim.player.flight.position);
      for (let i = 0; i < 30; i++) {
        shutIt(sim, dart);
        shotBy(sim, dart);
        pack.step(DT, false);
        picked = Math.max(picked, out(sim).filter((d) => d.target === dart || d.mark === dart).length);
      }
      assert.equal(picked, name === 'open' ? 6 : 0, `${Object.keys(taught)} ${name}`);
    }
  }
});

test('an ace that shot you is answered, though no wingman would take it unasked; else it is left to you', () => {
  for (const taught of [{ guard: true }, { mind: true }, { mind: true, guard: true }]) {
    const sim = shepherd(taught);
    const ace = held(sim, 0, 200);
    ace.ace = true;
    fly(sim, 1.2);
    assert.equal(on(sim, ace), 0, 'left');
    shotBy(sim, ace);
    fly(sim, 1.2);
    assert.equal(on(sim, ace), 6, 'answered');
    fly(sim, GUARD_TIME + 1);
    assert.equal(on(sim, ace), 0, 'and left again');
  }
});

test("Wingman's mind: your attacker gone, a drone's before it is next; with Finish the job, the last ship you fired at stays the hint", () => {
  const sim = shepherd({ mind: true });
  const near = held(sim, 0, 200), a = held(sim, 0, -400), b = held(sim, 0, 0, 400);
  fly(sim, 0.5);
  bolt(sim, out(sim)[0], a.id);
  fly(sim, 0.3);
  shotBy(sim, b);
  fly(sim, 1.2);
  assert.equal(on(sim, b), 6);
  b.at.y = 900;
  fly(sim, 0.5);
  assert.equal(on(sim, a), 6);
  assert.equal(on(sim, near), 0);
  for (const finish of [false, true]) {
    const other = shepherd({ mind: true, finish });
    const beside = held(other, 0, 200), mine = held(other, 300);
    fly(other, DT * 3, { fire: true });
    mine.at.set(-300, 0, 0); // off your nose now
    fly(other, 1.2);
    assert.equal(on(other, finish ? mine : beside), 6, String(finish));
  }
});

test('Pack tactics: all still go for a ground target you fire at, and with Hunt they spread over what they find', () => {
  const sim = shepherd({ tactics: true });
  const ground = held(sim, 260);
  held(sim, 200, 120);
  ground.grounded = true;
  fly(sim, 2, { fire: true });
  assert.equal(on(sim, ground), 6);
  const wild = shepherd({ picket: true, hunt: true, tactics: true });
  const prey = [held(wild, 0, 250), held(wild, 60, 250), held(wild, -60, 250)];
  fly(wild, 3);
  assert.equal(prey.filter((e) => on(wild, e) > 0).length, 3);
  assert.equal(prey.reduce((n, e) => n + on(wild, e), 0), 6);
});

test("the module's drone picks as the pack does and never breaks off, and a rebuilt drone picks afresh", () => {
  for (const taught of [{ hunt: true }, { hunt: true, tactics: true }]) {
    const sim = shepherd(taught, { modules: [{ id: 'drone', level: 1 }] });
    const dart = held(sim, 0, 300);
    fly(sim, 0.2);
    run(sim, DT, () => controls(sim, { modules: [true, false] }));
    fly(sim, 1.2);
    assert.equal(on(sim, dart), 7);
    for (const d of sim.pack.drones.slice(0, 6)) { bolt(sim, d); bolt(sim, d); }
    fly(sim, 0.2);
    assert.equal(out(sim).length, 1);
    fly(sim, 5.5);
    assert.ok(out(sim).length >= 2 && out(sim).every((d) => d.target === dart));
  }
});

test('all its drones lost, the pack looks about from you again, wherever you are', () => {
  for (const x of [-1500, 1500]) {
    const sim = shepherd({ hunt: true });
    fly(sim, 0.2);
    sim.player.flight.position.set(x, 0, 0);
    for (const d of sim.pack.drones) d.alive = false;
    sim.pack.rebuild = 1.5;
    fly(sim, 0.1);
    const far = held(sim, 0, -500 * Math.sign(x)), near = held(sim, 0, 380 * Math.sign(x)); // the far one toward the world's middle
    fly(sim, 2.5);
    assert.deepEqual([on(sim, near), on(sim, far)], [1, 0], `${x}`);
  }
});

test('a landing aboard a capital ends the job, and every pick', () => {
  const sim = shepherd({ finish: true });
  const dart = held(sim, 200);
  dart.flight.position.copy(dart.at).add(sim.player.flight.position);
  const pack = byItself(sim);
  sim.player.target = dart;
  pack.step(DT, true);
  pack.step(DT, false);
  assert.equal(on(sim, dart), 6);
  sim.player.landing = {};
  pack.step(DT, false);
  assert.equal(on(sim, dart), 0);
  sim.player.landing = null;
  for (let i = 0; i < 90; i++) pack.step(DT, false);
  assert.equal(on(sim, dart), 0);
});

test('the pack looks about from you at its first step', () => {
  const sim = shepherd({ hunt: true });
  sim.player.flight.position.set(1500, 0, 0);
  const near = held(sim, 0, 380), far = held(sim, 0, -500);
  for (const e of [near, far]) e.flight.position.copy(e.at).add(sim.player.flight.position);
  byItself(sim).step(DT, false);
  assert.deepEqual([on(sim, near), on(sim, far)], [6, 0]);
});

test("Picket: the module's drone fires as far as its own guns reach, and none at a part that faces away", () => {
  const sim = shepherd({ picket: true }, { modules: [{ id: 'drone', level: 1 }] });
  const dart = held(sim, 299);
  const pack = byItself(sim);
  sim.player.modules[0].active = 100;
  /** Who picks the dart, each looking afresh from 120 behind you. */
  const marks = () => {
    for (const d of sim.pack.drones) {
      d.pos.copy(sim.player.flight.position).add(new Vector3(0, 0, 120));
      d.look = 0;
    }
    pack.step(DT, false);
    return out(sim).filter((d) => d.mark === dart).map((d) => d.index);
  };
  dart.flight.position.copy(sim.player.flight.position).add(dart.at);
  pack.step(DT, false); // the drones out
  assert.deepEqual(marks(), [6]);
  dart.mount = { kind: 'turret', up: new Vector3(0, 0, -1), host: dart };
  assert.deepEqual(marks(), []);
});
