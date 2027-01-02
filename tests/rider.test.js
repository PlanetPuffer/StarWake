// The rider (the creature expansion, §2): a creature that flies at a ship of a side hostile to the Bloom and latches on,
// over the latch the leech uses (latch.js). On an NPC ship or a wingman it takes the ship: first limp, then fighting
// for the Bloom, then after a longer hold a fusion for good; killing the rider frees it. On you it never takes your
// ship: your aim drifts and your guns misfire until a hard boost, your wing, your drone or a flare takes it off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { planShip } from '../src/gen/shipplan.js';
import { BLOOM_PAINT, TYPE_COLORS, typeColor } from '../src/gen/palettes.js';
import { FUSE_TIME, LIMP_TIME, POINTS, RIDER_MISFIRE, RIDER_SHAKE, createSim } from '../src/sim/world.js';
import { PREY_ROLES, ROLE_STATS, hunts, pickQuarry, rideable } from '../src/sim/ai.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { withParts } from './capitalkit.js';
import { attach } from '../src/sim/latch.js';
import { wakeAs } from '../src/sim/wake.js';
import { FLESH_SHARE, fuse } from '../src/sim/fusion.js';
import { createDamageable } from '../src/sim/damage.js';
import { ROGUE_BOUNTY } from '../src/sim/sides.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf } from '../src/sim/flight.js';
import { radarBlips, createBlips } from '../src/ui/radarmodel.js';
import { markOf, sidesPresent, SIDE_MARKS, MARK_BIT } from '../src/ui/sidemarks.js';
import { rosterRows, wingLabel } from '../src/ui/hud.js';
import { riderText } from '../src/ui/messages.js';
import { DT, arena, controls, landed, openSpace, placeAhead, run } from './simkit.js';
import { RIDER_FROM, RIDER_ODDS, planWaves } from '../src/sim/run.js';
import { BORDER_FROM } from '../src/sim/territory.js';
import { latchWarning, messageFor } from '../src/ui/messages.js';

const ofType = (events, type) => events.filter((e) => e.type === type);

/** A quiet belt sim flying for `side` against `raiders`, in a battle sector's arena (see creaturehunt.test.js field). */
function field({ side = null, raiders = 'hegemony', seed = 5 } = {}) {
  const ship = shipStats({ ...startingProgress(1), side });
  const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), ship, raiders });
  sim.plan.arena = BATTLE_ARENA_RADIUS;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 100;
  d.regenTimer = Infinity;
  return sim;
}

const ahead = (sim, role, dist, side = 0, opts) => placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -dist), undefined, undefined, opts), dist, side);
const FAR = 4400; // you at one edge of a battle arena, what the rider takes at the other
/** Hold the player still at the arena's near edge, facing across it, and each of `held` (`[ship, dist, side]`) where it was put. */
const across = (sim, held) => {
  const p = sim.player.flight;
  p.position.set(0, 0, FAR / 2);
  p.velocity.set(0, 0, 0);
  for (const [s, d, side] of held) placeAhead(sim, s, d, side);
  return controls(sim);
};
const facingAcross = (e) => {
  e.flight.quaternion.identity();
  return e;
};
/** A dart across the arena with a deep hull (not stunned: limp is the rider's to give). */
function farRival(sim, role = 'dart', opts) {
  across(sim, []);
  const e = ahead(sim, role, FAR, 0, opts);
  e.dmg.hull = e.dmg.hullMax = 2000;
  return e;
}
/**
 * A rider just short of `host`, across the arena, flown in until it latches, and its latch run: the events from its
 * spawn to `seconds` after it latched, holding `host` there.
 */
function rideOut(sim, host, seconds, extraHeld = []) {
  const rider = facingAcross(ahead(sim, 'rider', FAR - 15));
  const held = [[host, FAR, 0], ...extraHeld];
  const hold = () => across(sim, host.alive ? held : extraHeld);
  const events = [];
  for (let t = 0; t < 3 && !rider.latch; t += DT) events.push(...run(sim, DT, hold));
  assert.equal(rider.latch?.host, host, 'it latched');
  events.push(...run(sim, seconds, hold));
  return { rider, events };
}
/**
 * A player bolt of `damage` into `ship` from just off it: from above, or with `clear` (a rider on it) from the side
 * away from `clear`, so it strikes the ship, not what rides it.
 */
function strike(sim, ship, damage, clear = null) {
  const dir = clear ? ship.flight.position.clone().sub(clear.flight.position).normalize() : new Vector3(0, 1, 0);
  const from = ship.flight.position.clone().addScaledVector(dir, ship.radius + 3);
  sim.projectiles.spawn({ pos: from, vel: dir.multiplyScalar(-600), damage, owner: 'player', life: 0.1, radius: 0.6 });
}

// ---- The role ----

