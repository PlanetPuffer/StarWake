// Space events (docs/superpowers/specs/2026-12-23-space-events-design.md): the solar flare, the comet, and what they share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { seedFor } from '../src/gen/scene.js';
import { createRng } from '../src/core/rng.js';
import { avoidance } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { castFor, lineFor, newWar } from '../src/sim/campaign.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { COMET, FLARE, burnsAt, createSpaceEvents, drawSpaceEvent, freeAt, halfWidth, offCourse, shows, sideWord, spaceEvent } from '../src/sim/spaceevents.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { quiet } from './flightkit.js';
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

/** The first `count` coronas (or what `opts` have) with an event drawn. */
function eventful(count, opts) {
  const out = [];
  for (let seed = 1; out.length < count; seed++) {
    assert.ok(seed < count * 20 + 60, 'events are too rare to find');
    const sim = sector(seed, opts);
    if (sim.space) out.push(sim);
  }
  return out;
}

const line = (events) => events.filter((e) => e.type === 'callout' && e.what === 'space');

/** `sim` with an event showing now (a corona's a flare, any other's a comet), and no fight in it: its waves never come. */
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
  for (const sim of [...eventful(6), ...eventful(6, { environment: 'belt' })]) {
    const again = createSim({ seed: sim.seed, sector: { number: 6, boss: null, mix: SOLO, territory: sim.territory }, ship: sim.ship });
    assert.deepEqual({ ...again.space }, { ...sim.space });
  }
});

test('no kind of sector always has one: at most three in five of those that may do, a corona a flare, the rest a comet more often, in a wave between the first and the last; none before sector 3, nor in a nebula', () => {
  for (const side of ['compact', 'hegemony', null, 'bloom']) for (const environment of ['corona', 'belt', 'wrecks', 'ringed']) {
    const n = { flare: 0, comet: 0 };
    for (let seed = 0; seed < 600; seed++) {
      assert.equal(drawSpaceEvent(createRng(seed), { number: 2, environment, waves: 3, side }), null);
      assert.equal(drawSpaceEvent(createRng(seed), { number: 6, environment: 'nebula', waves: 4, side }), null);
      assert.equal(drawSpaceEvent(createRng(seed), { number: 6, environment, waves: 2, side }), null);
      const e = drawSpaceEvent(createRng(seed), { number: 6, environment, waves: 4, side });
      if (!e) continue;
      n[e.kind]++;
      assert.ok(e.wave === 1 || e.wave === 2);
    }
    const all = n.flare + n.comet;
    assert.ok(all > 90 && all < 365, `${side} ${environment}: ${all} of 600`);
    if (environment === 'corona') assert.equal(n.comet, 0);
    else assert.ok(n.flare > 0.15 * all && n.comet > n.flare, `${side} ${environment}: ${JSON.stringify(n)}`);
  }
});

test('about one run in four to sector 10 draws a flare, and as many a comet, whoever flies it, never in two sectors running', () => {
  for (const side of ['compact', null, 'bloom']) {
    const rng = createRng(3), { campaign } = newWar(3), runs = 160, met = { flare: 0, comet: 0 };
    for (let k = 0; k < runs; k++) {
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, side ? lineFor(campaign, side) : 0, castFor(campaign, side)), before = null;
      const seen = new Set();
      for (;;) {
        const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(3), side }, 'wayfarer') });
        assert.ok(!(before && sim.space), `two running at sector ${run.sector}`);
        before = sim.space;
        if (sim.space) seen.add(sim.space.kind);
        if (run.sector >= 10) break;
        run = advanceRun(run, { cleared: true, pilotLog: {}, flight: sim.flight, space: sim.space, ...quiet() }, rng.pick(routeCards(run)));
      }
      for (const kind of seen) met[kind]++;
    }
    for (const kind of ['flare', 'comet']) assert.ok(met[kind] > 0.15 * runs && met[kind] < 0.37 * runs, `${side}: ${met[kind]} of ${runs} runs met a ${kind}`);
  }
});

