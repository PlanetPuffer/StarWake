// Secondary weapons in the sim: what each one does to the world when it fires.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createSim, EVENT_TYPES } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, arena as kitArena, controls as kitControls, killPlayer, run } from './simkit.js';

const loadout = (...ids) => ({ secondarySlots: ids.length, secondaries: [0, 1, 2].map((i) => (ids[i] ? { id: ids[i], level: 1 } : null)) });
const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)));
const finite = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

/** Controls that hold the player's heading (or aim at `aimAt`), plus overrides. */
const controls = (sim, extra = {}, aimAt = null) =>
  kitControls(sim, aimAt ? { aimDir: aimAt.clone().sub(sim.player.flight.position).normalize(), ...extra } : extra);

/** simkit's arena (rocks moved far away), armed with the secondaries `ids` at level 1. */
const arena = (ids) => kitArena(loadout(...ids));

/** Keep `ship` parked at `offset` from the player, still and stunned, until it dies. */
function park(sim, ship, offset) {
  ship.flight.position.copy(sim.player.flight.position).add(offset);
  ship.flight.velocity.set(0, 0, 0);
  ship.stun = 10;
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
  run(sim, 0.3, () => (park(sim, dart, new Vector3(0, 0, -300)), controls(sim, { secondary: true }, dart.flight.position)));
  run(sim, DT, () => (park(sim, dart, new Vector3(0, 0, -300)), controls(sim)));
  let missile = null;
  sim.ordnance.forEachActive((o) => { missile = o; });
  assert.ok(missile, 'a missile is out');
  assert.equal(missile.target, null);
  const heading = missile.vel.clone();
  run(sim, 1, () => (park(sim, dart, new Vector3(0, 0, -300)), controls(sim)));
  assert.ok(missile.vel.angleTo(heading) < 1e-9);
});

test('a swarm with three painted targets launches six missiles, two at each', () => {
  const sim = arena(['swarm']);
  const offsets = [new Vector3(-30, 0, -200), new Vector3(0, 10, -220), new Vector3(30, 0, -200)];
  const darts = offsets.map((o) => sim.spawnEnemy('dart', sim.player.flight.position.clone().add(o)));
  const keep = () => darts.forEach((d, i) => park(sim, d, offsets[i]));
  const ev = run(sim, 0.6, () => (keep(), controls(sim, { secondary: true })));
  assert.equal(ev.filter((e) => e.type === 'paint').length, 3);
  run(sim, DT, () => (keep(), controls(sim)));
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
  let ev = run(sim, 0.6, () => (keep(), controls(sim, { secondary: true })));
  ev = ev.concat(run(sim, DT, () => (keep(), controls(sim))));
  assert.ok(!ev.some((e) => e.type === 'beam'), 'released early: no beam');
  assert.equal(sim.player.secondaries[0].charges, 1, 'released early: nothing spent');
  run(sim, 1.3, () => (keep(), controls(sim, { secondary: true })));
  ev = run(sim, DT, () => (keep(), controls(sim)));
  const beam = ev.find((e) => e.type === 'beam');
  assert.ok(beam, 'released charged: a beam');
  assert.ok(beam.to.distanceTo(beam.from) > 1000, 'it reaches past both ships');
  assert.equal(a.alive, false);
  assert.equal(b.alive, false);
  assert.equal(c.dmg.hull, c.dmg.hullMax, 'the ship off the line is untouched');
  assert.equal(c.dmg.shield, c.dmg.shieldMax);
  assert.equal(sim.player.secondaries[0].charges, 0);
});

