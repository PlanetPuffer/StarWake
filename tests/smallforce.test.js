// What a dropship lands at Cairn: smaller, more of them, as strong in all as the three they stand for (sim/smallforce.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DROPSHIPS, placesIn } from '../src/gen/shipkit/dropships.js';
import { LANDS, SMALLER, THINNER, landedOf, landingOf, partOf, shareOf, sharedOf } from '../src/sim/smallforce.js';
import { LANDINGS } from '../src/gen/baseplan.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { DT, arena, controls } from './simkit.js';
import { BASES, baseSim, baseWith } from './basefightkit.js';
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

test('a whole landing shot down gives the score, the combo and the chance of pickups of the three it stands for', () => {
  const sim = baseSim({ base: baseWith({}, { free: false }) }), fight = sim.baseFight, events = [];
  const step = () => { sim.player.flight.position.set(0, 840, 0); sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); };
  const landed = () => fight.landings.find((k) => k.squad && !k.squad.some((v) => v.walker));
  for (let i = 0; i < 300 / DT && !landed(); i++) step();
  const k = landed(), squad = k.squad, clear = () => squad.every((v) => v.ship.flight.position.distanceTo(k.ship.flight.position) > 30);
  for (let i = 0; i < 60 / DT && !clear(); i++) step(); // (a shot at one still aboard is its dropship's)
  assert.ok(clear() && squad.every((v) => v.ship.alive), 'all seven are out');
  const before = sim.kills, paid = [];
  assert.equal(squad.length, LANDS);
  sim.comboTimer = 0;
  for (const v of squad) { // one at a time, each inside the window of the last
    sim.projectiles.spawn({ pos: v.ship.flight.position.clone().setY(v.ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, owner: 'player', life: 1, radius: 2 });
    events.length = 0;
    for (let i = 0; i < 0.5 / DT && v.ship.alive; i++) step();
    paid.push(...events.filter((e) => e.type === 'kill' && e.by === 'player' && e.role === 'vehicle'));
  }
  // three of full size, shot in a row: 300 × (1 + 2 + 3), a combo of 3, and three kills' rolls for a pickup
  const score = paid.reduce((n, e) => n + e.points, 0);
  assert.equal(sim.kills - before, LANDS, 'the count shown is of whole vehicles');
  assert.ok(Math.abs(score - 1800) <= 36, `score ${score}`);
  assert.equal(sim.combo, 3);
  const rolls = squad.reduce((n, v) => n + partOf(v.ship), 0);
  assert.ok(Math.abs(rolls - 3) < 1e-9, `rolls for ${rolls}`);
});

/** A dart that is `share` of one, killed by your bolt this step, boost held from half full: `{ drops, boost }`, what it left and what is in the tank after. */
function shareKill(sim, share) {
  const f = sim.player.flight, dir = forwardOf(f.quaternion, new Vector3()), e = sim.spawnEnemy('dart', f.position.clone().addScaledVector(dir, 80));
  Object.assign(e, { stun: 100, landedShare: share });
  e.flight.velocity.set(0, 0, 0);
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(dir, -4), vel: dir.clone().multiplyScalar(300), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  f.boost = sim.player.params.boostMax / 2;
  sim.step(DT, controls(sim, { boost: true }));
  assert.equal(e.alive, false);
  const left = sim.pickups.filter((p) => p.alive && (p.kind === 'hull' || p.kind === 'credits'));
  for (const p of left) p.alive = false;
  return { drops: left.length, boost: f.boost };
}

test('a kill of a share of one has that share of the chance of a pickup, and refunds that share of Slipstream', () => {
  const drops = (share) => { const sim = arena(); let n = 0; for (let i = 0; i < 600; i++) n += shareKill(sim, share).drops; return n; };
  const share = 3 / LANDS, whole = drops(1), part = drops(share);
  assert.ok(whole > 100, `${whole} of 600`);
  assert.ok(Math.abs(part / whole - share) < 0.1, `${part} against ${whole}`);
  const refund = (of) => { const sim = arena(); sim.ship = { ...sim.ship, slipstream: 0.2 }; return { got: shareKill(sim, of).boost, max: sim.player.params.boostMax }; };
  const one = refund(1), some = refund(share);
  assert.ok(Math.abs(one.got - some.got - 0.2 * (1 - share) * one.max) < 1e-9, `${one.got} and ${some.got}`);
});

test('a gun of your base is worth as much less on one of many as its hull is thinner, a siege mortar\'s shell, which reaches most of them, under half of that; one you have marked is had as it is', () => {
  const sim = baseSim({ base: BASES.full, size: 'assault', seed: 101, sector: 8 }), { baseFight: fight } = sim;
  for (let t = 0; t < 120 && !fight.vehicles.some((v) => v.kind === 'tank'); t += DT) sim.step(DT, controls(sim));
  const { ship } = fight.vehicles.find((v) => v.kind === 'tank'), gun = (role) => sim.enemies.concat(sim.wing, sim.standing).find((e) => e.role === role), by = (role) => fight.takes(ship, gun(role).id), all = () => ['fieldgun', 'mortar'].map(by);
  ship.spottedAt = undefined;
  const many = all(), { landedShare } = ship;
  ship.spottedAt = sim.time;
  const marked = all();
  ship.landedShare = undefined;
  assert.deepEqual(marked, all());
  ship.spottedAt = undefined;
  const one = all();
  ship.landedShare = landedShare;
  const mortar = gun('mortar');
  mortar.alive = false;
  for (let t = 0; t < 1; t += DT) sim.step(DT, controls(sim));
  ship.spottedAt = undefined;
  assert.ok(gun('mortar') !== mortar && fight.takes(ship, mortar.id) === many[1], 'its last shell, in the air when it is destroyed');
  assert.ok(Math.abs(many[0] / one[0] - THINNER) < 1e-9 && many[1] / one[1] < THINNER / 2, `${many} of ${one}`);
});
