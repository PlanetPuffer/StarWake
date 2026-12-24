// Space events (docs/superpowers/specs/2026-12-23-space-events-design.md): the solar flare, and what every event shares.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { seedFor } from '../src/gen/scene.js';
import { createRng } from '../src/core/rng.js';
import { avoidance } from '../src/sim/ai.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { FLARE, burnsAt, createSpaceEvents, drawSpaceEvent, offCourse, shows, spaceEvent } from '../src/sim/spaceevents.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { fly, pilot, stage } from './spacekit.js';
import { matesAt } from './handskit.js';
import { DT, controls } from './simkit.js';

const SOLO = Object.freeze({ kind: 'solo' });

/** Sector `number` in `environment` as a run meets it: boss-less open space, or as `changes` have it. */
function sector(seed, { environment = 'corona', number = 6, side = 'compact', mates = [], cast = [], ...changes } = {}) {
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, cast, mates), sector: number, boss: null, planet: false, twist: null, capital: null, battle: null,
    mix: SOLO, territory: fillTerritory('rival1', side, 'hegemony'), sectorSeed: seedFor(environment, seed * 1000), ...changes,
  };
  return createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }, 'wayfarer') });
}

/** The first `count` coronas with an event drawn. */
function eventful(count, opts) {
  const out = [];
  for (let seed = 1; out.length < count; seed++) {
    assert.ok(seed < count * 12 + 60, 'events are too rare to find');
    const sim = sector(seed, opts);
    if (sim.space) out.push(sim);
  }
  return out;
}

const line = (events) => events.filter((e) => e.type === 'callout' && e.what === 'space');

/** `sim` with a flare showing now, and no fight in it: its waves never come. */
function foretold(sim = sector(1)) {
  sim.space = null;
  sim.phase = 'held';
  sim.step(DT, controls(sim));
  sim.drainEvents();
  assert.equal(sim.callSpaceEvent(), true);
  return sim;
}

/** `sim` on to `seconds` past the flare's lighting, you held where you are. */
function burning(sim, seconds = 8) {
  const at = sim.player.flight.position.clone();
  while (!(sim.space.phase === 'on' && sim.space.t >= seconds)) {
    sim.player.flight.position.copy(at);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  return sim;
}

/** A point `along` the course and `out` from its middle, on the side away from you. */
function onCourse(sim, along, out) {
  const e = sim.space, away = new Vector3();
  offCourse(e, sim.player.flight.position, Infinity, away);
  return e.from.clone().addScaledVector(e.dir, along).addScaledVector(away.normalize(), -out);
}
const alongOf = (sim) => sim.player.flight.position.clone().sub(sim.space.from).dot(sim.space.dir);

test('the same seed gives the same event', () => {
  for (const sim of eventful(6)) {
    const again = createSim({ seed: sim.seed, sector: { number: 6, boss: null, mix: SOLO, territory: sim.territory }, ship: sim.ship });
    assert.deepEqual({ ...again.space }, { ...sim.space });
  }
});

test('two coronas in three have one, in a wave between the first and the last; none before sector 3, nor anywhere else', () => {
  let n = 0;
  for (let seed = 0; seed < 600; seed++) {
    const e = drawSpaceEvent(createRng(seed), { number: 6, environment: 'corona', waves: 4 });
    if (!e) continue;
    n++;
    assert.ok(e.wave === 1 || e.wave === 2);
  }
  assert.ok(Math.abs(n / 600 - 2 / 3) < 0.06, `${n} of 600`);
  for (let seed = 0; seed < 60; seed++) {
    assert.equal(drawSpaceEvent(createRng(seed), { number: 2, environment: 'corona', waves: 3 }), null);
    for (const environment of ['belt', 'ringed', 'nebula', 'wrecks']) assert.equal(drawSpaceEvent(createRng(seed), { number: 6, environment, waves: 4 }), null);
  }
});

test('none with a boss, a twist, a planet, a raid, a battle, a duel, an objective or an incursion; nor with a call or a rival flight', () => {
  const squad = { mates: matesAt('compact', 'regular', 4) };
  const refused = {
    boss: { boss: 'carrier' }, twist: { twist: 'ion' }, planet: { planet: true, leg: 'space' }, raid: { capital: 'bastion' },
    battle: { mix: { kind: 'battle', wing: 4 }, battle: { rival: 'hegemony' }, ...squad }, duel: { mix: { kind: 'squadron', role: 'attack', wing: 3, duel: { theirs: 3 } }, ...squad },
    escort: { mix: { kind: 'escort', wing: 0 } }, defend: { mix: { kind: 'defend', wing: 0 }, territory: fillTerritory('yours', 'compact', 'hegemony') }, intercept: { mix: { kind: 'intercept', wing: 0 } },
    trap: { leg: 'trap', snared: true }, 'past a trap': { snared: true }, 'dead ship': { deadShip: true },
    incursion: { territory: fillTerritory('rival2', 'compact', 'hegemony') },
  };
  for (const [name, changes] of Object.entries(refused)) for (let seed = 1; seed <= 6; seed++) assert.equal(sector(seed, changes).space, null, name);
  let calls = 0, flights = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const sim = sector(seed, { cast: castFor(newWar(seed).campaign, 'compact') });
    if (sim.distress) calls++;
    if (sim.flight) flights++;
    if (sim.distress || sim.flight) assert.equal(sim.space, null);
  }
  assert.ok(calls > 0 && flights > 0, `${calls} calls and ${flights} flights met`);
});

