import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { castFor, downedByYou, newWar } from '../src/sim/campaign.js';
import { DUEL } from '../src/sim/duel.js';
import { HOME_TIME, SQUADRON_AT, enemySquadron } from '../src/sim/enemysquad.js';
import { TIER_XP, settlePilots } from '../src/sim/pilots.js';
import { rankPerks } from '../src/sim/ranks.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { capitalsOf, flying, fly } from './battlekit.js';
import { DT } from './simkit.js';
import { Vector3 } from 'three';
import { matesAt } from './handskit.js';

const war = () => newWar(3).campaign;
const castOfWar = () => castFor(war(), 'compact');
const squadron = (more = {}, seed = 1) => enemySquadron(createRng(seed), { cast: castOfWar(), mates: matesAt('compact', 'regular', 2, 3), sector: 8, side: 'hegemony', ...more });

test('as many as you bring, two at least and four at most, at your mates\' average tier', () => {
  for (const [mates, count] of [[0, 2], [1, 2], [2, 2], [3, 3], [4, 4]]) {
    assert.equal(squadron({ mates: matesAt('compact', 'regular', mates, 3) }).length, count, `${mates} mates`);
  }
  assert.ok(squadron().every((p) => p.tier === 'regular' && p.kit));
});

test('from sector 10 their leader is one tier up', () => {
  const [leader, other] = squadron({ sector: DUEL.leaderUp });
  assert.equal(leader.tier, 'veteran');
  assert.equal(other.tier, 'regular');
});

test('a sworn rival leads, else the nemesis, else the best', () => {
  const cast = castOfWar();
  assert.equal(squadron({ cast: cast.map((p, i) => (i === 3 ? { ...p, owes: 'you' } : p)) })[0].id, cast[3].id);
  assert.equal(squadron({ cast: cast.map((p, i) => (i === 2 ? { ...p, nemesis: { falls: 0, title: 'X' } } : p)) })[0].id, cast[2].id);
  assert.equal(squadron({ cast: cast.map((p, i) => ({ ...p, tier: i === 4 ? 'veteran' : 'rookie' })) })[0].id, cast[4].id);
});

test('an elite fills a place the cast cannot, on no roster', () => {
  const made = squadron({ cast: castOfWar().slice(0, 1), mates: matesAt('compact', 'regular', 3, 3) });
  assert.deepEqual(made.map((p) => Boolean(p.reserve)), [false, true, true]);
  assert.deepEqual(made.slice(1).map((p) => p.callsign), ['ELITE', 'ELITE 2']);
});

/** A battle of a war: you for the Compact with two regular mates, the war's rivals to meet. */
function battle({ pilots = { cast: castOfWar(), due: [], forced: false } } = {}) {
  const sim = createSim({
    seed: 3, environment: 'belt', loadout: mergeLoadout({}), ship: flying('compact'),
    sector: {
      number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival: 'hegemony' },
      territory: { kind: 'rival', sides: ['hegemony'], wing: 0 }, squadron: matesAt('compact', 'regular', 2, 3), pilots,
    },
  });
  sim.invincible = true;
  return sim;
}
const rivals = (sim) => sim.enemies.filter((e) => e.alive && e.role === 'rival');
const arrivedAt = (sim) => fly(sim, SQUADRON_AT + 2, (e) => e.type === 'pilotArrive' && e.lead);

test('the squadron arrives together at 1:00, and only in a war (with its cast)', () => {
  const sim = battle();
  fly(sim, SQUADRON_AT - 1);
  assert.equal(rivals(sim).length, 0);
  fly(sim, 3);
  assert.equal(rivals(sim).length, 2);
  const bare = battle({ pilots: null });
  fly(bare, SQUADRON_AT + 2);
  assert.equal(rivals(bare).length, 0);
});

test('a striker goes for a part of your capital, and asks no quarter', () => {
  const sim = battle();
  arrivedAt(sim);
  fly(sim, 3);
  const { ours } = capitalsOf(sim);
  assert.ok(rivals(sim).every((e) => e.order?.quarry?.mount?.host === ours));
  assert.ok(rivals(sim).every((e) => e.pilot.broke), 'their nerve rules nothing in a battle');
});

test("a named pilot's fire breaks your capital's parts", () => {
  const sim = battle();
  arrivedAt(sim);
  const { ours } = capitalsOf(sim);
  const worth = () => ours.parts.reduce((n, p) => n + (p.alive ? p.dmg.hull + p.dmg.shield : 0), 0);
  const only = () => { sim.enemies = sim.enemies.filter((e) => e.mount || e.role === 'rival'); };
  only();
  const before = worth();
  for (let i = 0; i < 40; i++) { fly(sim, 1); only(); }
  assert.ok(worth() < before, 'hurt by them alone');
});

