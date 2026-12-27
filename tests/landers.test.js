// The dropships of an attack on your base on the ground and in the air (src/sim/lander.js, dropships.js, vehicles.js): they
// stand open till what they carry has driven out, by their ramp and not through them, and lose what is shot off them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { WAYS } from '../src/gen/baseplan.js';
import { DROPSHIPS, STAGES } from '../src/gen/shipkit/dropships.js';
import { shipHit } from '../src/sim/boss.js';
import { OPENS } from '../src/sim/lander.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith, usualAt } from './basefightkit.js';
import { overlap, plotOf } from './vehiclekit.js';

const NAVIES = [['compact', 'hegemony'], ['hegemony', 'compact']];
const bare = (more = {}) => { const sim = baseSim({ base: baseWith({}, { free: false }), ...more }); sim.player.flight.position.set(0, 800, 0); return sim; };
function fly(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(); i++) { sim.player.flight.position.set(0, 800, 0); sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); each(); }
  return events;
}
/** The first dropship of `by`'s attack, as phase `phase` begins. */
function first(by, side, phase, more = {}) {
  const sim = bare({ by, side, ...more }), { landings } = sim.baseFight;
  fly(sim, 80, { until: () => landings[0]?.phase === phase });
  return { sim, k: landings[0], ship: landings[0].ship };
}
/** `v`'s place in dropship `ship`'s own frame. */
const within = (ship, v) => v.ship.flight.position.clone().sub(ship.flight.position).applyQuaternion(ship.flight.quaternion.clone().invert());

for (const [side, by] of NAVIES) {
  test(`${by}: each lands facing its load's way, opens, lets its three out by its ramp, clear of each other and of what is solid of it, and shuts before it lifts`, () => {
    const met = new Set();
    for (let seed = 1; met.size < 3 && seed < 30; seed++) {
      const { sim, k, ship } = first(by, side, 'unload', { seed });
      if (met.has(k.on.id)) continue;
      met.add(k.on.id);
      const nose = new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion), [[ax, az], [bx, bz]] = WAYS[k.way].points, home = new Vector3(bx - ax, 0, bz - az).normalize();
      assert.ok(nose.dot(home) > 0.6, `${k.on.id}: its nose ${nose.dot(home).toFixed(2)} to its way`);
      assert.ok(Math.abs(ship.lander.act - STAGES.open[0]) < 0.02, 'shut as it sets down');
      let t = 0, out = null, starts;
      const { places } = DROPSHIPS[by].hold;
      fly(sim, 60, { until: () => k.phase === 'landed', each: () => {
        t += DT;
        assert.ok(k.phase === 'unload' || k.phase === 'shut' || ship.lander.act < 0.51, 'open only as it stands');
        if (!k.out) return assert.ok(t < OPENS + 0.1);
        if (!out) {
          out = k.squad;
          assert.equal(ship.lander.act, 1);
          const at = out.map((v) => within(ship, v));
          starts = at.map((p) => p.x);
          for (const p of at) assert.ok(places.three.some(([x, , z]) => Math.hypot(p.x - x, p.z - z) < 1), 'from where it was seen aboard');
          assert.ok(Math.abs(at[2].x) < 1, 'its siege gun or flak tank in the middle');
        }
        const plots = out.map(plotOf);
        out.forEach((v, a) => {
          for (let b = 0; b < a; b++) assert.ok(overlap(plots[a], plots[b]) < 0.3, `${k.on.id} ${v.kind} ${overlap(plots[a], plots[b]).toFixed(2)} into a ${out[b].kind} at ${within(ship, v).toArray().map(Math.round)}`);
          const p = within(ship, v), [, , tip] = DROPSHIPS[by].hold.way[1];
          if (p.z > tip) assert.ok(Math.abs(p.x - starts[a]) < 0.5, `${v.kind} strays to ${p.x.toFixed(1)} on its ramp`); // (nothing of it stands in that way: dropshipmodel.test.js)
        });
      } });
      assert.equal(k.phase, 'landed', `${k.on.id}: still ${k.phase} after 60 s`);
      assert.ok(t < 32, `${k.on.id}: ${t.toFixed(0)} s on the ground and off`);
      assert.equal(ship.lander.act, 0);
      for (const v of out) assert.ok(v.up === 0 && v.tip === 0 && Math.abs(v.ship.flight.position.y - v.high - sim.terrain.surfaceAt(v.ship.flight.position.x, v.ship.flight.position.z)) < 0.5, `on the ground: ${v.kind} ${v.up} ${v.tip} ${within(ship, v).toArray().map(Math.round)}`);
    }
    assert.equal(met.size, 3);
  });
}