test('it comes 6 s into its wave, beside you: its near edge 160 to one side, in 200 coronas', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const sim = foretold(sector(seed)), e = sim.space, at = sim.player.flight.position;
    assert.equal(e.phase, 'warn');
    assert.ok(Math.abs(offCourse(e, at) - (FLARE.radius + FLARE.beside)) < 1e-6, `seed ${seed}: ${offCourse(e, at)} off`);
    assert.equal(burnsAt(e, at), false);
  }
  const [sim] = eventful(1), e = sim.space;
  sim.invincible = true;
  let into = 0;
  for (let i = 0; i < 400 / DT && e.phase === 'idle'; i++) {
    if (sim.waveIndex === e.wave && sim.phase === 'wave') into += DT;
    else sim.killAllEnemies?.();
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.equal(e.phase, 'warn');
  assert.ok(Math.abs(into - 6) < 0.05, `${into} s in`);
});

test('it shows for 8 s and harms nobody, then the fire runs out from the star, burns, dies down harmless, and is gone', () => {
  const sim = foretold(), e = sim.space, p = sim.player;
  sim.invincible = false;
  const inside = onCourse(sim, alongOf(sim), 0), full = p.dmg.shield + p.dmg.hull;
  const hold = (seconds) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      p.flight.position.copy(inside);
      p.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      sim.drainEvents();
    }
  };
  hold(7.9);
  assert.equal(e.phase, 'warn');
  hold(0.2);
  assert.equal(e.phase, 'on');
  assert.equal(p.dmg.shield + p.dmg.hull, full, 'the fire has not reached you');
  hold(alongOf(sim) / FLARE.speed + 1);
  assert.ok(p.dmg.shield + p.dmg.hull < full);
  while (e.t < FLARE.last - FLARE.fade) hold(DT);
  const left = p.dmg.hull + p.dmg.shield;
  assert.ok(left > full * 0.5 && left < full * 0.7, `${left / full} of the ship left, sitting in it throughout`);
  hold(2.9);
  assert.ok(p.dmg.hull + p.dmg.shield >= left);
  hold(0.2);
  assert.equal(e.phase, 'over');
  assert.equal(shows(e), false);
});

test('a second in it costs 2.5% of a full ship, shield first, and holds the shield down; one beside it costs nothing', () => {
  for (const [out, share] of [[FLARE.radius - 1, 0.025], [FLARE.radius + 1, 0]]) {
    const sim = burning(foretold()), p = sim.player, all = p.dmg.shieldMax + p.dmg.hullMax + p.dmg.fleshMax;
    sim.invincible = false;
    p.dmg.shield = p.dmg.shieldMax;
    p.dmg.hull = p.dmg.hullMax;
    const at = onCourse(sim, alongOf(sim), out), events = [];
    for (let i = 0; i < 60; i++) {
      p.flight.position.copy(at);
      p.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      events.push(...sim.drainEvents());
    }
    assert.ok(Math.abs((p.dmg.shieldMax - p.dmg.shield) / all - share) < 1e-3, `${(p.dmg.shieldMax - p.dmg.shield) / all} at ${out}`);
    assert.equal(p.dmg.hull, p.dmg.hullMax);
    assert.equal(events.some((e) => e.type === 'playerHit'), false, 'no blow flashes the screen');
    if (share) assert.ok(p.dmg.regenTimer > 0);
  }
});

