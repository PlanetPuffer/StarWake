// The Grafter (docs/superpowers/specs/2026-12-23-bloom-ship-design.md): the ship, the tendril and what it tears, a ship
// without its gun, and the stolen guns (src/sim/rack.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { inArc } from '../src/sim/batteries.js';
import { SHIPS, buy, chooseSide, chooseShip, flyable, mergeProgress, priceOf, refusalOf, shipStats, startingProgress } from '../src/sim/progress.js';
import { RACK_SOURCE, STOLEN, TENDRIL, WORN_MOST, grownSet, gunOn, placeFor } from '../src/sim/rack.js';
import { advanceRun, createRun, foldLeg, restartSector, routeCards, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { masteryPanel, trackEffect } from '../src/ui/dockmodel.js';
import { DT, arena, controls, placeAhead, run } from './simkit.js';

const pilot = (points = 60, more = {}) => ({ ...startingProgress(7), credits: 100000, side: 'bloom', standing: { bloom: { points } }, ...more });
const owned = (tracks = {}, perks = []) => {
  const p = chooseShip(buy(pilot(), { kind: 'ship', id: 'grafter' }).progress, 'grafter');
  Object.assign(p.fleet.grafter.tracks, tracks);
  if (perks.length) p.mastery = { ...p.mastery, grafter: { points: [0, 10, 30, 60][perks.length], perks } };
  return p;
};
const stats = (tracks, perks) => shipStats(owned(tracks, perks), 'grafter');
const grafter = (tracks, loadout = {}, perks = []) => arena(loadout, {}, 5, { ship: stats(tracks, perks) });
const CLOAK = { modules: [{ id: 'cloak', level: 1 }] };

/** An enemy of `role`, stunned, unshielded and at `share` of a deep hull; its `keep(d)` puts it `d` of clear space ahead. */
function prey(sim, role, d, share = 0.4, side = 0) {
  const e = sim.spawnEnemy(role, new Vector3(0, 0, -300));
  e.stun = 1e3;
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hullMax = 1e4;
  e.dmg.hull = share * 1e4;
  e.keep = (gap = d) => placeAhead(sim, e, gap + e.radius + sim.player.radius, side);
  e.keep();
  return e;
}
const hold = (sim, ...ships) => () => {
  for (const e of ships) if (e.alive) e.keep();
  return controls(sim);
};
const kinds = (sim) => sim.rack.guns.map((g) => g?.kind ?? null);
const wear = (sim, ...list) => { sim.rack.guns = list.map((kind) => (kind ? { kind, paint: null } : null)); };
/** Every shot the stolen guns fire from now on, as it was asked for. */
function fired(sim) {
  const out = [];
  for (const pool of [sim.projectiles, sim.ordnance]) {
    const spawn = pool.spawn;
    pool.spawn = (o) => {
      if (o.source === RACK_SOURCE) out.push({ ...o, t: sim.time });
      return spawn.call(pool, o);
    };
  }
  return out;
}

test("the Grafter is the Bloom's, rank 3, 3,000 credits, with its numbers, its Sap track and three places", () => {
  const s = SHIPS.grafter, buyIt = { kind: 'ship', id: 'grafter' };
  assert.deepEqual([s.name, s.side, s.rank, s.signature, s.speed, s.turn, s.boost, s.hull, s.shield, s.fireRate, s.range, s.damage],
    ['Grafter', 'bloom', 3, 'sap', 1, 1.05, 1.05, 1, 1, 1, 1, 0.75]);
  assert.deepEqual(s.slots, { secondary: [1, 2], module: [1, 2] });
  assert.equal(priceOf(pilot(), buyIt), 3000);
  assert.equal(refusalOf(pilot(20), buyIt), 'rank');
  assert.equal(refusalOf({ ...pilot(), side: 'compact' }, buyIt), 'side');
  const own = owned();
  assert.ok(flyable(own, 'grafter'));
  assert.equal(flyable(chooseSide(own, 'hegemony'), 'grafter'), false);
  assert.deepEqual(stats().rack, { count: 3, damage: 1, reach: 80, tear: 1, feast: 5, boost: 0 });
  assert.ok(Math.abs(stats({ sap: 5 }).rack.damage - 2.2) < 1e-9);
  assert.match(trackEffect(own, 'grafter', 'sap'), /^Sap 1 → 2 · Stolen gun damage 100% → 130%$/);
  assert.equal(shipStats(startingProgress(1)).rack, null);
});

test('its save loads, and one from before it is as it was; what it flew before it had perks counts towards them', () => {
  const own = JSON.parse(JSON.stringify(owned({ sap: 3 })));
  assert.equal(mergeProgress(own, 1).fleet.grafter.tracks.sap, 3);
  assert.equal(mergeProgress(own, 1).ship, 'grafter');
  const before = JSON.parse(JSON.stringify(startingProgress(3)));
  assert.deepEqual(Object.keys(mergeProgress(before, 1).fleet), ['wayfarer']);
  const flown = mergeProgress({ ...owned(), mastery: { grafter: { points: 35 } } }, 1), { ranks } = masteryPanel(flown, 'grafter');
  assert.deepEqual(ranks.map((r) => [r.reached, ...r.perks.map((p) => p.name)]), [[true, 'Long tendril', 'Quick tendril'], [true, 'Long meal', 'Rush'], [false, 'Fourth slot', 'Deep roots']]);
});

test('the tendril tears the gun off a hurt enemy close by: 0.6 s from a fighter, 1.5 s from a bigger ship', () => {
  for (const [role, kind, time] of [['dart', 'repeater', 0.6], ['strafer', 'repeater', 0.6], ['sniper', 'lance', 0.6], ['gunboat', 'cannon', 1.5], ['frigate', 'launcher', 1.5], ['reaver', 'cannon', 1.5]]) {
    const sim = grafter(), e = prey(sim, role, 70);
    run(sim, time - 0.05, hold(sim, e));
    assert.equal(sim.rack.prey, e, `${role}: hold taken`);
    assert.deepEqual(kinds(sim), [], role);
    const events = run(sim, 0.1, hold(sim, e));
    assert.deepEqual(kinds(sim), [kind], role);
    assert.equal(sim.rack.guns[0].paint, e.palette, 'in the paint of the ship it came from');
    assert.ok(e.alive && e.disarmed);
    assert.deepEqual(events.filter((ev) => ev.type === 'gunTaken').map((ev) => [ev.id, ev.kind, ev.place]), [[e.id, kind, 0]]);
    run(sim, 3, hold(sim, e));
    assert.equal(kinds(sim).length, 1, 'never torn twice');
  }
});

test('not over half its hull, nor past 80, hull to hull; a hold taken lasts out to 100', () => {
  for (const [share, d, taken] of [[0.5, 79, true], [0.51, 79, false], [0.3, 81, false]]) {
    const sim = grafter(), e = prey(sim, 'dart', d, share);
    run(sim, 1, hold(sim, e));
    assert.equal(kinds(sim).length, taken ? 1 : 0, `${share} of its hull at ${d}`);
  }
  for (const [away, taken] of [[98, true], [103, false]]) {
    const sim = grafter(), e = prey(sim, 'gunboat', 70);
    run(sim, 0.5, hold(sim, e));
    const events = run(sim, 2, () => {
      e.keep(away);
      return controls(sim);
    });
    assert.equal(kinds(sim).length, taken ? 1 : 0, `at ${away}`);
    assert.equal(events.some((ev) => ev.type === 'tendrilSlip'), !taken);
  }
});

test('one ship at a time, the nearest first; cloaking lets go', () => {
  const sim = grafter(), far = prey(sim, 'dart', 60, 0.4, 20), near = prey(sim, 'dart', 30, 0.4, -20);
  run(sim, 0.65, hold(sim, far, near));
  assert.deepEqual([Boolean(near.disarmed), Boolean(far.disarmed)], [true, false]);
  run(sim, 0.65, hold(sim, far, near));
  assert.ok(far.disarmed);
  const dark = grafter({}, CLOAK), e = prey(dark, 'gunboat', 50);
  run(dark, 0.5, hold(dark, e));
  assert.equal(dark.rack.prey, e);
  run(dark, 2, () => {
    e.keep();
    dark.player.modules[0].active = 9;
    return controls(dark);
  });
  assert.deepEqual([dark.rack.prey, kinds(dark)], [null, []]);
});

test('a ship that dies within 80 gives its gun at once, whoever killed it; past it, or already torn, nothing', () => {
  for (const [d, owner, torn, given] of [[75, 'player', false, true], [75, 'enemy', false, true], [85, 'player', false, false], [75, 'player', true, false]]) {
    const sim = grafter(), e = prey(sim, 'gunboat', d, 1);
    e.disarmed = torn;
    e.dmg.hull = 1;
    const from = e.flight.position.clone().add(new Vector3(0, 30, 0));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -900, 0), damage: 1e6, owner, side: owner === 'enemy' ? 'compact' : null, life: 1, radius: 1 });
    run(sim, 0.2, hold(sim, e));
    assert.equal(e.alive, false, `${d} by ${owner}`);
    assert.deepEqual(kinds(sim), given ? ['cannon'] : [], `${d} by ${owner}${torn ? ', torn' : ''}`);
  }
});

