// The fleet battle in the sim (the fleet battles design, §3 to §6, "Built: PR 3"): both capitals with their bars,
// parts and fleets; the bombers' runs; the tug of war; the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BATTLE_APART, BATTLE_BESIDE, BATTLE_ESCORT, LEADER_HULL, OPENING_BAY, PART_REGEN_DELAY, TIER_HULL, YOUR_FIRE, FLEET_FIRE, gunScale, isDefence } from '../src/sim/battle.js';
import { PACK_SOURCE } from '../src/sim/pack.js';
import { DEAF_TIME, FLEET_LAST, FLEET_OUT, FLEET_OUT_MOST, GROUP_EVERY, TURN_TIME } from '../src/sim/fleetjobs.js';
import { BOMBERS_LEAST, HUNT_PARTS, LAST_BAYS, LOOK_EVERY, SEE_LATE } from '../src/sim/commander.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { behindDoor, keeperOf, open, shielded } from '../src/sim/capitalraid.js';
import { doorShut } from '../src/sim/capitaldoors.js';
import { hullPoint } from '../src/sim/boss.js';
import { DT, controls } from './simkit.js';
import { battleSector, capitalsOf, fleetOf, fly, launched } from './battlekit.js';
import { matesAt } from './handskit.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { breakPart, shootFinisher } from './capitalkit.js';
import { approach, flyIn } from './landingkit.js';
import { LAUNCH_GUARD, bayModel, holdsAboard, takesIn } from '../src/sim/landing.js';
import { startingProgress } from '../src/sim/progress.js';
import { rankPerks } from '../src/sim/ranks.js';
import { POINTS, WING_SHARE } from '../src/sim/world.js';
import { messageFor } from '../src/ui/messages.js';

const opened = (options) => {
  const sim = battleSector(options);
  launched(sim);
  return sim;
};

/** A battle with both capitals just arrived (you still in your bay): the field has room for a ship more. */
const arrived = (options) => {
  const sim = battleSector(options);
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  return sim;
};

test('the battle opens as the sector does: your capital jumps in BATTLE_BESIDE behind where you came in, the rival\'s far off, flank to flank, both with bars and parts; no waves, boss, twist or distress call', () => {
  const sim = battleSector();
  const start = sim.player.flight.position.clone();
  let at = null; // the capitals as the battle opens
  fly(sim, CAPITAL_ARRIVAL + 0.5, (e) => {
    if (e.type === 'battleOpen') at = { ours: sim.capitals[0].flight.position.clone(), theirs: sim.capitals[1].flight.position.clone(), heading: sim.capitals.map((c) => new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion)), aboard: sim.player.landing?.phase === 'aboard' };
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
  assert.ok(Math.abs(at.ours.distanceTo(start) - BATTLE_BESIDE) < 5, 'yours behind where you came in');
  assert.ok(Math.abs(at.theirs.distanceTo(at.ours) - BATTLE_APART) < 5, "the rival's far off");
  assert.ok(at.heading[0].angleTo(at.heading[1]) < 0.01, 'flank to flank');
  assert.equal(at.aboard, true, 'it opens in your bay');
});

/** Your capital's bay (by index) whose mouth faces the rival's capital most squarely. */
const facingBay = (ours, theirs) => {
  const toward = theirs.flight.position.clone().sub(ours.flight.position).normalize();
  const facing = (b) => new Vector3(...b.open).applyQuaternion(ours.flight.quaternion).dot(toward);
  return ours.plan.bays.reduce((best, b, i) => (facing(b) > facing(ours.plan.bays[best]) ? i : best), 0);
};

test(`the opening: you aboard your capital as it drops out of warp, then in its bay facing the rival for OPENING_BAY, then launched as landing launches you, unhurt until the launch's guard is over`, () => {
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    const sim = battleSector({ side, rival, mortal: true });
    const phases = [];
    let launch = null, bay = null;
    fly(sim, CAPITAL_ARRIVAL + OPENING_BAY + 1, (e) => {
      if (sim.opening && phases.at(-1) !== sim.opening.phase) phases.push(sim.opening.phase);
      if (sim.opening?.phase === 'warp') {
        const { ours, theirs } = capitalsOf(sim);
        bay ??= facingBay(ours, theirs);
        assert.equal(sim.player.landing?.phase, 'aboard', 'aboard as it jumps in');
        assert.equal(sim.player.landing.cap, ours);
        assert.equal(sim.player.landing.bay, ours.plan.bays[bay], 'in the bay that faces the rival');
      }
      if (e.type === 'launch') launch = { e, time: sim.time, guard: sim.player.guard, open: !doorShut(capitalsOf(sim).ours, bay), forward: new Vector3(0, 0, -1).applyQuaternion(sim.player.flight.quaternion) };
      if (e.type === 'landed') assert.fail('no landing said: the bay panel is not for the opening');
      return false;
    });
    const { ours, theirs } = capitalsOf(sim);
    assert.deepEqual(phases, ['warp', 'bay'], side);
    assert.ok(launch, 'launched');
    assert.equal(launch.e.forced, false);
    assert.ok(Math.abs(launch.time - (CAPITAL_ARRIVAL + OPENING_BAY)) < 0.05, `launched at ${launch.time.toFixed(2)} s: a few seconds`);
    assert.equal(launch.guard, LAUNCH_GUARD, "landing's launch, its guard and all");
    assert.ok(launch.open, `${side}: its bay's door open for the launch`);
    assert.ok(launch.forward.dot(theirs.flight.position.clone().sub(ours.flight.position).normalize()) > 0.7, 'out toward the rival');
    assert.equal(sim.opening, null);
    assert.equal(sim.player.landing, null);
    assert.equal(sim.player.dmg.hull, sim.player.dmg.hullMax, 'unhurt');
  }
});

