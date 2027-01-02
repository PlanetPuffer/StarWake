// The great walker that leads their army in the ground war (src/sim/warwalker.js; the ground war design, section 6): where it walks and when, what it does to your army and what turns it on you, and what its end is worth.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { APART, PLACES, ROAD } from '../src/gen/battlefield.js';
import { WALKERS } from '../src/gen/walkerplan.js';
import { SHOTS, WAR_WALKER } from '../src/sim/warwalker.js';
import { ENDLESS, warSim as anyWar } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

/** A battle without end whose third wave, and the walker with it, is due after SENT s: a squad fewer of theirs stands there at first, so that there is room for the second. */
const SENT = 100, warSim = (as) => anyWar({ forces: { ...ENDLESS, theirs: [3, 1, 90] }, ...as });

const SHAPES = Object.keys(WALKERS), END = (PLACES - 1) * APART;
/** `seconds` of `sim`, `each(events, t)` a step; you hang where you are and nothing hurts you. */
function runs(sim, seconds, each = () => {}) {
  sim.invincible = true;
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, controls(sim));
    if (each(sim.drainEvents(), i * DT) === 'stop') return true;
  }
  return false;
}
/** A battle whose walker has set out at once, stood where a place `u` along is on its way. */
function out(walker, { seed = 1, u = 900, ...as } = {}) {
  const sim = warSim({ seed, walker, ...as }), g = sim.groundFight, w = sim.walker;
  runs(sim, 100.5);
  const k = w.beat.places.findIndex((p) => g.field.at.u(p.x, p.z) <= u), { x, z } = w.beat.places[k];
  w.along = k * 30;
  w.gait.pos[0] = x; w.gait.pos[2] = z;
  runs(sim, 1);
  return { sim, g, w, at: g.field.at };
}
const uOf = (g, e) => g.field.at.u(e.flight.position.x, e.flight.position.z);

test('one leads their army where the battle asks for one, from its sector on, and in no other battle', () => {
  assert.equal(warSim({ seed: 1 }).walker, null);
  assert.equal(warSim({ seed: 1, sector: WAR_WALKER.from - 1, walker: true }).walker, null);
  const { walker, groundFight: g } = warSim({ seed: 1, walker: 'keep' });
  assert.equal(walker.id, 'keep');
  assert.equal(walker.side, g.theirs);
  assert.ok(SHAPES.includes(warSim({ seed: 2, walker: true }).walker.id));
});

test('whatever its shape it has a way from the haze to your end, with a crawler on it or none, off all that drives and stands', () => {
  for (const sector of [5, 8]) for (const id of SHAPES) for (let seed = 1; seed <= 4; seed++) {
    const { walker, groundFight: { field: { at, side }, crawlers } } = warSim({ seed, sector, walker: id }), us = walker.beat.places.map((p) => at.u(p.x, p.z));
    assert.ok(us[0] >= ROAD.to - 1 && us.at(-1) < 260, `${id} ${sector} ${seed}: ${us[0]} to ${us.at(-1)}`);
    for (const p of walker.beat.places) {
      assert.ok(at.v(p.x, p.z) * side > 390);
      for (const c of crawlers) assert.ok(Math.hypot(p.x - c.ship.flight.position.x, p.z - c.ship.flight.position.z) > 140, 'it walks through a crawler');
    }
  }
});

test('it stands in the haze till it is sent, then comes up behind their first tanks, and nobody is ever under its feet', () => {
  const sim = warSim({ seed: 4, walker: 'gantry' }), g = sim.groundFight, w = sim.walker, body = { flight: w.body.flight }, said = [];
  let near = Infinity, foot = Infinity, last = 0;
  runs(sim, 260, (events, t) => {
    for (const e of events) if (e.type === 'callout') said.push([t, e.text]);
    if (t < SENT - 1) assert.ok(uOf(g, body) > ROAD.to - 5, 'it went before its time');
    near = Math.min(near, uOf(g, body) - (END - g.armies[1].fore));
    for (const l of w.gait.legs) if (l.t >= 1) for (const a of g.armies) for (const { ship: { flight: { position: p }, alive } } of a.driven.list) if (alive) foot = Math.min(foot, Math.hypot(p.x - l.foot[0], p.z - l.foot[2]));
    last = uOf(g, body);
  });
  assert.equal(said.filter(([, s]) => /Walker/.test(s)).length, 1);
  assert.ok(last < 900, `it came no further than ${last}`);
  assert.ok(near > 60, `it came within ${near} of the first of their tanks`);
  assert.ok(foot > 40, `one was ${foot} from a foot`);
});