test('hurt, a rival goes home and is out again 20 s on, whole; a sworn one never goes', () => {
  const cast = castOfWar().map((p, i) => ({ ...p, owes: i === 0 ? 'you' : undefined }));
  const sim = battle({ pilots: { cast, due: [], forced: false } });
  arrivedAt(sim);
  fly(sim, 2);
  const [sworn, other] = rivals(sim);
  for (const e of [sworn, other]) e.dmg.hull = 0.2 * e.dmg.hullMax;
  let docked = null, back = null;
  const alone = () => { // no one else to shoot them, nor to break the bay they go to
    sim.enemies = sim.enemies.filter((e) => e.mount || e.role === 'rival');
    sim.wing.length = 0;
    sim.capitals.forEach((c) => { c.shells.length = 0; });
    sworn.dmg.hull = 0.2 * sworn.dmg.hullMax;
    if (back === null) other.dmg.hull = Math.min(other.dmg.hull, 0.2 * other.dmg.hullMax);
  };
  alone();
  fly(sim, 120, (e) => {
    if (e.type === 'despawn' && e.id === other.id) docked = sim.time;
    if (e.type === 'spawn' && e.ship === other) back = sim.time;
    assert.ok(!sworn.dock, 'the sworn one stays');
    alone();
    return back !== null;
  });
  assert.ok(docked !== null, 'it docks');
  assert.ok(Math.abs(back - docked - HOME_TIME) < 0.1, `back after ${back - docked}`);
  assert.equal(other.dmg.hull, other.dmg.hullMax);
});

test('a rival shot down in a battle misses no run and dies of nothing: the war counts the battle once', () => {
  const c = war();
  const p = c.rosters.hegemony[0];
  p.xp = TIER_XP.regular;
  const out = settlePilots(c.rosters, {
    side: 'compact', rival: 'hegemony', met: { [p.id]: { downed: { how: 'brokeUp', by: 'you', battle: true }, killedYou: false, kills: 1 } }, squadron: [],
    rng: createRng(1), seed: c.seed, made: c.made, taken: [], perks: rankPerks(0),
  });
  const after = out.rosters.hegemony.find((x) => x.id === p.id);
  assert.equal(after.out, 0);
  assert.equal(after.record.downed, p.record.downed + 1);
  assert.equal(after.record.you.downed, p.record.you.downed + 1);
  assert.ok(!out.dead.some((d) => d.callsign === p.callsign));
});

test('their squadron leaves with their beaten fleet, and none arrives once the battle is over', () => {
  const sim = battle();
  arrivedAt(sim);
  fly(sim, 3);
  const { theirs } = capitalsOf(sim);
  theirs.finishedBy = 'capital';
  assert.ok(fly(sim, 2, (e) => e.type === 'battleOver'));
  fly(sim, 1);
  assert.equal(rivals(sim).length, 0);
  const lost = battle();
  fly(lost, 40);
  capitalsOf(lost).ours.hullBar.hp = 1e-6;
  assert.ok(fly(lost, 90, (e) => e.type === 'battleOver'), 'their broadside finishes it');
  assert.equal(lost.battleOver, 'lost');
  fly(lost, SQUADRON_AT);
  assert.equal(rivals(lost).length, 0);
});

test('they fight on while their capital\'s finisher is open, one hurt finding no bay there to go home to, and leave once it is done', () => {
  const sim = battle();
  arrivedAt(sim);
  const { theirs } = capitalsOf(sim);
  theirs.hullBar.hp = 1e-6;
  assert.ok(fly(sim, 90, (e) => e.type === 'coreExposed' && e.id === theirs.id));
  const out = rivals(sim).length;
  assert.ok(out > 0 && !sim.battleOver);
  fly(sim, 5);
  assert.ok(rivals(sim).length > 0, 'still in the fight');
  const hurt = rivals(sim)[0];
  hurt.dmg.hull = hurt.dmg.hullMax * 0.05;
  let docking = false;
  fly(sim, theirs.core.left - 1, () => { docking ||= Boolean(hurt.dock); });
  assert.ok(!docking, 'a dying ship takes nobody in');
  assert.ok(fly(sim, 6, (e) => e.type === 'battleOver' && e.won && e.by === 'capital'), 'our guns finish it');
  fly(sim, 1);
  assert.equal(rivals(sim).length, 0);
});

test('a striker you shoot turns on you; one sworn goes for no part', () => {
  const cast = castOfWar().map((p, i) => ({ ...p, owes: i === 0 ? 'you' : undefined }));
  const sim = battle({ pilots: { cast, due: [], forced: false } });
  arrivedAt(sim);
  fly(sim, 3);
  const [sworn, striker] = rivals(sim);
  assert.equal(sworn.strike, undefined);
  assert.equal(striker.order.quarry.mount.host, capitalsOf(sim).ours);
  const at = striker.flight.position.clone(), from = at.clone().add(new Vector3(0, 0, 60));
  sim.player.flight.position.copy(from);
  sim.projectiles.spawn({ pos: from, vel: at.sub(from).setLength(900), damage: 1, owner: 'player', life: 1, radius: 2 });
  assert.ok(fly(sim, 1, (e) => e.type === 'hit' && e.targetId === striker.id), 'the shot missed');
  fly(sim, DT);
  assert.equal(striker.order?.quarry, sim.player);
});

test("a rival downed in a battle counts for no line in the war's tally", () => {
  const log = (battle) => ({ downed: { how: 'brokeUp', by: 'you', ...(battle ? { battle: true } : {}) } });
  assert.equal(downedByYou({ a: log(true), b: log(false) }), 1);
});