test('the opening is skipped by fire, boost or a secondary: launched at once, your capital there', () => {
  for (const press of [{ fire: true }, { boost: true }, { secondary: true }]) {
    for (const after of [0.2, CAPITAL_ARRIVAL + 0.3]) { // as it drops out of warp, and in the bay
      const sim = battleSector();
      fly(sim, after);
      let launched = false;
      fly(sim, 2 * DT, (e) => { if (e.type === 'launch') launched = true; }, () => controls(sim, press));
      const { ours } = capitalsOf(sim);
      assert.ok(launched, `${JSON.stringify(press)} at ${after}`);
      assert.equal(sim.opening, null);
      assert.equal(ours.arrival, 0, 'your capital there as you launch');
      assert.equal(sim.player.guard > 0, true);
    }
  }
});

test('the skip is a press, not a hold, and the press only skips: a button held as the sector opens waits, and the skipping fire fires nothing', () => {
  const held = battleSector();
  fly(held, 1, () => false, () => controls(held, { fire: true }));
  assert.equal(held.opening?.phase, 'warp', 'a fire held from the warp in skips nothing');
  fly(held, DT);
  const sim = battleSector();
  fly(sim, 0.2);
  let shots = 0;
  fly(sim, DT, (e) => { if (e.type === 'shot' && e.owner === 'player' && !e.drone) shots++; }, () => controls(sim, { fire: true }));
  assert.equal(sim.opening, null, 'skipped');
  assert.equal(shots, 0, 'the skipping press fired nothing');
});

test("any way out of the bay ends the opening: the bay panel's own launch too", () => {
  const sim = battleSector();
  fly(sim, 0.2);
  assert.equal(sim.launch(), true);
  assert.equal(sim.opening, null);
  fly(sim, 2 * DT);
  assert.equal(sim.player.landing, null);
});

test("a capital jumping in carries you aboard: only one fallen (its bar down, its core exposed) throws you out", () => {
  const sim = battleSector();
  fly(sim, DT);
  const { ours } = capitalsOf(sim);
  assert.ok(ours.arrival > 0 && sim.player.landing, 'aboard while it jumps in');
  assert.equal(takesIn(ours, 'compact'), false, 'no one lands on a capital still jumping in');
  assert.equal(holdsAboard(ours, 'compact'), true);
  ours.core = { left: 20, foe: -1 }; // its bar down (see capitalfight.js)
  assert.equal(holdsAboard(ours, 'compact'), false);
});

test('a battle needs a side: an unaligned pilot has none', () => {
  assert.throws(() => battleSector({ side: null }), /side/);
});

test("an escort of larger ships jumps in beside each capital, of its side: yours its destroyer beside them, the rival's its destroyer in their place", () => {
  const sim = battleSector();
  fly(sim, 0.5);
  const { ours, theirs } = capitalsOf(sim);
  for (const cap of [ours, theirs]) {
    const escort = fleetOf(sim, cap);
    const larger = cap === ours ? BATTLE_ESCORT.flatMap((g) => Array(g.count).fill(g.role)) : [];
    assert.deepEqual(escort.map((e) => e.role).sort(), [`destroyer${cap.side}`, ...larger].sort());
    for (const e of escort) assert.equal(e.side, cap.side);
  }
  for (const e of fleetOf(sim, ours)) assert.equal(e.friendly, true, 'yours are your side');
  for (const e of fleetOf(sim, theirs)) assert.equal(e.friendly, false);
});

