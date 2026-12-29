// The maelstrom (the Maelstrom's design): an armoured warship with three arms round a black ball, its turrets and
// clamps, its station, and its breath (src/sim/maelstromfight.js): the orbs, the arms and the beams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { ARMS, BALL, RADIUS, UNIT } from '../src/gen/warships/maelstrom.js';
import { HOUSE } from '../src/gen/warships/maelstromgun.js';
import { BOSS_ARMOR, BOSS_PHASES, GUARD_TEARS, hullGap } from '../src/sim/boss.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { AIMED, BALL_AT, BEAM, BOW, BREATH, COUNTS, WILD, ballOf, drawCount, layVolley, lineNear } from '../src/sim/maelstromfight.js';
import { solidGap } from '../src/sim/solids.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed } from './simkit.js';

const SEEDS = Array.from({ length: 20 }, (_, i) => i);

/** A maelstrom landed `at`, in a quiet arena, the player mortal with a deep hull and no shield. */
function maelArena({ seed = 5, at = new Vector3(0, 0, -450) } = {}) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(at, 'maelstrom'));
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e5;
  d.shield = d.shieldMax = 0;
  sim.drainEvents();
  return { sim, boss, turrets: boss.parts.filter((p) => p.role === 'turret'), clamps: boss.parts.filter((p) => p.role === 'clamp') };
}
const steps = (sim, seconds, make = () => controls(sim)) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, make(i)); events.push(...sim.drainEvents()); }
  return events;
};
function shootAt(sim, from, at, damage) {
  const dir = at.clone().sub(from).normalize();
  sim.projectiles.spawn({ pos: from.clone(), vel: dir.multiplyScalar(800), damage, owner: 'player', life: 1, radius: 0.6 });
  return steps(sim, 12 * DT);
}

test('a maelstrom is 100 across its radius, bigger than every ship but the Ironmaw, the warships, the Gate and the living hull', () => {
  const biggest = Math.max(...Object.entries(ROLE_RADIUS).filter(([role]) => !/^(great)?gate/.test(role) && !['maelstrom', 'airfield', 'ironmaw', 'carrier', 'dreadnought', 'arsenal', 'devilfish', 'stormfort', 'organ', 'barge', 'prism', 'lancer', 'guard', 'splinter', 'livinghull'].includes(role)).map(([, [, hi]]) => hi));
  const p = planShip(createRng(1), 'maelstrom'); // (an airfield is no ship)
  assert.equal(p.radius, 100);
  assert.ok(p.radius > biggest && p.radius < ROLE_RADIUS.ironmaw[0]);
});

test('it is a warship drawn whole: three arms a third of a turn apart, a clamp on each, and six turrets, two up, two out and two down', () => {
  const p = planShip(createRng(1), 'maelstrom');
  assert.equal(p.design, 'maelstrom');
  const turrets = p.mounts.filter((m) => m.kind === 'turret'), clamps = p.mounts.filter((m) => m.kind === 'clamp');
  assert.equal(turrets.length, 6);
  assert.equal(clamps.length, 3);
  assert.equal(turrets.filter((m) => m.normal[1] > 0.9).length, 2, 'on the shoulders');
  assert.equal(turrets.filter((m) => Math.abs(m.normal[0]) > 0.9).length, 2, 'on the flanks');
  assert.equal(turrets.filter((m) => m.normal[1] < -0.9).length, 2, 'under the belly');
  for (const m of turrets) assert.equal(m.size, HOUSE.radius / RADIUS);
  const round = clamps.map((m) => Math.atan2(m.normal[0], m.normal[1]));
  round.forEach((a, i) => assert.ok(Math.abs(Math.cos(a - ARMS[i]) - 1) < 1e-9, `arm ${i + 1} at ${(a * 180) / Math.PI}`));
  for (const m of clamps) assert.ok(m.pos[2] < -0.4 * p.radius, 'out along its arm, by the ball');
});