test('they come in from any side, as every dropship does, not only from beyond where the guns and you reach, and turn on their way down to face their load\'s way', () => {
  let aside = 0, most = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { sim, k, ship } = first('compact', 'hegemony', 'glide', { seed }), nose = new Vector3(), way = new Vector3(), was = ship.flight.quaternion.clone();
    const point = (q, out) => out.set(0, 0, -1).applyQuaternion(q);
    if (point(k.came, nose).dot(point(k.facing, way)) < 0.5) aside++;
    fly(sim, 0.5);
    assert.ok(point(ship.flight.quaternion, nose).dot(ship.flight.velocity.clone().setY(0).normalize()) > 0.99, 'nose first over the most of its way');
    was.copy(ship.flight.quaternion);
    fly(sim, 40, { until: () => k.phase === 'unload', each: () => { most = Math.max(most, was.angleTo(ship.flight.quaternion) / DT); was.copy(ship.flight.quaternion); } });
    assert.ok(point(ship.flight.quaternion, nose).dot(point(k.facing, way)) > 0.999, 'it stands as its load drives out');
  }
  assert.ok(aside >= 4, `${aside} of 12 come in over another side than its load's way`);
  assert.ok(most > 0.1 && most < 0.6, `it turns ${most.toFixed(2)} radians a second at most`);
});

for (const [side, by] of NAVIES) {
  test(`${by}: a shot at its middle, where every gun is laid, meets it as it comes in, whichever way it is shot from`, () => {
    const { ship } = first(by, side, 'glide'), miss = [];
    for (let turn = 0; turn < 360; turn += 15) for (const up of [-20, -10, -4, 0, 4, 10, 20, 50]) {
      const a = turn * Math.PI / 180, e = up * Math.PI / 180, from = new Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(200).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
      if (!shipHit(ship, from, ship.flight.position.clone().multiplyScalar(2).sub(from), 0.5, 1)) miss.push(`${turn}, ${up}`);
    }
    assert.deepEqual(miss, []);
  });
}

