// A raid's two finishers (the capital raid design, §4; sim/finisher.js): the run past its shells and the forge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { breakPart, raidSector, typed, watch } from './capitalkit.js';
import { DT, controls } from './simkit.js';
import { hullGap, hullPoint, toLocal } from '../src/sim/boss.js';
import { capitalPay, FINISH_SHARE } from '../src/sim/bosspay.js';
import {
  BLAST_TAIL, COLUMN, COLUMNS, FLASH_DAMAGE, FLASH_DEEP, FLASH_EVERY, FORGE_REACH, JUMP_PER_ENGINE, JUMP_TIME, LANE_END, RUN_TIME,
  columnAt, columnState, finisherMounts, lanePoint,
} from '../src/sim/finisher.js';
import { messageFor } from '../src/ui/messages.js';
import { raidGoal, raidSteps } from '../src/ui/hud.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { targetable } from '../src/sim/ai.js';
import { closedBy } from '../src/sim/targeting.js';

/** A raid crippled and its finisher open, the ship unhurt and parked well off it; with the events of the steps it took. */
function open(holder, seed = 3) {
  const sim = raidSector(seed, 8, holder);
  const events = [];
  const keep = (e) => { events.push(e); };
  watch(sim, 6, keep);
  sim.skipWave();
  for (let i = 0; i < 6 && !sim.finisher; i++) watch(sim, DT, keep);
  assert.ok(sim.finisher, 'no finisher');
  const cap = sim.finisher.cap;
  park(sim, cap, [700, 300, 0]);
  return { sim, cap, events, fin: sim.finisher };
}

/** Hold the player still at `at` in the capital's frame. */
function park(sim, cap, at) {
  const f = sim.player.flight;
  hullPoint(cap, new Vector3(...at), f.position);
  f.velocity.set(0, 0, 0);
}

