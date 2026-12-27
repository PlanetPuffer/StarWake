// What the Crescent defends itself with (src/sim/crescent.js, src/sim/crescentthorns.js): six spitters that turn on whoever is
// near, each of which can be shot off, and the thorns its horns throw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { THORNS } from '../src/gen/warships/crescent.js';
import { hullGap, hullPoint, shipHit } from '../src/sim/boss.js';
import { SHARE } from '../src/sim/bossquarry.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { THORN, THORN_TELL } from '../src/sim/crescentthorns.js';
import { pivotPoint } from '../src/sim/pivots.js';
import { SPITS_BEAR } from './curvekit.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

/** The Crescent alone, with nothing on its lines; `quiet`: its spitters hold their fire; `wing`: so many squadmates of yours. */
function alone({ seed = 3, quiet = false, wing = 0 } = {}) {
  const sim = openSpace(wing ? squadronSim({ wing, seed }) : arena({}, {}, seed)), c = sim.callCrescent(new Vector3(0, 0, -1));
  for (let i = 0; i < (CAPITAL_ARRIVAL + 0.1) / DT; i++) sim.step(DT, controls(sim));
  for (const l of c.lines) if (l.wreck) l.wreck.husk.alive = false;
  if (quiet) for (const s of spits(c)) s.stun = 1e9;
  sim.invincible = false;
  sim.drainEvents();
  return { sim, c };
}
const spits = (c) => c.parts.filter((p) => p.role === 'pdturret');
const spit = (c, n) => c.parts.find((p) => p.of === `spit-${n}`);
/** You held at `at` of the ship's own frame, moving with it, `drift` (units a second in that frame) besides. */
function hold(sim, c, at, drift = null) {
  const f = sim.player.flight;
  hullPoint(c, at, f.position);
  f.velocity.copy(c.flight.velocity);
  if (drift) f.velocity.add(drift.clone().applyQuaternion(c.flight.quaternion));
}
/** `seconds` with `each(i)` before every step; what happened. */
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) {
    if (each(i) === false) break;
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const life = (sim) => sim.player.dmg.hull + sim.player.dmg.shield;
const heal = (sim) => { const d = sim.player.dmg; d.hull = d.hullMax; d.shield = d.shieldMax; };

/** Places `far` off its hull all round it, in its own frame. */
function around(c, far, n = 240) {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), way = new Vector3(r * Math.cos(i * 2.39996), y, r * Math.sin(i * 2.39996)), at = new Vector3();
    let t = far;
    for (let k = 0; k < 40; k++) {
      const gap = hullGap(c, hullPoint(c, at.copy(way).multiplyScalar(t), new Vector3()), 1e4);
      if (gap >= far - 0.5) break;
      t += far - gap;
    }
    return at;
  });
}
/** Which of its live spitters have a line to `at` (its own frame), over their mounts and past its own hull. */
function bearing(c, at) {
  const to = hullPoint(c, at, new Vector3()), from = new Vector3();
  return spits(c).filter((s) => {
    if (!s.alive) return false;
    const way = to.clone().sub(s.flight.position), d = way.length();
    return d <= 500 && way.dot(s.mount.up) > s.mount.cone * d && shipHit(c, pivotPoint(s, 0, from), to, 0.5, 1) === null;
  });
}

test('two spitters or more bear on nearly every place round it, and one at least on all but a few', () => {
  const { c } = alone();
  let sum = 0;
  for (const [far, two, one] of [[140, 0.93, 1], [250, 0.93, 1], [70, 0.8, 0.96]]) {
    const n = around(c, far).map((at) => bearing(c, at).length), share = (least) => n.filter((k) => k >= least).length / n.length;
    assert.ok(share(2) >= two, `${far} off: two bear on ${share(2)}`);
    assert.ok(share(1) >= one, `${far} off: one bears on ${share(1)}`);
    assert.ok(n.filter((k) => k > 3).length / n.length < 0.08, `${far} off: more than three on ${n.filter((k) => k > 3).length}`); // dead astern and dead ahead, where both flanks see you
    if (far > 70) sum += n.reduce((a, b) => a + b, 0) / n.length / 2;
  }
  assert.ok(Math.abs(sum - SPITS_BEAR) < 0.15, `${sum} bear on a place, the mean: the difficulty model has ${SPITS_BEAR}`);
});

