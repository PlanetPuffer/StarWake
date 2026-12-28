// The war round two armies (src/render/warline.js): where its smoke stands and its shells fall, against where the armies are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANES } from '../src/gen/battlefield.js';
import { CLEAR, COLUMNS, SPARES, createWarLine } from '../src/render/warline.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const middle = ({ armies: [a, b] }) => (a.fore + 1200 - b.fore) / 2;

test('smoke stands on the front from the first moment, off every lane, and goes with it when it moves', () => {
  const sim = warSim(), war = sim.groundFight, line = createWarLine(sim), on = () => line.columns.filter((c) => c.kind === 'front' && c.ends === Infinity);
  assert.equal(line.columns.length, COLUMNS);
  assert.ok(on().length >= 4 && Math.abs(line.front - middle(war)) < 1);
  for (const { fore } of war.armies) assert.ok(Number.isFinite(fore));
  const was = line.front;
  war.armies[0].fore += 400; // (they have broken through, and theirs gives way)
  war.armies[1].fore -= 400;
  for (let i = 0; i < 90 / DT; i++) line.step(DT);
  assert.ok(line.front > was + 300);
  assert.ok(on().length >= 4);
  for (const c of on()) {
    assert.ok(Math.abs(c.u - line.front) < 80, `${c.u.toFixed(0)} against ${line.front.toFixed(0)}`);
    assert.ok(LANES.every((l) => Math.abs(c.v - l) > 23));
  }
});

test('shells come in salvos at the heavy places, never near you, never on a vehicle', () => {
  const sim = warSim(), line = createWarLine(sim), falls = [], p = sim.player.flight.position;
  const h = line.heavy[0], { at } = sim.groundFight.field, x = at.x(h.u, h.v), z = at.z(h.u, h.v);
  sim.invincible = true;
  for (let i = 0; i < 120 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (i < 20 / DT) p.set(x, sim.terrain.surfaceAt(x, z) + 10, z); // (you, right where they fall)
    line.step(DT);
    for (const s of line.struck) {
      falls.push(s);
      assert.ok(p.distanceTo(s) >= CLEAR);
      for (const a of sim.groundFight.armies) for (const { ship } of a.driven.list) if (ship.alive) assert.ok(Math.hypot(ship.flight.position.x - s.x, ship.flight.position.z - s.z) >= SPARES);
    }
  }
  assert.ok(falls.length > 60, `${falls.length} in two minutes`);
  const near = falls.filter((s) => Math.abs(at.u(s.x, s.z) - line.front) < 160).length;
  assert.ok(near > falls.length * 0.6, 'where the armies are');
  const gaps = falls.slice(1).map((s, i) => s.at - falls[i].at);
  assert.ok(gaps.some((g) => g > 1) && gaps.filter((g) => g < 0.75).length > gaps.length / 2);
});