test('the debug key brings the kind the sector drew, else its environment\'s', () => {
  const drew = eventful(12, { environment: 'belt' }).map((sim) => {
    const { kind } = sim.space;
    sim.phase = 'held';
    sim.step(DT, controls(sim));
    if (sim.callSpaceEvent()) assert.equal(sim.space.kind, kind);
    return kind;
  });
  assert.ok(drew.includes('flare') && drew.includes('comet'));
  assert.deepEqual([foretold(sector(1)), comet(1)].map((sim) => sim.space.kind), ['flare', 'comet']);
});

test('a boss waits for it to pass, and comes once it has', () => {
  const sim = sector(5, { boss: 'carrier', environment: 'belt' });
  sim.space = null;
  sim.phase = 'held';
  sim.step(DT, controls(sim));
  assert.equal(sim.callSpaceEvent(), true);
  sim.invincible = true;
  sim.phase = 'wave'; // its last wave, all down
  sim.waveIndex = sim.waveTotal - 1;
  const told = (events) => events.some((e) => e.type === 'bossWarning');
  assert.equal(told(held(sim, 10)), false);
  let said = false;
  for (let t = 0; shows(sim.space); t++) {
    assert.ok(t < 140);
    said = told(held(sim, DT * 30));
  }
  said ||= told(held(sim, 0.5));
  assert.equal(said, true, 'said once it has passed');
  assert.equal(sim.boss, null);
  held(sim, 5);
  assert.equal(sim.boss?.role, 'carrier');
});

