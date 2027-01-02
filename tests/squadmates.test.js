// Your squadron in the sim (the war design, §3): in a squadron sector your picked pilots launch with you in place of
// the anonymous wingmen it brings (the count unchanged: mates first, anonymous wingmen for the rest), each in their own
// ship, kit and marking, at their tier's toughness, flying themselves on the wing by their traits and habit, and the
// sim logs what became of them for the bank to settle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { EVENT_TYPES, FUSE_TIME, LIMP_TIME, createSim } from '../src/sim/world.js';
import { ATTACKER_TIME, ELITE_WING_SHIELD, GUARD_REACH, MATE_ROAM, NUDGE, WING_HULL, createDodge, think, wingControls, wingGrowth } from '../src/sim/wing.js';
import { GUARD_TIME } from '../src/sim/ai.js';
import { createRng } from '../src/core/rng.js';
import { forwardOf } from '../src/sim/flight.js';
import { statsFor } from '../src/sim/arsenal.js';
import { difficulty } from '../src/sim/run.js';
import { newWar, toggleMate } from '../src/sim/campaign.js';
import { MATE_HULL, squadronFor } from '../src/sim/squadron.js';
import { wingRefit } from '../src/sim/sides.js';
import { pilotFlying } from '../src/sim/pilots.js';
import { NO_PERKS, rankPerks } from '../src/sim/ranks.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { MATE_ROOM, SOLO, WING_ROOM } from '../src/sim/sectormix.js';
import { markPaint } from '../src/gen/palettes.js';
import { RETREAT_AT } from '../src/sim/capitalraid.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { rosterRows, wingLabel } from '../src/ui/hud.js';
import { riderText } from '../src/ui/messages.js';
import { DT, controls, landed, run } from './simkit.js';
import { newsSaid } from './messagekit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const HEGEMONY_SPACE = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const attack = (wing) => Object.freeze({ territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'squadron', role: 'attack', wing }) });
const compact = (seed) => shipStats({ ...startingProgress(seed), side: 'compact' });

/** A campaign whose Compact squadron is its first `n` pilots (the slots of rank 9, so up to four). */
function campaignOf(n, seed = 8) {
  let c = newWar(seed).campaign;
  c = { ...c, squadron: { ...c.squadron, compact: [] } };
  for (const p of c.rosters.compact.slice(0, n)) c = toggleMate(c, 'compact', p.id, 4);
  return c;
}
const matesOf = (n, perks = rankPerks(9)) => squadronFor(campaignOf(n), 'compact', perks);

/** Sector `number` of a Compact run flown with `mates`, of `held` (`{ territory, mix }`), its first leg, invincible. */
function sector(held, mates, { number = 5, planet = false, seed = 7 } = {}) {
  const run0 = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: number, planet, twist: null, ...held };
  const sim = createSim({ ...sectorOptions(run0), ship: compact(seed) });
  sim.invincible = true;
  return { run0, sim };
}

test("mates flying bring one more enemy onto the field for every MATE_ROOM of them, as many mates as the places hold, and veterans size the waves", () => {
  const bare = sector(attack(2), []).sim;
  assert.equal(sector(attack(2), matesOf(1)).sim.fieldMax, bare.fieldMax + 1);
  assert.equal(sector(attack(4), matesOf(3)).sim.fieldMax, sector(attack(4), []).sim.fieldMax + Math.ceil(3 / MATE_ROOM) - WING_ROOM.none[4], 'an unnamed wing of four brings WING_ROOM of its own');
  assert.equal(sector(attack(4), matesOf(1)).sim.fieldMax, sector(attack(4), []).sim.fieldMax, 'as much as one mate does');
  assert.equal(sector(attack(2), matesOf(3)).sim.fieldMax, bare.fieldMax + Math.ceil(2 / MATE_ROOM), 'two places: two mates fly');
  const solo = { territory: HEGEMONY_SPACE, mix: SOLO };
  assert.equal(sector(solo, matesOf(2)).sim.fieldMax, sector(solo, []).sim.fieldMax, 'none fly solo');
  const ten = (mates, seed) => sector(attack(2), mates, { number: 10, seed }).sim.waves;
  const veterans = matesOf(2, rankPerks(10)), regulars = veterans.map((m) => ({ ...m, tier: 'regular' }));
  const differ = Array.from({ length: 12 }, (_, seed) => seed).filter((seed) => JSON.stringify(ten(veterans, seed)) !== JSON.stringify(ten(regulars, seed)));
  assert.ok(differ.length > 0, 'veterans flying size the waves (see planWaves veterans)');
});