test('with the two spitters of one flank shot off, that side has one left at most', () => {
  const { sim, c } = alone();
  const side = around(c, 140).filter((at) => at.x > 90);
  assert.ok(side.length > 40);
  const before = side.filter((at) => bearing(c, at).length >= 2).length / side.length;
  for (const n of [3, 5]) { const s = spit(c, n); assert.ok(s.mount.normal.x > 0.9); sim.projectiles.spawn({ pos: s.flight.position.clone().addScaledVector(s.mount.up, 20), vel: s.mount.up.clone().multiplyScalar(-400), damage: 500, owner: 'player', life: 1, radius: 0.6 }); }
  run(sim, 0.3);
  assert.deepEqual([3, 5].map((n) => spit(c, n).alive), [false, false]);
  const after = side.filter((at) => bearing(c, at).length >= 2).length / side.length;
  assert.ok(before > 0.95 && after < 0.02, `${before} before, ${after} after`);
});

test('its spitters turn on you wherever you go, and fire from where their barrels are drawn', () => {
  const { sim, c } = alone();
  const s = spit(c, 3), shots = [];
  for (const at of [new Vector3(200, 60, -150), new Vector3(200, 60, 200)]) {
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    const events = run(sim, 5, () => { hold(sim, c, at); heal(sim); });
    const mine = events.filter((e) => e.type === 'shot' && e.id === s.id);
    assert.ok(mine.length >= 2, `${mine.length} shots`);
    const want = sim.player.flight.position.clone().sub(pivotPoint(s, 0, new Vector3())).normalize();
    assert.ok(mine.at(-1).dir.angleTo(want) < 0.2);
    shots.push(s.pivots[0].yaw);
  }
  assert.ok(Math.abs(shots[0] - shots[1]) > 1, `it swung from ${shots[0]} to ${shots[1]}`);
});

test('no place near it is safe for a minute, nor any so far off as its guns reach', () => {
  const places = [[0, 200, 220], [0, -210, 200], [0, 20, 330], [0, 0, -330], [170, 0, 0], [-170, 90, -40], [0, 60, -130], [60, 230, -60], [150, -200, -100], [420, 60, 0], [-30, -20, 480]];
  for (const p of places) {
    const { sim, c } = alone(), at = new Vector3(...p);
    let harm = 0;
    run(sim, 60, () => { hold(sim, c, at); const was = life(sim); harm += sim.player.dmg.hullMax + sim.player.dmg.shieldMax - was; heal(sim); });
    assert.ok(harm > 12, `${p}: ${harm.toFixed(0)} in a minute`);
  }
});

test('a horn lights, then throws its thorns at whom it lit for: straight on you are hit, out of their plane you are not', () => {
  const at = new Vector3(230, 20, -60), along = (n) => new Vector3(...THORNS[n].at(-1)).sub(new Vector3(...THORNS[n][0])).normalize();
  for (const [name, drift, hit] of [['straight on', new Vector3(0, 0, 40), true], ['turned off across the row', new Vector3(0, 0, 40), false], ['turned off along the row', new Vector3(0, 0, 40), true]]) {
    const { sim, c } = alone({ quiet: true });
    let lit = null, thrown = null, harm = 0, left = Infinity;
    const p = at.clone(), v = drift.clone();
    const events = [];
    for (let i = 0; i < 30 / DT && left > 0; i++) {
      if (lit) p.addScaledVector(v, DT);
      hold(sim, c, p, lit ? v : null);
      const was = life(sim);
      sim.step(DT, controls(sim));
      harm += Math.max(0, was - life(sim));
      heal(sim);
      for (const e of sim.drainEvents()) {
        events.push(e);
        if (e.type === 'thornsLit' && !lit) lit = { e, t: sim.time };
        if (e.type === 'thornsThrown' && !thrown) { thrown = { e, t: sim.time }; left = 3; }
      }
      if (c.thorns.aim && name.startsWith('turned off')) v.set(0, 0, 0).add(name.endsWith('across the row') ? new Vector3(0, 0, -40) : along(c.thorns.horn).multiplyScalar(9).add(drift)); // as the light reaches the tip
      if (thrown) left -= DT;
    }
    assert.ok(lit && thrown, name);
    assert.ok(Math.abs(thrown.t - lit.t - THORN_TELL) < 0.05, `${name}: ${thrown.t - lit.t} s of warning`);
    assert.equal(thrown.e.horn, lit.e.horn);
    assert.equal(lit.e.mate, undefined);
    assert.equal(thrown.e.mate, undefined);
    assert.equal(harm > 0, hit, `${name}: ${harm}`);
  }
});

