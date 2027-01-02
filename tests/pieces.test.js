// The pieces that can be shot off a gunboat and a missile frigate (src/sim/pieces.js; the enemy looks design, "Pieces that
// come off"): an engine gone halves its turn, a gun gone is silent, and the hull takes every hit as it always did.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS, flightOf } from '../src/sim/ai.js';
import { PIECES, pieceHit } from '../src/sim/pieces.js';
import { gunOn } from '../src/sim/rack.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { buildersFor, drawRaider } from '../src/gen/shipkit/raiders.js';
import { kitScale } from '../src/render/kitbuild.js';
import { DT, arena, controls } from './simkit.js';

const PLACE = new Vector3(0, 0, -300);
/** A bare sim with `role` at PLACE, nose to -z, and you `[right, up, back]` of it. */
function facing(role, where, options = {}, look = 3) {
  const sim = arena({}, { enemySpread: 0 }, 5, { bare: {} });
  const ship = sim.spawnEnemy(role, PLACE.clone(), new Quaternion(), look, options);
  sim.player.flight.position.set(...where).add(PLACE);
  return { sim, ship };
}
/** Your shot from where you are at the point `at` of `ship`'s own frame, doing `damage`, both held still; the events till it is there. */
function hit(sim, ship, at, damage) {
  const from = sim.player.flight.position.clone(), place = ship.flight.position.clone(), pose = ship.flight.quaternion.clone(), events = [];
  const to = new Vector3(...at).applyQuaternion(pose).add(place);
  const life = from.distanceTo(to) / 600 + 0.1;
  sim.projectiles.spawn({ pos: from, vel: to.clone().sub(from).setLength(600), damage, owner: 'player', life, radius: 0.6, source: sim.player.id });
  for (let t = 0; t < life; t += DT) {
    ship.flight.position.copy(place); ship.flight.quaternion.copy(pose); ship.flight.velocity.set(0, 0, 0);
    sim.player.flight.position.copy(from); sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const strip = (ship) => { ship.dmg.shield = 0; ship.dmg.regenRate = 0; };
const piece = (ship, name) => ship.pieces.list.find((p) => p.name === name);
/** Take piece `name` off `ship` with one shot down its line from outside; its hull is whole again after. */
function take(sim, ship, name) {
  strip(ship);
  const p = ship.pieces.list.find((q) => q.name === name), out = name.startsWith('engine') ? new Vector3(Math.sign(p.at.x) * 0.6, 0, 1) : name.startsWith('pod') ? new Vector3(Math.sign(p.at.x), 0, 0) : new Vector3(0, Math.sign(p.at.y), 0);
  sim.player.flight.position.copy(p.at).addScaledVector(out.normalize(), 150).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  ship.dmg.hull = ship.dmg.hullMax;
  hit(sim, ship, p.at.toArray(), ship.dmg.hullMax * 0.6);
  assert.ok(p.off, `${name} came off`);
  ship.dmg.hull = ship.dmg.hullMax;
}

test('a gunboat flies with two engines and three turrets, a frigate with two racks, each its share of the hull', () => {
  const names = (role) => facing(role, [0, 0, 300]).ship.pieces.list.map((p) => [p.name, p.share]);
  assert.deepEqual(names('gunboat'), [['engine', 0.25], ['engine-left', 0.25], ['turret0', 0.2], ['turret1', 0.2], ['turret2', 0.2]]);
  assert.deepEqual(names('frigate'), [['pod', 0.28], ['pod-left', 0.28]]);
  const guns = (ship) => ship.pieces.list.flatMap((p) => p.guns).sort();
  for (const role of ['gunboat', 'frigate']) {
    const { ship } = facing(role, [0, 0, 300]);
    assert.deepEqual(guns(ship), ship.plan.guns.map((_, g) => g), `every gun of a ${role} is on one piece`);
  }
});

test('no other ship has pieces, nor a fusion or an ace', () => {
  for (const role of ['dart', 'strafer', 'minelayer', 'dropship', 'aegis', 'reaver']) assert.equal(facing(role, [0, 0, 300]).ship.pieces, null, role);
  assert.equal(facing('gunboat', [0, 0, 300], { host: 'compact' }).ship.pieces, null, 'a fusion');
  const { sim, ship } = facing('gunboat', [0, 0, 300]);
  sim.makeAce(ship);
  assert.equal(ship.pieces, null, 'an ace');
});

test('a shot from the rear quarter finds the near engine, one from ahead the hull', () => {
  const { ship } = facing('gunboat', [0, 0, 300]), R = ship.radius, k = R / PIECES.gunboat.mid;
  const world = (v) => new Vector3(...v).add(ship.flight.position);
  /** The piece a shot from `from` at the point `at` goes through: it meets the ship's sphere on its way. */
  const from = (f, at) => {
    const a = world(f), d = world(at).sub(a).normalize(), rel = a.clone().sub(ship.flight.position), b = rel.dot(d);
    const s = -b - Math.sqrt(b * b - rel.lengthSq() + (R * 0.98) ** 2);
    return pieceHit(ship, a, a.clone().addScaledVector(d, s))?.name ?? null;
  };
  const engine = [2.7 * k, -0.3 * k, 3 * k];
  assert.equal(from([200, 0, 220], engine), 'engine');
  assert.equal(from([-200, 0, 220], [-engine[0], engine[1], engine[2]]), 'engine-left');
  assert.equal(from([0, 0, -300], [0, 0, 0]), null, 'ahead, on its middle');
  assert.equal(from([0, 0, 300], [0, 0, 0]), null, 'astern, on its middle');
  const [x, y, z] = ship.plan.pivots[2].at;
  assert.equal(from([0, -300, 0], [x, y, z]), 'turret2', 'from below, its belly turret');
  assert.notEqual(from([0, 300, 0], [x, y, z]), 'turret2', 'from above, the hull is before it');
});

test('a hit takes the hull the same with pieces and without', () => {
  const flown = (bare) => {
    const { sim, ship } = facing('gunboat', [180, 0, 200]);
    if (bare) ship.pieces = null;
    strip(ship);
    const hulls = [];
    for (let i = 0; i < 5; i++) { hit(sim, ship, [2.6, -0.3, 3], ship.dmg.hullMax * 0.11); hulls.push(ship.dmg.hull); }
    return { hulls, lost: ship.pieces?.lost };
  };
  const [with_, without] = [flown(false), flown(true)];
  assert.ok(with_.lost > 0, 'one came off');
  assert.deepEqual(with_.hulls, without.hulls);
});

test('a piece comes off as its share of the hull is spent on it, an elite’s of its own bigger hull, and is told once', () => {
  for (const elite of [false, true]) {
    const { sim, ship } = facing('gunboat', [180, 0, 200]);
    if (elite) sim.makeElite(ship);
    strip(ship);
    const aim = [2.7, -0.3, 3], told = [];
    told.push(...hit(sim, ship, aim, ship.dmg.hullMax * 0.2));
    assert.equal(ship.pieces.lost, 0, 'not yet');
    told.push(...hit(sim, ship, aim, ship.dmg.hullMax * 0.06), ...hit(sim, ship, aim, ship.dmg.hullMax * 0.01));
    const off = told.filter((e) => e.type === 'pieceOff');
    assert.deepEqual(off.map((e) => [e.id, e.piece, e.by]), [[ship.id, 'engine', 'player']]);
    assert.ok(off[0].pos.distanceTo(ship.flight.position) < ship.radius * 1.2);
    assert.equal(ship.alive, true);
  }
});

test('what its shield takes hurts no piece', () => {
  const { sim, ship } = facing('gunboat', [180, 0, 200]);
  ship.dmg.shield = ship.dmg.shieldMax = ship.dmg.hullMax * 4;
  hit(sim, ship, [2.7, -0.3, 3], ship.dmg.hullMax);
  assert.ok(ship.pieces.list.every((p) => p.hurt === 0));
});

test('an engine gone halves its turn and leaves its speed; both, and it drifts at a third', () => {
  const { sim, ship } = facing('gunboat', [180, 0, 200]), whole = ROLE_STATS.gunboat.flight;
  assert.equal(flightOf(ship), whole);
  take(sim, ship, 'engine');
  const limp = flightOf(ship);
  assert.deepEqual([limp.yawRate, limp.pitchRate], [whole.yawRate / 2, whole.pitchRate / 2]);
  assert.deepEqual([limp.maxSpeed, limp.accel, limp.boostSpeed], [whole.maxSpeed, whole.accel, whole.boostSpeed]);
  take(sim, ship, 'engine-left');
  assert.ok(Math.abs(flightOf(ship).maxSpeed / whole.maxSpeed - 0.35) < 1e-9);
  assert.equal(flightOf(ship).yawRate, whole.yawRate / 2);
  assert.equal(ship.alive, true);
});

/** The events of `type` (its shots) over `seconds` with you held `where` `ship` can bear. */
function volleys(sim, ship, where, seconds, type = 'shot', of = (e) => e.owner === 'enemy') {
  const out = [];
  for (let i = 0; i < seconds / DT; i++) {
    ship.flight.position.copy(PLACE); ship.flight.velocity.set(0, 0, 0); ship.flight.quaternion.identity();
    sim.player.flight.position.set(...where).add(PLACE); sim.player.flight.velocity.set(0, 0, 0);
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === type && of(e)) out.push(e);
  }
  return out;
}

test('a gun gone is silent: its turn passes, and the others fire no faster', () => {
  const over = [60, 60, -120];
  const { sim, ship } = facing('gunboat', over);
  const before = volleys(sim, ship, over, 12).length;
  const two = facing('gunboat', over);
  take(two.sim, two.ship, 'turret0');
  const after = volleys(two.sim, two.ship, over, 12);
  assert.ok(before > 8, `${before} shots`);
  assert.ok(Math.abs(after.length / before - 0.5) < 0.15, `${after.length} of ${before}: one of its two deck turrets`);
  const [x, y, z] = two.ship.plan.pivots[0].at, lost = new Vector3(x, y, z).add(PLACE);
  for (const e of after) assert.ok(e.pos.distanceTo(lost) > 0.8 || e.pos.distanceTo(new Vector3(...two.ship.plan.pivots[1].at).add(PLACE)) < 0.8);
  take(two.sim, two.ship, 'turret1');
  take(two.sim, two.ship, 'turret2');
  assert.equal(volleys(two.sim, two.ship, over, 6).length, 0);
  assert.equal(two.ship.alive, true, 'it flies on');
});

test('a rack gone launches nothing, and with both gone there is no launch', () => {
  const ahead = [0, 0, -300];
  const { sim, ship } = facing('frigate', ahead);
  take(sim, ship, 'pod');
  ship.ai.timer = 0;
  const [first] = volleys(sim, ship, ahead, 1.5, 'missile');
  assert.equal(first.count, 1);
  assert.equal(first.mouths.length, 1);
  assert.ok(first.mouths[0].x < PLACE.x, 'from the left one');
  take(sim, ship, 'pod-left');
  ship.ai.timer = 0;
  assert.equal(volleys(sim, ship, ahead, 8, 'missile').length, 0);
});

test('a kitted frigate with a rack gone launches every other time, with both gone never', () => {
  const ahead = [0, 0, -300];
  const count = (lost) => {
    const { sim, ship } = facing('frigate', ahead);
    sim.armKit(ship, { primary: null, secondaries: ['seeker'], shield: null, module: null, level: 1 });
    ship.kit.secondaries[0].charges = 40;
    for (const name of lost) take(sim, ship, name);
    return volleys(sim, ship, ahead, 50, 'missile').length;
  };
  const all = count([]), half = count(['pod']);
  assert.ok(all >= 5, `${all}`);
  assert.ok(Math.abs(half - all / 2) <= 1, `${half} of ${all}`);
  assert.equal(count(['pod', 'pod-left']), 0);
});

test('the tendril finds a gun on a ship with one standing, and none where all are shot off', () => {
  const { sim, ship } = facing('frigate', [0, 0, 300]);
  take(sim, ship, 'pod');
  assert.ok(gunOn(ship));
  take(sim, ship, 'pod-left');
  assert.equal(gunOn(ship), null);
});

test('the piece is the one its own line goes on through, whoever fired it and wherever they are now', () => {
  /** A shot at the right engine from its rear quarter, by `shooter`, with you ahead of the ship. */
  const from = (spawn) => {
    const { sim, ship } = facing('gunboat', [0, 0, -200]);
    strip(ship);
    const to = ship.pieces.list[0].at.clone().add(PLACE), at = to.clone().add(new Vector3(0.6, 0, 1).setLength(40));
    ship.stun = 9;
    spawn(sim, { pos: at, vel: to.clone().sub(at).setLength(400), damage: ship.dmg.hullMax * 0.3, life: 1, source: sim.player.id });
    const events = [];
    for (let i = 0; i < 12; i++) {
      ship.flight.position.copy(PLACE); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      events.push(...sim.drainEvents());
    }
    return events.filter((e) => e.type === 'pieceOff').map((e) => [e.piece, e.by]);
  };
  const bolt = (more) => (sim, shot) => sim.projectiles.spawn({ ...shot, radius: 0.6, ...more(sim) });
  assert.deepEqual(from(bolt(() => ({ owner: 'player' }))), [['engine', 'player']]);
  assert.deepEqual(from(bolt(() => ({ owner: 'wing', source: 9999 }))), [['engine', 'wing']]);
  assert.deepEqual(from(bolt((sim) => ({ owner: 'enemy', side: 'bloom', source: sim.spawnEnemy('dart', new Vector3(0, 0, -900), undefined, 1, { host: 'compact' }).id }))), [['engine', null]]);
  assert.deepEqual(from((sim, shot) => sim.ordnance.spawn({ ...shot, kind: 'missile', turnRate: 0, speed: 400, owner: 'player' })), [['engine', 'player']], 'a missile');
});

test('an arc’s leap, told at the ship’s middle, goes in the way it leapt: never a turret through the hull', () => {
  const { sim, ship } = facing('gunboat', [0, 0, 300]);
  assert.equal(pieceHit(ship, PLACE.clone().add(new Vector3(0, 200, -200)), PLACE)?.name, 'turret0', 'its line starts where it comes in, on the deck');
  strip(ship);
  const [x, , z] = ship.plan.pivots[2].at, below = sim.spawnEnemy('dart', PLACE.clone().add(new Vector3(x, -40, z)), new Quaternion(), 1);
  const hold = () => {
    ship.flight.position.copy(PLACE); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0);
    below.flight.position.copy(PLACE).add(new Vector3(x, -40, z)); below.flight.velocity.set(0, 0, 0); below.dmg.hull = below.dmg.hullMax = 1e6;
    sim.player.flight.position.copy(PLACE).add(new Vector3(0, 200, 300)); // you over it, the leap from under it
  };
  hold();
  const at = below.flight.position.clone();
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, -20, 0)), vel: new Vector3(0, 400, 0), damage: ship.dmg.hullMax * 0.5, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id, leaps: 1, leap: 100, falloff: 0.8, hits: [] });
  const off = [];
  for (let i = 0; i < 10; i++) { hold(); sim.step(DT, controls(sim)); off.push(...sim.drainEvents().filter((e) => e.type === 'pieceOff').map((e) => e.piece)); }
  assert.deepEqual(off, ['turret2']);
});