test("a squadron sector launches your mates first, then anonymous wingmen for the rest of its places; a solo sector none", () => {
  const mates = matesOf(2);
  for (let seed = 1; seed < 12; seed++) {
    const { sim } = sector(attack(4), mates, { seed });
    const named = sim.wing.filter((w) => w.pilot);
    assert.deepEqual(named.map((w) => w.callsign), mates.map((m) => m.callsign), 'your mates, by their callsigns');
    assert.deepEqual(sim.wing.slice(0, 2), named, 'first');
    const rest = sim.wing.slice(2);
    assert.ok(rest.length === 2 || (rest.length === 1 && rest[0].kit), `seed ${seed}: two places left, or one elite in their place`);
    assert.ok(rest.every((w) => !w.pilot));
  }
  const three = matesOf(3);
  assert.deepEqual(sector(attack(2), three).sim.wing.map((w) => w.callsign), three.slice(0, 2).map((m) => m.callsign), 'a wing of two flies two of three');
  assert.equal(sector({ territory: HEGEMONY_SPACE, mix: SOLO }, mates).sim.wing.length, 0);
});

test("an escort that brings a wing flies the first two of your squadron in it; one with none flies no one", () => {
  const mates = matesOf(3);
  const winged = sector({ territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'escort', wing: 2 }) }, mates).sim;
  assert.deepEqual(winged.wing.map((w) => w.mate?.id), mates.slice(0, 2).map((m) => m.id));
  const bare = sector({ territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'escort', wing: 0 }) }, mates).sim;
  assert.equal(bare.wing.length, 0);
});

test("a defend flies the first two of your squadron in its wing, with their room against the Hegemony, and veterans size its attacks", () => {
  const mates = matesOf(3), held = { territory: Object.freeze({ kind: 'yours', sides: ['hegemony'] }), mix: Object.freeze({ kind: 'defend', wing: 2 }) };
  const { sim } = sector(held, mates, { number: 8 });
  assert.deepEqual(sim.wing.map((w) => w.mate?.id), mates.slice(0, 2).map((m) => m.id));
  assert.equal(sim.fieldMax, sector(held, [], { number: 8 }).sim.fieldMax + 1, 'two mates: one more (see MATE_OBJECTIVE_ROOM)');
  const attacks = (squad, seed) => sector(held, squad, { number: 10, seed }).sim.mission.attacks;
  const veterans = matesOf(2, rankPerks(10)), regulars = veterans.map((m) => ({ ...m, tier: 'regular' }));
  const differ = Array.from({ length: 12 }, (_, seed) => seed).filter((seed) => JSON.stringify(attacks(veterans, seed)) !== JSON.stringify(attacks(regulars, seed)));
  assert.ok(differ.length > 0, 'veterans flying size the attacks (see planDefend veterans)');
});

