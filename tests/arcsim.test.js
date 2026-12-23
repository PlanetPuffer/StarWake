// The Arc caster's leaps in the sim (docs/superpowers/specs/2026-12-07-new-primaries-design.md §1, §6, §8): the bolt
// strikes one ship and leaps on to the nearest foes of its shooter, weaker each time, never to what a leap may not
// take (the game's later rules: closed parts, a jammed gear, a ring, a rival you have terms with).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { createDome } from '../src/sim/domes.js';
import { nearestFoe, shotChunks } from '../src/sim/broadphase.js';
import { createRng } from '../src/core/rng.js';
import { CHAIN_FINDS } from '../src/sim/guns.js';
import { DT, arena, controls, landed } from './simkit.js';

const ARC = statsFor('arccaster', 1); // 8 a strike, 2 leaps of 120 at most, 0.75 a leap
const HULL = 1e6;

/** A dart held at (x, 0, z), stunned, with no shield and a deep hull. */
function held(sim, x, z, role = 'dart') {
  const e = landed(sim.spawnEnemy(role, new Vector3(x, 0, z)));
  e.stun = 100;
  e.dmg.hull = e.dmg.hullMax = HULL;
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.flesh = e.dmg.fleshMax = 0;
  return e;
}

/** One arc bolt of `owner`'s from in front of ship `e`, straight at it; the step it lands, its `arc` events returned. */
function strike(sim, e, { owner = 'player', pierce = 1, leaps = ARC.leaps, holding = sim.enemies } = {}) {
  const at = holding.map((x) => [x, x.flight.position.clone()]);
  sim.projectiles.spawn({
    pos: e.flight.position.clone().add(new Vector3(0, 0, 30)), vel: new Vector3(0, 0, -ARC.speed), damage: ARC.damage, owner, life: 0.1,
    radius: 0.6, kind: 'arc', damageKind: 'energy', pierce, leaps, leap: ARC.leap, falloff: ARC.falloff,
  });
  const events = [];
  for (let i = 0; i < 3; i++) {
    for (const [x, p] of at) { x.flight.position.copy(p); x.flight.velocity.set(0, 0, 0); }
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events.filter((ev) => ev.type === 'arc');
}

/** Ship `e` as a named pilot's, as parley.js reads one. */
const named = (e) => { e.pilot = { id: `p${e.id}`, side: e.side, callsign: 'RUNE', breakT: 0 }; };

/** What each ship lost. */
const lost = (ships) => ships.map((e) => HULL - e.dmg.hull);

test('a bolt strikes one ship and leaps to the nearest within reach, then on from that one, each at three quarters of the last', () => {
  const sim = arena();
  const first = held(sim, 0, -100), near = held(sim, 40, -100), far = held(sim, -60, -100), beyond = held(sim, 130, -100);
  const arcs = strike(sim, first);
  const [a, b, c, d] = lost([first, near, far, beyond]);
  assert.ok(a > 0);
  assert.ok(Math.abs(b / a - ARC.falloff) < 1e-9, `the first leap ${b / a}`);
  // from `near`, `beyond` is 90 off and `far` 100: it goes on from the ship just struck, not from the first
  assert.ok(Math.abs(d / a - ARC.falloff ** 2) < 1e-9, `the second leap ${d / a}`);
  assert.equal(c, 0, 'no third leap at level 1');
  assert.equal(arcs.length, 2);
  assert.ok(arcs[0].from.distanceTo(first.flight.position) < 1e-9 && arcs[0].to.distanceTo(near.flight.position) < 1e-9);
  assert.ok(arcs[1].from.distanceTo(near.flight.position) < 1e-9 && arcs[1].to.distanceTo(beyond.flight.position) < 1e-9);
  assert.equal(arcs[0].owner, 'player');
});

test('a lone ship takes the strike only, and nothing past the leap reach is taken', () => {
  const sim = arena();
  const first = held(sim, 0, -100), out = held(sim, ARC.leap + 5, -100);
  assert.equal(strike(sim, first).length, 0);
  assert.equal(lost([out])[0], 0);
  assert.ok(lost([first])[0] > 0);
});

test('never the same ship twice: two ships and two leaps make one leap, and a pierced bolt leaps only from its first', () => {
  const sim = arena();
  const first = held(sim, 0, -100), second = held(sim, 40, -100);
  assert.equal(strike(sim, first).length, 1, 'no leap back to the first');
  assert.ok(lost([second])[0] > 0);

  const two = arena();
  const a = held(two, 0, -100), behind = held(two, 0, -108), beside = held(two, 50, -100);
  const arcs = strike(two, a, { pierce: 2 });
  assert.equal(arcs.length, 2, 'the two other ships, once each');
  const [, b, s] = lost([a, behind, beside]);
  assert.ok(b > 0 && s > 0);
  assert.ok(Math.abs(b - ARC.damage * 1.25 * ARC.falloff) < 1e-9, 'the ship behind, already leapt to, is not struck again');
});

test('a leap never crosses a standing dome', () => {
  const sim = arena();
  const first = held(sim, 0, -100), under = held(sim, 60, -100);
  sim.domes.push(createDome(under.flight.position.clone(), 20, []));
  assert.equal(strike(sim, first).length, 0);
  assert.equal(lost([under])[0], 0);
});

test('a leap passes over what it could not hurt: a jammed gear, a ship still jumping in', () => {
  const sim = arena();
  const first = held(sim, 0, -100), jammed = held(sim, 30, -100), open = held(sim, -60, -100);
  jammed.jam = 100;
  strike(sim, first);
  assert.equal(lost([jammed])[0], 0);
  assert.ok(lost([open])[0] > 0);
});

test('a strike that hurts nothing leaps nowhere: a jammed gear struck', () => {
  const sim = arena();
  const jammed = held(sim, 0, -100), by = held(sim, 40, -100);
  jammed.jam = 100;
  assert.equal(strike(sim, jammed).length, 0);
  assert.equal(lost([by])[0], 0);
});

test('a leap leaves a rival you have terms with, or one holding its fire, to your own hand', () => {
  for (const set of [(e) => { e.terms = 'quarter'; e.counts = Infinity; }, (e, sim) => { e.holdUntil = sim.time + 100; }]) {
    const sim = arena();
    const first = held(sim, 0, -100), rival = held(sim, 40, -100);
    set(rival, sim);
    assert.equal(strike(sim, first).length, 0);
    assert.equal(lost([rival])[0], 0);
  }
});

test("a wingman's arc leaps among its enemies and leaves an ace and a rival with terms; never onto you or your wing", () => {
  const sim = arena();
  sim.invincible = false;
  const first = held(sim, 0, -100), ace = held(sim, 30, -100), rival = held(sim, -30, -100), open = held(sim, 0, -170);
  ace.ace = true;
  rival.terms = 'single';
  sim.player.flight.position.set(20, 0, -90);
  const [mate] = landed(sim.callWing({ elite: false }));
  mate.flight.position.set(-20, 0, -90);
  const you = sim.player.dmg.hull + sim.player.dmg.shield, hers = mate.dmg.hull + mate.dmg.shield;
  const arcs = strike(sim, first, { owner: 'wing' });
  assert.equal(arcs.length, 1);
  assert.equal(arcs[0].owner, 'wing');
  assert.deepEqual(lost([ace, rival]), [0, 0]);
  assert.ok(lost([open])[0] > 0);
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, you);
  assert.equal(mate.dmg.hull + mate.dmg.shield, hers);
});

