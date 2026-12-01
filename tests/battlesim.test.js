// The fleet battle in the sim (the fleet battles design, §3 to §6, "Built: PR 3"): both capitals with their bars,
// parts and fleets; the bombers' runs; the tug of war; the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BATTLE_APART, BATTLE_BESIDE, BATTLE_ESCORT, BOMBER_ROLES, LEADER_HULL, PART_REGEN_DELAY, SIDE_CAP, TIER_HULL, gunScale, isDefence } from '../src/sim/battle.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { CORE_HP } from '../src/sim/capitalfight.js';
import { behindDoor } from '../src/sim/capitalraid.js';
import { hullPoint } from '../src/sim/boss.js';
import { DT, controls } from './simkit.js';
import { battleSector, capitalsOf, fleetOf, fly } from './battlekit.js';
import { breakPart } from './capitalkit.js';
import { approach, flyIn } from './landingkit.js';
import { bayModel } from '../src/sim/landing.js';
import { startingProgress } from '../src/sim/progress.js';
import { rankPerks } from '../src/sim/ranks.js';
import { POINTS, WING_SHARE } from '../src/sim/world.js';

/** A shot of yours down onto capital `cap`'s core, hard enough to finish it (as tests/benchkit.js capitalExchange's). */
const coreShot = (sim, cap) => {
  const from = new Vector3(...cap.plan.core).add(new Vector3(0, 130, 0)), vel = new Vector3(0, -900, 0).applyQuaternion(cap.flight.quaternion);
  sim.projectiles.spawn({ pos: hullPoint(cap, from, new Vector3()), vel, damage: CORE_HP, owner: 'player', life: 1, radius: 0.6 });
};

const opened = (options) => {
  const sim = battleSector(options);
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  return sim;
};

test('the battle opens as the sector does: your capital beside you, the rival\'s far off, flank to flank, both with bars and parts; no waves, boss, twist or distress call', () => {
  const sim = battleSector();
  let at = null; // you and the capitals as the battle opens
  fly(sim, CAPITAL_ARRIVAL + 0.5, (e) => {
    if (e.type === 'battleOpen') at = { you: sim.player.flight.position.clone(), ours: sim.capitals[0].flight.position.clone(), theirs: sim.capitals[1].flight.position.clone(), heading: sim.capitals.map((c) => new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion)) };
  });
  const { ours, theirs } = capitalsOf(sim);
  assert.equal(sim.phase, 'battle');
  assert.equal(sim.waveTotal, 0);
  assert.equal(sim.distress, null);
  assert.equal(sim.twist, null);
  assert.equal(ours.side, 'compact');
  assert.equal(theirs.side, 'hegemony');
  for (const cap of [ours, theirs]) {
    assert.ok(cap.hullBar && cap.hullBar.hp === cap.hullBar.max, 'a full bar');
    assert.ok(cap.parts.length > 0 && cap.battle, 'its parts, for a battle');
  }
  assert.ok(Math.abs(at.ours.distanceTo(at.you) - BATTLE_BESIDE) < 5, 'yours lies beside you');
  assert.ok(Math.abs(at.theirs.distanceTo(at.ours) - BATTLE_APART) < 5, "the rival's far off");
  assert.ok(at.heading[0].angleTo(at.heading[1]) < 0.01, 'flank to flank');
});

test('a battle needs a side: an unaligned pilot has none', () => {
  assert.throws(() => battleSector({ side: null }), /side/);
});

test('an escort of larger ships jumps in beside each capital, of its side', () => {
  const sim = battleSector();
  fly(sim, 0.5);
  const { ours, theirs } = capitalsOf(sim);
  for (const cap of [ours, theirs]) {
    const escort = fleetOf(sim, cap);
    assert.deepEqual(escort.map((e) => e.role).sort(), BATTLE_ESCORT.flatMap((g) => Array(g.count).fill(g.role)).sort());
    for (const e of escort) assert.equal(e.side, cap.side);
  }
  for (const e of fleetOf(sim, ours)) assert.equal(e.friendly, true, 'yours are your side');
  for (const e of fleetOf(sim, theirs)) assert.equal(e.friendly, false);
});