test("with your capital, your mates launch from its bays first, and one repaired aboard comes out again as themselves", () => {
  const yours = Object.freeze({ kind: 'yours', sides: ['hegemony'] });
  const mates = matesOf(2);
  const { sim } = sector({ territory: yours, mix: Object.freeze({ kind: 'squadron', role: 'defence', wing: 3, capital: 'meridian' }) }, mates, { number: 3 });
  const [cap] = sim.capitals;
  assert.deepEqual(sim.wing.slice(0, 2).map((w) => w.mate?.id), mates.map((m) => m.id));
  assert.ok(sim.wing.every((w) => w.carrier === cap.id), 'every ally launches from your capital');
  const w = sim.wing[0];
  run(sim, 1, () => controls(sim));
  w.dmg.hull = RETREAT_AT * w.dmg.hullMax * 0.9;
  w.pilot.broke = true; // they have broken off once this sector
  let back = null;
  for (let t = 0; t < 60 && !back; t += DT) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    back = sim.wing.find((x) => x !== w && x.alive && x.mate?.id === mates[0].id) ?? null;
  }
  assert.ok(back, 'out again');
  assert.equal(back.pilot.callsign, mates[0].callsign);
  assert.equal(back.dmg.hull, back.dmg.hullMax, 'repaired whole');
  assert.equal(back.pilot.broke, true, 'once a sector: a relaunch is the same sector');
  assert.equal(sim.pilotLog[mates[0].id].downed, null, 'docking is not being downed');
  assert.equal(sim.wing.filter((x) => x.alive && x.mate?.id === mates[0].id).length, 1, 'never two of them');
});

test("a mate flies their own ship in your side's paint with their marking, at their tier's toughness, with their kit armed", () => {
  for (const m of matesOf(4, { ...NO_PERKS, squadSlots: 4 })) {
    const { sim } = sector(attack(1), [m]);
    const [w] = sim.wing;
    assert.equal(w.pilot.id, m.id);
    assert.equal(w.shipId, m.ship);
    assert.equal(w.look, m.look);
    assert.equal(w.side, 'compact');
    // In the Compact's refit (sides.js wingRefit), as every wingman of your side (the wing fixes, 2026-12-07).
    assert.equal(w.dmg.hullMax, WING_HULL * wingGrowth(difficulty(5).hull) * MATE_HULL[m.tier] * wingRefit('compact').hull, m.tier);
    assert.equal(w.dmg.shieldMax, statsFor(m.kit.shield, m.kit.level).capacity * ELITE_WING_SHIELD * wingRefit('compact').shield);
    assert.deepEqual(w.kit.plan, m.kit);
    assert.ok(w.plan.parts.some((p) => p.material === 'mark'), 'their personal marking');
    assert.equal(w.palette.mark, markPaint('compact'));
    assert.deepEqual(w.flying.fly, pilotFlying(m.traits));
    assert.deepEqual(w.flying.dodge, createDodge(), 'they dodge in a squadron sector (the squadron duel design, §2)');
  }
});

test('launchSquadron is the one call that brings your squadron in: a fleet battle calls it with the places it gives', () => {
  const mates = matesOf(2);
  const { sim } = sector({ territory: HEGEMONY_SPACE, mix: SOLO }, mates);
  const came = sim.launchSquadron(3);
  assert.equal(came.filter((w) => w.pilot).length, 2);
  assert.ok(came.length >= 2);
  assert.equal(sim.launchSquadron(3).filter((w) => w.pilot).length, 0, 'a mate flying is not launched twice');
});

test('a fleet battle launches your squadron as it opens, with no anonymous wingmen: your fleet is the rest of your side', () => {
  const mates = matesOf(3);
  const sim = createSim({
    seed: 3, environment: 'belt', loadout: mergeLoadout({}), ship: compact(3),
    sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival: 'hegemony' }, territory: HEGEMONY_SPACE, squadron: mates },
  });
  sim.invincible = true;
  assert.equal(sim.wing.length, 0);
  run(sim, 0.5, () => controls(sim));
  assert.equal(sim.phase, 'battle');
  assert.deepEqual(sim.wing.map((w) => w.mate?.id), mates.map((m) => m.id));
});

/** `sim`'s first wingman, through their warp-in so a shot can land. */
function onShot(sim) {
  const [w] = sim.wing;
  landed(sim.wing);
  return w;
}

