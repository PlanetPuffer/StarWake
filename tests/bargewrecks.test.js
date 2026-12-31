// The prison barge among the wrecks of the rogues' space (src/sim/wreckcourse.js; docs/superpowers/specs/2026-12-29-prison-barge-design.md, Built PR 5): she comes
// in clear space and in view, no part of her goes through a wreck, she is always on her way, her waves find theirs, and one who hides is still fought.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { HANDS, amongPieces, shooter } from './handskit.js';
import { clearOfWrecks, rogueEnd } from './roguebosskit.js';
import { DT, controls } from './simkit.js';
import { ROLE_STATS, avoidance } from '../src/sim/ai.js';
import { bossPhase } from '../src/sim/boss.js';
import { arriving } from '../src/sim/hyperspace.js';
import { createRng } from '../src/core/rng.js';
import { berthsOf } from '../src/sim/wreckcourse.js';
import { UNIT } from '../src/gen/warships/bargelayout.js';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
/** Fly `seconds` of it by `pilot`, her hull going down steadily to a tenth over them; `watch(sim, boss, seconds since she came)` each step once she is there. */
function fly(sim, pilot, seconds, watch) {
  Object.assign(sim.player.dmg, { hull: 1e7, hullMax: 1e7 }); // never down
  const events = [];
  let since = 0;
  while (since < seconds) {
    sim.step(DT, pilot(sim));
    events.push(...sim.drainEvents());
    const { boss } = sim;
    if (!boss) { assert.ok(sim.time < 20, 'she never came'); continue; }
    boss.dmg.hull = boss.dmg.hullMax * Math.max(0.1, 1 - since / seconds);
    boss.phase = bossPhase('barge', boss.dmg.hull, boss.dmg.hullMax);
    watch?.(sim, boss, since);
    since += DT;
  }
  return events;
}
const still = (sim) => controls(sim);
const flown = (seed) => amongPieces(shooter(HANDS.average, seed, { hunts: true, tires: true }));

test('over the shore she comes ahead of you, off your nose and in view, all of her clear of the wrecks', () => {
  let seen = 0, aside = 0;
  for (const seed of [...SEEDS, 9, 10, 11, 12, 32, 63, 123]) {
    const sim = rogueEnd({ seed });
    fly(sim, still, 0.1, (_, boss) => {
      const { position, quaternion } = sim.player.flight, to = boss.flight.position.clone().sub(position), far = to.length(), { x, y, z } = to.applyQuaternion(quaternion.clone().invert());
      assert.ok(far > 750, `seed ${seed}: ${far.toFixed(0)} off`);
      if (Math.hypot(x, y) / -z > 0.25 || z > 0) aside++;
      if (z < 0 && Math.abs(y / z) < 0.6 && Math.abs(x / z) < 1.05 && far < 1200) seen++;
      assert.ok(clearOfWrecks(sim, boss) > 0, `seed ${seed}: in a wreck`);
      assert.ok(boss.flight.position.length() + boss.radius <= sim.plan.arena, `seed ${seed}: past the edge`);
    });
  }
  assert.ok(aside >= 14, `off the nose in ${aside} of 15`);
  assert.ok(seen >= 12, `in view in ${seen} of 15`);
});

for (const alone of [false, true]) test(`no part of her goes through a wreck, and she is always on her way${alone ? ', where there is no shore' : ''}`, (t) => {
  for (const seed of [...SEEDS, 24, 54, 56, 58, 570]) { // (the last five once held her still, or had the ring hauled into her)
    let least = Infinity, slow = 0, n = 0;
    const sim = rogueEnd({ seed, alone });
    fly(sim, flown(seed), 75, (s, boss) => {
      if (n++ % 6) return;
      least = Math.min(least, clearOfWrecks(s, boss));
      if (!arriving(boss) && boss.flight.velocity.length() < 5) slow += 6 * DT;
    });
    t.diagnostic(`seed ${seed}: ${least.toFixed(0)} from a wreck at the nearest, ${slow.toFixed(1)} s all but still, ${sim.boss.ai.course.legs} legs`);
    assert.ok(least > 0, `seed ${seed}: ${(-least).toFixed(0)} into a wreck`);
    assert.ok(slow < 8, `seed ${seed}: still ${slow.toFixed(1)} s`);
    assert.ok(sim.boss.ai.course.legs >= 3, `seed ${seed}: ${sim.boss.ai.course.legs} legs`);
  }
});