/** A strafer parked 300 ahead with a million hull and no shield, so a lance's hit reads straight off its hull. */
function lanceTarget(sim) {
  const at = new Vector3(0, 0, -300);
  const e = sim.spawnEnemy('strafer', sim.player.flight.position.clone().add(at));
  Object.assign(e.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  return { e, keep: () => park(sim, e, at) };
}

/** Hold the lance from a fresh press until its charge is `chargeT`, then release; the hull it took off and the events. */
function lanceShot(sim, chargeT, keep, e) {
  const s = sim.player.secondaries[0];
  s.charges = s.stats.charges;
  const before = e.dmg.hull;
  let ev = run(sim, DT, () => (keep(), controls(sim, { secondary: true })));
  while (s.chargeT + DT <= chargeT + 1e-9) ev = ev.concat(run(sim, DT, () => (keep(), controls(sim, { secondary: true }))));
  s.chargeT = chargeT; // exactly there: a sum of steps lands either side of it
  ev = ev.concat(run(sim, DT, () => (keep(), controls(sim))));
  return { lost: before - e.dmg.hull, ev };
}

test("the player's lance: the minimum shot at its charge time, 1.5x at half overcharge, 2x full, and full held past it", () => {
  const sim = arena(['lance']);
  const { e, keep } = lanceTarget(sim);
  const st = sim.player.secondaries[0].stats;
  const min = lanceShot(sim, st.chargeTime, keep, e);
  const beam = min.ev.find((x) => x.type === 'beam');
  assert.ok(beam && min.lost > 0, 'the minimum shot hit');
  assert.equal(beam.over, 0);
  const half = lanceShot(sim, st.chargeTime + st.overchargeTime / 2, keep, e);
  assert.ok(Math.abs(half.lost - 1.5 * min.lost) < 1e-6, `halfway: ${half.lost} vs ${min.lost}`);
  assert.equal(half.ev.find((x) => x.type === 'beam').over, 0.5);
  const full = lanceShot(sim, st.chargeTime + st.overchargeTime, keep, e);
  assert.ok(Math.abs(full.lost - 2 * min.lost) < 1e-6, `full: ${full.lost} vs ${min.lost}`);
  assert.equal(full.ev.find((x) => x.type === 'beam').over, 1);
  // Held far past full: nothing fires while held, and the release is the full shot still.
  const s = sim.player.secondaries[0];
  s.charges = 1;
  const before = e.dmg.hull;
  const held = run(sim, 8, () => (keep(), controls(sim, { secondary: true })));
  assert.ok(!held.some((x) => x.type === 'beam'), 'it never fired on its own');
  assert.equal(e.dmg.hull, before);
  const late = run(sim, DT, () => (keep(), controls(sim)));
  assert.equal(late.find((x) => x.type === 'beam').over, 1);
  assert.ok(Math.abs(before - e.dmg.hull - full.lost) < 1e-6, 'the full shot, not a fizzle');
});

test("an overcharged lance burns a rock as hard as it hits a ship: twice its minimum shot at full", () => {
  const sim = arena(['lance']);
  const rock = sim.asteroids[0];
  rock.pos.copy(sim.player.flight.position).add(new Vector3(0, 0, -300));
  rock.hp = 1e6;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const st = sim.player.secondaries[0].stats;
  const burn = (chargeT) => {
    const before = rock.hp;
    lanceShot(sim, chargeT, () => {}, { dmg: { hull: 0 } });
    return before - rock.hp;
  };
  const min = burn(st.chargeTime), full = burn(st.chargeTime + st.overchargeTime);
  assert.ok(min > 0, 'the minimum shot burnt it');
  assert.ok(Math.abs(full - 2 * min) < 1e-6, `full: ${full} vs ${min}`);
});

test('the lance tells you once a hold when it reaches full overcharge', () => {
  const sim = arena(['lance']);
  const st = sim.player.secondaries[0].stats;
  const short = run(sim, st.chargeTime + st.overchargeTime - 0.1, () => controls(sim, { secondary: true }));
  assert.ok(!short.some((x) => x.type === 'overcharged'), 'not before it is full');
  const ev = run(sim, 3, () => controls(sim, { secondary: true }));
  assert.equal(ev.filter((x) => x.type === 'overcharged').length, 1, 'once, as it fills');
  run(sim, DT, () => controls(sim));
  sim.player.secondaries[0].charges = 1;
  const again = run(sim, st.chargeTime + st.overchargeTime + 0.2, () => controls(sim, { secondary: true }));
  assert.equal(again.filter((x) => x.type === 'overcharged').length, 1, 'and once again on the next hold');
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
  const hit = ev.find((e) => e.type === 'hit' && e.targetId === dart.id); // where the burst found the dart
  assert.ok(hit, 'the burst hurt the dart'); // and left it standing: explosive is weak on a light ship (matchups.js)
  assert.ok(burst.pos.distanceTo(hit.pos) < 12 + dart.radius + 1);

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
  ev = ev.concat(run(sim, 0.3, () => (park(sim, dart, new Vector3(0, 0, -150)), controls(sim, { secondary: true }))));
  ev = ev.concat(run(sim, DT, () => controls(sim)));
  assert.equal(swarm.charges, swarm.stats.charges);
  assert.ok(!ev.some((e) => e.type === 'missile' || e.type === 'burst'));
});

test('a lock held at death fires nothing from the wreck', () => {
  const sim = arena(['seeker']);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -250)));
  run(sim, 1, () => (park(sim, dart, new Vector3(0, 0, -250)), controls(sim, { secondary: true }, dart.flight.position)));
  assert.equal(sim.player.secondaries[0].phase, 'locked');
  killPlayer(sim, { secondary: true });
  const ev = run(sim, 2.5, () => controls(sim));
  assert.ok(!ev.some((e) => e.type === 'missile'), 'the release while dead fired nothing');
  const s = sim.player.secondaries[0];
  assert.equal(s.phase, 'idle');
  assert.equal(s.charges, s.stats.charges);
});