test('its hit shape holds the ball, the body and the arms, and not the open space between the arms', () => {
  const { boss } = maelArena({ at: new Vector3() });
  const at = (x, y, z) => new Vector3(x, y, z).multiplyScalar(UNIT).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
  const round = (a, r, z) => at(Math.sin(a) * r, Math.cos(a) * r, z);
  assert.ok(hullGap(boss, at(0, 0, BALL.z)) < 0, 'the ball');
  assert.ok(hullGap(boss, at(0, 0, 4)) < 0, 'the body');
  for (const a of ARMS) {
    for (const z of [-10.5, -3]) assert.ok(hullGap(boss, round(a, 4.4, z)) < 0, `the arm at ${z}`);
    assert.ok(hullGap(boss, round(a + Math.PI / 3, 4.4, -10.5)) > 0, 'between two arms, ahead');
    assert.ok(hullGap(boss, round(a + Math.PI / 3, 4.4, BALL.z)) > 0, 'between two arms, at the ball');
  }
});

test('it arrives with its nine parts, ten ships, and while a clamp stands its hull is armoured; each clamp torn off tears into it', () => {
  const { sim, boss, turrets, clamps } = maelArena();
  assert.equal(turrets.length, 6);
  assert.equal(clamps.length, 3);
  assert.equal(sim.enemies.length, 10);
  for (const t of turrets) assert.ok(Math.abs(t.radius - HOUSE.radius) < 1e-9, 'a turret at its scale');
  const before = boss.dmg.hull, hull = boss.flight.position.clone().add(new Vector3(0, 30, 0));
  shootAt(sim, hull.clone().add(new Vector3(0, 60, 0)), boss.flight.position, 40); // light enough to land in full (see staying.js)
  assert.ok(Math.abs(before - boss.dmg.hull - 40 * BOSS_ARMOR) < 1e-6, `took ${before - boss.dmg.hull}`);
  for (const [k, c] of clamps.entries()) {
    const was = boss.dmg.hull;
    c.dmg.hull = 1;
    shootAt(sim, c.flight.position.clone().addScaledVector(c.mount.up, 30), c.flight.position, 10);
    assert.equal(c.alive, false, `clamp ${k} fell`);
    assert.ok(Math.abs(was - boss.dmg.hull - (GUARD_TEARS / clamps.length) * boss.dmg.hullMax) < 1e-6, `clamp ${k} tore ${was - boss.dmg.hull}`);
  }
  const was = boss.dmg.hull;
  shootAt(sim, hull.clone().add(new Vector3(0, 60, 0)), boss.flight.position, 10);
  assert.ok(Math.abs(was - boss.dmg.hull - 10) < 1e-6, 'no longer armoured');
});

test('it holds station with its bow on you, coming about upright: far off it drifts after you, near it holds', () => {
  const far = maelArena({ at: new Vector3(0, 0, -1200) });
  steps(far.sim, 3, () => {
    far.sim.player.flight.position.set(0, 0, 0);
    return controls(far.sim);
  });
  assert.ok(far.boss.flight.velocity.z > 1, `closing: ${far.boss.flight.velocity.z.toFixed(2)}`);
  const near = maelArena();
  near.boss.flight.velocity.set(0, 0, 0);
  const at = new Vector3(400, 200, -450); // abeam of it and above
  steps(near.sim, 12, () => {
    near.sim.player.flight.position.copy(at);
    near.sim.player.flight.velocity.set(0, 0, 0);
    return controls(near.sim);
  });
  const bow = new Vector3(0, 0, -1).applyQuaternion(near.boss.flight.quaternion);
  assert.ok(bow.angleTo(at.clone().sub(near.boss.flight.position)) < BOW.open, `bow ${(bow.angleTo(at.clone().sub(near.boss.flight.position)) * 180 / Math.PI).toFixed(0)}° off`);
  const right = new Vector3(1, 0, 0).applyQuaternion(near.boss.flight.quaternion);
  assert.ok(Math.abs(right.y) < 0.02, `upright: ${right.y.toFixed(3)}`);
  assert.ok(near.boss.flight.velocity.length() < 1, 'held');
});

