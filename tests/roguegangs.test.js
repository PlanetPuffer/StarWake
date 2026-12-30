// The rogues at work in their space (src/sim/roguegangs.js): left alone they leave you alone and count for nothing; what
// stirs one and what does not; what each does then; and who comes at you out of the wrecks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { PILOTS, squadronSim } from './handskit.js';
import { ROGUE_SPACE } from '../src/gen/scene.js';
import { ROLE_STATS, avoidance } from '../src/sim/ai.js';
import { hullGap, shipHit } from '../src/sim/boss.js';
import { rescueFor } from '../src/sim/distress.js';
import { arriving } from '../src/sim/hyperspace.js';
import { CUTTER, LINGERS, NEAR, NOTICED } from '../src/sim/roguegangs.js';
import { roleMix } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';

const space = (seed = 3) => createSim({ seed, environment: ROGUE_SPACE });
const gang = (sim, kind) => sim.gangs.crews.find((g) => g.kind === kind);
/** `s` seconds flown, you held at `at` if given: the events. */
function fly(sim, s, at = null) {
  const events = [];
  for (let i = 0; i < Math.round(s / DT); i++) {
    if (at) { sim.player.flight.position.copy(typeof at === 'function' ? at() : at); sim.player.flight.velocity.set(0, 0, 0); }
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const away = new Vector3(0, 0, 0);
const whole = (s) => s.dmg.shieldMax + s.dmg.hullMax;
/** A shot of `owner`'s for `damage`, square at `ship` from 40 off it: the events. */
function shoot(sim, ship, damage, owner = 'player', more = {}) {
  const from = ship.flight.position.clone().add(new Vector3(0, 40, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage, owner, life: 0.2, radius: 0.5, ...more });
  return fly(sim, 0.15, away);
}

test('left alone a gang works on: it is on no list, nothing aims at it, and you are not touched', () => {
  const sim = space(), { crews } = sim.gangs, places = crews.flatMap((g) => g.ships.map((s) => s.flight.position.clone()));
  const events = fly(sim, 40, away);
  assert.ok(crews.every((g) => g.state === 'work'));
  assert.deepEqual(crews.map((g) => g.kind).sort(), ['carriers', 'cutters', 'cutters', 'cutters', 'cutters', 'hauler', 'tugs']);
  for (const g of crews) for (const s of g.ships) {
    assert.ok(s.alive && s.side === 'rogue');
    for (const list of [sim.enemies, sim.wing, sim.freighters, sim.foesOf('player'), sim.foesOf('wing'), sim.foesOf('enemy', 'compact')]) assert.ok(!list.includes(s));
  }
  assert.equal(sim.enemies.length, 0);
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, sim.player.dmg.hullMax + sim.player.dmg.shieldMax);
  assert.ok(!events.some((e) => ['shot', 'hit', 'gangStir'].includes(e.type)));
  const moved = crews.flatMap((g) => g.ships).filter((s, i) => s.flight.position.distanceTo(places[i]) > 8).length;
  assert.ok(moved >= 8, `${moved} of them went somewhere`);
});

test('one light hit gone wide is shrugged off; more of it within a few seconds, or one heavy one, stirs them', () => {
  const sim = space(), g = gang(sim, 'cutters'), [s] = g.ships, full = whole(s);
  shoot(sim, s, full * 0.15);
  assert.equal(g.state, 'work');
  assert.equal(s.dmg.shield + s.dmg.hull, full, 'and does nothing');
  fly(sim, 4, away);
  shoot(sim, s, full * 0.25);
  assert.equal(g.state, 'work', 'what went before is forgotten');
  const events = shoot(sim, s, full * 0.15);
  assert.ok(events.some((e) => e.type === 'gangStir' && e.kind === 'cutters'));
  assert.equal(g.state, 'fight');
  assert.ok(sim.enemies.includes(s) && s.dmg.shield + s.dmg.hull < full * (1 - NOTICED) + 1, 'now all of it counts');
  const heavy = space(5), h = gang(heavy, 'cutters');
  shoot(heavy, h.ships[0], 1e4);
  assert.ok(h.state === 'fight' && !h.ships[0].alive);
});

test('nothing but your own aim stirs one: not a wingman\'s shot, a rogue\'s, a gun\'s that fires by itself, nor a missile after another', () => {
  const sim = space(), g = gang(sim, 'cutters'), [s] = g.ships;
  shoot(sim, s, 1e4, 'wing');
  shoot(sim, s, 1e4, 'enemy');
  sim.ordnance.spawn({ kind: 'missile', pos: s.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -300, 0), owner: 'player', damage: 500, life: 1, target: null, targetId: 999, speed: 300 });
  fly(sim, 0.3, away);
  assert.equal(g.state, 'work');
  assert.ok(s.alive && s.dmg.hull === s.dmg.hullMax);
});

