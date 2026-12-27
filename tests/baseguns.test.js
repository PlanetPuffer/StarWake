// The defences you have bought, in a fight over your base (src/sim/baseguns.js): each hits what the design's table says and
// nothing of yours, for all four kinds of pilot; what its level is worth; how it breaks; your domes and your repair rig.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { PILOTS, baseSim, baseWith } from './basefightkit.js';
import { DEFENCES, SPOT_AT, ZONES } from '../src/sim/base.js';
import { onWay, wayIn, wayOut } from '../src/gen/baseberths.js';
import { APRONS, BASTION, DOME_REACH, HALLS, LANDINGS, LEVEL, SPOTS, TAXI_SOUTH, WAYS, offWall, pavedAt } from '../src/gen/baseplan.js';
import { BASE_REPAIR, REPAIR } from '../src/sim/groundcrew.js';
import { closedBy } from '../src/sim/targeting.js';
import { BASE_FIRE, FLAK_GROUND, GUNS, LAY_MOST, LEVEL_FIRE, LEVEL_HULL, SIEGE, SPOTTED_FIRE, foeOf as pickFoe } from '../src/sim/baseguns.js';
import { gunPoint } from '../src/sim/pivots.js';
import { SPOTTED_FOR } from '../src/sim/spotted.js';

/** The spot these tests stand a defence of `id` on, clear of where they put the rest. */
const spotFor = (id) => ({ fieldgun: 'w4', pointdef: 'w4', beamtower: 'w4', rocketcarrier: 'o2' })[id] ?? 'i4';
const gunAt = (sim, at) => sim.baseFight.guns.guns.find((g) => g.at === at).ship;
/** Whom `gun` is for now, as the fight asks it. */
const foeOf = (gun, sim) => pickFoe(gun, sim, { guns: sim.baseFight.guns.guns, tower: sim.standing[0] });
const layers = (s) => s.dmg.hull + s.dmg.shield + s.dmg.flesh;

