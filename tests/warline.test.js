// The war round two armies (src/render/warline.js): where its smoke stands and its shells fall, against where the armies are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLEAR, COLUMNS, SPARES, createWarLine } from '../src/render/warline.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const middle = ({ armies: [a, b] }) => (a.fore + 1200 - b.fore) / 2;

test('smoke stands on the front from the first moment, in pits where nobody drives, and goes with it when it moves', () => {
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
    assert.ok(war.field.pits.some((p) => p.u === c.u && p.v === c.v));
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

test('a barrage walks along the front and a store goes up now and then, without you', () => {
  const sim = warSim({ seed: 3 }), line = createWarLine(sim), { at } = sim.groundFight.field, falls = [];
  for (let i = 0; i < 120 / DT; i++) { line.step(DT); falls.push(...line.struck); }
  assert.ok(falls.filter((s) => s.size > 3).length >= 2, 'stores');
  // A walk: eight shells on end, each a stride further the same way across the strip than the one before.
  const near = falls.filter((s) => s.size < 3), across = near.map((s) => at.v(s.x, s.z));
  const walks = near.some((_, i) => i + 40 < near.length && [-1, 1].some((way) => {
    let v = across[i], steps = 0;
    for (let j = i + 1; j < i + 40; j++) { const d = (across[j] - v) * way; if (d > 12.9 && d < 20.1) { v = across[j]; steps++; } }
    return steps >= 7;
  }));
  assert.ok(walks);
});

test('smoke stands at each post whose guns are broken, and none that stands is ever moved', () => {
  const sim = warSim({ role: 'attack' }), line = createWarLine(sim), { places, field: { at } } = sim.groundFight, on = () => line.columns.filter((c) => c.kind === 'posts' && c.ends === Infinity).map((c) => [c.u, c.v]);
  assert.equal(on().length, 0);
  let were = [];
  for (const p of places) for (const e of [p.gun, p.bunker]) if (e) {
    e.alive = false;
    line.step(DT);
    assert.deepEqual(on().filter(([u]) => were.some((w) => w[0] === u)), were);
    were = on();
  }
  assert.equal(were.length, places.filter((p) => p.gun || p.bunker).length);
  for (const [u] of were) assert.ok(places.some((p) => Math.abs(at.u(p.mast.x, p.mast.z) - u) < 40));
});