test(`both capitals launch their fleets from their bays, never more than ${SIDE_CAP} of a side out at once`, () => {
  const sim = opened();
  const { ours, theirs } = capitalsOf(sim);
  let most = { [ours.id]: 0, [theirs.id]: 0 };
  fly(sim, 40, () => {
    for (const cap of [ours, theirs]) most[cap.id] = Math.max(most[cap.id], fleetOf(sim, cap).length);
  });
  for (const cap of [ours, theirs]) {
    assert.ok(most[cap.id] >= SIDE_CAP - 2, `${cap.side}: ${most[cap.id]} out at most`);
    assert.ok(most[cap.id] <= SIDE_CAP, `${cap.side}: ${most[cap.id]} out`);
  }
  assert.ok(fleetOf(sim, ours).some((e) => BOMBER_ROLES.includes(e.role) && e.bomber), 'your bombers fly');
});

/** One overwhelming shot of `source`'s (a ship) at part `part`, from just off it along its mount's normal. */
function bombed(sim, part, source) {
  const up = part.mount.up, from = part.flight.position.clone().addScaledVector(up, part.radius + 4);
  sim.projectiles.spawn({ pos: from, vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  sim.step(DT, controls(sim));
  sim.drainEvents();
}

test("a capital's parts in a battle are broken by bombers and by you, by nothing else", () => {
  const sim = opened();
  const { ours, theirs } = capitalsOf(sim);
  let turret = theirs.parts.find((p) => p.role === 'pdturret');
  for (const e of theirs.parts.filter((p) => p.role === 'emitter')) breakPart(sim, e); // your own fire breaks them
  assert.ok(theirs.parts.filter((p) => p.role === 'emitter').every((p) => !p.alive), 'you break its parts');
  const shoot = (source) => bombed(sim, turret, source);
  const fighter = fleetOf(sim, ours).find((e) => !BOMBER_ROLES.includes(e.role)) ?? sim.spawnEnemy('dart', new Vector3(0, 0, 400), undefined, undefined, { side: 'compact' });
  shoot(fighter);
  assert.equal(turret.alive, true, "an ordinary fighter's fire does nothing");
  shoot(ours.parts.find((p) => p.role === 'pdturret'));
  assert.equal(turret.alive, true, "a turret's does nothing");
  let bomber = null; // one of your fleet's, as it comes out
  fly(sim, 90, () => (bomber = fleetOf(sim, ours).find((e) => e.bomber === theirs)) !== undefined);
  assert.ok(bomber, 'a bomber of yours came out');
  turret = theirs.parts.find((p) => p.role === 'pdturret' && p.alive); // one still standing, whatever the battle broke meanwhile
  shoot(bomber);
  assert.equal(turret.alive, false, "a bomber's breaks it");
});

test("bombers fly their runs at the other capital's parts", () => {
  const sim = opened();
  const { ours, theirs } = capitalsOf(sim);
  let seen = 0;
  fly(sim, 60, () => {
    for (const cap of [ours, theirs]) {
      const foe = cap === ours ? theirs : ours;
      for (const e of fleetOf(sim, cap)) {
        if (!e.bomber || e.dock) continue;
        assert.equal(e.bomber, foe);
        if (e.ai.quarry && foe.parts.includes(e.ai.quarry)) seen++;
      }
    }
  });
  assert.ok(seen > 0, 'a bomber took a part as its quarry');
});

test("your fleet's kills pay you in full, as a squadron sector's wing's", () => {
  const sim = opened();
  const { ours } = capitalsOf(sim);
  const mine = fleetOf(sim, ours)[0];
  const foe = sim.spawnEnemy('dart', mine.flight.position.clone().add(new Vector3(0, 30, 0)), undefined, undefined, { side: 'hegemony' });
  sim.projectiles.spawn({ pos: foe.flight.position.clone().add(new Vector3(0, 5, 0)), vel: new Vector3(0, -400, 0), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: mine.id, side: 'compact' });
  sim.step(DT, controls(sim));
  const kill = sim.drainEvents().find((e) => e.type === 'kill' && e.role === 'dart');
  assert.ok(kill, 'it paid');
  assert.equal(kill.by, 'wing');
  assert.equal(kill.points, POINTS.dart, "the dart's points in full, not the wing's share");
});

test("a battle capital's part waits PART_REGEN_DELAY for its shield to come back", () => {
  const sim = opened();
  for (const cap of sim.capitals) for (const p of cap.parts) assert.equal(p.dmg.regenDelay, PART_REGEN_DELAY);
});

test("a Grand Marshal's fleet flies tougher: a tier up, its bombers' hulls, an elite leading each group (no escort takes the bomber or the leader's hull); the rival's as ever", () => {
  const at = (rank) => {
    const sim = battleSector({ rank });
    fly(sim, 0.5);
    const { ours, theirs } = capitalsOf(sim);
    const escort = { ours: fleetOf(sim, ours), theirs: fleetOf(sim, theirs) };
    fly(sim, 60, () => fleetOf(sim, ours).some((e) => !e.escort && e.role === 'frigate'));
    return { escort, launched: fleetOf(sim, ours).filter((e) => !e.escort) };
  };
  const plain = at(0), marshal = at(10), gm = rankPerks(10);
  const hull = (ships, role, lead) => ships.find((e) => e.role === role && (lead === undefined || e.lead === lead)).dmg.hullMax;
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} against ${b}`);
  near(hull(marshal.escort.ours, 'gunboat'), hull(plain.escort.ours, 'gunboat') * TIER_HULL.regular, 'the escort a tier up');
  near(hull(marshal.escort.ours, 'frigate'), hull(plain.escort.ours, 'frigate') * TIER_HULL.regular, 'the escort, no bomber hull');
  near(hull(marshal.launched, 'frigate', true), hull(plain.launched, 'frigate', true) * TIER_HULL.regular * gm.bomberHull * LEADER_HULL, "a round's bomber leading it");
  assert.equal(hull(marshal.escort.theirs, 'gunboat'), hull(plain.escort.theirs, 'gunboat'), "the rival's as ever");
});

test("a bomber never holds its run on a bay behind a shut door: the Bastion's bays are open to it only as they open", () => {
  const sim = opened();
  const { ours, theirs } = capitalsOf(sim);
  assert.equal(theirs.design, 'bastion');
  for (const p of theirs.parts.filter((x) => isDefence(x))) breakPart(sim, p); // its defences down: its bays are next
  const onBay = () => fleetOf(sim, ours).filter((e) => e.bomber && !e.dock && e.ai.quarry?.role === 'bay' && e.ai.quarry.mount.host === theirs);
  assert.ok(fly(sim, 60, () => onBay().length > 0), 'a bomber made a run on a bay');
  for (const d of theirs.doors) Object.assign(d, { swing: 0, hold: 0, jammed: false }); // every door shut at once
  fly(sim, DT);
  assert.ok(theirs.parts.some((p) => p.role === 'bay' && p.alive && behindDoor(p)), 'a bay is behind its door');
  for (const e of onBay()) assert.equal(behindDoor(e.ai.quarry), false, 'no run on a bay behind its door');
});

test("a beacon wingman's kill in a battle pays the wing's share, as anywhere: only your fleet's pay in full", () => {
  const sim = opened();
  const foe = sim.spawnEnemy('dart', new Vector3(0, 0, -300), undefined, undefined, { side: 'hegemony' });
  sim.projectiles.spawn({ pos: foe.flight.position.clone().add(new Vector3(0, 5, 0)), vel: new Vector3(0, -400, 0), damage: 1e6, owner: 'wing', life: 1, radius: 0.6, source: -1, side: 'compact' });
  sim.step(DT, controls(sim));
  const kill = sim.drainEvents().find((e) => e.type === 'kill' && e.role === 'dart');
  assert.ok(kill, 'it paid');
  assert.equal(kill.by, 'wing');
  assert.equal(kill.points, Math.round(POINTS.dart * WING_SHARE));
});

/** Bring capital `cap`'s bar down (its foe's next shell lands on the last of it), flying until its core lies exposed. */
const barDown = (sim, cap) => {
  cap.hullBar.hp = 1;
  assert.ok(fly(sim, 60, () => cap.core !== undefined && cap.core !== null), 'its core lies exposed');
};

test("your fire on your own capital's exposed core does nothing: only the rival's is yours to finish", () => {
  const sim = opened();
  const { ours } = capitalsOf(sim);
  barDown(sim, ours);
  const hp = ours.core.hp;
  let hit = false;
  fly(sim, 0.5, (e) => { if (e.type === 'coreHit') hit = true; }, () => {
    coreShot(sim, ours);
    return controls(sim);
  });
  assert.equal(hit, false);
  assert.equal(ours.core.hp, hp);
});

test("a capital whose bar is down launches no more, but its fighters making for a bay still dock", () => {
  const sim = opened();
  const { theirs } = capitalsOf(sim);
  fly(sim, 20);
  barDown(sim, theirs);
  const out = fleetOf(sim, theirs);
  assert.ok(out.length > 0, 'its fighters are out');
  for (const e of out) e.dmg.hull = 0.1 * e.dmg.hullMax; // all making for a bay
  const known = new Set(out.map((e) => e.id));
  let docked = 0, launched = 0;
  fly(sim, 15, (e) => {
    if (e.type === 'fighterDocked' && e.capital === theirs.id) docked++;
    for (const f of fleetOf(sim, theirs)) if (!known.has(f.id)) known.add(f.id) && launched++;
  });
  assert.ok(docked > 0, 'they dock');
  assert.equal(launched, 0, 'none comes out');
});

test("each capital's guns follow the tug of war: the foe's defences down raise them, its engines down lower them", () => {
  const sim = opened();
  const { ours, theirs } = capitalsOf(sim);
  for (const e of theirs.parts.filter((p) => isDefence(p) || p.role === 'engine')) breakPart(sim, e);
  fly(sim, 0.1);
  assert.equal(ours.guns.scale, gunScale(ours, theirs));
  assert.equal(theirs.guns.scale, gunScale(theirs, ours));
  assert.ok(ours.guns.scale > 1 && theirs.guns.scale < 1);
});

test('the battle is won as the rival capital breaks up: its fighters scatter and warp out, and the sector clears', () => {
  const sim = opened();
  const { theirs } = capitalsOf(sim);
  fly(sim, 20);
  theirs.hullBar.hp = 1;
  let over = null, out = 0, cleared = false, partsScored = 0;
  fly(sim, 60, (e) => {
    if (e.type === 'coreExposed' && e.id === theirs.id) {
      coreShot(sim, theirs);
    }
    if (e.type === 'battleOver') over = e;
    if (e.type === 'fleetOut') out++;
    if (e.type === 'explode' && !theirs.alive && theirs.parts.some((p) => p.id === e.id)) partsScored++;
    if (e.type === 'sectorClear') cleared = true;
    return cleared && !theirs.alive && fleetOf(sim, theirs).length === 0;
  });
  assert.ok(over?.won, 'won');
  assert.equal(over.by, 'player', 'who finished it is known');
  assert.ok(out > 0, 'its fighters warped out');
  assert.ok(cleared && sim.phase === 'gate');
  assert.equal(fleetOf(sim, theirs).length, 0);
  assert.ok(theirs.parts.every((p) => !p.alive), 'its parts went with it');
  assert.equal(partsScored, 0, 'no blast of their own: gone with its sections');
});

test("the battle is lost as your capital's bar reaches zero: a plain message, and the sector clears normally", () => {
  const sim = opened();
  const { ours } = capitalsOf(sim);
  fly(sim, 20);
  ours.hullBar.hp = 1;
  let over = null, cleared = false;
  fly(sim, 60, (e) => {
    if (e.type === 'battleOver') over = e;
    if (e.type === 'sectorClear') cleared = true;
    return cleared;
  });
  assert.equal(over?.won, false);
  assert.ok(cleared);
});

test('the battle is the same every run of a seed', () => {
  const trace = () => {
    const sim = opened();
    fly(sim, 20);
    return sim.capitals.map((c) => [c.hullBar.hp, c.parts.filter((p) => p.alive).length]).concat([sim.enemies.filter((e) => e.alive).length]);
  };
  assert.deepEqual(trace(), trace());
});

test("you land in your capital's bays as ever, the strip aboard showing both hull bars; a bay the bombers broke takes no one in", () => {
  const sim = opened();
  const { ours } = capitalsOf(sim);
  const bay = ours.plan.bays.findIndex((b) => Math.abs(b.open[0]) === 1);
  approach(sim, ours, 20, { bay });
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  const strip = bayModel(sim.run ?? {}, sim, startingProgress(1)).strip;
  assert.equal(strip.battle.ours.side, 'compact');
  assert.equal(strip.battle.theirs.side, 'hegemony');
  assert.ok(strip.allies > 0, "your fleet's ships among your allies");
  const other = battleSector();
  fly(other, CAPITAL_ARRIVAL + 0.5);
  const { ours: mine, theirs: rival } = capitalsOf(other);
  let bomber; // one of the rival's, as it comes out
  fly(other, 90, () => (bomber = fleetOf(other, rival).find((e) => e.bomber === mine)) !== undefined);
  for (const p of mine.parts.filter((x) => x.alive && x.role === 'emitter')) bombed(other, p, bomber); // its rings' shield first
  for (const p of mine.parts.filter((x) => x.alive && x.mount.bay === bay)) bombed(other, p, bomber);
  assert.ok(mine.parts.filter((p) => p.mount.bay === bay).every((p) => !p.alive), 'the bay is down');
  approach(other, mine, 20, { bay });
  flyIn(other);
  assert.equal(other.player.landing, null, 'a broken bay is only an opening in the hull');
});