test('you may pass near one; stay by it and it is stirred', () => {
  const sim = space(), g = gang(sim, 'cutters'), by = () => g.ships[0].flight.position.clone().add(new Vector3(0, NEAR * 0.7, 0));
  fly(sim, LINGERS * 0.6, by);
  assert.equal(g.state, 'work', 'in passing');
  fly(sim, 3, away);
  assert.equal(g.state, 'work');
  const events = fly(sim, LINGERS + 0.2, by);
  assert.equal(g.state, 'fight');
  assert.equal(events.filter((e) => e.type === 'callout' && /work out here/.test(e.text)).length, 0, 'told once, as you first came near');
});

test('stirred cutters fly at you, and their beams bite whoever is before them, you and a wingman alike', () => {
  const sim = squadronSim({ side: 'compact', number: 6, seed: 3, sky: ROGUE_SPACE, wing: 2 });
  for (let i = 0; i < 400 && sim.wing.some(arriving); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  sim.gangs.stir('cutters');
  const g = gang(sim, 'cutters'), [s] = g.ships;
  for (const victim of [sim.player, sim.wing[0]]) {
    const others = [sim.player, ...sim.wing].filter((x) => x !== victim);
    let bitten = 0;
    for (let i = 0; i < 5 / DT; i++) {
      for (const [k, o] of others.entries()) o.flight.position.set(0, 100 + 40 * k, 100);
      victim.flight.position.set(0, 0, 0);
      s.flight.position.set(0, 0, CUTTER.reach * 0.6);
      s.flight.quaternion.set(0, 0, 0, 1);
      sim.step(DT, controls(sim));
      sim.drainEvents();
      s.stun = 0;
      s.dmg.hull = s.dmg.hullMax;
      if (g.jobs[0].beam.on && g.jobs[0].beam.to.distanceTo(victim.flight.position) < victim.radius + 12 && victim.dmg.shield + victim.dmg.hull < victim.dmg.shieldMax + victim.dmg.hullMax) bitten++;
      victim.dmg.hull = victim.dmg.hullMax;
    }
    assert.ok(bitten > 20, `${bitten}`);
  }
});

test('one gang at a time comes for you, three ships at most, and on no wave\'s account', () => {
  const sim = squadronSim({ side: 'compact', number: 6, seed: 3, sky: ROGUE_SPACE, wing: 0 });
  sim.invincible = true;
  sim.gangs.stir('cutters');
  sim.gangs.stir('cutters');
  sim.gangs.stir('tugs');
  const crews = sim.gangs.crews.filter((g) => g.state !== 'work'), fighting = () => crews.filter((g) => g.state === 'fight' && g.ships.some((s) => s.alive));
  assert.equal(crews.length, 3);
  for (let i = 0; i < 20 / DT; i++) {
    sim.step(DT, controls(sim));
    const shots = sim.drainEvents().filter((e) => e.type === 'shot' && crews.some((g) => g.state === 'runs' && g.ships.some((s) => s.id === e.id)));
    assert.deepEqual(shots, [], 'who keeps out of it holds its fire');
    assert.ok(fighting().length <= 1 && fighting().reduce((n, g) => n + g.ships.filter((s) => s.alive).length, 0) <= 3);
  }
  for (const g of sim.gangs.crews) for (const s of g.ships) assert.equal(s.wave ?? null, null);
  const fought = [];
  for (let left = 3; left > 0; left--) { // the first shot down, the next comes
    fought.push(fighting()[0]);
    for (const s of fought.at(-1).ships) sim.projectiles.spawn({ pos: s.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -600, 0), damage: 1e5, owner: 'player', life: 0.2, radius: 3 });
    fly(sim, 0.5);
    if (left === 2) fly(sim, 60);
  }
  assert.equal(new Set(fought).size, 3, 'none keeps out of it for good');
});

