// The prison barge's riot line (sim/bargeriot.js): out of her hatch and clear of her, how many, their plates, how it breaks up, and that
// it can be passed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNIT } from '../src/gen/warships/bargelayout.js';
import { MAX_ENEMIES } from '../src/sim/world.js';
import { clearLine } from '../src/sim/bargebeam.js';
import { PLATE, RIOT, plateStands, plateTakes } from '../src/sim/bargeriot.js';
import { V, forMate, meet, on, said, shoot } from './bargelinekit.js';

const AT = V(620, 60, -420);
const line = (m) => m.ai.line.ships.filter((s) => s.alive);
const stands = (m) => on(m, 25, () => m.ai.line.mode === 'stands');

test('six or seven of them in a plain sector, never past the most ships in a fight', () => {
  const sizes = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const m = meet(AT, { wants: ['line'], seed });
    assert.ok(stands(m), 'it comes');
    const n = m.ai.line.ships.length;
    assert.ok(n >= RIOT.least && n <= 7);
    assert.ok(m.sim.enemies.filter((e) => e.alive && !e.mount).length <= MAX_ENEMIES);
    sizes.add(n);
  }
  assert.ok(sizes.size > 1, `${[...sizes]}: not the same every time`);
});

test('eight or nine now and then from sector 8, where the field has room for them', () => {
  const sizes = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
    const m = meet(AT, { wants: ['line'], seed, sector: 8, wing: 3 });
    assert.ok(on(m, 25, () => said(m, 'riot').length > 0));
    return m.ai.line.size;
  });
  assert.ok(sizes.every((n) => n >= RIOT.least && n <= 9) && sizes.some((n) => n > 7), `${sizes}`);
});

test('their places in the field are kept from when the hatch opens: whatever else comes finds no room past the most there may be', () => {
  let more = 0;
  for (const seed of [1, 2, 3, 4]) {
    const m = meet(AT, { wants: ['line'], seed }), { sim } = m;
    assert.ok(on(m, 25, () => m.ai.line.mode === 'stands', { each: () => { if (said(m, 'riot').length) more += sim.spawnGroup('dart', V(0, 900, 0), 1, undefined, undefined, { fenced: true }).length; } }));
    const flying = sim.enemies.filter((e) => e.alive && !e.mount).length;
    assert.ok(flying <= MAX_ENEMIES, `${flying} in all`);
    assert.equal(m.ai.line.ships.length, m.ai.line.size, 'and all of hers came');
  }
  assert.ok(more > 0, 'what room her line left was taken');
});

test('three down while the last are still in the yard: all come out, then it breaks up', () => {
  const m = meet(AT, { wants: ['line'] });
  assert.ok(on(m, 25, () => line(m).filter((s) => !s.mount).length >= 3 && line(m).some((s) => s.mount)));
  for (const s of line(m).filter((s) => !s.mount).slice(0, 3)) shoot(m, s.flight.position.clone().add(V(0, 40, 0)), s.flight.position, s.flight.velocity, 4000);
  assert.ok(on(m, 1, () => m.ai.line.ships.filter((s) => !s.alive).length >= 3), 'three down');
  assert.ok(line(m).some((s) => s.mount), 'with some in the yard');
  assert.ok(on(m, 6, () => said(m, 'breaks').length > 0));
  assert.equal(m.ai.line.mode, 'rest');
  assert.ok(line(m).length > 0 && line(m).every((s) => !s.riot && !s.mount));
});

test('none is called out at one with a fire close by', () => {
  const m = meet(AT, { wants: ['line'], stage: 3 }), { fuel } = m.ai;
  m.ai.waves.wait = 0.2;
  const fire = { o: { active: true, serial: 0, pos: V(), vel: V() }, serial: 0, from: V(), to: V(), pos: V(), t: 2, wide: 40, beat: 1e9, goes: Infinity };
  on(m, 3, () => false, { each: () => { const { position } = m.sim.player.flight; fire.t = 3; for (const p of [fire.from, fire.to, fire.pos]) p.copy(position); if (!fuel.out.length) fuel.out.push(fire); } });
  assert.equal(said(m, 'riot').length, 0);
  fuel.out.length = 0;
  assert.ok(on(m, 3, () => said(m, 'riot').length > 0), 'and is, once it is out');
});