test('the rider is a creature of the Bloom: soft, gunless, it hunts, and its light is the latching lime', () => {
  const r = ROLE_STATS.rider;
  assert.equal(r.class, 'creature');
  assert.equal(r.creature, true);
  assert.equal(r.shield, 0);
  assert.equal(r.fireInterval, Infinity, 'it has no gun: it takes ships');
  assert.ok(r.hull > ROLE_STATS.leech.hull && r.hull < ROLE_STATS.strafer.hull, `soft: above a leech, under a strafer (hull ${r.hull})`);
  assert.ok(PREY_ROLES.includes('rider'));
  assert.ok(hunts({ role: 'rider', fenced: false }));
  assert.ok(POINTS.rider > POINTS.leech, 'it scores as a creature, above a leech');
  assert.equal(typeColor('rider'), TYPE_COLORS.lime);
  assert.equal(typeColor('rider'), typeColor('leech'), 'the latching colour');
  for (let seed = 1; seed <= 8; seed++) {
    const plan = planShip(createRng(seed), 'rider');
    assert.equal(plan.design, 'rider');
    assert.deepEqual(plan.guns, []);
    assert.ok(plan.parts.some((p) => p.kind === 'claw' && p.mirror), 'claws to hold a hull, both sides');
    assert.ok(plan.parts.some((p) => p.material === 'vein'), "the Bloom's veins");
  }
});

// ---- On a rival ----

test('a rider latches onto a rival: limp at once, then fighting for the Bloom, its guns still its own', () => {
  const sim = field();
  const dart = farRival(sim);
  const mate = ahead(sim, 'dart', FAR, 200); // its own side's, off its wing: what it turns on
  mate.dmg.hull = mate.dmg.hullMax = 2000;
  const { rider, events } = rideOut(sim, dart, 1, [[mate, FAR, 200]]);
  const [latch] = ofType(events, 'riderLatch');
  assert.ok(latch, 'it latched');
  assert.equal(latch.you, false);
  assert.equal(rider.latch?.host, dart);
  assert.equal(dart.taken?.rider, rider);
  assert.ok(dart.stun > 0, 'stage one: limp');
  assert.equal(dart.side, 'hegemony', 'still its own side while limp');
  const shots = [];
  const spawn = sim.projectiles.spawn;
  sim.projectiles.spawn = (p) => { if (p.source === dart.id) shots.push(p); return spawn.call(sim.projectiles, p); };
  const held = [[dart, FAR, 0], [mate, FAR, 200]];
  const later = run(sim, LIMP_TIME - 1 - DT * 4, () => across(sim, held));
  assert.equal(shots.length, 0, 'a limp ship does not fire');
  assert.equal(ofType(later, 'riderTurn').length, 0);
  const leech = sim.spawnEnemy('leech', dart.flight.position.clone());
  attach(leech, dart, createRng(1));
  const turned = run(sim, 0.5, () => across(sim, held));
  assert.equal(ofType(turned, 'riderTurn').length, 1);
  assert.equal(dart.side, 'bloom', 'stage two: it fights for the Bloom');
  assert.equal(leech.latch, null, 'every leech on it lets go: it is the Bloom\'s now');
  assert.equal(dart.taken.from, 'hegemony');
  run(sim, 9, () => across(sim, held)); // a dart that broke off from the rider flies its break out first (BREAK_TIME at most)
  assert.ok(shots.length > 0, 'it fires again, on its own side');
  assert.ok(shots.every((p) => p.side === 'bloom' && p.damageKind === 'kinetic'), "for the Bloom, with the Hegemony's own kinetic guns");
});