test(`both capitals send their fleets out in groups, ${GROUP_EVERY} s apart, each its job's ships, never more than ${FLEET_OUT} of a side out before the turning point`, () => {
  const sim = battleSector(), logs = new Map();
  fly(sim, 100, (ev) => {
    for (const cap of sim.capitals) {
      if (!logs.has(cap.id)) logs.set(cap.id, { side: cap.side, sent: [], left: new Map(), most: 0 });
      const log = logs.get(cap.id), out = fleetOf(sim, cap);
      log.most = Math.max(log.most, out.length);
      if (ev.type === 'groupAway' && ev.capital === cap.id) log.sent.push({ ...ev, at: sim.time });
      for (const e of out) if (e.task.kind !== 'escort' && !isDestroyer(e.role)) log.left.set(e.id, e);
    }
  });
  assert.equal(logs.size, 2);
  for (const { side, sent, left, most } of logs.values()) {
    assert.ok(most <= FLEET_OUT && most >= FLEET_OUT - 3, `${side}: ${most} out at most`);
    assert.ok(sent.length >= 4, `${side}: ${sent.length} groups`);
    for (let i = 1; i < sent.length; i++) assert.ok(sent[i].at - sent[i - 1].at >= GROUP_EVERY - 0.1, `${side}: ${sent[i].at - sent[i - 1].at} s between groups`);
    const flew = [...left.values()];
    for (const g of sent.slice(0, 3)) assert.deepEqual(flew.splice(0, g.count).map((e) => e.berth.job), Array(g.count).fill(g.job), side);
    assert.ok([...left.values()].some((e) => e.bomber), `${side}: its bombers fly`);
  }
});

test(`you break ${HUNT_PARTS} of the rival's parts and its next interceptors come for you, wherever you are; your own capital sends none after anyone`, () => {
  const sim = opened(), { ours, theirs } = capitalsOf(sim), sent = [];
  for (const p of theirs.parts.filter((x) => x.role === 'pdturret' || x.role === 'terracegun').slice(0, HUNT_PARTS)) breakPart(sim, p);
  fly(sim, 60, (ev) => {
    if (ev.type === 'groupAway' && ev.hunts) sent.push(ev);
    return sent.length > 0;
  });
  assert.deepEqual(sent.map((ev) => [ev.capital, ev.job]), [[theirs.id, 'interceptors']]);
  assert.equal(messageFor(sent[0], sim).news.text, 'INTERCEPTORS AFTER YOU');
  fly(sim, 4);
  const hunters = fleetOf(sim, theirs).filter((e) => e.task.kind === 'chase');
  assert.equal(hunters.length, 3);
  assert.ok(hunters.every((e) => e.ai.quarry === sim.player || e.task.on), 'on you, or on who hit it');
  assert.ok(!fleetOf(sim, ours).some((e) => e.task.kind === 'chase'));
});

test('a bay broken while its group is leaving takes the ones still in it, and the next group leaves from another', () => {
  const sim = opened({ side: 'hegemony', rival: 'compact' }), { theirs } = capitalsOf(sim), bays = new Set(theirs.parts.filter((p) => p.role === 'bay').map((p) => p.id));
  const total = () => { const { out, aboard } = sim.battleStatus().theirs; return out + aboard; };
  for (const p of theirs.parts.filter((x) => x.role === 'emitter')) breakPart(sim, p); // its rings' shields first
  let bay = null, first = false;
  fly(sim, 40, (ev) => {
    if (ev.type === 'scramble' && bays.has(ev.id)) bay = theirs.parts.find((p) => p.id === ev.id);
    else if (bay && ev.type === 'spawn') first = true;
    return first;
  });
  const before = total();
  const ev = breakPart(sim, bay), lost = ev.filter((e) => e.type === 'fightersLost');
  assert.equal(bay.alive, false);
  assert.equal(lost.length, 2, 'and its twin, each with its share of the reserve');
  assert.ok(lost[0].count > lost[1].count, 'the ships still in it');
  assert.equal(total(), before - lost[0].count - lost[1].count);
  let next = null;
  fly(sim, GROUP_EVERY * 2, (e) => { if (e.type === 'scramble' && bays.has(e.id)) next = e.id; return next !== null; });
  assert.ok(next !== null && next !== bay.id, 'the next, from another bay');
});

test('a swarm with nobody near the middle flies to its post there and leaves you alone', () => {
  const sim = opened({ side: 'hegemony', rival: 'compact' }), { ours, theirs } = capitalsOf(sim);
  const swarm = () => fleetOf(sim, theirs).filter((e) => e.task.kind === 'swarm'), gap = (e) => e.flight.position.distanceTo(e.post.position);
  const clear = () => { // none of yours out, and you behind your own capital
    for (const e of fleetOf(sim, ours)) e.alive = false;
    sim.player.flight.position.copy(ours.flight.position).addScaledVector(ours.flight.position.clone().sub(theirs.flight.position).normalize(), 300);
    sim.player.flight.velocity.set(0, 0, 0);
  };
  for (let i = 0; i < 1 / DT; i++) { clear(); fly(sim, DT); }
  fly(sim, 30, () => { clear(); return swarm().length === 4; });
  for (let i = 0; i < 3 / DT; i++) { clear(); fly(sim, DT); } // clear of its bay
  const out = swarm(), was = out.map(gap);
  assert.equal(out.length, 4);
  for (let i = 0; i < 4 / DT; i++) {
    clear();
    fly(sim, DT);
    for (const e of out) assert.equal(e.ai.quarry, null);
  }
  out.forEach((e, i) => assert.ok(gap(e) < was[i] - 100, `${gap(e).toFixed(0)} off its post, from ${was[i].toFixed(0)}`));
});