test("the bounty's ace gives a cannon only as it dies; what has no gun, or is yours, or is yours to answer, gives none", () => {
  const sim = grafter(), ace = prey(sim, 'strafer', 40, 0.2);
  ace.ace = 'Vane';
  run(sim, 2, hold(sim, ace));
  assert.deepEqual([sim.rack.prey, kinds(sim)], [null, []]);
  assert.equal(gunOn(ace), 'cannon');
  for (const role of ['rammer', 'minelayer', 'shielder', 'pulsedrone', 'scavenger', 'buzzsaw', 'dropship', 'courier', 'leech', 'rider', 'skimmer', 'veilwing', 'turret']) assert.equal(gunOn({ role }), null, role);
  assert.equal(gunOn({ role: 'dart', friendly: true }), null);
  assert.equal(gunOn({ role: 'dart', disarmed: true }), null);
  assert.equal(gunOn({ role: 'dart' }), 'repeater');
});

test('a disarmed gunboat, sniper and frigate fire nothing, fly on, and still count', () => {
  for (const role of ['dart', 'strafer', 'gunboat', 'tether', 'reaver', 'sniper', 'frigate', 'aegis']) {
    const shots = (torn) => {
      const sim = grafter(), e = sim.spawnEnemy(role, new Vector3(0, 0, -260));
      e.dmg.hull = e.dmg.hullMax = 1e6;
      if (torn) {
        e.dmg.hull = 4e5;
        run(sim, 1.6, () => {
          placeAhead(sim, e, 60);
          return controls(sim);
        });
        assert.ok(e.disarmed, role);
        wear(sim);
        placeAhead(sim, e, 260);
      }
      const from = e.flight.position.clone();
      const events = run(sim, 25, () => controls(sim));
      assert.ok(sim.enemies.includes(e) && e.flight.position.distanceTo(from) > 10, 'it flies on, and still counts');
      return events.filter((ev) => (ev.type === 'shot' && ev.id === e.id) || (['snipe', 'aim', 'beam', 'missile'].includes(ev.type) && ev.owner !== 'player')).length;
    };
    assert.ok(shots(false) > 0, `${role} fires`);
    assert.equal(shots(true), 0, `${role} torn`);
  }
});