test('it goes for your army alone: its mark lies still before it strikes, and whoever stood there is hit', () => {
  const shells = [];
  for (const id of SHAPES) {
    const { sim, g, w } = out(id), mine = new Map();
    const p = sim.player.flight.position;
    let marked = null, held = 0, moved = false, strikes = 0, hurt = 0, near = Infinity;
    runs(sim, 90, (events) => {
      const { shot } = w.army;
      if (shot?.held && shot.phase === 'lays') { if (marked && marked.shot === shot) { held += DT; moved ||= marked.at.distanceTo(shot.at) > 0; } marked = { shot, at: shot.at.clone() }; near = Math.min(near, shot.at.distanceTo(p)); }
      for (const e of events) if (e.type === 'walker' && e.what === 'lays') strikes++;
      shells.push(...events.filter((e) => e.type === 'burst' && e.by === w.core.id && e.kind === 'shell'));
      const landed = events.some((e) => e.type === 'burst' && e.by === w.core.id) || shot?.phase === 'burns';
      for (const { ship } of g.armies[0].driven.list) if (!mine.has(ship)) mine.set(ship, ship.dmg.hull);
      for (const [ship, was] of mine) { if (landed && was - ship.dmg.hull > 20) hurt++; mine.set(ship, ship.dmg.hull); }
    });
    assert.ok(strikes >= 3, `${id}: ${strikes} strikes`);
    assert.ok(held >= 0.5 * strikes && !moved, `${id}: its mark lay still for ${held} s in ${strikes}`);
    assert.ok(hurt >= 2, `${id} hurt ${hurt} of yours`);
    assert.ok(w.mode === 'work' && near > 100);
  }
  assert.ok(shells.length > 0 && shells.every((e) => e.great), 'its shell lands as a great gun\'s does');
});

test('the keep’s missiles are seen going up from it and come down together, as one great blow', () => {
  const { sim, w } = out('keep');
  let top = -Infinity, from = null, salvos = [], sent = [];
  runs(sim, 90, (events, t) => {
    sim.ordnance.forEachActive((o) => { if (o.source === w.core.id && o.kind === 'missile' && from !== null) top = Math.max(top, o.pos.y - from); });
    for (const e of events) {
      if (e.type === 'walker' && e.what === 'fired') { from ??= e.pos.y; sent.push(t); }
      if (e.type === 'burst' && e.by === w.core.id) { if (!(t - salvos.at(-1)?.[0].t < 1)) salvos.push([]); salvos.at(-1).push({ t, quake: Boolean(e.quake) }); }
    }
    return salvos.length === 2 && t - salvos[1][0].t > 1 ? 'stop' : undefined;
  });
  assert.equal(salvos.length, 2);
  for (const salvo of salvos) {
    assert.equal(salvo.length, SHOTS.keep.count);
    assert.ok(salvo.at(-1).t - salvo[0].t < 0.15, `came down over ${salvo.at(-1).t - salvo[0].t} s`);
    assert.equal(salvo.filter((b) => b.quake).length, 1);
  }
  assert.ok(salvos[0][0].t - sent[0] >= SHOTS.keep.takes - 0.1, `${salvos[0][0].t - sent[0]} s up`);
  assert.ok(top >= SHOTS.keep.rise * 0.9, `climbed ${top}`);
});

test('it strikes at a knot no oftener than every 17 seconds', () => {
  const { sim, w } = out('keep'), at = [];
  runs(sim, 100, (events, t) => { for (const e of events) if (e.type === 'walker' && e.what === 'lays') at.push(t); });
  assert.ok(at.length >= 3);
  at.slice(1).forEach((t, i) => assert.ok(t - at[i] >= WAR_WALKER.every[0] - 0.1, `${t - at[i]}`));
  assert.equal(w.mode, 'work');
});