test('the ship a rider holds never boosts to throw it, and an EMP on the rider frees the ship', () => {
  const sim = field();
  const dart = farRival(sim);
  const { rider } = rideOut(sim, dart, LIMP_TIME + 1);
  assert.equal(dart.side, 'bloom');
  assert.equal(dart.flight.boosting, false);
  assert.equal(rider.latch?.host, dart, 'still riding');
  rider.stun = 1;
  const ev = run(sim, DT * 2, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(rider.latch, null, 'a stunned rider lets go');
  assert.equal(dart.side, 'hegemony', 'freed');
  assert.equal(dart.taken, null);
  assert.equal(ofType(ev, 'riderFree').length, 1);
});

test('killing the rider frees the ship at once, at either stage', () => {
  for (const at of [1, LIMP_TIME + 1]) {
    const sim = field();
    const dart = farRival(sim);
    const { rider } = rideOut(sim, dart, at);
    assert.equal(dart.taken?.rider, rider);
    strike(sim, rider, 1000);
    run(sim, DT * 3, () => across(sim, [[dart, FAR, 0]]));
    assert.equal(rider.alive, false);
    assert.equal(dart.taken, null, `freed at ${at} s`);
    assert.equal(dart.side, 'hegemony');
    assert.ok(dart.stun < 0.5, 'limp no longer');
  }
});

test('a ship taken for good is repainted with what is mounted on it: its blade, ring or arms the Bloom’s as the hull is', () => {
  for (const [role, side] of [['buzzsaw', 'hegemony'], ['aegis', 'compact'], ['tether', 'hegemony']]) {
    const sim = field({ raiders: side }), host = farRival(sim, role, { side }), parts = [...host.parts ?? []];
    assert.ok(parts.length > 0, `${role} carries something`);
    const { events } = rideOut(sim, host, FUSE_TIME + 0.5);
    assert.equal(ofType(events, 'riderFuse').length, 1, role);
    for (const part of parts) {
      assert.equal(part.palette, host.palette, `${role}: its ${part.role}`);
      assert.ok(ofType(events, 'refit').some((ev) => ev.id === part.id), `${role}: its ${part.role} is drawn again`);
    }
  }
});

test('after a longer hold the takeover is for good: the rider is consumed and the ship is a fusion', () => {
  const sim = field();
  const dart = farRival(sim);
  const total = dart.dmg.hullMax + dart.dmg.shieldMax;
  const { rider, events } = rideOut(sim, dart, FUSE_TIME + 0.5);
  assert.equal(ofType(events, 'riderFuse').length, 1);
  assert.equal(rider.alive, false, 'consumed');
  assert.ok(!events.some((e) => e.type === 'kill'), 'consumed, not killed: no score');
  assert.equal(sim.score, 0);
  assert.equal(dart.fusion, 'hegemony', "a fusion of the Hegemony's build");
  assert.equal(dart.side, 'bloom');
  assert.equal(dart.taken, null);
  assert.ok(dart.erratic, 'it flies erratically');
  assert.equal(dart.dmg.shieldMax, 0);
  assert.ok(Math.abs(dart.dmg.fleshMax - FLESH_SHARE * total) < 1e-6, 'flesh grown over its share');
  assert.ok(dart.plan.captured, 'its hull captured');
  assert.equal(dart.palette.lamp, BLOOM_PAINT.lamp, 'and in the paint of the Bloom');
  assert.ok(events.some((e) => e.type === 'refit' && e.id === dart.id), 'its look built again');
});

test("fuse grows a ship's flesh as a fusion is built, keeping its toughness's share", () => {
  const d = createDamageable({ hull: 60, shield: 40 });
  d.hull = 30;
  d.shield = 20; // half its toughness
  fuse(d);
  assert.equal(d.shield, 0);
  assert.equal(d.shieldMax, 0);
  assert.ok(Math.abs(d.fleshMax - FLESH_SHARE * 100) < 1e-9);
  assert.ok(Math.abs(d.hullMax - (1 - FLESH_SHARE) * 100) < 1e-9);
  assert.ok(Math.abs(d.hull + d.flesh - 50) < 1e-9, 'its toughness as it was');
  assert.ok(d.fleshRate > 0, 'its flesh heals');
});

test('a taken rival scores as that rival would, at either stage; a taken rogue still pays its bounty', () => {
  for (const at of [1, LIMP_TIME + 1]) {
    const sim = field({ raiders: 'rogue' });
    const dart = farRival(sim);
    dart.dmg.hull = 5;
    const { rider } = rideOut(sim, dart, at);
    assert.ok(dart.taken);
    strike(sim, dart, 100, rider);
    const ev = run(sim, DT * 3, () => across(sim, []));
    const kills = ofType(ev, 'kill').filter((k) => k.role === 'dart');
    assert.equal(kills.length, 1, `stage at ${at} s`);
    assert.equal(kills[0].points, POINTS.dart);
    assert.equal(sim.bounty, ROGUE_BOUNTY.plain, "a rogue's bounty");
  }
});

test("a rider never takes a drone of a destroyer's rack, nor does the Bloom wake its wreck", () => {
  const sim = field({ raiders: 'compact' });
  across(sim, []);
  const drone = ahead(sim, 'deckdrone', FAR, 0, { side: 'compact' });
  const r = facingAcross(ahead(sim, 'rider', FAR - 15));
  run(sim, 1, () => across(sim, [[drone, FAR, 0]]));
  assert.ok(drone.alive && r.alive);
  assert.notEqual(r.latch?.host, drone);
  assert.equal(wakeAs(drone), null);
});

test('a rider never takes the freighter, a fusion, a creature, a boss or a ship another rider holds', () => {
  const sim = field();
  const dart = farRival(sim);
  const first = facingAcross(ahead(sim, 'rider', FAR - 15));
  run(sim, 1, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(first.latch?.host, dart);
  const second = facingAcross(ahead(sim, 'rider', FAR - 18, 3));
  run(sim, 1, () => across(sim, [[dart, FAR, 0], [second, FAR - 18, 3]]));
  assert.equal(second.latch, null, 'one rider a ship');
  assert.notEqual(second.ai.quarry, dart);

  const sim2 = field();
  across(sim2, []);
  const fusion = ahead(sim2, 'dart', FAR, 0, { host: 'compact' });
  const leech = ahead(sim2, 'leech', FAR, 40);
  leech.stun = 1000;
  const boss = sim2.spawnEnemy('gunboat', new Vector3(0, 0, -FAR), undefined, undefined, { fenced: true });
  const r = facingAcross(ahead(sim2, 'rider', FAR - 15));
  run(sim2, 1, () => across(sim2, [[fusion, FAR, 0], [leech, FAR, 40], [boss, FAR, -40]]));
  assert.ok(![fusion, leech, boss].includes(r.latch?.host), 'none of them');
  assert.ok(r.ai.quarry === null || r.ai.quarry === sim2.player, 'it goes for you, or nothing');
});

// ---- On a wingman ----

test('a rider takes your wingman: limp, then it turns and fires on your side for the Bloom; the HUD marks it', () => {
  const sim = field({ side: 'compact' });
  across(sim, []);
  const wing = landed(sim.callWing());
  const [w, mate] = wing;
  const held = wing.map((x, i) => [x, FAR, 60 * i]);
  across(sim, held);
  for (const x of wing) {
    x.dmg.hull = x.dmg.hullMax = 2000;
    x.dmg.regenTimer = Infinity;
  }
  const rider = facingAcross(ahead(sim, 'rider', FAR - 15));
  const ev = run(sim, 1, () => across(sim, held));
  const [latch] = ofType(ev, 'riderLatch');
  assert.equal(rider.latch?.host, w);
  assert.equal(latch.callsign, w.callsign);
  assert.equal(riderText(latch), `${w.callsign} TAKEN · SHOOT THE RIDER OFF`);
  assert.ok(w.stun > 0, 'limp');
  assert.equal(wingLabel(w, 100).taken, true, 'its chevron marked');
  assert.equal(rosterRows(sim).find((r) => r.id === w.id).taken, true, 'its roster row marked');
  const limp = run(sim, LIMP_TIME - 1.1, () => across(sim, held));
  assert.equal(limp.filter((e) => e.type === 'shot' && e.id === w.id).length, 0, 'a limp wingman holds its fire');
  const turned = run(sim, 4, () => across(sim, held));
  assert.equal(w.side, 'bloom');
  const shots = turned.filter((e) => e.type === 'shot' && e.id === w.id);
  assert.ok(shots.length > 0, 'it fires');
  assert.ok(shots.every((s) => s.owner === 'enemy'), "its shots are the enemies'");
  assert.ok(mate.dmg.hull < 2000 || mate.dmg.shield < mate.dmg.shieldMax, 'on its own wing');
  assert.equal(markOf(w, sim), SIDE_MARKS.bloom, "the radar shows it on the Bloom's side");
  assert.ok(sidesPresent(sim) & MARK_BIT.get(SIDE_MARKS.bloom));
  const blips = createBlips();
  sim.player.flight.position.copy(w.flight.position).add(new Vector3(0, 0, 200)); // in the radar's range of it
  const n = radarBlips(sim, sim.player.flight, [], blips);
  assert.ok(blips.slice(0, n).some((b) => b.shape === SIDE_MARKS.bloom.shape && b.color === SIDE_MARKS.bloom.color));
});

test('your fire hurts a turned wingman, a kill scores nothing; killing its rider frees it back to your wing', () => {
  const sim = field({ side: 'compact' });
  across(sim, []);
  const [w] = landed(sim.callWing({}));
  const held = [[w, FAR, 0]];
  across(sim, held);
  w.dmg.hull = w.dmg.hullMax = 2000;
  const rider = facingAcross(ahead(sim, 'rider', FAR - 15));
  run(sim, LIMP_TIME + 0.5, () => across(sim, held));
  assert.equal(w.side, 'bloom');
  const before = w.dmg.hull + w.dmg.shield;
  strike(sim, w, 50, rider);
  run(sim, DT * 3, () => across(sim, held));
  assert.ok(w.dmg.hull + w.dmg.shield < before, 'your bolt hurt it');
  strike(sim, rider, 1000);
  const ev = run(sim, DT * 3, () => across(sim, held));
  assert.equal(w.side, 'compact', 'back on your side');
  assert.equal(w.taken, null);
  const [free] = ofType(ev, 'riderFree');
  assert.equal(riderText(free), `${w.callsign} FREED`);
  const hurtNow = w.dmg.hull + w.dmg.shield;
  strike(sim, w, 50);
  run(sim, DT * 3, () => across(sim, held));
  assert.equal(w.dmg.hull + w.dmg.shield, hurtNow, 'your bolts pass through your own wingman again');

  const sim2 = field({ side: 'compact' });
  across(sim2, []);
  const [w2] = landed(sim2.callWing({}));
  const held2 = [[w2, FAR, 0]];
  across(sim2, held2);
  const { rider: r2 } = rideOut(sim2, w2, LIMP_TIME + 0.5);
  w2.dmg.shield = 0;
  w2.dmg.hull = 1;
  strike(sim2, w2, 100, r2);
  const ev2 = run(sim2, DT * 3, () => across(sim2, []));
  assert.equal(w2.alive, false);
  assert.deepEqual([sim2.score, sim2.kills], [0, 0], 'a taken wingman you kill scores nothing');
  assert.ok(!ev2.some((e) => e.type === 'kill'));
  assert.equal(ofType(ev2, 'wingDown')[0]?.callsign, w2.callsign, 'its loss is told as any wingman\'s');
});

test('a turned wingman freed by a bolt is yours again for the same step\'s missiles: they pass through it', () => {
  const sim = field({ side: 'compact' });
  across(sim, []);
  const [w] = landed(sim.callWing({}));
  const held = [[w, FAR, 0]];
  across(sim, held);
  w.dmg.hull = w.dmg.hullMax = 2000;
  const rider = facingAcross(ahead(sim, 'rider', FAR - 15));
  run(sim, LIMP_TIME + 0.5, () => across(sim, held));
  assert.equal(w.side, 'bloom');
  const before = w.dmg.hull + w.dmg.shield;
  strike(sim, rider, 1000); // the bolts collide first in a step: this frees the wingman
  const dir = w.flight.position.clone().sub(rider.flight.position).normalize();
  sim.ordnance.spawn({ kind: 'missile', pos: w.flight.position.clone().addScaledVector(dir, w.radius + 3), vel: dir.multiplyScalar(-600), damage: 50, life: 0.1, owner: 'player' });
  const events = run(sim, DT, () => across(sim, held));
  assert.equal(rider.alive, false);
  assert.equal(w.side, 'compact');
  assert.deepEqual(ofType(events, 'ordnanceHit'), [], 'the missile met nothing: the bolt took the rider, not the missile');
  assert.equal(w.dmg.hull + w.dmg.shield, before, 'the missile passed through your own wingman');
});

test('a wingman held for good becomes a fusion of your side, lost to the Bloom, and scores as one', () => {
  const sim = field({ side: 'hegemony', raiders: 'compact' });
  across(sim, []);
  const [w] = landed(sim.callWing({}));
  const callsign = w.callsign;
  const held = [[w, FAR, 0]];
  across(sim, held);
  const { rider, events } = rideOut(sim, w, FUSE_TIME + 0.5);
  assert.equal(rider.alive, false);
  const [fused] = ofType(events, 'riderFuse');
  assert.equal(riderText(fused), `${w.callsign} LOST TO THE BLOOM`);
  assert.equal(w.fusion, 'hegemony');
  assert.equal(w.side, 'bloom');
  assert.ok(w.erratic);
  assert.ok(w.dmg.fleshMax > 0);
  assert.equal(w.callsign, callsign);
  assert.equal(sim.wing.includes(w), true, 'the same ship');
  assert.equal(wingLabel(w, 100).lost, true);
  w.dmg.flesh = 0;
  w.dmg.hull = 1;
  strike(sim, w, 100);
  const ev = run(sim, DT * 3, () => across(sim, []));
  const [kill] = ofType(ev, 'kill');
  assert.ok(kill, 'it scores');
  assert.equal(kill.points, POINTS.wingman);
  assert.equal(sim.kills, 1);
});

test('a penetration missile on a wingman the Bloom has taken breaches it as any small ship', () => {
  const sim = field({ side: 'hegemony', raiders: 'compact' });
  across(sim, []);
  const [w] = landed(sim.callWing({}));
  across(sim, [[w, FAR, 0]]);
  rideOut(sim, w, FUSE_TIME + 0.5);
  assert.equal(w.side, 'bloom');
  w.dmg.hull = w.dmg.hullMax = 2000;
  const from = w.flight.position.clone().add(new Vector3(0, w.radius + 3, 0));
  sim.ordnance.spawn({ kind: 'missile', pos: from, vel: new Vector3(0, -600, 0), damage: 5, life: 0.1, owner: 'player', breachFactor: 1.5, breachTime: 4 });
  const events = run(sim, DT * 3, () => across(sim, [[w, FAR, 0]]));
  const [breach] = ofType(events, 'breach');
  assert.equal(breach?.big, false);
});

/**
 * A Hegemony named rival (the war's cast, as a flight brings them, see pilotsim.test.js) landed, held still with you
 * far off, and a rider spawned beside them, flown in until it latches and on for `seconds`.
 */
function pilotRidden(seconds) {
  const [pilot] = castFor(newWar(4).campaign, 'compact');
  const sim = field();
  sim.invincible = true;
  const e = sim.spawnRival(pilot, sim.player.flight.position.clone().add(new Vector3(0, 0, -600)));
  for (let i = 0; i < 10 / DT && e.arrival > 0; i++) run(sim, DT, () => controls(sim));
  e.dmg.hull = e.dmg.hullMax = 4000;
  const at = e.flight.position.clone();
  const hold = () => {
    sim.player.flight.position.copy(at).add(new Vector3(0, 0, 3000));
    sim.player.flight.velocity.set(0, 0, 0);
    if (e.alive) {
      e.flight.position.copy(at);
      e.flight.velocity.set(0, 0, 0);
    }
    return controls(sim);
  };
  const rider = facingAcross(sim.spawnEnemy('rider', at.clone().add(new Vector3(0, 0, 15)))); // at rest, nose on them
  rider.flight.velocity.set(0, 0, 0);
  const events = [];
  for (let t = 0; t < 3 && !rider.latch; t += DT) events.push(...run(sim, DT, hold));
  assert.equal(rider.latch?.host, e, 'it latched on the named pilot');
  events.push(...run(sim, seconds, hold));
  return { sim, e, p: e.pilot, rider, events, hold };
}

test("a ship of your side's fleet a rider turns is fair game for your fire, and yours again once freed", () => {
  const sim = field({ side: 'hegemony', raiders: 'compact' });
  const ours = farRival(sim, 'dart', { side: 'hegemony' }); // as a fleet battle builds your capital's fighters
  assert.equal(ours.friendly, true);
  const { rider } = rideOut(sim, ours, LIMP_TIME + 0.5);
  assert.equal(ours.side, 'bloom');
  assert.equal(ours.friendly, false, 'turned: no longer passed by your fire');
  const hurt = ours.dmg.hull;
  strike(sim, ours, 50, rider);
  run(sim, DT * 3, () => across(sim, [[ours, FAR, 0]]));
  assert.ok(ours.dmg.hull < hurt, 'your bolt hits it');
  strike(sim, rider, 1000);
  run(sim, DT * 3, () => across(sim, [[ours, FAR, 0]]));
  assert.equal(ours.side, 'hegemony');
  assert.equal(ours.friendly, true, 'freed: yours again');
});

test('a named pilot is taken and freed as any ship, their record and their flying kept', () => {
  const { sim, e, p, rider, events, hold } = pilotRidden(LIMP_TIME + 0.5);
  assert.equal(ofType(events, 'riderTurn')[0]?.host, e.id);
  assert.equal(e.side, 'bloom', 'turned to fight for the Bloom');
  assert.equal(e.pilot, p, 'the same pilot, record and all');
  run(sim, 1, hold); // they fly turned, by their habit and traits (see wing.js rivalThink)
  strike(sim, rider, 1000);
  const ev = run(sim, DT * 3, hold);
  assert.equal(ofType(ev, 'riderFree')[0]?.host, e.id);
  assert.equal(e.side, 'hegemony');
  assert.equal(e.pilot, p);
  assert.ok(e.flying.fly && e.pilot.callsign);
  run(sim, 1, hold);
  assert.equal(e.alive, true);
});

test('a named pilot the Bloom has fused flies their own way, erratically, as any fusion', () => {
  const { sim, e, p, hold } = pilotRidden(FUSE_TIME + 0.5);
  assert.equal(e.fusion, 'hegemony');
  assert.equal(e.pilot, p);
  const jitter = e.erratic;
  run(sim, 2, hold);
  assert.ok(jitter.hold > 0 && jitter.pace !== 1, 'its erratic draws its holds and pace as it flies');
});

test('a planet sector\'s next leg brings a taken wingman along freed, never one the Bloom has fused', async () => {
  const { foldLeg, sectorOptions, createRun } = await import('../src/sim/run.js');
  const run0 = { ...createRun(7), sector: 3, planet: true };
  const ship = shipStats({ ...startingProgress(1), side: 'hegemony' });
  const space = createSim({ ...sectorOptions(run0), loadout: mergeLoadout({}), ship });
  const [taken, fused] = landed([...space.callWing({ elite: false }), ...space.callWing({ elite: false })]);
  Object.assign(taken, { side: 'bloom', taken: { rider: null, from: 'hegemony', turned: true } }); // as turn leaves them
  Object.assign(fused, { side: 'bloom', fusion: 'hegemony' }); // as fuseHost leaves them
  fuse(fused.dmg);
  const carried = foldLeg(run0, space, 'surface').carry.wing.map((w) => w.callsign);
  assert.deepEqual(carried, space.wing.filter((w) => w !== fused).map((w) => w.callsign));
  assert.ok(carried.includes(taken.callsign));
  const surface = createSim({ ...sectorOptions(foldLeg(run0, space, 'surface')), loadout: mergeLoadout({}), ship });
  assert.ok(surface.wing.every((w) => w.side === 'hegemony' && !w.taken && !w.fusion), 'its rider left behind, it is yours');
});

test('a named pilot downed while taken is downed as theirs: the war hears of it', () => {
  const { sim, e, p, rider } = pilotRidden(LIMP_TIME + 0.5);
  assert.equal(e.side, 'bloom');
  e.dmg.shield = 0;
  e.dmg.hull = 1;
  strike(sim, e, 100, rider);
  const ev = run(sim, DT * 3, () => controls(sim));
  assert.equal(e.alive, false);
  const [down] = ofType(ev, 'pilotDown');
  assert.equal(down?.callsign, p.callsign);
  assert.equal(down.by, 'you');
  assert.equal(sim.pilotLog[p.id].downed.by, 'you');
});

test('the Bastion, the Meridian and their parts are never a rider\'s', () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap } = withParts(5, design);
    assert.ok(cap.parts.length > 0, design);
    const off = (part) => part.flight.position.clone().addScaledVector(part.mount?.up ?? new Vector3(0, 1, 0), part.radius + 3);
    const r = sim.spawnEnemy('rider', off(cap.parts[0]));
    for (const part of cap.parts) {
      r.flight.position.copy(off(part));
      assert.ok(!cap.parts.includes(pickQuarry(r, sim)), `${design}: no part is a rider's quarry (${part.role})`);
    }
    r.flight.position.copy(off(cap.parts[0]));
    run(sim, 3, () => controls(sim));
    assert.ok(!r.latch || (!cap.parts.includes(r.latch.host) && r.latch.host !== cap), `${design}: nor does it latch on one`);
  }
});

