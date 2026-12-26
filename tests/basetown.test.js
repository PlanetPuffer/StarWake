// The town in the attack on your base: solid to ships and shots, hurt by an enemy's fire alone, mended by a rig, and flown
// over and round (src/sim/basestands.js, as basefight.js and world.js have it). What each thing's shape is: basestands.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DOME_REACH, LEVEL, LOTS, SPOTS } from '../src/gen/baseplan.js';
import { hullGap } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { DT, controls } from './simkit.js';
import { PILOTS, baseSim, baseWith } from './basefightkit.js';

const at = (sim, key) => sim.standing.find((s) => s.stand.at === key), spotOf = (id) => SPOTS.find((s) => s.id === id);
const quiet = (extra = {}) => baseSim({ quiet: true, base: { ...baseWith({}, { free: false }), lots: { l4: { id: 'power', level: 1 } } }, ...extra });
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) { each(i); sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return events;
}
/** A shot from `from` at `to`, fired by `owner` for `side`. */
const shoot = (sim, from, to, owner, side, extra = {}) => sim.projectiles.spawn({ pos: from, vel: to.clone().sub(from).setLength(300), damage: 50, owner, side, life: 3, radius: 0.5, ...extra });

test('an enemy\'s shot hurts the tower, a building and the wall, and stops there; yours, your wing\'s and your guns\' hurt nothing', () => {
  for (const [side, by] of PILOTS) {
    const sim = quiet({ side, by }), lot = LOTS.find((l) => l.id === 'l4');
    for (const [key, from, to] of [['tower', [200, 320, 200], [0, 320, 0]], ['wall3', [380, 210, 30], [279, 205, 31]], ['l4', [lot.x + 60, 260, lot.z + 60], [lot.x, 208, lot.z]]]) {
      const thing = at(sim, key), was = thing.dmg.hull, a = new Vector3(...from), b = new Vector3(...to);
      for (const [owner, of] of [['player', null], ['wing', null], ['enemy', sim.baseFight.stands.tower.side]]) {
        shoot(sim, a, b, owner, of);
        run(sim, 1.5);
        assert.equal(thing.dmg.hull, was, `${side}: ${key} hurt by ${owner} of ${of}`);
      }
      shoot(sim, a, b, 'enemy', by);
      run(sim, 1.5);
      assert.ok(thing.dmg.hull < was - 20, `${side}: ${key} is hurt`);
    }
  }
});

test('your shot stops at the tower and at the wall; a gun of your base\'s fires over the wall but not through the tower', () => {
  const sim = quiet(), own = sim.baseFight.stands.tower.side, live = () => { let n = 0; sim.projectiles.forEachActive(() => n++); return n; };
  const through = (from, to, owner, side) => { shoot(sim, new Vector3(...from), new Vector3(...to), owner, side); run(sim, 1); const n = live(); run(sim, 3); return n > 0; };
  assert.equal(through([200, 320, 0], [-200, 320, 0], 'player', null), false);
  assert.equal(through([200, 320, 0], [-200, 320, 0], 'enemy', own), false);
  assert.equal(through([200, 320, 80], [-200, 320, 80], 'player', null), true, 'past it');
  const [ax, az] = [230, 20], [bx, bz] = [430, 46];
  assert.equal(through([ax, 206, az], [bx, 209, bz], 'player', null), false);
  assert.equal(through([ax, 206, az], [bx, 209, bz], 'enemy', own), true);
});

test('a ship that flies into the tower or the wall is pushed out of it', () => {
  for (const [from, to, key] of [[[150, 330, 0], [0, 330, 0], 'tower'], [[360, 208, 36], [270, 208, 30], 'wall3']]) {
    const sim = quiet(), f = sim.player.flight, thing = at(sim, key);
    f.position.set(...from);
    let least = Infinity;
    run(sim, 2.5, () => {
      f.velocity.set(...to).sub(new Vector3(...from)).setLength(60);
      least = Math.min(least, hullGap(thing, f.position));
    });
    assert.ok(least > 0, `${key}: ${least} off it`);
    assert.ok(least < 6, `${key}: it came up to it`);
  }
});

test('what bursts by the wall hurts it, but not from outside your dome what is under it', () => {
  const sim = quiet(), wall = at(sim, 'wall3'), was = wall.dmg.hull;
  sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(380, 206, 31), vel: new Vector3(-150, 0, 0), damage: 60, blast: 20, fuse: 2, life: 4, owner: 'enemy', side: 'hegemony', target: null });
  run(sim, 2);
  const lost = was - wall.dmg.hull;
  assert.ok(lost > 20 && lost < 80, `once: ${lost}`);
});