test("a mate shot down is logged as downed, and said by name, not as an anonymous wingman", () => {
  const { sim } = sector(attack(1), matesOf(1));
  const w = onShot(sim);
  w.dmg.shield = 0;
  sim.projectiles.spawn({ pos: w.flight.position.clone().setY(w.flight.position.y + w.radius + 3), vel: new Vector3(0, -420, 0), damage: 1e5, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, 0.2, () => controls(sim));
  const [down] = typed(ev, 'wingDown');
  assert.ok(down, 'their wing is down');
  assert.equal(down.callsign, w.pilot.callsign);
  assert.equal(down.name, `${w.pilot.given} ${w.pilot.family}`);
  assert.equal(down.how, 'brokeUp', 'one blow of their whole hull');
  assert.equal(typed(ev, 'pilotDown').length, 0, "the rivals' line is the rivals'");
  assert.deepEqual(sim.pilotLog[w.pilot.id].downed, { how: 'brokeUp', by: 'other' });
  assert.ok(EVENT_TYPES.includes('wingDown'));
  assert.equal(sim.launchSquadron(1, { anonymous: false }).length, 0, 'a mate downed this sector is not launched again');
});

test("a mate a rider turned, shot down by you, is downed by the Bloom's doing: your own pilot is never your rival", () => {
  const { sim } = sector(attack(1), matesOf(1));
  const w = onShot(sim);
  w.side = 'hegemony'; // turned: a foe of yours (see world.js turnedWing)
  w.dmg.shield = 0;
  sim.projectiles.spawn({ pos: w.flight.position.clone().setY(w.flight.position.y + w.radius + 3), vel: new Vector3(0, -420, 0), damage: 1e5, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.2, () => controls(sim));
  assert.equal(w.alive, false);
  assert.deepEqual(sim.pilotLog[w.mate.id].downed, { how: 'brokeUp', by: 'other' });
});

test("a mate's kills are logged as theirs", () => {
  const { sim } = sector(attack(1), matesOf(1));
  const w = onShot(sim);
  const e = sim.spawnEnemy('strafer', w.flight.position.clone().add(new Vector3(0, 0, -200)));
  landed(e);
  e.stun = 100;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'wing', life: 1, radius: 0.6, source: w.id });
  run(sim, 0.2, () => controls(sim));
  assert.equal(e.alive, false);
  assert.equal(sim.pilotLog[w.pilot.id].kills, 1);
  assert.equal(sim.pilotLog[w.pilot.id].downed, null);
});

test("a drone of a destroyer's rack is no kill on a mate's log", () => {
  const { sim } = sector(attack(1), matesOf(1));
  const w = onShot(sim);
  const e = sim.spawnEnemy('deckdrone', w.flight.position.clone().add(new Vector3(0, 0, -200)));
  landed(e);
  e.stun = 100;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'wing', life: 1, radius: 0.6, source: w.id });
  run(sim, 0.2, () => controls(sim));
  assert.equal(e.alive, false);
  assert.equal(sim.pilotLog[w.pilot.id].kills, 0);
});

test("a mate comes down to a planet's surface and back with you, still themselves; one lost there is gone for the run", () => {
  const mates = matesOf(2);
  const { run0, sim: space } = sector(attack(2), mates, { planet: true });
  space.wing[0].dmg.hull = 40;
  const down = foldLeg(run0, space, 'surface');
  const surface = createSim({ ...sectorOptions(down), ship: compact(7) });
  assert.deepEqual(surface.wing.map((w) => w.pilot?.id), mates.map((m) => m.id));
  assert.equal(surface.wing[0].dmg.hull, 40);
  assert.deepEqual(surface.wing[0].kit.plan, mates[0].kit);
  surface.pilotLog[mates[1].id].downed = { how: 'burned', by: 'other' };
  surface.wing[1].alive = false;
  const after = foldLeg(down, surface, 'orbit');
  assert.ok(after.war.met[mates[1].id].downed, 'the bank will settle them');
  assert.deepEqual(sectorOptions({ ...after, leg: 'space', sector: 6 }).sector.squadron.map((m) => m.id), [mates[0].id]);
});