// ---- On you ----

/** A sim with a rider latched on you (spawned just ahead, flying in). */
function riddenYou(seed = 5) {
  const sim = field({ seed });
  sim.invincible = true;
  const rider = sim.spawnEnemy('rider', new Vector3(0, 0, -30));
  const ev = run(sim, 2, () => controls(sim));
  assert.equal(rider.latch?.host, sim.player, 'it latched on you');
  return { sim, rider, ev };
}

test('a rider on you never takes your ship: the HUD warns, your aim drifts and your guns misfire now and then', () => {
  const { sim, rider, ev } = riddenYou();
  const [latch] = ofType(ev, 'riderLatch');
  assert.equal(latch.you, true);
  assert.equal(latchWarning(sim), 'RIDER · BOOST TO THROW IT OFF');
  assert.equal(messageFor(latch, sim), null, 'the reticle warns while it holds on');
  assert.equal(sim.player.side, null);
  assert.equal(sim.player.taken ?? null, null);
  assert.ok(!(sim.player.stun > 0));
  const aim = forwardOf(sim.player.flight.quaternion, new Vector3());
  let worst = 0;
  const fired = run(sim, 6, () => {
    worst = Math.max(worst, forwardOf(sim.player.flight.quaternion, new Vector3()).angleTo(aim));
    return controls(sim, { aimDir: aim.clone(), fire: true });
  });
  assert.equal(rider.latch?.host, sim.player, 'it rides on while you do not boost');
  assert.ok(worst > 0.01, `the nose wanders off the aim (${worst.toFixed(3)} rad)`);
  assert.ok(worst < 0.15, 'a drift, never the stick taken');
  assert.ok(ofType(fired, 'misfire').length > 0, 'misfires');
});

