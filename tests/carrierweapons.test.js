// The carrier's own weapons and its last stand (the boss offence design, §1, on the boss presence design's course):
// the hull flak and its warning ring, the side flares of its second stage, the launches on the straight, and the
// reserve of its third. (What stands on its deck: tests/carrierdeck.test.js.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { BOSS_PHASES, CARRIER_FIGHTERS, hullGap, hullOf, shipGap } from '../src/sim/boss.js';
import { HULL_FLAK, LAST_STAND, SIDE_FLARES, lastStand } from '../src/sim/ai.js';
import { gunPoint, pivotPoint, turnPivot, createPivots } from '../src/sim/pivots.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { DT, arena, controls, inPhase, landed, run } from './simkit.js';

const LOOKS = Array.from({ length: 40 }, (_, i) => i + 1);
const ofType = (ev, type) => ev.filter((e) => e.type === type);
const hold = (sim) => () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); };
const alone = (sim, boss) => { for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false; };

/** A carrier `off` from the player, its deck guns gone (and with `bays` off, its bays), so only its hull's own weapons speak. */
function carrierArena({ off = 400, bays = true, seed = 5, loadout = {} } = {}) {
  const sim = arena(loadout, {}, seed);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -off)));
  for (const p of boss.parts) if (p.role === 'deckgun' || !bays) p.alive = false;
  return { sim, boss };
}
/** The carrier fixed where it stands, thinking still. */
const pinned = (boss) => { const at = boss.flight.position.clone(), q = boss.flight.quaternion.clone(); return () => { boss.flight.position.copy(at); boss.flight.quaternion.copy(q); boss.flight.velocity.set(0, 0, 0); }; };

/** The planned carrier of `look` as a ship at rest at the origin. */
function planned(look) {
  const plan = planShip(createRng(look), 'carrier');
  return { plan, hull: hullOf(plan), radius: plan.radius, pivots: createPivots(plan), flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } };
}

// ---------- its plan ----------

test('four flak guns stand on its hull, no parts of it: one always bears, its muzzle clear of the hull', () => {
  const ways = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) ways.push(new Vector3(x, y, z).normalize());
  for (const look of LOOKS) {
    const ship = planned(look);
    assert.equal(ship.plan.pivots.length, 4);
    assert.deepEqual(ship.plan.pivots.map((p) => p.guns), [[0], [1], [2], [3]]);
    assert.ok(ship.plan.mounts.every((m) => ['deckgun', 'hangar', 'bridge'].includes(m.kind)), 'none is a part');
    for (const way of ways) {
      let bear = 0;
      for (let k = 0; k < 4; k++) {
        if (turnPivot(ship, k, way, 100) > 0.05) continue;
        bear++;
        const gap = hullGap(ship, gunPoint(ship, k, new Vector3()));
        assert.ok(gap > 0, `look ${look}, gun ${k}, ${way.toArray()}: its muzzle ${(-gap).toFixed(2)} in the hull`);
      }
      assert.ok(bear >= 1, `look ${look}: nothing bears ${way.toArray()}`);
    }
  }
});

test('flare launchers stand along both flanks and hatches open out of its belly, clear of its parts', () => {
  for (const look of LOOKS) {
    const ship = planned(look), { launchers, hatches, mounts } = ship.plan;
    for (const side of [1, -1]) assert.equal(launchers.filter((p) => Math.sign(p[0]) === side).length, SIDE_FLARES.count, `look ${look}`);
    assert.ok(hatches.length >= 2);
    for (const at of [...launchers, ...hatches].map((p) => new Vector3(...p))) assert.ok(hullGap(ship, at) > -0.5, `look ${look}: ${at.toArray()} is buried ${hullGap(ship, at).toFixed(2)}`);
    for (const h of hatches) for (const m of mounts) assert.ok(new Vector3(...h).distanceTo(new Vector3(...m.pos)) > 6, `look ${look}: a hatch on a ${m.kind}`);
  }
});

// ---------- the hull flak ----------

