// Two armies on the ground (src/sim/groundwar.js; the ground war design, §2 and §3): whose they are, how they drive, what a hit is worth, and how a place falls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANES } from '../src/gen/battlefield.js';
import { ARMY, FIRE, TAKES } from '../src/sim/groundwar.js';
import { phaseLabel } from '../src/ui/hud.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const fly = (sim, seconds, each = () => {}) => { for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); each(sim.drainEvents(), i); } };
const war = (over) => { const sim = warSim(over); sim.invincible = true; return sim; };
const all = ({ armies }) => armies.flatMap((a) => a.driven.list.filter((v) => v.ship.alive).map((v) => ({ a, v, p: v.ship.flight.position })));
/** Kills everything `list` has. */
const raze = (sim, list) => { for (const e of list) if (e?.alive) { e.dmg.hull = 0.001; e.dmg.shield = 0; e.alive = false; } };

test('two armies of twelve stand on it as you arrive, yours your side\'s own, theirs your foes', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = war({ side }), { armies, places } = sim.groundFight;
    assert.deepEqual(armies.map((a) => a.driven.list.length), [ARMY, ARMY]);
    for (const { v, a } of all(sim.groundFight)) {
      assert.equal(v.ship.side, a.side);
      assert.equal(v.ship.friendly, a.side === side);
    }
    assert.deepEqual(places.map((p) => p.side), [side, side, null, sim.groundFight.theirs, sim.groundFight.theirs]);
    assert.equal(sim.baseFight, null);
    assert.match(phaseLabel(sim), /POSTS · 2 OF 5 HELD/);
  }
});

test('who holds what as it begins goes by the role', () => {
  const held = (role) => war({ role }).groundFight.places.map((p) => (p.side === 'compact' ? 'y' : p.side ? 't' : '-')).join('');
  assert.deepEqual(['attack', 'push', 'defend'].map(held), ['ytttt', 'yy-tt', 'yyyyt']);
});

test('they keep to their lanes, never into one another, and break: both sides lose some and more come', () => {
  for (const seed of [1, 4]) {
    const sim = war({ seed }), { armies, field: { at } } = sim.groundFight, gone = { compact: 0, hegemony: 0 }, sides = new Map(sim.enemies.map((e) => [e.id, e.side]));
    fly(sim, 200, (events, i) => {
      for (const e of sim.enemies) sides.set(e.id, e.side);
      for (const ev of events) if (ev.type === 'explode' && sides.has(ev.id)) gone[sides.get(ev.id)]++;
      if (i % 30) return;
      const now = all(sim.groundFight);
      for (const a of armies) assert.ok(a.driven.list.length <= ARMY);
      now.forEach(({ a, v, p }, k) => {
        assert.ok(Math.abs(at.v(p.x, p.z) - LANES[v.war.lane]) < 14, 'off its lane');
        for (const o of now.slice(k + 1)) assert.ok(Math.hypot(p.x - o.p.x, p.z - o.p.z) > (o.a === a ? 21 : 40), `${v.kind} into ${o.v.kind} at ${sim.time.toFixed(0)}`);
      });
    });
    assert.ok(gone.compact >= 3 && gone.hegemony >= 3, JSON.stringify(gone));
    assert.ok(armies.every((a) => a.driven.list.length >= ARMY - 5), 'more came');
  }
});

test('a hit of yours is what your army fires at: three shares, and the whole of it on whoever flies', () => {
  const sim = war(), { armies: [mine, theirs], takes, mark } = sim.groundFight, tank = theirs.driven.list[0].ship, own = mine.driven.list[0].ship;
  tank.ai.war.dug = own.ai.war.dug = false;
  assert.equal(takes(tank, own.id), FIRE.yours);
  mark(tank);
  assert.equal(takes(tank, own.id), FIRE.spotted);
  assert.equal(takes(own, tank.id), FIRE.theirs);
  assert.equal(takes(sim.player, tank.id), 1);
  own.ai.war.dug = true;
  assert.equal(takes(own, tank.id), FIRE.theirs * FIRE.dugIn);
});

test('a scrape is cover, not a wall: whoever stands in one is still hit', () => {
  const sim = war({ seed: 2 }), hurt = new Set();
  fly(sim, 60, (events) => { for (const ev of events) if (ev.type === 'hit') for (const { v } of all(sim.groundFight)) if (v.ship.id === ev.targetId && v.war.dug) hurt.add(v.ship.id); });
  assert.ok(hurt.size >= 3, `${hurt.size}`);
});

test('a place falls with its guns gone and a vehicle at its mast, held for a while, and never before the one ahead of it', () => {
  const sim = war({ role: 'attack' }), { places, armies: [mine, theirs], field: { at } } = sim.groundFight, taken = [];
  const see = (events) => { for (const ev of events) if (ev.type === 'placeTaken') taken.push([ev.n, ev.by]); };
  const stand = (v, p) => { const x = at.x(p.u, LANES[v.war.lane]), z = at.z(p.u, LANES[v.war.lane]); v.ship.flight.position.set(x, sim.terrain.surfaceAt(x, z) + v.high, z); v.war.holds = Infinity; v.ship.dmg.hull = v.ship.dmg.hullMax; };
  const alone = () => { raze(sim, theirs.driven.list.map((v) => v.ship)); theirs.next = Infinity; };
  alone();
  const [v] = mine.driven.list;
  const hold = (p, s) => fly(sim, s, (events) => { stand(v, p); see(events); });
  hold(places[1], TAKES.for + 2);
  assert.deepEqual(taken, [], 'its guns still stand');
  raze(sim, [places[2].gun, places[2].bunker]);
  for (const o of mine.driven.list) if (o !== v) o.war.holds = Infinity;
  hold(places[2], TAKES.for + 2);
  assert.deepEqual(taken, [], 'the one before it is not taken');
  raze(sim, [places[1].gun, places[1].bunker]);
  hold(places[1], TAKES.for - 1);
  assert.deepEqual(taken, []);
  hold(places[1], 2);
  assert.deepEqual(taken, [[1, 'compact']]);
  assert.equal(places[1].side, 'compact');
});

test('your army\'s fire passes you and yours by, and yours passes them', () => {
  const sim = war();
  sim.invincible = false;
  const hull = () => sim.player.dmg.hull + sim.player.dmg.shield, before = hull(), [mine, theirs] = sim.groundFight.armies;
  raze(sim, [...theirs.driven.list.map((v) => v.ship), ...sim.groundFight.places.flatMap((p) => (p.side === theirs.side ? [p.gun, p.bunker] : []))]);
  theirs.next = Infinity;
  const v = mine.driven.list[0], p = v.ship.flight.position;
  sim.player.flight.position.copy(p).y += 12;
  const own = v.ship.dmg.hull;
  sim.projectiles.spawn({ pos: p.clone().setY(p.y + 8), vel: p.clone().set(0, -200, 0), damage: 50, owner: 'player', life: 1, radius: 0.6 });
  fly(sim, 0.5);
  assert.equal(v.ship.dmg.hull, own);
  assert.ok(hull() >= before);
});

test('the same seed fights the same battle', () => {
  const run = () => { const sim = war({ seed: 9 }); fly(sim, 40); return all(sim.groundFight).map(({ v, p }) => [v.kind, p.x, p.z, v.ship.dmg.hull]); };
  assert.deepEqual(run(), run());
});