test("its turrets fire faster as it is hurt, by its phase's fire", () => {
  assert.deepEqual(BOSS_PHASES.maelstrom.map((p) => p.fire), [1, 0.7, 0.5]);
  assert.deepEqual(BOSS_PHASES.maelstrom.map((p) => p.at), [1, 0.6, 0.3]);
  assert.deepEqual(BOSS_PHASES.maelstrom.map((p) => [p.orbs, p.closed]), [[2, 5], [3, 5], [4, 4]]);
  assert.equal(ROLE_STATS.clamp.guard, true);
});

test("each stage's counts come out as the owner's table, and never outside it", () => {
  assert.deepEqual(COUNTS, [
    [[3, 0.7], [4, 0.15], [5, 0.1], [6, 0.05]],
    [[6, 0.6], [7, 0.15], [8, 0.12], [9, 0.13]],
    [[12, 0.6], [13, 0.2], [14, 0.12], [15, 0.08]],
  ]);
  const rng = createRng(3), draws = 20000;
  COUNTS.forEach((row, i) => {
    const seen = new Map();
    for (let k = 0; k < draws; k++) {
      const n = drawCount(i + 1, rng);
      seen.set(n, (seen.get(n) ?? 0) + 1);
    }
    assert.deepEqual([...seen.keys()].sort((a, b) => a - b), row.map(([n]) => n));
    for (const [n, chance] of row) assert.ok(Math.abs(seen.get(n) / draws - chance) < 0.012, `stage ${i + 1}, ${n}: ${(seen.get(n) / draws).toFixed(3)} of ${chance}`);
  });
});

const BALL_HERE = new Vector3(0, 0, -59.4), BOW_WAY = new Vector3(0, 0, -1);
/** Volleys at every count of every stage, `n` of each, from `seed`: a player `d` out, anywhere within 80° of its bow. */
function* volleys(n = 60, seed = 7) {
  const rng = createRng(seed), where = createRng(seed + 1);
  for (const [i, row] of COUNTS.entries()) {
    for (const [count] of row) {
      let door = null;
      for (let k = 0; k < n; k++) {
        const d = where.range(150, 900), off = where.range(0, 1.4), round = where.range(0, 2 * Math.PI);
        const from = new Vector3(Math.sin(off) * Math.cos(round), Math.sin(off) * Math.sin(round), -Math.cos(off)).multiplyScalar(d).add(BALL_HERE);
        const lead = from.clone().add(new Vector3(where.range(-60, 60), where.range(-60, 60), where.range(-60, 60)));
        const was = door, laid = layVolley({ ball: BALL_HERE, bow: BOW_WAY, lead, from, count, stage: i + 1, rng, door });
        door = laid.door;
        yield { stage: i + 1, count, from, lead, was, ...laid };
      }
    }
  }
}
const around = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('every volley has its count, the aimed beams first on your lead and its ring; its door a quarter turn or more from the last', () => {
  for (const v of volleys()) {
    assert.equal(v.beams.length, v.count, `stage ${v.stage}`);
    const aimed = 1 + AIMED.angles[v.stage - 1].length;
    assert.equal(v.beams.filter((b) => !b.wild).length, Math.min(aimed, v.count));
    assert.equal(aimed, [3, 6, 6][v.stage - 1]);
    if (v.was !== null) assert.ok(around(v.door, v.was) >= Math.PI / 2 - 1e-9, 'the door moved');
    for (const b of v.beams) assert.ok(b.dir.angleTo(BOW_WAY) <= BOW.beam + 1e-6, `${(b.dir.angleTo(BOW_WAY) * 180 / Math.PI).toFixed(1)}° off the bow`);
  }
});

