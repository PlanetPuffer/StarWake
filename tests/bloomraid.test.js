// Who flies over your base in the Bloom's raid on its ground, and what the base's guns are worth to what it lands (src/sim/baseroster.js, basepods.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { LANDED_HULL } from '../src/sim/basedrops.js';
import { createRoster, fliersOf } from '../src/sim/baseroster.js';
import { ATTACK_FROM, PACK_STOUT, podsFor } from '../src/sim/baseattack.js';
import { FLYER_ROLES } from '../src/sim/bloomflyers.js';
import { BELL } from '../src/sim/packs.js';
import { SKIMMER_SHOAL } from '../src/sim/run.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, baseWith, usualAt } from './basefightkit.js';

const raid = (o = {}) => baseSim({ by: 'bloom', size: 'raid', sector: 8, base: usualAt(o.sector ?? 8), ...o });
/** `sim` flown `seconds` with you out of reach over the town and nothing of theirs shot down but what `each(sim, came)` takes; the lots that came, `{ t, roles, raid }`. */
function lots(sim, seconds, each = () => {}) {
  const seen = new Set(), out = [];
  for (let t = 0; t < seconds && !sim.baseFight.over; t += DT) {
    sim.player.flight.position.set(0, 640, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const came = sim.baseFight.fliers.filter((e) => !seen.has(e));
    came.forEach((e) => seen.add(e));
    if (came.length) out.push({ t, roles: came.map((e) => e.role), raid: came.some((e) => e.raid) });
    each(sim, came, t);
  }
  return out;
}

test('the Bloom flies its own ships over your base, many kinds of them, each from its sector, and no wreck', () => {
  const by = Object.fromEntries([5, 8].map((sector) => [sector, new Set()]));
  for (const sector of [5, 8]) for (let seed = 1; seed <= 6; seed++) {
    const sim = raid({ sector, seed, base: BASES.start }), old = [];
    lots(sim, 110, (s, came, t) => { for (const e of came) { by[sector].add(e.role); old.push([t, e]); } for (const [at, e] of old) if (t > at + 20) e.alive = false; });
  }
  for (const sector of [5, 8]) {
    const kinds = [...by[sector]];
    assert.ok(kinds.every((role) => ['skimmer', 'leech', 'needlefin', 'veilwing', 'barbshell', ...FLYER_ROLES].includes(role)), `${kinds}`);
    assert.ok(['skimmer', 'striker', 'gunner'].every((role) => by[sector].has(role)) && kinds.length >= 6, `${kinds}`);
  }
  assert.ok(!by[5].has('shutter') && by[8].has('shutter'));
});

test('skimmers come by the shoal, a striker and a gunner one at a time, and room is kept for no more than eight', () => {
  const shoals = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const sim = raid({ seed, base: BASES.start });
    for (const { roles } of lots(sim, 90, (s) => {
      const up = s.baseFight.fliers.filter((e) => e.alive), fins = up.filter((e) => e.role === 'needlefin').length;
      assert.ok(up.length - fins + fins / 3 <= 8, `${up.map((e) => e.role)}`);
      for (const role of FLYER_ROLES) assert.ok(up.filter((e) => e.role === role).length <= 1, `two of ${role}`);
    })) if (roles[0] === 'skimmer') shoals.add(roles.length);
  }
  assert.ok([...shoals].every((n) => n <= SKIMMER_SHOAL[1]) && Math.max(...shoals) >= 4 && shoals.size >= 3, `${[...shoals]}`);
});

test('with each wave a striker or a gunner goes for the guns and the buildings, never for the tower while there is one of those', () => {
  let raids = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const sim = raid({ seed });
    lots(sim, 60, (s, came) => {
      for (const e of came) if (e.raid) { raids++; assert.ok(['striker', 'gunner'].includes(e.role), e.role); }
      for (const e of s.baseFight.fliers) if (e.alive && e.raids) assert.notEqual(e.raids.stand?.kind, 'tower');
    });
  }
  assert.ok(raids >= 4, `${raids}`);
});

// ---------- what the base's guns are worth ----------