/** `ship` held where it is, with hull to spare and nothing it can do. */
const hold = (ship) => {
  ship.dmg.hull = ship.dmg.hullMax = 1e6;
  ship.dmg.shield = ship.dmg.shieldMax = 0;
  return ship;
};
/** The sim stepped `seconds`, everything held kept in place and out of action; its events. */
function run(sim, held, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) {
    for (const h of held) {
      h.ship.flight.position.copy(h.at);
      h.ship.flight.velocity.set(0, 0, 0);
      if (h.ship !== sim.player && !h.ship.wing) h.ship.stun = 1;
    }
    each(i);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
/** A foe of `by`'s, a flier or one on the ground (a stand-in), at (x, z), `up` over the ground. */
function foeAt(sim, by, air, x, z, up = 110) {
  const ground = sim.terrain.surfaceAt(x, z);
  const ship = air ? sim.spawnEnemy('gunboat', new Vector3(x, ground + up, z), undefined, 5, { side: by })
    : sim.spawnGround('truck', x, z, 5, { objective: false, side: by });
  const at = ship.flight.position.clone();
  hold(ship);
  return { ship, at };
}
const beside = ({ at }, dx, dy) => at.clone().add(new Vector3(dx, dy, 0));

/** One wingman of yours at `at`: a beacon's, the rest of whom are not here. */
function mateAt(sim, at) {
  sim.callBeacon({ elite: false });
  sim.wing.length = 1;
  const [mate] = sim.wing;
  mate.arrival = 0;
  mate.flight.position.copy(at);
  return mate;
}
/** Defence `id` of a pilot's of `side`, alone with a foe of `by`'s, you and a wingman of yours close by that foe, and another gun of yours near it: what is hurt in `seconds`. */
function duel(id, side, by, air, seconds, { level = 1 } = {}) {
  const at = spotFor(id), sim = baseSim({ side, by, base: baseWith({ [at]: [id, level] }, { free: false }), quiet: true, invincible: false });
  const gun = gunAt(sim, at), p = gun.flight.position, out = Math.hypot(p.x, p.z), k = (out + (at[0] === 'o' ? -150 : 190)) / out; // (what stands outside is on the plateau's edge)
  const foe = foeAt(sim, by, air, p.x * k, p.z * k);
  const mate = mateAt(sim, beside(foe, 14, 14));
  const you = { ship: sim.player, at: beside(foe, -14, 12) };
  const near = sim.spawnGround('repairrig', p.x * k, p.z * k + 14, 3, { objective: false, side: gun.side });
  near.stun = 1e9;
  const held = [foe, you, { ship: mate, at: beside(foe, 14, 14) }];
  mate.fireCooldown = 1e9;
  const yours = [sim.player, mate, near, gun], were = yours.map(layers), events = run(sim, held, seconds, () => { mate.fireCooldown = 1e9; });
  return { sim, gun, foe: foe.ship, lost: 1e6 - foe.ship.dmg.hull, hurt: yours.map((s, i) => were[i] - layers(s)), events };
}

for (const [side, by] of PILOTS) {
  const who = side ?? 'no side';
  for (const [id, { air, ground }] of Object.entries(GUNS)) {
    test(`${who}: a ${id} hits ${[air && 'what flies', ground && 'what is on the ground'].filter(Boolean).join(' and ')}, and nothing of yours`, () => {
      for (const flies of [true, false]) {
        const { gun, lost, hurt } = duel(id, side, by, flies, 14);
        assert.equal(gun.friendly, true);
        if (flies ? air : ground) assert.ok(lost > 0, `it hurts a foe ${flies ? 'in the air' : 'on the ground'}`);
        else assert.equal(lost, 0, `it leaves a foe ${flies ? 'in the air' : 'on the ground'} alone`);
        assert.deepEqual(hurt, [0, 0, 0, 0], 'you, your wingman, the gun by the foe and itself');
      }
    });
  }
}

test('every defence sold is one that fights here, and no other', () => {
  assert.deepEqual(Object.keys(DEFENCES).filter((id) => !GUNS[id]).sort(), ['generator', 'pointdef', 'repairrig', 'smokegun']);
  assert.ok(Object.keys(GUNS).every((id) => id in DEFENCES));
});

test('a level gives more hull and more fire', () => {
  for (const id of ['fieldgun', 'flakbattery']) {
    const [one, two, three] = [1, 2, 3].map((level) => duel(id, 'compact', 'hegemony', id !== 'fieldgun', 12, { level }));
    assert.ok(one.lost > 0);
    for (const [r, i] of [[two, 1], [three, 2]]) {
      assert.ok(Math.abs(r.gun.dmg.hullMax / one.gun.dmg.hullMax - LEVEL_HULL[i]) < 1e-6);
      assert.ok(Math.abs(r.lost / one.lost - LEVEL_FIRE[i]) < 0.02, `${id} ${i + 1}: ${r.lost / one.lost}`);
    }
  }
});

test('a gun is as strong whoever you fly for', () => {
  const [first, ...rest] = PILOTS.map(([side, by]) => gunAt(baseSim({ side, by, quiet: true, base: baseWith({ i4: 'battery' }) }), 'i4').dmg);
  for (const d of rest) assert.deepEqual([d.hullMax, d.shieldMax], [first.hullMax, first.shieldMax]);
});

test('point defence brings down the missiles, mines and shells fired at its part of the base, and leaves your own', () => {
  for (const [side, by] of PILOTS) {
    const sim = baseSim({ side, by, quiet: true, base: baseWith({ w4: 'pointdef' }, { free: false }) }), gun = gunAt(sim, 'w4'), p = gun.flight.position;
    const shot = (kind, from, extra) => sim.ordnance.spawn({ kind, pos: p.clone().add(new Vector3(120, 60, from)), vel: new Vector3(1, 0, 0), damage: 5, blast: 5, fuse: 1, life: 30, speed: 1, turnRate: 0, ...extra });
    const theirs = ['missile', 'mine', 'shell'].map((kind, i) => shot(kind, i * 20, { owner: 'enemy', side: by }));
    const yours = [shot('missile', -20, { owner: 'player' }), shot('missile', -40, { owner: 'enemy', side: gun.side })];
    run(sim, [], 5);
    assert.deepEqual(theirs.map((s) => s.active), [false, false, false], `${side}: theirs`);
    assert.deepEqual(yours.map((s) => s.active), [true, true], `${side}: yours`);
  }
});

test("your bolts pass your base's own shells and missiles, and shoot theirs down", () => {
  const sim = baseSim({ quiet: true, base: baseWith({}, { free: false }) }), at = new Vector3(0, 500, 500);
  const shot = (kind, side, x) => sim.ordnance.spawn({ kind, pos: at.clone().add(new Vector3(x, 0, 0)), vel: new Vector3(0.1, 0, 0), damage: 5, blast: 5, fuse: 1, life: 30, speed: 0.1, turnRate: 0, owner: 'enemy', side });
  const all = [shot('missile', 'compact', 0), shot('shell', 'compact', 20), shot('missile', 'hegemony', 40)];
  sim.player.flight.position.set(0, 500, 700);
  for (const o of all) sim.projectiles.spawn({ pos: o.pos.clone().add(new Vector3(0, 0, 20)), vel: new Vector3(0, 0, -200), damage: 30, life: 1, radius: 0.6, owner: 'player' });
  run(sim, [], 0.3);
  assert.deepEqual(all.map((o) => o.active), [true, true, false]);
});

test('a smoke gun lays its cloud over what is being shelled: theirs lose it, your guns do not', () => {
  const sim = baseSim({ quiet: true, base: baseWith({ i4: 'smokegun', i5: 'battery' }, { free: false }) }), hurt = gunAt(sim, 'i5'), gun = gunAt(sim, 'i4');
  run(sim, [], 6);
  assert.equal(sim.smoke.clouds.length, 0, 'none with nothing hurt');
  const shoot = () => sim.projectiles.spawn({ pos: hurt.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -300, 0), damage: 1, life: 0.5, radius: 0.6, owner: 'enemy', side: 'hegemony', source: -1 });
  const foe = foeAt(sim, 'hegemony', true, hurt.flight.position.x, hurt.flight.position.z - 150);
  foe.ship.ai.quarry = hurt;
  run(sim, [foe], 9, (i) => { if (i % 60 === 0) shoot(); });
  assert.equal(sim.smoke.clouds.length, 1);
  assert.ok(sim.smoke.clouds[0].pos.distanceTo(hurt.flight.position) < 40);
  assert.ok(gun.alive);
  const fired = run(sim, [foe], 5).filter((e) => e.type === 'missile');
  assert.ok(fired.length > 0, 'the battery fires on out of it');
});

