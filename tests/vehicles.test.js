// The attackers' vehicles on the ground (src/sim/vehicles.js): their lanes, how they drive them, and what they shoot at.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LANDINGS, LEVEL, TOWN_FOOT, WAYS, offWall, wallAt } from '../src/gen/baseplan.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { shipHit } from '../src/sim/boss.js';
import { gunPoint } from '../src/sim/pivots.js';
import { openCloud } from '../src/sim/smoke.js';
import { AFTER_LONG, JOBS, laneFor, openAt } from '../src/sim/basevehicles.js';
import { SELDOM } from '../src/sim/smallforce.js';
import { VEHICLES, squadOf } from '../src/sim/vehicles.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';
import { overlap, plotOf } from './vehiclekit.js';

const KINDS = [['tank', 0], ['tank', 1], ['tank', 3], ['tank', 4], ['tank', 5], ['siegegun', 2], ['siegegun', 6], ['flaktank', 2], ['flaktank', 6]], HALF = 6;
/** Everything of `sim`'s attack flown by `seconds`, or till `until()`. */
function run(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); each(); }
  return events;
}
/** A base's fight where nothing comes, and squads set down by hand at `from`. */
function field({ base = baseWith({}, { free: false }), from = [], seed = 1, ...more } = {}) {
  const sim = baseSim({ quiet: true, base, seed, sector: 6, ...more }); // (from 7 one of its loads is a stalker: stalkerfight.test.js)
  sim.player.flight.position.set(0, 800, 0);
  const had = {}, squads = from.map((id) => {
    const on = LANDINGS.find((l) => l.id === id), n = (had[id] = (had[id] ?? -1) + 1), long = Math.hypot(on.x, on.z), aside = n ? 60 : 0;
    return sim.baseFight.driven.setDown(id, { x: on.x - (on.z / long) * aside, z: on.z + (on.x / long) * aside });
  });
  return { sim, squads, vehicles: sim.baseFight.vehicles };
}

