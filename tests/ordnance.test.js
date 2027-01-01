import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createOrdnance, timeToImpact } from '../src/sim/ordnance.js';

const DT = 1 / 60;
const ship = (id, pos, vel = new Vector3()) => ({ id, alive: true, flight: { position: pos, velocity: vel } });
const missile = (over = {}) => ({
  kind: 'missile', pos: new Vector3(), vel: new Vector3(0, 0, -140), damage: 45, life: 6, turnRate: 2.5, speed: 140, owner: 'player', ...over,
});

test('a homing missile turns toward its target by no more than its turn rate per step', () => {
  const o = createOrdnance(8);
  const target = ship(7, new Vector3(300, 0, -100));
  const m = o.spawn(missile({ target, targetId: 7 }));
  const max = 2.5 * DT;
  for (let i = 0; i < 20; i++) { // 20 steps turn 48°, short of the 71° the target sits off the nose
    const before = m.vel.clone();
    o.step(DT);
    const turned = before.angleTo(m.vel);
    assert.ok(turned <= max + 1e-9, `step ${i}: ${turned} > ${max}`);
    assert.ok(turned > max * 0.9, `step ${i}: barely turned (${turned})`);
    assert.ok(Math.abs(m.vel.length() - 140) < 1e-6, 'speed holds');
  }
  // Heading toward the target now, not along -z.
  const toTarget = target.flight.position.clone().sub(m.pos).normalize();
  assert.ok(m.vel.clone().normalize().dot(toTarget) > new Vector3(0, 0, -1).dot(toTarget));
});

test('a missile whose target died, or whose ship was recycled under a new id, flies straight', () => {
  const o = createOrdnance(8);
  const dead = ship(3, new Vector3(200, 0, -50));
  dead.alive = false;
  const swapped = ship(4, new Vector3(-200, 0, -50));
  const a = o.spawn(missile({ target: dead, targetId: 3 }));
  const b = o.spawn(missile({ target: swapped, targetId: 99 }));
  const c = o.spawn(missile({ target: null, targetId: -1 }));
  for (let i = 0; i < 20; i++) o.step(DT);
  for (const m of [a, b, c]) {
    assert.ok(m.vel.distanceTo(new Vector3(0, 0, -140)) < 1e-9);
    assert.equal(m.target, null, 'a lost target is dropped for good');
  }
});

test('spawning past the cap returns null and changes nothing', () => {
  const o = createOrdnance(3);
  for (let i = 0; i < 3; i++) assert.ok(o.spawn(missile()));
  assert.equal(o.spawn(missile()), null);
  assert.equal(o.activeCount, 3);
  assert.equal(o.countKind('missile'), 3);
});

test('life runs out and frees the slot', () => {
  const o = createOrdnance(2);
  const expired = [];
  o.spawn({ kind: 'flak', pos: new Vector3(), vel: new Vector3(0, 0, -260), damage: 30, blast: 30, fuse: 12, life: 0.5, owner: 'player' });
  o.spawn(missile({ life: 5 }));
  for (let i = 0; i < 36; i++) o.step(DT, (s) => expired.push(s.kind));
  assert.deepEqual(expired, ['flak']);
  assert.equal(o.activeCount, 1);
  assert.equal(o.countKind('flak'), 0);
  assert.ok(o.spawn(missile()), 'the freed slot is reused');
});

test('mines slow to a stop and count down to armed', () => {
  const o = createOrdnance(2);
  const mine = o.spawn({ kind: 'mine', pos: new Vector3(), vel: new Vector3(0, 0, 40), damage: 60, blast: 25, fuse: 18, arm: 0.5, life: 30, owner: 'player' });
  let armedSteps = 0;
  for (let i = 0; i < 60; i++) {
    o.step(DT);
    if (mine.justArmed) armedSteps++;
  }
  assert.ok(Math.abs(mine.vel.z - 20) < 0.01, `half speed after a second: ${mine.vel.z}`);
  assert.equal(mine.arm, 0);
  assert.equal(armedSteps, 1, 'justArmed marks the one step it arms on');
  for (let i = 0; i < 600; i++) o.step(DT);
  assert.ok(mine.vel.length() < 0.1);
});