test('a sector is cleared with every gang still at work, and with one still after you', () => {
  for (const stirred of [false, true]) {
    const sim = squadronSim({ side: 'compact', number: 3, seed: 2, sky: ROGUE_SPACE, wing: 0 });
    sim.invincible = true;
    if (stirred) sim.gangs.stir('cutters');
    for (let i = 0; i < 240 / DT && !sim.cleared; i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (i % 30 === 0) for (const e of sim.enemies) if (e.alive && !e.gang && !arriving(e)) sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -600, 0), damage: 1e5, owner: 'player', life: 0.2, radius: 2 });
    }
    assert.ok(sim.cleared, `stirred ${stirred}: cleared`);
    if (stirred) assert.ok(gang(sim, 'cutters').ships.some((s) => s.alive));
  }
});

test('the ring is solid under tow, and drifts on along its way, slower and slower, once the tugs let go', () => {
  const sim = space(), { ring } = sim.gangs, was = ring.pos.clone();
  fly(sim, 5, away);
  const step = ring.pos.clone().sub(was), way = step.clone().normalize();
  assert.ok(step.length() > 30, `${step.length()}`);
  const piece = sim.greatPieces.at(-1), s = piece.spheres[0], { from, to } = sim.plan.litter.work.tow, on = new Vector3(...from), line = new Vector3(...to).sub(on);
  assert.ok(ring.pos.clone().sub(on).cross(line.normalize()).length() < 0.01, 'on its way');
  for (const b of piece.spheres) assert.ok(b.pos.distanceTo(ring.pos) + b.radius <= piece.reach + 0.01, 'and in one piece');
  assert.ok(sim.obstacleGrid.query(s.pos, 1).includes(s), 'found where it is now');
  assert.ok(sim.gangs.pulls(0) && sim.gangs.pulls(1));
  sim.gangs.stir('tugs');
  assert.ok(!sim.gangs.pulls(0) && !sim.gangs.pulls(1));
  const let0 = ring.pos.clone(), v = ring.v;
  fly(sim, 10, away);
  const gone = ring.pos.clone().sub(let0);
  assert.ok(gone.length() > 20 && gone.length() < v * 10 && gone.normalize().dot(way) > 0.999);
});

test('stirred carriers let their plates fall, which are solid and break, and get aboard the hauler', () => {
  const sim = space(), g = gang(sim, 'carriers'), plates = sim.asteroids.filter((a) => a.held);
  for (let i = 0; i < 60 && !plates.slice(0, g.ships.length).some((p) => p.carried); i++) fly(sim, 1, away);
  const carried = plates.slice(0, g.ships.length).filter((p) => p.carried);
  assert.ok(carried.length && carried.every((p) => !p.alive), 'nothing solid while they are carried');
  sim.gangs.stir('carriers');
  fly(sim, 0.1, away);
  for (const p of carried) assert.ok(p.alive && !p.carried && sim.obstacleGrid.query(p.pos, 2).includes(p));
  const events = fly(sim, 40, away);
  assert.ok(g.ships.every((s) => !s.alive), 'aboard');
  assert.ok(!events.some((e) => e.type === 'bounty' || e.type === 'explode'));
  assert.equal(gang(sim, 'hauler').state, 'work', 'which works on');
});

test('the hauler casts off and is away; stopped before that it pays as a freighter saved does', () => {
  const run = (stop) => {
    const sim = squadronSim({ side: 'compact', number: 6, seed: 3, sky: ROGUE_SPACE, wing: 0 }), g = gang(sim, 'hauler'), [s] = g.ships, events = [];
    sim.invincible = true;
    sim.gangs.stir('hauler');
    for (let i = 0; i < 90 / DT && s.alive; i++) {
      sim.step(DT, controls(sim));
      events.push(...sim.drainEvents());
      if (stop && i === 60) sim.projectiles.spawn({ pos: s.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -600, 0), damage: 1e5, owner: 'player', life: 0.3, radius: 2 });
    }
    events.push(...sim.drainEvents());
    return { sim, s, events };
  };
  const gone = run(false);
  assert.ok(!gone.s.alive && gone.events.some((e) => e.type === 'gangAway' && e.id === gone.s.id) && gone.sim.rescue === 0);
  const stopped = run(true), pay = stopped.events.find((e) => e.type === 'haulerStopped');
  assert.equal(pay.credits, rescueFor(6));
  assert.equal(stopped.sim.rescue, rescueFor(6));
});