test('the door is open: no beam passes through it or within 25 of the way there; wild beams cross wide of you, inside the cone', () => {
  for (const v of volleys()) {
    const centre = BALL_HERE.clone().addScaledVector(v.beams[0].dir, 1); // on the line to the lead point
    const axis = centre.sub(BALL_HERE).normalize();
    const u = new Vector3(0, 1, 0).cross(axis).normalize(), w = axis.clone().cross(u);
    // The lead the pattern is laid round: the plane square to the middle beam, where the ring's radius puts the others.
    const ringed = v.beams[1].dir, far = AIMED.ring / Math.tan(ringed.angleTo(axis));
    const middle = BALL_HERE.clone().addScaledVector(axis, far);
    const at = (dir) => {
      const hit = BALL_HERE.clone().addScaledVector(dir, far / dir.dot(axis)).sub(middle);
      return { r: hit.length(), a: Math.atan2(hit.dot(w), hit.dot(u)) };
    };
    for (const b of v.beams) {
      const { r, a } = at(b.dir);
      if (r > 1) assert.ok(around(a, v.door) >= (b.wild ? WILD.keep : AIMED.door) - 1e-6, `stage ${v.stage}, ${b.wild ? 'wild' : 'aimed'} at ${(around(a, v.door) * 180 / Math.PI).toFixed(0)}° from the door`);
      if (b.wild) {
        assert.ok(r >= WILD.cross[0] - 1e-6 && r <= WILD.cross[1] + 1e-6, `wild crosses ${r.toFixed(1)} out`);
        assert.ok(b.dir.angleTo(BOW_WAY) <= WILD.cone + 1e-6, 'inside its cone');
        const exit = middle.clone().addScaledVector(u, AIMED.ring * Math.cos(v.door)).addScaledVector(w, AIMED.ring * Math.sin(v.door));
        assert.ok(lineNear(BALL_HERE, b.dir, v.from, exit) >= WILD.path - 1e-6, 'clear of your way out');
      }
    }
  }
});

test('a lead right by the ball, or behind it, gets a full volley and no beam more than 70° off the bow', () => {
  const where = createRng(31), rng = createRng(32);
  for (const d of [0, 0.5, 5, 15, 30, 60, 100]) {
    for (const [i, row] of COUNTS.entries()) {
      for (const [count] of row) {
        for (let k = 0; k < 20; k++) {
          const lead = new Vector3(where.range(-1, 1), where.range(-1, 1), where.range(-1, 1)).setLength(d).add(BALL_HERE);
          // where you are: from just off the ball out, ahead of it, running at it
          const from = new Vector3(where.range(-1, 1), where.range(-1, 1), where.range(-1, 1)).setLength(where.range(20, 120)).add(lead);
          if (from.distanceTo(BALL_HERE) < 40) from.sub(BALL_HERE).setLength(40).add(BALL_HERE);
          const { beams } = layVolley({ ball: BALL_HERE, bow: BOW_WAY, lead, from, count, stage: i + 1, rng });
          assert.equal(beams.length, count, `stage ${i + 1}, ${d} out`);
          for (const b of beams) assert.ok(b.dir.angleTo(BOW_WAY) <= BOW.beam + 1e-6, `${(b.dir.angleTo(BOW_WAY) * 180 / Math.PI).toFixed(1)}° off, ${d} out`);
        }
      }
    }
  }
});

test('a string for a squadmate comes on top of yours', () => {
  const sim = bossSim({ boss: 'maelstrom', ahead: 450, sector: 8 });
  sim.invincible = true;
  let both = false, hers = false;
  for (let i = 0; i < Math.round(60 / DT) && !both; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const told = sim.debris.pieces.filter((p) => p.alive && p.mode === 'tell');
    if (told.some((p) => p.mark)) { hers = true; both = told.some((p) => !p.mark); }
  }
  assert.ok(hers, 'one went for a squadmate');
  assert.ok(both, 'and yours with it');
});

test('its first string is not lost while it is still jumping in', () => {
  const sim = arena({}, {}, 5);
  sim.invincible = true;
  sim.spawnBoss(new Vector3(0, 0, -450), 'maelstrom');
  const boss = sim.boss;
  let flung = 0;
  for (let i = 0; i < Math.round(6 / DT) && !flung; i++) {
    sim.step(DT, controls(sim));
    flung += sim.drainEvents().filter((e) => e.type === 'debrisFling').length;
    if (boss.arrival > 0) assert.equal(boss.ai.flung ?? 0, 0, 'no string spent on the way in');
  }
  assert.ok(flung > 0);
});

test('the same seed draws the same volleys', () => {
  const run = () => [...volleys(5, 11)].map((v) => v.beams.map((b) => b.dir.toArray()));
  assert.deepEqual(run(), run());
});