test('a gun that hits both goes for a vehicle before a dropship still in its shield, which mostly lands with it whatever is spent on it', () => {
  for (const id of ['beamtower', 'popup']) {
    const sim = baseSim({ base: baseWith({ [id === 'popup' ? 'o1' : 'w3']: id }), quiet: true }), gun = sim.baseFight.guns.guns.find((g) => g.ship.role === id).ship, { x, z } = gun.flight.position, out = 1 + 180 / Math.hypot(x, z);
    const [truck, ship] = [foeAt(sim, 'hegemony', false, x * out, z * out), foeAt(sim, 'hegemony', true, x * (1 + 90 / Math.hypot(x, z)), z * (1 + 90 / Math.hypot(x, z)), 60)];
    ship.ship.lander = { shielded: true };
    assert.equal(foeOf(gun, sim), truck.ship, id);
    ship.ship.lander.shielded = false;
    assert.equal(foeOf(gun, sim), ship.ship, `${id}: its shield down, it is the nearest`);
    ship.ship.lander.shielded = true;
    truck.ship.alive = false;
    assert.equal(foeOf(gun, sim), ship.ship, `${id}: with nothing else it shoots at that`);
  }
});

test('a gun takes the nearest foe of its kind, but stays on the one you are shooting', () => {
  const sim = baseSim({ quiet: true, base: baseWith({ i4: 'battery' }, { free: false }) }), gun = gunAt(sim, 'i4'), p = gun.flight.position;
  const far = foeAt(sim, 'hegemony', true, p.x, p.z - 300), near = foeAt(sim, 'hegemony', true, p.x, p.z - 150);
  gun.ai.quarry = far.ship;
  assert.equal(foeOf(gun, sim), near.ship);
  sim.player.target = far.ship;
  far.ship.hurtAt = sim.time;
  assert.equal(foeOf(gun, sim), far.ship);
  far.ship.hurtAt = sim.time - 5;
  assert.equal(foeOf(gun, sim), near.ship);
});

test('a gun turns to the dropship or vehicle you have hit before one nearer', () => {
  const sim = baseSim({ quiet: true, base: baseWith({ i4: 'battery' }, { free: false }) }), gun = gunAt(sim, 'i4'), p = gun.flight.position;
  const far = foeAt(sim, 'hegemony', true, p.x, p.z - 300), near = foeAt(sim, 'hegemony', true, p.x, p.z - 150);
  far.ship.ofLanding = near.ship.ofLanding = true;
  assert.equal(foeOf(gun, sim), near.ship);
  far.ship.spottedAt = sim.time;
  assert.equal(foeOf(gun, sim), far.ship);
  far.ship.spottedAt = sim.time - SPOTTED_FOR - 0.1;
  assert.equal(foeOf(gun, sim), near.ship);
});

test('at most so many guns turn to what you have hit: the rest of a great base stay on what is near', () => {
  const guns = Object.fromEntries(SPOTS.filter((p) => p.zone === 'inside').map((p) => [p.id, 'battery'])), sim = baseSim({ quiet: true, base: baseWith(guns, { free: false }) });
  const [far, near] = [-330, -290].map((z) => foeAt(sim, 'hegemony', true, 0, z, 300).ship), all = sim.baseFight.guns.guns.map((g) => g.ship);
  far.ofLanding = near.ofLanding = true;
  const look = () => { for (const g of all) g.ai.quarry = null; for (const g of all) g.ai.quarry = foeOf(g, sim); return all.filter((g) => g.ai.quarry === far).length; };
  assert.ok(all.length > LAY_MOST && all.every((g) => [far, near].every((e) => e.flight.position.distanceTo(g.flight.position) < GUNS.battery.reach)));
  assert.equal(look(), 0);
  far.spottedAt = sim.time;
  assert.equal(look(), LAY_MOST);
  assert.equal(all.filter((g) => foeOf(g, sim) === far).length, LAY_MOST, 'and those that turned to it stay');
});

test('a flak gun is for what flies and the dropships first, and for a vehicle when there is none', () => {
  const sim = baseSim({ quiet: true, base: baseWith({ i4: 'flak' }, { free: false }) }), gun = gunAt(sim, 'i4'), p = gun.flight.position;
  const truck = foeAt(sim, 'hegemony', false, p.x, p.z - 130);
  truck.ship.ofLanding = true;
  truck.ship.spottedAt = sim.time;
  gun.ai.quarry = null;
  assert.equal(foeOf(gun, sim), truck.ship);
  const flier = foeAt(sim, 'hegemony', true, p.x, p.z - 300, 300);
  gun.ai.quarry = truck.ship; // though it is on one you are shooting
  sim.player.target = truck.ship;
  truck.ship.hurtAt = sim.time;
  assert.equal(foeOf(gun, sim), flier.ship);
  flier.ship.alive = false;
  truck.ship.flight.position.z = p.z - FLAK_GROUND.reach - 5;
  assert.equal(foeOf(gun, sim), null, 'its shells reach less far along the ground');
});

