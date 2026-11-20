// Secondary weapons in the sim: what each one does to the world when it fires.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createSim, EVENT_TYPES } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';

const DT = 1 / 60;
const quiet = { ...TUNING_DEFAULTS, sandboxEnemies: 0 };
// createSim and setLoadout take a valid loadout, as mergeLoadout makes one.
const loadout = (...ids) => mergeLoadout({ secondarySlots: ids.length, secondaries: [0, 1, 2].map((i) => (ids[i] ? { id: ids[i], level: 1 } : null)) });
const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)));
const finite = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

/** Controls that hold the player's heading (or aim at `aimAt`), plus overrides. */
function controls(sim, extra = {}, aimAt = null) {
  const p = sim.player.flight;
  const aimDir = aimAt ? aimAt.clone().sub(p.position).normalize() : forwardOf(p.quaternion, new Vector3());
  return { aimDir, aimUp: upOf(p.quaternion, new Vector3()), throttle: 0, boost: false, fire: false, secondary: false, select: null, ...extra };
}

/** A sim with rocks moved far away, so nothing but the ships under test is in the line of fire. */
function arena(ids, seed = 5) {
  const sim = createSim({ seed, tuning: quiet, loadout: loadout(...ids) });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

/** Keep `ship` parked at `offset` from the player, still and stunned, until it dies. */
function park(sim, ship, offset) {
  ship.flight.position.copy(sim.player.flight.position).add(offset);
  ship.flight.velocity.set(0, 0, 0);
  ship.stun = 10;
}

function run(sim, seconds, make, each) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.();
    sim.step(DT, make());
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Shoot the (not invincible) player dead with an enemy bolt, holding `extra` controls; returns the events. */
function killPlayer(sim, extra = {}) {
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 1;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, DT * 3, () => controls(sim, extra));
  assert.ok(ev.some((e) => e.type === 'playerDestroyed'));
  return ev;
}

/** Kill the player and wait out the respawn, holding `extra` controls throughout; returns the events. */
function respawn(sim, extra = {}) {
  const ev = [...killPlayer(sim, extra), ...run(sim, 2.5, () => controls(sim, extra))];
  assert.ok(ev.some((e) => e.type === 'playerRespawn'));
  return ev;
}

test('a locked seeker hits a crossing dart at 300 units', () => {
  const sim = arena(['seeker']);
  const p = sim.player.flight;
  const start = p.position.clone().add(new Vector3(60, 0, -300));
  const dart = sim.spawnEnemy('dart', start, facing(start, start.clone().add(new Vector3(-1, 0, 0))));
  const ev = run(sim, 0.9, () => controls(sim, { secondary: true }, dart.flight.position));
  assert.equal(sim.player.target, dart);
  assert.equal(sim.player.secondaries[0].phase, 'locked');
  assert.ok(ev.some((e) => e.type === 'lock' && e.targetId === dart.id));
  const launch = run(sim, DT, () => controls(sim, {}, dart.flight.position));
  assert.ok(launch.some((e) => e.type === 'missile' && e.homing));
  assert.equal(sim.player.secondaries[0].charges, 1, 'one charge spent');
  const after = run(sim, 6, () => controls(sim, {}, dart.flight.position));
  assert.ok(after.some((e) => e.type === 'ordnanceHit' && e.targetId === dart.id), 'the missile hit the dart');
  assert.equal(dart.alive, false);
});

test('an early seeker flies straight', () => {
  const sim = arena(['seeker']);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -300)));
  run(sim, 0.3, () => controls(sim, { secondary: true }, dart.flight.position), () => park(sim, dart, new Vector3(0, 0, -300)));
  run(sim, DT, () => controls(sim), () => park(sim, dart, new Vector3(0, 0, -300)));
  let missile = null;
  sim.ordnance.forEachActive((o) => { missile = o; });
  assert.ok(missile, 'a missile is out');
  assert.equal(missile.target, null);
  const heading = missile.vel.clone();
  run(sim, 1, () => controls(sim), () => park(sim, dart, new Vector3(0, 0, -300)));
  assert.ok(missile.vel.angleTo(heading) < 1e-9);
});

