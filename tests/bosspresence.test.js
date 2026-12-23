// The boss presence design's movement for the two that hung (§2): the prism glides and the Ironmaw hauls, both with
// their faces on you; and what each throws is shown before it lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { ROLE_STATS, spitTell } from '../src/sim/ai.js';
import { createFlightState, forwardOf, stepFlight } from '../src/sim/flight.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls, landed } from './simkit.js';

const DEG = 180 / Math.PI;

test('a drift slides a ship where it is set, at its acceleration, whatever way its nose points', () => {
  const s = createFlightState(), p = { ...ROLE_STATS.prism.flight, accel: 10 };
  s.velocity.set(0, 0, 0);
  const drift = new Vector3(6, 0, 0); // square to its nose, which looks along -Z
  const c = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, drift };
  stepFlight(s, c, p, 0.1);
  assert.ok(Math.abs(s.velocity.length() - 1) < 1e-9, `${s.velocity.length()}`);
  for (let i = 0; i < 20; i++) stepFlight(s, c, p, 0.1);
  assert.ok(s.velocity.distanceTo(drift) < 1e-9);
  assert.ok(forwardOf(s.quaternion, new Vector3()).z < -0.999, 'its nose has not turned');
});

const still = (sim) => {
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim, { throttle: -1 });
};

/** `seconds` of a `role` boss unhurt about a still player, `from` ahead: `each(sim, boss, i, events)` watches. */
function watch(role, seconds, each, { seed = 1, from = 400, pilot = still } = {}) {
  const sim = createSim({ seed, environment: 'belt', bare: {} });
  sim.invincible = true;
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -from), role));
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, pilot(sim, boss));
    each(sim, boss, i, sim.drainEvents());
  }
  return { sim, boss };
}

const bearing = (sim, boss) => boss.flight.position.clone().sub(sim.player.flight.position).normalize();
const faceOff = (sim, boss) => forwardOf(boss.flight.quaternion, new Vector3()).angleTo(bearing(sim, boss).negate()) * DEG;

test('after each lance a prism slides about 60° round you, its face on you, and settles before it charges again', () => {
  for (const seed of [1, 2, 3]) {
    let mode = 'idle', from = null, settled = 0, worst = 0, lanced = false, idle = 0, standing = 0;
    const slides = [], settles = [];
    watch('prism', 60, (sim, boss) => {
      const beam = boss.ai.beam, speed = boss.flight.velocity.length();
      if (mode === 'sweep' && beam.mode === 'idle') from = bearing(sim, boss);
      if (from) worst = Math.max(worst, faceOff(sim, boss));
      if (from && beam.mode === 'charge' && mode === 'idle') {
        slides.push(from.angleTo(bearing(sim, boss)) * DEG);
        settles.push(settled);
        from = null;
      }
      settled = speed < 4 ? settled + DT : 0;
      lanced ||= mode === 'sweep' && beam.mode === 'idle';
      if (lanced && beam.mode === 'idle') { // outside its tells
        idle += DT;
        if (speed < 3) standing += DT;
      }
      mode = beam.mode;
    }, { seed });
    assert.ok(slides.length >= 2, `seed ${seed}: ${slides.length} slides`);
    for (const s of slides) assert.ok(s > 45 && s < 75, `seed ${seed}: slid ${s.toFixed(0)}°`);
    for (const s of settles) assert.ok(s >= 0.5, `seed ${seed}: settled ${s.toFixed(1)} s`);
    assert.ok(worst < 25, `seed ${seed}: its face ${worst.toFixed(0)}° off you`);
    assert.ok(standing < idle / 3, `seed ${seed}: stood ${standing.toFixed(1)} of ${idle.toFixed(1)} s outside its tells`);
  }
});

test('the Ironmaw never stands: it trudges, front on you, and every 12 s or so it roars and hauls in at about 25', () => {
  for (const seed of [1, 2, 3]) {
    const hauls = [];
    let top = 0, standing = 0, seconds = 60, worst = 0;
    watch('ironmaw', seconds, (sim, boss, i, events) => {
      const speed = boss.flight.velocity.length(), d = boss.flight.position.distanceTo(sim.player.flight.position);
      for (const e of events) if (e.type === 'haul') hauls.push({ at: i * DT, d, near: d });
      const last = hauls.at(-1);
      if (last && i * DT - last.at <= ROLE_STATS.ironmaw.haul.time + 2) last.near = Math.min(last.near, d);
      if (i * DT > 5 && speed < 3) standing += DT;
      if (i * DT > 5) worst = Math.max(worst, faceOff(sim, boss));
      top = Math.max(top, speed);
    }, { seed, from: 600 });
    assert.ok(hauls.length >= 4, `seed ${seed}: ${hauls.length} hauls`);
    assert.ok(top > 22 && top <= 26, `seed ${seed}: top ${top.toFixed(1)}`);
    assert.ok(standing < seconds / 10, `seed ${seed}: stood ${standing.toFixed(0)} s`);
    assert.ok(worst < 30, `seed ${seed}: its front ${worst.toFixed(0)}° off you`);
    const stop = BOSS_PHASES.ironmaw[0].range - ROLE_STATS.ironmaw.haul.short;
    for (const h of hauls) assert.ok(h.near >= stop - 10, `seed ${seed}: it came to ${h.near.toFixed(0)}, past ${stop}`);
  }
});