test('one who sits among the wrecks is still fought: she comes round to where she sees them, and her waves find them', (t) => {
  let harmed = 0;
  for (const seed of SEEDS) {
    const sim = rogueEnd({ seed, alone: true }), hide = new Vector3();
    const ring = sim.greatPieces.reduce((a, b) => (b.pos.length() < a.pos.length() ? b : a));
    hide.copy(ring.pos).add(new Vector3(0, 0, 0));
    const hers = new Set();
    let taken = 0, was = null, far = 0, near = Infinity;
    const events = fly(sim, (s) => { s.player.flight.position.copy(hide); return controls(s, { brake: true }); }, 90, (s, boss) => {
      const { hull, shield } = s.player.dmg;
      if (was !== null) taken += Math.max(0, was - hull - shield);
      was = hull + shield;
      for (const e of s.enemies) if (e.alive && e.carrier === boss.id) { hers.add(e); if (!e.mount) near = Math.min(near, e.flight.position.distanceTo(hide)); }
      far += boss.flight.position.distanceTo(hide) > 1300 ? DT : 0;
    });
    const did = {};
    for (const e of events) if (e.type === 'barge') did[e.what] = (did[e.what] ?? 0) + 1;
    const lost = [...hers].filter((e) => !e.alive).length;
    t.diagnostic(`seed ${seed}: harm ${taken.toFixed(0)}, ${far.toFixed(0)} s over 1300 off, of hers ${hers.size}, ${lost} lost to the wrecks, to ${near.toFixed(0)} of them; ${JSON.stringify(did)}`);
    if (taken > 0) harmed++;
    assert.ok((did.riot ?? 0) + (did.elites ?? 0) >= 1 && near < 200, `seed ${seed}: her waves`);
  }
  assert.ok(harmed >= 7, `${harmed} of 8 harmed`);
});

/** You fly from where you are to the far side of the wrecks from her at 60, over or under them, and stay: `watch(sim, boss, how far off she is, whether you are there)` till she is in reach of you there; how long that took. */
function farSide(seed, side, watch) {
  const sim = rogueEnd({ seed, alone: true }), at = new Vector3(), to = new Vector3();
  let there = false, wait = 0, set = false;
  while (wait < 200) {
    if (set) sim.player.flight.position.copy(at);
    Object.assign(sim.player.dmg, { hull: 1e7, hullMax: 1e7 });
    sim.step(DT, controls(sim, { brake: true }));
    sim.drainEvents();
    const { boss } = sim;
    if (!boss || arriving(boss)) continue;
    boss.dmg.hull = boss.dmg.hullMax;
    const p = boss.flight.position;
    if (!set) {
      set = true;
      at.copy(sim.player.flight.position);
      to.copy(p).negate().setLength(200).setY(0).add(new Vector3(0, side * 950, 0));
      if (side === 0) to.copy(p).setLength(-(sim.plan.arena - 60));
      if (to.distanceTo(p) < 1400) return null;
    }
    const left = at.distanceTo(to);
    there ||= left < 1;
    at.addScaledVector(_go.copy(to).sub(at).normalize(), Math.min(left, 60 * DT));
    const off = p.distanceTo(at);
    watch(sim, boss, off, there);
    if (there && off <= 1250) return wait;
    if (there) wait += DT;
  }
  return Infinity;
}
const _go = new Vector3();
test('nobody waits long for her on the far side of the wrecks: with all of yours out of her reach she makes haste, and nobody in it sees any', (t) => {
  const waits = [];
  let fastest = 0;
  for (const [seed, side] of [...SEEDS.flatMap((n) => [[n, 0], [n, n % 2 ? 1 : -1]]), [27, -1], [37, -1], [41, 1], [51, 1]]) { // (in the last four one side of the wrecks once was cut off)
    let least = Infinity, n = 0;
    const wait = farSide(seed, side, (sim, boss, off) => {
      const speed = boss.flight.velocity.length();
      fastest = Math.max(fastest, speed);
      if (off <= 1250) assert.ok(speed < 41, `seed ${seed}: ${speed.toFixed(0)} a second, ${off.toFixed(0)} off`);
      if (n++ % 12 === 0) least = Math.min(least, clearOfWrecks(sim, boss));
    });
    assert.ok(least > 0, `seed ${seed}: into a wreck`);
    if (wait !== null) waits.push(wait);
  }
  waits.sort((a, b) => a - b);
  t.diagnostic(`waits ${waits.map((w) => w.toFixed(0)).join(' ')} s; fastest ${fastest.toFixed(0)}`);
  assert.ok(waits.length >= 10 && waits[waits.length >> 1] <= 75, 'half of them past 75 s');
  assert.ok(waits[Math.floor(waits.length * 0.8)] <= 120, 'one in five past 120 s');
  assert.ok(waits.at(-1) <= 170, `${waits.at(-1).toFixed(0)} s at the worst`);
  assert.ok(fastest > 80 && fastest <= 91, `${fastest.toFixed(0)} at the fastest`);
});