test('being near does not turn it on you, nor does a stray burst: 40 of damage within 5 seconds does, and those hits count', () => {
  const { sim, w } = out('siege'), knee = w.knees[0], need = WAR_WALKER.wakes * sim.difficulty.hull;
  sim.player.flight.position.copy(w.body.flight.position).add(new Vector3(0, 120, 60));
  runs(sim, 0.5);
  assert.equal(w.mode, 'work', 'it woke for somebody near');
  assert.equal(w.takes(knee, 'player', need * 0.7), true, 'a hit before it wakes is lost');
  assert.equal(w.mode, 'work');
  runs(sim, WAR_WALKER.within + 0.5);
  w.takes(knee, 'player', need * 0.7);
  assert.equal(w.mode, 'work', 'two bursts far apart woke it');
  assert.equal(w.takes(knee, 'wing', 1000), false, 'your wing hurt it at its work');
  assert.equal(w.mode, 'work');
  w.takes(knee, 'player', need * 0.4);
  assert.equal(w.mode, 'fight');
});

test('while it is at you it leaves your army alone and no more of their fliers come', () => {
  const { sim, g, w } = out('siege');
  w.takes(w.knees[0], 'player', 1e3);
  const were = new Set(g.air.theirs), p = sim.player.flight.position;
  runs(sim, 45, (events) => {
    p.copy(w.body.flight.position).add(new Vector3(0, 200, 300));
    assert.equal(w.army.shot, null);
    for (const e of g.air.theirs) assert.ok(were.has(e), 'one came');
    assert.ok(!events.some((e) => e.type === 'walker' && e.what === 'lays'));
  });
  assert.equal(w.mode, 'fight');
  assert.ok(g.walker.busy({ flight: { position: w.body.flight.position } }));
  assert.ok(!g.walker.busy({ flight: { position: w.body.flight.position.clone().add(new Vector3(500, 0, 0)) } }));
});

/** `out`'s battle at sector 8, their walker at you and you `far` from it, `round` it, `up` over the ground; `each` is told of each step who hurt you. */
function hovers(walker, seed, seconds, each, { far = 150, up = 70, turn = 0.05, ready } = {}) {
  const { sim, g, w } = out(walker, { seed, sector: 8 }), p = sim.player, W = w.body.flight.position;
  w.takes(w.knees[0], 'player', 999);
  sim.invincible = false;
  ready?.({ sim, g, w });
  let a = seed;
  for (let t = 0; t < seconds; t += DT) {
    a += turn * DT;
    const x = W.x + far * Math.cos(a), z = W.z + far * Math.sin(a);
    p.flight.position.set(x, sim.terrain.surfaceAt(x, z) + up, z);
    p.flight.velocity.set(0, 0, 0);
    [p.dmg.hull, p.dmg.shield] = [p.dmg.hullMax, p.dmg.shieldMax];
    sim.step(DT, controls(sim));
    sim.drainEvents();
    each?.(p.dmg.hull + p.dmg.shield < p.dmg.hullMax + p.dmg.shieldMax ? sim.hurtYou.by : null, t);
  }
  return { sim, g, w };
}

test('while it is at you nothing that shoots from their ground near it goes for you, at sector 8 with their crawler and all', () => {
  const near = [];
  for (const id of SHAPES) for (const seed of [1, 2, 3]) {
    let at = null;
    const ground = new Map();
    hovers(id, seed, 40, (by, t) => {
      for (const e of at.sim.enemies) if (e.grounded && !at.w.has(e)) ground.set(e.id, e);
      const e = ground.get(by);
      if (t > 1 && at.w.mode === 'fight' && e && e.flight.position.distanceTo(at.w.body.flight.position) < WAR_WALKER.near - 40) near.push(`${id} ${seed} at ${t.toFixed(0)} s: ${e.role}, r ${e.radius.toFixed(0)}`);
    }, { ready: (s) => { at = s; } });
  }
  assert.deepEqual(near.slice(0, 6), []);
});

