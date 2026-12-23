// The ovarch's burst and its stream (the boss offence design, §3): the ring of acid from its sac, the arcs its glands
// feed, what stops it, and the escape it must always leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { ACID_STREAM, ACID_TELL, ROLE_STATS, SAC_TELL } from '../src/sim/ai.js';
import { CLING } from '../src/sim/cloud.js';
import { BURST, arcOf, sacOf, streamBite } from '../src/sim/ovarch.js';
import { difficulty } from '../src/sim/run.js';
import { SHIPS, shipStats } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls, landed } from './simkit.js';

const STATION = BOSS_PHASES.ovarch[0].range;
/** `ship` as built, flying for `side`. */
const shipAt = (ship, side) => shipStats({ ship, shipSeed: 0, fleet: {}, mastery: {}, side, standing: {} });
const ofType = (events, type) => events.filter((e) => e.type === type);

/** A quiet ovarch 260+ ahead of a stock player `d` from it, its burst due in `due`, everything else held off. */
function burstArena({ due = DT / 2, rocks, seed = 5, d = STATION, ship } = {}) {
  const sim = rocks ? createSim({ seed, environment: 'belt', bare: { rocks } }) : arena({}, {}, seed, ship ? { ship } : {});
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -d), 'ovarch'));
  sim.invincible = false;
  const dmg = sim.player.dmg;
  dmg.hull = dmg.hullMax = 10000;
  dmg.shield = dmg.shieldMax = 0;
  hush(boss);
  boss.ai.burst = due;
  return { sim, boss };
}
function hush(boss) { boss.ai.brood = boss.ai.clutch = boss.ai.spray = boss.ai.lob = boss.ai.burst = Infinity; }

const still = (sim) => () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };
function steps(sim, seconds, make = still(sim)) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make(i));
    for (const e of sim.drainEvents()) events.push({ ...e, t: sim.time });
  }
  return events;
}
const lost = (sim) => 10000 - sim.player.dmg.hull;
/** Fly straight away from the boss, boosting, the nose starting wherever it is. */
const flee = (sim, boss) => () => controls(sim, { aimDir: sim.player.flight.position.clone().sub(boss.flight.position).normalize(), throttle: 1, boost: true });
/** From the tell's start to the wall's end. */
const WHOLE = BURST.tell + BURST.reach / BURST.speed + 0.3;

test('it bursts every 14, 11 and 9 s by phase, its sac swelling BURST.tell first', () => {
  assert.deepEqual(BOSS_PHASES.ovarch.map((p) => p.burst), [14, 11, 9]);
  for (const phase of [1, 2, 3]) {
    const { sim, boss } = burstArena({ due: BURST.tell + 0.5 });
    sim.invincible = true;
    boss.phase = phase;
    const events = steps(sim, BURST.tell + 0.5 + BOSS_PHASES.ovarch[phase - 1].burst + 0.2);
    const tells = ofType(events, 'sacTell').map((e) => e.t), bursts = ofType(events, 'sacBurst').map((e) => e.t);
    assert.equal(bursts.length, 2, `phase ${phase}: ${bursts}`);
    assert.ok(Math.abs(bursts[1] - bursts[0] - BOSS_PHASES.ovarch[phase - 1].burst) < 0.05, `${bursts}`);
    assert.ok(Math.abs(bursts[0] - tells[0] - BURST.tell) < 0.05, `tell ${tells[0]}, burst ${bursts[0]}`);
  }
});

test('it holds still through the tell, so the gaps can be read', () => {
  const { sim, boss } = burstArena({ due: BURST.tell });
  steps(sim, DT);
  const q = boss.flight.quaternion.clone();
  sim.player.flight.position.set(300, 40, -200);
  steps(sim, BURST.tell - 4 * DT);
  assert.ok(boss.flight.quaternion.angleTo(q) < 0.02, `turned ${boss.flight.quaternion.angleTo(q)}`);
});

test('the wall hurts a pilot it crosses once, BURST.damage × the damage scale (about 100 at sector 6), and leaves acid on them', () => {
  const { sim, boss } = burstArena();
  sim.difficulty = difficulty(6);
  assert.ok(Math.abs(BURST.damage * sim.difficulty.damage - 100) < 8, 'about 100 at sector 6');
  const events = steps(sim, BURST.reach / BURST.speed + 0.2);
  assert.equal(ofType(events, 'sacBurst').length, 1);
  assert.ok(sim.player.acid > 0 && sim.player.acid <= CLING.time);
  const burn = lost(sim) - BURST.damage * sim.difficulty.damage;
  assert.ok(burn >= 0 && burn < 25, `lost ${lost(sim)}`);
  assert.equal(sim.hurtYou.by, boss.id);
});