test('a rider on you misfires about RIDER_MISFIRE of your shots', () => {
  let shots = 0, misfires = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const { sim } = riddenYou(seed);
    const aim = forwardOf(sim.player.flight.quaternion, new Vector3());
    const fired = run(sim, 6, () => controls(sim, { aimDir: aim.clone(), fire: true }));
    shots += fired.filter((e) => e.type === 'shot' && e.owner === 'player').length;
    misfires += ofType(fired, 'misfire').length;
  }
  const share = misfires / (shots + misfires);
  assert.ok(Math.abs(share - RIDER_MISFIRE) < 0.06, `${share.toFixed(3)} of the shots`);
});

test('without a rider your aim holds and your guns never misfire', () => {
  const sim = field();
  sim.invincible = true;
  const aim = forwardOf(sim.player.flight.quaternion, new Vector3());
  const ev = run(sim, 3, () => controls(sim, { aimDir: aim.clone(), fire: true }));
  assert.equal(ofType(ev, 'misfire').length, 0);
  assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).angleTo(aim) < 1e-6);
});

test('a hard boost throws a rider off you; a shorter one does not', () => {
  const { sim, rider } = riddenYou();
  run(sim, RIDER_SHAKE * 0.6, () => controls(sim, { boost: true }));
  assert.equal(rider.latch?.host, sim.player, 'a short boost does not');
  run(sim, 1, () => controls(sim));
  const ev = run(sim, RIDER_SHAKE + 0.1, () => controls(sim, { boost: true }));
  assert.equal(rider.latch, null, 'thrown off');
  assert.equal(ofType(ev, 'riderShed').filter((e) => e.you).length, 1);
});