test('it burns a raider and a wingman as it burns you, and pays nobody for what dies in it', () => {
  const sim = burning(foretold(sector(3))), at = onCourse(sim, alongOf(sim), 0);
  const raider = sim.spawnEnemy('dart', at), mate = sim.callBeacon()[0];
  for (const s of [raider, mate]) {
    assert.ok(s);
    s.arrival = 0;
    s.stun = 100;
    s.dmg.shield = s.dmg.shieldMax;
  }
  const lost = (s) => (s.dmg.shieldMax + s.dmg.hullMax - s.dmg.shield - s.dmg.hull) / (s.dmg.shieldMax + s.dmg.hullMax);
  const was = [lost(raider), lost(mate)];
  for (let i = 0; i < 60; i++) {
    for (const s of [raider, mate]) {
      s.flight.position.copy(at).addScaledVector(sim.space.dir, s === mate ? 60 : 0);
      s.flight.velocity.set(0, 0, 0);
    }
    sim.step(DT, controls(sim));
  }
  assert.ok(Math.abs(lost(raider) - was[0] - 0.025) < 2e-3, `${lost(raider)}`);
  assert.ok(Math.abs(lost(mate) - was[1] - 0.025) < 2e-3, `${lost(mate)}`);
  const { score, kills } = sim;
  raider.dmg.shield = 0;
  raider.dmg.hull = 0.01;
  raider.flight.position.copy(at);
  sim.step(DT, controls(sim));
  assert.equal(raider.alive, false);
  assert.deepEqual([sim.score, sim.kills], [score, kills]);
});

test('one line, once, in the comms: the side it names is the side it is on', () => {
  const words = { 'left side': [-1, 0, 0], 'right side': [1, 0, 0], above: [0, 1, 0], below: [0, -1, 0], ahead: [0, 0, -1], behind: [0, 0, 1] };
  const heard = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const sim = sector(seed), f = sim.player.flight, r = createRng(seed);
    sim.space = null;
    f.quaternion.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize();
    sim.callSpaceEvent();
    const events = sim.drainEvents();
    const said = line(events);
    assert.equal(said.length, 1);
    const [, word] = /^Flare coming off the star, (.+)\. Stay clear of it\.$/.exec(said[0].text);
    heard.add(word);
    const away = new Vector3();
    offCourse(sim.space, f.position, Infinity, away);
    away.negate().normalize().applyQuaternion(f.quaternion.clone().invert());
    assert.ok(away.dot(new Vector3(...words[word])) >= 1 / Math.sqrt(3) - 1e-6, `${word}: ${away.toArray()}`);
    for (let i = 0; i < 120; i++) sim.step(DT, controls(sim));
    assert.equal(line(sim.drainEvents()).length, 0);
  }
  assert.equal(heard.size, 6, [...heard].join(', '));
});

test('a squadmate says it if you have one; else your side\'s control where your side is; else your own ship', () => {
  const said = (sim, seconds = 0) => {
    sim.space = null;
    for (let i = 0; i < seconds / DT; i++) sim.step(DT, controls(sim));
    sim.drainEvents();
    assert.equal(sim.callSpaceEvent(), true);
    return line(sim.drainEvents())[0].name;
  };
  assert.equal(said(sector(2)), 'Wayfarer');
  assert.equal(said(sector(2, { territory: fillTerritory('yours', 'compact', 'hegemony') })), 'Compact control');
  let home = null;
  for (let seed = 1; !home?.home && seed < 20; seed++) home = sector(seed, { mix: { kind: 'squadron', role: 'attack', wing: 0, capital: 'meridian' } });
  assert.equal(said(home), 'Compact control');
  assert.equal(said(sector(2, { side: 'bloom', territory: fillTerritory('yours', 'bloom', 'hegemony') })), 'Wayfarer');
  const squad = sector(2, { mates: matesAt('compact', 'regular', 2), mix: { kind: 'squadron', role: 'attack', wing: 2 } });
  assert.equal(said(squad, 3), squad.wing.find((w) => w.mate).callsign);
});

