// The railgun of the Hegemony's destroyer (docs/superpowers/specs/2026-12-31-destroyers-design.md §5, H1): its warning, its slug, its burning line and the turns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { RAILGUN } from '../src/sim/hegemonyattacks.js';
import { MUZZLES } from '../src/gen/shipkit/destroyers.js';
import { TURN_GAP, restOf } from '../src/sim/destroyer.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const WARNING = RAILGUN.follow + RAILGUN.hold;
/** One in open space 450 ahead of you, its nose on you; `step(seconds, each)` holds you still and alive, `lost` what you lost in it. */
function facing() {
  const sim = openSpace(arena()), me = sim.player, at = me.flight.position.clone();
  sim.invincible = false;
  const call = (off) => sim.spawnEnemy('destroyerhegemony', at.clone().add(new Vector3(...off)), new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(...off).negate().normalize()), { side: 'hegemony' });
  const ship = call([0, 0, -450]);
  ship.small.left.fill(Infinity);
  const s = { sim, ship, me, at, call, lane: ship.attacks.lane, lost: 0, events: [],
    step(seconds, each = () => {}) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        me.flight.position.copy(at); me.flight.velocity.set(0, 0, 0);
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
  s.step(24, () => { for (const e of s.events.splice(0)) if (e.type === 'destroyerRail') warns.push([e.id, s.sim.time]); });
  assert.ok(warns.length >= 3, `${warns.length}`);
  assert.notEqual(warns[0][0], warns[1][0]);
  const whole = WARNING + RAILGUN.wait + RAILGUN.burn;
  for (let i = 1; i < warns.length; i++) assert.ok(warns[i][1] - warns[i - 1][1] >= whole + TURN_GAP - 0.1);
  const own = warns.filter(([id]) => id === s.ship.id);
  assert.ok(own[1][1] - own[0][1] >= whole + restOf(s.sim.sector ?? 1) - 0.1);
});
