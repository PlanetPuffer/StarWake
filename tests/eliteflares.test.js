// Elites answering the player's missiles: an elite's flares, thrown as a missile closes, and a kit EMP's answering pulse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { ACE_THROWS, ELITE_THROWS, createSim } from '../src/sim/world.js';
import { forwardOf } from '../src/sim/flight.js';
import { DT, arena, controls, landed } from './simkit.js';

/** A `role` elite (an ace with `ace`) `ahead` of the player, armed with `module` and `secondaries`, kept still by `hold()`. */
function elite(sim, role, ahead, { module = 'flares', secondaries = [], ace = false } = {}) {
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3());
  const e = sim.spawnEnemy(role, p.position.clone().addScaledVector(fwd, ahead));
  if (ace) e.ace = 'VEX';
  else e.elite = true;
  sim.armKit(e, { primary: null, secondaries, module, shield: null, level: ace ? 3 : 1 });
  const at = e.flight.position.clone();
  const hold = () => {
    e.flight.position.copy(at);
    e.flight.velocity.set(0, 0, 0);
    sim.player.flight.velocity.set(0, 0, 0);
  };
  return { e, hold };
}

/** One of the player's seeker missiles, `gap` short of `e`, homing on it. */
function missileAt(sim, e, gap) {
  const st = statsFor('seeker', 1);
  const to = e.flight.position, dir = sim.player.flight.position.clone().sub(to).normalize();
  const pos = to.clone().addScaledVector(dir, gap);
  return sim.ordnance.spawn({
    kind: 'missile', pos, vel: dir.clone().negate().multiplyScalar(st.speed), damage: st.damage, life: st.life,
    turnRate: st.turnRate, speed: st.speed, target: e, targetId: e.id, owner: 'player', damageKind: 'explosive',
    breachFactor: 0, breachTime: 0,
  });
}

/** Step `seconds` (calling `hold` each step, with `extra` controls); the events, each stamped `at` (s). */
function stamped(sim, seconds, hold = () => {}, extra = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    sim.step(DT, controls(sim, extra));
    for (const ev of sim.drainEvents()) events.push({ ...ev, at: (i + 1) * DT });
  }
  return events;
}
const throwsOf = (events, e) => events.filter((ev) => ev.type === 'flares' && ev.id === e.id);
const enemyFlares = (sim) => { let n = 0; sim.flares.forEachAlive((fl) => { if (fl.owner === 'enemy') n++; }); return n; };

test('a flare elite throws as your missile closes, and its flares fly out and meet the missile: the elite is unhurt', () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400);
  const hull = e.dmg.hull + e.dmg.shield;
  assert.equal(throwsOf(stamped(sim, 2, hold), e).length, 0, 'it threw with no missile coming');
  const m = missileAt(sim, e, 300);
  let met = false;
  const events = stamped(sim, 6, () => {
    hold();
    sim.flares.forEachAlive((fl) => { if (fl.owner === 'enemy' && fl.target === m) met = true; });
  });
  assert.ok(met, 'no flare of its went for the missile');
  const thrown = throwsOf(events, e);
  assert.equal(thrown.length, 1, 'no throw');
  assert.equal(thrown[0].owner, 'enemy');
  assert.equal(thrown[0].count, 3);
  const st = statsFor('seeker', 1);
  assert.ok(thrown[0].at > (300 - 1.6 * st.speed) / st.speed, `it threw too soon: at ${thrown[0].at}`);
  assert.equal(e.dmg.hull + e.dmg.shield, hull, 'the missile hit it');
  assert.equal(sim.ordnance.countKind('missile'), 0, 'the missile is still flying');
  assert.equal(e.kit.module.throws, ELITE_THROWS - 1);
});

test('an elite facing your missile, or side-on to it, still meets it and is unhurt', () => {
  for (const turn of [0, Math.PI / 2]) {
    const sim = arena();
    const { e, hold } = elite(sim, 'frigate', 400);
    const facing = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(e.flight.position, sim.player.flight.position, new Vector3(0, 1, 0)))
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn));
    const keep = () => { hold(); e.flight.quaternion.copy(facing); };
    keep();
    const hull = e.dmg.hull + e.dmg.shield;
    missileAt(sim, e, 300);
    const events = stamped(sim, 4, keep);
    assert.equal(throwsOf(events, e).length, 1, 'no throw');
    assert.equal(e.dmg.hull + e.dmg.shield, hull, `turned ${turn.toFixed(2)}: the missile hit it`);
    assert.equal(sim.ordnance.countKind('missile', 'player'), 0, 'your missile is still flying'); // the frigate's own salvo may be
  }
});