test('it is laid clear of your side\'s capital ship', () => {
  let stood = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const sim = sector(seed, { mates: matesAt('compact', 'regular', 2), mix: { kind: 'squadron', role: 'attack', wing: 2, capital: 'meridian' } });
    if (!sim.home) continue;
    for (let i = 0; i < 2; i++) sim.step(DT, controls(sim));
    sim.space = null;
    if (!sim.callSpaceEvent()) continue;
    stood++;
    const { cap } = sim.home;
    for (const s of cap.hull.solids) {
      const at = new Vector3().copy(s.center).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
      assert.ok(offCourse(sim.space, at) > FLARE.radius + s.extent, `seed ${seed}`);
    }
  }
  assert.ok(stood >= 10, `${stood} of 20 found room`);
});

test('a raider steers round it from the moment it shows, and follows you in', () => {
  const sim = foretold(), p = sim.player, e = sim.space, along = alongOf(sim);
  const raider = sim.spawnEnemy('dart', onCourse(sim, along, FLARE.radius + 40)), push = new Vector3();
  raider.arrival = 0;
  const inward = onCourse(sim, along, 0).sub(raider.flight.position).normalize();
  raider.flight.velocity.copy(inward).multiplyScalar(60);
  sim.bodies.length = 0;
  sim.obstacleGrid.clear();
  assert.ok(avoidance(raider, sim, push).dot(inward) < -0.3, `pushed ${push.dot(inward)}`);
  p.flight.position.copy(onCourse(sim, along, 0));
  assert.equal(avoidance(raider, sim, push).length(), 0, 'you are in it: it comes after you');
  e.phase = 'over';
  p.flight.position.copy(onCourse(sim, along, -400));
  assert.equal(avoidance(raider, sim, push).length(), 0);
});

test('over 30 seeds the flare takes under 2% of a full ship from a pilot who fights on as if it were not there', () => {
  let burned = 0, met = 0;
  for (let seed = 1; met < 30; seed++) {
    const o = { seed, number: 4 + (seed % 3) * 4, hands: seed % 2 ? 'average' : 'good' }, sim = stage(o);
    if (!sim.space) continue;
    met++;
    sim.space.wave = 0; // in its first wave, to be done sooner
    burned += fly(sim, pilot('on', o.hands, seed), { eventOnly: true }).burned;
    assert.equal(shows(sim.space), false);
  }
  assert.ok(burned / met < 0.02, `${(100 * burned / met).toFixed(1)}%`);
});

/** The event's own part, with no world round it: a star 1,500 off, you at the middle, the `burned` ships and what is `said`. */
function alone({ bodies = [], hulls = [], hand = 1 } = {}) {
  const star = { kind: 'star', pos: new Vector3(0, 0, -1500), radius: 200 }, burned = [], said = [];
  const flight = { position: new Vector3(), quaternion: new Quaternion() };
  const sim = { space: spaceEvent({ kind: 'flare', wave: 1, hand }), phase: 'wave', waveIndex: 1, player: { alive: true, landing: null, flight }, enemies: [], wing: [], freighters: [] };
  const events = createSpaceEvents({ sim, star, bodies: [star, ...bodies], solids: (each) => hulls.forEach((h) => each(h.pos, h.radius)), burn: (s, share) => burned.push([s, share]), say: (t) => said.push(t) });
  return { sim, e: sim.space, burned, said, run: (seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) events.step(DT); } };
}