test('a swarm with three painted targets launches six missiles, two at each', () => {
  const sim = arena(['swarm']);
  const offsets = [new Vector3(-30, 0, -200), new Vector3(0, 10, -220), new Vector3(30, 0, -200)];
  const darts = offsets.map((o) => sim.spawnEnemy('dart', sim.player.flight.position.clone().add(o)));
  const keep = () => darts.forEach((d, i) => park(sim, d, offsets[i]));
  const ev = run(sim, 0.6, () => controls(sim, { secondary: true }), keep);
  assert.equal(ev.filter((e) => e.type === 'paint').length, 3);
  run(sim, DT, () => controls(sim), keep);
  const per = new Map();
  sim.ordnance.forEachActive((o) => per.set(o.targetId, (per.get(o.targetId) ?? 0) + 1));
  assert.deepEqual([...per.keys()].sort(), darts.map((d) => d.id).sort());
  for (const n of per.values()) assert.equal(n, 2);
});

test('a charged lance damages every ship on its line and an early release spends nothing', () => {
  const sim = arena(['lance']);
  const near = new Vector3(0, 0, -200), far = new Vector3(0, 0, -450), off = new Vector3(120, 0, -300);
  const [a, b, c] = [near, far, off].map((o) => sim.spawnEnemy('strafer', sim.player.flight.position.clone().add(o)));
  const keep = () => { park(sim, a, near); park(sim, b, far); park(sim, c, off); };
  let ev = run(sim, 0.6, () => controls(sim, { secondary: true }), keep);
  ev = ev.concat(run(sim, DT, () => controls(sim), keep));
  assert.ok(!ev.some((e) => e.type === 'beam'), 'released early: no beam');
  assert.equal(sim.player.secondaries[0].charges, 1, 'released early: nothing spent');
  run(sim, 1.3, () => controls(sim, { secondary: true }), keep);
  ev = run(sim, DT, () => controls(sim), keep);
  const beam = ev.find((e) => e.type === 'beam');
  assert.ok(beam, 'released charged: a beam');
  assert.ok(beam.to.distanceTo(beam.from) > 1000, 'it reaches past both ships');
  assert.equal(a.alive, false);
  assert.equal(b.alive, false);
  assert.equal(c.dmg.hull, c.dmg.hullMax, 'the ship off the line is untouched');
  assert.equal(c.dmg.shield, c.dmg.shieldMax);
  assert.equal(sim.player.secondaries[0].charges, 0);
});

test('the lance breaks rocks on its line', () => {
  const sim = arena(['lance']);
  const rock = sim.asteroids[0];
  rock.pos.copy(sim.player.flight.position).add(new Vector3(0, 0, -300));
  rock.hp = 50;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  run(sim, 1.3, () => controls(sim, { secondary: true }));
  const ev = run(sim, DT, () => controls(sim));
  assert.ok(ev.some((e) => e.type === 'asteroidBreak' && e.index === 0));
});

test('a flak shell bursts beside a dart it passes within 12 units, or at the end of its range', () => {
  const sim = arena(['flak']);
  const at = new Vector3(10, 0, -150);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(at));
  const ev = run(sim, 1.2, () => controls(sim, { secondary: true }), () => dart.alive && park(sim, dart, at));
  const burst = ev.find((e) => e.type === 'burst');
  assert.ok(burst, 'it burst');
  assert.equal(burst.kind, 'flak');
  assert.ok(burst.pos.distanceTo(dart.flight.position) < 12 + dart.radius + 1);
  assert.equal(dart.alive, false, '30 damage near the centre of a 30-unit burst kills a dart');

  const open = arena(['flak']);
  const from = open.player.flight.position.clone();
  run(open, DT, () => controls(open, { secondary: true }));
  const later = run(open, 2, () => controls(open));
  const end = later.find((e) => e.type === 'burst');
  assert.ok(end, 'it bursts at the end of its range');
  assert.ok(Math.abs(end.pos.distanceTo(from) - 400) < 60, `burst ${end.pos.distanceTo(from).toFixed(0)} out`);
});

