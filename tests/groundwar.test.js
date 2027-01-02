// Two armies on the ground (src/sim/groundwar.js; the ground war design, §2 and §3): whose they are, how they drive, what a hit is worth, and how a place falls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMY, FIRE, HITS_YOU, TAKES } from '../src/sim/groundwar.js';
import { CLEAR, ROOM, TRAILS } from '../src/sim/warsquads.js';
import { phaseLabel } from '../src/ui/hud.js';
import { ENDLESS, alone, placesOf, hullGap, warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const fly = (sim, seconds, each = () => {}) => { for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); each(sim.drainEvents(), i); } };
const war = (over) => { const sim = warSim(over); sim.invincible = true; return sim; };
const all = ({ armies }) => armies.flatMap((a) => a.driven.list.filter((v) => v.ship.alive).map((v) => ({ a, v, p: v.ship.flight.position })));
/** Kills everything `list` has. */
const raze = (sim, list) => { for (const e of list) if (e?.alive) { e.dmg.hull = 0.001; e.dmg.shield = 0; e.alive = false; } };

test('two armies of twelve stand on it as you arrive, yours your side\'s own, theirs your foes', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = war({ side }), { armies, places } = sim.groundFight;
    assert.deepEqual(armies.map(placesOf), [ARMY, ARMY]); // (a heavy one takes two places)
    for (const { v, a } of all(sim.groundFight)) {
      assert.equal(v.ship.side, a.side);
      assert.equal(v.ship.friendly, a.side === side);
    }
    assert.deepEqual(places.map((p) => p.side), [side, side, null, sim.groundFight.theirs, sim.groundFight.theirs]);
    assert.equal(sim.baseFight, null);
    assert.match(phaseLabel(sim), /TAKE THEIR POSTS/);
  }
});

test('who holds what as it begins goes by the role', () => {
  const held = (role) => war({ role }).groundFight.places.map((p) => (p.side === 'compact' ? 'y' : p.side ? 't' : '-')).join('');
  assert.deepEqual(['attack', 'push', 'defend'].map(held), ['ytttt', 'yy-tt', 'yyyyt']);
});

test('they come in knots, not rows, never into one another nor into a pit, and break: both sides lose some and more come', () => {
  let lined = 0, pairs = 0;
  for (const seed of [1, 4, 7]) {
    const sim = war({ seed }), { armies, field: { at, pits } } = sim.groundFight, gone = { compact: 0, hegemony: 0 }, sides = new Map(sim.enemies.map((e) => [e.id, e.side]));
    fly(sim, 200, (events, i) => {
      for (const e of sim.enemies) sides.set(e.id, e.side);
      for (const ev of events) if (ev.type === 'explode' && sides.has(ev.id)) gone[sides.get(ev.id)]++;
      if (i % 30) return;
      const now = all(sim.groundFight).map((o) => ({ ...o, u: at.u(o.p.x, o.p.z), w: at.v(o.p.x, o.p.z) }));
      for (const a of armies) assert.ok(placesOf(a) <= ARMY);
      now.forEach(({ a, v, p, u, w }, k) => {
        assert.ok(pits.every((q) => Math.hypot(q.u - u, q.v - w) > q.r * 0.9), `${v.kind} in a pit at ${sim.time.toFixed(0)}`);
        for (const o of now.slice(k + 1)) {
          const d = Math.hypot(p.x - o.p.x, p.z - o.p.z), way = Math.atan2(Math.abs(o.w - w), Math.abs(o.u - u)) * (180 / Math.PI);
          assert.ok(o.a === a ? hullGap(v, o.v) > -2 : d > 60, `${v.kind} in ${o.v.kind} at ${sim.time.toFixed(0)}, seed ${seed}`);
          if (o.a !== a || d > 180) continue;
          pairs++;
          if (way < 7 || way > 83) lined++;
        }
      });
    });
    assert.ok(gone.compact >= 3 && gone.hegemony >= 3, JSON.stringify(gone));
    assert.ok(armies.every((a) => placesOf(a) >= ARMY - 5), 'more came');
  }
  assert.ok(lined / pairs < 0.24, `${(lined / pairs).toFixed(2)} of the pairs lie straight along or across: 0.16 is chance, 0.38 was five lanes`);
});