test('one torn first pays as it would whole', () => {
  const paid = (torn) => {
    const sim = grafter(), e = prey(sim, 'gunboat', 60, torn ? 0.4 : 1);
    run(sim, 1.6, hold(sim, e));
    assert.equal(Boolean(e.disarmed), torn);
    const score = sim.score;
    e.dmg.hull = 1;
    e.dmg.hullMax = 100;
    const at = e.flight.position.clone().add(new Vector3(0, 0, 20));
    sim.projectiles.spawn({ pos: at, vel: new Vector3(0, 0, -400), damage: 50, owner: 'player', life: 1, radius: 0.6 });
    run(sim, 0.3, hold(sim, e));
    assert.equal(e.alive, false);
    return [sim.score - score, sim.kills];
  };
  assert.deepEqual(paid(true), paid(false));
});

test("an empty place takes any gun; with three worn a better one takes the weakest's, never a second of its kind", () => {
  const g = (...list) => list.map((kind) => kind && { kind });
  assert.equal(placeFor([], 3, 'repeater'), 0);
  assert.equal(placeFor(g('repeater'), 3, 'repeater'), 1);
  assert.equal(placeFor(g('repeater', null, 'lance'), 3, 'repeater'), 1);
  assert.equal(placeFor(g('repeater', 'repeater', 'repeater'), 3, 'repeater'), -1);
  assert.equal(placeFor(g('cannon', 'repeater', 'repeater'), 3, 'lance'), 1);
  assert.equal(placeFor(g('cannon', 'repeater', 'lance'), 3, 'cannon'), -1, 'a second cannon is eaten');
  assert.equal(placeFor(g('cannon', 'repeater', 'lance'), 3, 'launcher'), 1);
  assert.equal(placeFor(g('cannon', 'launcher', 'lance'), 3, 'repeater'), -1);
  const sim = grafter();
  wear(sim, 'cannon', 'repeater', 'lance');
  const e = prey(sim, 'dart', 40);
  run(sim, 0.65, hold(sim, e));
  assert.deepEqual(kinds(sim), ['cannon', 'repeater', 'lance']);
  assert.ok(sim.rack.feast > 4.8, 'eaten: they fire faster for 5 s');
});

