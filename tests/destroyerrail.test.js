// The railgun of the Hegemony's destroyer (docs/superpowers/specs/2026-12-31-destroyers-design.md §5, H1): its warning, its slug, its burning line and the turns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Quaternion, Vector3 } from 'three';
import { RAILGUN, stepAttacks } from '../src/sim/hegemonyattacks.js';
import { MUZZLES } from '../src/gen/shipkit/destroyers.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { TURN_GAP, restOf } from '../src/sim/destroyer.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const WARNING = RAILGUN.follow + RAILGUN.hold;
/** One in open space 450 ahead of you, its nose on you; `step(seconds, each)` holds you alive and still, or going `vel`, `lost` what you lost in it. */
function facing(frame = null) {
  const sim = openSpace(arena()), me = sim.player, at = me.flight.position.clone();
  if (frame) sim.changeShip(shipStats(startingProgress(3), frame), sim.loadout, []);
  sim.invincible = false;
  const call = (off) => {
    const e = sim.spawnEnemy('destroyerhegemony', at.clone().add(new Vector3(...off)), new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(...off).negate().normalize()), { side: 'hegemony' });
    e.attacks.last = 'missile'; // (the railgun first)
    return e;
  };
  const ship = call([0, 0, -450]);
  ship.small.left.fill(Infinity);
  const s = { sim, ship, me, at, call, lane: ship.attacks.lane, lost: 0, events: [], vel: new Vector3(),
    step(seconds, each = () => {}) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        at.addScaledVector(s.vel, DT);
        me.flight.position.copy(at); me.flight.velocity.copy(s.vel);
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        sim.step(DT, controls(sim));
        s.lost += me.dmg.hullMax - me.dmg.hull;
        s.events.push(...sim.drainEvents());
        each();
      }
    },
    until(phase, most = 15) { for (let t = 0; s.lane.phase !== phase && t < most; t += DT) s.step(DT); assert.equal(s.lane.phase, phase); },
  };
  return s;
}
/** A raider put on the lane `far` from its muzzle and held there, hard to kill. */
function onLane(s, role, far) {
  const e = s.sim.spawnEnemy(role, s.at.clone(), new Quaternion(), { side: 'hegemony' });
  e.dmg.hull = e.dmg.hullMax = 900; e.dmg.shield = e.dmg.shieldMax = 0; e.stun = 99;
  return { e, hold() { e.flight.position.copy(s.lane.from).addScaledVector(s.lane.dir, far); e.flight.velocity.set(0, 0, 0); } };
}