test('a ship dying of the hit sheds nothing: it is a wreck', () => {
  const { sim, ship } = facing('gunboat', [180, 0, 200]);
  strip(ship);
  const events = hit(sim, ship, [2.7, -0.3, 3], ship.dmg.hullMax * 1.1);
  assert.equal(ship.alive, false);
  assert.equal(events.filter((e) => e.type === 'pieceOff').length, 0);
});

test('a rail gunboat’s glint does not show for a turret that is gone', () => {
  const over = [60, 60, -120], glints = (names) => {
    const { sim, ship } = facing('gunboat', over);
    sim.armKit(ship, { primary: 'rail', secondaries: [], shield: null, module: null, level: 1 });
    for (const name of names) take(sim, ship, name);
    return volleys(sim, ship, over, 15, 'glint', (e) => e.id === ship.id).length;
  };
  assert.ok(glints([]) >= 2);
  assert.equal(glints(['turret0', 'turret1', 'turret2']), 0);
});

test('one the Bloom fuses in the fight loses no more, and what it had lost stays lost', () => {
  const { sim, ship } = facing('gunboat', [180, 0, 200]);
  take(sim, ship, 'engine');
  ship.fusion = 'compact';
  sim.player.flight.position.copy(PLACE).add(new Vector3(-180, 0, 200));
  hit(sim, ship, [-2.7, -0.3, 3], ship.dmg.hullMax * 0.6);
  assert.deepEqual(ship.pieces.list.filter((p) => p.off).map((p) => p.name), ['engine']);
  assert.equal(flightOf(ship).yawRate, ROLE_STATS.gunboat.flight.yawRate / 2);
});

