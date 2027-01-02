// The air over two armies (src/sim/warair.js; the ground war design, §3b): who comes, what they go for, how high, what falls, and what breaking their lots brings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Vector3 } from 'three';
import { circle, warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';
import { createRng } from '../src/core/rng.js';
import { FIRE, HITS_YOU, POST_GUN } from '../src/sim/groundwar.js';
import { createFlierLots } from '../src/sim/groundfliers.js';
import { createEffects } from '../src/render/effects.js';
import { createOrdnanceView } from '../src/render/ordnance.js';
import { createWarFlights, LINE } from '../src/render/warflights.js';
import { createOrdnance } from '../src/sim/ordnance.js';
import { RAIDS } from '../src/sim/basefight.js';
import { AIR_MOST, RUN, THEIRS, YOURS } from '../src/sim/warair.js';

const war = (over) => { const sim = warSim(over); sim.invincible = true; return sim; };
const fly = (sim, seconds, each = () => {}, until = () => false) => {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(); i++) { circle(sim); sim.step(DT, controls(sim)); const now = sim.drainEvents(); events.push(...now); each(now, i); }
  return events;
};
const kill = (sim, ship, by = { owner: 'player' }) => sim.projectiles.spawn({ pos: ship.flight.position.clone().setY(ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, life: 0.05, radius: 1, ...by });
const high = (sim, e) => e.flight.position.y - sim.terrain.surfaceAt(e.flight.position.x, e.flight.position.z);
const stands = (sim) => sim.groundFight.places.filter((p) => p.side === sim.groundFight.theirs).flatMap((p) => [p.gun, p.bunker]).filter((e) => e?.alive);

test('theirs come by the lot, at most eight, every raider their own navy\'s; four of yours fly from sector 5, three before', () => {
  for (const [side, sector] of [['compact', 8], ['hegemony', 3]]) {
    const mosts = [1, 2, 3].map((seed) => { // (how many of one lot are left as the next comes is chance: three battles)
      const sim = war({ side, sector, seed }), { air, theirs } = sim.groundFight;
      let most = 0;
      fly(sim, 100, (_, i) => {
        if (i % 30) return;
        const them = air.theirs.filter((e) => e.alive);
        most = Math.max(most, them.length);
        assert.ok(them.length <= THEIRS && air.ours.length <= YOURS);
        for (const e of them) assert.ok(e.side === theirs && !e.friendly && !e.fenced);
        for (const e of air.ours) assert.ok(e.side === side && e.friendly);
        assert.ok(sim.enemies.filter((e) => !e.grounded).length <= AIR_MOST);
      });
      return most;
    });
    assert.ok(mosts.reduce((a, b) => a + b) / mosts.length >= 5, `${mosts} at once`);
    const first = war({ side, sector });
    fly(first, 3);
    assert.equal(first.groundFight.air.ours.length, sector < 5 ? 3 : 4);
  }
});

test('they come out of the haze, never beside you, and keep to their layers: the big ones high, the rest under them', () => {
  const at = { big: [], rest: [] };
  for (const seed of [3, 7]) {
    const sim = war({ sector: 12, seed, side: 'hegemony' }), { air } = sim.groundFight, met = new Set();
    fly(sim, 90, (_, i) => {
      for (const e of [...air.theirs, ...air.ours]) if (!met.has(e)) { met.add(e); assert.ok(e.flight.position.distanceTo(sim.player.flight.position) > 300, 'beside you'); }
      if (i % 30 === 0) for (const e of met) if (e.alive) at[['gunboat', 'frigate', 'sniper', 'aegis'].includes(e.role) ? 'big' : 'rest'].push(high(sim, e));
    });
  }
  for (const l of Object.values(at)) l.sort((a, b) => a - b);
  const of = (l, q) => l[Math.floor(q * (l.length - 1))];
  assert.ok(of(at.big, 0.1) > 170 && of(at.big, 0.95) < 440, `${of(at.big, 0.1)} to ${of(at.big, 0.95)}`);
  assert.ok(of(at.rest, 0.5) > 50 && of(at.rest, 0.95) < 290, `${of(at.rest, 0.5)}, ${of(at.rest, 0.95)}`);
});

test('one lot in two bombs your armour, and turns on you when you hit it; the rest come for you and your wing', () => {
  const sim = war({ sector: 8 }), { air, armies: [mine], places } = sim.groundFight, lots = new Map(), marks = new Set();
  const raids = [];
  fly(sim, 160, (events) => {
    for (const e of air.theirs) if (!lots.has(e.lot)) lots.set(e.lot, Boolean(e.raid));
    for (const ev of events) if (ev.type === 'armourRaid') raids.push(sim.time);
    for (const e of air.theirs) { if (e.raid && e.raids) marks.add(e.raids); if (sim.time % 20 < DT && !e.raid) kill(sim, e); } // room for more
    sim.groundFight.mark(armies0(sim));
  });
  const kinds = [...lots.values()];
  assert.ok(kinds.length >= 4, `${kinds.length} lots`);
  kinds.forEach((raid, i) => assert.equal(raid, i % 2 === 1, `lot ${i + 1}`));
  assert.equal(raids.length, kinds.filter(Boolean).length);
  const own = new Set(places.flatMap((p) => [p.gun, p.bunker]));
  assert.ok(marks.size > 1);
  for (const e of marks) assert.ok(e.side === mine.side && e.grounded && (e.role === 'vehicle' || own.has(e)));

  const raider = () => air.theirs.find((e) => e.alive && e.raid && e.ai.quarry === e.raids);
  fly(sim, 90, () => { for (const e of air.theirs) if (!e.raid && sim.time % 10 < DT) kill(sim, e); }, () => Boolean(raider()));
  const e = raider();
  sim.groundFight.mark(e);
  fly(sim, 1);
  assert.ok(e.ai.quarry === sim.player);
  fly(sim, 5);
  assert.ok(!e.alive || !e.raid || e.ai.quarry === e.raids, 'and goes back to its work');
});
const armies0 = (sim) => sim.groundFight.armies[1].driven.list[0].ship;

test('left alone yours hold the sky one to three minutes, then lose it: with nobody hit by you half of theirs go for your navy\'s and your armour, and no run of yours ever comes', () => {
  const held = [], on = { you: 0, others: 0 };
  for (const [seed, sector, side] of [[21, 3, 'compact'], [22, 5, 'hegemony'], [23, 8, 'compact'], [24, 12, 'hegemony'], [25, 5, 'compact'], [26, 8, 'hegemony'], [27, 12, 'compact']]) {
    const sim = war({ seed, sector, side }), { air } = sim.groundFight;
    let thin = null;
    const events = fly(sim, 240, (_, i) => {
      if (i % 30 || sim.time < 30) return;
      for (const e of air.theirs) if (e.ai.quarry) on[e.ai.quarry === sim.player ? 'you' : 'others']++;
      if (air.ours.filter((e) => e.alive).length > 1) thin = null; else thin ??= sim.time;
    });
    held.push(thin ?? 240);
    assert.equal(air.broken, 0);
    assert.ok(!events.some((e) => e.type === 'bombRun'));
  }
  held.sort((a, b) => a - b);
  assert.ok(held[3] >= 60 && held[3] <= 180, `${held.map(Math.round)}`);
  assert.ok(on.others > 0.35 * (on.you + on.others), JSON.stringify(on));
});

test('what a hit does in the air: yours little to one you have not hit, theirs the whole of it, and one that yours hit turns on them', () => {
  const sim = war({ sector: 8 }), { air, takes, mark } = sim.groundFight;
  fly(sim, 4);
  const [e] = air.theirs, [own] = air.ours;
  assert.equal(takes(e, own.id), FIRE.air.yours);
  mark(e);
  assert.equal(takes(e, own.id), FIRE.air.spotted);
  assert.equal(takes(own, e.id), 1);
  assert.equal(takes(sim.player, e.id), HITS_YOU[2]);
  e.raid = null;
  sim.groundFight.takes(e, own.id);
  e.spottedAt = -Infinity;
  fly(sim, 0.6);
  assert.ok(e.raids === own);
});

test('each lot of theirs that you break brings two strafers of yours, low from behind you, onto their foremost post; nobody else\'s kills do', () => {
  const sim = war({ sector: 5, seed: 7 }), { air } = sim.groundFight, breaks = (by) => { const n = air.theirs.filter((e) => e.alive).length; for (const e of [...air.theirs]) kill(sim, e, by); fly(sim, 0.2); return n; };
  fly(sim, 3);
  const spare = air.spare;
  assert.ok(breaks({ owner: 'enemy', side: 'compact', source: air.ours[0].id }) > 0);
  assert.equal(air.broken, 0, 'your navy\'s own win you nothing');
  assert.equal(air.bombers.length, 0);
  fly(sim, 60, () => { for (const e of air.ours) e.dmg.hull = e.dmg.hullMax; }, () => air.theirs.some((e) => e.alive));
  for (const e of stands(sim)) e.dmg.hull = e.dmg.hullMax;
  breaks();
  assert.equal(air.broken, 1);
  assert.equal(air.bombers.length, RUN.ships);
  assert.equal(air.spare, spare + 1, 'and one more of yours for it');
  const p = sim.player.flight.position, on = stands(sim)[0], hull = on.dmg.hull + on.dmg.shield, way = on.flight.position.clone().sub(p).setY(0).normalize();
  for (const { ship } of air.bombers) {
    assert.ok(ship.flight.position.clone().sub(p).dot(way) < -100, 'from behind you');
    assert.ok(high(sim, ship) < 90, `${high(sim, ship)} up`);
  }
  const low = [];
  fly(sim, 25, () => { for (const b of air.bombers) if (b.left > 0) low.push(high(sim, b.ship)); });
  assert.ok(Math.max(...low) < 120, `${Math.max(...low)} up`);
  assert.ok(!on.alive || hull - on.dmg.hull - on.dmg.shield > 0.7 * hull, `${on.role}: ${on.dmg.hull} of ${hull} left`);
  fly(sim, 25);
  assert.equal(air.bombers.length, 0, 'they go home');
});

test('they fire a few shots and stop: never more than six in a row from one ship, and over the whole sky a few a second', () => {
  const sim = war({ sector: 8, seed: 5 }), { air } = sim.groundFight, last = new Map(), flies = new Set();
  let shots = 0;
  fly(sim, 60, (events) => {
    for (const e of [...air.theirs, ...air.ours]) flies.add(e.id);
    for (const { type, id } of events) if (type === 'shot' && flies.has(id)) {
      const was = last.get(id) ?? { at: -9, n: 0 };
      last.set(id, { at: sim.time, n: sim.time - was.at < 0.5 ? was.n + 1 : 1 });
      assert.ok(last.get(id).n <= 6, `${last.get(id).n} in a row`);
      shots++;
    }
  });
  assert.ok(shots > 20 && shots < 60 * 6, `${shots} in a minute`);
});

test('with nothing left to send your navy sends again once you break a lot', () => {
  const sim = war({ sector: 5, seed: 7 }), { air } = sim.groundFight, up = () => air.ours.filter((e) => e.alive).length;
  const none = () => { for (const e of air.ours) if (e.alive) kill(sim, e, { owner: 'enemy', side: 'hegemony', source: -5 }); };
  fly(sim, 200, none, () => air.spare === 0 && up() === 0);
  assert.equal(air.spare, 0);
  fly(sim, 40, none);
  assert.equal(up(), 0, 'one came though none was left');
  fly(sim, 60, () => {}, () => air.theirs.some((e) => e.alive));
  const { broken } = air;
  for (const e of [...air.theirs]) kill(sim, e);
  fly(sim, 1);
  assert.ok(air.broken > broken);
  assert.ok(up() > 0, 'the one you won never came');
});

test('sitting out with none of yours up sends half of them to your armour, never back to you', () => {
  const sim = war({ sector: 8, seed: 23 }), { air } = sim.groundFight, on = { you: 0, armour: 0 };
  fly(sim, 90, (_, i) => {
    for (const e of air.ours) if (e.alive) kill(sim, e, { owner: 'enemy', side: 'hegemony', source: -5 });
    if (sim.time < 45 || i % 30) return;
    for (const e of air.theirs) if (e.alive && e.loose && !e.raid && e.raids?.alive) on[e.raids.role === 'vehicle' ? 'armour' : 'you']++;
  });
  assert.ok(on.armour > 20 && on.you < 0.1 * on.armour, JSON.stringify(on));
});

test('a bomb of theirs does what one over your base does, and a run of yours never has more than its two bombers up', () => {
  const sim = war({ sector: 8, seed: 5 }), { air } = sim.groundFight, seen = new Set();
  fly(sim, 200, () => {
    for (const e of air.theirs) if (e.alive && !e.raid) kill(sim, e);
    assert.ok(air.bombers.length <= RUN.ships);
    sim.ordnance.forEachActive((o) => { if (o.bomb && !air.bombs(o.source)) seen.add(o.damage); });
  });
  assert.deepEqual([...seen], [RAIDS.bomb.damage * sim.difficulty.damage]);
});

test('whoever is shot down over it falls, burning, and stays where it comes down, a bomber of yours too', () => {
  const sim = war({ sector: 5, seed: 9 }), { air } = sim.groundFight;
  fly(sim, 5);
  const falls = (e, by) => {
    const gone = (kill(sim, e, by), fly(sim, 0.2)).find((ev) => ev.type === 'explode' && ev.id === e.id);
    assert.ok(gone.wreck.falls && gone.wreck.stays && gone.wreck.lies > 0 && gone.wreck.velocity.length() > 10);
  };
  const [first] = air.theirs;
  falls(first);
  assert.equal(sim.groundFight.sideOf(first.id), sim.groundFight.theirs, 'its last shots are nobody\'s');
  fly(sim, 150, () => { for (const e of air.theirs) if (e.alive) kill(sim, e); }, () => air.bombers.length > 0);
  falls(air.bombers[0].ship, { owner: 'enemy', side: 'hegemony', source: -5 });
});

test('a bomb let go of over it is a dark lump with no tracer and no flash; a shell fired at you is a light still', () => {
  const drawn = (bomb) => {
    const fx = createEffects(new Group()), scene = new Group(), view = createOrdnanceView(scene, fx, 4), pool = createOrdnance(4), colour = new Color();
    const shell = pool.spawn({ kind: 'shell', pos: new Vector3(0, 60, 0), vel: new Vector3(0, -40, 30), life: 3, damage: 1, blast: 5, owner: 'enemy', bomb });
    for (let i = 0; i < 20; i++) { view.sync(pool, i * DT); shell.pos.addScaledVector(shell.vel, DT); }
    scene.children.find((c) => c.name === 'shell').getColorAt(0, colour);
    return { bright: Math.max(colour.r, colour.g, colour.b), laid: fx.liveParticles };
  };
  const bomb = drawn(true), shell = drawn(false);
  assert.ok(bomb.bright < 0.1 && bomb.laid === 0, JSON.stringify(bomb));
  assert.ok(shell.bright > 1 && shell.laid > 0, JSON.stringify(shell));
});

test('every ship over it draws a line behind it, in its navy\'s light, and lets go of it when it is gone', () => {
  const sim = war({ sector: 5, seed: 9 }), { air } = sim.groundFight, group = new Group(), flights = createWarFlights(sim, group), drawn = (id) => sim.enemies.find((e) => e.id === id)?.flight.position ?? null;
  const lit = () => group.children.map((m) => { const born = m.geometry.attributes.born.array; let n = 0; for (let l = 0; l < born.length; l += LINE.most * 4) if (born.subarray(l, l + LINE.most * 4).some((t) => t >= sim.time - 0.1)) n++; return n; });
  fly(sim, 6, () => flights.update(sim.time, drawn));
  assert.deepEqual(lit(), [air.ours.length, air.theirs.length]);
  assert.notDeepEqual(...group.children.map((m) => m.material.uniforms.uHot.value.toArray()));
  const was = air.theirs.length;
  kill(sim, air.theirs[0]);
  fly(sim, 0.5, () => flights.update(sim.time, drawn));
  assert.equal(lit()[1], was - 1);
});

test('with you in the thick of it ground and air together have fewer than 17 rounds up on average; a post gun of yours fires three at a time, at nobody far off', () => {
  let rounds = 0, looks = 0;
  for (const seed of [2, 3, 6]) {
    const sim = war({ seed }), guns = new Map(sim.groundFight.places.filter((p) => p.gun?.friendly).map((p) => [p.gun.id, { gun: p.gun, at: [] }]));
    assert.ok(guns.size && sim.groundFight.places.every((p) => !p.gun || p.gun.friendly || p.gun.salvo === null), "what theirs fire at you is as anywhere");
    fly(sim, 100, (events, i) => {
      for (const ev of events) if (ev.type === 'shot' && guns.has(ev.id)) guns.get(ev.id).at.push(sim.time);
      for (const { gun } of guns.values()) if (gun.alive && gun.ai.quarry && i % 30 === 0) assert.ok(gun.ai.quarry.flight.position.distanceTo(gun.flight.position) < POST_GUN.reach + 60);
      if (i % 6) return;
      looks++;
      sim.projectiles.forEachActive(() => rounds++);
      sim.ordnance.forEachActive((o) => { if (o.kind !== 'mine') rounds++; });
    });
    assert.ok([...guns.values()].some(({ at }) => at.length > 5), 'one of them fires');
    for (const { at } of guns.values()) for (let k = POST_GUN.shots; k < at.length; k++) assert.ok(at[k] - at[k - POST_GUN.shots] > POST_GUN.rest, `${at[k - POST_GUN.shots]} to ${at[k]}`);
  }
  assert.ok(rounds / looks < 17, `${(rounds / looks).toFixed(1)} rounds in the air`);
});

test('a lot of raiders is sent at the port or not as one, asked once a lot, and never where there is none to ask', () => {
  const lots = (port) => {
    let asked = 0;
    const l = createFlierLots({
      sim: {}, rng: createRng(3), mix: [['dart', 1]], most: 40, first: 0, every: [1, 1], lob() {}, fly: (role, count) => Array.from({ length: count }, () => ({ role, alive: true })),
      raid: { roles: ['dart'], load: 8, bomb: RAIDS.bomb, aim: () => null, hidden: () => false, ...(port && { port: () => asked++ % 2 === 0 }) },
    });
    l.owe(4);
    for (let i = 0; i < 4; i++) l.next(1);
    const by = [0, 1, 2, 3].map((job) => [...new Set(l.fliers.filter((e) => e.raid.job === job).map((e) => e.raid.port))]);
    return { by, asked };
  };
  assert.deepEqual(lots(true), { by: [[true], [false], [true], [false]], asked: 4 });
  assert.deepEqual(lots(false).by, [[false], [false], [false], [false]]);
});

test('a lot picked for one kind and held back, there being no room, is not sent as the other', () => {
  for (let seed = 1; seed <= 12; seed++) {
    let waits = true, came = null;
    const l = createFlierLots({
      sim: {}, rng: createRng(seed), mix: [['lancer', 0.9], ['dart', 0.1]], most: 40, first: 0, every: [1, 1], lob() {}, came: (ships, raids) => { came = { role: ships[0].role, raids }; },
      fly: (role, count) => Array.from({ length: count }, () => ({ role, alive: true })), raid: { roles: ['dart'], load: 8, bomb: RAIDS.bomb, aim: () => null, hidden: () => false, waits: () => waits },
    });
    l.owe(1);
    l.fliers.push(...Array.from({ length: 40 }, () => ({ alive: true })));
    l.next(1); // (no room)
    assert.equal(came, null);
    waits = false;
    l.fliers.length = 0;
    l.next(1);
    assert.deepEqual(came, { role: 'dart', raids: true });
  }
});