test('it warns 2.6 s, its lane from the muzzle following its nose and then lying still for 0.9, and hurts nobody before', () => {
  const s = facing();
  s.until('follow');
  assert.deepEqual(RAILGUN.from.map((v) => v.toFixed(2)), MUZZLES.hegemony.gun.map((v) => v.toFixed(2)));
  let warned = DT;
  s.step(RAILGUN.follow - DT, () => { warned += DT; });
  s.until('hold', 0.1);
  const from = s.lane.from.clone(), dir = s.lane.dir.clone();
  s.at.x += 80;
  s.step(0.8);
  assert.equal(s.lane.phase, 'hold');
  assert.ok(from.equals(s.lane.from) && dir.equals(s.lane.dir));
  assert.equal(s.lost, 0);
  s.until('wait', 0.2);
  s.step(4);
  assert.equal(s.lost, 0, 'out of the lane it does nothing');
  assert.equal(WARNING, 2.6);
});
test('it hurts who sits in it 21 and then 1 each half second, never over 27 in all', () => {
  const s = facing(), scale = s.sim.difficulty.damage;
  s.until('wait');
  assert.ok(Math.abs(s.lost - 21 * scale) < 0.01, `slug ${s.lost / scale}`);
  s.step(0.4);
  assert.ok(Math.abs(s.lost - 21 * scale) < 0.01);
  s.step(3.4);
  assert.ok(Math.abs(s.lost - 27 * scale) < 0.01, `all ${s.lost / scale}`);
  assert.equal(s.lane.phase, null);
});
test('one of your own side does you half', () => {
  const s = facing(), scale = s.sim.difficulty.damage;
  s.until('hold');
  s.ship.side = s.me.side; s.ship.friendly = true;
  s.step(RAILGUN.hold + RAILGUN.wait + RAILGUN.burn);
  assert.ok(Math.abs(s.lost - 13.5 * scale) < 0.01, `${s.lost / scale}`);
});
test('the slug goes through its friends and breaks small rocks, each ship once, and a planet stops it', () => {
  const s = facing(), near = onLane(s, 'strafer', 150), far = onLane(s, 'strafer', 900);
  s.until('hold');
  const rock = s.sim.asteroids.find((a) => a.hp !== Infinity && !a.structure);
  s.step(0.85, () => { near.hold(); far.hold(); });
  rock.pos.copy(s.lane.from).addScaledVector(s.lane.dir, 250);
  s.sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const was = [near, far].map(({ e }) => e.dmg.hull);
  for (let i = 0; i < 20 && s.lane.phase === 'hold'; i++) s.step(DT, () => { near.hold(); far.hold(); });
  const took = [near, far].map(({ e }, i) => was[i] - e.dmg.hull);
  assert.ok(took[0] > 15 && Math.abs(took[0] - took[1]) < 1e-6, `${took}`);
  assert.equal(rock.alive, false);
  assert.ok(s.lost > 0);
});
test('a planet between keeps it from charging', () => {
  const s = facing();
  s.sim.bodies.push({ pos: s.at.clone().add(new Vector3(0, 0, -200)), radius: 30, harm: 30, mu: 0 });
  s.step(1);
  s.ship.attacks.rest = 0;
  s.step(0.5);
  assert.equal(s.lane.phase, null);
});
test('its gun shot off or itself dead while it warns, the lane is gone and nothing comes', () => {
  for (const how of ['gun', 'dead']) {
    const s = facing();
    s.until('hold');
    if (how === 'gun') s.ship.pieces.list.find((p) => p.does === 'gun').off = true;
    else {
      const nose = new Vector3(0, 0, -1).applyQuaternion(s.ship.flight.quaternion);
      s.ship.dmg.shield = 0; s.ship.dmg.hull = 0.01;
      s.sim.projectiles.spawn({ pos: s.ship.flight.position.clone().addScaledVector(nose, 90), vel: nose.multiplyScalar(-900), damage: 20, owner: 'player', life: 0.3, radius: 0.6, source: s.me.id });
      s.step(0.2);
      assert.equal(s.ship.alive, false);
    }
    s.step(DT);
    assert.equal(s.lane.phase, null, how);
    s.step(2);
    assert.equal(s.lost, 0, how);
  }
});
test('it rests between two, and two of a side take turns', () => {
  const s = facing(), other = s.call([450, 0, 0]);
  other.small.left.fill(Infinity);
  const warns = [];
  s.step(24, () => { s.ship.attacks.last = other.attacks.last = 'missile'; for (const e of s.events.splice(0)) if (e.type === 'destroyerRail') warns.push([e.id, s.sim.time]); });
  assert.ok(warns.length >= 3, `${warns.length}`);
  assert.notEqual(warns[0][0], warns[1][0]);
  const whole = WARNING + RAILGUN.wait + RAILGUN.burn;
  for (let i = 1; i < warns.length; i++) assert.ok(warns[i][1] - warns[i - 1][1] >= whole + TURN_GAP - 0.1);
  const own = warns.filter(([id]) => id === s.ship.id);
  assert.ok(own[1][1] - own[0][1] >= whole + restOf(s.sim.sector ?? 1) - 0.1);
});
test('one that flies straight on across its nose is hit: it is led', () => {
  for (const far of [300, 600]) {
    const s = facing();
    s.ship.flight.position.copy(s.at).add(new Vector3(0, 0, -far));
    s.until('follow');
    s.vel.set(60, 0, 0); // as fast as you fly
    s.me.flight.throttle = 1;
    s.me.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(1, 0, 0));
    s.until('wait');
    assert.ok(s.lost > 20 * s.sim.difficulty.damage, `${far} off: lost ${s.lost}`);
  }
});
test('a planet, a capital and a station stop the slug and the line: who is before it is hit, who is behind it is not', () => {
  const stops = {
    planet: (s, at) => s.sim.bodies.push({ pos: at, radius: 30, harm: 30, mu: 0 }),
    capital: (s, at) => { s.cap.flight.position.copy(at); },
    station: (s, at) => { const ball = { pos: at, radius: 30, hp: 999, hpMax: 999, alive: true, structure: { alive: true } }; s.sim.obstacleGrid.insert(ball, at, 30); },
    nothing: () => {},
  };
  for (const [what, put] of Object.entries(stops)) {
    const s = facing(), near = onLane(s, 'strafer', 100);
    if (what === 'capital') s.cap = s.sim.warpCapital(s.at.clone().add(new Vector3(2500, 0, 0)), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2), 'meridian');
    s.until('hold');
    put(s, s.lane.from.clone().addScaledVector(s.lane.dir, 250));
    s.until('wait', 1);
    const was = near.e.dmg.hull;
    s.step(4, near.hold);
    assert.ok(near.e.dmg.hull < was, `${what}: the line burns before it`);
    assert.equal(s.lost > 0, what === 'nothing', `${what}: ${s.lost} lost behind it`);
    const slug = s.events.find((e) => e.type === 'destroyerSlug'), length = slug.to.distanceTo(slug.pos);
    assert.ok(what === 'nothing' ? Math.abs(length - RAILGUN.reach) < 1 : length > 100 && length < 260, `${what}: ${length} long`);
  }
});
test('a cruiser across the lane is harmed by the slug its hull stops, and who is behind it is not', () => {
  const s = facing(), scale = s.sim.difficulty.damage, cruiser = s.sim.callCruiser('bombard', new Vector3(1, 0, 0));
  const hold = () => { // (broadside on, the middle of it on the lane)
    cruiser.flight.position.copy(s.lane.from).addScaledVector(s.lane.dir, 250);
    cruiser.flight.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), s.lane.dir);
    cruiser.flight.velocity.set(0, 0, 0);
    cruiser.stun = 9;
  };
  s.until('hold');
  const had = cruiser.dmg.hull + cruiser.dmg.shield;
  s.step(RAILGUN.hold + 0.3, hold);
  const slug = s.events.find((e) => e.type === 'destroyerSlug'), lost = had - cruiser.dmg.hull - cruiser.dmg.shield;
  assert.ok(slug.to.distanceTo(slug.pos) < 260, `it went on to ${slug.to.distanceTo(slug.pos)}`);
  assert.ok(lost > 10 * scale, `the cruiser lost ${lost}`);
  assert.equal(s.lost, 0, 'you, behind it');
});
test('its line burns on after its death, and then is gone', () => {
  const s = facing(), scale = s.sim.difficulty.damage;
  s.until('wait');
  s.ship.dmg.shield = 0; s.ship.dmg.hull = 0.01;
  s.sim.projectiles.spawn({ pos: s.ship.flight.position.clone().add(new Vector3(0, 0, 90)), vel: new Vector3(0, 0, -900), damage: 20, owner: 'player', life: 0.3, radius: 0.6, source: s.me.id });
  s.step(0.3);
  assert.equal(s.ship.alive, false);
  assert.equal(s.lane.phase, 'wait');
  s.step(3.4);
  assert.ok(s.lost >= 26 * scale, `lost ${s.lost / scale}`);
  assert.equal(s.lane.phase, null);
  assert.equal(s.sim.slugLanes.length, 0);
});
test('the slug kicks it back', () => {
  const s = facing();
  s.until('hold');
  s.step(0.85);
  assert.ok(Math.abs(s.ship.flight.velocity.dot(s.lane.dir)) < 1, 'it stands still to fire');
  s.until('wait', 0.1);
  assert.ok(s.ship.flight.velocity.dot(s.lane.dir) < -RAILGUN.kick * 0.9);
});
test('no ship of yours loses more than 27 to one shot, sitting in all of it', () => {
  for (const frame of Object.keys(SHIPS)) {
    const s = facing(frame);
    s.until('wait');
    s.step(4);
    assert.ok(s.lost > 0 && s.lost <= 27 * s.sim.difficulty.damage + 0.01, `${frame}: ${s.lost / s.sim.difficulty.damage}`);
  }
});
test('its own side\'s ships in the lane do not hold it back, and are cut in full', () => {
  const warned = (friends) => {
    const s = facing(), all = friends.map((far) => {
      const e = s.sim.spawnEnemy('strafer', s.at.clone(), new Quaternion(), 1, { side: 'hegemony' });
      e.dmg.hull = e.dmg.hullMax = 900; e.dmg.shield = e.dmg.shieldMax = 0; e.stun = 99;
      return { e, hold() { e.flight.position.copy(s.ship.flight.position).lerp(s.at, far); e.flight.velocity.set(0, 0, 0); } };
    }), hold = () => all.forEach((f) => f.hold());
    hold();
    let at = null, t = 0;
    while (s.lane.phase !== 'wait' && t < 15) { s.step(DT, hold); t += DT; if (at === null && s.lane.phase === 'follow') at = t; }
    return { at, took: all.map(({ e }) => (900 - e.dmg.hull) / s.sim.difficulty.damage) };
  };
  const alone = warned([]), { at, took } = warned([0.4, 0.7]);
  assert.equal(at, alone.at);
  for (const harm of took) assert.ok(Math.abs(harm - RAILGUN.damage) < 0.01, `${took}`);
});
test('one of your own side begins no shot down a lane you are in, or will be, and makes another meanwhile', () => {
  /** What it begins within `seconds` at a rogue `far` ahead of it, with you at `you`, going `way`. */
  const begins = (far, you, way = [0, 0, 0], seconds = 1) => {
    const sim = openSpace(arena({}, {}, 5, { ship: shipStats({ ...startingProgress(1), side: 'hegemony' }) })), home = sim.player.flight.position.clone();
    const put = (role, side) => { const e = sim.spawnEnemy(role, home.clone().setY(900), new Quaternion(), 1, { side }); e.dmg.hull = e.dmg.hullMax = 1e6; return e; };
    const ship = put('destroyerhegemony', 'hegemony'), foe = put('gunboat', 'rogue'), me = sim.player;
    foe.stun = 99; ship.attacks.rest = 0;
    for (let t = 0; t < seconds && !ship.attacks.now; t += DT) {
      for (const [e, at, vel] of [[ship, [0, 0, 0], [0, 0, 0]], [foe, [0, 0, -far], [0, 0, 0]], [me, you, way]]) { e.flight.position.copy(home).add(new Vector3(...at)); e.flight.velocity.set(...vel); }
      ship.flight.quaternion.identity();
      sim.step(DT, controls(sim));
    }
    return ship.attacks.now;
  };
  assert.equal(begins(450, [150, 0, -250]), 'railgun', 'you beside it');
  assert.equal(begins(450, [0, 0, -250]), 'missile', 'you before its mark');
  assert.equal(begins(450, [0, -8, -900]), 'missile', 'you past it');
  assert.equal(begins(450, [-200, 0, -250], [80, 0, 0]), 'missile', 'you on your way in');
  assert.equal(begins(250, [0, 0, -120], [0, 0, 0], 20), null, 'no other to make: it waits for you');
});
test('a step of it allocates next to nothing, warning or burning', () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc'), s = facing(), { ship, me, lane } = s;
  s.until('follow');
  const nobody = () => {}, io = { time: () => 0, sector: () => 1, scale: () => 1, stops: () => false, cuts: nobody, warns: nobody, fires: nobody, ships: (each) => each(me), meets: () => 0.5, hurt: nobody, against: () => true };
  for (const phase of ['follow', 'hold', 'wait', 'burn']) {
    const step = () => { lane.phase = phase; lane.t = 0.4; stepAttacks(ship, me.flight, DT, io, true); };
    for (let i = 0; i < 20000; i++) step();
    let each = Infinity;
    for (let k = 0; k < 12 && each >= 100; k++) {
      gc();
      const was = process.memoryUsage().heapUsed;
      for (let i = 0; i < 2000; i++) step();
      each = Math.min(each, (process.memoryUsage().heapUsed - was) / 2000);
    }
    assert.ok(each < 100, `${phase}: ${Math.round(each)} bytes a step`);
  }
});