test('each gun fires acid by itself at its own kind of target, at its rate, and half as fast again after a meal', () => {
  const sim = grafter({ sap: 3 });
  wear(sim, 'repeater');
  const near = prey(sim, 'gunboat', 150, 1), far = prey(sim, 'dart', 280, 1, 60);
  const out = fired(sim);
  run(sim, 10, hold(sim, near, far));
  assert.ok(out.length >= 18 && out.length <= 21, `${out.length} bolts in 10 s`);
  assert.ok(out.every((o) => o.damageKind === 'acid' && Math.abs(o.damage - STOLEN.repeater.damage * 1.6) < 1e-9));
  assert.equal(sim.rack.mounts[0].target, near);
  assert.ok(near.dmg.hull < 1e4 && far.dmg.hull === 1e4);
  sim.rack.feast = 4;
  const n = out.length;
  run(sim, 4, hold(sim, near, far));
  assert.ok(out.length - n >= 11 && out.length - n <= 13, `${out.length - n} fed`);

  const lance = grafter();
  wear(lance, 'lance');
  const close = prey(lance, 'gunboat', 100, 1, -90), mid = prey(lance, 'dart', 300, 1, 80), last = prey(lance, 'dart', 500, 1, 0);
  const beams = run(lance, 10.5, hold(lance, close, mid, last)).filter((ev) => ev.type === 'beam' && ev.stolen);
  assert.equal(beams.length, 3);
  assert.deepEqual([close.dmg.hull, mid.dmg.hull], [1e4, 1e4]);
  assert.ok(Math.abs(1e4 - last.dmg.hull - 3 * STOLEN.lance.damage) < 1e-6, 'the farthest');

  const cannon = grafter();
  wear(cannon, null, 'cannon');
  const weak = prey(cannon, 'dart', 100, 0.6, 40), tough = prey(cannon, 'dart', 300, 1);
  const slugs = fired(cannon);
  run(cannon, 10.2, hold(cannon, weak, tough));
  assert.ok(slugs.length >= 4 && slugs.length <= 5, `${slugs.length} slugs`);
  assert.equal(cannon.rack.mounts[1].target, tough);

  const pod = grafter();
  wear(pod, 'launcher');
  const mine = prey(pod, 'dart', 300, 1), other = prey(pod, 'dart', 200, 1, 190);
  const missiles = fired(pod);
  run(pod, 9, hold(pod, mine, other));
  assert.equal(pod.player.target, mine);
  assert.equal(missiles.length, 4);
  assert.ok(missiles.every((m) => m.kind === 'missile' && m.target === mine));
  assert.ok(mine.dmg.hull < 1e4);
});

test('they fire any way, and hold past their reach and while cloaked', () => {
  for (const [side, ahead] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const sim = grafter();
    wear(sim, 'repeater', 'repeater', 'repeater');
    const e = prey(sim, 'dart', 100, 1);
    e.keep = () => placeAhead(sim, e, ahead * 150, side * 150);
    const out = fired(sim);
    run(sim, 3, hold(sim, e));
    assert.ok(out.length >= 10, `${side}, ${ahead}: ${out.length}`); // two of the three, at the least
  }
  const { plan } = grafter().player, way = new Vector3(), level = new Quaternion(), rng = createRng(4), any = () => way.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1));
  for (let i = 0; i < 400; i++) assert.ok(any() && plan.pivots.some((spec) => inArc(spec, level, way)), `none bears on ${way.toArray()}`);
  const sim = grafter({}, CLOAK);
  wear(sim, 'repeater', 'cannon', 'lance');
  const e = prey(sim, 'dart', 700, 1), out = fired(sim);
  const quiet = run(sim, 6, hold(sim, e));
  assert.equal(out.length + quiet.filter((ev) => ev.stolen).length, 0, 'past every reach');
  const dark = run(sim, 6, () => {
    e.keep(250);
    sim.player.modules[0].active = 9;
    return controls(sim);
  });
  assert.equal(out.length + dark.filter((ev) => ev.stolen).length, 0, 'cloaked');
});

