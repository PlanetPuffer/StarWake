// The last duel in open dark (src/sim/starwakefight.js): how it flies, changes its guns, boosts and answers you, and its
// wake; a rule a test. How it goes over many fights is measured by tests/tools/starwakefight.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { PRIMARY_IDS, SECONDARY_IDS } from '../src/sim/arsenal.js';
import { forwardOf } from '../src/sim/flight.js';
import { SHIPS } from '../src/sim/progress.js';
import { ANSWERS, GAP, createAnswers, stepAnswers } from '../src/sim/starwakeanswers.js';
import { BACK, KEEPS, REASONS, createDrive, stepDrive } from '../src/sim/starwakeboost.js';
import { CHANGE, HULL } from '../src/sim/starwakefight.js';
import { MAIN, REACHES, SECOND, createHabits, noteHabits, shown, takeNext } from '../src/sim/starwakeguns.js';
import { DT, controls } from './simkit.js';
import { starwakeFight, starwakeSim } from './starwakekit.js';

/** `sim` flown `seconds` on by `make(sim)`'s controls (still, looking at it), every event it gave; `until` stops it. */
function flown(sim, seconds, make = null, until = null) {
  const events = [], to = new Vector3();
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const { foe } = sim.starwake, p = sim.player;
    sim.step(DT, make ? make(sim) : controls(sim, { aimDir: to.copy(foe.flight.position).sub(p.flight.position).normalize().clone(), throttle: 0.4 }));
    for (const ev of sim.drainEvents()) events.push({ ...ev, t: sim.time });
    if (until?.(events.at(-1), sim)) break;
  }
  return events;
}
const safe = (of) => { const sim = starwakeSim(of); sim.invincible = true; return sim; };
/** It `ahead` of you, its nose `away` from you or on you, at rest beside its own mind's plans. */
function put(sim, ahead, away = true) {
  const { foe } = sim.starwake, f = sim.player.flight;
  foe.flight.position.copy(forwardOf(f.quaternion, new Vector3())).multiplyScalar(ahead).add(f.position);
  foe.flight.quaternion.copy(f.quaternion);
  if (!away) foe.flight.quaternion.multiply(foe.flight.quaternion.clone().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
  foe.flight.velocity.copy(forwardOf(foe.flight.quaternion, new Vector3())).multiplyScalar(60);
  return foe;
}

test('the sector is empty but for the two of you, and it has its own size, hull and speeds', () => {
  const sim = starwakeSim(), { foe } = sim.starwake;
  assert.equal(sim.asteroids.length, 0);
  assert.equal(sim.wing.length, 0);
  assert.deepEqual(sim.enemies, [foe]);
  assert.equal(foe.hitRadius, 4.5);
  assert.deepEqual([foe.dmg.hullMax, foe.dmg.shieldMax], [HULL, 0]);
  assert.ok(Math.abs(foe.params.maxSpeed - 60 * SHIPS.starwake.speed) < 1e-9 && Math.abs(foe.params.boostSpeed - 207) < 1e-9);
  const said = flown(sim, 3).filter((e) => e.type === 'callout').map((e) => e.text);
  assert.equal(said[0], 'Hold still.');
});

test('every gun of yours has its row, and none comes twice until all have', () => {
  assert.deepEqual(Object.keys(MAIN).sort(), [...PRIMARY_IDS].sort());
  assert.deepEqual(Object.keys(SECOND).sort(), [...SECONDARY_IDS].sort());
  for (const { main, second } of Object.values(REACHES)) for (const id of [...main, ...second]) assert.ok(id in MAIN || id in SECOND, id);
  for (const [slot, ids] of [['main', PRIMARY_IDS], ['second', SECONDARY_IDS]]) {
    const rng = createRng(3), left = [...ids], got = [];
    for (let i = 0; i < 27; i++) got.push(takeNext(left, ['close'], slot, rng, got.at(-1)));
    for (let k = 0; k < 27; k += 9) assert.equal(new Set(got.slice(k, k + 9)).size, 9);
    got.forEach((id, i) => assert.notEqual(id, got[i - 1]));
    assert.ok(REACHES.close[slot].includes(got[0]));
  }
});

test('it reads how you flew', () => {
  const seen = (d, tail, turn) => { const h = createHabits(); for (let i = 0; i < 600; i++) noteHabits(h, d, tail, turn, DT); return shown(h, []); };
  assert.equal(seen(500, false, 0.4)[0], 'far');
  assert.ok(seen(80, false, 0.4).includes('close') && seen(200, true, 0.4).includes('tail'));
  assert.deepEqual([seen(200, false, 0), seen(200, false, 1.4)], [['straight'], ['turning']]);
});

test('its guns change some every 15 s: bare half a second, and a full second before the new ones fire', () => {
  const sim = safe(), events = flown(sim, 70), at = (type) => events.filter((e) => e.type === type);
  const arms = at('starwakeArm'), bares = at('starwakeBare');
  assert.ok(arms.length >= 5);
  for (let i = 1; i < arms.length; i++) {
    assert.ok(Math.abs(arms[i].t - bares[i - 1].t - CHANGE.bare) < 0.05);
    const gap = arms[i].t - arms[i - 1].t;
    assert.ok(gap > 12 && gap < 18.5, `${gap}`);
    assert.ok(!events.some((e) => (e.type === 'shot' && e.owner === 'enemy' || e.type === 'missile' && e.owner === 'enemy') && e.t > bares[i - 1].t && e.t < arms[i].t + CHANGE.fresh - DT), 'it fires only then');
    assert.ok(events.some((e) => e.type === 'callout' && e.t === arms[i].t && e.text.includes(' · ')), 'and the comms name them');
  }
});

test('its shot does the harm its table says, by your own gun', () => {
  const sim = safe({ seed: 2 });
  const harms = new Set();
  flown(sim, 140, null, () => { sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && !b.bounced) harms.add(`${sim.starwake.gun.main}:${b.damage.toFixed(2)}`); }); return false; });
  for (const id of ['pulse', 'scatter', 'rail', 'needlegun', 'arccaster', 'massdriver']) if ([...harms].some((h) => h.startsWith(`${id}:`))) assert.ok(harms.has(`${id}:${MAIN[id].harm.toFixed(2)}`), `${id}: ${[...harms]}`);
  assert.ok(harms.size >= 5);
});