/** A shot of yours of `damage` at part `name` of `ship`, from outside it. */
function hit(sim, ship, name, damage) {
  const { at } = DROPSHIPS[ship.lander.side].targets[name], from = new Vector3(...at), out = name === 'deck' ? new Vector3(0, -1, 0) : name === 'jaw' ? new Vector3(0, 0, -1) : new Vector3(Math.sign(at[0]) || 0, at[0] ? 0.3 : 1, 0).normalize();
  const turn = (v) => v.applyQuaternion(ship.flight.quaternion), vel = turn(out.clone()).multiplyScalar(-900);
  sim.projectiles.spawn({ pos: turn(from.addScaledVector(out, 25)).add(ship.flight.position).addScaledVector(vel, -DT), vel, damage, life: 0.2, radius: 0.5, owner: 'player' });
  const events = [];
  for (let i = 0; i < 0.2 / DT; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return events.filter((e) => e.type === 'landerTorn').map((e) => e.part);
}
const tough = (ship) => { ship.dmg.shield = 0; ship.dmg.regenRate = 0; ship.dmg.hull = ship.dmg.hullMax = 1000; };

for (const [side, by] of NAVIES) {
  test(`${by}: a gun, an engine, its ramp come off where they are hit enough, and are solid no more; its guns gone, it fires no more`, () => {
    for (const name of Object.keys(DROPSHIPS[by].targets)) {
      const { sim, ship } = first(by, side, 'glide');
      tough(ship);
      const solids = ship.hull.solids.length;
      assert.deepEqual(hit(sim, ship, name, 40), [], `${name}: not at once`);
      assert.deepEqual(hit(sim, ship, name, 500), [name]);
      if (name.startsWith('gun')) assert.ok(ship.pivots[Number(name.at(-1))].out);
      else assert.ok(ship.hull.solids.length < solids, name);
      assert.deepEqual(hit(sim, ship, name, 1).filter((n) => n === name), [], 'once');
      assert.ok(ship.alive);
    }
  });
}

test("the Compact's deck shot off in the air takes its load with it, pays for it, and the dropship fights on; on the ground, its load is out already", () => {
  const { sim, k, ship } = first('compact', 'hegemony', 'settle'), before = sim.score;
  tough(ship);
  assert.deepEqual(hit(sim, ship, 'deck', 900), ['deck']);
  assert.ok(sim.score > before && ship.alive && k.out && k.squad.length === 0);
  fly(sim, 6, { until: () => k.phase === 'landed' });
  assert.equal(k.phase, 'landed');
  assert.equal(sim.baseFight.vehicles.length, 0);
  fly(sim, 1);
  assert.ok(ship.presses, 'and comes for the tower');
});

test('the roof gun of the Hegemony\'s does not fire into its own open jaw', () => {
  const { sim, k, ship } = first('hegemony', 'compact', 'unload');
  fly(sim, OPENS + 0.2);
  assert.equal(k.phase, 'unload');
  Object.assign(ship.pivots[0], { yaw: 0, pitch: 0 });
  sim.step(DT, controls(sim));
  assert.ok(ship.pivots[0].out);
  Object.assign(ship.pivots[0], { yaw: Math.PI / 2 });
  sim.step(DT, controls(sim));
  assert.ok(!ship.pivots[0].out);
});

for (const [side, by] of NAVIES) {
  test(`${by}: with none of its load left it comes for the tower, and its guns bear on it as it flies round it`, () => {
    const { sim, k, ship } = first(by, side, 'landed'), { tower } = sim.baseFight.stands;
    tough(ship);
    for (const v of k.squad) v.ship.alive = false;
    const far = () => Math.hypot(ship.flight.position.x, ship.flight.position.z);
    fly(sim, 60, { until: () => far() < 190 });
    fly(sim, 10);
    const was = tower.dmg.hull;
    fly(sim, 30, { until: () => { for (const e of [...sim.enemies, ...sim.baseFight.vehicles.map((v) => v.ship)]) if (e !== ship) e.stun = 1; return false; } }); // (it alone fires)
    assert.ok(far() < 260 && tower.dmg.hull < was - 0.03 * tower.dmg.hullMax, `tower from ${was} to ${tower.dmg.hull} of ${tower.dmg.hullMax} in 30 s`);
  });
}

for (const [side, by, engine] of [[...NAVIES[0], 'engine'], [...NAVIES[1], 'fan']]) {
  test(`${by}: ${engine} shot off, it comes in slower and hangs low on that side, stands level, and flies slower after`, () => {
    const whole = first(by, side, 'glide'), torn = first(by, side, 'glide');
    for (const { ship } of [whole, torn]) tough(ship);
    const top = torn.ship.params.maxSpeed, name = Object.keys(DROPSHIPS[by].targets).find((n) => n.startsWith(engine));
    assert.deepEqual(hit(torn.sim, torn.ship, name, 500), [name]);
    fly(whole.sim, 0.2);
    for (const { sim } of [whole, torn]) fly(sim, 5);
    assert.ok(torn.k.t < whole.k.t - 0.5, `${torn.k.t.toFixed(1)} s along its glide against ${whole.k.t.toFixed(1)}`);
    const down = new Vector3(Math.sign(DROPSHIPS[by].targets[name].at[0]), 0, 0).applyQuaternion(torn.ship.flight.quaternion).y;
    assert.ok(down < -0.08 && down > -0.35, `its side ${down.toFixed(2)}`);
    fly(torn.sim, 40, { until: () => torn.k.phase === 'unload' });
    assert.ok(new Vector3(0, 1, 0).applyQuaternion(torn.ship.flight.quaternion).y > 0.9999, 'level on its legs');
    assert.ok(torn.ship.params.maxSpeed < top && whole.ship.params.maxSpeed === top);
  });
}

/** `share` of the most its shield held, shot at dropship `ship` from straight over it by you, and what came of the step. */
function shoot(sim, ship, share) {
  const at = ship.flight.position.clone().add(new Vector3(0, 60, 0));
  sim.projectiles.spawn({ pos: at, vel: new Vector3(0, -900, 0), damage: share * ship.dmg.shieldMax, life: 0.3, radius: 1, owner: 'player' });
  return fly(sim, 0.2);
}
const failed = (events) => events.filter((e) => e.type === 'landerShield').map(({ id, opens }) => ({ id, opens }));

for (const [side, by] of NAVIES) {
  test(`${by}: it comes down in a shield that holds against the guns of a usual base, fails as it opens, and is gone for good`, () => {
    const sim = baseSim({ by, side, base: usualAt(8) }), { landings } = sim.baseFight, events = fly(sim, 80, { until: () => landings[0]?.phase === 'unload' });
    const [{ ship }] = landings, { dmg, lander } = ship;
    assert.ok(ship.alive && lander.shielded && dmg.shield > 0.5 * dmg.shieldMax, `${dmg.shield} of ${dmg.shieldMax} as it sets down`);
    assert.ok(dmg.shieldMax > dmg.hullMax, 'more shield than hull');
    assert.equal(dmg.hull, dmg.hullMax);
    assert.deepEqual(failed(events), []);
    const after = fly(sim, 12, { until: () => !ship.alive });
    assert.deepEqual(failed(after), [{ id: ship.id, opens: true }]);
    assert.deepEqual([lander.shielded, dmg.shield, dmg.shieldMax], [false, 0, 0]);
  });
}

test('its shield shot through in the air fails there, once: what you took off it never comes back, and then its hull is hit', () => {
  const { sim, ship } = first('hegemony', 'compact', 'glide'), { dmg, lander } = ship;
  shoot(sim, ship, 0.4);
  const left = dmg.shield;
  assert.ok(left > 0 && left < dmg.shieldMax, `${left} of ${dmg.shieldMax}`);
  fly(sim, 6);
  assert.equal(dmg.shield, left, 'it does not recharge');
  assert.deepEqual(failed(shoot(sim, ship, 0.7)), [{ id: ship.id, opens: false }]);
  assert.ok(ship.alive && !lander.shielded && dmg.hull < dmg.hullMax);
  assert.deepEqual(failed(fly(sim, 40)), []);
  assert.equal(dmg.shield, 0);
});

test('what strips a shield whole opens it at once', () => {
  const { sim, ship } = first('compact', 'hegemony', 'glide');
  ship.dmg.shield = 0; // as an EMP or a penetration missile leaves it
  assert.deepEqual(failed(fly(sim, 0.1)), [{ id: ship.id, opens: false }]);
});

test('it is told of as it sets down, once', () => {
  const { sim, k, ship } = first('hegemony', 'compact', 'settle'), told = fly(sim, 60, { until: () => k.phase === 'landed' }).filter((e) => e.type === 'dropshipDown');
  assert.equal(told.length, 1);
  assert.equal(told[0].id, ship.id);
  assert.ok(Math.abs(told[0].pos.y - ship.plan.foot - sim.terrain.surfaceAt(k.spot.x, k.spot.z)) < 1);
});

test('the deck shot off in mid-glide, a fan gone before it: it flies on as it was going, never stopping in the air, and hangs no lower than it did', () => {
  const { sim, k, ship } = first('compact', 'hegemony', 'glide'), up = new Vector3(), fan = Object.keys(DROPSHIPS.compact.targets).find((n) => n.startsWith('fan'));
  tough(ship);
  assert.deepEqual(hit(sim, ship, fan, 500), [fan]);
  fly(sim, 4);
  const was = Math.hypot(ship.flight.velocity.x, ship.flight.velocity.z);
  ship.stun = 0.3; // (stunned as it goes, too)
  fly(sim, DT);
  ship.dmg.hull = ship.dmg.hullMax;
  assert.deepEqual(hit(sim, ship, 'deck', 900), ['deck']);
  let slowest = Infinity, tilt = 0;
  fly(sim, 0.4); // (till it is stunned no more)
  fly(sim, 6, { until: () => k.phase === 'landed', each: () => { slowest = Math.min(slowest, ship.flight.velocity.length()); tilt = Math.max(tilt, up.set(0, 1, 0).applyQuaternion(ship.flight.quaternion).angleTo(new Vector3(0, 1, 0))); } });
  assert.equal(k.phase, 'landed');
  assert.ok(slowest > 0.9 * was, `${slowest.toFixed(0)} from ${was.toFixed(0)}`);
  assert.ok(tilt < 0.2, `${tilt.toFixed(2)} radians`);
});

for (const [side, by] of NAVIES) {
  test(`${by}: with every gun shot off it, it fires at nothing`, () => {
    const shots = (bareOf) => {
      const { sim, ship } = first(by, side, 'glide'), f = sim.player.flight;
      tough(ship);
      if (bareOf) DROPSHIPS[by].guns.forEach((_, n) => { ship.dmg.hull = ship.dmg.hullMax; assert.deepEqual(hit(sim, ship, `gun${n}`, 500), [`gun${n}`]); });
      let n = 0;
      for (let i = 0; i < 6 / DT; i++) {
        f.position.set(130, 60, -150).applyQuaternion(ship.flight.quaternion).add(ship.flight.position); // off its bow, where its guns bear
        for (const e of sim.enemies) if (e !== ship) e.stun = 1;
        sim.step(DT, controls(sim));
        n += sim.drainEvents().filter((e) => e.type === 'shot' && e.id === ship.id).length;
      }
      return n;
    };
    assert.ok(shots(false) > 0, 'whole, it does');
    assert.equal(shots(true), 0);
  });
}