test('the Ironmaw shows each spit a whole tell before it fires', () => {
  const tell = ROLE_STATS.ironmaw.spew.tell;
  assert.ok(tell >= 0.8);
  let shown = 0, spits = 0;
  const near = (sim, boss) => { // parked in front of its maw
    const at = forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(260).add(boss.flight.position);
    sim.player.flight.position.copy(at);
    return still(sim);
  };
  watch('ironmaw', 40, (sim, boss, i, events) => {
    if (events.some((e) => e.type === 'spew')) {
      spits++;
      assert.ok(shown >= tell - 0.1, `spat after ${shown.toFixed(2)} s of warning`);
      shown = 0;
    }
    shown = spitTell(boss) > 0 ? shown + DT : 0;
  }, { pilot: near });
  assert.ok(spits >= 3, `${spits} spits`);
});

test('a seal is answered: the Ironmaw hauls and the prism slides', () => {
  for (const role of ['ironmaw', 'prism']) {
    const sim = createSim({ seed: 1, environment: 'belt', bare: {} });
    sim.invincible = true;
    const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), role));
    const run = (s) => {
      for (let i = 0; i < s / DT; i++) sim.step(DT, still(sim));
    };
    run(2);
    boss.dmg.staying.seal = 5;
    run(2);
    assert.ok(boss.flight.velocity.length() > 15, `${role}: ${boss.flight.velocity.length().toFixed(1)}`);
  }
});

// A pilot on the move: at cruise, round the boss or straight by it.
const circling = (sim, boss) => {
  const p = sim.player.flight, to = p.position.clone().sub(boss.flight.position);
  p.velocity.set(to.z, 0, -to.x).setLength(60);
  return controls(sim, {});
};
const flying = (sim) => { // passes, turning about every 8 s
  sim.player.flight.velocity.set(Math.floor(sim.time / 8) % 2 ? -60 : 60, 0, 0);
  return controls(sim, {});
};

test('a prism settles before it charges and holds through its lance, however you fly', () => {
  for (const pilot of [circling, flying]) {
    let mode = 'idle', charges = 0, worst = 0;
    watch('prism', 60, (sim, boss) => {
      const beam = boss.ai.beam, speed = boss.flight.velocity.length();
      if (beam.mode === 'charge' && mode === 'idle' && charges++ > 0) worst = Math.max(worst, speed);
      if (beam.mode === 'sweep' && charges > 1) worst = Math.max(worst, speed);
      mode = beam.mode;
    }, { pilot });
    assert.ok(charges >= 3, `${charges} charges`);
    assert.ok(worst < 8, `under way at ${worst.toFixed(0)} as it charged or swept`);
  }
});

test('a prism far below you still slides about 60° round you', () => {
  let mode = 'idle', from = null;
  const slides = [];
  const sim = createSim({ seed: 1, environment: 'belt', bare: {} });
  sim.invincible = true;
  const boss = landed(sim.spawnBoss(new Vector3(0, -395, -40), 'prism'));
  for (let i = 0; i < 40 / DT; i++) {
    sim.step(DT, still(sim));
    const beam = boss.ai.beam;
    if (mode === 'sweep' && beam.mode === 'idle') from = bearing(sim, boss);
    if (from && beam.mode === 'charge' && mode === 'idle') {
      slides.push(from.angleTo(bearing(sim, boss)) * DEG);
      from = null;
    }
    mode = beam.mode;
  }
  assert.ok(slides.length >= 1, 'no slide');
  for (const s of slides) assert.ok(s > 45 && s < 75, `slid ${s.toFixed(0)}°`);
});

test('a prism and an Ironmaw keep their hulls out of a planet\'s reach, however long you sit by it', () => {
  for (const role of ['prism', 'ironmaw']) {
    for (const off of [30, 200]) {
      const sim = createSim({ seed: 3, environment: 'belt' });
      sim.invincible = true;
      const planet = sim.bodies.reduce((a, b) => (b.harm > a.harm ? b : a));
      const out = planet.pos.clone().negate().normalize();
      sim.player.flight.position.copy(planet.pos).addScaledVector(out, planet.harm + off);
      const boss = landed(sim.spawnBoss(sim.player.flight.position.clone().addScaledVector(out, 500), role));
      let worst = Infinity;
      for (let i = 0; i < 180 / DT; i++) {
        for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
        sim.step(DT, still(sim));
        worst = Math.min(worst, boss.flight.position.distanceTo(planet.pos) - planet.harm - boss.radius);
      }
      assert.ok(worst > 0, `${role}, you ${off} off it: ${(-worst).toFixed(0)} inside`);
    }
  }
});
