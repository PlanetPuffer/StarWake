// The attack on your base from first dropship to last: who comes, what it pays, how it is won and lost, and what it leaves broken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { fall, keysOf, thingAt } from '../src/sim/base.js';
import { breaks, drawBroken, guardOf } from '../src/sim/baseattack.js';
import { FLIERS_MOST, ON_TOWER, VEHICLES_MOST, drops, towerFire } from '../src/sim/basefight.js';
import { battlePay } from '../src/sim/bosspay.js';
import { createRng } from '../src/core/rng.js';
import { createRun, endRun, extraGroup, mergeSummary, roleMix } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { bossBar, phaseLabel } from '../src/ui/hud.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
function fly(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(); i++) {
    sim.player.flight.position.set(0, 840, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
    each();
  }
  return events;
}
const kill = (sim, ship, by = { owner: 'player' }) => sim.projectiles.spawn({ pos: ship.flight.position.clone().setY(ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, life: 1, radius: 2, ...by });
/** Everything of the attack destroyed as it comes, by a shot fired as `by` (yours, or a gun's of your base). */
const slay = (sim, by) => () => {
  for (const k of sim.baseFight.landings) if (k.ship.alive) kill(sim, k.ship, by);
  for (const v of sim.baseFight.vehicles) kill(sim, v.ship, by);
};

test("the fliers are the navy's whole roster at every sector: every role of its mix is drawn, never a creature, an ace or a boss", () => {
  for (const by of ['compact', 'hegemony']) for (const sector of [5, 8, 12]) {
    const mix = roleMix(sector, null, 1, { [by]: 1 }), seen = new Set(), rng = createRng(3);
    for (let i = 0; i < 3000; i++) seen.add(extraGroup(rng, mix, []).role);
    assert.deepEqual([...seen].sort(), mix.filter(([, w]) => w > 0).map(([role]) => role).sort(), `${by} ${sector}`);
  }
});

test('never past eight fliers or twelve vehicles, all of them of the attacking navy, and every dropship of the table comes', () => {
  const seen = new Set();
  for (const [by, sector, seed] of [['hegemony', 5, 1], ['compact', 8, 2], ['hegemony', 12, 3], ['compact', 14, 4]]) {
    const sim = baseSim({ by, side: by === 'compact' ? 'hegemony' : 'compact', sector, seed, base: BASE_STATES.full }), f = sim.baseFight;
    fly(sim, 420, { until: () => f.over, each: () => {
      f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax; // (it goes on till they have all come)
      if (sim.time > 240) slay(sim)();
      if (Math.round(sim.time / DT) % 1500 === 0) for (const e of f.fliers) kill(sim, e); // room for more of them
      assert.ok(f.fliers.length <= FLIERS_MOST && f.vehicles.length <= VEHICLES_MOST);
      for (const e of f.fliers) { seen.add(e.role); assert.ok(e.side === by && !e.ace, `${e.role} of ${e.side}`); }
    } });
    assert.deepEqual([f.over, f.landings.length], ['won', drops(sector)]);
  }
  assert.ok(seen.size >= 8, [...seen].join());
});

test('won with the last of them gone: the sector clears, the gate opens, and what you destroyed pays the other half', () => {
  const sim = baseSim({ sector: 8 }), f = sim.baseFight, pay = 10 * battlePay(8);
  const events = fly(sim, 400, { until: () => sim.gate, each: slay(sim) }), [clear] = typed(events, 'sectorClear');
  assert.equal(f.over, 'won');
  assert.equal(clear.boss, Math.round(pay / 2));
  assert.equal(clear.held, f.broken.length);
  assert.ok(sim.cleared && sim.phase === 'gate');
  const force = sim.score - clear.boss - clear.bonus - typed(events, 'kill').reduce((n, e) => n + e.points, 0);
  assert.ok(Math.abs(force - pay / 2) <= 5 * drops(8), `${force} of ${pay / 2}`);
  assert.ok(events.every((e) => e.type !== 'towerDown'));
});

test("what the base's own guns destroy counts for the win and pays nothing", () => {
  const sim = baseSim({ sector: 5, base: BASE_STATES.full }), events = fly(sim, 420, { until: () => sim.baseFight.over, each: slay(sim, { owner: 'enemy', side: 'compact', source: sim.baseFight.guns.guns[0].ship.id }) });
  assert.equal(sim.baseFight.over, 'won');
  const earned = typed(events, 'kill').reduce((n, e) => n + e.points, 0);
  fly(sim, 0.1);
  assert.ok(sim.score - earned - typed(events, 'sectorClear').reduce((n, e) => n + e.boss + e.bonus, 0) < 10 * battlePay(5) * 0.6);
});

test('the tower down: it breaks up for three seconds in which nothing hurts you, then the run is over', () => {
  const sim = baseSim({ invincible: false }), f = sim.baseFight;
  fly(sim, 1);
  assert.equal(bossBar(sim).hull, 1);
  f.stands.tower.dmg.hull = 0.4 * f.stands.tower.dmg.hullMax;
  assert.deepEqual(typed(fly(sim, 0.2), 'towerWarn').map((e) => e.share), [0.5]);
  f.stands.tower.dmg.hull = 0;
  f.stands.tower.dmg.dead = true;
  f.stands.tower.alive = false;
  const events = fly(sim, 0.1);
  assert.equal(typed(events, 'towerDown').length, 1);
  const shots = () => sim.projectiles.spawn({ pos: sim.player.flight.position.clone().setY(850), vel: new Vector3(0, -600, 0), damage: 1e4, owner: 'enemy', side: 'hegemony', life: 1, radius: 1 });
  const rest = fly(sim, 4, { each: () => { if (f.down < 1) shots(); } }), at = rest.findIndex((e) => e.type === 'baseFell');
  assert.ok(sim.player.alive, 'nothing hurts you');
  assert.ok(at > 0 && typed(rest, 'baseFell').length === 1);
  assert.ok(typed(rest, 'baseBlast').length > 8);
  const { fell, base } = f.settle();
  assert.ok(fell && base.fell === 'hegemony' && keysOf(base).every((k) => thingAt(base, k).broken));
});

test('a dropship whose squad is gone comes in over the town and fires on the tower, wherever you are', () => {
  const sim = baseSim({ sector: 5, base: baseWith({}, { free: false }) }), f = sim.baseFight;
  fly(sim, 90, { until: () => f.vehicles.length > 0 && f.landings[0].phase === 'landed' });
  const [{ ship, squad }] = f.landings, off = () => Math.hypot(ship.flight.position.x, ship.flight.position.z);
  fly(sim, 5);
  assert.ok(!ship.presses && off() > 200, 'it fights over its squad while that lives');
  for (const v of squad) kill(sim, v.ship);
  const whole = f.stands.tower.dmg.hull;
  fly(sim, 25);
  assert.ok(off() < 260, `it is ${off()} from the tower`);
  fly(sim, 10);
  assert.ok(ship.ai.quarry === f.stands.tower && f.stands.tower.dmg.hull < whole);
});

test('shot down with the tower under half it falls; at half or more it stands, and what is left of them breaks some more', () => {
  const sim = baseSim({ sector: 8, base: baseWith({ i1: 'mortar', i2: 'flak', w3: 'flak', o1: 'popup' }) }), f = sim.baseFight, before = keysOf(BASE_STATES.fight);
  fly(sim, 1);
  const left = f.settle();
  assert.ok(!left.fell && left.broken >= 1 && before.length > left.broken, `${left.broken}`);
  assert.deepEqual(f.settle(), left, 'the same however often it is asked');
  f.stands.tower.dmg.hull = 0.49 * f.stands.tower.dmg.hullMax;
  assert.ok(f.settle().fell);
});

test('the formula: the design\'s table, a strong base may lose nothing, never more than half, a gun gone with its section one of the count', () => {
  for (const [force, guard, broken] of [[6, 6, 2.4], [10, 29, 1.9], [14, 29, 3.4], [16, 29, 4.3], [10, 99, 0.6], [14, 99, 1.2], [16, 99, 1.6]]) assert.ok(Math.abs(breaks(force, guard) - broken) < 0.06, `${force} ${guard}: ${breaks(force, guard)}`);
  assert.equal(breaks(0, 0), 0);
  const base = baseWith({ w1: 'flak', w2: 'flak', w3: 'flak' }), all = keysOf(base).filter((k) => k !== 'tower').length;
  for (let s = 0; s < 200; s++) {
    const keys = drawBroken(base, 3, createRng(s));
    assert.equal(keys.length, 3);
    for (const n of [1, 2, 3]) if (keys.includes(`wall${n}`)) assert.ok(keys.includes(`w${n}`), keys.join());
    assert.ok(drawBroken(base, 99, createRng(s)).length <= Math.ceil(all / 2));
  }
  assert.ok(guardOf(BASE_STATES.full) > 1.9 * guardOf(BASE_STATES.fight));
  assert.ok(guardOf(fall(BASE_STATES.fight, 'compact')) === 0);
});

test('on the screen: what is left at the top, and the run-over words', () => {
  const sim = baseSim({ sector: 8 }), f = sim.baseFight;
  fly(sim, 1);
  assert.equal(phaseLabel(sim), `DEFEND CAIRN · ${drops(8)} DROPSHIPS`);
  f.stands.tower.dmg.hull = 1;
  const { summary } = endRun(createRun(1, [], undefined, 'compact'), sim, { ...startingProgress(1), side: 'compact' }), m = summaryModel(summary);
  assert.equal(m.hero.big, 'Cairn has fallen');
  assert.match(m.hero.under.flat().join(' '), /The Hegemony ransacked it .* half the usual price\. They will not be back for 6 sectors\./);
  assert.equal(m.base.fell, true);
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(summary))).base, summary.base);
});