test('the two horns take turns, and one with both its winches off is silent', () => {
  const { sim, c } = alone({ quiet: true });
  const at = new Vector3(240, 0, -60), horns = (events) => events.filter((e) => e.type === 'thornsThrown').map((e) => e.horn);
  const both = horns(run(sim, 30, () => { hold(sim, c, at); heal(sim); }));
  assert.ok(both.length >= 3 && both.includes(0) && both.includes(1), `${both}`);
  for (const w of c.vital.slice(0, 2)) sim.projectiles.spawn({ pos: w.flight.position.clone().addScaledVector(w.mount.up, 30), vel: w.mount.up.clone().multiplyScalar(-400), damage: 500, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.3);
  assert.deepEqual(c.vital.map((w) => w.alive), [false, false, true, true]);
  assert.ok(c.alive);
  run(sim, 3, () => { hold(sim, c, at); heal(sim); });
  const after = horns(run(sim, 30, () => { hold(sim, c, at); heal(sim); }));
  assert.ok(after.length >= 3 && after.every((n) => n === 1), `${after}`);
});

test('a horn whose last winch goes while it is lit throws nothing', () => {
  const { sim, c } = alone({ quiet: true }), at = new Vector3(240, 0, -60);
  run(sim, 20, () => { hold(sim, c, at); return c.thorns.horn < 0; });
  const n = c.thorns.horn;
  assert.ok(n >= 0);
  for (const w of c.vital.slice(2 * n, 2 * n + 2)) sim.projectiles.spawn({ pos: w.flight.position.clone().addScaledVector(w.mount.up, 30), vel: w.mount.up.clone().multiplyScalar(-400), damage: 500, owner: 'player', life: 1, radius: 0.6 });
  assert.ok(!run(sim, 2, () => hold(sim, c, at)).some((e) => e.type === 'thornsThrown' && e.horn === n));
});

test('its thorns leave its horns, clear of its own hull', () => {
  const { c } = alone();
  for (const list of THORNS) for (const p of list) assert.ok(hullGap(c, hullPoint(c, p, new Vector3()), 50) > 1);
  assert.equal(new Set(THORNS.map((l) => l.length)).size, 1);
});

test("a squadmate working on it is thrown at too, and the warning says so", () => {
  const { sim, c } = alone({ quiet: true, wing: 2 });
  assert.ok(sim.wing.length > 0);
  const at = new Vector3(240, 0, -60), side = new Vector3(-240, 0, -60), said = [];
  run(sim, 200, () => {
    hold(sim, c, at);
    heal(sim);
    for (const e of sim.enemies) if (e.alive && !e.mount) e.alive = false;
    for (const w of sim.wing) { hullPoint(c, side, w.flight.position); w.dmg.hull = w.dmg.hullMax; }
  }).forEach((e) => { if (e.type === 'thornsLit' || e.type === 'thornsThrown') said.push(e); });
  const thrown = said.filter((e) => e.type === 'thornsThrown'), mates = thrown.filter((e) => e.mate !== undefined).length / thrown.length;
  assert.ok(thrown.length > 15);
  assert.ok(mates > SHARE * 0.3 && mates < SHARE * 2.2, `${mates} of them a squadmate's`);
  for (const e of thrown) assert.equal(e.mate, said[said.indexOf(e) - 1].mate);
});