test('break off and it lets you go: far from it for ten seconds, it goes back to its work', () => {
  for (const id of SHAPES) {
    const { sim, w } = hovers(id, 1, 5);
    assert.equal(w.mode, 'fight');
    const p = sim.player.flight.position, W = w.body.flight.position, x = W.x + 1000;
    let took = null;
    for (let t = 0; t < 20 && took === null; t += DT) {
      p.set(x, sim.terrain.surfaceAt(x, W.z) + 120, W.z);
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (w.mode === 'work') took = t;
    }
    assert.ok(took !== null && took < 11, `${id}: ${took} s`);
    sim.invincible = false;
    let hit = 0;
    for (let t = 0; t < 8; t += DT) {
      p.set(x, sim.terrain.surfaceAt(x, W.z) + 120, W.z);
      const was = sim.player.dmg.hull + sim.player.dmg.shield;
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (t > 3 && sim.player.dmg.hull + sim.player.dmg.shield < was && (sim.hurtYou.by === w.core.id || w.has(sim.enemies.find((e) => e.id === sim.hurtYou.by)))) hit++;
    }
    assert.equal(hit, 0, `${id}: it still hurts you`);
  }
});

test('down, a place falls to you and their army holds its fire and gives ground for ten seconds, then fights on', () => {
  const { sim, g, w } = out('keep'), [mine, theirs] = g.armies, held = g.places.filter((p) => p.side === g.yours).length, id = new Set();
  w.down(w.core, 'player');
  let shots = 0, later = 0, said = 0, taken = 0;
  const from = new Map();
  runs(sim, 30, (events, t) => {
    for (const v of theirs.driven.list) id.add(v.ship.id);
    if (t < 1) { taken = g.places.filter((p) => p.side === g.yours).length; for (const v of theirs.driven.list) from.set(v, v.war.u); }
    for (const e of events) {
      if (e.type === 'shot' && id.has(e.id)) if (t > 0.1 && t < WAR_WALKER.shaken - 0.1) shots++; else later++;
      if (e.type === 'callout' && /falling back/.test(e.text)) said++;
    }
    if (Math.abs(t - 9) < DT / 2) {
      const back = [...from].filter(([v]) => v.ship.alive && v.war.u < from.get(v) - 5).length;
      assert.ok(back >= 3, `${back} of ${from.size} gave ground`);
    }
  });
  assert.equal(shots, 0);
  assert.ok(later > 0, 'they never fired again');
  assert.equal(said, 1);
  assert.ok(taken > held);
  assert.ok(mine.driven.list.length);
});

test('the place that falls to you is not taken back by those still giving ground beside it', () => {
  for (const seed of [1, 2, 3]) {
    const sim = warSim({ seed, sector: 8, walker: 'keep' }), g = sim.groundFight, w = sim.walker;
    runs(sim, 130);
    const next = g.places.find((p) => p.side !== g.yours);
    w.down(w.core, 'player');
    const lost = [];
    runs(sim, WAR_WALKER.shaken - 0.1, (_, t) => { if (t > 0.1 && next.side !== g.yours) lost.push(t.toFixed(0)); });
    assert.equal(lost[0], undefined, `seed ${seed}: theirs again after ${lost[0]} s`);
  }
});