test('a flak gun shells the ground from the wall, the yard and the strip: over the wall, its barrel no lower than it is drawn', () => {
  for (const [at, out] of [['w4', 60], ['w4', 150], ['i4', 130], ['i8', 160], ['s2', -130]]) { // (the strip's looks back over the wall)
    const sim = baseSim({ quiet: true, base: baseWith({ [at]: 'flak' }, { free: false, wall: 3 }) }), gun = gunAt(sim, at), p = gun.flight.position, k = 1 + out / Math.hypot(p.x, p.z);
    const foe = foeAt(sim, 'hegemony', false, p.x * k, p.z * k), [low] = gun.plan.pivots[0].pitch;
    let shells = 0, least = Infinity, lowest = Infinity;
    run(sim, [foe], 8, () => {
      lowest = Math.min(lowest, gun.pivots[0].pitch);
      sim.ordnance.forEachActive((o) => {
        if (o.kind !== 'flak' || o.source !== gun.id) return;
        shells++;
        if (offWall(o.pos.x, o.pos.z) < 4 && o.pos.distanceTo(p) > 25) least = Math.min(least, o.pos.y - LEVEL - BASTION);
      });
    });
    assert.ok(shells > 0 && foe.ship.dmg.hull < 1e6, `${at} hits at ${out}`);
    assert.ok(least > 0, `${at} at ${out}: ${least} over the wall`);
    assert.ok(lowest >= low, `${at}: ${lowest}`);
  }
});

test('a flak gun is worth less against a tank than a field gun, and hurts all of a squad that stands close', () => {
  const [field, flak] = ['fieldgun', 'flak'].map((id) => {
    const sim = baseSim({ quiet: true, base: baseWith({ w4: id }, { free: false }) }), p = gunAt(sim, 'w4').flight.position, k = 1 + 120 / Math.hypot(p.x, p.z);
    const three = [[0, 0], [9, 0], [4, 8]].map(([x, z]) => foeAt(sim, 'hegemony', false, p.x * k + x, p.z * k + z));
    run(sim, three, 20);
    return three.map(({ ship }) => 1e6 - ship.dmg.hull).sort((a, b) => b - a);
  });
  assert.ok(flak[0] < field[0] * 0.6 && flak[0] > field[0] * 0.2, `${flak} beside ${field}`);
  assert.ok(flak.every((d) => d > 0), `${flak}`);
});

test('the guns look in turn, never all in one step', () => {
  const guns = Object.fromEntries(SPOTS.map((s) => [s.id, s.zone === 'outside' ? 'popup' : 'flak'])), sim = baseSim({ quiet: true, base: baseWith(guns, { free: false }) });
  const all = sim.baseFight.guns.guns.map((g) => g.ship), foe = foeAt(sim, 'hegemony', true, -50, 0, 300); // where the tower hides it from none
  assert.equal(all.length, SPOTS.length);
  let most = 0, had = 0;
  run(sim, [foe], 0.6, () => {
    const n = all.filter((g) => g.ai.quarry).length;
    most = Math.max(most, n - had);
    had = n;
  });
  assert.equal(had, all.length, 'every one has found it in half a second');
  assert.ok(most <= 1, `${most} in one step`);
});

/** One of everything sold. */
const EVERY = { i1: 'generator', i2: 'mortar', i4: 'battery', i5: 'flakbattery', i6: 'repairrig', i7: 'smokegun', w2: 'beamtower', w4: 'fieldgun', w5: 'pointdef', o1: 'popup', o3: 'rocketcarrier' };
test('every defence can be broken, and is then gone from the fight', () => {
  for (const [side, by] of PILOTS) {
    const sim = baseSim({ side, by, quiet: true, base: baseWith(EVERY) });
    assert.deepEqual([...new Set(sim.baseFight.guns.guns.map((g) => g.ship.role))].sort(), Object.keys(DEFENCES).sort());
    for (const { at, ship } of [...sim.baseFight.guns.guns]) {
      sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 6, 0)), vel: new Vector3(0, -420, 0), damage: 1e7, life: 1, radius: 0.6, owner: 'enemy', side: by, source: -1 });
      run(sim, [], 0.2);
      assert.equal(ship.alive, false, at);
      assert.ok(sim.baseFight.broken.includes(at));
    }
    assert.equal(sim.baseFight.guns.guns.length, 0);
  }
});

test('what is broken in the save, or stands on a wall that is not there, is not in the fight', () => {
  const base = baseWith({ i4: 'battery', w4: 'fieldgun', w5: 'flak', w6: 'flak' });
  base.spots.i4.broken = true;
  base.walls[4].broken = true;
  delete base.walls[5];
  assert.deepEqual(baseSim({ base, quiet: true }).baseFight.guns.guns.map((g) => g.at), ['w6', 's1', 's3']);
});

// ---------- the dome ----------