// Seeds. Half of all battles send no Aegis with a bombing run, and which do is chance (a cruiser 0.01 out of its place turns one into the
// other): of 24 seeds' pairs of battles 8 fell short of a minute, so it is asked of four pairs together, half a minute a battle as ever.
const ESCORTED = [4, 5, 6, 7];
test("over four minutes: an Aegis keeps its bombing run's frigate under its ward for a good part of the time, and repaired ships go out again on their own jobs", (t) => {
  let steps = 0, warded = 0;
  const again = new Set();
  for (const [side, rival, seed] of ESCORTED.flatMap((n) => [['compact', 'hegemony', n], ['hegemony', 'compact', n]])) {
    const sim = opened({ side, rival, seed });
    for (let i = 0; i < 240 / DT; i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      for (const e of sim.enemies) {
        const who = `${side} ${seed} ${e.id}`;
        if (e.berth?.repair === 0 && e.alive && !again.has(who)) {
          again.add(who);
          assert.equal(e.task.kind, e.berth.kind);
          assert.equal(e.dmg.hull, e.dmg.hullMax, 'whole');
        }
        if (e.role !== 'aegis' || !e.alive || !e.task?.charge?.alive) continue;
        steps++;
        if (e.task.charge.wardedBy === e.id) warded++;
      }
    }
  }
  t.diagnostic(`${((100 * warded) / steps).toFixed(0)}% of its ${(steps * DT).toFixed(0)} s with a charge`);
  assert.ok(again.size > 0, 'none went out again');
  assert.ok(steps > (60 * ESCORTED.length) / DT && warded / steps > 0.2, `${((100 * warded) / steps).toFixed(0)}% of ${(steps * DT).toFixed(0)} s`);
});

const TURNS = [1, 2, 3]; // seeds
const THINNED = 6; // a side's ships left out where there is to be room for more
test('a hull bar down to half is the turning point: more may be out, the Hegemony spends its last twelve once it has seen it, the Compact once it is behind, before any other group as room comes, an elite at the head of each', () => {
  for (const seed of TURNS) {
    const sim = opened({ seed }), { ours, theirs } = capitalsOf(sim), caps = [ours, theirs], bars = [1, 1], first = {}, heads = new Map(caps.map((c) => [c.id, []])), sent = new Map(caps.map((c) => [c.id, []]));
    let most = 0, room = false;
    const watch = (seconds) => fly(sim, seconds, (ev) => {
      caps.forEach((cap, i) => { cap.hullBar.hp = cap.hullBar.max * bars[i]; }); // held: what the guns do is another matter
      if (ev.type === 'reservesOut') first[ev.id] = sim.time;
      if (ev.type === 'groupAway') sent.get(ev.capital).push({ job: ev.job, last: ev.last, spent: ev.capital in first, heavy: fleetOf(sim, ev.capital === ours.id ? ours : theirs).filter((e) => e.bomber && !e.bought).length });
      if (ev.type === 'spawn' && !isDestroyer(ev.ship.role) && heads.has(ev.ship.carrier) && heads.get(ev.ship.carrier).length < sent.get(ev.ship.carrier).length) heads.get(ev.ship.carrier).push(Boolean(ev.ship.elite));
      for (const cap of caps) {
        const out = fleetOf(sim, cap);
        // How soon ships are lost, and so how soon there is room for a group, is the fight's: here it is made.
        if (room) for (const e of out.slice(0, Math.max(0, out.length - THINNED))) e.alive = false;
      }
      most = Math.max(most, fleetOf(sim, ours).length);
    });
    const said = `seed ${seed}`, last = (cap) => sent.get(cap.id).filter((g) => g.last);
    watch(20);
    assert.deepEqual(first, {}, `${said}: none before it`);
    const at = sim.time;
    bars[1] = 0.5;
    watch(60);
    assert.deepEqual(Object.keys(first), [String(theirs.id)], said);
    assert.ok(first[theirs.id] - at >= SEE_LATE - LOOK_EVERY, `${said}: ${first[theirs.id] - at} s after`);
    assert.ok(most > FLEET_OUT && most <= FLEET_OUT_MOST, `${said}: ${most} out`);
    bars[0] = 0.4;
    room = true;
    watch(SEE_LATE + FLEET_LAST.length * 1.25 * GROUP_EVERY);
    assert.ok(first[ours.id], `${said}: behind, the Compact spends its own`);
    assert.ok(most <= FLEET_OUT_MOST, `${said}: ${most} out`);
    for (const cap of caps) {
      assert.deepEqual(last(cap).map((g) => g.job).sort(), [...FLEET_LAST].sort(), `${said}: all of ${cap.side}'s last twelve go`);
      assert.deepEqual(heads.get(cap.id), sent.get(cap.id).slice(0, heads.get(cap.id).length).map((g) => g.last), `${said}: an elite at the head of each of those, and of no other`);
    }
    // …before any other group, save to keep two bombers out (see commander.js order).
    for (const cap of caps) {
      let left = FLEET_LAST.length;
      for (const g of sent.get(cap.id)) {
        assert.ok(g.last || !g.spent || left === 0 || g.heavy < BOMBERS_LEAST, `${said}: ${cap.side}'s ${g.job} went with ${left} of its last aboard and ${g.heavy} bombers out`);
        if (g.last) left--;
      }
    }
  }
});