test("an enemy's arc leaps from you to your wingman, never to its own side", () => {
  const sim = arena();
  sim.invincible = false;
  const f = sim.player.flight;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 0;
  const own = held(sim, f.position.x + 20, f.position.z);
  const [w, ...others] = landed(sim.callWing({ elite: false }));
  w.dmg.hull = w.dmg.hullMax = 1000;
  w.dmg.shield = w.dmg.shieldMax = 0;
  w.flight.position.copy(f.position).add(new Vector3(-40, 0, 0));
  for (const o of others) o.alive = false;
  sim.projectiles.spawn({
    pos: f.position.clone().add(new Vector3(0, 0, -30)), vel: new Vector3(0, 0, ARC.speed), damage: 8, owner: 'enemy', life: 0.1, radius: 0.6,
    kind: 'arc', damageKind: 'energy', side: own.side, leaps: 2, leap: 120, falloff: 0.75,
  });
  sim.step(DT, controls(sim));
  const arcs = sim.drainEvents().filter((ev) => ev.type === 'arc');
  assert.equal(arcs.length, 1);
  assert.equal(arcs[0].owner, 'enemy');
  assert.ok(d.hull < 1000 && w.dmg.hull < 1000);
  assert.equal(own.dmg.hull, HULL);
});

test('a mirror plate turns the bolt back with no leaps', () => {
  const sim = arena();
  const at = new Vector3(0, 0, -100), face = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1));
  const plate = landed(sim.spawnEnemy('reflector', at.clone(), face));
  const near = held(sim, 40, -100);
  plate.flight.quaternion.copy(face);
  sim.projectiles.spawn({
    pos: new Vector3(0, 0, -70), vel: new Vector3(0, 0, -900), damage: 8, owner: 'player', life: 0.2, radius: 0.6,
    kind: 'arc', damageKind: 'energy', leaps: 2, leap: 120, falloff: 0.75,
  });
  let turned = null, arcs = 0;
  for (let i = 0; i < 5; i++) {
    plate.flight.position.copy(at); plate.flight.quaternion.copy(face);
    sim.step(DT, controls(sim));
    arcs += sim.drainEvents().filter((ev) => ev.type === 'arc').length;
    sim.projectiles.forEachActive((s) => { if (s.kind === 'arc' && s.owner === 'enemy') turned = s.leaps; });
  }
  assert.equal(turned, 0, 'a turned bolt still has leaps');
  assert.equal(arcs, 0);
  assert.equal(near.dmg.hull, HULL);
});