test('a flare burns a rider off you, as it burns a leech', () => {
  const sim = arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] });
  const rider = sim.spawnEnemy('rider', forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(12).add(sim.player.flight.position));
  run(sim, 2, () => controls(sim));
  assert.equal(rider.latch?.host, sim.player);
  run(sim, DT, () => controls(sim));
  const ev = run(sim, DT, () => controls(sim, { modules: [true] }));
  assert.equal(ofType(ev, 'riderShed').filter((e) => e.you).length, 1, 'the first flare threw it off');
  assert.equal(rider.latch, null);
  assert.ok(rider.dmg.hull < rider.dmg.hullMax, 'and burnt it');
});

// ---- Where it comes ----

const T = {
  bloomBorder: { kind: 'border', sides: ['hegemony', 'bloom'], wing: 0 },
  bloomSpace: { kind: 'rival', sides: ['bloom'], wing: 0 },
  rival: { kind: 'rival', sides: ['hegemony'], wing: 0 },
  border: { kind: 'border', sides: ['hegemony', 'rogue'], wing: 0 },
  open: { kind: 'open', sides: ['rogue'], wing: 0 },
  front: { kind: 'yours', sides: ['hegemony'], wing: 3 },
};
const forks = (seed) => ({ eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'), sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid') });
const planned = (seed, s, territory, env = null) => planWaves(createRng(seed).fork('waves'), s, env, { ...forks(seed), territory });
/** A group the Bloom fields as a raider: a skimmer shoal or a fusion. */
const bloomRaider = (g) => g.side === 'bloom' && (g.role === 'skimmer' || g.host !== undefined);