test(`with ${LAST_BAYS} of its bays left a side spends its last twelve before the turning point, and may have ${FLEET_OUT_MOST} out for it; the other keeps to ${FLEET_OUT}`, () => {
  const sim = opened({ side: 'hegemony', rival: 'compact' }), { ours, theirs } = capitalsOf(sim), told = [], most = { [ours.id]: 0, [theirs.id]: 0 };
  for (const p of theirs.parts.filter((x) => x.role === 'emitter')) breakPart(sim, p); // its rings' shields first
  const bays = theirs.parts.filter((p) => p.role === 'bay');
  for (const p of bays) if (bays.filter((b) => b.alive).length > LAST_BAYS) breakPart(sim, p);
  assert.equal(bays.filter((b) => b.alive).length, LAST_BAYS);
  fly(sim, 130, (ev) => {
    for (const cap of [ours, theirs]) {
      cap.hullBar.hp = Math.max(cap.hullBar.hp, cap.hullBar.max * 0.9);
      for (const e of fleetOf(sim, cap)) e.dmg.hull = e.dmg.hullMax = 1e6; // none lost: each side fills the field to what it may
      most[cap.id] = Math.max(most[cap.id], fleetOf(sim, cap).length);
    }
    if (ev.type === 'reservesOut') told.push(ev.id);
  });
  assert.deepEqual(told, [theirs.id]);
  assert.ok(most[theirs.id] > FLEET_OUT && most[theirs.id] <= FLEET_OUT_MOST, `${most[theirs.id]} out`);
  assert.equal(most[ours.id], FLEET_OUT, `${most[ours.id]} out`);
});

test(`a side with its field full spends its last twelve as its bays go too, and has room for them`, () => {
  const sim = opened({ side: 'hegemony', rival: 'compact' }), { theirs } = capitalsOf(sim), told = [];
  const whole = (seconds) => {
    for (let i = 0; i < seconds / DT; i++) {
      for (const e of fleetOf(sim, theirs)) e.dmg.hull = e.dmg.hullMax = 1e6; // none lost, none home for repairs
      fly(sim, DT, (ev) => { if (ev.type === 'reservesOut') told.push(ev.id); });
    }
  };
  const stays = () => fleetOf(sim, theirs).filter((e) => !e.dock).length === FLEET_OUT;
  // How its losses fall, and so when a group's size fits the room left to the last place, is chance (a minute, or four, or never): here
  // none is lost but one whenever no group has fitted for a while.
  let most = 0, since = sim.time;
  for (let i = 0; i < 200 / DT && !stays(); i++) {
    whole(DT);
    const out = fleetOf(sim, theirs);
    if (out.length > most) [most, since] = [out.length, sim.time];
    else if (sim.time - since > 1.5 * GROUP_EVERY) {
      out[0].alive = false;
      [most, since] = [out.length - 1, sim.time];
    }
  }
  whole(1);
  assert.ok(stays(), 'its field full');
  for (const p of theirs.parts.filter((x) => x.role === 'emitter')) breakPart(sim, p);
  const bays = theirs.parts.filter((p) => p.role === 'bay');
  for (const p of bays) if (bays.filter((b) => b.alive).length > LAST_BAYS) breakPart(sim, p);
  whole(40);
  assert.deepEqual(told, [theirs.id]);
});