test("a stunned elite's flares stop coming out: your EMP ends its press", () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400);
  missileAt(sim, e, 150);
  for (let i = 0; i < 1 / DT && enemyFlares(sim) === 0; i++) stamped(sim, DT, hold);
  assert.equal(enemyFlares(sim), 1, 'the first flare did not come out alone');
  e.stun = 2;
  stamped(sim, 0.5, hold);
  assert.ok(enemyFlares(sim) <= 1, 'a stunned elite kept throwing');
});

test("an elite's flare strikes a wingman when you are out of its reach", () => {
  const sim = arena();
  const [w] = landed(sim.callWing());
  const { e, hold } = elite(sim, 'frigate', 2000, { module: 'repair' });
  w.flight.position.copy(e.flight.position).add(new Vector3(0, 60, 0));
  const fl = sim.flares.spawn({ pos: e.flight.position.clone(), vel: new Vector3(), life: 5, owner: 'enemy', from: e, speed: 160, accel: 240, turnRate: 4, seek: 250 });
  stamped(sim, DT, hold);
  assert.equal(fl.target, w, 'it did not go for the wingman');
});

test('an ace carries ACE_THROWS; each throw spends one, at least the gap apart, until none is left', () => {
  assert.deepEqual([ELITE_THROWS, ACE_THROWS], [2, 3]);
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400, { ace: true });
  assert.equal(e.kit.module.throws, ACE_THROWS);
  e.dmg.hull = e.dmg.hullMax = 1e6; // the missiles past its throws hit it
  const at = [];
  for (let i = 0; i < 9; i++) {
    missileAt(sim, e, 200);
    for (const ev of throwsOf(stamped(sim, 3, hold), e)) at.push(ev.at + i * 3);
  }
  assert.equal(at.length, ACE_THROWS, `throws at ${at}`);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 8 - 1e-9, `throws ${at[i - 1]} and ${at[i]} too close`);
  assert.equal(e.kit.module.throws, 0);
});

test('a stunned elite throws nothing; a dead one throws nothing', () => {
  const sim = arena();
  const a = elite(sim, 'frigate', 400);
  a.e.stun = 10;
  missileAt(sim, a.e, 150);
  assert.equal(throwsOf(stamped(sim, 0.6, a.hold), a.e).length, 0, 'a stunned elite threw');
  const b = elite(sim, 'frigate', -400);
  missileAt(sim, b.e, 150);
  stamped(sim, 0.2, b.hold); // its reaction under way
  b.e.alive = false;
  assert.equal(throwsOf(stamped(sim, 0.6, b.hold), b.e).length, 0, 'a dead elite threw');
});

test("an enemy bolt flies through an elite's flare", () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400);
  const at = e.flight.position.clone().add(new Vector3(0, 600, 0));
  const flare = sim.flares.spawn({ pos: at, vel: new Vector3(), life: 5, owner: 'enemy', from: e });
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 0, -20)), vel: new Vector3(0, 0, 300), damage: 1, owner: 'enemy', life: 0.3, radius: 0.6 });
  stamped(sim, 0.1, hold);
  assert.ok(flare.alive, 'an enemy bolt soaked an enemy flare');
});

test("a dead elite's flares stop coming out", () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400);
  missileAt(sim, e, 150);
  for (let i = 0; i < 1 / DT && enemyFlares(sim) === 0; i++) stamped(sim, DT, hold);
  assert.equal(enemyFlares(sim), 1, 'the first flare did not come out alone');
  e.alive = false;
  stamped(sim, 0.5, hold);
  assert.ok(enemyFlares(sim) <= 1, 'a dead elite kept throwing');
});

