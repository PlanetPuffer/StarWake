// The Ovarch's acid (docs/superpowers/specs/2026-12-24-four-bosses-design.md §6): arrangements of globs, each marked
// where it will burst, and three jets; what draws them, when, and at whom. Its bands are tests/ovarchfight.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { CLING, LOB_PUFF } from '../src/sim/cloud.js';
import { ACID_FIRST, ACID_TELL, GLOB, JETS, MOST_GLOBS, mawLit, openIn, takes } from '../src/sim/ovarchfight.js';
import { CLOUD_DPS } from '../src/sim/world.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, shoot } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);

/** An ovarch 290 ahead of a still player who cannot be hurt, only its acid running, in `phase`. */
function acidArena({ phase = 1, seed = 5, d = 290 } = {}) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -d), 'ovarch'));
  sim.invincible = true;
  boss.phase = phase;
  Object.assign(boss.ai, { brood: Infinity, clutch: Infinity, burst: Infinity });
  return { sim, boss };
}

/** `seconds` of the sim, its events with their times; `each` is called after every step. */
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) events.push({ ...e, t: sim.time });
    each();
  }
  return events;
}

const globsOf = (sim, boss) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'glob' && o.source === boss.id) out.push(o); });
  return out;
};

/** Makes it spit `name` next, and runs until it has all left. Returns the events. */
function spit(sim, boss, name) {
  Object.assign(boss.ai, { next: 0.1, pick: name, volley: null });
  return run(sim, 0.1 + takes(name) + 2 * DT);
}

test('its shapes open by phase, and take as long to leave as their shots', () => {
  assert.deepEqual(openIn(1), ['single', 'fan', 'string']);
  assert.deepEqual(openIn(2), ['single', 'fan', 'string', 'ring', 'jets']);
  assert.deepEqual(openIn(3), ['single', 'fan', 'string', 'ring', 'curtain', 'jets']);
  assert.equal(takes('fan'), 0);
  assert.ok(Math.abs(takes('string') - 1.1) < 1e-9);
  assert.ok(Math.abs(takes('jets') - 2.3) < 1e-9);
});

test('one every 5, 1.8 and 1.4 s by phase, the first ACID_FIRST in, its maw lit first, never the same shape twice running', () => {
  assert.deepEqual(BOSS_PHASES.ovarch.map((p) => p.acid), [5, 1.8, 1.4]);
  for (const phase of [1, 2, 3]) {
    const { sim, boss } = acidArena({ phase });
    let lit = null;
    const events = run(sim, 20, () => { if (lit === null && mawLit(boss)) lit = sim.time; }).filter((e) => e.type === 'acidVolley' || e.type === 'acidJets');
    assert.ok(Math.abs(events[0].t - ACID_FIRST) < 0.1, `the first at ${events[0].t}`);
    assert.ok(Math.abs(events[0].t - lit - ACID_TELL) < 0.05, `lit ${events[0].t - lit} s first`);
    const every = BOSS_PHASES.ovarch[phase - 1].acid;
    events.slice(1).forEach((e, i) => {
      assert.notEqual(e.name, events[i].name, `phase ${phase}: ${e.name} twice`);
      const gap = e.t - events[i].t;
      assert.ok(gap > every - 0.05 && gap < Math.max(every, takes(events[i].name) + ACID_TELL) + 0.05, `phase ${phase}: ${gap} s after ${events[i].name}`);
    });
    assert.ok(events.length >= 20 / (every + 0.6) - 1, `phase ${phase}: ${events.length}`);
    assert.ok(events.every((e) => openIn(phase).includes(e.name)));
  }
});

test('each shape sends its globs, each marked where it will burst, and bursts there', () => {
  for (const [name, count] of [['single', 1], ['fan', 5], ['string', 6], ['ring', 8], ['curtain', 8]]) {
    const { sim, boss } = acidArena({ phase: 3 });
    sim.player.flight.position.set(0, -200, 0); // below, so no glob meets it on the way
    const marks = ofType(spit(sim, boss, name), 'acidMark');
    assert.equal(marks.length, count, name);
    const at = new Map();
    for (const m of marks) assert.equal(m.radius, GLOB.blast);
    for (const m of marks) at.set(m.glob, m.pos.clone());
    const burst = [];
    run(sim, 4, () => { for (const [o, pos] of at) if (!o.active) { burst.push(o.pos.distanceTo(pos)); at.delete(o); } });
    assert.equal(burst.length, count, `${name}: all burst`);
    for (const miss of burst) assert.ok(miss < GLOB.fuse + 4, `${name}: ${miss} from its mark`);
  }
});