/** Fly `seconds`, noting each mark and the burst that answers it: `{ at, burst, lead }` (the seconds between). */
function shells(sim, boss, seconds, make, keep = () => {}) {
  const out = [];
  for (let i = 0; i < seconds / DT; i++) {
    keep();
    alone(sim, boss);
    sim.step(DT, make(i));
    for (const e of sim.drainEvents()) {
      if (e.type === 'flakMark') out.push({ at: e.pos.clone(), radius: e.radius, t: sim.time, me: sim.player.flight.position.clone().addScaledVector(sim.player.flight.velocity, HULL_FLAK.tell) });
      if (e.type === 'burst' && e.kind === 'flak') Object.assign(out.find((s) => !s.burst) ?? {}, { burst: e.pos.clone(), lead: sim.time - (out.find((s) => !s.burst)?.t ?? 0), size: e.radius });
    }
  }
  return out;
}

test('each shell bursts where its ring was drawn, 0.8 s after it, as big as the ring, as often as its phase says', () => {
  BOSS_PHASES.carrier.forEach((phase, i) => {
    const { sim, boss } = carrierArena({ off: 560 }); // clear of its hull, long as it is
    const all = shells(sim, boss, 12, () => controls(sim, { aimDir: round(sim, boss), throttle: 1 }), () => { boss.phase = i + 1; }); // flying round it, so it meets nothing first
    const done = all.filter((s) => s.burst);
    assert.ok(done.length >= 3, `phase ${i + 1}: ${done.length} shells`);
    for (const s of done) {
      assert.ok(s.at.distanceTo(s.me) < 3, 'the ring is where you are heading');
      assert.ok(s.burst.distanceTo(s.at) < 1.1 * (HULL_FLAK.reach / HULL_FLAK.tell) * DT, `it burst ${s.burst.distanceTo(s.at).toFixed(1)} off its ring`);
      assert.ok(Math.abs(s.lead - HULL_FLAK.tell) <= 2 * DT + 1e-9, `${s.lead.toFixed(3)} s after it`);
      assert.equal(s.size, s.radius);
    }
    const apart = all.slice(1).map((s, k) => s.t - all[k].t); // never sooner; a shell may wait for its next gun to come round
    const every = boss.form.flak * phase.flak;
    for (const s of apart) assert.ok(s > every - 0.05 && s < every + 0.6, `phase ${i + 1}: ${s.toFixed(2)} s apart`);
    assert.ok(Math.min(...apart) < every + 0.05);
  });
});

/** `seconds` of the flak alone at a stock ship flown by `fly(sim, mind)`: how many shells came, and how many hurt it. */
function shelled(seconds, fly) {
  const { sim, boss } = carrierArena({ off: 380 }), d = sim.player.dmg, mind = { ring: null };
  sim.invincible = false;
  let fired = 0, hit = 0;
  for (let i = 0; i < seconds / DT; i++) {
    alone(sim, boss);
    boss.ai.flares = 10; // its flares held
    d.hull = d.hullMax;
    d.shield = 0;
    sim.step(DT, fly(sim, boss, mind));
    const events = sim.drainEvents();
    if (d.hull < d.hullMax) hit++;
    if (mind.ring && sim.time > mind.ring.until) mind.ring = null;
    for (const e of ofType(events, 'flakMark')) { fired++; mind.ring = { pos: e.pos, until: sim.time + e.life }; }
  }
  return { fired, hit };
}
const round = (sim, boss) => sim.player.flight.position.clone().sub(boss.flight.position).cross(new Vector3(0.3, 1, 0.2)).normalize();

test('one who sits still takes every shell, and so does one who flies on heedless; one who turns off its ring takes none', () => {
  const sat = shelled(20, (sim) => hold(sim)());
  assert.ok(sat.fired >= 6 && sat.hit >= sat.fired - 1, `still: ${sat.hit} of ${sat.fired}`);
  const on = shelled(20, (sim, boss) => controls(sim, { aimDir: round(sim, boss), throttle: 1 }));
  assert.ok(on.fired >= 4 && on.hit >= on.fired - 1, `heedless: ${on.hit} of ${on.fired}`);
  const read = shelled(20, (sim, boss, mind) => {
    const p = sim.player.flight;
    if (!mind.ring) return controls(sim, { aimDir: round(sim, boss), throttle: 1 });
    mind.ring.way ??= p.velocity.clone().cross(boss.flight.position.clone().sub(p.position)).normalize();
    return controls(sim, { aimDir: mind.ring.way, throttle: 1, boost: mind.ring.until - sim.time > 0.35 }); // clear by then: boost spared for the next
  });
  assert.ok(read.fired >= 4);
  assert.equal(read.hit, 0, `turning: ${read.hit} of ${read.fired}`);
});