test('it waits while you land, are too near the star for a course beside you, or have no room; its other side is taken first', () => {
  const landing = alone();
  landing.sim.player.landing = {};
  landing.run(8);
  assert.equal(landing.e.phase, 'idle');
  landing.sim.player.landing = null;
  landing.run(6.1);
  assert.equal(landing.e.phase, 'warn');
  const near = alone();
  near.sim.player.flight.position.set(0, 0, -1200);
  near.run(8);
  assert.equal(near.e.phase, 'idle');
  near.sim.player.flight.position.set(0, 0, 0);
  near.run(1.1);
  assert.deepEqual([near.e.phase, near.said.length], ['warn', 1]);
  const free = alone();
  free.run(6.1);
  const mid = free.e.from.clone().addScaledVector(free.e.dir, free.e.from.length()), hull = { pos: mid, radius: 50 };
  const other = alone({ hulls: [hull] });
  other.run(6.1);
  assert.equal(Math.sign(other.e.dir.x), -Math.sign(free.e.dir.x));
  const shut = alone({ hulls: [hull, { pos: mid.clone().setX(-mid.x), radius: 50 }] });
  shut.run(20);
  assert.deepEqual([shut.e.phase, shut.said.length], ['idle', 0]);
});

test('it ends at a planet in its way, clear of its side too', () => {
  const free = alone();
  free.run(6.1);
  const { from, dir, length } = free.e, across = new Vector3(0, 1, 0);
  for (const off of [0, 250]) {
    const planet = { kind: 'planet', pos: from.clone().addScaledVector(dir, length - 100).addScaledVector(across, off), radius: 100 }, met = alone({ bodies: [planet] });
    met.run(6.1);
    assert.equal(met.e.phase, 'warn');
    assert.ok(met.e.length < length - 100, `${met.e.length} of ${length}`);
    for (let a = 0; a < met.e.length; a += 10) assert.ok(from.clone().addScaledVector(dir, a).distanceTo(planet.pos) >= planet.radius + FLARE.radius - 1e-6, `${off}: ${a}`);
  }
});

test('it burns whoever is in it, a freighter too, and no part mounted on a hull', () => {
  const { sim, e, burned, run } = alone();
  run(6 + FLARE.warn + 10);
  const at = (out) => ({ position: e.from.clone().addScaledVector(e.dir, 900).add(new Vector3(0, out, 0)) });
  const ship = (more) => ({ alive: true, mount: null, flight: at(0), ...more });
  const raider = ship(), mate = ship(), freighter = ship(), part = ship({ mount: {} }), wreck = ship({ alive: false }), beside = ship({ flight: at(FLARE.radius + 1) });
  sim.enemies.push(raider, part, wreck, beside);
  sim.wing.push(mate);
  sim.freighters.push(freighter);
  run(DT);
  assert.deepEqual(burned.map(([s]) => s), [raider, mate, freighter]);
  assert.ok(burned.every(([, share]) => share === FLARE.burn * DT));
});

test('a pilot follows their foe in and else stays out; a raider after another ship follows that one; a freighter follows nobody', () => {
  const sim = foretold(), along = alongOf(sim), edge = onCourse(sim, along, FLARE.radius + 10), push = new Vector3();
  sim.bodies.length = 0;
  sim.obstacleGrid.clear();
  const raider = sim.spawnEnemy('dart', edge), mate = sim.callBeacon()[0], prey = sim.spawnEnemy('dart', onCourse(sim, along, 0));
  for (const s of [raider, mate, prey]) s.arrival = 0;
  const pushed = (ship, velocity = sim.space.dir) => {
    ship.flight.position.copy(edge);
    ship.flight.velocity.copy(velocity);
    return avoidance(ship, sim, push).length() > 0;
  };
  mate.mind.foe = null;
  assert.equal(pushed(mate), true);
  mate.mind.foe = prey;
  assert.equal(pushed(mate), false);
  assert.equal(pushed(raider), true);
  raider.ai.quarry = prey;
  assert.equal(pushed(raider), false);
  assert.equal(pushed({ ...mate, mind: undefined, freighter: true }), true);
  raider.ai.quarry = null;
  edge.copy(onCourse(sim, along, FLARE.radius + 120));
  assert.equal(pushed(raider), false, 'well clear of it');
  assert.equal(pushed(raider, onCourse(sim, along, 0).sub(edge).setLength(90)), true, 'bound for it');
});