test('a mine ignores the player and blows for an enemy', () => {
  const sim = arena(['mines']);
  run(sim, DT, () => controls(sim, { secondary: true }));
  let mine = null;
  sim.ordnance.forEachActive((o) => { mine = o; });
  assert.equal(mine.kind, 'mine');
  // The player sits on the armed mine: nothing happens.
  let ev = run(sim, 2, () => controls(sim), () => {
    sim.player.flight.position.copy(mine.pos).add(new Vector3(0, 6, 0));
    sim.player.flight.velocity.set(0, 0, 0);
  });
  assert.ok(ev.some((e) => e.type === 'mineDrop') === false, 'the drop happened before');
  assert.ok(ev.some((e) => e.type === 'mineArm'));
  assert.ok(!ev.some((e) => e.type === 'burst'));
  assert.ok(mine.active);
  const dart = sim.spawnEnemy('dart', mine.pos.clone().add(new Vector3(0, 0, 8)));
  dart.stun = 10;
  ev = run(sim, 0.1, () => controls(sim));
  assert.ok(ev.some((e) => e.type === 'burst' && e.kind === 'mine'));
  assert.equal(dart.alive, false);
  assert.equal(sim.player.dmg.hull, sim.player.dmg.hullMax);
});

test('an unarmed mine does not blow', () => {
  const sim = arena(['mines']);
  run(sim, DT, () => controls(sim, { secondary: true }));
  let mine = null;
  sim.ordnance.forEachActive((o) => { mine = o; });
  const dart = sim.spawnEnemy('dart', mine.pos.clone().add(new Vector3(0, 0, 8)));
  dart.stun = 10;
  const ev = run(sim, 0.3, () => controls(sim), () => dart.flight.position.copy(mine.pos).add(new Vector3(0, 0, 8)));
  assert.ok(!ev.some((e) => e.type === 'burst'));
  const armed = run(sim, 0.4, () => controls(sim), () => dart.alive && dart.flight.position.copy(mine.pos).add(new Vector3(0, 0, 8)));
  assert.ok(armed.some((e) => e.type === 'burst'));
});

test('at most six mines are out at once: the oldest goes when a seventh drops', () => {
  const sim = arena(['mines']);
  const s = sim.player.secondaries[0];
  for (let i = 0; i < 7; i++) {
    s.charges = s.stats.charges;
    run(sim, DT, () => controls(sim, { secondary: true }));
    run(sim, DT, () => controls(sim));
  }
  assert.equal(sim.ordnance.countKind('mine'), 6);
});

test('EMP strips shields, stuns for the listed time and clears enemy bolts inside its radius', () => {
  const sim = arena(['emp']); // radius 150, stun 2 s
  const near = new Vector3(0, 0, -100), far = new Vector3(0, 0, -400);
  const a = sim.spawnEnemy('strafer', sim.player.flight.position.clone().add(near));
  const b = sim.spawnEnemy('strafer', sim.player.flight.position.clone().add(far));
  const here = sim.player.flight.position;
  sim.projectiles.spawn({ pos: here.clone().add(new Vector3(0, 0, -50)), vel: new Vector3(0, 0, 1), damage: 6, owner: 'enemy', life: 2, radius: 0.6 });
  sim.projectiles.spawn({ pos: here.clone().add(new Vector3(0, 0, -300)), vel: new Vector3(0, 0, 1), damage: 6, owner: 'enemy', life: 2, radius: 0.6 });
  const ev = run(sim, DT, () => controls(sim, { secondary: true }));
  const emp = ev.find((e) => e.type === 'emp');
  assert.ok(emp && emp.radius === 150);
  assert.equal(a.dmg.shield, 0);
  assert.ok(Math.abs(a.stun - 2) < 0.05, `stun ${a.stun}`);
  assert.equal(b.dmg.shield, b.dmg.shieldMax);
  assert.equal(b.stun, 0);
  assert.equal(sim.projectiles.activeCount, 1, 'only the far bolt is left');
  // Stunned, the near strafer fires nothing; then it recovers.
  const shots = run(sim, 1.9, () => controls(sim, {}, a.flight.position)).filter((e) => e.type === 'shot' && e.id === a.id);
  assert.equal(shots.length, 0);
  assert.ok(a.dmg.shield < 1, 'the shield stays down while stunned');
  run(sim, 0.2, () => controls(sim));
  assert.equal(a.stun, 0);
  assert.ok(finite(a.flight.position) && finite(a.flight.velocity));
});