test('only the rogues\' own fly the waves here, and they come out of the wrecks', () => {
  for (const s of [1, 4, 8, 12]) {
    const mix = roleMix(s, ROGUE_SPACE);
    assert.ok(mix.every(([role]) => ['dart', 'strafer', 'gunboat'].includes(role)));
    assert.ok(mix.every(([role]) => roleMix(s).some(([r, p]) => r === role && p > 0)), 'none before its sector');
    assert.ok(Math.abs(mix.reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
  }
  const seen = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const sim = squadronSim({ side: 'compact', number: 9, seed, sky: ROGUE_SPACE, wing: 0 });
    sim.invincible = true;
    const from = new Map();
    for (let i = 0; i < 50 / DT; i++) {
      sim.step(DT, PILOTS.average(seed)(sim));
      sim.drainEvents();
      for (const e of sim.enemies) if (!e.mount && !ROLE_STATS[e.role].moored && !e.gang && !from.has(e)) from.set(e, e.flight.position.clone());
    }
    for (const [e, at] of from) {
      seen.add(e.role);
      assert.equal(e.side, 'rogue');
      const off = Math.min(...sim.greatPieces.map((p) => p.pos.distanceTo(at) - p.reach));
      if (e.role !== 'scrap') assert.ok(off < 80, `a ${e.role} starts ${off.toFixed(0)} off the nearest wreck`);
    }
    assert.ok(from.size > 3);
  }
  for (const role of seen) assert.ok(['dart', 'strafer', 'gunboat', 'reaver', 'scrap'].includes(role), role);
});

test('the tugs wait for a great hull across their way, and it for the ring', () => {
  const sim = squadronSim({ side: 'compact', number: 9, seed: 3, sky: ROGUE_SPACE, wing: 3, capital: 'bastion' }), ring = sim.greatPieces.at(-1);
  sim.invincible = true;
  for (let i = 0; i < 60 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (i % 30 === 0) for (const cap of sim.solidHulls) for (const s of ring.spheres) assert.ok(hullGap(cap, s.pos) > s.radius - 1, 'the ring is in a hull');
  }
});

test('a blast that stirs a gang hurts its ships once, and a tank you set off by one stirs it', () => {
  const lost = (stirred) => {
    const sim = space(), g = gang(sim, 'cutters'), [s] = g.ships;
    if (stirred) sim.gangs.stir('cutters');
    s.dmg.hull = s.dmg.hullMax = 1000;
    const was = s.dmg.hull + s.dmg.shield;
    sim.ordnance.spawn({ kind: 'flak', pos: s.flight.position.clone().add(new Vector3(0, 14, 0)), vel: new Vector3(0, -60, 0), owner: 'player', damage: 600, blast: 30, fuse: 12, life: 0.05 });
    fly(sim, 0.2, away);
    assert.equal(g.state, 'fight');
    return was - s.dmg.hull - s.dmg.shield;
  };
  const once = lost(true), first = lost(false);
  assert.ok(once > 100 && Math.abs(first - once) < 0.35 * once, `${first} at peace, ${once} once stirred`);
  let sim, tank;
  for (let seed = 1; !tank; seed++) { sim = space(seed); tank = sim.asteroids.find((a) => a.alive && a.litter?.kind === 'tank'); }
  const g = gang(sim, 'cutters');
  g.ships[0].dmg.hullMax = g.ships[0].dmg.hull = 5;
  tank.pos.copy(g.ships[0].flight.position).add(new Vector3(0, 25, 0));
  sim.projectiles.spawn({ pos: tank.pos.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -600, 0), damage: 1e4, owner: 'player', life: 0.1, radius: 4 });
  fly(sim, 0.2, away);
  assert.ok(!tank.alive);
  assert.equal(g.state, 'fight');
});