/** One shot of `source`'s (a fleet ship, or null for yours) of `damage` that meets `ship` this step; what `on` (it, unless named) lost of its hull and shield. */
function struck(sim, ship, source, damage, from = sim.player.id, on = ship) {
  const up = ship.mount?.up ?? new Vector3(0, 1, 0), pos = ship.flight.position.clone().addScaledVector(up, ship.radius + 4);
  const was = on.dmg.hull + on.dmg.shield;
  sim.projectiles.spawn({ pos, vel: up.clone().multiplyScalar(-400).add(ship.flight.velocity), damage, owner: source ? 'enemy' : 'player', life: 1, radius: 0.6, source: source?.id ?? from, side: source?.side ?? sim.ship.side });
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return was - on.dmg.hull - on.dmg.shield;
}

/** A battle with nobody's fleet about but what a test puts there: both capitals' guns hold their fire. */
function quiet(options) {
  const sim = opened(options);
  for (const e of sim.enemies) if (e.carrier || (e.mount && e.role !== 'bay')) e.stun = Infinity;
  return sim;
}

test("a fleet ship's fire does FLEET_FIRE times as much to a ship of the other fleet, and what it did to anyone else", () => {
  const sim = quiet({ destroyers: false }), { ours, theirs } = capitalsOf(sim); // (the rival's destroyer would come in its frigate's place)
  const mine = fleetOf(sim, ours).find((e) => e.role === 'frigate'), foe = fleetOf(sim, theirs).find((e) => e.role === 'frigate');
  const other = sim.spawnEnemy('frigate', foe.flight.position.clone().add(new Vector3(0, 200, 0)), undefined, foe.look, { side: theirs.side });
  other.stun = Infinity;
  const plain = struck(sim, other, mine, 2), fleet = struck(sim, foe, mine, 2);
  assert.ok(plain > 0);
  assert.ok(Math.abs(fleet - FLEET_FIRE * plain) < 0.05, `${fleet} against ${plain}`);
});

test("a battle capital's parts take YOUR_FIRE of your damage", () => {
  const took = (battle) => {
    const sim = quiet(), { theirs } = capitalsOf(sim), gun = theirs.parts.find((p) => p.role === 'emitter' || (p.role === 'pdturret' && !behindDoor(p)));
    theirs.battle = battle; // off: a part as a raid's
    return struck(sim, gun, null, 8);
  };
  const [half, all] = [took(true), took(false)];
  assert.ok(all > 0);
  assert.ok(Math.abs(half - YOUR_FIRE * all) < 0.05, `${half} against ${all}`);
  const drone = (battle) => { // the Shepherd's pack's bolts are yours too
    const sim = quiet(), { theirs } = capitalsOf(sim), gun = theirs.parts.find((p) => p.role === 'emitter' || (p.role === 'pdturret' && !behindDoor(p)));
    theirs.battle = battle;
    return struck(sim, gun, null, 8, PACK_SOURCE);
  };
  assert.ok(Math.abs(drone(true) - half) < 0.05 && Math.abs(drone(false) - all) < 0.05, 'a drone bolt as yours');
});

test("a bomber you shoot from close by turns on you, then goes back to its part; its capital's foe's guns turn nobody", () => {
  const sim = quiet(), { ours, theirs } = capitalsOf(sim);
  for (const c of sim.cruisers.splice(0)) for (const p of c.parts) c.alive = p.alive = false; // a breaker goes for these first (see cruiser.test.js)
  let bomber = null;
  fly(sim, 30, () => (bomber = fleetOf(sim, theirs).find((e) => e.bomber && !e.arrival)) !== undefined);
  fly(sim, DT);
  for (const p of ours.parts) p.stun = Infinity;
  const goal = bomber.ai.quarry;
  assert.equal(goal.mount.host, ours);
  struck(sim, bomber, ours.parts.find((p) => p.role === 'pdturret'), 0.5);
  sim.step(DT, controls(sim));
  assert.equal(bomber.ai.quarry, goal, 'a turret turns nobody');
  const beside = () => sim.player.flight.position.copy(bomber.flight.position).add(new Vector3(0, 120, 0));
  beside();
  struck(sim, bomber, null, 0.5);
  sim.step(DT, controls(sim));
  assert.equal(bomber.ai.quarry, sim.player);
  fly(sim, TURN_TIME, () => { beside(); return false; });
  assert.equal(bomber.ai.quarry.mount?.host, ours, 'back on its run');
  beside();
  struck(sim, bomber, null, 0.5);
  sim.step(DT, controls(sim));
  assert.equal(bomber.ai.quarry.mount?.host, ours, `deaf for ${DEAF_TIME} s`);
});