test('switching slots mid-hold drops the hold, and the still-held trigger does not fire the new weapon', () => {
  const sim = arena(['seeker', 'flak']);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -250)));
  run(sim, 1, () => (park(sim, dart, new Vector3(0, 0, -250)), controls(sim, { secondary: true }, dart.flight.position)));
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

test('a sector arms the loadout with full charges, and slots past the open count are not armed', () => {
  const next = mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'emp', level: 3 }, { id: 'flak', level: 5 }, null] });
  assert.deepEqual(createSim({ seed: 2, loadout: next }).player.secondaries.map((s) => [s.id, s.level, s.charges]), [['emp', 3, 1], ['flak', 5, 6]]);
  const one = mergeLoadout({ secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }, { id: 'flak', level: 5 }, null] });
  assert.deepEqual(createSim({ seed: 2, loadout: one }).player.secondaries.map((s) => s.id), ['seeker']);
});

test('each armed secondary keeps its loadout slot, so the number keys match the loadout screen', () => {
  const sim = createSim({ seed: 2, loadout: mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'seeker', level: 1 }, null, { id: 'emp', level: 4 }] }) });
  assert.deepEqual(sim.player.secondaries.map((s) => [s.id, s.slot]), [['seeker', 0], ['emp', 2]]);
});

test('smoke: 60 s of combat cycling every secondary stays sane', () => {
  for (const ids of [['seeker', 'swarm', 'lance'], ['flak', 'mines', 'emp']]) smokeSecondaries(ids);
});

/** 30 s of a sector-3 fight firing and switching between three secondaries. */
function smokeSecondaries(ids) {
  const sim = createSim({ seed: 2, loadout: mergeLoadout(loadout(...ids)), sector: { number: 3, boss: 'dreadnought' } });
  sim.invincible = true;
  for (let i = 0; i < 30 / DT; i++) {
    const e = sim.enemies[0];
    const c = controls(sim, { fire: true, secondary: i % 90 < 60, select: i % 300 === 0 ? (i / 300) % 3 : null, throttle: 1 }, e?.flight.position);
    sim.step(DT, c);
    for (const ev of sim.drainEvents()) assert.ok(EVENT_TYPES.includes(ev.type), `unknown event ${ev.type}`);
    sim.ordnance.forEachActive((o) => assert.ok(finite(o.pos) && finite(o.vel), `NaN on a ${o.kind}`));
    for (const ship of [sim.player, ...sim.enemies]) assert.ok(finite(ship.flight.position), `NaN on ${ship.role}`);
    for (const s of sim.player.secondaries) assert.ok(s.charges >= 0 && s.charges <= s.stats.charges);
  }
}