test('every lane of every way runs over open ground, clear of spots, lots, houses and every other section of wall', () => {
  WAYS.forEach((way, w) => {
    for (const [kind, i] of KINDS) {
      const { points: all, breach, hold } = laneFor(w, kind, i), points = kind === 'tank' ? all : all.slice(0, hold + 1), name = `${way.from} ${way.section} ${kind}`;
      points.forEach((p, k) => {
        assert.ok(openAt(p.x, p.z, HALF) || points === null || Math.hypot(p.x - way.points[0][0], p.z - way.points[0][1]) < 1 || nearMiddle(way, p), `${name}: shut at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
        if (Math.abs(k - breach) > 4) assert.ok(offWall(p.x, p.z) > 11, `${name}: on the wall at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
        if (k) assert.ok(Math.hypot(p.x - points[k - 1].x, p.z - points[k - 1].z) < 14, `${name}: a jump`);
      });
      if (kind !== 'tank') { assert.ok(offWall(points.at(-1).x, points.at(-1).z) > 18, `${name} stops at the wall`); continue; }
      assert.ok(offWall(points[breach].x, points[breach].z) < 8, name);
      assert.ok(Math.hypot(points.at(-1).x, points.at(-1).z) < TOWN_FOOT + 14, name);
    }
  });
});
/** On the way's own middle, which baseplan.test.js holds clear. */
const nearMiddle = (way, p) => way.points.some(([ax, az], i) => { const b = way.points[i + 1]; if (!b) return false; const [bx, bz] = b, l = (bx - ax) ** 2 + (bz - az) ** 2, t = Math.min(1, Math.max(0, ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / l)); return Math.hypot(ax + (bx - ax) * t - p.x, az + (bz - az) * t - p.z) < 0.6; });

for (const [name, wall] of [['with no wall', () => ({})], ['with the whole wall', () => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 1 }]))], ['with every other section broken', () => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, n % 2 ? { level: 2, broken: true } : { level: 2 }]))]]) {
  test(`every way in is driven to its end ${name}: four squads of either navy at once, from the near grounds and the far, none stuck, and none touching another, a wall, a house or the tower`, () => {
    for (const [i, seed] of [1, 2, 5, 7, 10, 15, 3, 4, 8].entries()) {
      const near = ['east', 'north', 'west'], from = i < 6 ? near : ['north-east', 'north-west', near[i % 3]]; // (three at once is the most that come together)
      const base = { ...BASE_STATES.full, spots: {}, ships: [], walls: wall() }, [by, side] = seed % 2 ? ['hegemony', 'compact'] : ['compact', 'hegemony'], { sim, vehicles } = field({ base, seed, by, side, from }), again = LANDINGS.find((l) => l.id === from[seed % 3]);
      let k = 0;
      run(sim, 48); // two squads on one landing ground are of two waves, which begin at least a breath apart (baseattack.js PACE): 48 s, the least but a raid's
      sim.baseFight.driven.setDown(again.id, again);
      const waited = new Map();
      run(sim, 420, { until: () => sim.baseFight.over, each: () => {
        for (const s of sim.standing) if (s.stand.kind === 'tower') s.dmg.hull = s.dmg.hullMax;
        for (const v of vehicles) {
          waited.set(v, v.waits && !v.aim && v.kind !== 'flaktank' && !queues(v) ? (waited.get(v) ?? 0) + DT : 0);
          assert.ok(waited.get(v) < 45, `${seed}: ${v.kind} waits with nothing to do at ${v.ship.flight.position.toArray().map(Math.round)}`);
        }
        if (k++ % 3) return;
        const plots = vehicles.map(plotOf);
        vehicles.forEach((v, a) => {
          const at = `${seed} ${v.kind} way ${v.lane.way.section} at ${v.ship.flight.position.toArray().map(Math.round)}`;
          for (let b = 0; b < a; b++) assert.equal(overlap(plots[a], plots[b]), 0, `${at}: into a ${vehicles[b].kind} (${v.squad}/${v.i} at ${v.next} of hold ${v.lane.hold}, ${vehicles[b].squad}/${vehicles[b].i} at ${vehicles[b].next})`);
          plots[a].forEach(([x, z], i) => {
            const [u, w] = plots[a][(i + 1) % plots[a].length], y = v.ship.flight.position.y - v.high + 1.5;
            for (const s of sim.standing) if (s.alive) assert.equal(shipHit(s, new Vector3(x, y, z), new Vector3(u, y, w), 0, 1), null, `${at}: into the ${s.stand.at ?? 'houses'} (${v.squad}/${v.i})`);
          });
        });
      } });
      assert.equal(vehicles.length, 28);
      for (const v of vehicles) {
        const p = v.ship.flight.position, d = Math.hypot(p.x, p.z);
        if (v.kind === 'tank') assert.ok(d < TOWN_FOOT + 75 || queues(v), `${seed} ${v.lane.way.from} ${v.lane.way.section}: a tank ended ${d.toFixed(0)} out`);
        // (the second of a squad's others stops three places behind the first)
        else assert.ok(d - wallAt(Math.atan2(p.z, p.x)) > 15 && d - wallAt(Math.atan2(p.z, p.x)) < 130 + (v.i === 6 ? AFTER_LONG : 0), `${v.kind} ended ${(d - wallAt(Math.atan2(p.z, p.x))).toFixed(0)} outside the wall`);
        assert.ok(Math.abs(p.y - v.high - sim.terrain.surfaceAt(p.x, p.z)) < 0.5, 'on the ground');
      }
    }
  });
}

/**
 * Whether who stands first of those `v` waits behind has come as far as it goes, and fires from there: a landing is broader than its way's end, and a house there may hide the tower from its last.
 * Who `waits` for nobody (`by` null) ends the line: only a long one stands so, with no room to swing, and could stand so for the very one behind it. No attacker of a base is long (held below), and on the war's field, where they are, who is barred backs away (warsquads.js BARRED).
 */
