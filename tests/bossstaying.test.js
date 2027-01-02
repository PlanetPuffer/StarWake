// A boss's hull in the sim: it hardens under heavy fire, seals at its phase marks and tears by its guards' shares (the
// boss presence design, §3). The rules themselves: staying.test.js; how long the fights come out: bosstime.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES, GUARD_TEARS } from '../src/sim/boss.js';
import { FADES, SIZES } from '../src/sim/parthold.js';
import { SEAL_TIME } from '../src/sim/staying.js';
import { guardsNow } from '../src/sim/stages.js';
import { DT, arena, controls, landed, openDoors, run } from './simkit.js';

const BOSSES = Object.keys(BOSS_PHASES);
const ofType = (events, type) => events.filter((e) => e.type === type);

/** `role`, still and quiet, its shield down and kept down, 300 ahead: `{ sim, boss, hit, wait }`. */
function stage(role) {
  const sim = arena();
  const boss = openDoors(landed(sim.spawnBoss(new Vector3(0, 0, -300), role)));
  const still = () => { for (const e of sim.enemies) e.stun = 1000; if (boss.dmg.shieldMax) boss.dmg.shield = 0; };
  still();
  const step = (seconds) => run(sim, seconds, () => { still(); return controls(sim); });
  /** `damage` in a blast set off on `ship` alone. */
  const hit = (ship, damage, damageKind = null) => {
    sim.ordnance.spawn({ kind: 'flak', pos: ship.flight.position.clone(), vel: new Vector3(0, 0, -1), damage, blast: 0.5, fuse: 0, life: 0.001, owner: 'player', damageKind });
    return step(DT * 2);
  };
  return { sim, boss, hit, wait: step, guards: guardsNow(boss) };
}
const bare = (guards) => { for (const g of guards) g.alive = false; };
const share = (boss) => boss.dmg.hull / boss.dmg.hullMax;

test('every boss carries what makes it last: its knee, its marks where its phases change; in the early sectors nothing else in the sim does', () => {
  for (const role of BOSSES) {
    const { sim, boss } = stage(role);
    assert.ok(boss.dmg.staying.knee > 0, role);
    assert.deepEqual(boss.dmg.staying.marks, BOSS_PHASES[role].slice(1).map((p) => p.at));
    assert.equal(boss.dmg.staying.full, boss.dmg.hullMax);
    for (const e of [sim.player, ...(boss.split ? [] : boss.parts)]) assert.equal(e.dmg.staying, null, `${role}: its ${e.role}`); // a body hardens as its boss would (manybodies.test.js)
  }
  const sim = arena();
  const cap = sim.warpCapital(new Vector3(0, 0, -900), sim.player.flight.quaternion.clone(), 'meridian', { parts: true, arrived: true });
  assert.ok(cap.parts.length > 0);
  for (const p of cap.parts) assert.equal(p.dmg.staying, null, "a capital's parts");
});

test('from sector 4 on the parts parthold.js names harden too, with no marks to seal at; the other parts of bosses, and a capital\'s, in no sector', () => {
  const hard = new Set();
  for (const sector of [FADES.none, FADES.none + 1, FADES.whole, 12]) {
    for (const role of BOSSES) {
      const sim = arena();
      sim.sector = sector;
      const boss = landed(sim.spawnBoss(new Vector3(0, 0, -300), role));
      for (const p of boss.split ? [] : boss.parts) {
        const s = p.dmg.staying, which = `${role}: its ${p.role} at sector ${sector}`;
        assert.equal(s !== null, p.role in SIZES && sector > FADES.none, which);
        if (!s) continue;
        assert.deepEqual([s.full, s.marks.length, s.part], [p.dmg.hullMax, 0, true], which);
        hard.add(role);
      }
    }
    const sim = arena();
    sim.sector = sector;
    const cap = sim.warpCapital(new Vector3(0, 0, -900), sim.player.flight.quaternion.clone(), 'meridian', { parts: true, arrived: true });
    for (const p of cap.parts) assert.equal(p.dmg.staying !== null, p.role in SIZES && sector > FADES.none, `a capital's ${p.role} at sector ${sector}`);
  }
  assert.ok(hard.has('barge'));
});