test('your Arc caster fired into a pack leaps, two runs of a seed alike, and nothing on your side is hurt', () => {
  const once = () => {
    const sim = arena({ primary: { id: 'arccaster', level: 5 } });
    sim.invincible = false;
    sim.player.dmg.hull = sim.player.dmg.hullMax = 1000;
    const [mate] = landed(sim.callWing({ elite: false }));
    mate.dmg.hull = mate.dmg.hullMax = 1e6;
    const f = sim.player.flight;
    const pack = [0, 1, 2, 3].map((i) => held(sim, (i - 1) * 25, f.position.z - 200));
    pack[1].flight.position.set(f.position.x, f.position.y, f.position.z - 200);
    const at = pack.map((e) => e.flight.position.clone());
    const events = [];
    for (let i = 0; i < 60; i++) {
      pack.forEach((e, k) => { e.flight.position.copy(at[k]); e.flight.velocity.set(0, 0, 0); });
      sim.step(DT, controls(sim, { fire: true }));
      events.push(...sim.drainEvents());
    }
    return { sim, pack, events };
  };
  const a = once(), b = once();
  assert.ok(a.events.some((ev) => ev.type === 'shot' && ev.weapon === 'arccaster'));
  assert.ok(a.events.filter((ev) => ev.type === 'arc').length >= 6);
  const digest = (r) => r.events.map((ev) => `${ev.type} ${ev.pos ? ev.pos.toArray().join(',') : ''}${ev.to ? ev.to.toArray().join(',') : ''}`).join('|') + r.pack.map((e) => e.dmg.hull).join();
  assert.equal(digest(a), digest(b), 'two runs of one seed differ');
  assert.ok(!a.events.some((ev) => ev.type === 'playerHit'));
});

// The model's guess (guns.js CHAIN_FINDS) beside what a leap finds in a pack: a diagnostic, not a limit.
test('in seeded packs the leaps land, and never on a lone ship', (t) => {
  const rng = createRng(7).fork('pack');
  for (const [ships, across] of [[2, 200], [4, 250], [6, 300]]) {
    let made = 0, could = 0;
    for (let k = 0; k < 40; k++) {
      const sim = arena(), pack = Array.from({ length: ships }, () => held(sim, rng.range(-across, across) / 2, -200 + rng.range(-across, across) / 2));
      const arcs = strike(sim, pack.reduce((a, b) => (b.flight.position.z > a.flight.position.z ? b : a))); // the near one, nothing in front of it
      made += arcs.length;
      could += ARC.leaps;
    }
    t.diagnostic(`${ships} darts within ${across}: ${(made / could).toFixed(2)} of a level-1 bolt's leaps land (the model takes ${CHAIN_FINDS})`);
    assert.ok(made > 0);
  }
  const lone = arena();
  assert.equal(strike(lone, held(lone, 0, -200)).length, 0);
});