function queues(v) {
  let first = v.by;
  for (let i = 0; i < 28 && first?.waits && first.by; i++) first = first.by;
  return Boolean(first?.aim) && !(first.waits && first.by) && (!first.lane.points[first.next] || first.facing !== null); // (still waiting after them all: a ring, which is a jam)
}
test('two that wait for each other are a jam, not a queue', () => {
  assert.deepEqual(Object.entries(ATTACKERS).filter(([name, a]) => !name.includes('field-') && a.long && a.boxes).map(([name]) => name), []);
  const head = { aim: {}, facing: 0, next: 1, lane: { points: [] } }, a = { ...head, waits: true }, b = { ...head, waits: true, by: a };
  a.by = b;
  assert.equal(queues(a), false);
  assert.equal(queues({ waits: true, by: { waits: true, by: head } }), true);
});
/** How far the outline of `v` is from the wall's line. */
const nearest = (v) => Math.min(...plotOf(v).map(([x, z]) => offWall(x, z)));
/** The attackers' `loads`th squad set down for way `w` of a base whose guns are out and whose wall stands (`whole` once a step: nothing in it breaks till it is let). */
function before(w, seed, base = BASE_STATES.full) {
  const { sim } = field({ base: { ...base, ships: [], walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { ...base.walls[n], level: 3, broken: false }])) }, seed, by: seed % 2 ? 'hegemony' : 'compact', side: seed % 2 ? 'compact' : 'hegemony' }), { driven, guns } = sim.baseFight;
  for (const g of guns.guns) g.ship.stun = Infinity;
  for (let n = 0; n < seed; n++) driven.load(false); // (which squad it is says how far off it stops)
  const squad = driven.setDown(WAYS[w].from, LANDINGS.find(({ id }) => id === WAYS[w].from), null, null, w);
  return { sim, squad, whole() { for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; for (const g of guns.guns) g.ship.dmg.hull = g.ship.dmg.hullMax; } };
}

test('before a wall that stands a tank stops well short of it, on every way in, shoots it from there, and drives in once it breaks: nobody has his nose at it, and nobody jams', () => {
  const offs = [];
  for (const base of [BASE_STATES.full, { ...BASE_STATES.full, spots: {} }]) for (let w = 0; w < WAYS.length; w++) for (const seed of [1, 2, 3, 4]) {
    const { sim, squad, whole } = before(w, seed, base), tanks = squad.filter(({ kind }) => kind === 'tank'), name = `way ${w}, squad ${seed}${base.spots === BASE_STATES.full.spots ? '' : ', no guns'}`, own = sim.standing.find((s) => s.stand.at === `wall${WAYS[w].section}`);
    let near = Infinity;
    run(sim, 60, { each: () => { whole(); for (const v of tanks) near = Math.min(near, nearest(v)); } });
    assert.ok(near >= 70, `${name}: a tank's front came within ${near.toFixed(0)} of the wall`);
    for (const v of squad) if (v.kind === 'flaktank') assert.ok(nearest(v) >= 45, `${name}: a flak tank's front is ${nearest(v).toFixed(0)} off the wall`);
    const shots = tanks.map((v) => v.ship.ai.shots);
    run(sim, 10, { each: whole });
    tanks.forEach((v, i) => {
      assert.equal(v.ship.flight.velocity.length(), 0, `${name}: it stands`);
      assert.equal(v.aim?.e, own, `${name}: it is laid on the section its way goes through`);
      assert.ok(v.ship.ai.shots - shots[i] >= 3 / SELDOM, `${name}: and fires`);
    });
    offs.push(tanks.map(nearest));
    own.alive = false;
    run(sim, 45, { each: whole, until: () => tanks.every((v) => v.next > v.lane.breach) });
    for (const v of tanks) assert.ok(v.next > v.lane.breach, `${name}: ${v.kind} ${v.i} is not in, ${nearest(v).toFixed(0)} off, ${v.waits ? `behind ${v.by?.kind} ${v.by?.i}` : 'driving'}`);
  }
  assert.ok(offs.every(([a, b]) => b - a > 5 && b < 130), 'the second stands further back, not beyond its reach');
  assert.ok(new Set(offs.map(([a]) => Math.round(a))).size > 4, `not all at one distance: ${offs.map(([a]) => Math.round(a))}`);
});