test('none in an ion storm or with a bounty, a planet, a raid, a battle, a duel, an objective or an incursion; nor with a call or a rival flight', () => {
  const squad = { mates: matesAt('compact', 'regular', 4) };
  const refused = {
    ion: { twist: 'ion' }, bounty: { twist: 'bounty' }, 'after one': { afterEvent: true }, planet: { planet: true, leg: 'space' }, raid: { capital: 'bastion' },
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
function alone({ bodies = [], hulls = [], hulks = [], hand = 1, starAt = new Vector3(0, 0, -1500) } = {}) {
  const star = { kind: 'star', pos: starAt, radius: 200, harm: 500 }, burned = [], said = [];
  const flight = { position: new Vector3(), quaternion: new Quaternion() };
  const sim = { space: spaceEvent({ kind: 'flare', wave: 1, hand }), phase: 'wave', waveIndex: 1, player: { alive: true, landing: null, flight }, enemies: [], wing: [], freighters: [] };
  const events = createSpaceEvents({ sim, star, bodies: [star, ...bodies], solids: (each) => hulls.forEach((h) => each(h.pos, h.radius, h.velocity ?? new Vector3())), hulks, rocks: [], plough() {}, burn: (s, share) => burned.push([s, share]), say: (t) => said.push(t) });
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
  const wreck = alone({ hulks: [hull] });
  wreck.run(6.1);
  assert.deepEqual(wreck.e.dir, free.e.dir, 'fire crosses a dead wreck');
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

// ---- the comet ----

const ICE = ['belt', 'wrecks', 'ringed'];
const comet = (seed = 1, opts = {}) => foretold(sector(seed, { environment: ICE[seed % 3], ...opts }));

/** `sim` for `seconds`, you held at `at()` (nowhere: left to drift), `press` your controls; everything that happened. */
function held(sim, seconds, at = null, press = {}) {
  const events = [], f = sim.player.flight;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    if (at) f.position.copy(at());
    sim.step(DT, controls(sim, press));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** The point of comet `e`'s trail `along` it and `out` from its middle line. */
function inTrail(e, along, out = 0) {
  const side = new Vector3(0, 1, 0).cross(e.dir).normalize();
  return e.from.clone().addScaledVector(e.dir, along).addScaledVector(side, out);
}

test('a comet comes at 80 a second and passes 230 to one side of the way you fly 8 s on, you never in its trail as it shows, in 200 sectors', () => {
  const sides = {};
  for (let seed = 1; seed <= 200; seed++) {
    const sim = comet(seed), e = sim.space, f = sim.player.flight, by = e.from.clone().addScaledVector(e.rock.velocity, COMET.warn);
    assert.equal(e.phase, 'warn');
    assert.equal(e.kind, 'comet');
    assert.ok(Math.abs(e.rock.velocity.length() - COMET.speed) < 1e-9);
    assert.equal(freeAt(e, f.position), false);
    assert.ok(Math.abs(by.distanceTo(f.position) - COMET.beside) < 1e-6, `seed ${seed}: ${by.distanceTo(f.position)} off`);
    const word = sideWord(f, by);
    sides[word] = (sides[word] ?? 0) + 1;
    by.sub(f.position);
    assert.ok(Math.abs(by.dot(e.dir)) < 1e-6, 'its nearest');
    assert.ok(Math.abs(by.dot(forwardOf(f.quaternion, new Vector3()))) < 1e-6 * COMET.beside, 'square to the way you fly');
  }
  assert.ok(sides['right side'] > 160 && sides['left side'] + sides['right side'] > 190, JSON.stringify(sides));
});

test('flown straight on, at any speed, you meet neither its lump nor its trail', () => {
  for (const speed of [8, 20, 34, 60, 150]) for (let seed = 1; seed <= 12; seed++) {
    const sim = comet(seed), e = sim.space, at = sim.player.flight.position.clone(), way = forwardOf(sim.player.flight.quaternion, new Vector3());
    for (let t = 0; t < 40; t += 0.1) {
      assert.equal(freeAt(e, at), false, `seed ${seed} at ${speed}, ${t.toFixed(1)} s`);
      assert.ok(at.distanceTo(e.from) >= COMET.beside - 1e-6);
      at.addScaledVector(way, speed * 0.1);
      e.from.addScaledVector(e.rock.velocity, 0.1);
    }
  }
});

test('it is laid clear of planets, the star\'s heat and derelict hulks, all the way it goes', () => {
  let hulks = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const sim = comet(seed), e = sim.space;
    for (let i = 0; e.phase !== 'over'; i++) {
      assert.ok(i < 80 / DT, 'it never leaves');
      if (i % 30 === 0) {
        for (const b of sim.bodies) assert.ok(offCourse(e, b.pos) > b.harm + COMET.far, `seed ${seed}: ${b.kind}`);
        for (const h of sim.hulks) assert.ok(h.pos.distanceTo(e.from) > h.radius + COMET.radius, `seed ${seed}: a hulk`);
      }
      e.t += DT;
      e.from.addScaledVector(e.rock.velocity, DT);
      if (e.from.dot(e.dir) < -(sim.plan.arena + COMET.tail)) e.phase = 'over';
    }
    hulks += sim.hulks.length;
  }
  assert.ok(hulks > 0);
});

test('it is there once it is beside you, crosses in under a minute, and is gone with the last of its trail', () => {
  const sim = comet(1), e = sim.space, { rock } = e, near = [];
  sim.invincible = true;
  held(sim, COMET.warn - 0.1);
  assert.equal(e.phase, 'warn');
  held(sim, 0.2);
  assert.equal(e.phase, 'on');
  let t = COMET.warn;
  for (; e.phase === 'on' && t < 70; t += 1) held(sim, 1);
  assert.equal(e.phase, 'over');
  assert.ok(t > 40 && t < 60, `${t} s`);
  assert.ok(inTrail(e, COMET.tail).length() >= sim.plan.arena - 2);
  held(sim, DT);
  assert.equal(e.rock, null);
  sim.obstacleGrid.query(e.from, 1, near);
  assert.equal(near.includes(rock), false);
  assert.equal(freeAt(e, inTrail(e, 300)), false);
});

test('in its trail your gauge fills while you boost, and at once when you stop; beside it, it drains', () => {
  for (const [out, inside] of [[-5, true], [5, false]]) {
    const sim = comet(2), e = sim.space, f = sim.player.flight, rate = sim.playerParams;
    sim.invincible = true;
    f.boost = 40;
    const at = () => inTrail(e, 500, halfWidth(e, 500 / e.length) + out);
    held(sim, 1, at, { boost: true });
    assert.equal(f.boosting, true);
    const gained = f.boost - 40;
    assert.ok(Math.abs(gained - (inside ? rate.boostRefill : -rate.boostDrain)) < 2, `${gained} in a second, ${out} off its edge`);
    const was = f.boost;
    held(sim, 0.5, at);
    assert.equal(f.boost > was + 5, inside, 'no wait to fill in it');
  }
});

test('a raider and a wingman fill in it as you do', () => {
  const sim = comet(2), e = sim.space, raider = sim.spawnEnemy('dart', inTrail(e, 600)), mate = sim.callBeacon()[0];
  raider.arrival = 0;
  raider.flight.boost = 10;
  raider.flight.boosting = true;
  const was = raider.flight.boost;
  raider.flight.position.copy(inTrail(e, 600));
  mate.arrival = 0;
  mate.flight.position.copy(inTrail(e, 700));
  mate.flight.refillTimer = 5;
  sim.step(DT, controls(sim));
  assert.ok(raider.flight.boost > was - raider.params.boostDrain * DT, `${raider.flight.boost}`);
  assert.equal(mate.flight.refillTimer, 0, 'no wait to fill');
});

test('everyone steers round its lump', () => {
  for (const role of ['dart', 'frigate']) {
    const sim = comet(1), e = sim.space, push = new Vector3(), s = sim.spawnEnemy(role, new Vector3());
    s.arrival = 0;
    sim.bodies.length = 0;
    sim.asteroids.forEach((a) => { a.alive = false; });
    held(sim, DT); // the lump in its place among the rocks
    s.flight.position.copy(e.from).addScaledVector(e.dir, -COMET.radius - 120).add(new Vector3(0, 5, 0));
    s.flight.velocity.copy(e.dir).multiplyScalar(5); // it comes at one who hardly moves, a little over its middle
    assert.ok(avoidance(s, sim, push).y > 0.2, `${role} pushed ${push.toArray()}`);
    s.flight.position.y += 300;
    assert.equal(avoidance(s, sim, push).length(), 0);
  }
});

test('its lump is a rock: it breaks the rocks it meets, stops shots, and flown into it hurts by how fast you close', () => {
  const sim = comet(1), e = sim.space, p = sim.player;
  sim.invincible = false;
  const rock = sim.asteroids.find((a) => a.alive && a.radius > 6);
  rock.pos.copy(e.from).addScaledVector(e.dir, -60);
  const hulk = sim.addWreck(e.from.clone().addScaledVector(e.dir, -90), 12);
  held(sim, 1);
  assert.equal(hulk.alive, false, 'a wreck hulk too');
  assert.equal(rock.alive && rock.pos.distanceTo(e.from) < 60, false, 'ploughed through');
  const bolt = sim.projectiles.spawn({ pos: e.from.clone().addScaledVector(e.dir, -100), vel: e.dir.clone().multiplyScalar(400), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  const hits = held(sim, 0.3).filter((x) => x.type === 'hit');
  assert.ok(hits.some((h) => h.pos.distanceTo(e.from) < COMET.radius + 40), 'a shot stops on it');
  assert.equal(bolt?.active ?? false, false);
  /** What a ship at `v` along the comet's way loses as the lump runs into it from behind. */
  const struck = (v) => {
    p.dmg.shield = p.dmg.shieldMax;
    p.flight.position.copy(e.from).addScaledVector(e.dir, -(COMET.radius + 1));
    p.flight.velocity.copy(e.dir).multiplyScalar(-v);
    p.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), e.dir.clone().negate());
    held(sim, 0.1);
    return p.dmg.shieldMax - p.dmg.shield;
  };
  const still = struck(10), along = struck(COMET.speed - 5);
  assert.ok(still > 20, `standing in its way: ${still}`);
  assert.ok(along <= 5, `keeping pace: ${along}`);
});

test('its line, once, names the side it passes on; it never burns, and a flare never frees', () => {
  const sim = sector(1, { environment: 'belt' });
  sim.space = null;
  sim.callSpaceEvent();
  assert.deepEqual(line(sim.drainEvents()).map((l) => l.text), ['Comet passing, right side. Boost is free in its trail.']);
  assert.equal(line(held(sim, 3)).length, 0);
  assert.equal(burnsAt(sim.space, inTrail(sim.space, 300)), false);
  const flare = burning(foretold());
  assert.equal(freeAt(flare.space, onCourse(flare, alongOf(flare), 0)), false);
});

const OFF = new Vector3(0, 3000, 0); // a star well out of a comet's way

test('with something in its way beside you it comes at a slant, else on your other side; with no room at all it does not come', () => {
  const round = (hulls, hulks = []) => {
    const s = alone({ hulls, hulks, starAt: OFF });
    Object.assign(s.sim, { plan: { arena: 1600 }, space: spaceEvent({ kind: 'comet', wave: 1, hand: 1, climb: 0 }) });
    s.run(6.1);
    return s;
  };
  const words = (s) => s.said[0]?.match(/passing, (.+)\./)[1].split('.')[0];
  const free = round([]);
  assert.equal(words(free), 'right side');
  assert.ok(free.sim.space.dir.distanceTo(new Vector3(0, 0, -1)) < 1e-9, 'towards you');
  const slanted = round([{ pos: new Vector3(230, 0, 600), radius: 30 }]);
  assert.equal(words(slanted), 'right side');
  assert.ok(round([], [{ pos: new Vector3(230, 0, 600), radius: 30 }]).sim.space.dir.z > -0.99, 'clear of a wreck too');
  assert.ok(slanted.sim.space.dir.z > -0.99);
  assert.equal(words(round([{ pos: new Vector3(260, 0, 0), radius: 200 }])), 'left side');
  assert.equal(round([{ pos: new Vector3(), radius: 460 }]).said.length, 0);
});

test('a capital ship under way is allowed for where it will be, not where it is', () => {
  /** The nearest the lump comes to a hull at `pos` sailing at `velocity`, of a comet laid with it there. */
  const nearest = (pos, velocity) => {
    const hull = { pos: pos.clone(), radius: 60, velocity }, s = alone({ hulls: [hull], starAt: OFF });
    let least = Infinity;
    Object.assign(s.sim, { plan: { arena: 1600 }, space: spaceEvent({ kind: 'comet', wave: 1, hand: 1, climb: 0 }) });
    s.run(6.1);
    for (let t = 0; t < 30; t += DT) {
      s.run(DT);
      hull.pos.addScaledVector(velocity, DT);
      least = Math.min(least, hull.pos.distanceTo(s.sim.space.from));
    }
    return least;
  };
  const still = nearest(new Vector3(60, 0, 600), new Vector3());
  assert.ok(Math.abs(still - 170) < 1, `${still}: as laid beside it`);
  const sailing = nearest(new Vector3(60, 0, 600), new Vector3(7, 0, 0)); // into the way of that very course
  assert.ok(sailing > COMET.radius + 60 + 30, `${sailing}`);
});

test('a pilot who fights on is over a second in its trail, over 24 seeds, and one who rides it boosts for nothing for most of its crossing', () => {
  const seconds = { on: [], ride: [] };
  for (const style of Object.keys(seconds)) for (let seed = 1, met = 0; met < (style === 'on' ? 24 : 6); seed++) {
    const hands = seed % 2 ? 'average' : 'good', sim = stage({ seed, number: 4 + (seed % 3) * 4, hands, environment: ICE[seed % 3] });
    if (sim.space?.kind !== 'comet') continue;
    met++;
    sim.space.wave = 0; // in its first wave, to be done sooner
    const r = fly(sim, pilot(style, hands, seed), { eventOnly: true });
    seconds[style].push(style === 'on' ? r.inside : r.free);
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(mean(seconds.on) > 1, `${mean(seconds.on).toFixed(1)} s in it, fighting on`);
  assert.ok(mean(seconds.ride) > 20, `${mean(seconds.ride).toFixed(1)} s of free boost riding it`);
});