const domed = (side, by) => {
  const sim = baseSim({ side, by, quiet: true, invincible: false, base: baseWith({ i7: 'generator', i8: 'battery' }, { free: false }) }), [dome] = sim.domes;
  return { sim, dome, under: gunAt(sim, 'i8'), by };
};
test('your dome stops their bolts, missiles, shells and blasts, and lets yours through', () => {
  for (const [side, by] of PILOTS) {
    const { sim, dome, under } = domed(side, by);
    assert.equal(dome.radius, DOME_REACH);
    assert.ok(under.flight.position.distanceTo(dome.center) < dome.radius - 10, 'the battery is under it');
    const over = under.flight.position.clone().add(new Vector3(0, 110, 0)), down = new Vector3(0, -200, 0);
    const spec = { pos: over, vel: down, damage: 20, life: 2, owner: 'enemy', side: by, source: -1 };
    sim.projectiles.spawn({ ...spec, radius: 0.6 });
    for (const kind of ['missile', 'flak', 'shell']) sim.ordnance.spawn({ ...spec, kind, blast: 14, fuse: 3, speed: 200, turnRate: 0 });
    sim.ordnance.spawn({ ...spec, side: null, kind: 'missile', speed: 200, turnRate: 0 }); // a fenced ship's
    const was = layers(under), hits = run(sim, [], 1.5).filter((e) => e.type === 'domeHit');
    assert.equal(layers(under), was, `${side}: nothing under it is hurt`);
    assert.equal(hits.length, 5);
    assert.ok(hits.every((e) => e.yours));
    // Yours, and a gun of your base's, from under it and from over it.
    const foe = foeAt(sim, by, true, dome.center.x, dome.center.z - 60, 140), from = dome.center.clone().add(new Vector3(0, 20, -20)), way = foe.at.clone().sub(from).setLength(300);
    dome.strain = 0;
    sim.projectiles.spawn({ pos: from, vel: way, damage: 30, life: 1, radius: 0.6, owner: 'player' });
    sim.projectiles.spawn({ pos: from, vel: way, damage: 30, life: 1, radius: 0.6, owner: 'enemy', side: under.side, source: under.id });
    const out = run(sim, [foe], 1);
    assert.ok(1e6 - foe.ship.dmg.hull >= 30 && out.filter((e) => e.type === 'hit' && e.targetId === foe.ship.id).length >= 2, `${side}: both reach it`);
    assert.equal(out.filter((e) => e.type === 'domeHit').length, 0);
  }
});

test("a sniper's beam stops at your dome", () => {
  const { sim, dome } = domed('compact', 'hegemony'), sniper = sim.spawnEnemy('sniper', dome.center.clone().add(new Vector3(0, 260, 0)), undefined, 3, { side: 'hegemony' });
  const you = { ship: sim.player, at: dome.center.clone().add(new Vector3(0, 60, 0)) }, was = layers(sim.player);
  sniper.ai.aim.set(0, -1, 0);
  sniper.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(0, -1, 0));
  sim.player.flight.position.copy(you.at);
  sim.act(sniper, 'snipe');
  assert.equal(layers(sim.player), was);
  assert.ok(dome.strain > 0);
});

test('your dome lets you and your wing in and keeps their fliers out', () => {
  const { sim, dome, by } = domed('compact', 'hegemony'), inside = dome.center.clone().add(new Vector3(0, 60, 0));
  sim.player.flight.position.copy(inside);
  const mate = mateAt(sim, inside.clone().add(new Vector3(20, 0, 0))), foe = sim.spawnEnemy('dart', inside.clone().add(new Vector3(-20, 0, 0)), undefined, 3, { side: by });
  run(sim, [], DT);
  for (const s of [sim.player, mate]) assert.ok(s.flight.position.distanceTo(dome.center) < dome.radius - 10);
  assert.ok(foe.flight.position.distanceTo(dome.center) >= dome.radius);
});

test('your dome breaks under heavy fire, comes back, and falls with its generator', () => {
  const { sim, dome, by } = domed('compact', 'hegemony'), generator = gunAt(sim, 'i7');
  const hit = (damage) => sim.projectiles.spawn({ pos: dome.center.clone().add(new Vector3(0, 130, 0)), vel: new Vector3(0, -300, 0), damage, life: 0.2, radius: 0.6, owner: 'enemy', side: by, source: -1 });
  hit(dome.breakAt + 1);
  assert.ok(run(sim, [], 0.3).some((e) => e.type === 'domeBreak' && e.yours));
  assert.equal(dome.up, false);
  const back = run(sim, [], 11);
  assert.ok(back.some((e) => e.type === 'domeBack' && e.yours) && dome.up, 'with you under it or not');
  sim.projectiles.spawn({ pos: generator.flight.position.clone().add(new Vector3(0, generator.radius + 6, 0)), vel: new Vector3(0, -420, 0), damage: 1e7, life: 1, radius: 0.6, owner: 'enemy', side: by, source: -1 });
  run(sim, [], 1.2);
  assert.equal(generator.alive, false, 'fire from under it does reach it');
  assert.ok(dome.lost && !dome.up);
});

test('your dome coming back puts out their fire under it, and none of yours', () => {
  const { sim, dome, under, by } = domed('compact', 'hegemony');
  dome.up = false;
  dome.down = 0.05;
  const lay = (owner, side) => sim.ordnance.spawn({ kind: 'mine', pos: dome.center.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(), damage: 1, blast: 1, fuse: 0.1, arm: 90, life: 60, owner, side });
  const all = [lay('player'), lay('enemy', under.side), lay('enemy', by), lay('enemy', null)];
  assert.ok(run(sim, [], 0.3).some((e) => e.type === 'domeBack'));
  assert.deepEqual(all.map((o) => o.active), [true, true, false, false]);
});