test('spawn copies its vectors and resets every field', () => {
  const o = createOrdnance(1);
  const pos = new Vector3(5, 0, 0);
  const first = o.spawn(missile({ pos, target: ship(1, new Vector3()), targetId: 1, arm: 2 }));
  pos.set(9, 9, 9);
  assert.equal(first.pos.x, 5);
  o.kill(first);
  const again = o.spawn({ kind: 'flak', pos: new Vector3(), vel: new Vector3(0, 0, -1), damage: 1, life: 1, owner: 'player' });
  assert.equal(again.target, null);
  assert.equal(again.arm, 0);
  assert.equal(again.turnRate, 0);
});

test('time to impact: the distance over the closing speed, Infinity when not closing', () => {
  const at = new Vector3(0, 0, -200), still = new Vector3();
  assert.equal(timeToImpact(new Vector3(), new Vector3(0, 0, -100), at, still), 2);
  assert.equal(timeToImpact(new Vector3(), new Vector3(0, 0, -100), at, new Vector3(0, 0, -50)), 4, 'a target running away closes slower');
  assert.equal(timeToImpact(new Vector3(), new Vector3(0, 0, -100), at, new Vector3(0, 0, 100)), 1, 'one flying at it, faster');
  assert.equal(timeToImpact(new Vector3(), new Vector3(0, 0, 100), at, still), Infinity, 'flying away');
  assert.equal(timeToImpact(new Vector3(), new Vector3(100, 0, 0), at, still), Infinity, 'crossing square to the line');
  assert.equal(timeToImpact(new Vector3(), new Vector3(0, 0, -100), at, new Vector3(0, 0, -100)), Infinity, 'matched speed');
  const slant = timeToImpact(new Vector3(), new Vector3(60, 0, -80), at, still);
  assert.ok(Math.abs(slant - 2.5) < 1e-9, `only the share along the line closes: ${slant}`);
  assert.equal(timeToImpact(at, new Vector3(0, 0, -100), at, still), 0, 'already there');
});

test('homingOn lists the live missiles homing on a ship and the mines hunting it, and no others', () => {
  const pool = createOrdnance(12);
  const a = ship(1, new Vector3(0, 0, -300)), b = ship(2, new Vector3(0, 0, 300));
  const on = [pool.spawn(missile({ target: a, targetId: 1, owner: 'enemy' })), pool.spawn(missile({ target: a, targetId: 1, owner: 'enemy' }))];
  pool.spawn(missile({ target: b, targetId: 2, owner: 'enemy' })); // on someone else
  pool.spawn(missile({ target: null, owner: 'enemy' })); // flying straight
  pool.spawn(missile({ target: a, targetId: 9, owner: 'enemy' })); // its ship was recycled under a new id
  on.push(pool.spawn({ kind: 'mine', pos: new Vector3(), vel: new Vector3(), life: 5, target: a, targetId: 1, owner: 'enemy' }));
  pool.spawn({ kind: 'mine', pos: new Vector3(), vel: new Vector3(), life: 5, owner: 'enemy' }); // asleep
  const dead = pool.spawn(missile({ target: a, targetId: 1, owner: 'enemy' }));
  pool.kill(dead);
  const out = [{}];
  assert.equal(pool.homingOn(a, out), out, 'it fills the array it is given');
  assert.deepEqual(out, on, 'cleared first, then the three after it');
  assert.equal(pool.homingOn(b, []).length, 1);
});
test('a great rocket turned inside is done with its mark, whatever it does to flyers; a great missile that opens comes round', () => {
  for (const [more, keeps] of [[{ skin: 20 }, false], [{ skin: 30, air: 60 }, false], [{ skin: 55, opens: { near: 1, by: 99, faces: 2, count: 6, cone: 0.2, each: { speed: 90 } } }, true]]) {
    const ordnance = createOrdnance(), flight = { position: new Vector3(0, 0, -100), velocity: new Vector3() }, target = { id: 7, alive: true, flight };
    const s = ordnance.spawn({ kind: 'missile', owner: 'enemy', pos: new Vector3(), vel: new Vector3(0, 0, -90), life: 30, speed: 90, turnRate: 0.6, damage: 1, target, targetId: 7, ...more });
    for (let t = 0; t < 0.5; t += 1 / 60) ordnance.step(1 / 60, () => {});
    flight.position.set(60, 0, 40);
    for (let t = 0; t < 0.5; t += 1 / 60) ordnance.step(1 / 60, () => {});
    assert.equal(s.target !== null, keeps, JSON.stringify(more));
  }
});