test('the same seed gives the same fight, piece for piece', () => {
  const fight = () => {
    const { sim, ship } = facing('gunboat', [150, 20, 160]), out = [];
    for (let i = 0; i < 40; i++) {
      hit(sim, ship, [2.6, -0.3, 3], ship.dmg.hullMax * 0.02).forEach((e) => e.type === 'pieceOff' && out.push([i, e.piece]));
      for (let s = 0; s < 6; s++) sim.step(DT, controls(sim));
    }
    return JSON.stringify([out, ship.flight.position.toArray(), ship.dmg.hull]);
  };
  assert.equal(fight(), fight());
});

// (A destroyer has a drawing of its own: destroyer.test.js.)
test('every piece is a part of the drawing, near and far, for every builder and layout, where the sim has it', () => {
  for (const role of Object.keys(PIECES).filter((r) => !r.startsWith('destroyer'))) for (const side of buildersFor(role)) for (let look = 0; look < 6; look++) {
    const { ship } = facing(role, [0, 0, 300], { side }, look), scale = kitScale(ship.plan), alt = role === 'gunboat' && Math.abs(ship.plan.pivots[0].at[0]) > 0.01;
    for (const fine of [true, false]) {
      const kit = createKit({ fine });
      drawRaider(kit, { role, side, alt });
      const g = kit.finish(), part = g.attributes.part, pos = g.attributes.position;
      for (const p of ship.pieces.list) {
        const k = kit.parts.findIndex((q) => q.name === p.name);
        assert.ok(k >= 0, `${side} ${role} ${p.name}`);
        const under = (n) => { for (let i = n; i >= 0; i = kit.parts[i].on) if (i === k) return true; return false; };
        const mid = new Vector3(), v = new Vector3();
        let n = 0;
        for (let i = 0; i < pos.count; i++) if (under(part.getX(i))) { mid.add(v.fromBufferAttribute(pos, i)); n++; }
        assert.ok(n > 0, 'drawn');
        mid.divideScalar(n).multiplyScalar(scale);
        assert.ok(mid.distanceTo(p.at) < p.r, `${side} ${role} ${p.name}: ${mid.distanceTo(p.at).toFixed(2)} from where the sim has it, of ${p.r.toFixed(2)}`);
      }
    }
  }
});