test('whoever it comes at falls: it turns on you', () => {
  const m = meet(V(-620, 60, -420), { wants: ['line'], wing: 1 }), { mate, keeps } = forMate(m, 'line', AT);
  assert.ok(on(m, 25, () => m.ai.line.mode === 'stands', { each: keeps }));
  assert.equal(m.ai.line.who, mate);
  mate.alive = false;
  m.at = null;
  const off = () => m.ai.line.way.angleTo(m.sim.player.flight.position.clone().sub(m.ai.line.at)), was = off();
  assert.ok(on(m, 8, () => off() < was - 0.5), `${was} to ${off()}`); // (it goes out from her first, if she is between them)
  assert.equal(m.ai.line.who, m.sim.player);
});

test('what burns on one goes round its plate', () => {
  const m = meet(AT, { wants: ['line'] });
  stands(m);
  assert.ok(on(m, 15, () => m.ai.line.way.angleTo(m.sim.player.flight.position.clone().sub(m.ai.line.at)) < 0.2), 'its plates toward you');
  const [s] = line(m), { plate } = s.riot, had = s.dmg.hull + s.dmg.shield;
  s.burn = { dps: 5, left: 0.5, puff: 1, kind: null };
  on(m, 0.6);
  assert.ok(s.dmg.hull + s.dmg.shield < had);
  assert.equal(s.riot.plate, plate);
});

test('they come out of the hatch and never through anything of hers', () => {
  const m = meet(AT, { wants: ['line'] }), was = new Map();
  let first = null;
  assert.ok(on(m, 25, () => m.ai.line.mode === 'stands', { each: () => {
    for (const s of line(m)) {
      const p = s.flight.position.clone(), from = was.get(s.id);
      if (from && !(s.mount?.shut)) assert.ok(clearLine(m.boss, from, p, 0), `${p.clone().sub(m.boss.flight.position).toArray().map(Math.round)}`);
      first ??= p.clone().sub(m.boss.flight.position);
      was.set(s.id, p);
    }
  } }));
  assert.ok(first.z > 38 * UNIT && first.z < 44 * UNIT && Math.abs(first.x) < 11.4 * UNIT, 'the first is seen in the hatch');
});

for (const [where, at] of [['her other flank', V(-88.6, -5.7, 8.6)], ['close under her', V(-8.6, -60, 5.7)], ['past her bow, low on the other side', V(-61.4, -37.1, -74.3)], ['her stern, low', V(-17.1, -34.3, 117.1)]]) {
  test(`with her between you and it (at ${where}), the line goes round her, through nothing of hers, and is on you before it breaks up`, (t) => {
    for (const seed of [1, 2]) {
      const m = meet(V(620, 120, 60), { wants: ['line'], seed }), was = new Map();
      assert.ok(stands(m));
      m.sim.player.flight.position.copy(at).multiplyScalar(UNIT).applyQuaternion(m.boss.flight.quaternion).add(m.boss.flight.position); // and there you stay, while she goes on
      m.at = null;
      m.ai.waves.wait = 1e9;
      const from = m.sim.time, size = m.ai.line.ships.length;
      assert.ok(on(m, 40, () => m.ai.line.at.distanceTo(m.sim.player.flight.position) < RIOT.fires * 0.7 && clearLine(m.boss, m.ai.line.at, m.sim.player.flight.position, 0) || m.ai.line.mode !== 'stands', { each: () => {
        for (const s of line(m)) {
          const p = s.flight.position.clone().sub(m.boss.flight.position), last = was.get(s.id);
          if (last) assert.ok(clearLine(m.boss, last.clone().add(m.boss.flight.position), p.clone().add(m.boss.flight.position), 0), `${p.toArray().map(Math.round)}`);
          was.set(s.id, p);
        }
      } }));
      t.diagnostic(`seed ${seed}: ${(m.sim.time - from).toFixed(0)} s, ${line(m).length} of ${size}, ${m.ai.line.at.distanceTo(m.sim.player.flight.position).toFixed(0)} off`);
      assert.equal(m.ai.line.mode, 'stands', 'it broke up on its way');
      assert.equal(line(m).length, size, 'some were lost on her');
    }
  });
}