test('a mate hurt past their nerve breaks off for a while: back to your wing, holding fire; a stubborn one never does', () => {
  const mates = matesOf(1);
  const { sim } = sector(attack(1), [{ ...mates[0], habit: 'jinker', traits: { ...mates[0].traits, nerve: 0 } }]);
  const w = onShot(sim);
  const e = sim.spawnEnemy('strafer', w.flight.position.clone().add(new Vector3(0, 0, -200)));
  landed(e);
  w.dmg.hull = 0.2 * w.dmg.hullMax;
  const ev = run(sim, 1, () => controls(sim));
  assert.ok(w.pilot.breakT > 0 && w.pilot.broke);
  assert.equal(w.mind.foe, null, 'flying your wing');
  assert.equal(typed(ev, 'shot').filter((s) => s.id === w.id).length, 0, 'no shot while breaking off');
  const { sim: other } = sector(attack(1), [{ ...mates[0], habit: 'stubborn', traits: { ...mates[0].traits, nerve: 0 } }]);
  const s = onShot(other);
  s.dmg.hull = 0.2 * s.dmg.hullMax;
  run(other, 1, () => controls(other));
  assert.equal(s.pilot.broke, false);
});

/**
 * `sim`'s first wingman (a mate) held still far off you, too tough to fall, with a rider spawned on them and flown
 * until it latches and on for `seconds`; every enemy but the rider gone. Returns the rider and the events.
 */
function ridden(sim, seconds) {
  const w = onShot(sim);
  w.dmg.hull = w.dmg.hullMax = 1e9;
  const spot = sim.player.flight.position.clone().add(new Vector3(0, 0, -1500));
  const hold = () => {
    for (const e of sim.enemies) if (e.role !== 'rider') e.alive = false;
    w.flight.position.copy(spot);
    w.flight.velocity.set(0, 0, 0);
    return controls(sim);
  };
  hold();
  const rider = sim.spawnEnemy('rider', spot.clone().add(new Vector3(0, w.radius + 2, 0)));
  landed(rider);
  const events = [];
  for (let t = 0; t < 3 && !rider.latch; t += DT) events.push(...run(sim, DT, hold));
  assert.equal(rider.latch?.host, w, 'it latched');
  events.push(...run(sim, seconds, hold));
  return { w, rider, events };
}

test("a mate the Bloom takes for good is lost: downed (burned) for the bank's survival roll; one freed is untouched", () => {
  const { sim } = sector(attack(1), matesOf(1));
  const { w, events } = ridden(sim, FUSE_TIME + 0.5);
  const [fused] = typed(events, 'riderFuse');
  assert.ok(fused, 'fused');
  assert.equal(fused.name, `${w.mate.given} ${w.mate.family}`);
  assert.deepEqual(sim.pilotLog[w.mate.id].downed, { how: 'burned', by: 'other' });
  assert.equal(w.pilot, null, 'they fly as their pilot no more');
  assert.equal(sim.wingLost, 1, 'and nobody says everyone is home');
  // a fusion shot at, and flying on, says nothing (squad voices)
  sim.projectiles.spawn({ pos: w.flight.position.clone().add(new Vector3(0, w.radius + 3, 0)), vel: new Vector3(0, -600, 0), damage: 50, owner: 'player', life: 0.1, radius: 0.6 });
  const spot = w.flight.position.clone();
  const after = run(sim, 0.5, () => {
    w.flight.position.copy(spot);
    w.flight.velocity.set(0, 0, 0);
    return controls(sim);
  });
  assert.ok(typed(after, 'hit').some((h) => h.targetId === w.id), 'the fusion was hit');
  assert.deepEqual(typed(after, 'callout'), [], 'no word from a fusion');

  const { sim: other } = sector(attack(1), matesOf(1));
  const { w: freed, rider } = ridden(other, LIMP_TIME + 0.5);
  other.projectiles.spawn({ pos: rider.flight.position.clone().add(new Vector3(0, rider.radius + 3, 0)), vel: new Vector3(0, -600, 0), damage: 1e5, owner: 'player', life: 0.1, radius: 0.6 });
  run(other, DT * 3, () => controls(other));
  assert.equal(rider.alive, false, 'the rider is killed');
  assert.equal(freed.taken, null);
  assert.equal(other.pilotLog[freed.mate.id].downed, null, 'freed unharmed');
  assert.ok(freed.pilot, 'still flying as themselves');
});