test('what tanks fire from there breaks the wall (with no dome over it), on every way', () => {
  for (let w = 0; w < WAYS.length; w++) {
    const { sim, squad } = before(w, 1, { ...BASE_STATES.full, spots: {} }), own = sim.standing.find((s) => s.stand.at === `wall${WAYS[w].section}`);
    own.dmg.hull = own.dmg.hullMax / 3;
    run(sim, 120, { until: () => !own.alive });
    assert.ok(!own.alive, `way ${w}: ${Math.round(own.dmg.hull)} of ${own.dmg.hullMax} left, ${squad.map((v) => v.ship.ai.shots)} shots`);
  }
});

test('one that turns to another way sets off along it, never back the way it came', () => {
  for (const seed of [1, 2, 3, 4]) for (const from of ['east', 'north', 'west']) {
    const { sim, squads: [squad] } = field({ base: { ...BASE_STATES.full, spots: {}, walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 1 }])) }, from: [from], seed });
    run(sim, 8 + 2 * seed);
    const own = squad[0].lane.way.section, other = WAYS.find((w) => w.from === from && w.section !== own);
    sim.standing.find((s) => s.stand.at === `wall${other.section}`).alive = false;
    run(sim, 2, { until: () => squad[0].gone });
    if (!squad[0].gone) continue; // the gap is farther than its own section
    const [a, b, c] = squad[0].lane.points, turn = Math.abs(Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)));
    assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 8 || turn < 1, `${seed} ${from}: ${turn.toFixed(1)} round at its first corner`);
  }
});

test('a gap nearer than the section before it is driven to instead', () => {
  const { sim, squads: [squad] } = Array.from({ length: 20 }, (_, seed) => field({ from: ['east'], seed })).find((f) => f.squads[0][0].lane.way.section === 2), other = WAYS.find((w) => w.section === 3);
  run(sim, 3);
  sim.standing.find((s) => s.stand.at === `wall${other.section}`).alive = false;
  run(sim, 120, { until: () => squad[0].lane.way.section === other.section });
  assert.equal(squad[0].lane.way.section, other.section);
  run(sim, 90);
  const p = squad[0].ship.flight.position;
  assert.ok(Math.hypot(p.x, p.z) < TOWN_FOOT + 40, `in: ${Math.hypot(p.x, p.z).toFixed(0)}`);
});

test('the tanks of a squad turn to a gap one after the other, not into each other or its flak tanks', () => {
  for (const [way, gap, at] of [[0, 3, 20], [9, 6, 6]]) {
    const { sim } = field({ base: { ...BASE_STATES.full, spots: {}, ships: [], walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 3 }])) } }), { from } = WAYS[way];
    sim.baseFight.driven.load(false); // the second squad: with a flak tank
    const squad = sim.baseFight.driven.setDown(from, LANDINGS.find(({ id }) => id === from), null, null, way);
    run(sim, at);
    sim.standing.find((s) => s.stand.at === `wall${gap}`).alive = false;
    let deep = 0;
    run(sim, 40, { each: () => { const plots = squad.map(plotOf); plots.forEach((a, i) => { for (const b of plots.slice(i + 1)) deep = Math.max(deep, overlap(a, b)); }); } });
    assert.ok(squad.some((v) => v.gone), 'it turns');
    assert.ok(deep < 1.8, `${from}: ${deep.toFixed(1)} units into each other`); // (a tank is 7 wide: a corner may brush)
  }
});

test('tanks shoot the wall before them, then what their squad came for; a siege gun shells what is behind the wall from outside', () => {
  const base = { ...BASE_STATES.fight, spots: Object.fromEntries(Object.entries(BASE_STATES.fight.spots).map(([k, s]) => [k, s])) };
  const { sim, squads } = field({ base, from: ['east', 'north', 'west'] }), hit = new Map();
  for (const g of sim.baseFight.guns.guns) { g.ship.stun = Infinity; g.ship.dmg.hull = g.ship.dmg.hullMax = 1e5; }
  run(sim, 200, { each: () => { for (const squad of squads) for (const v of squad) if (v.aim) (hit.get(v) ?? hit.set(v, []).get(v)).push(v.aim.kind); } });
  for (const [n, squad] of squads.entries()) {
    const [tank, , third] = squad, seen = [...new Set(hit.get(tank))];
    assert.ok(seen.includes('wall'), `squad ${n}: ${seen}`);
    if (third.kind === 'siegegun') assert.ok(hit.get(third).some((k) => k === 'gun' || k === 'building'), 'over the wall');
  }
  assert.ok(sim.baseFight.broken.some((k) => k.startsWith('wall')), 'they break in');
});