test('a rack near it that you have hit does not answer you while it is at you', () => {
  let met = 0;
  for (let seed = 8; met < 2; seed++) { // (two battles in which one of theirs comes by where it walks, once it is down)
    assert.ok(seed < 20, `${met} racks near it`);
    const sim = warSim({ seed, sector: 8, walker: 'siege' }), g = sim.groundFight, w = sim.walker, racks = () => g.armies[1].driven.list.filter((v) => v.kind === 'rack' && v.ship.alive);
    const nearest = ({ ship: { flight: { position: p } } }) => w.beat.places.map((q, n) => [Math.hypot(q.x - p.x, q.z - p.z), n]).sort((a, b) => a[0] - b[0])[0];
    let rack = null;
    for (let t = 0; t < 160 && !rack; t++) {
      runs(sim, 1);
      for (const v of racks()) v.ship.dmg.hull = v.ship.dmg.hullMax;
      if (t >= 100) rack = racks().find((v) => nearest(v)[0] < WAR_WALKER.near * 0.85);
    }
    if (!rack) continue;
    met++;
    const at = rack.ship.flight.position, k = nearest(rack)[1]; // stood by it
    w.along = k * 30;
    w.gait.pos[0] = w.beat.places[k].x; w.gait.pos[2] = w.beat.places[k].z;
    runs(sim, 0.5);
    w.takes(w.knees[0], 'player', 999);
    runs(sim, 3);
    const p = sim.player.flight.position;
    let laid = 0, beside = 0;
    for (let t = 0; t < 20; t += DT) {
      p.set(at.x + 120, at.y + 90, at.z);
      sim.player.flight.velocity.set(0, 0, 0);
      rack.ship.dmg.hull = rack.ship.dmg.hullMax;
      if (Math.abs(t - 1) < DT / 2) rack.ship.ai.hitBy = sim.player.id;
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (w.mode === 'fight' && at.distanceTo(w.body.flight.position) < WAR_WALKER.near) { beside++; if (rack.foe === sim.player) laid++; }
    }
    assert.ok(beside * DT > 8, `seed ${seed}: the rack stood by it for ${(beside * DT).toFixed(1)} s only`);
    assert.equal(laid, 0, `seed ${seed}: laid on you for ${(laid * DT).toFixed(1)} s`);
  }
});

test('a strike does a flier one dose, by the sector’s damage, however many missiles it takes', () => {
  for (const id of ['siege', 'keep']) {
    const { sim, w } = out(id, { sector: 8 });
    const doses = new Map();
    runs(sim, 60, () => sim.ordnance.forEachActive((o) => { if (o.source === w.core.id && o.air > 0) doses.set(`${o.index}:${o.serial}`, o.air); }));
    const each = WAR_WALKER.air * sim.difficulty.damage / (id === 'keep' ? SHOTS.keep.count : 1);
    assert.ok(doses.size > 0 && [...doses.values()].every((a) => Math.abs(a - each) < 0.01), `${id}: ${[...new Set(doses.values())]} for ${each}`);
  }
});

test('down, their crawler, its guard and their posts hold their fire too', () => {
  for (const seed of [1, 2]) {
    const sim = warSim({ seed, sector: 8, walker: 'keep' }), g = sim.groundFight, w = sim.walker;
    runs(sim, 130);
    const crawler = g.crawlers[1], posts = g.places.filter((p) => p.gun?.alive && !p.gun.friendly).map((p) => p.gun);
    const ids = new Set([crawler.ship, ...crawler.guard.map((v) => v.ship), ...crawler.parts, ...posts].map((e) => e.id));
    w.down(w.core, 'player');
    const p = sim.player.flight.position, at = crawler.ship.flight.position, shots = [];
    runs(sim, WAR_WALKER.shaken - 0.2, (events, t) => {
      p.set(at.x + 80, at.y + 90, at.z);
      for (const e of events) if (['shot', 'flakFire'].includes(e.type) && ids.has(e.id) && t > 0.5) shots.push(e.type);
    });
    assert.equal(shots.length, 0, `seed ${seed}: ${shots.length} shots`);
  }
});

test('with every place yours it turns and walks home', () => {
  const { sim, g, w } = out('siege', { u: 700 }), was = uOf(g, w.body);
  for (const p of g.places) { p.side = g.yours; for (const e of [p.gun, p.bunker]) if (e) e.alive = false; }
  runs(sim, 30); // (after some 36 s they have one again, and it comes back to lead them)
  assert.ok(g.places.every((p) => p.side === g.yours));
  assert.equal(w.army.to(), 0);
  assert.ok(uOf(g, w.body) > was + 60, `${was} to ${uOf(g, w.body)}`);
});

test('the same seed sends the same walker to the same place', () => {
  const go = () => { const sim = warSim({ seed: 9, walker: true }); runs(sim, 150); return [sim.walker.id, ...sim.walker.gait.pos, sim.groundFight.armies.map((a) => a.fore)].flat(); };
  assert.deepEqual(go(), go());
});