test('hardly a place among the wrecks or by them is out of her reach from every berth, however they lie', () => {
  const places = [];
  for (let x = -1500; x <= 1500; x += 375) for (let y = -1500; y <= 1500; y += 375) for (let z = -1500; z <= 1500; z += 375) if (Math.hypot(x, y, z) < 1550) places.push(new Vector3(x, y, z));
  for (const seed of [...SEEDS, 27, 37, 41, 51, 72, 84, 86, 115, 142]) {
    const berths = berthsOf(rogueEnd({ seed, alone: true }), ROLE_STATS.barge.course.among);
    const out = places.filter((p) => berths.every((b) => b.distanceTo(p) > 1250)).length;
    assert.ok(out <= 0.02 * places.length, `seed ${seed}: ${out} of ${places.length}`);
  }
});

test('one who boosts at her as she makes haste never sees it: she has shed it by the time he is in her reach', () => {
  let met = 0;
  for (const seed of [1, 2, 4, 5, 6]) {
    const sim = rogueEnd({ seed, alone: true }), at = new Vector3(), way = new Vector3();
    let runs = null, speed = 0;
    for (let t = 0; t < 90; t += DT) {
      const { boss } = sim, here = boss && !arriving(boss), { position, velocity } = sim.player.flight;
      if (here) {
        const p = boss.flight.position;
        if (runs === null && boss.flight.velocity.length() > 85 && position.distanceTo(p) < 2300) { runs = 0; at.copy(position); }
        if (runs === null) { position.copy(p).setLength(-1540); velocity.set(0, 0, 0); }
        else {
          speed = Math.min(150, speed + 120 * DT);
          at.addScaledVector(way.copy(p).sub(at).normalize(), speed * DT);
          position.copy(at);
          velocity.copy(way).multiplyScalar(speed);
          if (p.distanceTo(at) <= 1250) { met++; assert.ok(boss.flight.velocity.length() < 46, `seed ${seed}: ${boss.flight.velocity.length().toFixed(0)} a second`); break; }
        }
      }
      Object.assign(sim.player.dmg, { hull: 1e7, hullMax: 1e7 });
      sim.step(DT, controls(sim));
      sim.drainEvents();
    }
  }
  assert.ok(met >= 3, `${met} met`);
});

test('nor does she brake in her haste only to open up again: she brakes for a new way where there is room to come round to it', () => {
  for (const seed of [207, 211, 226]) { // (in each she once fell from 90 to 40 and back on one leg)
    const sim = rogueEnd({ seed, alone: true }), rng = createRng(seed * 31), at = new Vector3(), to = new Vector3(), go = new Vector3();
    let leg = -1, peak = 0, low = Infinity, n = 0;
    fly(sim, (s) => controls(s, { brake: true }), 70, (s, boss) => {
      const { position, velocity } = s.player.flight; // (you roam the place at 120)
      if (n === 0) at.copy(position);
      if (n++ % 900 === 0) do to.set(rng.range(-1500, 1500), rng.range(-1200, 1200), rng.range(-1500, 1500)); while (to.length() > 1540);
      go.copy(to).sub(at).clampLength(0, 120 * DT);
      at.add(go);
      position.copy(at);
      velocity.copy(go).divideScalar(DT);
      const { legs, haste } = boss.ai.course, speed = boss.flight.velocity.length();
      if (legs !== leg || haste < 0.99) { leg = legs; peak = speed; low = speed; return; }
      if (speed < low) low = speed;
      assert.ok(!(peak - low > 20 && speed - low > 20), `seed ${seed}: ${peak.toFixed(0)}, ${low.toFixed(0)} and ${speed.toFixed(0)} a second on one leg`);
      if (speed > peak) peak = low = speed;
    });
  }
});