test('nobody is barred for long, however often it finds a new way, and none backs off into what lies behind it', () => {
  for (const [role, seed] of [['attack', 3], ['defend', 3]]) {
    const sim = war({ role, seed }), { field: { at, pits } } = sim.groundFight, barred = new Map();
    let backed = 0;
    fly(sim, 240, (_, i) => {
      for (const { v, p } of all(sim.groundFight)) { // (new ways made from one spot)
        const was = barred.get(v) ?? { lane: v.lane, x: p.x, z: p.z, ways: 0 };
        if (Math.hypot(p.x - was.x, p.z - was.z) > 40) Object.assign(was, { x: p.x, z: p.z, ways: 0 });
        if (v.lane !== was.lane) { was.lane = v.lane; was.ways++; }
        barred.set(v, was);
        assert.ok(was.ways < 5, `${v.kind} found ${was.ways} ways from one spot at ${sim.time.toFixed(0)}`);
      }
      if (i % 30) return;
      for (const { v, p } of all(sim.groundFight)) if (v.war.backs > 0) {
        backed++;
        const u = at.u(p.x, p.z), w = at.v(p.x, p.z);
        assert.ok(pits.every((q) => Math.hypot(q.u - u, q.v - w) > q.r * 0.9), `${v.kind} in a pit`);
      }
    });
    assert.ok(backed > 0);
  }
});

test('of two of a squad that keep behind its tanks the one held up by the other, which has stopped, waits there: it seeks no way round it', () => {
  let waited = 0;
  for (const [role, seed] of [['attack', 3], ['defend', 3]]) {
    const sim = war({ role, seed }), held = new Map();
    fly(sim, 150, () => {
      for (const { v } of all(sim.groundFight)) {
        const { by, war: { squad, backs, hurt } } = v, was = held.get(v);
        if (was) assert.ok(backs <= 0 || hurt || squad.order === 'yield', `${v.kind} backs off from its own ${was.kind} at ${sim.time.toFixed(0)}`);
        if (by && backs <= 0 && v.barred > 2.4 && TRAILS[v.kind] && TRAILS[by.kind] && by.war.squad === squad && by.war.still) { held.set(v, by); waited++; } else held.delete(v);
      }
    });
  }
  assert.ok(waited > 3, `${waited}`);
});

test('one that was barred before still backs off when it is hurt, one in two', () => {
  const sim = war({ seed: 7 }), vs = sim.groundFight.armies.flatMap((a) => a.driven.list);
  for (const v of vs) v.barred = 10;
  fly(sim, 6);
  assert.ok(vs.filter((v) => v.war.bars > 0).length > 16);
  for (const v of vs) v.ship.dmg.hull = v.ship.dmg.hullMax * 0.45;
  fly(sim, 0.5);
  const hurt = vs.filter((v) => v.war.hurt).length;
  assert.ok(hurt >= vs.length / 4 && hurt <= (vs.length * 3) / 4, `${hurt} of ${vs.length}`);
});

test('whoever stops to fight from a scrape is at one, a new way or not', () => {
  for (const [role, seed] of [['push', 1], ['attack', 3]]) {
    const sim = war({ role, seed }), { scrapes } = sim.groundFight.field, held = new Map();
    let stops = 0;
    fly(sim, 200, () => {
      for (const { v, p } of all(sim.groundFight)) {
        const { lane, war: { holds, next } } = v, was = held.get(v) ?? { holds, next, lane };
        held.set(v, { holds, next, lane });
        if (holds <= was.holds || (next === was.next && lane === was.lane)) continue; // (it has just come past a scrape)
        stops++;
        assert.ok(scrapes.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 18), `${v.kind} sat down in the open at ${sim.time.toFixed(0)}`);
      }
    });
    assert.ok(stops > 3, `${stops}`);
  }
});