/** A sector flown with one mate of `habit` (and `traits` over theirs), landed, every enemy gone: `{ sim, w }`. */
function habitual(habit, traits = {}) {
  const [m] = matesOf(1);
  const { sim } = sector(attack(1), [{ ...m, habit, traits: { ...m.traits, ...traits } }]);
  const w = onShot(sim);
  for (const e of sim.enemies) e.alive = false;
  sim.lead.shotAt = sim.time; // you are fighting, so a wing of one hunts (see pairs.js)
  run(sim, DT, () => controls(sim));
  return { sim, w };
}
/** A stunned strafer `dist` from `from` along `dir`, landed. */
function foeAt(sim, from, dir, dist) {
  const e = sim.spawnEnemy('strafer', from.clone().addScaledVector(dir, dist));
  landed(e);
  e.stun = 100;
  return e;
}
const thinkNow = (sim, w) => {
  w.mind.think = 0;
  think(w, sim, createRng(1), DT);
  return w.mind;
};

test("a mate flies their habit on the wing: a grudge outlasts the wing's memory, a hunter goes for your target, a wingmate keeps close", () => {
  for (const [habit, doing] of [['grudge', 'attacker'], ['stubborn', 'hunt']]) {
    const { sim, w } = habitual(habit);
    const e = foeAt(sim, w.flight.position, new Vector3(1, 0, 0), 300);
    Object.assign(w, { attacker: e.id, attackedAt: sim.time - 2 * ATTACKER_TIME });
    assert.equal(thinkNow(sim, w).doing, doing, habit);
  }
  for (const [habit, picks] of [['hunter', 'target'], ['stubborn', 'near']]) {
    const { sim, w } = habitual(habit);
    const p = w.flight.position, near = foeAt(sim, p, new Vector3(1, 0, 0), 100), target = foeAt(sim, p, new Vector3(-1, 0, 0), 100 / (NUDGE * 0.8));
    sim.player.target = target;
    assert.equal(thinkNow(sim, w).foe, picks === 'target' ? target : near, habit);
  }
  for (const [habit, hunts] of [['wingmate', false], ['stubborn', true]]) {
    const { sim, w } = habitual(habit);
    const you = sim.player.flight.position, out = (w.temper.roam * (MATE_ROAM + 1)) / 2;
    w.flight.position.copy(you);
    const e = foeAt(sim, you, new Vector3(0, 1, 0), out);
    assert.equal(thinkNow(sim, w).foe, hunts ? e : null, habit);
  }
});