test('one that a gun of yours hits turns on it for eight seconds, then goes on', () => {
  const base = baseWith({ o1: 'popup' }, { free: false }), { sim, squads: [[tank]] } = field({ base, from: ['east'] }), gun = sim.baseFight.guns.guns[0].ship;
  gun.stun = Infinity;
  gun.dmg.hull = gun.dmg.hullMax = 1e5;
  run(sim, 25);
  sim.projectiles.spawn({ pos: tank.ship.flight.position.clone().add(new Vector3(0, 14, 0)), vel: new Vector3(0, -900, 0), damage: 1, life: 1, radius: 1, owner: 'enemy', side: gun.side, source: gun.id });
  run(sim, 1);
  assert.equal(tank.aim?.e, gun);
  run(sim, 9);
  assert.notEqual(tank.aim?.e, gun);
});

test("a siege gun's shell can be shot down", () => {
  const { sim } = field({ from: ['east'], base: { ...BASE_STATES.fight, spots: {} } }), shells = () => { const out = []; sim.ordnance.forEachActive((o) => { if (o.kind === 'shell') out.push(o); }); return out; };
  run(sim, 120, { until: () => shells().length > 0 });
  const [shell] = shells();
  assert.ok(shell.soft);
  sim.projectiles.spawn({ pos: shell.pos.clone().addScaledVector(shell.vel, DT).add(new Vector3(0, 0, 12)), vel: new Vector3(0, 0, -900), damage: 1, owner: 'player', life: 1, radius: 0.5 });
  run(sim, 0.1);
  assert.equal(shells().length, 0);
});

test('a flak tank fires at you in bursts with rests, and a tank at whoever is near', () => {
  const { sim, squads: [[tank], [, , track]] } = field({ from: ['east', 'east'] }), p = sim.player;
  assert.equal(track.kind, 'flaktank');
  const fired = [];
  run(sim, 30, { each: () => { p.flight.position.set(400, LEVEL + 90, 30); p.flight.velocity.set(0, 0, 0); } }).forEach((e) => { if (e.type === 'flakFire' || (e.type === 'shot' && e.id === tank.ship.id)) fired.push(e.type); });
  const flak = fired.filter((t) => t === 'flakFire').length;
  assert.ok(flak >= 18 && flak <= 60, `${flak} shells in 30 s`);
  assert.ok(fired.includes('shot'));
});

test('hidden, or out of reach, you are shot at no more, and a flak tank loses you', () => {
  for (const away of ['smoke', 'reach']) for (let n = 0; n < 6; n++) {
    const { sim, squads: [[tank], [, , track]] } = field({ from: ['east', 'east'] }), p = sim.player, at = new Vector3(400, LEVEL + 90, 30);
    const still = () => { p.flight.position.copy(at); p.flight.velocity.set(0, 0, 0); p.dmg.hull = p.dmg.hullMax; };
    run(sim, 4 + n * 0.13, { each: still });
    assert.ok(tank.near && track.near, 'both have you');
    if (away === 'reach') at.y = 900;
    else openCloud(sim.smoke, at.clone(), 'base');
    run(sim, DT, { each: still }); // (you are in it from the step after)
    const after = run(sim, 3, { each: still }).filter((e) => e.type === 'flakFire' || (e.type === 'shot' && e.id === tank.ship.id && e.kind !== 'explosive'));
    assert.deepEqual([after.length, tank.near, track.near], [0, null, null], `${away} ${n}`);
  }
});

test('squads: two tanks, then a siege gun or a flak tank in turn; the three jobs in turn; the hulls and speeds of the table', () => {
  assert.deepEqual([0, 1, 2].map((n) => squadOf(n)[2]), ['siegegun', 'flaktank', 'siegegun']);
  assert.deepEqual(JOBS.map(([first]) => first), ['tower', 'gun', 'building']);
  assert.deepEqual(Object.values(VEHICLES).map((v) => [v.hull, v.speed, v.reach]), [[150, 9, 200], [110, 7, 420], [110, 9, 450], [110, 9, 340], [330, 6, undefined], [330, 6, 420], [330, 6, 160], [1000, 10, 200]]);
});