test("with nothing of yours coming, an elite's flare strikes you, but never while you are cloaked", () => {
  const strike = (cloak) => {
    const sim = arena(cloak ? { moduleSlots: 1, modules: [{ id: 'cloak', level: 1 }, null] } : {});
    const { e, hold } = elite(sim, 'frigate', 150, { module: 'repair' });
    if (cloak) {
      stamped(sim, DT, hold);
      stamped(sim, DT, hold, { modules: [true] });
    }
    const fl = sim.flares.spawn({ pos: e.flight.position.clone(), vel: new Vector3(), life: 5, owner: 'enemy', from: e, speed: 160, accel: 240, turnRate: 4, seek: 250 });
    stamped(sim, DT, hold);
    return { sim, fl };
  };
  const seen = strike(false);
  assert.equal(seen.fl.target, seen.sim.player, 'it did not go for you');
  assert.equal(seen.fl.threat, false);
  const cloaked = strike(true);
  assert.ok(cloaked.sim.player.cloaked, 'not cloaked: the test proves nothing');
  assert.equal(cloaked.fl.target, null, 'it sought you through your cloak');
});

test("an elite's flare never strikes you in a sandstorm, and does once you are out of it", () => {
  const sim = createSim({ seed: 1, surface: { biome: 'desert' } });
  sim.invincible = true;
  const at = sim.player.flight.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 120;
  sim.player.flight.position.copy(at);
  const { e, hold } = elite(sim, 'frigate', 150, { module: 'repair' });
  const storm = sim.hazards.storms[0];
  for (const o of sim.hazards.storms) Object.assign(o, { x: at.x + 3000, z: at.z + 3000, vx: 0, vz: 0 });
  Object.assign(storm, { x: at.x, z: at.z, radius: 60 }); // over the player, not the elite
  const keep = () => {
    hold();
    sim.player.flight.position.copy(at);
  };
  const fl = sim.flares.spawn({ pos: e.flight.position.clone(), vel: new Vector3(), life: 5, owner: 'enemy', from: e, speed: 160, accel: 240, turnRate: 4, seek: 250 });
  stamped(sim, DT, keep);
  assert.ok(sim.player.stormed && !sim.player.cloaked, 'not stormed, or cloaked: the test proves nothing');
  assert.equal(fl.target, null, 'it sought you in the storm');
  storm.x += 3000;
  stamped(sim, DT, keep);
  assert.equal(fl.target, sim.player, 'out of the storm, it did not go for you: the test proves nothing');
});

test("an elite's flare that strikes you hurts you a modest share, scaled by the sector's damage", () => {
  const sim = arena();
  sim.invincible = false;
  const { e, hold } = elite(sim, 'frigate', 120, { module: 'repair' });
  const before = sim.player.dmg.hull + sim.player.dmg.shield;
  sim.flares.spawn({ pos: e.flight.position.clone(), vel: new Vector3(), life: 5, owner: 'enemy', from: e, speed: 160, accel: 240, turnRate: 4, seek: 250 });
  const events = stamped(sim, 2, hold);
  assert.ok(events.some((ev) => ev.type === 'flareOut' && ev.soaked), 'it never struck');
  const lost = before - sim.player.dmg.hull - sim.player.dmg.shield;
  assert.ok(Math.abs(lost - statsFor('flares', 1).damage * sim.difficulty.damage) < 1e-9, `lost ${lost}`);
});

test("your EMP douses an elite's flares in its reach", () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }, null, null] });
  const { e, hold } = elite(sim, 'frigate', 120);
  missileAt(sim, e, 100);
  stamped(sim, 0.5, hold);
  assert.ok(enemyFlares(sim) > 0, 'no flares thrown');
  const events = stamped(sim, DT, hold, { secondary: true });
  assert.ok(events.some((ev) => ev.type === 'emp' && ev.owner === 'player'), 'no EMP');
  assert.equal(enemyFlares(sim), 0, 'the flares burn on');
});

test("a full flare pool refuses an elite's throw, never the room your own throw needs", () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400);
  const room = sim.flares.max - 12;
  for (let i = 0; i < room - 2; i++) sim.flares.spawn({ pos: new Vector3(0, 9000, 0), vel: new Vector3(), life: 60, owner: 'player' });
  missileAt(sim, e, 150);
  assert.equal(throwsOf(stamped(sim, 0.6, hold), e).length, 0, 'it threw into the reserve');
  assert.equal(e.kit.module.throws, ELITE_THROWS, 'a refused throw spent one');
});