test("riders come with the Bloom's raiders, from RIDER_FROM: a wave holding one brings a rider at RIDER_ODDS", () => {
  assert.ok(RIDER_FROM > BORDER_FROM, 'after the skimmers and fusions have been met');
  for (let seed = 0; seed < 40; seed++) {
    for (const s of [BORDER_FROM, RIDER_FROM - 1]) assert.ok(!planned(seed, s, T.bloomBorder).flat().some((g) => g.role === 'rider'), `none in sector ${s}`);
  }
  let waves = 0, riders = 0, sectors = 0;
  for (let seed = 0; seed < 200; seed++) {
    for (const s of [RIDER_FROM, 12]) {
      sectors++;
      for (const w of planned(seed, s, T.bloomBorder)) {
        const here = w.filter((g) => g.role === 'rider');
        assert.ok(here.length <= 1, 'one a wave at most');
        if (!w.some(bloomRaider)) {
          assert.equal(here.length, 0, "only with the Bloom's raiders");
          continue;
        }
        waves++;
        riders += here.length;
        for (const g of here) assert.deepEqual(g, { role: 'rider', count: 1, side: 'bloom' });
      }
    }
  }
  assert.ok(Math.abs(riders / waves - RIDER_ODDS) < 0.04, `${(riders / waves).toFixed(3)} of the waves`);
  const each = riders / sectors;
  assert.ok(each > 0.4 && each < 1.6, `about one a border sector: an event, not a constant (${each.toFixed(2)})`);
});