test('its boost: only for a reason, a third kept for getting away, and once spent none till half is back', () => {
  const s = createDrive();
  for (let i = 0; i < 600; i++) assert.equal(stepDrive(s, null, 1, DT), false, 'a full store is no reason');
  assert.equal(stepDrive(s, 'chase', 1, DT), true);
  for (let i = 0; i < 60; i++) stepDrive(s, 'chase', 0.6, DT);
  assert.equal(stepDrive(s, 'chase', KEEPS - 0.01, DT), false, 'it keeps a third');
  assert.equal(stepDrive(s, 'danger', KEEPS - 0.01, DT), true, 'but to get away');
  assert.equal(stepDrive(s, 'danger', 0.01, DT), false);
  assert.ok(s.spent);
  assert.equal(stepDrive(s, 'danger', BACK - 0.01, DT), false, 'spent, it flies without');
  assert.equal(stepDrive(s, 'danger', BACK, DT), true);
});

test('it boosts after you when you run, away when you sit on its tail and hit, and out of a falling shell', () => {
  const whys = (sim, seconds, make) => new Set(flown(sim, seconds, make).filter((e) => e.type === 'starwakeBoost' && e.on).map((e) => e.why));
  assert.ok(whys(safe(), 12, (sim) => controls(sim, { aimDir: forwardOf(sim.player.flight.quaternion, new Vector3()).clone(), throttle: 1, boost: true })).has('chase'));
  const tail = safe();
  flown(tail, 3);
  const foe = put(tail, 110);
  foe.hurtAt = tail.time;
  assert.ok(whys(tail, 0.2).has('tail'));
  const shell = safe();
  flown(shell, 3);
  const g = put(shell, 200, false);
  shell.ordnance.spawn({ kind: 'shell', pos: g.flight.position.clone().add(new Vector3(0, 100, 0)), vel: new Vector3(0, -100, 0), damage: 100, blast: 60, life: 1, owner: 'player', damageKind: 'explosive', source: shell.player.id });
  assert.ok(whys(shell, 0.2).has('danger'));
  assert.deepEqual(Object.keys(REASONS), ['danger', 'tail', 'chase', 'round', 'front']);
});

test('its answers share a gap, and each waits out its own', () => {
  const s = createAnswers(), it = { lost: () => 1, volley: () => true, hunted: () => true, cloak: () => true, blink: () => true, flares: () => true }, got = [];
  for (let i = 0; i < 60 * 60; i++) { const id = stepAnswers(s, it, 0.5, false, DT); if (id) got.push([id, i * DT]); }
  got.forEach(([, t], i) => i && assert.ok(t - got[i - 1][1] >= GAP - 2 * DT));
  for (const { id, after } of ANSWERS) { const at = got.filter(([x]) => x === id).map(([, t]) => t); at.forEach((t, i) => i && assert.ok(t - at[i - 1] >= after - 2 * DT)); assert.ok(at.length > 0, id); }
  assert.equal(stepAnswers(createAnswers(), { ...it, volley: () => false, hunted: () => false }, 0.9, false, DT), null, 'no cloak while its hull is whole');
});