test('its flak keeps silent past its reach, and at one it cannot see', () => {
  for (const [label, set] of [
    ['far off', ({ sim, boss }) => { sim.player.flight.position.copy(boss.flight.position).add(new Vector3(0, 0, HULL_FLAK.reach + boss.radius + 60)); }],
    ['cloaked', ({ sim }) => { sim.player.cloaked = true; }],
  ]) {
    const a = carrierArena({ off: 380 }), keep = pinned(a.boss);
    const fired = shells(a.sim, a.boss, 6, hold(a.sim), () => { keep(); set(a); }).length;
    assert.equal(fired, 0, label);
  }
});

// ---------- the side flares ----------

/** The carrier's own flares alive now. */
const flaresOf = (sim, boss) => { const out = []; sim.flares.forEachAlive((f) => { if (f.from === boss) out.push(f); }); return out; };

test('its flares are its second stage\'s: with you inside the leash, a spread from the flank you are on, off a bay standing there', () => {
  const far = carrierArena({ off: 480 }), keepFar = pinned(far.boss);
  shells(far.sim, far.boss, 10, hold(far.sim), keepFar);
  assert.equal(flaresOf(far.sim, far.boss).length, 0);

  for (const [i, phase] of BOSS_PHASES.carrier.entries()) for (const side of [1, -1]) {
    const { sim, boss } = carrierArena({ off: 500 });
    boss.flight.quaternion.identity();
    const keep = pinned(boss), at = boss.flight.position.clone().add(new Vector3(side * 180, 0, 0)), thrown = [];
    for (let k = 0; k < 18 / DT; k++) {
      keep();
      alone(sim, boss);
      boss.phase = i + 1;
      sim.player.flight.position.copy(at);
      sim.step(DT, hold(sim)());
      if (ofType(sim.drainEvents(), 'flares').some((e) => e.id === boss.id)) {
        const out = flaresOf(sim, boss).filter((f) => f.life > SIDE_FLARES.life - 3 * DT);
        assert.equal(out.length, SIDE_FLARES.count);
        for (const f of out) assert.ok(Math.sign(f.flight.position.x - boss.flight.position.x) === side, 'from your side');
        thrown.push(sim.time);
      }
    }
    if (i !== 1) { assert.equal(thrown.length, 0, `phase ${i + 1}: ${thrown.length}`); continue; }
    assert.ok(thrown.length >= 2, `phase ${i + 1}: ${thrown.length}`);
    for (let k = 1; k < thrown.length; k++) assert.ok(Math.abs(thrown[k] - thrown[k - 1] - phase.flares) < 0.1, `phase ${i + 1}: ${(thrown[k] - thrown[k - 1]).toFixed(2)} apart`);
  }
});

test('a flare strikes the ship it meets once, about 15, and seeks nothing past the leash', () => {
  const near = carrierArena({ off: 200 });
  near.boss.phase = 2;
  near.sim.invincible = false;
  const d = near.sim.player.dmg, keep = pinned(near.boss);
  let struck = 0;
  for (let k = 0; k < 6 / DT; k++) {
    keep();
    alone(near.sim, near.boss);
    near.boss.ai.flak = 10; // its flak held
    d.shield = 0;
    d.hull = d.hullMax;
    const before = flaresOf(near.sim, near.boss).length;
    near.sim.step(DT, hold(near.sim)());
    const gone = before - flaresOf(near.sim, near.boss).length, lost = d.hullMax - d.hull;
    if (lost > 0) { struck++; assert.ok(gone > 0 && lost <= gone * SIDE_FLARES.damage + 1e-9, `${lost} for ${gone} flares`); }
  }
  assert.ok(struck > 0, 'they reach a ship close by');

  const { sim, boss } = carrierArena({ off: 200 }), held = pinned(boss);
  boss.phase = 2;
  let away = false, last = null;
  for (let k = 0; k < 8 / DT; k++) {
    held();
    alone(sim, boss);
    if (!away && flaresOf(sim, boss).length > 0) away = true;
    if (away) sim.player.flight.position.copy(boss.flight.position).add(new Vector3(0, 0, SIDE_FLARES.leash + boss.radius + 80));
    sim.step(DT, hold(sim)());
    if (away) for (const f of flaresOf(sim, boss)) { last = f; assert.equal(f.target, null, 'past the leash it seeks nothing'); }
  }
  assert.ok(last, 'thrown, and burning on');
});