test('what is under your dome is still yours to aim at, and an arc of theirs does not leap in', () => {
  const { sim, dome, under, by } = domed('compact', 'hegemony');
  const foe = sim.spawnGround('truck', dome.center.x + 60, dome.center.z, 5, { objective: false, side: by });
  assert.ok(foe.flight.position.distanceTo(dome.center) < dome.radius);
  assert.equal(closedBy(sim, foe), null);
  const out = under.flight.position.clone().sub(dome.center).setY(0).setLength(dome.radius + 12).add(dome.center).setY(under.flight.position.y + 10);
  sim.player.flight.position.copy(out);
  const was = layers(under), arc = () => sim.projectiles.spawn({ pos: out.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -300, 0), damage: 10, life: 1, radius: 0.6, owner: 'enemy', side: by, source: -1, leaps: 2, leap: 120, falloff: 0.75 });
  arc();
  run(sim, [{ ship: sim.player, at: out }], 0.2);
  assert.equal(layers(under), was);
  dome.up = false;
  dome.down = 90;
  arc();
  run(sim, [{ ship: sim.player, at: out }], 0.2);
  assert.ok(layers(under) < was, 'with the dome down it does');
});

// ---------- the repair rig ----------

const NO_WAY = ['i2 i3', 'i2 w1', 'i3 i2']; // houses stand from the town to the wall between the two small yards by the strip
test('a rig drives from any spot in the yard to any gun there or on the wall within its reach, and mends it, but between the two small yards', () => {
  const near = (a, b) => a !== b && Math.hypot(b.x - a.x, b.z - a.z) < REPAIR.reach - 5, yard = SPOTS.filter((s) => s.zone === 'inside' || s.zone === 'wall'), never = [];
  const guns = Object.fromEntries(yard.map((s) => [s.id, s.zone === 'wall' ? 'fieldgun' : 'battery'])); // a full yard, so that they stand in its way too
  for (const a of yard.filter((s) => s.zone === 'inside')) {
    const sim = baseSim({ quiet: true, base: baseWith({ ...guns, [a.id]: 'repairrig' }, { free: false }) }), rig = gunAt(sim, a.id);
    const home = { at: rig.flight.position.clone(), turn: rig.flight.quaternion.clone() };
    for (const b of yard.filter((s) => near(a, s))) {
      const gun = gunAt(sim, b.id);
      gun.dmg.hull = gun.dmg.hullMax * 0.6;
      Object.assign(rig.ai, { mode: 'wait', timer: 0, left: 5, open: 0, looked: 0, patient: null });
      Object.assign(rig.ai.drive, { face: null, speed: 0, yaw: null });
      rig.ai.drive.way.length = 0;
      rig.flight.position.copy(home.at);
      rig.flight.quaternion.copy(home.turn);
      for (let t = 0; t < 40 && gun.dmg.hull < gun.dmg.hullMax * 0.85; t += 0.5) run(sim, [], 0.5);
      if (gun.dmg.hull < gun.dmg.hullMax * 0.85) never.push(`${a.id} ${b.id}`);
      gun.dmg.hull = gun.dmg.hullMax;
    }
  }
  assert.deepEqual(never, NO_WAY);
});

test('your repair rig mends the guns of your base, those on the wall from its foot, and five a fight', () => {
  const sim = baseSim({ quiet: true, base: baseWith({ i7: 'repairrig', i6: 'battery', w6: 'fieldgun', o3: 'popup' }, { free: false }) }), rig = gunAt(sim, 'i7');
  for (const at of ['i6', 'w6']) {
    const gun = gunAt(sim, at);
    gun.dmg.hull = gun.dmg.hullMax * 0.4;
    run(sim, [], 30);
    assert.ok(gun.dmg.hull > gun.dmg.hullMax * 0.9, `${at}: ${gun.dmg.hull / gun.dmg.hullMax}`);
    assert.ok(Math.abs(rig.flight.position.y - sim.terrain.surfaceAt(rig.flight.position.x, rig.flight.position.z)) < 6, 'on the ground');
  }
  assert.equal(rig.ai.left, 3);
  const gun = gunAt(sim, 'i6');
  gun.dmg.hull = 0;
  sim.projectiles.spawn({ pos: gun.flight.position.clone().add(new Vector3(0, gun.radius + 6, 0)), vel: new Vector3(0, -420, 0), damage: 1e7, life: 1, radius: 0.6, owner: 'enemy', side: 'hegemony', source: -1 });
  run(sim, [], 25);
  assert.equal(gun.alive, false);
  assert.ok(!sim.enemies.includes(gun) && rig.ai.left === 3, 'it never raises what is broken');
});

test("your guns hit a dropship or a vehicle hardest for a while after you have hit it, and a flier as hard as ever", () => {
  const sim = baseSim({ quiet: true, base: baseWith({}, { free: false }) }), [tank] = sim.baseFight.driven.setDown('east', LANDINGS[0]).map((v) => hold(v.ship)), flier = foeAt(sim, 'hegemony', true, 400, 200).ship;
  const lost = (e, from) => {
    const had = layers(e);
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 14, 0)), vel: new Vector3(0, -900, 0), damage: 100, life: 1, radius: 1, ...from });
    e.stun = Infinity;
    run(sim, [], 0.1);
    return had - layers(e);
  };
  const guns = { owner: 'enemy', side: sim.player.side, source: 1e6 }, yours = { owner: 'player' };
  assert.ok(Math.abs(lost(tank, guns) - 100 * BASE_FIRE * sim.difficulty.hull) < 1e-6);
  const whole = lost(flier, guns);
  lost(tank, yours);
  lost(flier, yours);
  assert.ok(Math.abs(lost(tank, guns) - 100 * SPOTTED_FIRE) < 1e-6);
  assert.ok(Math.abs(lost(flier, guns) - whole) < 1e-6);
  run(sim, [], SPOTTED_FOR + 0.5);
  assert.ok(Math.abs(lost(tank, guns) - 100 * BASE_FIRE * sim.difficulty.hull) < 1e-6);
});