test('it blinks aside from a volley about to land, throws flares at a missile, and cloaks badly hurt, its wake going on', () => {
  const volley = (sim, foe) => { const from = foe.flight.position.clone().add(new Vector3(0, 60, 0)); for (let i = 0; i < 4; i++) sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0).add(foe.flight.velocity), damage: 13, owner: 'player', life: 1, radius: 0.5, source: sim.player.id }); };
  const a = safe(); flown(a, 3);
  const foe = put(a, 200, false); volley(a, foe);
  const blinked = flown(a, 0.1).find((e) => e.type === 'blink');
  assert.ok(blinked && blinked.from.distanceTo(blinked.to) > 60);
  const b = safe(); flown(b, 3);
  const prey = put(b, 200, false);
  b.ordnance.spawn({ kind: 'missile', pos: b.player.flight.position.clone(), vel: new Vector3(0, 0, -140), damage: 60, life: 6, turnRate: 3, speed: 140, target: prey, targetId: prey.id, owner: 'player', damageKind: 'explosive', source: b.player.id });
  assert.ok(flown(b, 1).some((e) => e.type === 'flares' && e.owner === 'enemy'));
  const c = safe(); flown(c, 3);
  const hurt = put(c, 200, false);
  hurt.dmg.hull = 0.7 * HULL;
  c.starwake.struck(0.05 * HULL);
  const kept = c.starwake.trail.count, off = flown(c, 3, null);
  assert.ok(off.some((e) => e.type === 'starwakeCloak' && e.on) && hurt.hidden);
  assert.ok(c.starwake.trail.count > kept + 50, 'the wake goes on');
  assert.ok(!off.some((e) => e.type === 'shot' && e.owner === 'enemy' && e.t > off.find((x) => x.type === 'starwakeCloak').t), 'and it fires on nobody');
  flown(c, 1.5);
  assert.ok(!hurt.hidden);
});

test('its wake burns whoever crosses it, and a homing missile of either side loses its mark there', () => {
  const sim = starwakeSim(); flown(sim, 5);
  const { trail, foe } = sim.starwake, p = sim.player, i = (trail.last + 122 - 10) % 122;
  p.flight.position.fromArray(trail.at, i * 6);
  const was = p.dmg.hull + p.dmg.shield, events = [];
  for (const [owner, target] of [['player', foe], ['enemy', p]]) sim.ordnance.spawn({ kind: 'missile', pos: p.flight.position.clone(), vel: new Vector3(0, 0, -1), damage: 0, life: 6, turnRate: 0, speed: 1, target, targetId: target.id, owner, source: owner === 'enemy' ? foe.id : p.id });
  sim.step(DT, controls(sim));
  events.push(...sim.drainEvents());
  assert.ok(events.some((e) => e.type === 'starwakeSears') && p.dmg.hull + p.dmg.shield < was);
  for (const [owner, target] of [['player', foe], ['enemy', p]]) { // each side's alone, so that neither stands for the other
    const s = starwakeSim(); flown(s, 5);
    const at = new Vector3().fromArray(s.starwake.trail.at, ((s.starwake.trail.last + 122 - 10) % 122) * 6), mark = target === foe ? s.starwake.foe : s.player;
    s.ordnance.spawn({ kind: 'missile', pos: at, vel: new Vector3(0, 0, -1), damage: 0, life: 6, turnRate: 0, speed: 1, target: mark, targetId: mark.id, owner, side: owner === 'player' ? null : 'rogue', radius: 1, source: -1 });
    s.step(DT, controls(s));
    assert.ok(s.drainEvents().some((e) => e.type === 'trailShake'), owner);
  }
});

test('its hull gone, it is not killed: it stops, fires no more, and a gate opens', () => {
  const sim = starwakeSim(); flown(sim, 3);
  sim.starwake.foe.dmg.hull = 1; sim.starwake.answers.gap = 9; // (or it blinks out of what follows)
  const from = put(sim, 60).flight.position;
  for (let i = 0; i < 40; i++) sim.projectiles.spawn({ pos: from.clone().add(new Vector3(0, 8, 0)), vel: sim.starwake.foe.flight.velocity.clone().add(new Vector3(0, -300, 0)), damage: 13, owner: 'player', life: 1, radius: 0.5, source: sim.player.id });
  const events = flown(sim, 7);
  assert.ok(sim.mission.won && sim.starwake.foe.alive && sim.gate);
  const { t } = events.find((e) => e.type === 'starwakeStops');
  assert.ok(!events.some((e) => e.type === 'shot' && e.owner === 'enemy' && e.t > t));
});