test('they fire in exchanges, two or three places at once and each at whoever is across from it, and are quiet between; one pair of great shells a side', () => {
  const sim = war({ seed: 2 }), { exchanges, armies, field: { at } } = sim.groundFight, tanks = new Map();
  let quiet = 0, busy = 0, steps = 0, great = 0, shots = 0;
  fly(sim, 120, (events) => {
    for (const { a, v } of all(sim.groundFight)) {
      tanks.set(v.ship.id, { a, v });
      if (v.kind === 'tank') assert.ok(v.light <= Math.max(1, v.st.light.every), 'a light gun is ever ready for whoever flies'); // (exchanges hold it on the ground alone)
    }
    for (const ev of events) if (ev.type === 'shot' && tanks.has(ev.id) && ev.arm !== 'tracer') { // (that is at you)
      const { a, v } = tanks.get(ev.id), way = at.u(ev.pos.x + ev.dir.x, ev.pos.z + ev.dir.z) - at.u(ev.pos.x, ev.pos.z);
      shots++;
      assert.ok(v.war.squad.exchange, 'who fires is in an exchange');
      assert.ok(way * a.way > 0.4, `across the line, not along it: ${(way * a.way).toFixed(2)}`);
    }
    steps++;
    if (exchanges.length === 0) quiet++;
    if (exchanges.length > 1) busy++;
    assert.ok(exchanges.length <= 3);
    for (const x of exchanges) for (const y of exchanges) assert.ok(x === y || Math.abs(x.across - y.across) > 40);
    let n = 0;
    sim.ordnance.forEachActive((o) => { if (o.great) n++; }); // (a raid's bombs are shells too)
    great = Math.max(great, n);
  });
  assert.ok(shots > 100 && busy > steps * 0.3 && great >= 1 && great <= 2 * armies.length, `${shots} shots, ${(busy / steps).toFixed(2)} busy, ${great} great shells`);
});

test('a hit of yours is what your army fires at: three shares, and on you what the sector gives', () => {
  const sim = war(), { armies: [mine, theirs], takes, mark } = sim.groundFight, tank = theirs.driven.list[0].ship, own = mine.driven.list[0].ship;
  tank.ai.war.dug = own.ai.war.dug = false;
  assert.equal(takes(tank, own.id), FIRE.yours);
  mark(tank);
  assert.equal(takes(tank, own.id), FIRE.spotted);
  assert.equal(takes(own, tank.id), FIRE.theirs);
  for (const [i, sector] of [3, 5, 8, 12].entries()) { const { player, groundFight: g } = war({ sector }); assert.equal(g.takes(player, g.armies[1].driven.list[0].ship.id), HITS_YOU[i]); }
  own.ai.war.dug = true;
  assert.equal(takes(own, tank.id), FIRE.theirs * FIRE.dugIn);
});

test('a scrape is cover, not a wall: whoever stands in one is still hit', () => {
  const sim = war({ seed: 2 }), hurt = new Set();
  fly(sim, 200, (events) => { for (const ev of events) if (ev.type === 'hit') for (const { v } of all(sim.groundFight)) if (v.ship.id === ev.targetId && v.war.dug) hurt.add(v.ship.id); });
  assert.ok(hurt.size >= 3, `${hurt.size}`);
});