test("a guardian mate goes after whoever is shooting at you (within its roam of you), over their own attacker and a nearer enemy; with no one, the one closing on you", () => {
  const scene = (habit) => {
    const { sim, w } = habitual(habit);
    const you = sim.player.flight.position;
    w.flight.position.copy(you).add(new Vector3(0, 0, 200));
    const near = foeAt(sim, w.flight.position, new Vector3(1, 0, 0), 60);
    const theirs = foeAt(sim, w.flight.position, new Vector3(-1, 0, 0), 90);
    const shooter = foeAt(sim, you, new Vector3(0, 1, 0), 250);
    for (const e of [near, theirs, shooter]) e.flight.velocity.set(0, 0, 0); // none flies at you
    Object.assign(w, { attacker: theirs.id, attackedAt: sim.time });
    sim.hurtYou.by = shooter.id;
    sim.hurtYou.at = sim.time - 1;
    return { sim, w, you, near, theirs, shooter };
  };
  const plain = scene('stubborn');
  assert.equal(thinkNow(plain.sim, plain.w).foe, plain.theirs, 'the set-up: a plain mate turns on their own attacker');
  const g = scene('guardian');
  assert.equal(thinkNow(g.sim, g.w).foe, g.shooter);
  assert.equal(g.w.mind.doing, 'guard');
  g.sim.hurtYou.at = g.sim.time - GUARD_TIME - 0.1;
  assert.equal(thinkNow(g.sim, g.w).foe, g.theirs, 'a shot long ago is forgotten');
  const far = scene('guardian'); // one shooting from past the mate's roam of you is out of its reach, as for a hunt
  far.shooter.flight.position.copy(far.you).add(new Vector3(0, far.w.temper.roam + 50, 0));
  assert.equal(thinkNow(far.sim, far.w).foe, far.theirs, 'out of its roam');
  // No one has shot you, and no one shot the mate: the enemy closing on you, nearest you, over one nearer the mate.
  const c = scene('guardian');
  c.sim.hurtYou.by = -1;
  c.w.attackedAt = -Infinity;
  assert.equal(thinkNow(c.sim, c.w).foe, c.near, 'the set-up: nothing closes on you, so the nearest');
  const closer = foeAt(c.sim, c.you, new Vector3(1, 0, 0), GUARD_REACH - 20);
  closer.flight.velocity.set(-60, 0, 0); // coming at you
  assert.equal(thinkNow(c.sim, c.w).foe, closer);
  closer.flight.velocity.set(60, 0, 0); // going away
  assert.equal(thinkNow(c.sim, c.w).foe, c.near);
});

test('a jinker mate weaves with an enemy on their tail; a mate of slow reflexes reconsiders less often', () => {
  const yawOf = (habit) => {
    const { sim, w } = habitual(habit);
    const back = forwardOf(w.flight.quaternion, new Vector3()).negate();
    foeAt(sim, w.flight.position, back, 150);
    sim.time = 0.5;
    return wingControls(w, sim, DT).yaw;
  };
  assert.notEqual(yawOf('jinker'), yawOf('stubborn'));
  const { sim, w } = habitual('stubborn', { reflexes: 0 });
  thinkNow(sim, w);
  assert.equal(w.mind.think, w.temper.repick * 2);
});

test("the HUD names your mates: the roster and their marker, and the line when one goes down", () => {
  const mates = matesOf(2);
  const { sim } = sector(attack(3), mates);
  const name = (m) => `${m.given} ${m.family}`.toUpperCase();
  const rows = rosterRows(sim);
  assert.deepEqual(rows.slice(0, 2).map((r) => r.name), mates.map(name));
  assert.equal(rows[2]?.name ?? null, null, 'an anonymous wingman has none');
  const [w] = sim.wing;
  assert.equal(wingLabel(w, 100).callsign, w.callsign, 'their marker says their callsign alone');
  assert.equal(rows[0].tag, w.pilot.tier.toUpperCase(), 'their card tags their tier');
  assert.equal(rows[0].kit.split(' · ')[0], w.pilot.tier.toUpperCase(), "their kit in words, for the card's title, leads with their tier");
  assert.equal(newsSaid({ type: 'wingDown', callsign: 'KITE', name: 'Anwen Soll', how: 'burned' }), 'KITE DOWN · ANWEN SOLL · BURNING');
  assert.equal(newsSaid({ type: 'wingDown', callsign: 'WREN' }), 'WREN IS DOWN');
  assert.equal(riderText({ type: 'riderFuse', callsign: 'KITE', name: 'Anwen Soll' }), 'KITE · ANWEN SOLL LOST TO THE BLOOM');
});