test('won, nothing of it can still kill you: its wake does not burn and its shots are gone', () => {
  const sim = starwakeSim(); flown(sim, 6);
  sim.starwake.foe.dmg.hull = 0.01;
  sim.starwake.answers.gap = 9;
  const { position, velocity } = sim.starwake.foe.flight;
  for (let i = 0; i < 40 && !sim.mission.done; i++) {
    sim.projectiles.spawn({ pos: position.clone().add(new Vector3(0, 8, 0)), vel: velocity.clone().add(new Vector3(0, -300, 0)), damage: 13, owner: 'player', life: 1, radius: 0.5, source: sim.player.id });
    flown(sim, 0.1);
  }
  assert.ok(sim.mission.won);
  let left = 0;
  sim.projectiles.forEachActive((b) => { left += b.owner === 'enemy'; });
  sim.ordnance.forEachActive((o) => { left += o.owner === 'enemy'; });
  assert.equal(left, 0);
  const { trail } = sim.starwake, p = sim.player;
  p.flight.position.fromArray(trail.at, ((trail.last + 122 - 10) % 122) * 6);
  p.dmg.shield = 0;
  const was = p.dmg.hull;
  sim.step(DT, controls(sim));
  assert.ok(p.dmg.hull >= was);
});

/** What the sim says as a gun of either kind goes off: you fire nothing here. */
const FIRED = ['shot', 'emp', 'beam', 'missile', 'flakFire', 'mortarFire', 'podFire', 'mineDrop'];