test('a lone glob leaves seven small puffs, a glob of a shape one, and it drains by the damage scale', () => {
  for (const [name, puffs, size] of [['single', 7, LOB_PUFF], ['fan', 5, GLOB.puff]]) {
    const { sim, boss } = acidArena();
    sim.player.flight.position.set(0, -400, 0);
    spit(sim, boss, name);
    assert.ok(globsOf(sim, boss).every((o) => o.damage === GLOB.damage * sim.difficulty.damage));
    boss.ai.next = Infinity;
    let most = 0;
    run(sim, 4, () => { most = Math.max(most, sim.cloud.activeCount); });
    const laid = [];
    sim.cloud.forEachActive((p) => laid.push(p.radius));
    assert.equal(most, puffs, name);
    assert.ok(laid.every((r) => r === size), `${name}: ${laid}`);
  }
  assert.ok(CLING.time > 0);
});

test('the jets are three violet lines from its maw, 0.4 s apart, that follow you, hold, then burn once', () => {
  const { sim, boss } = acidArena({ phase: 2 });
  sim.invincible = false;
  const dmg = sim.player.dmg;
  dmg.hull = dmg.hullMax = 10000;
  dmg.shield = dmg.shieldMax = 0;
  const born = new Map();
  Object.assign(boss.ai, { next: 0.1, pick: 'jets' });
  run(sim, 0.1 + takes('jets') + 0.2, () => { for (const l of sim.lines) if (!born.has(l)) born.set(l, sim.time); if (born.size) boss.ai.next = Infinity; });
  const times = [...born.values()];
  assert.equal(times.length, JETS.count);
  assert.ok(Math.abs(times[1] - times[0] - JETS.apart) < 0.03 && Math.abs(times[2] - times[1] - JETS.apart) < 0.03, `${times}`);
  assert.ok(Math.abs(10000 - dmg.hull - 3 * JETS.line.damage * sim.difficulty.damage) < 1, `a still pilot takes all three: ${10000 - dmg.hull}`);
});

test('no more than MOST_GLOBS of its own fly, nor 64 puffs lie, over six seeds in its last phase', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { sim, boss } = acidArena({ phase: 3, seed, d: 600 });
    let globs = 0, puffs = 0;
    run(sim, 30, () => { globs = Math.max(globs, globsOf(sim, boss).length); puffs = Math.max(puffs, sim.cloud.activeCount); });
    assert.ok(globs <= MOST_GLOBS, `seed ${seed}: ${globs}`);
    assert.ok(puffs < sim.cloud.max, `seed ${seed}: ${puffs} puffs`);
  }
});

test('a player past its reach, or cloaked, gets no glob: its clock holds a tell off', () => {
  const { sim, boss } = acidArena({ d: 900 });
  assert.equal(ofType(run(sim, 5), 'acidVolley').length, 0, 'out of reach');
  sim.player.flight.position.copy(boss.flight.position).add(new Vector3(0, 0, 290));
  sim.player.cloaked = true;
  assert.equal(ofType(run(sim, 3, () => { sim.player.cloaked = true; }), 'acidVolley').length, 0, 'cloaked');
  assert.ok(boss.ai.next <= ACID_TELL);
});

test('a stun holds its acid', () => {
  const { sim, boss } = acidArena();
  boss.stun = 5;
  assert.equal(ofType(run(sim, 4), 'acidVolley').length, 0);
});

test('a glob shot down is gone, so its mark has nothing to show', async () => {
  const { sim, boss } = acidArena();
  sim.player.flight.position.set(0, -200, 0);
  const [mark] = ofType(spit(sim, boss, 'single'), 'acidMark');
  sim.ordnance.spawn({ kind: 'flak', pos: mark.glob.pos.clone(), vel: new Vector3(), life: DT / 2, blast: 20, damage: 5, owner: 'player' });
  run(sim, 4 * DT);
  assert.ok(!mark.glob.active || mark.glob.serial !== mark.serial);
});

test('the first shape says to read the rings, in the comms', async () => {
  const { sim, boss } = acidArena();
  const [first, second] = ofType(run(sim, 8), 'acidVolley');
  assert.ok(boss.ai.called);
  assert.equal(first.first, true);
  assert.equal(second.first, undefined);
});