test('it reaches BURST.reach from its sac: a pilot past it is left alone', () => {
  assert.ok(BURST.reach > STATION + 60);
  const { sim, boss } = burstArena();
  const out = sacOf(boss, new Vector3()).clone();
  sim.player.flight.position.copy(out).add(new Vector3(BURST.reach + 20, 0, 0));
  steps(sim, WHOLE);
  assert.equal(lost(sim), 0);
});

test('a rock between you and it takes the wall', () => {
  const at = new Vector3(0, 0, -STATION);
  const { sim: open } = burstArena({ rocks: [] });
  const sac = sacOf(burstArena({ rocks: [] }).boss, new Vector3());
  const rock = sac.clone().lerp(new Vector3(), 0.6);
  const { sim: rocky } = burstArena({ rocks: [{ pos: rock.toArray(), radius: 30 }] });
  steps(open, WHOLE);
  steps(rocky, WHOLE);
  assert.ok(lost(open) > 50, `open ${lost(open)}`);
  assert.equal(lost(rocky), 0, `behind a rock ${lost(rocky)}`);
  assert.ok(at);
});

test('each of the four arcs is fed by the gland nearest it: a dead gland is a gap, the others still a wall', () => {
  const { boss } = burstArena();
  const glands = boss.parts.filter((p) => p.role === 'gland');
  const normals = glands.map((g) => g.mount.normal);
  normals.forEach((n, k) => assert.equal(arcOf(normals, n.clone()), k, `gland ${k}'s own way`));
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 4; j++) {
      const { sim, boss: b } = burstArena();
      const g = b.parts.filter((p) => p.role === 'gland');
      for (const p of b.parts) if (p.role === 'plate') p.alive = false;
      g[k].alive = false;
      const way = g[j].mount.normal.clone().applyQuaternion(b.flight.quaternion);
      sim.player.flight.position.copy(sacOf(b, new Vector3())).addScaledVector(way, 250);
      steps(sim, WHOLE);
      if (j === k) assert.equal(lost(sim), 0, `gland ${k} dead: its arc is open`);
      else assert.ok(lost(sim) > 50, `gland ${k} dead: arc ${j} still hurts (${lost(sim)})`);
    }
  }
});

test('boosting straight out as the tell begins clears it, with no gap: every ship, from the station, on every side, 0.3 s to react', () => {
  assert.ok(Math.abs(STATION - 293) < 1);
  const sides = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [0, 1, 0], [0, -1, 0], [0.6, 0.6, -0.5]];
  const react = 0.3;
  for (const ship of Object.keys(SHIPS)) {
    for (const [k, side] of sides.entries()) {
      const nose = ['at', 'across'][k % 2 === 0 || ship === 'mattock' ? 0 : 1]; // nose on it is the worst: the turn costs
      const { sim, boss } = burstArena({ due: BURST.tell, ship: shipAt(ship, 'hegemony') });
      const out = new Vector3(...side).normalize(), p = sim.player.flight;
      p.position.copy(boss.flight.position).addScaledVector(out, STATION);
      const across = Math.abs(out.z) < 0.9 ? new Vector3(0, 0, 1).cross(out).normalize() : new Vector3(1, 0, 0);
      const way = nose === 'at' ? out.clone().negate() : across;
      p.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), way);
      p.velocity.copy(way).multiplyScalar(40);
      const run = flee(sim, boss);
      steps(sim, WHOLE, (i) => (i * DT < react ? controls(sim, { throttle: 0.6 }) : run()));
      assert.equal(lost(sim), 0, `${ship} from ${side}, nose ${nose}: lost ${lost(sim).toFixed(0)} at ${p.position.distanceTo(sacOf(boss, new Vector3())).toFixed(0)}`);
    }
  }
});

