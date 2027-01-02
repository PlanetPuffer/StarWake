// What a dropship lands at Cairn: smaller, more of them, as strong in all as the three they stand for (sim/smallforce.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DROPSHIPS, placesIn } from '../src/gen/shipkit/dropships.js';
import { LANDS, SMALLER, THINNER, landedOf, landingOf, shareOf, sharedOf } from '../src/sim/smallforce.js';
import { LANDINGS } from '../src/gen/baseplan.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { DT, controls } from './simkit.js';
import { baseSim } from './basefightkit.js';
import { outlineOf, overlap } from './vehiclekit.js';

const SQUADS = [['tank', 'tank', 'siegegun'], ['tank', 'tank', 'flaktank'], ['shield', 'siegegun'], ['shield', 'flaktank']];
const harm = (g) => (g?.damage ? (g.damage * (g.burst ?? 1)) / (g.every ?? 1) : 0);
const totals = (list) => list.reduce(([h, d, l], st) => [h + st.hull, d + harm(st), l + harm(st.light)], [0, 0, 0]);

test('a landing has the hull and does the harm a second of those it stands for, and none fires oftener', () => {
  for (const few of SQUADS) {
    const kinds = landingOf(few), now = kinds.map((k) => sharedOf(VEHICLES[k], shareOf(few, k)));
    assert.equal(kinds.length, few[0] === 'shield' ? 5 : LANDS);
    totals(now).forEach((n, i) => assert.ok(Math.abs(n - totals(few.map((k) => VEHICLES[k]))[i]) < 1e-9, `${few} ${i}: ${n}`));
    now.forEach((st, i) => assert.ok(!((st.every ?? 1) < (VEHICLES[kinds[i]].every ?? 1)) && !(st.damage > VEHICLES[kinds[i]].damage)));
  }
});

test('what lands has less hull than its share, being missed the more, and all of its guns; a shield vehicle, which comes alone, is whole', () => {
  for (const few of SQUADS) for (const kind of new Set(few)) {
    const share = shareOf(few, kind), { hull, ...rest } = landedOf(VEHICLES[kind], share), { hull: whole, ...same } = sharedOf(VEHICLES[kind], share);
    assert.equal(hull, kind === 'shield' ? VEHICLES.shield.hull : whole * THINNER);
    assert.deepEqual(rest, same);
  }
});

for (const side of ['hegemony', 'compact']) test(`they stand in the ${side}'s hold clear of each other and of its walls`, () => {
  const { wide, way } = DROPSHIPS[side].hold, back = { hegemony: 25, compact: 11 }[side]; // (where its floor ends, aft: the jaws' hull, the raft's edge)
  for (const few of SQUADS) {
    const kinds = landingOf(few), spots = placesIn(side, kinds.length), plots = kinds.map((k, i) => outlineOf(`${side} ${k}`, 1).map(([x, z]) => [spots[i][0] + x * SMALLER, spots[i][2] + z * SMALLER]));
    plots.forEach((a, i) => {
      for (const [x] of a) assert.ok(Math.abs(x) < wide / 2 - 0.3, `${few} ${i} at ${x} of ${wide / 2}`);
      for (let j = 0; j < i; j++) assert.equal(overlap(a, plots[j]), 0, `${few}: ${j} and ${i}`);
      assert.ok(Math.min(...a.map(([, z]) => z)) > way[0][2] && Math.max(...a.map(([, z]) => z)) <= back, `${few}: ${i} over an end of the floor`);
    });
    const fore = plots.map((a) => Math.min(...a.map(([, z]) => z)));
    if (few[0] === 'shield') assert.ok(fore.slice(1).every((z) => z > fore[0] + 3), `the shield vehicle, first out, stands nearest the ramp: ${fore}`);
  }
});

test('whatever a vehicle at Cairn fires, its flash and its sparks are drawn as much smaller as it is, and what your guns fire is not', () => {
  const sim = baseSim({ quiet: true }), kinds = new Set(), ofVehicle = (id) => sim.enemies.find((e) => e.id === id)?.role === 'vehicle';
  const look = (s, what) => { if (!ofVehicle(s.source)) return; kinds.add(what); assert.equal(s.drawn, SMALLER, what); };
  sim.invincible = true;
  LANDINGS.forEach((at) => sim.baseFight.driven.setDown(at.id, at));
  for (let i = 0; i < 60 / DT; i++) {
    const v = sim.baseFight.vehicles.find((o) => o.kind === 'flaktank' && o.ship.alive); // (you hang beside a flak tank, for it to have somebody)
    if (v) {
      const { position, velocity } = sim.player.flight;
      position.copy(v.ship.flight.position);
      position.y += 90;
      position.z += 160;
      velocity.set(0, 0, 0);
    }
    sim.step(DT, controls(sim));
    sim.projectiles.forEachActive((s) => look(s, 'bolt'));
    sim.ordnance.forEachActive((s) => look(s, s.kind));
    for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.id !== undefined) assert.equal(ev.drawn ?? 1, ofVehicle(ev.id) ? SMALLER : 1, `${ev.type} of ${ev.id}`);
  }
  assert.ok(kinds.has('bolt') && kinds.has('shell') && kinds.has('flak'), [...kinds].join());
});