/** A maelstrom's fight on to the step `until` holds (the player held `at`, unhurt); the step's events and all before. */
function until(m, done, at = new Vector3(0, 0, 0), seconds = 60) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT) && !done(); i++) {
    m.sim.invincible = true;
    m.sim.player.flight.position.copy(at);
    m.sim.player.flight.velocity.set(0, 0, 0);
    m.sim.step(DT, controls(m.sim));
    events.push(...m.sim.drainEvents());
  }
  assert.ok(done(), 'it came');
  return events;
}
const mine = (m) => m.sim.lines.filter((l) => l.ship === m.boss);
const solidsOf = (boss) => boss.hull.solids.slice(boss.plan.boxes.length, boss.plan.boxes.length + 9);
/** How near the line from `from` along `dir` comes to solid `s` of a ship (its frame carried by `f`), looked at every half unit. */
function nearSolid(f, s, from, dir) {
  const back = f.quaternion.clone().invert(), start = from.clone().sub(f.position).applyQuaternion(back), way = dir.clone().applyQuaternion(back);
  const at = new Vector3();
  let best = Infinity;
  for (let t = 0; t <= 200; t += 0.5) best = Math.min(best, solidGap(s, at.copy(start).addScaledVector(way, t)));
  return best;
}

test('its arms swing open before its lines, its turrets silent; no beam meets an arm, and it holds its heading till the last is out', () => {
  for (const broken of [false, true]) {
    const m = maelArena({ at: new Vector3(0, 0, -450) });
    if (broken) { m.clamps[1].alive = false; }
    for (let volley = 0; volley < 6; volley++) {
      until(m, () => mine(m).length > 0);
      assert.equal(m.boss.ai.mode, 'volley');
      const heading = m.boss.flight.quaternion.clone(), arms = [...m.boss.ai.arms];
      assert.ok(arms.every((a, i) => (broken && i === 1 ? a > 0.99 : Math.abs(a - 46 / 66) < 0.05)), `arms ${arms}`);
      for (const line of mine(m)) {
        for (const s of solidsOf(m.boss)) assert.ok(nearSolid(m.boss.flight, s, line.from, line.dir) >= BEAM.width, 'clear of every arm');
      }
      while (mine(m).length) {
        m.sim.player.flight.position.set(250, 150, -200); // you make off to one side: it may not turn after you
        m.sim.invincible = true;
        m.sim.step(DT, controls(m.sim));
        m.sim.drainEvents();
        assert.ok(m.boss.flight.quaternion.angleTo(heading) < 1e-9, 'held');
        assert.deepEqual(m.boss.ai.arms, arms);
      }
    }
  }
});

test('two volleys an opening, a clear second between with nothing left of the first, then the arms shut', () => {
  const m = maelArena({ at: new Vector3(0, 0, -450) });
  const events = [];
  let emptyFrom = null, gap = null, opened = false;
  for (let i = 0; i < Math.round(20 / DT); i++) {
    m.sim.player.flight.position.set(0, 0, 0);
    m.sim.invincible = true;
    m.sim.step(DT, controls(m.sim));
    events.push(...m.sim.drainEvents().filter((e) => e.type === 'maelstrom').map((e) => e.what));
    if (m.boss.ai.mode === 'clear') {
      assert.equal(mine(m).length, 0, 'no line or beam in the air');
      emptyFrom ??= m.sim.time;
    } else if (emptyFrom !== null && gap === null) gap = m.sim.time - emptyFrom;
    if (m.boss.ai.mode === 'close') opened = true;
    if (opened && m.boss.ai.mode === 'closed') break;
  }
  assert.deepEqual(events, ['draw', 'open', 'volley', 'beams', 'volley', 'beams', 'close']);
  assert.ok(Math.abs(gap - BREATH.clear) < 2 * DT, `clear for ${gap}`);
  assert.equal(m.boss.ai.arms.every((a) => a === 0), true, 'shut');
});

test('its turrets fire while its arms are shut, and none while they are open', () => {
  const m = maelArena({ at: new Vector3(0, 0, -450) });
  const shots = { closed: 0, open: 0 };
  for (let i = 0; i < Math.round(30 / DT); i++) {
    m.sim.player.flight.position.set(0, 100, 0);
    m.sim.invincible = true;
    m.sim.step(DT, controls(m.sim));
    const silent = m.boss.ai.silent;
    for (const e of m.sim.drainEvents()) if (e.type === 'shot' && m.turrets.some((t) => t.id === e.id)) shots[silent ? 'open' : 'closed']++;
  }
  assert.ok(shots.closed > 10, `${shots.closed} shut`);
  assert.equal(shots.open, 0);
});