/** An ovarch with one wingman 290 ahead of its maw, you `away` from it, only its acid running. */
function mated(away) {
  const sim = bossSim({ boss: 'ovarch', number: 8, wing: 3, mates: 3, seed: 1 });
  const boss = landed(sim.boss);
  sim.step(DT, controls(sim));
  sim.wing.splice(1);
  sim.invincible = true;
  Object.assign(boss.ai, { brood: Infinity, clutch: Infinity, burst: Infinity });
  const w = sim.wing[0];
  const keep = () => {
    w.flight.position.set(0, 0, -290).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
    sim.player.flight.position.copy(boss.flight.position).add(new Vector3(0, away, 0));
    for (const s of [w.flight, sim.player.flight]) s.velocity.set(0, 0, 0);
    w.dmg.hull = w.dmg.hullMax; // kept alive, to be spat at again
  };
  keep();
  return { sim, boss, w, keep };
}
const shots = (events) => events.filter((e) => e.type === 'acidVolley' || e.type === 'acidJets');

test('with you out of its reach and your wing before it, it goes on spitting at them', () => {
  const { sim, boss, keep } = mated(900);
  boss.phase = 3;
  assert.ok(shots(run(sim, 60, keep)).length >= 6);
});

test('a wingman it is lit for lost, its acid goes on', () => {
  const { sim, boss, w, keep } = mated(290);
  let lost = null;
  const events = run(sim, 60, () => {
    keep();
    if (lost === null && boss.ai.lit && Object.values(boss.ai.marks ?? {}).some((m) => m.on === w)) { sim.wing.splice(0, 1); lost = sim.time; }
  });
  assert.ok(lost !== null, 'it was lit for the wingman');
  assert.ok(shots(events).filter((e) => e.t > lost).length >= (60 - lost) / 6, 'and spat on');
});

test('its acid lying about hurts a wingman in it', () => {
  const { sim, boss, w, keep } = mated(900);
  boss.ai.next = Infinity;
  const health = () => w.dmg.hull + w.dmg.shield;
  run(sim, 2 * DT, keep);
  const had = health();
  sim.cloud.lay(w.flight.position, 18, 5);
  for (let i = 0; i < 60; i++) {
    w.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
  }
  assert.ok(health() < had);
});

test('acid clings for 3 s once you are out of it, burning on at a third of the rate, and your shield does not start refilling while it does', () => {
  assert.deepEqual([CLING.time, CLING.share], [3, 1 / 3]);
  const { sim, boss } = acidArena();
  boss.ai.next = Infinity;
  sim.invincible = false;
  const p = sim.player, rate = CLOUD_DPS * sim.difficulty.damage;
  Object.assign(p.dmg, { shieldMax: 1000, shield: 500 });
  sim.cloud.lay(p.flight.position, LOB_PUFF);
  sim.step(DT, controls(sim));
  assert.ok(Math.abs(500 - p.dmg.shield - rate * DT) < 1e-9, 'in it, its rate');
  assert.equal(sim.drainEvents().filter((e) => e.type === 'playerHit').length, 0, 'no hit: acid');
  sim.cloud.clear();
  let clung = 0, at = 0;
  for (let i = 1; i <= 8 / DT; i++) {
    p.flight.position.set(0, 0, 900);
    const was = p.dmg.shield;
    sim.step(DT, controls(sim));
    if (p.dmg.shield < was) { clung++; assert.ok(Math.abs(was - p.dmg.shield - (rate * DT) / 3) < 1e-9, 'a third of it'); }
    if (p.dmg.shield > was && at === 0) at = i * DT;
  }
  assert.ok(Math.abs(clung * DT - CLING.time) < 2 * DT, `clung for ${(clung * DT).toFixed(2)} s`);
  assert.ok(Math.abs(at - CLING.time - p.dmg.regenDelay) < 3 * DT, `the refill began ${at.toFixed(2)} s after leaving it`);
});

test("a shed's fresh skin takes the acid off you, and the boss's end does", () => {
  const { sim, boss } = acidArena(), p = sim.player;
  boss.ai.next = Infinity;
  p.acid = CLING.time;
  p.ability = { id: 'shed', active: 0 };
  sim.step(DT, controls(sim));
  assert.ok(p.acid > 0);
  p.ability.active = 1;
  sim.step(DT, controls(sim));
  assert.equal(p.acid, 0);
  Object.assign(p, { acid: CLING.time, ability: null });
  for (const e of [...boss.parts, boss]) e.dmg.hull = 0.001;
  shoot(sim, boss.flight.position.clone().add(new Vector3(0, 200, 0)), boss.flight.position, { damage: 1000 });
  for (let i = 0; i < 60 && boss.alive; i++) sim.step(DT, controls(sim));
  assert.equal(boss.alive, false);
  assert.equal(p.acid, 0);
});
