// The fights on the Breaking Shore (src/sim/yards.js, src/sim/shorewaves.js): the yards are its targets, their guns, how one ends, and how
// the rogues come: seen coming, the last of them for whoever is over the sea.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MOUNT, planShore } from '../src/gen/shore.js';
import { createRng } from '../src/core/rng.js';
import { dealGuns, gunsOf } from '../src/sim/yards.js';
import { hidden } from '../src/sim/greatguide.js';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';

const shoreSim = (seed, number = 8, more = {}) => surfaceSim({ biome: 'shore', seed, number, ...more });
const fly = (sim, seconds, each = () => {}) => { const told = []; for (let i = 0; i < seconds / DT; i++) { sim.player.dmg.hull = sim.player.dmg.hullMax; sim.step(DT, controls(sim, { throttle: 0 })); const events = sim.drainEvents(); told.push(...events); each(events); } return told; };
/** One overwhelming shot of yours, from straight above. */
const fell = (sim, e) => { sim.projectiles.spawn({ pos: e.flight.position.clone().setY(e.flight.position.y + e.radius + 5), vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 }); for (let i = 0; i < 4 && e.alive; i++) sim.step(DT, controls(sim)); assert.ok(!e.alive, `${e.role} still stands`); };

test('its yards are its targets: a reactor each, guns of one navy on the hull’s back, and nothing of an ordinary ground', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const sim = shoreSim(seed), { shore } = sim.terrain.plan, { list } = sim.yards;
    assert.equal(sim.objective.total, shore.yards.length);
    assert.deepEqual(sim.enemies.filter((e) => e.objective).map((e) => e.role), list.map(() => 'reactor'));
    assert.deepEqual([sim.sites.length, sim.structures.length, sim.convoy ?? null, sim.airfield, sim.hazards, sim.props.length], [0, 0, null, null, null, 0]);
    assert.equal(sim.enemies.filter((e) => e.grounded).length, list.reduce((n, y) => n + 1 + y.guns.length, 0));
    for (const { plan, guns } of list) {
      assert.ok(guns.length >= 2 && guns[0].role === 'flak');
      guns.forEach((g, k) => {
        const { x, y, z } = g.flight.position, [sx, sy, sz] = plan.seats[k].pos;
        assert.ok(Math.hypot(x - sx, z - sz) < 1 && y > sy + MOUNT);
        const from = g.flight.position.clone().setY(y + g.radius);
        for (const way of [[0, 300, 0], [260, 200, 0], [-260, 200, 0], [0, 90, 260], [0, 90, -260]]) assert.ok(!g.field.hides(from, from.clone().add({ x: way[0], y: way[1], z: way[2] })), `seed ${seed}: gun ${k} is shut in toward ${way}`);
      });
    }
    assert.equal(new Set(shore.yards.map((y) => y.navy)).size, 2, 'guns of both navies');
  }
});

test('more guns with the sectors, four to a yard at most, only those that stand by then', () => {
  for (const yards of [2, 3]) for (const sector of [5, 8, 12, 20]) {
    const dealt = dealGuns(yards, sector, createRng(sector).fork('t'));
    assert.equal(dealt.flat().length, gunsOf(sector, yards));
    assert.ok(dealt.every((d) => d.length <= 4 && d.length >= 2 && d[0] === 'flak'));
    assert.ok(!dealt.flat().includes('flakbattery') || sector >= 7);
  }
});

test('each reactor can be shot from inland, from both sides and from over the sea', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const sim = shoreSim(seed, 5);
    for (const { e, plan } of sim.yards.list) {
      const at = e.flight.position.clone().setY(e.flight.position.y + 6);
      for (const [name, mid] of [['inland', Math.PI], ['one side', Math.PI / 2], ['the other', -Math.PI / 2]]) { // from there, or a little to either hand
        const open = [-0.6, -0.3, 0, 0.3, 0.6].filter((a) => !hidden(sim.obstacleGrid, at, at.clone().add({ x: 260 * Math.cos(mid + a), y: 70, z: 260 * Math.sin(mid + a) })));
        assert.ok(open.length >= 2, `seed ${seed}: the yard at ${plan.at.map(Math.round)} is open from ${name} at ${open}`);
      }
      assert.ok(!hidden(sim.obstacleGrid, at, at.clone().add({ x: 260, y: 330, z: 0 })), `seed ${seed}: hidden from over the sea`);
    }
  }
});

test('a reactor broken ends its yard: its guns go dead one after another and pay nothing, the others fight on', () => {
  const sim = shoreSim(3), [yard, ...rest] = sim.yards.list, score = sim.score;
  sim.player.flight.position.y += 400;
  fell(sim, yard.e);
  const told = fly(sim, 4);
  assert.equal(told.filter((e) => e.type === 'yardDown').length, 1);
  assert.ok(yard.guns.every((g) => !g.alive) && rest.every((y) => y.e.alive && y.guns.every((g) => g.alive)));
  const times = yard.seats.filter(Number.isFinite);
  assert.equal(new Set(times).size, yard.guns.length, 'not all at once');
  assert.equal(sim.objective.left, sim.objective.total - 1);
  assert.ok(sim.score - score <= 600 * 4, 'only the reactor pays');
  for (const { e } of rest) fell(sim, e);
  fly(sim, 0.1);
  assert.ok(sim.objective.done && sim.objective.bonus > 0, 'any order, and it ends as other surfaces do');
});

