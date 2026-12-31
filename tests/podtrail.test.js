// A pod off the Crescent's seats comes off dark: its line of fire lights only once it is well clear of the whole ship (bloomarmy.js, podclear.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three';
import { armyShapes, createBloomArmyView } from '../src/render/bloomarmy.js';
import { shipGap, shipMeets } from '../src/render/podclear.js';
import { POD_LONG } from '../src/gen/shipkit/bloomarmy.js';
import { OVERHEAD } from '../src/sim/crescentabove.js';
import { POD_BIG } from '../src/sim/spacepods.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, usualAt } from './basefightkit.js';

/** The attack `sim` flown with you out of it till all eight seats' pods are gone and lit, each frame drawn; `shipNow()`: the great ship's pose and scale. */
function watch(sim, shipNow, each = () => {}) {
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const root = new Group(), view = createBloomArmyView(sim, root, { dustUp() {}, sapBurst() {} }, (ship) => ship.flight, () => (sim.baseFight.inSpace ? shipNow()?.pose : null));
  const fires = root.getObjectByName('bloom pod fire'), seats = new Map(), m = new Matrix4(), at = new Vector3(), back = new Vector3(), length = POD_LONG * POD_BIG;
  const eight = () => seats.size === 8 && [...seats.values()].every((s) => s.full !== null);
  for (let i = 0; i < 400 / DT && !eight(); i++) {
    for (const e of [...sim.enemies]) if (e.friendly) e.stun = 1e9; else if (e.role !== 'shellpod') e.alive = false;
    each(sim);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    view.sync(DT, sim.time, new Vector3());
    const ship = shipNow(), seated = sim.baseFight.landings.filter((k) => k.seat !== undefined);
    const { way, lit } = fires.geometry.attributes;
    for (let n = 0; n < fires.count; n++) {
      fires.getMatrixAt(n, m);
      if (!(lit.getX(n) > 0.001) || m.elements[0] === 0) continue;
      at.setFromMatrixPosition(m);
      const tail = back.fromBufferAttribute(way, n).length();
      const k = seated.find((l) => (l.ship ? l.ship.flight.position.distanceTo(at) < 1 : l.phase === 'lights' && sim.baseFight.overhead.seatAt(l.seat, new Vector3()).distanceTo(at) < 1));
      if (!k) continue;
      assert.ok(k.phase !== 'seated' && k.phase !== 'lights', `seat ${k.seat}: a light on it while it is still in its seat`);
      if (!ship) continue;
      const size = length * ship.scale, s = seats.get(k.seat) ?? { first: null, full: null };
      seats.set(k.seat, s);
      if (s.first === null) {
        s.first = sim.time;
        const gap = shipGap(ship.pose, ship.scale, at) - size / 2;
        assert.ok(gap >= 2 * size - 0.01, `seat ${k.seat}: lit ${gap.toFixed(0)} from the hull, ${size.toFixed(0)} long`);
        assert.ok(lit.getX(n) < 0.2, `seat ${k.seat}: it grows from nothing, not ${lit.getX(n)}`);
      }
      if (s.full === null && lit.getX(n) > 0.99) s.full = sim.time - s.first;
      if (tail > 0.01) assert.ok(shipMeets(ship.pose, ship.scale, at, back.normalize(), 0) >= tail - 0.5, `seat ${k.seat}: its trail runs into the ship`);
    }
  }
  assert.deepEqual([...seats.keys()].sort(), [0, 1, 2, 3, 4, 5, 6, 7], `every seat’s pod lit its trail: ${[...seats].map(([k, s]) => k + ':' + s.full)} of ${sim.baseFight.landings.filter((k) => k.seat !== undefined).map((k) => k.seat + k.phase)} at ${sim.time.toFixed(0)}`);
  for (const [seat, s] of seats) assert.ok(s.full > 0.35 && s.full < 0.7, `seat ${seat}: full after ${s.full} s`);
}

test('in space each of the eight comes off dark and lights two of its lengths clear of the whole ship, and its trail never runs into it', () => {
  const sim = baseSim({ by: 'bloom', size: 'assault', kind: 'space', sector: 8, base: usualAt(8) });
  let host = null;
  watch(sim, () => {
    host ??= sim.baseFight.landings.find((k) => k.ship?.brought)?.ship.brought ?? null;
    return host?.alive ? { pose: host.flight, scale: 1 } : null;
  }, () => { sim.player.flight.position.set(0, 4000, 0); if (host) host.laden.rushed = true; }); // (hurt, it lets every one go)
});

test('and so seen from the ground, as the ship hangs overhead', () => {
  const sim = baseSim({ by: 'bloom', size: 'assault', base: BASES.start, sector: 8 });
  watch(sim, () => {
    const o = sim.baseFight.overhead;
    return o.size > 0.01 ? { pose: { position: o.place, quaternion: o.quaternion }, scale: OVERHEAD.times * o.size } : null;
  });
});