test('a place falls with its guns gone and a vehicle at its mast, held for a while, and never before the one ahead of it', () => {
  const sim = war({ role: 'attack' }), { places, armies: [mine, theirs], field: { at } } = sim.groundFight, taken = [];
  const see = (events) => { for (const ev of events) if (ev.type === 'placeTaken') taken.push([ev.n, ev.by]); };
  const stand = (v, p) => { const x = at.x(p.u, 0), z = at.z(p.u, 0); v.ship.flight.position.set(x, sim.terrain.surfaceAt(x, z) + v.high, z); v.war.holds = Infinity; v.ship.dmg.hull = v.ship.dmg.hullMax; };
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
  const v = mine.driven.list.find((o) => o.kind === 'tank'), p = v.ship.flight.position;
  sim.walls.length = 0; // (one of yours would stop it)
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

test('no squad is set down on one that still stands at the end of the strip, and one comes as soon as there is room', () => {
  const sim = war({ forces: { ...ENDLESS, pace: { ...ENDLESS.pace, lasts: 0 } } }), { armies: [mine], field: { at } } = sim.groundFight, u = (v) => at.u(v.ship.flight.position.x, v.ship.flight.position.z), [v] = mine.driven.list;
  raze(sim, mine.driven.list.slice(3).map((o) => o.ship));
  const x = at.x(-70, 0), z = at.z(-70, 0);
  Object.assign(v.ship.flight.position, { x, z });
  v.stands = v.war.holds = 1e9;
  v.war.backs = 0;
  const seen = new Set(mine.driven.list);
  let came = 0;
  fly(sim, 12, () => { for (const e of mine.driven.list) if (!seen.has(e)) { seen.add(e); came++; const off = Math.hypot(e.ship.flight.position.x - x, e.ship.flight.position.z - z); assert.ok(off > Math.max(ROOM, v.room + e.room + CLEAR[0]) - 1, `${e.kind} ${off.toFixed(0)} off it`); } }); // (seen a step after it is set down)
  assert.ok(came > 10, `${came} came`);
});

test('nobody is dug in but in a scrape', () => {
  const sim = war({ seed: 3 }), { field: { scrapes } } = sim.groundFight;
  let dug = 0;
  fly(sim, 90, (_, i) => { if (i % 30 === 0) for (const { v, p } of all(sim.groundFight)) if (v.war.dug) { dug++; assert.ok(scrapes.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 16)); } });
  assert.ok(dug > 20, `${dug}`);
});

test('an army thrown back to its end is still sent more: nobody stands in their way for long', () => {
  const sim = war({ role: 'attack', seed: 1 });
  let since = 0, longest = 0, fought = 0;
  const were = new Set();
  fly(sim, 640, () => {
    if (sim.groundFight.over) return;
    fought = sim.time;
    const [a] = sim.groundFight.armies, { list } = a.driven, n = were.size;
    for (const { squad } of list) were.add(squad);
    since = were.size > n || placesOf(a) > ARMY - 3 || a.forces.waves.wave < 2 ? 0 : since + DT; // (the wave without end is the third)
    longest = Math.max(longest, since);
  });
  assert.ok(longest < 30, `${longest.toFixed(0)} s with room for a squad and none sent`);
  assert.ok(fought > 240, `over after ${fought.toFixed(0)} s`);
});

test('a place half taken is let go when the army that took it may no longer have it', () => {
  const sim = war(), { places } = sim.groundFight;
  Object.assign(places[3], { by: 'compact', held: 2.5 }); // (theirs, and the one before it nobody's)
  fly(sim, 0.1);
  assert.deepEqual([places[3].by, places[3].held], [null, 0]);
});

test('a siege gun with two marks as far off as each other lays on one and fires, however its pivot moves as it turns', () => {
  const waits = [[200, 180], [200, 220], [260, 220], [320, 180]].map(([d, aside]) => {
    const { it, foes, before, run } = alone('siegegun', 1, { n: 2 });
    foes.forEach((e, i) => e.flight.position.copy(before(d, i ? aside : -aside)));
    const was = it.ship.ai.shots;
    run(20);
    return it.ship.ai.shots - was;
  });
  assert.ok(waits.every((n) => n >= 2), `${waits}`);
});
