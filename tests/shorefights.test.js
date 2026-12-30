// The fights on the Breaking Shore (src/sim/yards.js, src/sim/shorewaves.js): the yards are its targets, their guns, how one ends, and how
// the rogues come: seen coming, the last of them for whoever is over the sea.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { MOUNT, planShore } from '../src/gen/shore.js';
import { createRng } from '../src/core/rng.js';
import { dealGuns, gunsOf } from '../src/sim/yards.js';
import { steerToward } from '../src/sim/ai.js';
import { stepFlight } from '../src/sim/flight.js';
import { createGreatGuide, hidden } from '../src/sim/greatguide.js';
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
    const by = dealt.map((d) => d[1]); // over each reactor
    assert.ok(by.slice(0, -1).every((role) => role === 'battery'));
    if (sector < 7) assert.notEqual(by.at(-1), 'battery');
    else assert.equal(by.at(-1), sector < 10 ? 'battery' : 'flakbattery');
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

test('what guards a yard stands where it reaches whoever comes for its reactor', () => {
  for (let seed = 1; seed <= 12; seed++) for (const { e, guns } of shoreSim(seed, 8).yards.list) {
    assert.equal(guns[1].role, 'battery');
    assert.ok(guns[1].flight.position.distanceTo(e.flight.position) < 480, `seed ${seed}: ${guns[1].flight.position.distanceTo(e.flight.position).toFixed(0)} off`);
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

test('gunboats do not gather over whoever fells none: no more are up than a wave of theirs in space has', () => {
  for (const seed of [18, 24]) {
    const sim = shoreSim(seed, 12);
    let most = 0, met = 0, up = [];
    fly(sim, 150, () => { const now = sim.enemies.filter((e) => e.alive && !e.grounded && e.role === 'gunboat'); met += now.filter((e) => !up.includes(e)).length; up = now; most = Math.max(most, now.length); });
    assert.ok(met >= 2 && most === 2, `seed ${seed}: ${met} came, ${most} at once`);
  }
});

test('with one yard left all they have comes, though the sky is full when it is down to one, for whoever is over the sea', () => {
  const sim = shoreSim(4, 9, { wing: true }), { list } = sim.yards, { shore } = sim.terrain.plan;
  const inland = () => { sim.player.flight.position.set(shore.edge(0) - 1000, 500, 0); sim.wing.forEach((w, i) => { w.flight.position.set(800, 260, 60 * i); w.flight.velocity.set(0, 0, 0); w.dmg.hull = w.dmg.hullMax; }); };
  fly(sim, 60, inland);
  const up = sim.enemies.filter((e) => e.alive && !e.grounded);
  assert.ok(up.length >= 4, `${up.length} up`);
  sim.callWing({ elite: false }); // (the first has gone home by now)
  for (const { e } of list.slice(1)) fell(sim, e);
  const hunting = new Set(), came = new Set();
  let least = 9, step = 0;
  fly(sim, 60, () => {
    inland();
    if (step++ % 240 === 0) { const e = sim.enemies.find((o) => up.includes(o) && o.alive); if (e) fell(sim, e); } // you bring one down every few seconds
    least = Math.min(least, sim.shoreWaves.owed ?? 9);
    for (const e of sim.enemies) { if (e.alive && e.onStrip) came.add(e.role); if (e.alive && sim.wing.includes(e.ai?.quarry) && e.ai.quarryT > 5) hunting.add(e.id); }
  });
  assert.equal(least, 0, 'all of it has set out');
  assert.deepEqual([...came].sort(), ['dart', 'gunboat', 'strafer']);
  assert.ok(hunting.size > 2, `${hunting.size} after the wingman over the sea, you being inland`);
});

test('a gun that picks its own mark for each shot is given no other, which it would be laid on in its place', () => {
  const seed = Array.from({ length: 20 }, (_, i) => i + 1).find((n) => shoreSim(n, 9).yards.list.some((y) => y.guns.some((g) => g.role === 'popup')));
  const sim = shoreSim(seed, 9, { wing: true }), g = sim.yards.list.flatMap((y) => y.guns).find((o) => o.role === 'popup'), p = g.flight.position;
  let marked = 0;
  for (let i = 0; i < 20 / DT; i++) {
    sim.player.flight.position.set(p.x, p.y + 230, p.z + 60); sim.player.flight.velocity.set(0, 0, 0);
    sim.wing.forEach((w) => { w.flight.position.set(p.x, p.y + 120, p.z - 60); w.dmg.hull = w.dmg.hullMax; });
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.step(DT, controls(sim, { throttle: 0 })); sim.drainEvents();
    assert.equal(g.ai.quarry ?? null, null, 'its mark is markFor’s to pick');
    if (g.ai.mode !== 'shut') marked++;
  }
  assert.ok(marked > 0, 'it came up');
});

test('the same seed, the same fight', () => {
  const run = () => { const sim = shoreSim(6, 8); fly(sim, 20); return JSON.stringify([sim.enemies.map((e) => [e.role, e.flight.position.toArray()]), planShore(6).yards.length]); };
  assert.equal(run(), run());
});

test('a ship making straight for a mark behind a great hull is steered clear round it to that mark, and lets nothing go till it sees it', () => {
  const sim = shoreSim(3, 9), row = sim.terrain.plan.shore.hulls.filter((h) => h.name === 'whole' && !h.inland && Math.abs(h.pos[2]) < 1500);
  const guide = createGreatGuide(sim.obstacleGrid, (a, b) => sim.terrain.surfaceAt(a, b)), dir = new Vector3(), was = new Vector3();
  let led = 0;
  for (const role of ['gunboat', 'dart']) {
    const [boat] = sim.spawnGroup(role, new Vector3(0, 900, 0), Infinity, undefined);
    for (const { pos: [x, , z] } of row) for (const [side, along, up] of [[1, 0, 80], [-1, 0, 60], [1, -300, 60], [-1, -330, 50]]) {
      const mark = new Vector3(x + along + 60, 80, z + 230 * side), f = boat.flight;
      f.position.set(x + along, up, z - 230 * side);
      f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), dir.subVectors(mark, f.position).normalize());
      f.velocity.copy(dir).multiplyScalar(boat.params.maxSpeed);
      sim.player.flight.position.copy(mark);
      boat.ai.quarry = null;
      if (hidden(sim.obstacleGrid, f.position, f.position.clone().addScaledVector(dir, 40), boat.radius) || !hidden(sim.obstacleGrid, f.position, mark)) continue; // (another hull stands there, or none between)
      led++;
      let t = 0;
      for (; t < 60 && f.position.distanceTo(mark) > 70; t += DT) {
        const own = { ...steerToward(f, dir.subVectors(mark, f.position).normalize()), throttle: 1, boost: false, brake: false, fire: true };
        const c = guide.lead(boat, Object.create(sim, { time: { value: t } }), own);
        if (t > 1.5 && c.fire) assert.ok(boat.round.seen, 'it fires at what it sees');
        stepFlight(f, c, boat.params, DT);
        assert.ok(t === 0 || !hidden(sim.obstacleGrid, was, f.position, boat.radius * 0.5), `${role} from ${along}, side ${side}, by the hull at ${Math.round(z)}: into a plate after ${t.toFixed(1)} s`);
        was.copy(f.position);
      }
      assert.ok(t < 60, `${role} from ${along}, side ${side}, by the hull at ${Math.round(z)}: never there`);
      boat.round = undefined;
    }
  }
  assert.ok(led >= 8, `${led} led`);
});

test('one hard against a plate, nose to it, is led off it: what it touches shuts only the ways into it', () => {
  // a corner of three great balls, 2.4 clear of the ship on each side but one, as a scripted hand once hung in for good
  const p = new Vector3(0, 200, 0), balls = [[-1, 0, 0], [-0.6, 0, 0.8], [-0.6, 0, -0.8]].map((d) => ({ pos: p.clone().addScaledVector(new Vector3(...d), 18.4), radius: 16, hp: Infinity }));
  const guide = createGreatGuide({ queryLine: (a, b, out) => { out.push(...balls); return out; } }), way = new Vector3(), to = new Vector3(-1, 0, 0);
  assert.ok(guide.wayRound(p, to, 10, null, way), 'there is a way');
  assert.ok(balls.every((b) => way.dot(b.pos.clone().sub(p)) <= 0), 'and it leads off them all');
  assert.ok(!hidden({ queryLine: (a, b, out) => { out.push(...balls); return out; } }, p, p.clone().addScaledVector(way, 100), 6), 'nothing it leaves stands in its way');
  assert.ok(hidden({ queryLine: (a, b, out) => { out.push(...balls); return out; } }, p, p.clone().addScaledVector(to, 100), 6));
});

test('of two ways round as short, the one it flies along already', () => {
  const solids = { queryLine: (a, b, out) => { out.push({ pos: new Vector3(0, 0, -120), radius: 60, hp: Infinity }); return out; } }, ahead = new Vector3(0, 0, -1);
  for (const side of [1, -1]) {
    const way = new Vector3();
    assert.ok(createGreatGuide(solids).wayRound(new Vector3(), ahead, 8, null, way, new Vector3(side, 0, -1).normalize()));
    assert.ok(way.x * side > 0.3, `flying to ${side}, led ${way.toArray().map((v) => v.toFixed(2))}`);
  }
});

test('in a dead end the way is back out', () => {
  const p = new Vector3(0, 200, 0), balls = [[-0.95, -0.13, 0.27, 67, 2.14], [0.5, 0.27, 0.82, 15, 2.18], [0.84, -0.48, -0.23, 15, 2.18], [0.7, 0.66, -0.27, 15, 4.3]] // (where another hung)
    .map(([x, y, z, radius, gap]) => ({ pos: p.clone().addScaledVector(new Vector3(x, y, z).normalize(), radius + gap), radius, hp: Infinity }));
  const solids = { queryLine: (a, b, out) => { out.push(...balls); return out; } }, way = new Vector3();
  assert.ok(createGreatGuide(solids).wayRound(p, new Vector3(0.01, -0.13, 0.99).normalize(), 8.7, null, way), 'there is a way');
  assert.ok(!hidden(solids, p, p.clone().addScaledVector(way, 60), 2));
});

test('come to rest in a dip between a hull’s plates, a ship flies off again by any way that is open', () => {
  const dips = [ // two that scripted hands hung in for good: the seed, the sector, where, their nose, and ways out
    [28, 12, [-805.87, 191.73, -131.53], [-0.57, -0.82, -0.07], [[-0.42, 0.91, 0.05], [0.7, 0.7, 0], [0, 0.6, -0.8]]],
    [12, 5, [-619.66, 69.93, -810.83], [0.86, 0.5, 0.04], [[0.85, 0.53, 0.05], [0.7, 0.7, 0], [0.4, 0.9, 0]]],
  ];
  for (const [seed, number, at, nose, ways] of dips) for (const way of ways) {
    const sim = shoreSim(seed, number, { hands: 'weak' }), f = sim.player.flight, dip = new Vector3(...at), aimDir = new Vector3(...way).normalize();
    for (const e of sim.enemies) if (!e.objective) e.alive = false; // (nobody shoots it loose)
    f.position.copy(dip);
    f.velocity.set(-0.3, -0.2, -0.1); // (what is left of its fall: an engine gives nothing against that)
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(...nose).normalize());
    let t = 0;
    for (; t < 10 && f.position.distanceTo(dip) < 40; t += DT) { sim.step(DT, controls(sim, { aimDir, aimUp: new Vector3(0, 1, 0), throttle: 1 })); sim.drainEvents(); }
    assert.ok(t < 10, `seed ${seed}, ${way}: still there after ${t.toFixed(0)} s`);
  }
});

