// The three ways a Swarm's fight goes (droneswarm.js WAYS; the owner, 29 December 2026: "so we aren't always 'surprised' by the
// fourth"): three command drones and a fourth that hides, four from the start, or three and no more.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SWARM, WAYS, wayOf } from '../src/sim/droneswarm.js';
import { bossBar } from '../src/ui/hud.js';
import { SWARM_SAYS, messageFor } from '../src/ui/messages.js';
import { DT, arena, controls } from './simkit.js';
import { squadronSim } from './handskit.js';
import { swarmSim } from './swarmkit.js';

/** Command drone `w` shot down now, whatever its seals. */
function fell(sim, w) {
  const { ship } = sim.swarm.commands[w];
  for (let k = 0; k < 20 && ship.alive; k++) {
    Object.assign(ship.dmg.staying, { seal: 0, heat: 0 });
    ship.dmg.hull = Math.min(ship.dmg.hull, 1);
    sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, 0, 14)), vel: new Vector3(0, 0, -900), damage: 1e9, owner: 'player', life: 1, radius: 1, source: sim.player.id, pierce: 400 });
    sim.step(DT, controls(sim));
  }
  assert.ok(!ship.alive, `command drone ${w} down`);
}
/** The fight of `way`, its command drones shot down one after another, `apart` seconds apart: the sim, its events, the scores of each fall, the most drones out at once. */
function through(way, { seed = 5, apart = 6 } = {}) {
  const sim = swarmSim(seed, 8, 'droneswarm', way), s = sim.swarm, events = [], bars = [], before = sim.score;
  sim.drainEvents(); // its coming
  sim.invincible = true;
  const run = (seconds) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim)); for (const e of sim.drainEvents()) events.push(e); } };
  let n = 0;
  while (sim.boss?.alive && n < 5) {
    run(apart);
    const w = s.commands.findIndex((c) => c.ship.alive);
    if (w < 0) { run(DT); continue; }
    fell(sim, w);
    for (const e of sim.drainEvents()) events.push(e);
    n++;
    if (sim.boss) bars.push(bossBar(sim));
  }
  run(1);
  return { sim, s, events, bars, falls: n, score: sim.score - before };
}