test('nearestFoe finds what testing every foe in order finds: the nearest within reach, a tie to the earlier', () => {
  let n = 7;
  const rand = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  const ship = (x, y, z) => ({ alive: true, radius: 3, flight: { position: new Vector3(x, y, z) } });
  for (let round = 0; round < 200; round++) {
    const ships = Array.from({ length: 30 }, () => ship(Math.round(rand() * 20) * 20, 0, Math.round(rand() * 20) * 20));
    const takes = ships.map(() => rand() < 0.8), before = [ship(rand() * 400, 0, rand() * 400)], after = [ship(rand() * 400, 0, rand() * 400)];
    const at = new Vector3(Math.round(rand() * 20) * 20, 0, Math.round(rand() * 20) * 20), reach = 40 + rand() * 150;
    const out = ships[3];
    const skip = (e) => e === out;
    let want = null, most = Infinity;
    for (const e of [...before, ...ships.filter((_, i) => takes[i]), ...after]) {
      const d = at.distanceTo(e.flight.position);
      if (!skip(e) && d <= reach && d < most) [want, most] = [e, d];
    }
    assert.equal(nearestFoe({ before, ships, chunks: shotChunks(ships), takes, after }, at, reach, skip), want, `round ${round}`);
  }
});

test('in a one on one your leaps take nobody but the rival, so no leap ends it', () => {
  const sim = arena();
  const rival = held(sim, 0, -100), bystander = held(sim, 30, -100), other = held(sim, -30, -100);
  named(rival);
  sim.parley.single = { e: rival, far: 0 };
  assert.equal(strike(sim, rival).length, 0, 'it leapt off the rival');
  assert.deepEqual(lost([bystander, other]), [0, 0]);
  assert.equal(strike(sim, bystander, { holding: [rival, bystander, other] }).length, 1, 'onto your rival still');
  assert.equal(lost([other])[0], 0);
});

test('a leap passes over a rival calling you out, a sealed hull, a ship still arriving, and for your wing a battle capital part', () => {
  const sim = arena();
  const first = held(sim, 0, -100), calling = held(sim, 30, -100), sealed = held(sim, -35, -100), arriving = held(sim, 0, -140);
  named(calling);
  sim.parley.call = { e: calling, until: Infinity };
  sealed.dmg.staying = { seal: 1 };
  arriving.arrival = 1;
  assert.equal(strike(sim, first).length, 0);
  const wing = arena();
  const struck = held(wing, 0, -100), part = held(wing, 30, -100);
  part.mount = { host: { battle: true }, under: null, free: true }; // all a leap reads of a capital part
  assert.equal(strike(wing, struck, { owner: 'wing', holding: [struck] }).length, 0);
});

test("an enemy's leap passes over you while nothing lands on you", () => {
  const sim = arena();
  const [mate] = landed(sim.callWing({ elite: false }));
  for (const w of sim.wing.slice(1)) w.alive = false;
  const f = sim.player.flight;
  mate.flight.position.copy(f.position).add(new Vector3(30, 0, 0));
  sim.invincible = true;
  sim.projectiles.spawn({
    pos: mate.flight.position.clone().add(new Vector3(0, 0, 30)), vel: new Vector3(0, 0, -ARC.speed), damage: ARC.damage, owner: 'enemy', life: 0.1,
    radius: 0.6, kind: 'arc', damageKind: 'energy', leaps: ARC.leaps, leap: ARC.leap, falloff: ARC.falloff,
  });
  const events = [];
  for (let i = 0; i < 3; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  assert.equal(events.filter((ev) => ev.type === 'arc').length, 0);
});