test("an EMP elite answers your missile closing on it with a pulse at once, while you are outside its reach", () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'shielder', 400, { module: 'repair', secondaries: ['emp'] });
  const radius = e.kit.secondaries[0].stats.radius;
  const shield = sim.player.dmg.shield;
  missileAt(sim, e, radius + 60);
  const events = stamped(sim, 1, hold);
  const pulse = events.find((ev) => ev.type === 'emp' && ev.owner === 'enemy');
  assert.ok(pulse, 'no answering pulse');
  assert.ok(pulse.at < 1, 'it waited on a wind-up');
  assert.equal(events.filter((ev) => ev.type === 'empWind').length, 0, 'it wound up');
  assert.equal(sim.ordnance.countKind('missile'), 0, 'the missile flies on');
  assert.equal(sim.player.dmg.shield, shield, 'it reached you');
  assert.equal(e.kit.secondaries[0].charges, 0);
  assert.ok(sim.kitGap > 0, 'an answer takes its turn too');
});

test('with you inside its reach, an EMP elite fires only after its wind-up, missile or not', () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'shielder', 60, { module: 'repair', secondaries: ['emp'] });
  missileAt(sim, e, 40);
  const events = stamped(sim, 0.4, hold);
  assert.equal(events.filter((ev) => ev.type === 'emp' && ev.owner === 'enemy').length, 0, 'it pulsed with no wind-up');
});

test('your own flares never meet your missile', () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400, { module: 'repair' });
  const mine = missileAt(sim, e, 300);
  const fl = sim.flares.spawn({ pos: mine.pos.clone().addScaledVector(mine.vel.clone().normalize(), 10), vel: new Vector3(), life: 10, owner: 'player', from: sim.player });
  stamped(sim, 0.2, hold);
  assert.ok(mine.active && fl.alive, 'your flare met your missile');
  assert.equal(mine.target, e);
});

test("an elite's flares never meet its own side's missile", () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400, { module: 'repair' });
  const theirs = sim.ordnance.spawn({
    kind: 'missile', pos: e.flight.position.clone(), vel: new Vector3(0, 0, 0), damage: 1, life: 6, turnRate: 2.5, speed: 140,
    target: sim.player, targetId: sim.player.id, owner: 'enemy', damageKind: 'explosive', breachFactor: 0, breachTime: 0,
  });
  const fl = sim.flares.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(), life: 10, owner: 'enemy', from: e });
  stamped(sim, 0.3, hold);
  assert.notEqual(fl.target, theirs, "an elite's flare went for its own side's missile");
  assert.ok(theirs.active, "an elite's flare met its own side's missile");
  assert.equal(theirs.target, sim.player);
});

test("an elite's reaction starts over when the missile closing on it is gone", () => {
  const sim = arena();
  const { e, hold } = elite(sim, 'frigate', 400);
  const m = missileAt(sim, e, 150);
  stamped(sim, 0.2, hold); // most of its reaction
  sim.ordnance.kill(m);
  stamped(sim, DT, hold);
  missileAt(sim, e, 150);
  const events = stamped(sim, 0.6, hold);
  const thrown = throwsOf(events, e);
  assert.equal(thrown.length, 1);
  assert.ok(thrown[0].at >= 0.3 - 1e-9, `it threw ${thrown[0].at} s in, on the old reaction`);
});

test('at the reserve an elite may still throw, one slot past it may not; your biggest throw always fits after', () => {
  const fill = (n) => {
    const sim = arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 5 }, null] });
    const { e, hold } = elite(sim, 'frigate', 400);
    for (let i = 0; i < n; i++) sim.flares.spawn({ pos: new Vector3(0, 9000, 0), vel: new Vector3(), life: 60, owner: 'enemy' });
    missileAt(sim, e, 150);
    return { sim, threw: throwsOf(stamped(sim, 0.6, hold), e).length };
  };
  const room = fill(0).sim.flares.max - statsFor('flares', 5).count - 3; // the most it may stand on and still throw 3
  assert.equal(fill(room).threw, 1, 'refused at the reserve');
  assert.equal(fill(room + 1).threw, 0, 'it threw into the reserve');
  const { sim } = fill(room);
  const yours = stamped(sim, DT, () => {}, { modules: [true, false] }).filter((ev) => ev.type === 'flares' && ev.owner === 'player');
  assert.equal(yours[0]?.count, statsFor('flares', 5).count, 'your throw did not fit');
});

test("an elite's module events are known event types", async () => {
  const { EVENT_TYPES } = await import('../src/sim/world.js');
  for (const type of ['kitModule', 'flares', 'flareOut', 'emp']) assert.ok(EVENT_TYPES.includes(type), type);
});