test('riders come where the Bloom is: its borders and its own space, never where it is not', () => {
  const met = (t) => {
    let n = 0;
    for (let seed = 0; seed < 60; seed++) n += planned(seed, 12, t, 'nebula').flat().filter((g) => g.role === 'rider').length;
    return n;
  };
  assert.ok(met(T.bloomBorder) > 0);
  assert.ok(met(T.bloomSpace) > 0, 'in an incursion too');
  for (const t of [T.rival, T.border, T.open, T.front]) assert.equal(met(t), 0, `${t.kind} ${t.sides}`);
});
test('the Bloom never has a navy\'s destroyer: no rider takes it, yours neither, and nothing wakes its wreck', () => {
  const sim = openSpace(arena()), at = sim.player.flight.position.clone();
  const big = sim.spawnEnemy('destroyerhegemony', at.clone().setZ(at.z - 1500), undefined, 1, { side: 'hegemony' });
  const frigate = sim.spawnEnemy('frigate', at.clone().setZ(at.z - 2500), undefined, 1, { side: 'hegemony' });
  assert.deepEqual([big, frigate].map((e) => rideable(e, sim, null)), [false, true]);
  assert.deepEqual([big, frigate].map((e) => wakeAs(e)?.role ?? null), [null, 'frigate']);
});