test('a flare meets a missile homing on the carrier, or on a part of it, and spends it', () => {
  for (const on of ['hull', 'bay']) {
    const { sim, boss } = carrierArena({ off: 520 }), keep = pinned(boss);
    inPhase(boss, 2); // its bays open
    const mark = on === 'hull' ? boss : boss.parts.find((p) => p.role === 'hangar');
    let spent = 0;
    for (let k = 0; k < 10 / DT; k++) {
      keep();
      alone(sim, boss);
      if (k % 60 === 0) {
        const from = boss.flight.position.clone().add(mark === boss ? rightOf(boss.flight.quaternion, new Vector3()).multiplyScalar(330) : mark.mount.up.clone().multiplyScalar(330));
        const o = sim.ordnance.spawn({ kind: 'missile', pos: from, vel: mark.flight.position.clone().sub(from).setLength(60), damage: 1, blast: 0, life: 8, owner: 'player', target: mark, turnRate: 3, speed: 60 });
        if (o) { o.target = mark; o.targetId = mark.id; }
      }
      sim.step(DT, hold(sim)());
      spent += ofType(sim.drainEvents(), 'flareOut').filter((e) => e.soaked).length;
    }
    assert.ok(spent > 0, `one at its ${on}`);
  }
});

test('its flares can be shot down', () => {
  const { sim, boss } = carrierArena({ off: 220 }), keep = pinned(boss);
  boss.phase = 2;
  let shot = 0;
  for (let k = 0; k < 10 / DT; k++) {
    keep();
    alone(sim, boss);
    const f = flaresOf(sim, boss)[0];
    const n = flaresOf(sim, boss).length;
    if (f && shot === 0) {
      const dir = f.flight.velocity.clone().normalize();
      sim.projectiles.spawn({ pos: f.flight.position.clone().addScaledVector(dir, 12), vel: dir.negate().multiplyScalar(420), damage: 1, owner: 'player', life: 1, radius: 0.6 });
      sim.step(DT, hold(sim)());
      if (flaresOf(sim, boss).length < n) shot++;
    } else sim.step(DT, hold(sim)());
    sim.drainEvents();
  }
  assert.ok(shot > 0);
});

test('its throws leave the flares yours need', () => {
  const { sim, boss } = carrierArena({ off: 200 }), keep = pinned(boss);
  boss.phase = 2;
  const room = sim.flares.max - 12; // your biggest throw
  for (let k = 0; k < room - SIDE_FLARES.count + 1; k++) sim.flares.spawn({ pos: new Vector3(5000, 0, 0), vel: new Vector3(), life: 100 });
  for (let k = 0; k < 9 / DT; k++) {
    keep();
    alone(sim, boss);
    sim.step(DT, hold(sim)());
    sim.drainEvents();
    assert.equal(flaresOf(sim, boss).length, 0);
  }
});

// ---------- its launches ----------