const DOZEN = [[0, 0], [7, 3], [-6, 5], [3, -8], [-8, -4], [6, 11]].flatMap(([x, z]) => [[x, z], [x + 26, -z + 6]]), SQUAD = [[0, 0], [14, 5], [28, -2]];
/** The share of its weight that defence `id` alone takes in a minute of what `by` has landed: a raid's squad of three, as tough as all its dropship lands (the ship itself too: LANDED_HULL), or the dozen soldiers in its place. */
function takes(id, by) {
  const spot = { mortar: 'i4', rocketcarrier: 'o2', popup: 'o4' }[id] ?? 'w4', sim = baseSim({ by, size: 'raid', quiet: true, base: baseWith({ [spot]: [id, 3] }, { free: false }) });
  const [{ ship: gun }] = sim.baseFight.guns.guns, p = gun.flight.position, out = Math.hypot(p.x, p.z), k = (out + (spot[0] === 'o' ? 130 : 190)) / out, bloom = by === 'bloom', high = (x, z) => sim.terrain.surfaceAt(x, z);
  const held = (bloom ? DOZEN : SQUAD).map(([dx, dz]) => {
    const x = p.x * k + dx, z = p.z * k + dz, e = bloom ? sim.spawnEnemy('bell', new Vector3(x, high(x, z) + BELL.over, z), undefined, 5, { side: by }) : sim.spawnGround('truck', x, z, 5, { objective: false, side: by });
    Object.assign(e, { ofLanding: true, grounded: true });
    Object.assign(e.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
    return { e, hull: (bloom ? 60 : LANDED_HULL / 3) * sim.difficulty.hull, at: e.flight.position.clone(), took: 0 };
  });
  let t = 0;
  for (; t < 60 && held.some(({ e }) => e.alive); t += DT) {
    sim.player.flight.position.set(0, 9000, 0);
    for (const { e, at } of held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.stun = 1; }
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const o of held) { o.took = Math.min(1, (1e6 - o.e.dmg.hull) / o.hull); if (o.took === 1) o.e.alive = false; }
  }
  return (held.reduce((n, o) => n + o.took, 0) / held.length) * (60 / t);
}
for (const id of ['fieldgun', 'popup', 'flak', 'mortar', 'rocketcarrier', 'beamtower']) test(`a ${id} is worth against soldiers what it is against as much of a navy`, () => {
  const [navy, bloom] = ['hegemony', 'bloom'].map((by) => takes(id, by));
  assert.ok(navy > 0.02 && bloom / navy > 0.7 && bloom / navy < 1.4, `${bloom.toFixed(2)} beside ${navy.toFixed(2)}`);
});

test('a hit of yours on one soldier marks its pack for your guns, and no other', () => {
  const sim = raid({ seed: 1, base: BASES.start });
  lots(sim, 40);
  const { packs } = sim.baseFight, [first, other] = packs.filter((p) => p.bells.some((b) => b.ship.alive));
  sim.baseFight.mark(first.bells.find((b) => b.ship.alive).ship);
  assert.ok(first.bells.length > 1 && first.bells.every((b) => b.ship.spottedAt === sim.time));
  assert.ok(other.bells.every((b) => b.ship.spottedAt !== sim.time));
});

test('what you have hit your guns hurt the more: a pod as it falls, one that is down, a soldier, over every sector', () => {
  for (const sector of [5, 8, 12, 20]) {
    const sim = raid({ sector, seed: 1, base: BASES.start }), f = sim.baseFight, gun = f.guns.guns[0].ship.id;
    let falls = false, down = false;
    lots(sim, 45, () => { for (const { ship, phase } of f.landings) if (ship.alive && (phase === 'falls' || phase === 'drills')) {
      ship.spottedAt = -Infinity;
      const off = f.takes(ship, gun);
      ship.spottedAt = sim.time;
      assert.ok(f.takes(ship, gun) > off, `${phase}, sector ${sector}: ${off}`);
      if (phase === 'falls') falls = true; else down = true;
    } });
    const { ship } = f.vehicles[0], off = f.takes(ship, gun);
    f.mark(ship);
    assert.ok(falls && down && f.takes(ship, gun) > off);
  }
});

test('with a striker and a gunner both here the next raid waits, and others come meanwhile', () => {
  const roster = createRoster({ rng: createRng(1), mix: fliersOf('bloom', 8).mix, raids: ['striker', 'gunner'], lots: fliersOf('bloom', 8).lots }), up = (role) => ({ role, alive: true });
  assert.deepEqual([[], ['striker'], ['striker', 'gunner']].map((roles) => roster.allUp(roles.map(up))), [false, false, true]);
  assert.equal(roster.next('raid', [up('striker')]).role, 'gunner');
  for (const [last, here] of [['gunner', 'striker'], ['striker', 'gunner']]) for (let i = 0; i < 20; i++) { // (the same twice running sooner than two at once)
    roster.came({ role: last });
    assert.equal(roster.next('raid', [up(here)]).role, last);
  }
  for (let i = 0; i < 40; i++) assert.ok(!['striker', 'gunner'].includes(roster.next('hunt', ['striker', 'gunner'].map(up)).role));
});