test('a burst that would have taken the carrier down stops at its mark, and the hull is sealed there', () => {
  const { sim, boss, hit, wait, guards } = stage('carrier');
  bare(guards);
  const ev = hit(boss, 1e9);
  assert.equal(share(boss), 0.65);
  assert.equal(boss.phase, 2);
  assert.deepEqual(ofType(ev, 'bossPhase').map((e) => e.phase), [2]);
  assert.deepEqual(ofType(ev, 'bossSeal').map((e) => [e.id, e.role]), [[boss.id, 'carrier']]);
  hit(boss, 1e9);
  assert.equal(share(boss), 0.65, 'sealed');
  const ended = ofType(wait(SEAL_TIME), 'bossUnseal');
  assert.deepEqual(ended.map((e) => [e.id, e.torn]), [[boss.id, false]]);
  boss.dmg.staying.heat = 0;
  bare(guardsNow(boss));
  hit(boss, 1e9);
  assert.equal(share(boss), 0.3);
  assert.equal(boss.phase, 3);
  wait(SEAL_TIME + DT);
  boss.dmg.staying.heat = 0;
  hit(boss, 1e9);
  assert.equal(boss.alive, false, 'nothing seals its last');
  assert.equal(sim.boss, null);
});

test('while it is sealed its parts can still be hurt, and a guard lost then tears its share as the seal ends', () => {
  const { sim, boss, hit, wait } = stage('dreadnought');
  const rack = boss.parts.find((p) => p.role === 'rack');
  boss.dmg.hull = 0.65 * boss.dmg.hullMax + 1;
  hit(boss, 100);
  assert.ok(boss.dmg.staying.seal > 0);
  const { hull } = boss.dmg;
  rack.dmg.shield = 0;
  rack.dmg.hull = 1;
  const up = rack.mount.up;
  sim.projectiles.spawn({ pos: rack.flight.position.clone().addScaledVector(up, 40), vel: up.clone().multiplyScalar(-500), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  wait(0.3);
  assert.equal(rack.alive, false);
  assert.equal(boss.dmg.hull, hull, 'nothing off it yet');
  const ev = wait(SEAL_TIME);
  assert.deepEqual(ofType(ev, 'bossUnseal').map((e) => e.torn), [true]);
  assert.ok(Math.abs(hull - boss.dmg.hull - (GUARD_TEARS / 3) * boss.dmg.hullMax) < 1e-6);
  assert.equal(boss.dmg.staying.torn, 0);
});

test("all a boss's guards together (its first stage's, in a fight in stages) tear 12% of its hull off it, none of it past a mark", () => {
  for (const role of BOSSES.filter((r) => !['prism', 'arsenal', 'ghost', 'devilfish', 'droneswarm', 'organ', 'barge', 'greatgate'].includes(r))) { // an Arsenal's frames tear their own (arsenalwaves.test.js), a Ghost's and an Organ's parts guard nothing, nor do a Gate's, which has no seal (gate.test.js), and a Swarm's command drones are its hull
    const { sim, boss, wait, guards } = stage(role);
    assert.ok(guards.length > 0, role);
    wait(DT);
    for (const p of sim.debris.pieces) p.alive = false; // no orb in a shot's way
    for (const g of guards) {
      if (g.mount.under) g.mount.under.alive = false; // an ovarch's plate over its gland
      g.dmg.shield = 0;
      g.dmg.hull = 1;
      const { up } = g.mount;
      sim.projectiles.spawn({ pos: g.flight.position.clone().addScaledVector(up, 30), vel: up.clone().multiplyScalar(-500), damage: 10, owner: 'player', life: 1, radius: 0.6 });
      wait(0.3);
      assert.equal(g.alive, false, `${role}: a guard stood`);
    }
    assert.ok(Math.abs(1 - share(boss) - GUARD_TEARS) < 1e-6, `${role}: ${1 - share(boss)}`);
  }
  const { sim, boss, wait, guards } = stage('carrier'), turret = guards[0];
  boss.dmg.hull = 0.66 * boss.dmg.hullMax;
  turret.dmg.shield = 0;
  turret.dmg.hull = 1;
  sim.projectiles.spawn({ pos: turret.flight.position.clone().addScaledVector(turret.mount.up, 30), vel: turret.mount.up.clone().multiplyScalar(-500), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  wait(0.3);
  assert.equal(share(boss), 0.65);
  assert.equal(boss.phase, 2);
});

test('a strong or weak hit reads as one on a soft hull and a hardened one alike, and dull only on a sealed one', () => {
  const { sim, boss, hit } = stage('carrier');
  const on = (events, ship) => ofType(events, 'hit').filter((e) => e.targetId === ship.id).map((e) => e.effect);
  const kinds = { explosive: 'strong', energy: null, acid: 'weak' };
  const read = (hull, said) => { for (const kind of Object.keys(kinds)) assert.deepEqual(on(hit(boss, 1, kind), boss), [said(kind)], `${kind} on a ${hull} hull`); };
  read('soft', (kind) => kinds[kind]);
  hit(boss, 1000);
  assert.equal(boss.dmg.staying.hard, true);
  read('hardened', (kind) => kinds[kind]);
  assert.equal(boss.dmg.staying.hard, true);
  boss.dmg.hull = 0.65 * boss.dmg.hullMax + 0.01;
  hit(boss, 1000);
  assert.ok(boss.dmg.staying.seal > 0);
  read('sealed', () => 'sealed');
  boss.dmg.shield = 100;
  sim.ordnance.spawn({ kind: 'flak', pos: boss.flight.position.clone(), vel: new Vector3(0, 0, -1), damage: 1, blast: 0.5, fuse: 0, life: 0.001, owner: 'player' });
  assert.deepEqual(on(run(sim, DT, () => controls(sim)), boss), [null], 'on its shield');
  const [bay] = guardsNow(boss);
  bay.dmg.shield = 0;
  assert.equal(on(hit(bay, 1, 'explosive'), bay).at(-1), 'strong', 'on a part');
});

test("a prism never seals: at 60% it comes apart at once, into three ships that harden as it does", () => {
  const { boss, hit, wait } = stage('prism');
  boss.dmg.hull = 0.6 * boss.dmg.hullMax + 1;
  const ev = hit(boss, 1000);
  assert.deepEqual(ofType(ev, 'bossPhase').map((e) => e.phase), [2]);
  assert.equal(ofType(ev, 'bossSeal').length, 0);
  assert.equal(boss.dmg.staying.seal, 0);
  wait(DT);
  assert.ok(boss.split);
  for (const s of boss.split.bodies) assert.deepEqual([s.dmg.staying.knee, s.dmg.staying.marks], [boss.dmg.staying.knee, []]);
});

test("a plain enemy of a boss's role, no boss, loses its guards' tears and changes phase unsealed", () => {
  const sim = arena();
  const ship = landed(sim.spawnEnemy('carrier', new Vector3(0, 0, -300)));
  assert.equal(ship.dmg.staying, null);
  const [turret] = guardsNow(ship);
  ship.dmg.hull = 0.66 * ship.dmg.hullMax;
  turret.dmg.shield = 0;
  turret.dmg.hull = 1;
  sim.projectiles.spawn({ pos: turret.flight.position.clone().addScaledVector(turret.mount.up, 30), vel: turret.mount.up.clone().multiplyScalar(-500), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.3, () => controls(sim));
  assert.equal(turret.alive, false);
  assert.ok(Math.abs(ship.dmg.hull / ship.dmg.hullMax - (0.66 - GUARD_TEARS / 4)) < 1e-6);
});

test('a boss staged into a phase (a show, a test) is not sealed there', () => {
  const { sim, boss } = stage('devilfish');
  boss.dmg.hull = 0.5 * boss.dmg.hullMax;
  sim.updateBossPhase();
  assert.equal(boss.phase, 2);
  assert.equal(boss.dmg.staying.seal, 0);
});