test('a stunned enemy drifts: it neither turns nor fires, and its flight stays finite', () => {
  const sim = arena(['emp']);
  const at = new Vector3(0, 0, -120);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(at), facing(sim.player.flight.position.clone().add(at), sim.player.flight.position));
  dart.stun = 3;
  const q = dart.flight.quaternion.clone();
  const ev = run(sim, 2.5, () => controls(sim, {}, dart.flight.position));
  assert.ok(!ev.some((e) => e.type === 'shot' && e.id === dart.id));
  assert.ok(dart.flight.quaternion.angleTo(q) < 1e-6, 'no steering');
  assert.ok(finite(dart.flight.position) && finite(dart.flight.velocity));
});

test('firing with the ordnance pool full spends no charge', () => {
  const sim = arena(['seeker', 'flak', 'swarm']);
  while (sim.ordnance.spawn({ kind: 'mine', pos: new Vector3(0, 5000, 0), vel: new Vector3(), life: 100, arm: 100 })) { /* fill */ }
  const [seeker, flak, swarm] = sim.player.secondaries;
  run(sim, 0.2, () => controls(sim, { secondary: true }));
  let ev = run(sim, DT, () => controls(sim));
  assert.equal(seeker.charges, seeker.stats.charges);
  run(sim, DT, () => controls(sim, { select: 1 }));
  ev = ev.concat(run(sim, DT, () => controls(sim, { secondary: true })));
  assert.equal(flak.charges, flak.stats.charges);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -150)));
  run(sim, DT, () => controls(sim, { select: 2 }));
  ev = ev.concat(run(sim, 0.3, () => controls(sim, { secondary: true }), () => park(sim, dart, new Vector3(0, 0, -150))));
  ev = ev.concat(run(sim, DT, () => controls(sim)));
  assert.equal(swarm.charges, swarm.stats.charges);
  assert.ok(!ev.some((e) => e.type === 'missile' || e.type === 'burst'));
});

test('a lock does not survive death and respawn', () => {
  const sim = arena(['seeker']);
  sim.invincible = false;
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -250)));
  run(sim, 1, () => controls(sim, { secondary: true }, dart.flight.position), () => park(sim, dart, new Vector3(0, 0, -250)));
  assert.equal(sim.player.secondaries[0].phase, 'locked');
  killPlayer(sim, { secondary: true });
  const ev = run(sim, 2.5, () => controls(sim));
  assert.ok(ev.some((e) => e.type === 'playerRespawn'));
  assert.ok(!ev.some((e) => e.type === 'missile'), 'the release while dead fired nothing');
  const s = sim.player.secondaries[0];
  assert.equal(s.phase, 'idle');
  assert.equal(s.charges, s.stats.charges);
});

test('switching slots mid-hold drops the hold, and the still-held trigger does not fire the new weapon', () => {
  const sim = arena(['seeker', 'flak']);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -250)));
  run(sim, 1, () => controls(sim, { secondary: true }, dart.flight.position), () => park(sim, dart, new Vector3(0, 0, -250)));
  assert.equal(sim.player.secondaries[0].phase, 'locked');
  let ev = run(sim, DT, () => controls(sim, { secondary: true, select: 1 }));
  ev = ev.concat(run(sim, 0.5, () => controls(sim, { secondary: true })));
  assert.equal(sim.player.selected, 1);
  assert.equal(sim.player.secondaries[0].phase, 'idle');
  assert.ok(!ev.some((e) => e.type === 'missile' || e.type === 'burst'));
  ev = run(sim, DT, () => controls(sim));
  ev = ev.concat(run(sim, DT, () => controls(sim, { secondary: true })));
  assert.equal(sim.player.secondaries[1].charges, sim.player.secondaries[1].stats.charges - 1, 'a fresh press fires');
  // A slot that is out of range is ignored.
  run(sim, DT, () => controls(sim, { select: 2 }));
  assert.equal(sim.player.selected, 1);
});