test('a whole pod strains a dome by what it is, not by what its sector makes of it: none breaks one at any sector', () => {
  for (const sector of [5, 8, 12, 16, 20]) {
    const sim = raid({ sector, seed: 2, base: baseWith({ i1: 'generator' }) }), [dome] = sim.domes;
    let k, most = 0, up = true;
    lots(sim, 30, (s) => {
      for (const e of s.enemies) if (e.friendly) e.stun = 1e9;
      k ??= s.baseFight.landings.find((o) => o.phase === 'falls');
      if (!k || (k.phase === 'broken' && k.t > 0.1)) return; // (the next of its wave may burst on it too)
      dome.center.set(k.spot.x, dome.center.y, k.spot.z);
      most = Math.max(most, dome.strain);
      up &&= dome.up;
    });
    assert.equal(k.broke, 'falls');
    assert.ok(up && most > 100, `sector ${sector}: ${most} of ${dome.breakAt}`);
  }
});

test('past sector 8 as many come out of its pods, and tougher the further on; the pods themselves are as they were', () => {
  const at = [5, 8, 12, 20].map((sector) => podsFor(sector, 'raid', { range: () => 1 }));
  assert.deepEqual(at.map((p) => p.each), [4, 6, 6, 6]);
  assert.ok(at.every((p, i) => i === 0 || p.stout > at[i - 1].stout), `${at.map((p) => p.stout)}`);
  for (const [i, sector] of [5, 12].entries()) {
    const sim = raid({ sector, seed: 1, base: BASES.start }), { hull } = sim.difficulty;
    lots(sim, 30);
    const [bell] = sim.baseFight.vehicles, [pod] = sim.baseFight.landings;
    assert.ok(Math.abs(bell.ship.dmg.hullMax - 60 * hull * at[2 * i].stout) < 1e-6 && Math.abs(pod.ship.dmg.hullMax - 240 * hull) < 1e-6, `sector ${sector}`);
  }
});

test('in an assault fought in both places the Bloom\'s soldiers have the hull of that attack, and a navy\'s have its own', () => {
  const { least, by, then } = PACK_STOUT.both.assault, stout = least + by * (8 - ATTACK_FROM) + then * 4;
  const fought = (side, kind) => {
    const sim = baseSim({ by: side, kind, size: 'assault', sector: 12, seed: 5, base: BASES.start }), soldier = () => sim.baseFight.vehicles.find((b) => !b.bulwark);
    for (let t = 0; t < 60 && !soldier(); t += DT) {
      sim.player.flight.position.set(0, 840, 0);
      sim.step(DT, controls(sim));
      sim.drainEvents();
    }
    return { sim, ship: soldier().ship };
  };
  const bloom = fought('bloom', 'both');
  assert.ok(Math.abs(bloom.ship.dmg.hullMax - 60 * bloom.sim.difficulty.hull * stout) < 1e-6, `${bloom.ship.dmg.hullMax / (60 * bloom.sim.difficulty.hull)}, not ${stout}`);
  const navy = fought('hegemony', 'both'), alone = fought('hegemony', 'ground');
  assert.equal(navy.ship.role, alone.ship.role);
  assert.equal(navy.ship.dmg.hullMax, alone.ship.dmg.hullMax);
});

test('a pack keeps an uneven room: no two of it give each other the same, nor two packs', () => {
  const sim = raid({ seed: 1, base: BASES.start });
  lots(sim, 40);
  const rooms = sim.baseFight.packs.filter((p) => p.all).map((p) => p.bells.map((b) => b.room));
  assert.ok(rooms.length >= 2);
  for (const r of rooms) assert.ok(new Set(r.map((x) => x.toFixed(3))).size === r.length && Math.max(...r) - Math.min(...r) > 0.1 && Math.min(...r) >= 0.9 && Math.max(...r) <= 1.35, `${r}`);
  assert.notDeepEqual(rooms[0], rooms[1]);
});