test('a section that breaks takes its gun with it, is solid no more and is flown over no more', () => {
  const sim = quiet({ base: baseWith({ w3: 'fieldgun' }, { free: false }) }), wall = at(sim, 'wall3'), gun = sim.baseFight.guns.guns[0].ship, over = () => sim.terrain.air.surfaceAt(279, 31);
  assert.ok(over() > LEVEL + 10);
  wall.dmg.hull = 1;
  wall.struck({ owner: 'enemy', side: 'hegemony', damage: 50, damageKind: null, source: -1 });
  const events = run(sim, 0.1);
  assert.deepEqual(events.filter((e) => e.type === 'standDown').map((e) => [e.at, e.kind]), [['wall3', 'wall']]);
  assert.equal(gun.alive, false);
  assert.ok(over() < LEVEL + 3);
  assert.deepEqual(sim.baseFight.broken, ['wall3', 'w3']);
  assert.ok(!sim.solidHulls.includes(wall));
});

test('a repair rig mends the wall and the buildings, never the tower', () => {
  const sim = quiet({ base: { ...baseWith({ i6: 'repairrig' }, { free: false }), lots: Object.fromEntries(LOTS.slice(0, 1).map(({ id }) => [id, { id: 'homes', level: 1 }])) } }), rig = sim.baseFight.guns.guns[0].ship, { x, z } = spotOf('i6');
  const near = sim.standing.filter((s) => s.stand.kind === 'wall').sort((a, b) => Math.hypot(a.stand.x - x, a.stand.z - z) - Math.hypot(b.stand.x - x, b.stand.z - z))[0], { tower } = sim.baseFight.stands;
  near.dmg.hull = near.dmg.hullMax * 0.4;
  tower.dmg.hull = tower.dmg.hullMax * 0.2;
  const left = tower.dmg.hull;
  run(sim, 60);
  assert.ok(near.dmg.hull > near.dmg.hullMax * 0.95, `${near.stand.at} at ${near.dmg.hull / near.dmg.hullMax}`);
  assert.equal(tower.dmg.hull, left);
  assert.ok(rig.alive);
});

test('an EMP let off outside your dome leaves you your shield under it', () => {
  const base = baseWith({ i1: 'generator' }), { x, z } = spotOf('i1');
  for (const inside of [true, false]) {
    const sim = quiet({ base }), p = sim.player, mine = new Vector3(x + (inside ? DOME_REACH - 25 : DOME_REACH + 15), LEVEL + 40, z), theirs = new Vector3(x + DOME_REACH + 60, LEVEL + 40, z);
    const foe = sim.spawnEnemy('dart', theirs.clone(), undefined, 5, { side: 'hegemony' });
    sim.armKit(foe, { primary: 'pulse', secondaries: ['emp'], modules: [], level: 0 });
    p.dmg.shieldMax = 50;
    let went = false;
    run(sim, 40, () => {
      if (went) return;
      p.dmg.shield = 50;
      for (const [ship, to] of [[p, mine], [foe, theirs]]) { ship.flight.position.copy(to); ship.flight.velocity.set(0, 0, 0); }
      foe.dmg.hull = foe.dmg.hullMax = 1e4;
      sim.step(DT, controls(sim));
      went = sim.drainEvents().some((e) => e.type === 'emp' && e.owner === 'enemy');
      if (went) assert.equal(p.dmg.shield > 0, inside, inside ? 'under it' : 'beside it');
    });
    assert.ok(went, 'it goes off');
  }
});

test('the biggest ships of both navies fly five minutes over the whole town and touch nothing', () => {
  for (const [by, roles] of [['compact', ['gunboat', 'frigate', 'aegis']], ['hegemony', ['gunboat', 'frigate', 'tether']]]) {
    const sim = baseSim({ quiet: true, side: by === 'compact' ? 'hegemony' : 'compact', by, base: { ...BASE_STATES.fight, spots: {} } });
    const ships = roles.map((role, i) => sim.spawnEnemy(role, new Vector3(-300 + 300 * i, 330, -330), undefined, 5 + i, { side: by }));
    const p = sim.player.flight, touched = new Map(), over = new Map();
    let a = 0;
    run(sim, 300, () => { // you circle low over the yard, all round, now nearer the tower and now over the wall
      a += DT * 0.22;
      const r = 175 + 90 * Math.sin(a * 0.37), high = LEVEL + 48 + 30 * Math.sin(a * 0.71);
      p.position.set(Math.cos(a) * r, high, Math.sin(a) * r);
      p.velocity.set(-Math.sin(a) * r * 0.22, 0, Math.cos(a) * r * 0.22);
      for (const e of ships) {
        e.dmg.hull = e.dmg.hullMax;
        const least = Math.min(...sim.baseFight.stands.solid.map((s) => hullGap(s, e.flight.position))) - e.radius * 0.6;
        if (Math.hypot(e.flight.position.x, e.flight.position.z) < 300) over.set(e.role, (over.get(e.role) ?? 0) + DT);
        if (least < 0) touched.set(e.role, (touched.get(e.role) ?? 0) + 1);
      }
    });
    for (const role of ['gunboat', 'frigate']) assert.ok(over.get(role) > 60, `${role} is over the town for ${over.get(role)} s`);
    assert.deepEqual([...touched], [], `${by}`);
  }
});