test('nor does she make any with you down', () => {
  const sim = rogueEnd({ seed: 1, alone: true });
  fly(sim, still, 6);
  sim.player.dmg.hull = 0;
  sim.player.alive = false;
  for (let t = 0; t < 5; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); if (sim.boss) assert.ok(sim.boss.flight.velocity.length() < 41); }
});

test('she makes no haste while one of your wing is in her reach', () => {
  const sim = rogueEnd({ seed: 3, alone: true });
  for (let n = 0; n < 60 / DT; n++) {
    Object.assign(sim.player.dmg, { hull: 1e7, hullMax: 1e7 });
    sim.step(DT, controls(sim, { brake: true }));
    sim.drainEvents();
    if (!sim.boss || arriving(sim.boss)) continue;
    const { position } = sim.boss.flight;
    if (sim.wing.length === 0) sim.callWing();
    sim.player.flight.position.copy(position).setLength(-1500);
    for (const w of sim.wing) { w.dmg.hull = w.dmg.hullMax; w.flight.position.copy(position).add(_go.set(0, 700, 0)); }
    if (sim.wing.some((w) => w.alive)) assert.equal(sim.boss.ai.course.flies, null);
  }
  assert.ok(sim.wing.length > 0, 'no wing');
});

test('her riot line goes round what stands between it and you: most of it is on you, not lost on the wrecks', (t) => {
  let out = 0, lost = 0, near = 0, lines = 0;
  for (const seed of SEEDS) {
    const sim = rogueEnd({ seed, alone: true }), hide = new Vector3();
    let hid = false, was = null, best = Infinity;
    fly(sim, (s) => {
      const { boss } = s, line = boss?.ai.line;
      if (line?.mode === 'stands' && !hid) { // behind the great piece nearest to it but not beside it, from the line
        const p = s.greatPieces.filter((g) => !g.move && g.pos.distanceTo(line.at) > g.reach + 120).reduce((a, b) => (b.pos.distanceTo(line.at) - b.reach < a.pos.distanceTo(line.at) - a.reach ? b : a));
        hide.copy(p.pos).sub(line.at).setLength(p.reach + 60).add(p.pos);
        hid = true;
      }
      if (hid) { s.player.flight.position.copy(hide); s.player.flight.velocity.set(0, 0, 0); }
      return controls(s, { brake: true });
    }, 80, (s, boss) => {
      const { line } = boss.ai;
      if (hid && line.mode === 'stands') { was ??= [...line.ships]; for (const e of was) if (e.alive) best = Math.min(best, e.flight.position.distanceTo(hide)); }
      else if (was && !was.lost) was.lost = was.filter((e) => !e.alive).length;
    });
    if (!was) continue;
    lines++;
    out += was.length;
    lost += was.lost ?? was.filter((e) => !e.alive).length;
    if (best < 400) near++;
    t.diagnostic(`seed ${seed}: ${was.length} of them, ${was.lost ?? 0} lost on their way, to ${best.toFixed(0)} of you`);
  }
  assert.ok(lines >= 5, `${lines} lines in ${SEEDS.length}`);
  assert.ok(near >= lines - 1, `${near} of ${lines} lines on you`);
  assert.ok(lost <= out * 0.2, `${lost} of ${out} lost`);
});