test('its bays launch nothing in its first stage; from its second, on the straight, never in the turn, and a new phase starts a leg and launches along it', () => {
  const sim = arena({}, {}, 5);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -450)));
  const launches = [], nose = new Vector3();
  let began = null;
  for (let i = 0; i < 60 / DT; i++) {
    alone(sim, boss);
    if (Math.abs(sim.time - 30) < DT / 2) { boss.phase = 2; began = { legs: boss.ai.course.legs, t: sim.time }; }
    const off = forwardOf(boss.flight.quaternion, nose).angleTo(boss.ai.course.dir);
    sim.step(DT, hold(sim)());
    if (began && began.new === undefined && boss.ai.course.legs > began.legs) began.new = sim.time;
    for (const e of ofType(sim.drainEvents(), 'scramble')) launches.push({ t: sim.time, off });
  }
  assert.ok(launches.every((l) => l.t >= began.t), 'none before its bays open');
  assert.ok(launches.length >= 6, `${launches.length} launches`);
  for (const l of launches) assert.ok(l.off < 0.6, `${((l.off * 180) / Math.PI).toFixed(0)}° off its leg at ${l.t.toFixed(1)}`);
  assert.ok(began.new - began.t < 0.1, 'a leg as the phase begins');
  assert.ok(launches.filter((l) => l.t >= began.t && l.t < began.t + 9).length >= 2, 'and both bays launch along it');
});

// ---------- the last stand ----------

test('with its bridge bare the reserve scrambles at once out of its hatches, up to six, one of them an elite in a kit', () => {
  const { sim, boss } = carrierArena({ off: 450 });
  for (const p of boss.parts) if (p.role === 'hangar') p.alive = false;
  assert.equal(lastStand(boss), false, 'not as the last bay falls');
  boss.phase = 3;
  assert.equal(lastStand(boss), true);
  const ev = run(sim, 2 * DT, hold(sim)), out = sim.enemies.filter((e) => e.alive && e.carrier === boss.id);
  assert.equal(out.length, CARRIER_FIGHTERS);
  assert.equal(ofType(ev, 'lastStand').length, 1);
  assert.equal(out.filter((e) => e.elite && e.kit).length, 1);
  for (const e of out) {
    assert.ok(shipGap(boss, e.flight.position, 1) > e.radius, 'clear of the hull');
    assert.ok(e.fenced, 'as every fighter of a boss');
  }
  for (const a of out) for (const b of out) if (a !== b) assert.ok(a.flight.position.distanceTo(b.flight.position) > a.radius + b.radius, 'clear of each other');
});

test('the reserve is topped up to six every 6 s, on the straight, an elite in each launch; only the first of each place in it pays', () => {
  const { sim, boss } = carrierArena({ off: 450, bays: false });
  boss.phase = 3;
  const launches = [], pays = [];
  for (let i = 0; i < 60 / DT; i++) {
    const was = new Set(sim.enemies);
    sim.step(DT, hold(sim)());
    const events = sim.drainEvents(), fresh = sim.enemies.filter((e) => !was.has(e) && e.carrier === boss.id);
    if (fresh.length) {
      launches.push({ t: sim.time, n: fresh.length, elites: fresh.filter((e) => e.kit).length, run: boss.ai.course.run });
      const elite = fresh.find((e) => e.kit), score = sim.score;
      elite.dmg.shield = 0;
      elite.dmg.hull = 1;
      const from = elite.flight.position.clone().add(new Vector3(0, -elite.radius - 3, 0));
      sim.projectiles.spawn({ pos: from, vel: new Vector3(0, 420, 0), damage: 1e4, owner: 'player', life: 0.5, radius: 0.6 });
      sim.step(DT, hold(sim)());
      const after = sim.drainEvents();
      if (!elite.alive) pays.push({ points: sim.score - score, drops: ofType(after, 'drop').length });
    }
    assert.equal(ofType(events, 'lastStand').length, i === 0 ? 1 : 0, 'it is said once');
    for (const e of sim.enemies) if (e.carrier === boss.id && sim.time - launches.at(-1).t > 1) e.alive = false;
  }
  assert.ok(launches.length >= 5, `${launches.length} launches`);
  for (const [i, l] of launches.entries()) {
    assert.equal(l.elites, 1);
    if (i === 0) continue;
    assert.ok(l.t - launches[i - 1].t >= LAST_STAND.every - 1e-6, `${(l.t - launches[i - 1].t).toFixed(1)} s after the last`);
    assert.ok(l.run, 'on the straight');
  }
  assert.ok(pays.length >= 3 && pays[0].points > 0 && pays[0].drops > 0, `the first pays: ${JSON.stringify(pays)}`);
  for (const p of pays.slice(1)) assert.deepEqual(p, { points: 0, drops: 0 }, 'its place is paid');
});