test('they stand side by side, nose to you, and come on', () => {
  const m = meet(AT, { wants: ['line'] });
  assert.ok(stands(m));
  on(m, 2.5);
  const { way, at } = m.ai.line, was = at.clone();
  for (const s of line(m)) {
    assert.ok(Math.abs(s.flight.position.clone().sub(at).dot(way)) < 26, 'abreast');
    assert.ok(V(0, 0, -1).applyQuaternion(s.flight.quaternion).angleTo(way) < 0.5, 'their noses to you');
  }
  on(m, 2);
  assert.ok(m.ai.line.at.distanceTo(was) > 40, 'it comes on');
});

test('a plate slows a shot from ahead, takes none from behind or above, and breaks; the ship is never untouchable', () => {
  const m = meet(AT, { wants: ['line'] });
  stands(m);
  const [s] = line(m), nose = V(0, 0, -1).applyQuaternion(s.flight.quaternion), full = s.riot.plate;
  assert.ok(plateTakes(s, 10, nose.clone().multiplyScalar(-500)) > 0, 'some goes through');
  assert.ok(s.riot.plate < full);
  assert.equal(plateTakes(s, 10, nose.clone().multiplyScalar(500)), 10, 'from behind');
  assert.equal(plateTakes(s, 10, V(0, -500, 0).applyQuaternion(s.flight.quaternion)), 10, 'from above');
  const through = plateTakes(s, 1000, nose.clone().multiplyScalar(-500));
  assert.ok(through >= 1000 - PLATE.hull * m.sim.difficulty.hull, 'a heavy shot breaks it and goes on');
  assert.ok(!plateStands(s));
});

for (const [name, off] of [['from the front', (s) => V(0, 0, -1).applyQuaternion(s.flight.quaternion).multiplyScalar(90)], ['from above', () => V(0, 60, 0)]]) test(`one is shot down ${name}, by bolts that fly`, () => {
  const m = meet(AT, { wants: ['line'] });
  stands(m);
  on(m, 1);
  const s = line(m)[0];
  let n = 0;
  assert.ok(on(m, 5, () => !s.alive, { each: () => { if (n++ % 6 === 0) shoot(m, s.flight.position.clone().add(off(s)), s.flight.position, s.flight.velocity, 40); } }), `${s.dmg.hull} of ${s.dmg.hullMax} left, plate ${s.riot?.plate}`);
});

test('two down and it stands; three down and it breaks up, its plates let go, and those left fight on as rogues do', () => {
  const m = meet(AT, { wants: ['line'] });
  stands(m);
  const ships = [...m.ai.line.ships];
  const kill = (s) => { let n = 0; assert.ok(on(m, 4, () => !s.alive, { each: () => { if (n++ % 6 === 0) shoot(m, s.flight.position.clone().add(V(0, 60, 0)), s.flight.position, s.flight.velocity, 4000); } })); };
  kill(ships[0]); kill(ships[1]);
  assert.equal(m.ai.line.mode, 'stands');
  kill(ships[2]);
  on(m, 0.2);
  assert.equal(said(m, 'breaks').length, 1);
  assert.equal(m.ai.line.mode, 'rest');
  const left = ships.filter((s) => s.alive), was = left.map((s) => s.flight.position.clone());
  assert.ok(left.length >= 3 && left.every((s) => !s.riot && s.side === m.boss.side));
  assert.ok(m.ai.line.dropped.length > 0, 'plates let go');
  on(m, 3);
  assert.equal(m.ai.line.dropped.length, 0, 'and gone');
  assert.ok(left.every((s, i) => !s.alive || s.flight.position.distanceTo(was[i]) > 30), 'they fly');
});

test('it can be passed: one who goes round it is behind it before it has turned', () => {
  const m = meet(AT, { wants: ['line'] });
  stands(m);
  on(m, 2);
  m.at = null;
  const f = m.sim.player.flight, { way } = m.ai.line, start = m.ai.line.at.clone().addScaledVector(way, 220);
  f.position.copy(start);
  const side = way.clone().cross(V(0, 1, 0)).normalize();
  let behind = false;
  on(m, 7, () => (behind ||= f.position.clone().sub(m.ai.line.at).dot(m.ai.line.way) < 0), { each: (t) => f.position.copy(start).addScaledVector(side, Math.min(190, 110 * t)).addScaledVector(way, -110 * Math.max(0, t - 1.7)) });
  assert.ok(behind);
});