test('the seed picks the way, half the time the surprise and a quarter each of the others, and always the same one', () => {
  const n = { surprise: 0, four: 0, three: 0 };
  for (let k = 0; k < 400; k++) n[wayOf(k / 400)]++;
  assert.deepEqual(n, { surprise: 200, four: 100, three: 100 });
  const drawn = (seed) => { const sim = arena({}, {}, seed);
    sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm'); return sim.swarm.plan; };
  const seen = Array.from({ length: 24 }, (_, k) => drawn(k + 1));
  assert.deepEqual([...new Set(seen)].sort(), Object.keys(WAYS).sort());
  assert.deepEqual(seen.slice(0, 6), [1, 2, 3, 4, 5, 6].map(drawn));
});

test('four from the start: each with a quarter of the drones and of the bar, no fourth that wakes, no launch ship back, no warship, and the fourth fall is the end', () => {
  const sim = swarmSim(5, 8, 'droneswarm', 'four'), s = sim.swarm;
  assert.equal(s.commands.length, 4);
  for (let w = 0; w < 4; w++) assert.ok(Math.abs(s.flying(w) - s.N / 4) <= 1);
  assert.deepEqual([...bossBar(sim).marks], [3 / 4, 1 / 2, 1 / 4]);
  assert.ok(Math.abs(s.bar() - 1) < 1e-6);
  const { events, falls, s: after, sim: over } = through('four');
  assert.equal(falls, 4);
  assert.ok(!over.boss?.alive && after.done);
  assert.equal(events.filter((e) => e.type === 'swarm' && ['wakes', 'jumpIn'].includes(e.what)).length, 0);
  assert.equal(after.ship, null);
  assert.deepEqual(events.filter((e) => e.type === 'swarm' && e.what === 'fell').map((e) => e.left), [3, 2, 1]);
});

test('its four fly two shapes at once, two squads to each, and press you from the start', () => {
  const sim = swarmSim(4, 8, 'droneswarm', 'four'), s = sim.swarm;
  sim.invincible = true;
  let paired = 0, both = 0;
  for (let t = 0; t < 20; t += DT) {
    sim.step(DT, controls(sim));
    if (!s.pair) continue;
    paired += DT;
    if (s.wings.length === 2 && s.second.wings.length === 2) both += DT;
    assert.ok(s.shape !== s.second.shape || s.second.shape === 'loose', 'never the same twice');
  }
  assert.ok(paired > 10 && both > 10, `${paired.toFixed(0)} s in pairs`);
});

test('three and no more: the third fall is the end, at once, and it is shown as the end', () => {
  const { sim, s, events, falls } = through('three');
  assert.equal(falls, 3);
  assert.ok(s.done && !sim.boss?.alive);
  assert.ok(events.some((e) => e.type === 'explode' && e.role === 'droneswarm'));
  assert.ok(events.some((e) => e.type === 'swarm' && e.what === 'lightsOut' && e.last), 'the lights go out for good');
  assert.equal(events.filter((e) => e.type === 'swarm' && e.what === 'wakes').length, 0);
});

test('till the second falls nobody can tell the surprise from the three: the same bar, marks, words, pay and drones, step for step', () => {
  const [a, b] = ['surprise', 'three'].map((way) => {
    const sim = swarmSim(7, 8, 'droneswarm', way), seen = [];
    sim.invincible = true;
    const run = (seconds) => {
      for (let t = 0; t < seconds; t += DT) {
        sim.step(DT, controls(sim));
        const said = sim.drainEvents().map((e) => messageFor(e, sim)).filter(Boolean).map((m) => m.news?.text ?? m.text);
        const bar = bossBar(sim);
        seen.push([bar.hull.toFixed(4), bar.marks.join(), said.join('|'), sim.score, sim.swarm.shape, sim.swarm.alive].join(' · '));
      }
    };
    run(12);
    fell(sim, 0);
    run(12);
    return seen;
  });
  assert.deepEqual(a, b);
});

test('the three: a third more drones come in to the last, half as the second falls and half as it is hurt to half its hull, from both sides and far off, and it is sealed meanwhile', () => {
  const sim = swarmSim(6, 8, 'droneswarm', 'three'), s = sim.swarm, { swell: W } = SWARM, came = [];
  sim.invincible = true;
  const more = Math.round((s.flock * W.share) / 2);
  assert.equal(s.N, s.flock + 2 * more);
  assert.equal(s.flying(0) + s.flying(1) + s.flying(2), s.flock, 'none of them at first');
  const run = (seconds) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim)); came.push(...sim.drainEvents().filter((e) => e.type === 'swarm' && e.what === 'more')); } };
  /** What comes as `now` is done: how many, on how many sides of the last one as you look at it, how far from it the nearest. */
  const comes = (now) => {
    const were = [...s.state], n = came.length;
    now();
    came.push(...sim.drainEvents().filter((e) => e.type === 'swarm' && e.what === 'more'));
    for (let k = 0; k < 60 && came.length === n; k++) run(DT);
    const at = sim.player.flight.position, to = s.commands[2].pos.clone().sub(at), sides = new Set();
    let count = 0, near = Infinity;
    for (let i = s.flock; i < s.N; i++) {
      if (were[i] || !s.state[i]) continue;
      count++;
      near = Math.min(near, s.commands[2].pos.distanceTo(new Vector3(s.px[i], s.py[i], s.pz[i])));
      sides.add(Math.sign(to.x * (s.pz[i] - at.z) - to.z * (s.px[i] - at.x)));
    }
    return { count, near, sides: sides.size };
  };
  run(4);
  fell(sim, 0);
  run(5);
  assert.equal(came.length, 0);
  const last = s.commands[2].ship, dmg = last.dmg;
  for (const now of [() => fell(sim, 1), () => { run(6); Object.assign(dmg.staying, { seal: 0, heat: 0 }); dmg.hull = dmg.hullMax / 2; last.phase = 2; }]) {
    const { count, near, sides } = comes(now);
    assert.equal(count, more);
    assert.ok(near > W.off - 60, `${near.toFixed(0)} off`);
    assert.equal(sides, 2);
    assert.ok(dmg.staying.seal > W.seals - 1);
  }
  assert.equal(came.length, 2);
  const bar = s.bar();
  run(5);
  assert.ok(s.flying(2) > s.flock * 0.8 && s.bar() <= bar, 'its wing the bigger, its bar no fuller for it');
  let gathered = 0;
  for (let i = s.flock; i < s.N; i++) if (s.state[i] === 1 && s.commands[2].pos.distanceTo(new Vector3(s.px[i], s.py[i], s.pz[i])) < 250) gathered++;
  assert.ok(gathered > more, `${gathered} of them with it`);
});