test('the gangs at work leave you alone beside her as they did before her, and no more ships fight at once than ever', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = rogueEnd({ seed, alone: true }), states = () => sim.gangs.crews.map((g) => g.state).join(), was = states(), up = new Vector3(0, 780, 0);
    let most = 0, waves = 0;
    fly(sim, (s) => { s.player.flight.position.copy(up); return controls(s, { brake: true }); }, 90, (s, boss) => {
      const free = s.enemies.filter((e) => e.alive && (!e.mount || e.riot || e.pair) && !ROLE_STATS[e.role].moored && !e.gang);
      most = Math.max(most, free.length);
      waves += free.some((e) => e.carrier === boss.id) ? 1 : 0;
    });
    assert.ok(waves > 0, `seed ${seed}: none of hers came`);
    assert.ok(most <= sim.fieldMax, `seed ${seed}: ${most} of ${sim.fieldMax}`);
    assert.equal(states(), was, `seed ${seed}`);
  }
});

test('your wing fights her there, and with her down the way out opens', () => {
  let harm = 0, sim;
  for (const seed of [2, 3, 4, 5]) {
    sim = rogueEnd({ seed });
    const hulls = () => [sim.boss, ...sim.boss.parts].reduce((n, p) => n + Math.max(0, p.dmg.hull), 0);
    let start = null;
    sim.invincible = true;
    for (let t = 0; t < 50; t += DT) {
      sim.step(DT, controls(sim)); // you fire at nothing yourself
      sim.drainEvents();
      if (sim.boss && start === null) { start = hulls(); assert.ok(sim.callWing().length > 0, 'no wing'); }
    }
    harm += start - hulls();
  }
  assert.ok(harm > 0, 'they did nothing to her');
  for (let t = 0; t < 60 && sim.phase === 'boss'; t += DT) { if (sim.boss?.alive) sim.boss.dmg.hull = Math.min(1, sim.boss.dmg.hull); sim.step(DT, flown(2)(sim)); sim.drainEvents(); }
  assert.notEqual(sim.phase, 'boss', 'she never fell');
  for (let t = 0; t < 30 && !sim.cleared && sim.phase !== 'gate'; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(sim.cleared || sim.phase === 'gate', `phase ${sim.phase}`);
});

/** She come into the space there, with nothing under it. */
function come(seed = 1) {
  const sim = rogueEnd({ seed, alone: true });
  fly(sim, still, 6);
  return sim;
}
/** `ship` set down at `at`, level, flying on along -z at `speed`. */
function set({ flight }, at, speed = 30) {
  flight.position.copy(at);
  flight.quaternion.identity();
  flight.velocity.set(0, 0, -speed);
}

test('she leans to bring her emitter round only where she has room to lie over: not with a wreck close before her', () => {
  const wants = (at) => {
    const sim = come(), { boss } = sim;
    set(boss, at(sim));
    sim.player.flight.position.copy(boss.flight.position).add(_go.set(-35.7, 14.3, -42.9).multiplyScalar(UNIT)); // (where her own hull is between her emitter and you)
    Object.assign(boss.ai, { look: 0, wants: 0 });
    Object.assign(boss.ai.grip, { wait: 1, who: sim.player }); // (its line about to light, for you)
    sim.step(DT, controls(sim, { brake: true }));
    return boss.ai.wants;
  };
  assert.notEqual(wants(() => new Vector3(0, 6000, 0)), 0, 'in clear space');
  assert.equal(wants((sim) => {
    const [ball] = sim.greatPieces.filter((p) => !p.move).flatMap((p) => p.spheres).sort((a, b) => b.radius - a.radius);
    return ball.pos.clone().add(_go.set(0, 0, ball.radius + 600));
  }), 0, 'with a wreck before her');
});

test('she does not steer round the hauler at its work, for her ways are clear of it; once it is off she does, as any other ship always does', () => {
  const sim = come(), { boss, gangs } = sim, hauler = gangs.bulk;
  const at = hauler.flight.position.clone().add(_go.set(0, 0, 80));
  const round = (ship) => avoidance(ship, sim, new Vector3());
  /** Whether `ship`, there, is steered other than it would be with no hauler. */
  const minds = (ship) => {
    set(ship, at);
    const with_ = round(ship);
    sim.gangs = null;
    const without = round(ship);
    sim.gangs = gangs;
    return with_.distanceTo(without) > 1e-9;
  };
  assert.equal(minds(boss), false, 'she, at its work');
  assert.equal(minds(sim.player), true, 'another, at its work');
  gangs.stir('hauler');
  assert.ok(hauler.gang, 'casting off');
  assert.equal(minds(boss), true, 'she, once it is off');
});