test('a stand held open is not worth farming: six fighters pay, one for each place in a launch, and no more', () => {
  const { sim, boss } = carrierArena({ off: 450, bays: false });
  boss.phase = 3;
  let paid = 0, downed = 0;
  for (let i = 0; i < 60 / DT; i++) {
    const dart = sim.enemies.find((e) => e.alive && e.carrier === boss.id && e.arrival <= 0);
    if (dart) {
      const score = sim.score;
      dart.dmg.shield = 0;
      dart.dmg.hull = 1;
      sim.projectiles.spawn({ pos: dart.flight.position.clone().add(new Vector3(0, -dart.radius - 3, 0)), vel: new Vector3(0, 420, 0), damage: 1e4, owner: 'player', life: 0.5, radius: 0.6 });
      sim.step(DT, hold(sim)());
      if (!dart.alive) { downed++; if (sim.score > score) paid++; }
    }
    sim.step(DT, hold(sim)());
    sim.drainEvents();
  }
  assert.ok(downed > 20, `${downed} downed`);
  assert.equal(paid, CARRIER_FIGHTERS);
});

test('its last mark takes its bays and begins its last stand', () => {
  const { sim, boss } = carrierArena();
  inPhase(boss, 2);
  boss.dmg.shield = 0;
  boss.dmg.hull = 0.3 * boss.dmg.hullMax + 0.01;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -900, 0), damage: 500, owner: 'player', life: 1, radius: 0.6 });
  assert.equal(lastStand(boss), false);
  const ev = run(sim, 0.3, hold(sim));
  assert.deepEqual(ofType(ev, 'bossPhase').map((e) => e.phase), [3]);
  assert.equal(lastStand(boss), true);
  assert.equal(ofType(ev, 'lastStand').length, 1);
});

test('its reserve waits for a live player', () => {
  const { sim, boss } = carrierArena({ off: 450 });
  sim.player.alive = false;
  boss.phase = 3;
  const ev = run(sim, 2, () => controls(sim, {}));
  assert.equal(ofType(ev, 'lastStand').length, 0);
  assert.equal(sim.enemies.filter((e) => e.carrier === boss.id).length, 0);
});

test('its last stand opens the range to 600 on its course, its flak at its last phase\'s pace', () => {
  const { sim, boss } = carrierArena({ off: 450, bays: false });
  boss.phase = 3;
  const every3 = boss.form.flak * BOSS_PHASES.carrier.at(-1).flak, gaps = [], high = [];
  const all = [];
  for (let i = 0; i < 100 / DT; i++) {
    alone(sim, boss);
    sim.step(DT, hold(sim)());
    for (const e of sim.drainEvents()) if (e.type === 'flakMark') all.push(sim.time);
    if (sim.time > 25) gaps.push(boss.flight.position.distanceTo(sim.player.flight.position));
    high.push(boss.flight.velocity.length());
  }
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  assert.ok(mean > 520 && mean < 680, `${mean.toFixed(0)} off on average`);
  assert.ok(Math.min(...gaps) > 430, `never nearer than ${Math.min(...gaps).toFixed(0)}`);
  assert.ok(Math.max(...high) > 38, 'on its surge');
  assert.equal(boss.phase, 3);
  const every = all.slice(1).map((t, i) => t - all[i]).sort((a, b) => a - b);
  assert.ok(Math.abs(every[every.length >> 1] - every3) < 0.1, `a shell every ${every[every.length >> 1]?.toFixed(2)} s`);
  assert.ok(every.at(-1) < 3 * every3, `silent for ${every.at(-1).toFixed(1)} s: its own guns reach as far as it stands off`);
  assert.ok(all.length >= 0.85 * (100 / every3), `${all.length} shells in 100 s`);
});

test('two carriers of one seed fight the same fight, last stand and all', () => {
  const play = () => {
    const { sim, boss } = carrierArena({ off: 450, bays: false, seed: 9 });
    run(sim, 20, () => controls(sim, { throttle: 1 }));
    return sim.enemies.map((e) => [e.role, e.kit?.plan, e.flight.position.toArray()]);
  };
  assert.deepEqual(play(), play());
});