/** One overwhelming shot of `source`'s (a ship) at part `part`, from just off it along its mount's normal. */
function bombed(sim, part, source) {
  const up = part.mount.up, from = part.flight.position.clone().addScaledVector(up, part.radius + 4);
  sim.projectiles.spawn({ pos: from, vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  sim.step(DT, controls(sim));
  sim.drainEvents();
}

for (const [side, what, closed, closes] of [
  ['hegemony', "a Meridian's guns under a ring: its emitter", (p) => p.role === 'pdturret' && shielded(p), 'emitter'],
  ['compact', "a Bastion's bay behind its door: its battery", (p) => p.role === 'bay' && behindDoor(p), 'terracegun'],
]) {
  test(`fire on what is closed lands on what closes it, and on nothing else: ${what}`, () => {
    const sim = quiet({ side, rival: side === 'compact' ? 'hegemony' : 'compact' }), { theirs } = capitalsOf(sim), part = theirs.parts.find(closed), keeper = keeperOf(part);
    assert.equal(keeper.role, closes);
    const left = (p) => p.dmg.hull + p.dmg.shield, before = left(part), others = theirs.parts.filter((p) => p !== keeper).map(left);
    const direct = struck(sim, keeper, null, 8), worn = struck(sim, part, null, 8, undefined, keeper);
    assert.ok(worn > 0 && Math.abs(worn - direct) < 0.05, `${worn} against ${direct}`);
    assert.equal(left(part), before, 'itself unhurt');
    assert.deepEqual(theirs.parts.filter((p) => p !== keeper).map(left), others);
    breakPart(sim, keeper);
    assert.notEqual(keeperOf(part), keeper, 'gone, the next takes it');
    assert.equal(keeperOf(theirs.parts.find(open)), null, 'nothing keeps an open one');
  });
}

test('the hit that breaks the last emitter of a ring stops there: what it kept closed takes none of it, and the shot reads as one that did harm', () => {
  const sim = quiet({ side: 'hegemony', rival: 'compact' }), { theirs } = capitalsOf(sim), part = theirs.parts.find((p) => p.role === 'pdturret' && shielded(p));
  const ring = theirs.parts.filter((p) => p.role === 'emitter' && p.mount.shields === part.mount.section), last = keeperOf(part);
  for (const p of ring) if (p !== last) breakPart(sim, p);
  Object.assign(last.dmg, { shield: 0, hull: 1 });
  last.dmg.regenTimer = Infinity;
  const up = part.mount.up, whole = part.dmg.hull + part.dmg.shield;
  sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(up, part.radius + 4), vel: up.clone().multiplyScalar(-400).add(part.flight.velocity), damage: 50, owner: 'player', life: 1, radius: 0.6, source: sim.player.id, side: sim.ship.side });
  sim.step(DT, controls(sim));
  assert.equal(last.alive, false, 'the emitter is gone');
  assert.equal(part.dmg.hull + part.dmg.shield, whole, 'the gun is whole');
  assert.ok(open(part), 'and open now');
  const hits = sim.drainEvents().filter((e) => e.type === 'hit' && e.targetId === part.id);
  assert.deepEqual(hits.map((e) => [e.shield, e.effect]), [[true, null]]);
});

test('a shot that goes on through what it hits meets a closed part once, though it broke what kept it closed', () => {
  for (const spare of [0, 1]) {
    const sim = quiet({ side: 'hegemony', rival: 'compact' }), { theirs } = capitalsOf(sim), part = theirs.parts.find((p) => p.role === 'pdturret' && shielded(p)), up = part.mount.up;
    const ring = theirs.parts.filter((p) => p.role === 'emitter' && p.mount.shields === part.mount.section), first = keeperOf(part), kept = ring.filter((p) => p !== first).slice(0, spare);
    for (const p of ring) if (p !== first && !kept.includes(p)) breakPart(sim, p);
    Object.assign(first.dmg, { shield: 0, hull: 1, regenTimer: Infinity });
    const left = () => [part, ...kept].map((p) => p.dmg.hull + p.dmg.shield), whole = left();
    sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(up, part.radius + 4), vel: up.clone().multiplyScalar(-400).add(part.flight.velocity), damage: 50, owner: 'player', life: 1, radius: 0.6, pierce: 3, source: sim.player.id, side: sim.ship.side });
    fly(sim, 5 * DT);
    assert.equal(first.alive, false);
    assert.deepEqual(left(), whole, `${spare} more emitters`);
  }
});

test('one blast over a battery and the bays it keeps shut hurts the battery once', () => {
  const took = (shut) => {
    const sim = quiet({ side: 'compact', rank: 3, loadout: mergeLoadout({ abilities: { compact: { id: 'arcburst', level: 1 } } }) }), { theirs } = capitalsOf(sim), battery = theirs.parts.find((p) => p.role === 'terracegun');
    sim.invincible = true;
    Object.assign(battery.dmg, { shield: 0, hull: 1e5, hullMax: 1e5, regenTimer: Infinity });
    if (!shut) for (const d of theirs.doors) Object.assign(d, { swing: 1, hold: 9 });
    assert.equal(theirs.parts.some((p) => p.role === 'bay' && behindDoor(p)), shut);
    sim.player.flight.position.copy(battery.flight.position).addScaledVector(battery.mount.up, 40);
    sim.step(DT, controls(sim, { ability: true }));
    return 1e5 - battery.dmg.hull;
  };
  const [shut, wide] = [took(true), took(false)];
  assert.ok(wide > 0 && Math.abs(shut - wide) < 0.05, `${shut} against ${wide}`);
});

