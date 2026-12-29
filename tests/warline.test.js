// The war round two armies (src/render/warline.js): where its smoke stands and its shells fall, against where the armies are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLEAR, COLUMNS, QUICK, SPARES, createWarLine } from '../src/render/warline.js';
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

test('thin smoke stands at the mast of a place that is fought over, in the colour of whoever holds it, and at no other', () => {
  const sim = warSim(), { armies, places, theirs, field: { at } } = sim.groundFight, line = createWarLine(sim), marks = line.columns.filter((c) => c.kind === 'marks');
  const on = () => marks.flatMap((c, i) => (c.ends === Infinity ? [i] : [])), till = (seconds) => { for (let i = 0; i < seconds / DT; i++) line.step(DT); };
  const put = (a, u) => { for (const { ship: { flight: { position: p } } } of a.driven.list) p.set(at.x(u, 0), 0, at.z(u, 0)); };
  put(armies[0], places[0].u); put(armies[1], places[4].u);
  till(20);
  assert.deepEqual(on(), []);
  put(armies[0], places[3].u - 100);
  till(1);
  assert.deepEqual(on(), [3]);
  assert.equal(marks[3].side, theirs);
  assert.ok(Math.hypot(marks[3].x - places[3].mast.x, marks[3].z - places[3].mast.z) < 10);
  const was = marks[3].born;
  places[3].side = armies[0].side; // taken: theirs is let go, and with one of theirs come for it again it is yours
  put(armies[1], places[3].u + 100);
  till(QUICK + 1);
  assert.deepEqual(on(), [3]);
  assert.ok(marks[3].side === armies[0].side && marks[3].born > was);
  // Nobody's: with both by it pale, and in the colour of who is taking it.
  put(armies[0], places[2].u); put(armies[1], places[4].u);
  till(QUICK + 8);
  assert.deepEqual(on(), []);
  put(armies[1], places[2].u);
  till(1);
  assert.deepEqual([on(), marks[2].side], [[2], null]);
  places[2].by = armies[0].side;
  till(QUICK + 1);
  assert.equal(marks[2].side, armies[0].side);
});

test('dust rises all along the haze at their end while their next wave gathers, one bank after another, and is gone after', () => {
  const sim = warSim({ forces: null }), war = sim.groundFight, line = createWarLine(sim), dust = line.columns.filter((c) => c.kind === 'dust'), on = () => dust.filter((c) => c.ends === Infinity);
  let breath = false;
  Object.defineProperty(war.armies[1].forces.waves, 'breath', { get: () => breath });
  for (let i = 0; i < 20 / DT; i++) line.step(DT);
  assert.equal(on().length, 0);
  breath = true;
  for (let i = 0; i < 2 / DT; i++) line.step(DT);
  assert.ok(on().length > 0 && on().length < dust.length, `${on().length}`);
  for (let i = 0; i < 10 / DT; i++) line.step(DT);
  assert.equal(on().length, dust.length);
  for (const c of on()) assert.ok(c.u > 1230 && c.high < 70, 'low, at their end');
  assert.ok(Math.max(...on().map((c) => c.v)) - Math.min(...on().map((c) => c.v)) > 250, 'a line of it');
  breath = false;
  for (let i = 0; i < 10 / DT; i++) line.step(DT);
  assert.equal(on().length, 0);
});