test('one taken over works for its gang no more until it is let go: it burns nobody of yours and holds up no other gang', () => {
  const sim = space(), g = gang(sim, 'cutters'), [s] = g.ships;
  sim.invincible = true;
  sim.gangs.stir('cutters');
  sim.gangs.stir('cutters');
  const next = sim.gangs.crews.find((c) => c.kind === 'cutters' && c.state === 'runs');
  for (const x of g.ships) { x.side = 'compact'; x.friendly = true; }
  fly(sim, 0.1, away);
  assert.ok(g.ships.every((x) => x.alive) && next.state === 'fight');
  for (let i = 0; i < 60; i++) {
    s.flight.position.set(0, 0, 50);
    s.flight.quaternion.set(0, 0, 0, 1);
    fly(sim, DT, away);
    assert.ok(!g.jobs[0].beam.on);
  }
  const [hauler] = gang(sim, 'hauler').ships;
  sim.gangs.stir('hauler');
  hauler.side = 'compact';
  fly(sim, 5, away);
  assert.ok(!sim.gangs.shuns(hauler));
  hauler.side = 'rogue';
  fly(sim, 60, away);
  assert.ok(!hauler.alive, 'let go, it goes on its way out');
});

test('with the hauler gone the carriers take their plates back to the cut and wait there', () => {
  const sim = space(), g = gang(sim, 'carriers');
  sim.gangs.stir('hauler');
  fly(sim, 70, away);
  assert.equal(g.state, 'work');
  g.ships.forEach((s, i) => assert.ok(s.flight.position.distanceTo(new Vector3(...sim.plan.litter.work.carriers[i].from)) < 5, 'at its cut'));
});

test('the hauler is hit where it is drawn, not as one great ball, and is too big to fly through', () => {
  const sim = space(), [s] = gang(sim, 'hauler').ships, f = s.flight;
  const at = (x, y, z) => new Vector3(x, y, z).multiplyScalar(s.radius / 10).applyQuaternion(f.quaternion).add(f.position);
  assert.equal(shipHit(s, at(6, 20, 0), at(6, -20, 0), 0, 1), null, 'past its side, well inside its radius');
  assert.ok(shipHit(s, at(3.45, 20, -7), at(3.45, -20, -7), 0, 1) !== null, 'a rail, near its bow');
  assert.ok(shipHit(s, at(0, 20, 0), at(0, -20, 0), 0, 1) !== null, 'a globe');
  sim.invincible = true;
  fly(sim, 1, at(0, 2.5, 0));
  assert.ok(hullGap(s, sim.player.flight.position) > 0, 'pushed out of it');
});

test('stirred, the hauler flies the way laid clear for it', () => {
  const sim = space(), [s] = gang(sim, 'hauler').ships, way = sim.plan.litter.work.hauler;
  const from = new Vector3(...way.at), dir = new Vector3(...way.out).sub(from).normalize(), off = new Vector3();
  sim.invincible = true;
  sim.gangs.stir('hauler');
  for (let i = 0; i < 60 / DT && s.alive; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    off.copy(s.flight.position).sub(from);
    assert.ok(off.addScaledVector(dir, -off.dot(dir)).length() < 5, `${off.length().toFixed(0)} off it`);
  }
  assert.ok(!s.alive, 'and is away');
});

test('others fly round the hauler\'s hull, though not a carrier going aboard it, and its end is no bigger than a great ship\'s', () => {
  const sim = space(), [s] = gang(sim, 'hauler').ships, [tug] = gang(sim, 'tugs').ships, [carrier] = gang(sim, 'carriers').ships;
  const side = new Vector3(1, 0, 0).applyQuaternion(s.flight.quaternion), out = new Vector3();
  for (const e of [tug, carrier]) {
    e.flight.position.copy(s.flight.position).addScaledVector(side, 110);
    e.flight.velocity.copy(side).multiplyScalar(-40);
  }
  assert.ok(avoidance(tug, sim, out).length() > 1, 'turned off its way, into the hull\'s side');
  const shy = avoidance(carrier, sim, new Vector3()).length();
  carrier.gang = gang(sim, 'carriers');
  assert.ok(avoidance(carrier, sim, out).length() < shy, 'a carrier going aboard does not shy from it');
  sim.invincible = true;
  sim.gangs.stir('hauler');
  const events = [];
  sim.projectiles.spawn({ pos: s.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -600, 0), damage: 1e5, owner: 'player', life: 0.3, radius: 2 });
  for (let i = 0; i < 30 && s.alive; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  assert.ok(events.find((e) => e.type === 'explode' && e.id === s.id).size <= 60);
});