test('from further than 60° off its bow its arms stay shut until it has come round; its turrets and orbs go on', () => {
  const m = maelArena({ at: new Vector3() });
  m.boss.flight.quaternion.identity();
  const events = [];
  let late = 0;
  for (let i = 0; i < Math.round(45 / DT); i++) { // you hold dead astern of it, however it turns
    m.sim.player.flight.position.set(0, 0, 400).applyQuaternion(m.boss.flight.quaternion);
    m.sim.invincible = true;
    m.sim.step(DT, controls(m.sim));
    const now = m.sim.drainEvents();
    if (i * DT > 30) late += now.filter((e) => e.type === 'debrisFling').length;
    events.push(...now);
  }
  assert.ok(late >= 4, `${late} orbs after 30 s: it does not run out`);
  assert.equal(m.boss.ai.mode, 'closed');
  assert.ok(!events.some((e) => e.type === 'maelstrom'));
  assert.ok(events.filter((e) => e.type === 'debrisFling').length >= 4, 'still flinging');
});

test('a clamp takes half while its arm is shut, all of it once open; broken, its arm hangs loose for good', () => {
  const m = maelArena({ at: new Vector3(0, 0, -450) });
  const [clamp] = m.clamps;
  const hit = () => {
    m.sim.step(DT, controls(m.sim));
    for (const p of m.sim.debris.pieces) p.alive = false; // no orb in the way
    const was = clamp.dmg.hull;
    shootAt(m.sim, clamp.flight.position.clone().addScaledVector(clamp.mount.up, 30), clamp.flight.position, 10);
    return was - clamp.dmg.hull;
  };
  assert.ok(Math.abs(hit() - 5) < 1e-6, 'shut');
  until(m, () => m.boss.ai.mode === 'volley');
  assert.ok(Math.abs(hit() - 10) < 1e-6, 'open');
  clamp.dmg.hull = 1;
  hit();
  assert.equal(clamp.alive, false);
  until(m, () => m.boss.ai.mode === 'closed' && m.boss.ai.arms[1] === 0, new Vector3(), 30);
  assert.ok(m.boss.ai.arms[clamp.mount.arm] > 0.99, `${m.boss.ai.arms}`);
});

test('the hull and the clamps a shot meets move with the arms', () => {
  const m = maelArena({ at: new Vector3(0, 0, -450) });
  m.sim.step(DT, controls(m.sim));
  const shut = m.clamps.map((c) => c.flight.position.distanceTo(ballOf(m.boss, new Vector3())));
  const solid = solidsOf(m.boss)[0].center.clone();
  until(m, () => m.boss.ai.mode === 'volley');
  m.clamps.forEach((c, i) => assert.ok(c.flight.position.distanceTo(ballOf(m.boss, new Vector3())) > shut[i] + 10, `clamp ${i + 1} swung out`));
  assert.ok(solidsOf(m.boss)[0].center.distanceTo(solid) > 1, 'its solid moved');
  assert.equal(BALL_AT[2], BALL.z * UNIT);
});

test('with a squadron, the wild beams are sometimes meant for a squadmate, and you are still aimed at every time', () => {
  const sim = bossSim({ boss: 'maelstrom' });
  const { boss } = sim;
  let volleys = 0, onMate = 0;
  for (let i = 0; i < Math.round(300 / DT) && volleys < 24; i++) {
    sim.invincible = true;
    boss.phase = 3;
    boss.dmg.hull = boss.dmg.hullMax * 0.2;
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) {
      if (e.type !== 'maelstrom' || e.what !== 'volley') continue;
      volleys++;
      if (e.mate !== undefined) onMate++;
    }
  }
  assert.ok(volleys >= 12 && onMate >= 1 && onMate <= volleys * 0.6, `${onMate} of ${volleys}`);
});