test("a capital's parts in a battle are broken by bombers and by you, by nothing else", () => {
  const sim = opened();
  const { ours, theirs } = capitalsOf(sim);
  let turret = theirs.parts.find((p) => p.role === 'pdturret');
  for (const e of theirs.parts.filter((p) => p.role === 'emitter')) breakPart(sim, e); // your own fire breaks them
  assert.ok(theirs.parts.filter((p) => p.role === 'emitter').every((p) => !p.alive), 'you break its parts');
  const shoot = (source) => bombed(sim, turret, source);
  const fighter = fleetOf(sim, ours).find((e) => !e.bomber) ?? sim.spawnEnemy('dart', new Vector3(0, 0, 400), undefined, undefined, { side: 'compact' });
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
  const sim = arrived();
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
    fly(sim, 60, () => fleetOf(sim, ours).some((e) => e.task.kind !== 'escort' && e.role === 'frigate'));
    return { escort, launched: fleetOf(sim, ours).filter((e) => e.task.kind !== 'escort') };
  };
  const plain = at(0), marshal = at(10), gm = rankPerks(10);
  const hull = (ships, role, lead) => ships.find((e) => e.role === role && (lead === undefined || e.berth.lead === lead)).dmg.hullMax;
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} against ${b}`);
  near(hull(marshal.escort.ours, 'gunboat'), hull(plain.escort.ours, 'gunboat') * TIER_HULL.regular, 'the escort a tier up');
  near(hull(marshal.escort.ours, 'frigate'), hull(plain.escort.ours, 'frigate') * TIER_HULL.regular, 'the escort, no bomber hull');
  near(hull(marshal.launched, 'frigate', true), hull(plain.launched, 'frigate', true) * TIER_HULL.regular * gm.bomberHull * LEADER_HULL, "a round's bomber leading it");
  assert.equal(hull(marshal.escort.theirs, 'destroyerhegemony'), hull(plain.escort.theirs, 'destroyerhegemony'), "the rival's as ever");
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
  const sim = arrived();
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

test("a capital whose bar is down launches no more and takes none in: its fighters making for a bay turn back to the fight", () => {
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
  assert.equal(docked, 0, 'none docks');
  assert.ok(fleetOf(sim, theirs).every((e) => !e.dock), 'none making for a bay');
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
      shootFinisher(sim, theirs);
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

test("the battle is lost as your capital's bar reaches zero: a warp hole opens, the sector not cleared (see battlefall.test.js)", () => {
  const sim = opened();
  const { ours } = capitalsOf(sim);
  fly(sim, 20);
  ours.hullBar.hp = 1;
  let over = null;
  fly(sim, 60, (e) => {
    if (e.type === 'battleOver') over = e;
    return sim.gate !== null;
  });
  assert.equal(over?.won, false);
  assert.equal(sim.gate?.hole, true);
  assert.equal(sim.cleared, false);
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

test('a fighter making for a bay that has missed its mouth lines up again, as your wing does', () => {
  const sim = opened();
  const { theirs } = capitalsOf(sim);
  fly(sim, 20);
  const [e] = fleetOf(sim, theirs).filter((f) => !f.arrival && !isDestroyer(f.role));
  e.dmg.hull = 0.1 * e.dmg.hullMax;
  fly(sim, 1);
  assert.ok(e.dock, 'making for a bay');
  const slot = theirs.plan.bays[e.dock.bay.part.mount.bay];
  const way = slot.open.findIndex((v) => v !== 0), across = (way + 1) % 3;
  const beside = slot.center.slice();
  beside[across] += slot.half[across] + e.radius + 4;
  e.flight.position.copy(hullPoint(theirs, new Vector3(...beside), new Vector3()));
  e.dock.phase = 'in';
  fly(sim, DT);
  assert.equal(e.dock.phase, 'approach');
});

test('a mate turned back from a bay before ever keeping station flies on', () => {
  const sim = opened({ squadron: matesAt('compact', 'regular', 2, 3) });
  fly(sim, 5);
  const w = sim.wing.find((x) => x.mate && !x.arrival);
  Object.assign(w.mind, { spot: null, think: 5 }); // it has only ever fought
  w.dmg.hull = 0.1 * w.dmg.hullMax;
  fly(sim, DT);
  assert.ok(w.dock, 'making for a bay');
  w.dock = null; // no bay left to take it (see world.js stepHome)
  w.dmg.hull = w.dmg.hullMax;
  assert.doesNotThrow(() => fly(sim, 1));
});
