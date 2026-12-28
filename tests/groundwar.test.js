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
  const hull = () => sim.player.dmg.hull + sim.player.dmg.shield, [mine, theirs] = sim.groundFight.armies, [gun] = theirs.driven.list;
  raze(sim, [...theirs.driven.list.map((v) => v.ship), ...sim.groundFight.places.flatMap((p) => (p.side === theirs.side ? [p.gun, p.bunker] : []))]);
  theirs.next = Infinity;
  const v = mine.driven.list[0], p = v.ship.flight.position;
  sim.player.flight.position.copy(p).y += 12;
  /** A round of `of`'s goes through where you are: what it cost you. */
  const through = (of) => {
    const was = hull(), at = sim.player.flight.position, vel = p.clone().set(200, 0, 0);
    sim.projectiles.spawn({ pos: at.clone().addScaledVector(vel, -0.05), vel, damage: 5, owner: 'enemy', life: 1, radius: 1, source: of.ship.id, side: of.ship.side });
    fly(sim, 0.2);
    return was - hull();
  };
  assert.ok(through(gun) > 0, 'theirs');
  assert.equal(through(v), 0, 'yours');
  const own = v.ship.dmg.hull;
  sim.projectiles.spawn({ pos: p.clone().setY(p.y + 8), vel: p.clone().set(0, -200, 0), damage: 50, owner: 'player', life: 1, radius: 0.6 });
  fly(sim, 0.5);
  assert.equal(v.ship.dmg.hull, own);
});

test('the same seed fights the same battle', () => {
  const run = () => { const sim = war({ seed: 9 }); fly(sim, 40); return all(sim.groundFight).map(({ v, p }) => [v.kind, p.x, p.z, v.ship.dmg.hull]); };
  assert.deepEqual(run(), run());
});

test('the armies begin apart in every role, none on the bare slope of another\'s front', () => {
  for (const role of ['push', 'attack', 'defend']) {
    const { armies: [mine, theirs], field: { at } } = war({ role }).groundFight, u = (v) => at.u(v.ship.flight.position.x, v.ship.flight.position.z);
    const gap = Math.min(...theirs.driven.list.map(u)) - Math.max(...mine.driven.list.map(u));
    assert.ok(gap > 140, `${role}: ${gap.toFixed(0)} apart`);
  }
});

test('one hurt that backs off keeps to its lane, a siege gun turned to its mark too', () => {
  for (const [role, seed] of [['attack', 3], ['defend', 3]]) {
    const sim = war({ role, seed }), { field: { at } } = sim.groundFight;
    let backed = 0;
    fly(sim, 240, (_, i) => {
      if (i % 30) return;
      for (const { v, p } of all(sim.groundFight)) {
        if (v.war.backs > 0) backed++;
        assert.ok(Math.abs(at.v(p.x, p.z) - LANES[v.war.lane]) < 14, `${v.kind} ${Math.abs(at.v(p.x, p.z) - LANES[v.war.lane]).toFixed(0)} off its lane`);
      }
    });
    assert.ok(backed > 0);
  }
});

test('no squad is set down on one that still stands at the end of the strip', () => {
  const sim = war(), { armies: [mine] } = sim.groundFight, [v] = mine.driven.list, end = mine.lanes[2].points[0];
  raze(sim, mine.driven.list.slice(3).map((o) => o.ship));
  Object.assign(v.ship.flight.position, { x: end.x, z: end.z }); // (the middle lane: all threes have it)
  v.stands = v.war.holds = 1e9;
  v.war.backs = 0;
  mine.next = 0;
  fly(sim, 3);
  assert.equal(mine.driven.list.length, 3);
  raze(sim, [v.ship]);
  fly(sim, 1);
  assert.ok(mine.driven.list.length >= 5);
});

test('past the last scrape of its lane nobody is dug in any more', () => {
  const sim = war(), [{ war: w, ship }] = sim.groundFight.armies[0].driven.list, last = w.scrapes.at(-1), { at } = sim.groundFight.field, p = ship.flight.position;
  Object.assign(w, { next: w.scrapes.length, dug: true });
  Object.assign(p, { x: at.x(last.u + 60, last.v), z: at.z(last.u + 60, last.v) });
  raze(sim, sim.groundFight.armies[1].driven.list.map((v) => v.ship));
  sim.groundFight.places.forEach((q) => { q.side = 'compact'; });
  fly(sim, 0.2);
  assert.equal(w.dug, false);
});

test('an army thrown back to its end is still sent more: nobody stands in their way for long', () => {
  const sim = war({ role: 'attack', seed: 1 });
  let since = 0, longest = 0;
  const were = new Set();
  fly(sim, 640, () => {
    const { list } = sim.groundFight.armies[0].driven, n = were.size;
    for (const { squad } of list) were.add(squad);
    since = were.size > n || list.length > ARMY - 3 ? 0 : since + DT;
    longest = Math.max(longest, since);
  });
  assert.ok(longest < 30, `${longest.toFixed(0)} s with room for a squad and none sent`);
});

test('a place half taken is let go when the army that took it may no longer have it', () => {
  const sim = war(), { places } = sim.groundFight;
  Object.assign(places[3], { by: 'compact', held: 2.5 }); // (theirs, and the one before it nobody's)
  fly(sim, 0.1);
  assert.deepEqual([places[3].by, places[3].held], [null, 0]);
});