test("a tank at the end of its way, at the tower's foot, fires on the tower whatever its squad came for", () => {
  const { sim, squads } = field({ from: ['east', 'north', 'west'] }), tanks = squads.flatMap((squad) => squad.filter((v) => v.kind === 'tank')), there = (v) => !v.lane.points[v.next];
  sim.baseFight.stands.tower.dmg.hull = sim.baseFight.stands.tower.dmg.hullMax = 1e6;
  assert.deepEqual([...new Set(tanks.map((v) => v.job[0]))], ['tower', 'gun', 'building']);
  run(sim, 200, { until: () => tanks.every((v) => there(v) || (v.i >= 3 && queues(v))) });
  run(sim, 5);
  for (const v of tanks) assert.deepEqual([there(v) || (v.i >= 3 && queues(v)), v.aim?.kind], [true, 'tower'], v.job[0]); // (the second row may stand behind the first, there)
});

test('a gun in smoke is not shot at, and the tower is too big for smoke to hide', () => {
  const { sim, squads: [[tank]] } = field({ base: baseWith({ o1: 'fieldgun' }, { free: false, wall: 0 }), from: ['east'] });
  const aims = () => { run(sim, 1); return tank.aim?.e ?? null; };
  tank.ship.stun = 0;
  const at = run(sim, 60, { until: () => tank.aim && tank.aim.e.stand?.kind !== 'tower' });
  assert.ok(at && tank.aim);
  const was = tank.aim.e;
  openCloud(sim.smoke, was.flight.position.clone(), 'base');
  run(sim, 2);
  assert.notEqual(aims(), was);
});

test("each kind's guns turn to what it shoots at, and its shots leave its barrels as they are drawn", () => {
  for (const [by, side] of [['hegemony', 'compact'], ['compact', 'hegemony']]) {
    const { sim, squads } = field({ by, side, from: ['east', 'east'], base: { ...BASE_STATES.fight, spots: {} } }), left = new Map(), p = sim.player;
    const ships = new Map(squads.flat().map((v) => [v.ship.id, v.ship]));
    for (let i = 0; i < 60 / DT; i++) {
      p.flight.position.set(400, LEVEL + 90, 30);
      p.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) {
        if (!['shot', 'flakFire', 'mortarFire'].includes(e.type)) continue;
        // One of them fired this step: from where one of its guns stands.
        const [near, v] = [...ships.values()].flatMap((s) => s.plan.guns.map((_, g) => [gunPoint(s, g, new Vector3()).distanceTo(e.pos), squads.flat().find((q) => q.ship === s)])).sort((a, b) => a[0] - b[0])[0];
        assert.ok(near < 1.2, `${by} ${e.type}: ${near.toFixed(1)} from any gun`);
        left.set(v.kind, (left.get(v.kind) ?? 0) + 1);
      }
    }
    assert.deepEqual([...left.keys()].sort(), ['flaktank', 'siegegun', 'tank'], by);
  }
});

test('a siege gun stands to fire: faced to what it shells, dug in with its coils lit one by one, and folded before it drives on', () => {
  const { sim, squads: [[, , gun]] } = field({ from: ['east'] }), p = gun.ship.flight.position, was = new Vector3().copy(p);
  let shells = 0, drove = 0;
  run(sim, 60, { each: () => {
    const moved = p.distanceTo(was) > 1e-6, { out, shots } = gun.ship.ai;
    if (moved) { assert.equal(out, 0, 'it drives folded'); drove++; }
    if (shots > shells) { assert.equal(out, 1, 'it fires dug in'); assert.ok(gun.aim && Math.abs(Math.sin(gun.yaw - Math.atan2(p.x - gun.at.x, p.z - gun.at.z))) < 0.15, 'and faced'); shells = shots; }
    was.copy(p);
  } });
  assert.ok(shells >= 3 && drove > 60, `${shells} shells, ${drove} steps driven`);
});