/** Step `seconds` with the player held at `at`, collecting every event. */
function hold(sim, cap, at, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    park(sim, cap, at);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A place on the lane, `dz` past the first shell's coupling. */
const slotAt = (cap, dz) => lanePoint(cap.plan, cap.plan.shells[0].coupling.pos[2] + dz, new Vector3()).toArray();

const bay = (events, type) => typed(events, type).length;

test('the win and its pay land at the cripple, then the finisher opens and the gate waits', () => {
  for (const holder of ['compact', 'hegemony']) {
    const { sim, events, fin, cap } = open(holder);
    assert.equal(bay(events, 'sectorClear'), 1);
    assert.equal(bay(events, 'finisherOpen'), 1);
    assert.equal(bay(events, 'gateOpen'), 0);
    assert.equal(fin.kind, holder === 'compact' ? 'shells' : 'forge');
    assert.equal(fin.parts.length, holder === 'compact' ? 3 : 1);
    assert.ok(Math.abs(fin.jump - JUMP_TIME[cap.design]) < 1, `${fin.jump}`);
    assert.ok(cap.alive);
  }
});

test('missed, it jumps away with its parts, the gate opens, and nothing paid is lost', () => {
  for (const holder of ['compact', 'hegemony']) {
    const { sim, cap, fin } = open(holder);
    const score = sim.score, parts = fin.parts, left = fin.jump;
    const before = hold(sim, cap, [700, 300, 0], left - 1);
    assert.equal(bay(before, 'capitalJumpOut'), 0);
    const after = hold(sim, cap, [700, 300, 0], 2);
    assert.equal(bay(after, 'capitalJumpOut'), 1);
    assert.equal(bay(after, 'gateOpen'), 1);
    assert.equal(cap.alive, false);
    assert.ok(!sim.capitals.includes(cap));
    assert.ok(parts.every((p) => !p.alive));
    assert.ok(!sim.enemies.some((e) => e.alive && e.mount));
    assert.equal(sim.score, score);
  }
});

test('each engine of its broken holds the jump back', () => {
  const { sim, cap, fin } = open('compact');
  const engine = cap.parts.find((p) => p.alive && p.role === 'engine');
  assert.ok(engine, 'an engine');
  const before = fin.jump;
  breakPart(sim, engine);
  assert.ok(Math.abs(fin.jump - (before + JUMP_PER_ENGINE)) < 2 * DT, `${before} → ${fin.jump}`);
});

test('the run past its shells: three couplings break it up from the far end, for a quarter more, then the gate', () => {
  const { sim, cap, fin } = open('compact');
  const score = sim.score, events = [];
  for (const [i, part] of fin.parts.entries()) {
    park(sim, cap, [230, 0, 300]);
    events.push(...breakPart(sim, part));
    events.push(...hold(sim, cap, [230, 0, 300], 2 * DT));
    if (i < 2) assert.equal(fin.broken.filter(Boolean).length, i + 1);
  }
  assert.equal(bay(events, 'shellTorn'), 3);
  assert.equal(bay(events, 'capitalFinished'), 1);
  const [done] = typed(events, 'capitalFinished');
  assert.equal(done.pay, Math.round(10 * capitalPay(8) * FINISH_SHARE));
  assert.ok(sim.score - score >= done.pay);
  const { blasts } = cap.breakup;
  assert.ok(blasts[0].local.z < 0, 'from the bow, you being aft');
  assert.ok(blasts.at(-1).local.z < 300 - BLAST_TAIL / 2, 'short of you');
  assert.equal(bay(events, 'gateOpen'), 0);
  const after = hold(sim, cap, [900, 0, 300], 8);
  assert.equal(bay(after, 'capitalBreak'), 1);
  assert.equal(bay(after, 'gateOpen'), 1);
  assert.ok(!sim.enemies.some((e) => e.alive && e.mount), 'nothing left mounted');
});

test('a torn shell takes its turrets and solids, and leaves the others where they were', () => {
  const { sim, cap, fin } = open('compact');
  const solids = cap.hull.solids.length;
  breakPart(sim, fin.parts[0]);
  hold(sim, cap, [700, 300, 0], 2 * DT);
  assert.ok(cap.hull.solids.length < solids);
  assert.equal(sim.capitalWrecks.length >= 1, true);
  const at = finisherMounts('meridian');
  for (const i of [1, 2]) assert.ok(toLocal(cap, fin.parts[i].flight.position, new Vector3()).distanceTo(new Vector3(...at[i].pos)) < 12);
});

test('a missed coupling or a run too long relights the couplings still standing', () => {
  for (const how of ['miss', 'clock']) {
    const { sim, cap, fin } = open('compact');
    breakPart(sim, fin.parts[1], 5);
    assert.ok(fin.parts[1].dmg.hull < fin.parts[1].dmg.hullMax);
    hold(sim, cap, [230, 0, 0], 2 * DT);
    assert.ok(fin.run !== null, 'the clock runs from the first hit');
    let events;
    if (how === 'clock') events = hold(sim, cap, [230, 0, 0], RUN_TIME + 1);
    else {
      events = hold(sim, cap, slotAt(cap, -25), 2 * DT);
      events.push(...hold(sim, cap, slotAt(cap, 25), 2 * DT));
    }
    assert.equal(bay(events, 'relight'), 1, how);
    assert.equal(fin.run, null);
    assert.ok(fin.parts.every((p) => p.alive && p.dmg.hull === p.dmg.hullMax));
  }
});

test('the shells flash in turn, hurting only a ship in the slot under one', () => {
  const { sim, cap, fin } = open('compact');
  sim.invincible = false;
  const inside = slotAt(cap, 0);
  const outside = hold(sim, cap, [700, 300, 0], FLASH_EVERY * 3 + 0.1);
  assert.deepEqual(typed(outside, 'shellFlash').map((e) => e.shell), [0, 1, 2]);
  const hp = () => sim.player.dmg.hull + sim.player.dmg.shield;
  sim.player.dmg.shield = 1000;
  const before = hp();
  hold(sim, cap, inside, FLASH_EVERY - 0.2);
  hold(sim, cap, inside, 0.4);
  assert.ok(Math.abs(before - hp() - FLASH_DAMAGE * sim.difficulty.damage) < 1, `${before - hp()}`);
});

test('a flash and a column of flame meet as much of you as a shot does', () => {
  const taken = (holder, at, size, seconds) => {
    const { sim, cap } = open(holder), p = sim.player;
    sim.invincible = false;
    p.hitRadius = size;
    p.dmg.shield = 1000;
    const before = p.dmg.hull + p.dmg.shield;
    hold(sim, cap, at(cap, p.radius), seconds);
    return before - p.dmg.hull - p.dmg.shield > 1;
  };
  const beside = (cap, r) => slotAt(cap, FLASH_DEEP + r / 2), [x, z] = COLUMNS[0], near = (cap, r) => [x - COLUMN.radius - r / 2, 60, z];
  for (const [holder, at, seconds] of [['compact', beside, FLASH_EVERY * 3], ['hegemony', near, 12]]) {
    assert.equal(taken(holder, at, null, seconds), true, `${holder}'s, at its own radius`);
    assert.equal(taken(holder, at, 0.1, seconds), false, `${holder}'s, a smaller target`);
  }
});

test('the lane is 20 or more from every solid, and turns no harder than a ship can at cruise', () => {
  const { sim, cap } = open('compact');
  let least = Infinity, sharpest = 0, last = null;
  const p = new Vector3(), world = new Vector3();
  for (let z = -LANE_END; z <= LANE_END; z += 2) {
    lanePoint(cap.plan, z, p);
    least = Math.min(least, hullGap(cap, hullPoint(cap, p, world)));
    const heading = lanePoint(cap.plan, z + 1, new Vector3()).sub(lanePoint(cap.plan, z - 1, new Vector3()));
    const length = heading.length();
    heading.normalize();
    if (last) sharpest = Math.max(sharpest, heading.angleTo(last) / length);
    last = heading;
  }
  assert.ok(least >= 20, `${least}`); // the shells' lips and their fellows' stand this near it: the design asked 16
  assert.ok(sharpest * 80 <= 1.4, `${(sharpest * 80).toFixed(2)} rad/s at 80 units/s`);
});

test('the forge turns away fire from beyond its reach, and breaks the ship up from near', () => {
  const { sim, cap, fin } = open('hegemony');
  const [forge] = fin.parts, full = forge.dmg.hull;
  park(sim, cap, [0, 44 + FORGE_REACH + 60, 0]);
  breakPart(sim, forge);
  assert.equal(forge.dmg.hull, full);
  assert.ok(forge.alive);
  park(sim, cap, [0, 140, 0]);
  const events = breakPart(sim, forge);
  events.push(...hold(sim, cap, [0, 140, 0], 2 * DT));
  assert.equal(bay(events, 'capitalFinished'), 1);
  const after = hold(sim, cap, [900, 200, 0], 8);
  assert.equal(bay(after, 'gateOpen'), 1);
});

test("the forge's columns rise in turn and burn a ship in one", () => {
  assert.equal(columnState(0, 0.5), 'glow');
  assert.equal(columnState(0, COLUMN.glow + 0.5), 'fire');
  assert.equal(columnState(0, COLUMN.period - 0.5), null);
  assert.equal(columnState(4, 0.5), null);
  const [x, z] = COLUMNS[0];
  assert.equal(columnAt(new Vector3(x, 60, z), 3), 0);
  assert.equal(columnAt(new Vector3(x + 40, 60, z + 40), 3), -1);
  const { sim, cap } = open('hegemony');
  sim.invincible = false;
  sim.player.dmg.shield = 1000;
  hold(sim, cap, [x, 100, z], COLUMN.period);
  const taken = 1000 - sim.player.dmg.shield, all = COLUMN.damage * COLUMN.fire * sim.difficulty.damage;
  assert.ok(taken > all * 0.7 && taken <= all * 1.05, `${taken} of ${all}`);
});

test('the same seed flies the same finisher', () => {
  const run = () => {
    const { sim, cap, fin } = open('compact', 11);
    breakPart(sim, fin.parts[0]);
    const events = hold(sim, cap, [230, 0, 300], 6);
    return JSON.stringify([sim.score, events.map((e) => e.type), sim.capitalWrecks.map((w) => w.flight.position.toArray())]);
  };
  assert.equal(run(), run());
});

test("the finisher says itself as a turning point at its opening, and its endings as news", () => {
  const { sim, events } = open('compact');
  const cards = events.filter((e) => ['sectorClear', 'finisherOpen'].includes(e.type)).map((e) => messageFor(e, sim).turn?.head);
  assert.ok(cards.includes('SHELLS OVERLOAD'), cards.join());
  const other = open('hegemony');
  assert.equal(messageFor(typed(other.events, 'finisherOpen')[0], other.sim).turn.head, 'FORGE OPEN');
  for (const type of ['relight', 'capitalFinished', 'capitalJumpOut']) {
    assert.equal(messageFor({ type, design: 'meridian', pay: 100 }, sim).turn, undefined, type);
  }
});

const boltAt = (sim, part, owner, source) => {
  const up = part.mount.up.clone();
  sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(up, part.radius + 4), vel: up.multiplyScalar(-400), damage: 10, owner, source, life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
};

test("the forge's heat is judged from whoever fired, not from you", () => {
  const { sim, cap, fin } = open('hegemony');
  const [forge] = fin.parts, full = forge.dmg.hull;
  park(sim, cap, [0, 140, 0]); // you near it
  boltAt(sim, forge, 'wing', 999999); // nobody there to have fired it
  assert.equal(forge.dmg.hull, full);
});

test('die during the break-up and nothing is left mounted', () => {
  for (const holder of ['compact', 'hegemony']) {
    const { sim, cap, fin } = open(holder);
    fin.finish();
    sim.player.dmg.dead = true;
    sim.player.alive = false;
    watch(sim, 8);
    assert.equal(cap.alive, false, holder);
    assert.ok(!sim.enemies.some((e) => e.alive && e.mount), holder);
  }
});

test('finished at once by the debug skip, no coupling or forge stays marked', () => {
  const { sim, fin } = open('compact');
  sim.skipWave();
  assert.ok(fin.parts.every((p) => !p.alive));
});

test('its events are listed', () => {
  for (const type of ['finisherOpen', 'shellTorn', 'shellFlash', 'relight', 'capitalFinished', 'capitalJumpOut']) assert.ok(EVENT_TYPES.includes(type), type);
});

test('the goal line counts the shells and the line under it the jump; then it breaks up', () => {
  const { sim, fin } = open('compact');
  assert.equal(raidGoal(sim.raidStatus()), 'THE SHELL RUN · FOLLOW THE LIGHT · 0 OF 3');
  assert.match(raidSteps(sim.raidStatus())[0].text, /^IT JUMPS IN 1:\d\d$/);
  fin.finish();
  assert.equal(raidGoal(sim.raidStatus()), 'MERIDIAN CARRIER BREAKING UP');
});

test('the bracket takes a coupling and the forge, and says so when the forge is too far to be hurt', () => {
  for (const holder of ['compact', 'hegemony']) {
    const { sim, fin } = open(holder);
    assert.ok(targetable(fin.parts[0]) && closedBy(sim, fin.parts[0]) === null, holder);
  }
  const { sim, cap, fin } = open('hegemony');
  const aimFrom = (height) => {
    for (let i = 0; i < 90; i++) {
      park(sim, cap, [0, height, 0]);
      const aimDir = fin.parts[0].flight.position.clone().sub(sim.player.flight.position).normalize();
      sim.step(DT, { ...controls(sim), aimDir });
      sim.drainEvents();
    }
    return [sim.player.target?.role, sim.player.why];
  };
  assert.deepEqual(aimFrom(44 + FORGE_REACH + 60), ['forge', 'far']);
  assert.deepEqual(aimFrom(140), ['forge', null]);
});