test('a hit on the tower is worth little while you fight whoever fired it, and twelve times that from one at the tower you have left alone', () => {
  const { fought, after, alone } = ON_TOWER, at = (ship) => towerFire(ship, 100);
  assert.deepEqual([at(undefined), at({}), at({ atTower: 99 - after }), at({ atTower: 101 - after }), at({ atTower: 10, spottedAt: 101 - after }), at({ atTower: 10, spottedAt: 20 })], [fought, fought, alone, fought, fought, alone]);
  const sim = baseSim({ quiet: true }), { tower } = sim.baseFight.stands, [tank] = sim.baseFight.driven.setDown('east', { x: 412, z: -8 }), lost = (since) => {
    const had = tower.dmg.hull, from = tower.flight.position.clone().add(new Vector3(200, 100, 0));
    tank.ship.atTower = sim.time - since;
    sim.projectiles.spawn({ pos: from, vel: new Vector3(-600, 0, 0), damage: 10, owner: 'enemy', source: tank.ship.id, side: 'hegemony', life: 1, radius: 1 });
    fly(sim, 0.5);
    return had - tower.dmg.hull;
  };
  tank.ship.stun = Infinity;
  const soft = lost(1), hard = lost(after + 1);
  assert.ok(soft > 0 && Math.abs(hard / soft - alone / fought) < 1e-6, `${soft}, ${hard}`);
});