test('cancelHolds drops every hold (a pause), so the release after it fires nothing', () => {
  const sim = arena(['lance']);
  run(sim, 2, () => controls(sim, { secondary: true }));
  sim.cancelHolds();
  const ev = run(sim, 0.5, () => controls(sim));
  assert.ok(!ev.some((e) => e.type === 'beam'));
  assert.equal(sim.player.secondaries[0].charges, 1);
});

test('setLoadout waits for the next respawn (no swaps mid-flight); rearm arms at once with full charges', () => {
  const sim = arena(['flak']);
  sim.invincible = false;
  run(sim, DT, () => controls(sim, { secondary: true }));
  assert.equal(sim.player.secondaries[0].charges, 3);
  const next = mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'emp', level: 3 }, { id: 'flak', level: 5 }, null] });
  sim.setLoadout(next);
  assert.equal(sim.loadout, next);
  assert.deepEqual(sim.player.secondaries.map((s) => [s.id, s.charges]), [['flak', 3]], 'nothing swapped or refilled mid-flight');
  respawn(sim);
  assert.deepEqual(sim.player.secondaries.map((s) => [s.id, s.level, s.charges]), [['emp', 3, 1], ['flak', 5, 6]], 'armed at respawn');
  sim.setLoadout(mergeLoadout({ secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }, { id: 'flak', level: 5 }, null] }));
  sim.rearm();
  assert.deepEqual(sim.player.secondaries.map((s) => s.id), ['seeker'], 'rearm arms now; slots past the open count are not armed');
});

test('a trigger held through death and respawn must be let go before a click weapon fires again', () => {
  const sim = arena(['emp']);
  sim.invincible = false;
  let ev = run(sim, DT, () => controls(sim, { secondary: true }));
  assert.ok(ev.some((e) => e.type === 'emp'));
  ev = respawn(sim, { secondary: true });
  assert.ok(!ev.some((e) => e.type === 'emp'), 'the trigger held all along did not fire the fresh EMP');
  assert.equal(sim.player.secondaries[0].charges, 1);
  run(sim, DT, () => controls(sim));
  ev = run(sim, DT, () => controls(sim, { secondary: true }));
  assert.ok(ev.some((e) => e.type === 'emp'), 'a new press fires');
});

test('respawn keeps the selected slot, or falls back to the first weapon if that slot is gone', () => {
  const sim = arena(['seeker', 'flak', 'emp']);
  sim.invincible = false;
  run(sim, DT, () => controls(sim, { select: 2 }));
  assert.equal(sim.player.selected, 2);
  respawn(sim);
  assert.equal(sim.player.selected, 2);
  sim.setLoadout(loadout('lance'));
  respawn(sim);
  assert.equal(sim.player.selected, 0);
});

test('each armed secondary keeps its loadout slot, so the number keys match the loadout screen', () => {
  const sim = createSim({ seed: 2, tuning: quiet, loadout: mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'seeker', level: 1 }, null, { id: 'emp', level: 4 }] }) });
  assert.deepEqual(sim.player.secondaries.map((s) => [s.id, s.slot]), [['seeker', 0], ['emp', 2]]);
});

test('smoke: 60 s of combat cycling every secondary stays sane', () => {
  const sim = createSim({ seed: 2, loadout: loadout('seeker', 'swarm', 'lance') });
  const other = loadout('flak', 'mines', 'emp');
  for (let i = 0; i < 60 / DT; i++) {
    if (i === 30 / DT) {
      sim.setLoadout(other);
      sim.rearm();
    }
    const e = sim.enemies[0];
    const c = controls(sim, { fire: true, secondary: i % 90 < 60, select: i % 300 === 0 ? (i / 300) % 3 : null, throttle: 1 }, e?.flight.position);
    sim.step(DT, c);
    for (const ev of sim.drainEvents()) assert.ok(EVENT_TYPES.includes(ev.type), `unknown event ${ev.type}`);
    sim.ordnance.forEachActive((o) => assert.ok(finite(o.pos) && finite(o.vel), `NaN on a ${o.kind}`));
    for (const ship of [sim.player, ...sim.enemies]) assert.ok(finite(ship.flight.position), `NaN on ${ship.role}`);
    for (const s of sim.player.secondaries) assert.ok(s.charges >= 0 && s.charges <= s.stats.charges);
  }
});