// ---- its perks ----

test('Long tendril reaches 110 and holds to 130, the dying too; Quick tendril tears in half the time and reaches 70', () => {
  for (const [perks, d, time] of [[['a'], 108, 1.5], [['b'], 68, 0.75]]) {
    const sim = grafter({}, {}, perks), e = prey(sim, 'gunboat', d);
    run(sim, time - 0.05, hold(sim, e));
    assert.deepEqual([sim.rack.prey, kinds(sim)], [e, []], `${perks}`);
    run(sim, 0.1, hold(sim, e));
    assert.deepEqual(kinds(sim), ['cannon']);
    const far = grafter({}, {}, perks), past = prey(far, 'gunboat', d + 4);
    run(far, 2, hold(far, past));
    assert.equal(far.rack.prey, null, `not at ${d + 4}`);
  }
  for (const [away, held] of [[128, true], [133, false]]) {
    const sim = grafter({}, {}, ['a']), e = prey(sim, 'gunboat', 100);
    run(sim, 0.3, hold(sim, e));
    run(sim, 0.3, () => {
      e.keep(away);
      return controls(sim);
    });
    assert.equal(sim.rack.prey, held ? e : null, `held at ${away}`);
  }
  for (const [perks, d, given] of [[['a'], 108, true], [['b'], 75, false]]) {
    const sim = grafter({}, {}, perks), e = prey(sim, 'gunboat', d, 1);
    e.dmg.hull = 1;
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -900, 0), damage: 1e6, owner: 'player', life: 1, radius: 1 });
    run(sim, 0.2, hold(sim, e));
    assert.deepEqual([e.alive, kinds(sim)], [false, given ? ['cannon'] : []]);
  }
});

test('Long meal feeds the guns for 8 s; Rush for 3 s, and gives back a quarter of your boost', () => {
  for (const [perks, feast, back] of [[['a'], 5, 0], [['a', 'a'], 8, 0], [['a', 'b'], 3, 0.25]]) {
    const sim = grafter({}, {}, perks), most = sim.player.flight.boost;
    wear(sim, 'cannon', 'repeater', 'lance');
    sim.player.flight.boost = 0.1 * most;
    const e = prey(sim, 'dart', 40);
    let fed = 0, was = 0, gained = 0;
    run(sim, 1, () => {
      e.keep();
      gained = Math.max(gained, sim.player.flight.boost - was); // in one step: more than its refill gives
      was = sim.player.flight.boost;
      fed = Math.max(fed, sim.rack.feast);
      return controls(sim);
    });
    assert.ok(Math.abs(fed - feast) < 0.05, `${perks}: fed ${fed}`);
    assert.ok(back ? gained >= back * most : gained < 0.15 * most, `${perks}: ${gained} of ${most}`);
  }
});

test('Fourth slot wears four, all of them firing; Deep roots hit harder, your own gun less', () => {
  const plain = stats(), four = stats({}, ['b', 'b', 'a']), deep = stats({}, ['b', 'b', 'b']);
  assert.deepEqual([four.rack.count, four.damage], [4, plain.damage]);
  assert.ok(Math.abs(four.rack.damage - 0.8) < 1e-9 && Math.abs(deep.rack.damage - 1.25) < 1e-9);
  assert.ok(Math.abs(deep.damage - 0.93 * plain.damage) < 1e-9);
  assert.ok(Math.abs(stats({}, ['a', 'a', 'a']).rack.damage - 0.97 * 0.95 * 0.8) < 1e-9, "Long tendril takes 3%, Long meal 5%");
  const sim = grafter({}, {}, ['b', 'b', 'a']), out = fired(sim);
  wear(sim, 'repeater', 'repeater', 'repeater');
  const last = prey(sim, 'dart', 40);
  run(sim, 0.4, hold(sim, last));
  assert.deepEqual(kinds(sim), ['repeater', 'repeater', 'repeater', 'repeater'], 'the empty place on its tail takes any gun');
  last.dmg.hull = last.dmg.hullMax;
  out.length = 0;
  run(sim, 5, () => {
    last.keep(150);
    return controls(sim);
  });
  assert.equal(sim.rack.mounts[3].target, last);
  assert.ok(out.length >= 25, `${out.length} bolts in 5 s`);
  assert.ok(out.every((o) => Math.abs(o.damage - STOLEN.repeater.damage * 0.8) < 1e-9));
});