test('its guns go for you or a wingman, never for one a hull hides', () => {
  const sim = shoreSim(5, 8, { wing: true }), { list } = sim.yards, g = list[0].guns[0], p = g.flight.position;
  const put = (s, x, y, z) => { s.flight.position.set(p.x + x, p.y + y, p.z + z); s.flight.velocity.set(0, 0, 0); };
  assert.ok(sim.wing.length > 0);
  const step = (you, mate) => { for (let i = 0; i < 40; i++) { put(sim.player, ...you); sim.wing.forEach((w) => put(w, ...mate)); sim.player.dmg.hull = sim.player.dmg.hullMax; for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax; sim.step(DT, controls(sim, { throttle: 0 })); } sim.drainEvents(); };
  step([0, 200, 60], [900, 900, 900]);
  assert.deepEqual([g.field.blind, g.ai.quarry], [false, null], 'you');
  step([0, -190, 190], [0, 200, 60]);
  assert.ok(!g.field.blind && sim.wing.includes(g.ai.quarry), 'you are under the hull’s side: a wingman');
  step([0, -190, 190], [900, 900, 900]);
  assert.ok(g.field.blind, 'nobody');
});

test('waves: only the rogues’ own ships, each setting out far off or out of sight, and never a stop in their way', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sim = shoreSim(seed, 9), known = new Set(sim.enemies), froms = new Set(), last = new Map();
    fly(sim, 60, () => {
      const you = sim.player.flight.position;
      for (const e of sim.enemies) {
        const at = e.flight.position;
        if (!known.has(e)) {
          known.add(e);
          assert.ok(['dart', 'strafer', 'gunboat'].includes(e.role) && e.side === 'rogue', e.role);
          assert.ok(at.distanceTo(you) > 1050 || hidden(sim.obstacleGrid, you, at), `seed ${seed}: a ${e.role} appears ${at.distanceTo(you).toFixed(0)} off`);
          froms.add(Math.abs(at.z) > 1700 ? Math.sign(at.z) : 0);
        } else if (e.onStrip && last.has(e)) assert.ok(at.distanceTo(last.get(e)) < 8 && at.distanceTo(last.get(e)) > 0.5, 'it flies in');
        last.set(e, at.clone());
      }
    });
    assert.ok(froms.size >= 2, `seed ${seed}: they come by ${[...froms]}`);
  }
});

test('with one yard left they send all they have, once, for whoever is over the sea', () => {
  const sim = shoreSim(4, 9, { wing: true }), { list } = sim.yards, { shore } = sim.terrain.plan;
  const inland = () => { sim.player.flight.position.set(shore.edge(0) - 1000, 500, 0); sim.wing.forEach((w) => { w.flight.position.set(300, 200, 0); w.dmg.hull = w.dmg.hullMax; }); };
  for (const { e } of list.slice(1)) fell(sim, e);
  const hunting = new Set();
  let sent = 0;
  fly(sim, 25, () => { inland(); if (sim.shoreWaves.last) sent++; for (const e of sim.enemies) if (e.alive && sim.wing.includes(e.ai?.quarry) && e.ai.quarryT > 5) hunting.add(e.id); });
  assert.ok(sent > 0 && hunting.size > 0, `${hunting.size} after the wingman over the sea, you being inland`);
});

test('the same seed, the same fight', () => {
  const run = () => { const sim = shoreSim(6, 8); fly(sim, 20); return JSON.stringify([sim.enemies.map((e) => [e.role, e.flight.position.toArray()]), planShore(6).yards.length]); };
  assert.equal(run(), run());
});

test('a ship with a great plate between it and its mark goes round it, holding its fire', () => {
  const sim = shoreSim(3, 9), { shore } = sim.terrain.plan, hull = shore.hulls.find((h) => h.name === 'whole' && !h.inland), [x, y, z] = hull.pos;
  const waves = sim.enemies.filter((e) => !e.grounded);
  assert.equal(waves.length, 0);
  const across = (s) => new Vector3(x, Math.max(y, 0) + 70, z + s * (hull.reach ?? 300));
  sim.player.flight.position.copy(across(0.55));
  const [boat] = sim.spawnGroup('gunboat', across(-0.55), Infinity, undefined);
  boat.flight.position.copy(across(-0.55));
  let met = Infinity, stood = 0, blind = 0;
  for (let i = 0; i < 30 / DT && met === Infinity; i++) {
    sim.player.flight.position.copy(across(0.55)); sim.player.flight.velocity.set(0, 0, 0); sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.step(DT, controls(sim, { throttle: 0 }));
    if (boat.flight.velocity.length() < 5) stood += DT;
    if (!hidden(sim.obstacleGrid, boat.flight.position, sim.player.flight.position)) met = i * DT;
    blind += sim.drainEvents().filter((e) => e.type === 'fire' && e.id === boat.id && boat.round && !boat.round.seen).length;
  }
  assert.ok(met < 30 && stood < 3 && blind === 0, `round in ${met.toFixed(1)} s, ${stood.toFixed(1)} s standing, ${blind} shots into it`);
});