test('of the four, each squad has a ring of its own, the fourth too', () => {
  const sim = swarmSim(6, 8, 'droneswarm', 'four'), s = sim.swarm;
  sim.invincible = true;
  s.begin('guns');
  for (let t = 0; t < SWARM.form[0] + 2; t += DT) sim.step(DT, controls(sim));
  const spread = [0, 1, 2, 3].map((w) => {
    const off = [];
    for (let i = 0; i < s.N; i++) if (s.state[i] === 1 && s.wing[i] === w) off.push(s.at.distanceTo(new Vector3(s.px[i], s.py[i], s.pz[i])));
    off.sort((a, b) => a - b);
    return off[Math.floor(off.length * 0.9)] - off[Math.floor(off.length * 0.1)];
  });
  for (const v of spread) assert.ok(v < 14, spread.map((x) => x.toFixed(0)).join());
});

test('the last two down at one blow are the end: nobody comes in to one that has fallen, and nothing says one is left', () => {
  for (const [way, first] of [['three', [0]], ['four', [0, 1]]]) {
    const sim = swarmSim(6, 8, 'droneswarm', way), s = sim.swarm, after = [];
    sim.invincible = true;
    for (const w of first) fell(sim, w);
    sim.drainEvents();
    for (const c of s.commands) c.ship.alive = false;
    for (let t = 0; t < 2; t += DT) { sim.step(DT, controls(sim)); after.push(...sim.drainEvents().filter((e) => e.type === 'swarm').map((e) => e.what)); }
    assert.ok(s.done, way);
    assert.ok(!after.includes('more') && !after.includes('fell') && after.includes('lightsOut'), `${way}: ${after}`);
  }
});

test('of the four, those left are sealed a while as one falls, and it is shown', () => {
  const sim = swarmSim(6, 8, 'droneswarm', 'four'), s = sim.swarm;
  sim.invincible = true;
  sim.drainEvents();
  s.commands[1].ship.alive = false;
  sim.step(DT, controls(sim));
  assert.equal(sim.drainEvents().filter((e) => e.type === 'bossSeal').length, 3);
  for (const w of [0, 2, 3]) assert.ok(s.commands[w].ship.dmg.staying.seal > SWARM.braced.four.shuts - 0.5);
});

test('the last of the three is as hard to kill as a fourth, its bar no fuller for it, and at half its hull it brings the rounds of a fourth', () => {
  const sim = swarmSim(6, 8, 'droneswarm', 'three'), s = sim.swarm;
  sim.invincible = true;
  const run = (seconds, each) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim)); each?.(); } };
  run(5);
  const last = s.commands[2].ship, had = last.dmg.hullMax;
  fell(sim, 0);
  const bar = s.bar();
  fell(sim, 1);
  assert.ok(last.dmg.hullMax > 2 * had);
  assert.ok(s.bar() < bar);
  last.dmg.hull = last.dmg.hullMax / 2;
  last.phase = 2;
  let clamps = 0;
  run(40, () => { if (s.clamps.drones.length) clamps++; });
  assert.ok(s.commands[2].defended && clamps > 60);
});

test('all three ways pay the same, and score the same', () => {
  const [a, b, c] = ['surprise', 'three', 'four'].map((way) => through(way, { apart: 5 }));
  assert.equal(a.falls, 4);
  for (const x of [b, c]) assert.ok(Math.abs(x.score - a.score) <= 4, `${a.score}, ${x.score}`);
});

test('four: its lines count four, and with three down the last has them all', () => {
  const { events, sim } = through('four'), said = events.filter((e) => e.type === 'swarm').map((e) => messageFor(e, sim)?.news?.text).filter(Boolean);
  for (const what of ['two', 'two4', 'one4']) assert.ok(SWARM_SAYS[what].some((line) => said.includes(line)), what);
  assert.ok(!SWARM_SAYS.wakes.concat(SWARM_SAYS.ship).some((line) => said.includes(line)));
});

test('each way goes for your squadmates too', () => {
  for (const way of ['four', 'three']) {
    let mates = 0;
    for (const seed of [1, 2, 3]) {
      const sim = squadronSim({ number: 8, wing: 4, mates: 4, seed });
      sim.invincible = true;
      sim.swarmWay = way;
      sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400)), 'droneswarm');
      for (let t = 0; t < 45 && sim.swarm; t += DT) {
        sim.step(DT, controls(sim, { throttle: 0.5 }));
        for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
        for (const { mark } of [sim.swarm, sim.swarm.second]) if (mark && mark !== sim.player) mates += DT;
      }
    }
    assert.ok(mates > 5, `${way}: ${mates.toFixed(0)} s on a wingman`);
  }
});