test('your repair rig mends the tower from its foot, a part of its hull a charge, hit or not, once nothing is worse hurt or it is under half', () => {
  const sim = baseSim({ quiet: true, base: baseWith({ i7: 'repairrig', i6: 'battery' }, { free: false }) }), rig = gunAt(sim, 'i7'), gun = gunAt(sim, 'i6'), { tower } = sim.baseFight.stands;
  const left = () => tower.dmg.hull / tower.dmg.hullMax, hurt = (e, to) => { e.dmg.hull = e.dmg.hullMax * to; };
  hurt(tower, 0.8);
  hurt(gun, 0.6);
  for (let t = 0; t < 15 && !rig.ai.patient; t += 0.1) run(sim, [], 0.1);
  assert.equal(rig.ai.patient, gun, 'the worst hurt first');
  hurt(tower, 0.45);
  hurt(gun, 0.2);
  run(sim, [], 50, () => { if (rig.ai.mode === 'mend' && rig.ai.patient === tower) tower.hurtAt = sim.time; });
  assert.ok(rig.ai.left <= 1 && left() > 0.65 && left() <= 0.45 + 5 * BASE_REPAIR.tower + 0.005, `${rig.ai.left} left, the tower at ${left()}`);
  Object.assign(rig.ai, { left: 5, mode: 'wait', timer: 0, looked: 0, patient: null });
  rig.ai.drive.way.length = 0;
  gun.dmg.hull = gun.dmg.hullMax;
  hurt(tower, 0.81);
  run(sim, [], 5);
  assert.equal(rig.ai.patient, null, 'a tower that has lost little waits');
  hurt(tower, 0.79);
  run(sim, [], 40);
  assert.ok(left() > 0.86 && left() < 0.88 && rig.ai.left === 4, `${left()}`);
});

test('a siege mortar anywhere in the yard reaches every landing ground', () => {
  for (const s of SPOTS.filter(({ zone }) => zone === 'inside')) for (const l of LANDINGS) assert.ok(Math.hypot(s.x - l.x, s.z - l.z) + 30 < SIEGE.reach, `${s.id} to the ${l.id}`);
});

test('a siege mortar shells a squad where the most of it stands, and hurts all of it though you have hit none', () => {
  const sim = baseSim({ quiet: true, base: baseWith({ i4: 'mortar' }, { free: false }) }), mortar = gunAt(sim, 'i4'); // the tower stands between: it goes over
  const lone = foeAt(sim, 'hegemony', false, 300, 110), squad = sim.baseFight.driven.setDown('east', LANDINGS[0]).map(({ ship }) => hold(ship));
  lone.ship.ofLanding = true;
  assert.ok(lone.at.distanceTo(mortar.flight.position) < squad[0].flight.position.distanceTo(mortar.flight.position), 'the lone one is nearer');
  const held = [lone, ...squad.map((ship) => ({ ship, at: ship.flight.position.clone() }))];
  run(sim, held, 14);
  const lost = squad.map((e) => 1e6 - e.dmg.hull);
  assert.ok(lost.every((l) => l > SIEGE.damage * BASE_FIRE * sim.difficulty.hull), `each of the squad: ${lost.map(Math.round)}`);
  assert.equal(lone.ship.dmg.hull, 1e6);
});

// ---------- every gun in every place ----------