test('with three places again, the fourth gun is kept but neither fires nor counts', () => {
  assert.equal(placeFor(['cannon', 'repeater', 'repeater', 'lance'].map((kind) => ({ kind })), 3, 'lance'), 1);
  const sim = grafter({}, {}, ['b', 'b', 'b']);
  wear(sim, null, null, null, 'cannon');
  const e = prey(sim, 'gunboat', 150, 1), out = fired(sim);
  run(sim, 4, hold(sim, e));
  assert.deepEqual([out.length, kinds(sim)[3]], [0, 'cannon']);
});

// ---- the run ----

const flying = () => {
  const progress = owned();
  const r = createRun(11, [], 'grafter', 'bloom');
  return { progress, r, sim: createSim({ ...sectorOptions(r), ship: shipStats(progress) }) };
};

test("a run starts with three empty places; its guns come along over a warp, a planet's legs and a sector flown again", () => {
  const { r, sim, progress } = flying();
  assert.deepEqual(sim.rack.guns, []);
  wear(sim, 'lance', 'repeater');
  const next = advanceRun(r, sim, routeCards(r, sim.ship.perks)[0]);
  assert.deepEqual(next.rack.map((g) => g.kind), ['lance', 'repeater']);
  const on = createSim({ ...sectorOptions(next), ship: shipStats(progress) });
  assert.deepEqual(kinds(on), ['lance', 'repeater']);
  wear(on, 'lance', 'repeater', 'cannon');
  assert.deepEqual(next.rack.map((g) => g.kind), ['lance', 'repeater'], 'the run keeps its own');
  const folded = foldLeg(next, on, 'surface');
  assert.deepEqual(folded.rack.map((g) => g.kind), ['lance', 'repeater', 'cannon']);
  assert.deepEqual(restartSector(folded, {}).rack.map((g) => g.kind), ['lance', 'repeater'], 'what you brought in');
  assert.deepEqual(createRun(12, [], 'grafter', 'bloom').rack, [], 'gone in a new run');
  assert.equal(createRun(12, [], 'wayfarer', 'bloom').rack, null);
});

test('the ark grows a set on a Grafter first boarded in mid-run', () => {
  assert.deepEqual(grownSet(3).map((g) => g.kind), ['repeater', 'repeater', 'repeater']);
  assert.deepEqual(grownSet(7).map((g) => g.kind), ['repeater', 'lance', 'cannon']);
});

test('the same seed flies the same fight', () => {
  const fly = () => {
    const { sim } = flying();
    wear(sim, 'repeater', 'cannon', 'lance');
    run(sim, 25, () => controls(sim, { fire: true, throttle: 0.7 }));
    return JSON.stringify([kinds(sim), sim.score, sim.player.flight.position.toArray(), sim.enemies.map((e) => [e.role, e.dmg.hull, e.disarmed])]);
  };
  assert.equal(fly(), fly());
});

test("its three knots stand on top; the tendril's numbers are the design's", () => {
  const { pivots, radius } = grafter().player.plan;
  assert.equal(pivots.length, 3);
  const four = grafter({}, {}, ['a', 'a', 'a']).player.plan;
  assert.equal(four.pivots.length, WORN_MOST);
  assert.deepEqual([four.pivots.slice(0, 3), four.radius], [pivots, radius], 'the fourth is one more, and the ship no bigger');
  assert.ok(four.pivots[3].at[2] > four.pivots[2].at[2], 'on the tail');
  for (const p of four.pivots) assert.ok(p.at[1] > 0.1 * radius && p.guns.length === 0);
  assert.deepEqual([TENDRIL.slack, TENDRIL.hurt, TENDRIL.light, TENDRIL.heavy, TENDRIL.fed], [20, 0.5, 0.6, 1.5, 1.5]);
});