test('its second gun, ready and bearing, stays still while it is stunned', () => {
  let fired = 0;
  for (const stun of [0, 3]) for (let seed = 1; seed <= 10; seed++) {
    const sim = safe({ seed }); flown(sim, 5 + seed);
    const { foe } = sim.starwake;
    put(sim, 60);
    foe.flight.quaternion.copy(sim.player.flight.quaternion).multiply(sim.player.flight.quaternion.clone().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
    for (const k of foe.kit.secondaries) Object.assign(k, { charges: 3, cooldown: 0 });
    foe.stun = stun;
    const n = flown(sim, 2.5).filter((e) => FIRED.includes(e.type) && e.type !== 'shot').length;
    if (stun) assert.equal(n, 0, `seed ${seed}`);
    else fired += n;
  }
  assert.ok(fired > 3, `${fired} unstunned`);
});

test('silenced, neither of your guns fires, and a trigger held through it must be let go', () => {
  const sim = safe({ secondary: 'flak' }); flown(sim, 5);
  const yours = (events) => events.filter((e) => (e.type === 'shot' && e.owner === 'player') || (e.type === 'flakFire' && !e.id)).length;
  const hold = (seconds) => flown(sim, seconds, () => ({ ...controls(sim), fire: true, secondary: true }));
  sim.starwake.silence(2);
  const quiet = hold(1.9);
  assert.equal(quiet.filter((e) => e.type === 'shot' && e.owner === 'player').length, 0);
  assert.equal(sim.player.secondaries[0].charges, sim.player.secondaries[0].stats.charges);
  const after = hold(0.6);
  assert.ok(yours(after) > 0, 'your main gun is back');
  assert.equal(sim.player.secondaries[0].charges, sim.player.secondaries[0].stats.charges, 'the held trigger waits');
});

test('cloaked, it changes no gun; stunned, its cloak runs out all the same; and it shows itself if you die', () => {
  const hide = (sim) => { const { foe, answers, struck } = sim.starwake; foe.dmg.hull = 0.5 * foe.dmg.hullMax; for (const id of Object.keys(answers.waits)) answers.waits[id] = id === 'cloak' ? 0 : 20; answers.gap = 0; struck(0.06 * foe.dmg.hullMax); sim.step(DT, controls(sim)); assert.ok(foe.hidden); };
  const a = safe(); flown(a, 20, null, () => a.starwake.changing === 'comes');
  assert.equal(a.starwake.changing, 'comes');
  put(a, -200); // (it is not before you yet)
  hide(a);
  const bare = flown(a, 6), on = bare.find((e) => e.type === 'starwakeCloak' && !e.on);
  assert.ok(on && !bare.some((e) => ['starwakeBare', 'starwakeArm'].includes(e.type) && e.t < on.t));
  const b = safe(); flown(b, 6); hide(b); b.starwake.foe.stun = 9; flown(b, 4);
  assert.ok(!b.starwake.foe.hidden);
  const c = starwakeSim(); flown(c, 6); hide(c); c.player.dmg.hull = 0; c.player.alive = false; flown(c, 0.2);
  assert.ok(!c.starwake.foe.hidden);
});

test('no rail lights in the step you die in', () => {
  let seed = 0, steps = 0;
  while (!steps && ++seed < 40) {
    const sim = safe({ seed });
    for (let i = 0; i < 3600 && !steps; i++) if (flown(sim, DT).some((e) => e.type === 'glint')) steps = i;
  }
  const sim = safe({ seed }), p = sim.player, { foe } = sim.starwake;
  flown(sim, steps * DT);
  Object.assign(p.dmg, { hull: 1e-9, shield: 0 });
  sim.invincible = false;
  Object.assign(sim.spores.lay(p.flight.position, 40, 5), { damage: 50, theirs: true }); // its spores end you after it has laid its guns, and before they fire
  assert.ok(flown(sim, DT).every((e) => e.type !== 'glint') && !p.alive);
  assert.ok(!(foe.kit.glint > 0));
  assert.doesNotThrow(() => flown(sim, 1));
});

test('stunned or cloaked it fires nothing, a rail already lit included', () => {
  for (const how of ['stun', 'cloak']) for (let seed = 1; seed <= 6; seed++) {
    const sim = safe({ seed }); flown(sim, 5 + seed * 4);
    const { foe, answers, struck } = sim.starwake;
    if (how === 'stun') foe.stun = 3;
    else {
      foe.dmg.hull = 0.5 * foe.dmg.hullMax;
      for (const id of Object.keys(answers.waits)) answers.waits[id] = id === 'cloak' ? 0 : 20;
      answers.gap = 0;
      foe.kit.glint = 0.4;
      struck(0.06 * foe.dmg.hullMax);
    }
    sim.step(DT, controls(sim));
    if (how === 'cloak') assert.ok(foe.hidden, `seed ${seed}`);
    const events = [...sim.drainEvents(), ...flown(sim, 2)].filter((e) => FIRED.includes(e.type));
    assert.deepEqual(events.map((e) => e.type), [], `${how}, seed ${seed}`);
  }
});

test('its aim is its own again after a rail', () => {
  const sim = safe(); flown(sim, 5);
  const { foe } = sim.starwake;
  foe.kit.laid = new Vector3(1e5, 0, 0); // as the world leaves it once a rail has lit
  foe.kit.glint = 0;
  flown(sim, 0.5);
  assert.ok(foe.kit.laid.distanceTo(sim.player.flight.position) < 400);
});

test('its penetration missile opens you for its time, not for good', () => {
  const sim = safe();
  let longest = 0, held = 0;
  for (let i = 0; i < 150 * 60; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    held = sim.player.breach.left > 0 ? held + DT : 0;
    assert.ok(Number.isFinite(sim.player.breach.left));
    longest = Math.max(longest, held);
  }
  assert.ok(longest > 0 && longest < 8, `${longest} s`);
});

test('unseen, you are looked for where it last saw you', () => {
  const sim = safe(); flown(sim, 5);
  const { foe } = sim.starwake;
  foe.kit.glint = 0;
  sim.player.stormed = true;
  sim.lastSeen.copy(foe.flight.position).add(new Vector3(0, 900, 0));
  sim.starwake.controls(DT);
  const nose = foe.kit.laid.clone().sub(foe.flight.position).normalize(); // (it leads for its own speed)
  assert.ok(nose.y > 0.7, `${nose.y}`);
});

test('the same seed flies the same fight; flying straight dies, and hanging far off never wins', () => {
  const a = starwakeFight({ hands: 'good', seed: 4, seconds: 40 }), b = starwakeFight({ hands: 'good', seed: 4, seconds: 40 });
  assert.deepEqual([a.left, a.met, a.boosts], [b.left, b.met, b.boosts]);
  for (const seed of [1, 2, 3]) {
    assert.ok(starwakeFight({ hands: 'straight', seed }).died);
    const far = starwakeFight({ hands: 'far', seed });
    assert.ok(!far.won && far.left > 0.9, `${far.left}`);
  }
});

test('what it answers with saves it at most a fifth of what a good pilot would do', () => {
  const does = (answers) => { let done = 0; for (let seed = 1; seed <= 40; seed++) done += starwakeFight({ hands: 'good', seed, seconds: 120, invincible: true, answers }).done; return done; };
  assert.ok(does(null) >= 0.8 * does([]));
});