test('one tell at a time: no stream, lob or birth starts during the burst, and it waits for a stream', () => {
  const { sim, boss } = burstArena({ due: BURST.tell });
  sim.invincible = true;
  boss.phase = 3;
  boss.ai.spray = ACID_TELL + 0.1;
  boss.ai.lob = 0.6;
  boss.ai.brood = SAC_TELL + 0.1;
  const events = steps(sim, BURST.tell - 0.05);
  assert.deepEqual(['acid', 'spit', 'birth'].map((t) => ofType(events, t).length), [0, 0, 0]);
  assert.equal(ofType(steps(sim, BURST.reach / BURST.speed - 0.1), 'acid').length, 0, 'no stream while its wall is out');
  const b = burstArena({ due: BURST.tell + 0.2 });
  b.sim.invincible = true;
  b.boss.phase = 3;
  b.boss.ai.spray = ACID_TELL;
  const order = steps(b.sim, 14).filter((e) => ['acid', 'sacTell'].includes(e.type));
  assert.equal(order[0].type, 'acid');
  assert.ok(order[1].t - order[0].t >= ACID_STREAM.time - 0.05, 'the tell waits out the stream');
});

test('a lob already lit when the burst\'s tell begins is still hurled', () => {
  const { sim, boss } = burstArena({ due: BURST.tell + 0.2 });
  boss.ai.lob = 0.4; // lit, 0.4 s before it leaves
  const events = steps(sim, 0.6);
  assert.equal(ofType(events, 'sacTell').length, 1);
  assert.equal(ofType(events, 'spit').length, 1);
});

test('a dead ovarch takes its wall with it', () => {
  const { sim, boss } = burstArena();
  assert.equal(ofType(steps(sim, 0.4), 'sacBurst').length, 1);
  boss.alive = false;
  steps(sim, WHOLE); // long past when its wall would have met them
  assert.equal(lost(sim), 0);
});

test('the next ovarch, on a later lap, bursts on its own clock', () => {
  const { sim, boss } = burstArena();
  sim.difficulty = difficulty(30);
  boss.alive = false;
  sim.boss = null;
  const second = landed(sim.spawnBoss(new Vector3(0, 0, -STATION), 'ovarch'));
  assert.ok(second, 'a second boss of the same kind');
  hush(second);
  second.ai.burst = 1;
  const events = steps(sim, WHOLE + 1);
  assert.equal(ofType(events, 'sacBurst').length, 1);
  const wall = BURST.damage * sim.difficulty.damage;
  assert.ok(lost(sim) > wall && lost(sim) < wall * 1.4, `one wall and its cling, at the later lap's scale: ${lost(sim)}`);
});

test('it streams from phase 2, dealing its damage across the sweep, about 60 at sector 6 and no more', () => {
  assert.deepEqual(BOSS_PHASES.ovarch.map((p) => Number.isFinite(p.spray)), [false, true, true]);
  assert.ok(Math.abs(ACID_STREAM.most * difficulty(6).damage - 60) < 5);
  const ai = { dealt: 0 };
  let total = 0, step = 0;
  for (let i = 0; i < 600; i++) {
    const a = streamBite(ai, DT, ACID_STREAM);
    total += a;
    step = Math.max(step, a);
  }
  assert.ok(Math.abs(total - ACID_STREAM.most) < 1e-9, `${total}`);
  assert.ok(step <= ACID_STREAM.dps * DT + 1e-9, 'a step at a time, not all at once');
  assert.ok(ROLE_STATS.ovarch);
});

test('a covered gland is marked from the start, a bare or dead one is not', async () => {
  const { coveredGlands } = await import('../src/ui/ovarchmarks.js');
  const { sim, boss } = burstArena({ due: Infinity });
  const plates = boss.parts.filter((p) => p.role === 'plate');
  assert.equal(coveredGlands(sim).length, 4);
  plates[0].alive = false;
  assert.equal(coveredGlands(sim).length, 3);
  sim.player.flight.position.set(0, 0, 2000);
  assert.equal(coveredGlands(sim).length, 0, 'far off, none');
});

test('drawn, its sac and jaws open as asked and close in their own time, not in a frame', async () => {
  const { easeShut } = await import('../src/render/ships.js');
  const shown = { at: 0, swell: 0, gape: 0, burst: 0 };
  easeShut(shown, 1, 1, 1, 1);
  assert.deepEqual([shown.swell, shown.gape, shown.burst], [1, 1, 1]);
  easeShut(shown, 1 + DT, 0, 0, 0);
  assert.ok(shown.gape > 0.9 && shown.swell > 0.9 && shown.burst > 0.9, `${shown.gape}`);
  easeShut(shown, 3, 0, 0, 0);
  assert.deepEqual([shown.swell, shown.gape, shown.burst], [0, 0, 0]);
});