test('an upright face bears nobody up: nose against one with no way on, a ship sinks as in the open', () => {
  const sim = shoreSim(3, 8), f = sim.player.flight, radius = 60;
  const at = new Vector3(0, 900, 0), wall = { pos: at.clone().add(new Vector3(0, 0, -(radius + sim.player.radius * 0.8))), radius, hp: Infinity, hpMax: Infinity, alive: true };
  const query = sim.obstacleGrid.query.bind(sim.obstacleGrid);
  sim.obstacleGrid.query = (p, r, out) => { wall.pos.y = p.y; query(p, r, out); out.push(wall); return out; }; // (a wall with no end to it)
  for (const e of sim.enemies) if (!e.objective) e.alive = false;
  f.position.copy(at);
  f.velocity.set(0, 0, 0);
  f.quaternion.identity();
  let held = 0;
  for (let i = 0; i < 2 / DT; i++) { sim.step(DT, controls(sim, { aimDir: new Vector3(0, 0, -1), aimUp: new Vector3(0, 1, 0), throttle: -1 })); sim.drainEvents(); if (f.held) held++; }
  assert.equal(held, 0);
  assert.ok(at.y - f.position.y > 15, `it sank ${(at.y - f.position.y).toFixed(1)}`);
});

test('a wingman’s missile locks on what it can see, never through a hull', () => {
  const sim = shoreSim(3, 9, { wing: true }), hull = sim.terrain.plan.shore.hulls.find((h) => h.name === 'whole' && !h.inland), [x, , z] = hull.pos;
  sim.armKit(sim.wing[0], { level: 3, primary: null, secondaries: ['seeker'], module: null, shield: null });
  const shots = (side) => { // the foe behind the hull (1), or on their own side of it (-1)
    let n = 0;
    const [foe] = sim.spawnGroup('gunboat', new Vector3(x, 80, z + 200 * side), Infinity, undefined);
    for (let i = 0; i < 8 / DT; i++) {
      const w = sim.wing[0];
      w.flight.position.set(x, 80, z - 330); w.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(0, 0, 1)); w.flight.velocity.set(0, 0, 0); w.dmg.hull = w.dmg.hullMax;
      foe.flight.position.set(x, 80, z + 200 * side); foe.dmg.hull = foe.dmg.hullMax; foe.ai.quarry = null; w.mind.foe = foe;
      sim.player.flight.position.set(x + 900, 500, z); sim.player.dmg.hull = sim.player.dmg.hullMax;
      sim.step(DT, controls(sim, { throttle: 0 }));
      sim.drainEvents();
      if (w.kit.secondaries[0].phase !== 'idle') n++;
    }
    foe.alive = false;
    return n;
  };
  assert.equal(shots(1), 0, 'through the hull');
  assert.ok(shots(-1) > 0, 'in plain sight');
});

test('the world flies its ships by that guide, where there are great pieces', () => {
  const sim = shoreSim(3, 9), hull = sim.terrain.plan.shore.hulls.find((h) => h.name === 'whole' && !h.inland), [x, , z] = hull.pos;
  sim.player.flight.position.set(x, 80, z + 200);
  const [boat] = sim.spawnGroup('gunboat', new Vector3(x, 80, z - 200), Infinity, undefined);
  boat.flight.position.set(x, 80, z - 200);
  sim.step(DT, controls(sim, { throttle: 0 }));
  fly(sim, 0.5, () => sim.player.flight.position.set(x, 80, z + 200));
  assert.equal(boat.round?.on, true);
  assert.equal(shoreSim(3, 9, { biome: 'desert' }).greatPieces.length, 0);
});