/** Where the attack stands: before the wall on every way, on the landing grounds and at the tower's foot; and over the grounds, what flies. */
const STOPS = [...WAYS.map((w) => [`${w.from.includes('-') ? 'far ' : ''}way ${w.section}`, ...w.points[w.breach - 1]]), ...LANDINGS.map((l) => [l.id, l.x, l.z]), ['foot east', 135, 57], ['foot north', -15, -141], ['foot west', -141, -3]];
const OVER = LANDINGS.map((l) => [`over ${l.id}`, l.x, l.z]);
/** A field gun's shot meets the tower's side where the straight line to its foe just passes it; from the third bastion its barrel does not come down so far; and a beam is straight, over whatever ground. */
const MISSES = ['fieldgun i6 foot west', 'fieldgun w3 way 2', 'beamtower s1 far way 7', 'beamtower s1 west', 'beamtower s2 far way 7', 'beamtower s3 far way 7'];
/** Every square of the paving some ship of the base's is over as it stands or rolls. */
const ROLLED = new Set(), square = (x, z) => Math.floor(x + 1000) * 4000 + Math.floor(z + 1000);
for (let i = 0; i < 16; i++) for (const { keys } of [wayOut(i), wayIn(i)]) for (let t = 0, p = new Vector3(), v = new Vector3(); t < keys.at(-1).t; t += 0.05) {
  onWay(keys, t, p, v);
  if (p.z > HALLS.hidden && p.y - pavedAt(p.z) < 3) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (a * a + b * b < 17) ROLLED.add(square(p.x + a, p.z + b));
}
const ROLLS = 3.5; // over its paving: the top of a ship that stands or rolls there, and room
const _shot = new Vector3(), _muzzle = new Vector3();
/** How low over that paving what `gun` has in the air passes, its beam to `foe` with it; Infinity off it. */
function lowest(sim, gun, foe) {
  let low = Infinity;
  const at = ({ x, y, z }) => { if (ROLLED.has(square(x, z))) low = Math.min(low, y - pavedAt(z)); };
  for (const pool of [sim.projectiles, sim.ordnance]) pool.forEachActive((b) => { for (let k = 0; k < 6; k++) at(_shot.copy(b.vel).multiplyScalar((-DT * k) / 6).add(b.pos)); });
  if (gun.role === 'beamtower') for (let k = 0; k < 250; k++) at(_shot.copy(gunPoint(gun, 0, _muzzle)).lerp(foe.flight.position, k / 250));
  return low;
}
/** Gun `id` alone at spot `at`: whom of those it takes, whether it hurt them within 14 s, and how `low` over the ways of the base's own ships it fired. */
function reachOf(id, at) {
  const sim = baseSim({ quiet: true, base: baseWith({ [at]: id }, { free: false, wall: 3 }) }), gun = gunAt(sim, at), g = GUNS[id], you = { ship: sim.player, at: new Vector3(0, 900, 0) }, out = [];
  for (const [list, air] of [[STOPS, false], [OVER, true]]) for (const [name, x, z] of air ? (g.air ? list : []) : g.ground ? list : []) {
    const foe = foeAt(sim, 'hegemony', air, x, z);
    if (foe.at.distanceTo(gun.flight.position) < (air ? g.reach : g.low ?? g.reach) - 5) {
      gun.ai.quarry = null;
      run(sim, [foe, you], 1.2);
      const took = gun.ai.quarry === foe.ship;
      let low = Infinity;
      for (let t = 0; took && t < 14 && foe.ship.dmg.hull === 1e6; t += 0.2) run(sim, [foe, you], 0.2, () => { low = Math.min(low, lowest(sim, gun, foe.ship)); });
      out.push({ name: `${id} ${at} ${name}`, took, low, hit: foe.ship.dmg.hull < 1e6 });
    }
    foe.ship.alive = false;
    run(sim, [you], 1.5);
  }
  return out;
}

test('every gun, from every spot it may stand on, hits whom it takes: over the ground between, never at the tower, and over the ships that roll below', () => {
  const missed = [], idle = [], through = [];
  for (const id of Object.keys(GUNS)) for (const { id: at, zone } of SPOTS.filter((s) => ZONES[s.zone].includes(id))) {
    const all = reachOf(id, at), took = all.filter((r) => r.took);
    missed.push(...took.filter((r) => !r.hit).map((r) => r.name));
    through.push(...all.filter((r) => r.low < ROLLS).map((r) => `${r.name} ${r.low.toFixed(1)}`));
    if (all.length > 0 && took.length === 0) idle.push(`${id} ${at}`);
    if (['fieldgun', 'rocketcarrier'].includes(id) && zone === 'strip') assert.ok(took.length > 0, `${id} ${at} takes some of ${all.length}`);
  }
  assert.deepEqual([missed, idle, through], [MISSES, [], []]);
});

test('nothing of yours drives over the aprons, where ships stand and roll: a rocket carrier goes elsewhere, a rig round behind them to each gun by the strip', () => {
  const cases = [...['s1', 's2', 's3'].map((at) => ['rocketcarrier', at, null]), ...['s1', 's2', 's3'].flatMap((at) => ['s1', 's2', 's3'].filter((to) => to !== at).map((to) => ['repairrig', at, to]))];
  for (const [id, at, to] of cases) {
    const sim = baseSim({ quiet: true, base: baseWith({ [at]: id, ...(to && { [to]: 'fieldgun' }) }, { free: false }) }), gun = gunAt(sim, at), hurt = to && gunAt(sim, to);
    if (hurt) hurt.dmg.hull = hurt.dmg.hullMax * 0.5;
    const foe = foeAt(sim, 'hegemony', false, ...(SPOT_AT[at].x < -100 ? WAYS[7] : WAYS[0]).points[1]), from = gun.flight.position.clone();
    let near = Infinity, went = 0;
    run(sim, [foe, { ship: sim.player, at: new Vector3(0, 900, 0) }], 40, () => {
      const { x, z } = gun.flight.position;
      went = Math.max(went, gun.flight.position.distanceTo(from));
      near = Math.min(near, ...APRONS.map((a) => Math.hypot(Math.max(0, a.from - x, x - a.to), Math.max(0, z - TAXI_SOUTH))));
    });
    assert.ok(went > 8, `the ${id} at ${at} drives: ${went}`);
    assert.ok(near > 4, `the ${id} at ${at} comes within ${near} of an apron`);
    if (to) assert.ok(hurt.dmg.hull > hurt.dmg.hullMax * 0.6, `from ${at} it mends the gun at ${to}`);
  }
});
