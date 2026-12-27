// The Keep's fight (src/sim/walkerkeep.js): no front, guns that can be shot out and what that is worth, its flak, its crown's missiles and
// its wheel of fire. What it shares with the siege gun: walkerfight.test.js. How hard it is: walkerbalance.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DRAWN, shapesFor } from '../src/gen/walkerpath.js';
import { WALKERS, planWalker } from '../src/gen/walkerplan.js';
import { closedBy, hurtable } from '../src/sim/targeting.js';
import { ATTACKS as ALL } from '../src/sim/walkerattacks.js';
import { walkerPay } from '../src/sim/walkerfight.js';
import { DT } from './simkit.js';
import { by, far, ground, hold, strike, told } from './walkerkit.js';

const ATTACKS = ALL.keep, STEP = (2 * Math.PI) / 5, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const keep = (over) => ground({ walker: 'keep', seed: 2, ...over }); // (open ground: nothing round it hides you)
const guns = (w) => w.guns.filter(Boolean);
/** Its guns `gone` shot out (their numbers, from 0). */
const unarm = (sim, gone) => { for (const i of gone) { strike(sim, guns(sim.walker)[i], 1e5); hold(sim, 0.3, far(sim)); } };
/** How far round from its front gun `i` rests, and the middle between it and the next. */
const REST = WALKERS.keep.guns.filter((g) => g.hull).map((g) => g.rest);
const between = (i, j) => REST[i] + wrap(REST[j] - REST[i]) / 2;

test('whole, two of its guns fire at you wherever you are round it, and it turns for none of it', () => {
  for (let k = 0; k < 8; k++) {
    const sim = keep(), { walker: w } = sim, yaw = w.gait.yaw, place = by(sim, 420, (k / 8) * 2 * Math.PI, 180);
    w.takes(w.core, 'player');
    let most = 0;
    hold(sim, 7, () => place, () => { most = Math.max(most, w.attacks.pair.length); });
    assert.equal(most, 2, `${k * 45} degrees round`);
    assert.equal(w.gait.yaw, yaw);
  }
});

test('a gun shot out pays nothing itself and goes up with its store: half of each knee beside it, so two side by side bring down the leg between', () => {
  const sim = keep(), { walker: w } = sim, at = far(sim), score = sim.score, facts = planWalker('keep'), whole = w.knees[0].dmg.hullMax, events = [];
  const share = () => w.knees.map((k) => (k.alive ? Math.round((100 * k.dmg.hull) / whole) : 0)), out = (i) => { assert.ok(hurtable(sim, guns(w)[i])); strike(sim, guns(w)[i], 1e5); events.push(...hold(sim, 0.4, at)); };
  out(0);
  const [a, b] = facts.beside[0], half = share();
  for (let k = 0; k < 5; k++) assert.equal(half[k], k === a || k === b ? 50 : 100);
  assert.equal(sim.score, score, 'nothing for the gun');
  assert.deepEqual(told(events, 'gun').map((e) => e.blind), [false], 'one gone, some gun still bears everywhere');
  out(1);
  const between = facts.beside[0].find((k) => facts.beside[1].includes(k));
  assert.equal(w.knees[between].alive, false);
  assert.equal(w.gait.broken, 1);
  assert.ok(sim.score > score, 'a knee pays whatever broke it');
  assert.equal(closedBy(sim, w.core), 'sealed');
  for (const i of [2, 3]) out(i);
  assert.ok(w.open, 'four of them side by side are a way to its core too');
  assert.deepEqual(told(events, 'gun').map((e) => e.blind), [false, true, false, false], 'told once that a side is blind');
  assert.equal(told(events, 'knee').length, 3);
  assert.equal(sim.score - score, Math.round(10 * walkerPay(8) * 0.4));
  out(4);
  const quiet = told(hold(sim, 20, () => by(sim, 420, 1, 110)), 'guns');
  assert.equal(quiet.length, 0, 'no guns, no bursts');
  strike(sim, w.core, 1e5);
  hold(sim, 0.4, at);
  assert.equal(w.mode, 'dead');
  assert.equal(sim.score - score, 10 * walkerPay(8));
  assert.ok(!sim.enemies.some((e) => e.alive && w.has(e)));
});

test('its guns may be left alone: three knees open it', () => {
  const sim = keep(), { walker: w } = sim, at = far(sim);
  for (const k of [0, 1, 3]) { strike(sim, w.knees[k], 1e5); hold(sim, 0.4, at); }
  assert.ok(w.open && guns(w).every((g) => g.alive));
});

test('two guns side by side gone, that side is quiet, its flak and its crown blind there, until it has turned its good ones to you', () => {
  const sim = keep(), { walker: w } = sim;
  unarm(sim, [0, 1]);
  const yaw = w.gait.yaw, place = by(sim, 400, between(0, 1), 110);
  hold(sim, 0.5, () => place);
  const bursts = [], blind = [], turned = [];
  let t = 0;
  hold(sim, 50, () => place, (now) => { t += DT; for (const e of now) if (e.type === 'walker') { if (e.what === 'guns') bursts.push(t); else if (e.what === 'flak' || e.what === 'salvo') blind.push(t); } turned.push(Math.abs(wrap(w.gait.yaw - yaw))); });
  assert.ok(bursts[0] > 9, `its first burst comes after ${bursts[0]?.toFixed(1)} s`);
  assert.ok(blind[0] > 9, `its flak and its crown are as blind there: ${blind[0]?.toFixed(1)} s`);
  assert.ok(blind.length > 2, 'and no longer than that');
  assert.ok(bursts.length > 2, 'and then they come again');
  assert.ok(turned.at(-1) > 0.9, `it has turned ${turned.at(-1).toFixed(2)}`);
  assert.equal(turned.at(-1), turned.at(-60), 'no further than it needs');
  const rate = Math.max(...turned.slice(60).map((v, i) => (v - turned[i]) / (60 * DT)));
  assert.ok(rate < 0.1, 'slowly: a ship can keep ahead of it');
});

test('its missiles leave its crown all round, three and one more for each knee gone, five at most, and come round after you', () => {
  for (const [gone, count] of [[0, 3], [1, 4], [2, 5], [4, 5]]) {
    const sim = keep(), { walker: w } = sim, place = by(sim, 500, 2, 130);
    for (let k = 0; k < gone; k++) { strike(sim, w.knees[k], 1e5); hold(sim, 0.3, far(sim)); }
    w.takes(w.core, 'player');
    const ways = [];
    let hit = false;
    hold(sim, 16, () => place, (now) => {
      for (const e of now) if (e.type === 'walker' && e.gun === 'salvo') ways.push(e.way);
      sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.pos.distanceTo(place) < 40) hit = true; });
      return ways.length >= count && hit;
    });
    assert.equal(ways.length, count, `${gone} knees gone`);
    assert.ok(hit, 'they reach one who does not turn');
    assert.ok(ways.every((v) => v.y > 0.4) && ways.some((v, i) => i && v.angleTo(ways[0]) > 0.8), 'up and out, each its own way');
  }
});

test('its flak bursts where you will be if you fly on as you do: a change of turn is out of it; with two knees gone a second waits where you would be flown straight', () => {
  for (const [gone, rings, turn] of [[0, 1, 0], [0, 1, 0.25], [2, 2, 0.35]]) {
    const sim = keep(), { walker: w } = sim, V = 60, from = by(sim, 420, 4, 260);
    for (let k = 0; k < gone; k++) { strike(sim, w.knees[k], 1e5); hold(sim, 0.3, far(sim)); }
    const f = sim.player.flight, course = (t) => (turn ? new Vector3(Math.sin(turn * t) / turn, 0, (1 - Math.cos(turn * t)) / turn) : new Vector3(t, 0, 0)).multiplyScalar(V).add(from);
    let t = 0, laid = null;
    const seen = [];
    for (; t < 9 && seen.length === 0; t += DT) {
      if (t > 2) w.takes(w.core, 'player'); // (it has seen how you turn)
      f.position.copy(course(t)); f.velocity.copy(course(t + DT)).sub(course(t)).divideScalar(DT);
      f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), f.velocity.clone().normalize());
      sim.step(DT, hold.still(sim));
      const marks = sim.drainEvents().filter((e) => e.type === 'flakMark');
      if (marks.length && t > 3) { seen.push(...marks); laid = t; }
    }
    assert.equal(seen.length, rings, `${gone} knees gone`);
    const on = course(laid + seen[0].life);
    assert.ok(seen[0].pos.distanceTo(on) < 12, `its ring stands ${seen[0].pos.distanceTo(on).toFixed(0)} from where you would be`);
    if (rings > 1) assert.ok(seen[1].pos.distanceTo(f.position.clone().addScaledVector(f.velocity, seen[1].life)) < 12);
    let burst = null;
    for (let u = 0; u < seen[0].life + 0.3 && !burst; u += DT) {
      f.position.copy(by(sim, 700, 1, 300)); f.velocity.set(0, 0, 0);
      sim.step(DT, hold.still(sim));
      const e = sim.drainEvents().find((o) => o.type === 'burst' && o.kind === 'flak');
      if (e) burst = { at: e.pos, t: u };
    }
    assert.ok(burst, 'it bursts there, whoever has gone');
    assert.ok(seen.some((m) => burst.at.distanceTo(m.pos) < 12), `${burst.at.distanceTo(seen[0].pos)}`);
    assert.ok(Math.abs(burst.t - seen[0].life) < 0.25, 'as its ring closes');
  }
});

test('from its first knee on it fires its wheel: right round between its five guns, at the height it had you, and a gun gone is a gap in it', () => {
  const whole = keep();
  assert.equal(told(hold(whole, 20, () => by(whole, 400, 0, 110), () => { whole.walker.takes(whole.walker.core, 'player'); }), 'wheel').length, 0, 'not while it is whole');
  for (const gone of [[], [2], [1, 2]]) {
    const sim = keep(), { walker: w } = sim;
    strike(sim, w.knees[0], 1e5);
    hold(sim, 0.3, far(sim));
    unarm(sim, gone);
    const covered = new Array(36).fill(false), bolts = new Set();
    const mid = w.body.flight.position;
    let pitch = null;
    hold(sim, 30, () => by(sim, 420, 0.2, 200), () => {
      if (!w.attacks.wheel) return bolts.size > 0;
      sim.projectiles.forEachActive((b) => {
        const key = `${b.index}:${b.life.toFixed(3)}`, born = b.life > (ATTACKS.wheel.to * 1.2) / ATTACKS.wheel.speed - 2 * DT;
        if (b.owner !== 'enemy' || !born) return;
        bolts.add(`${sim.time}:${key}`);
        const v = b.vel, a = wrap(Math.atan2(-v.x, -v.z) - w.gait.yaw);
        covered[Math.floor(((a + Math.PI) / (2 * Math.PI)) * 36) % 36] = true;
        pitch = Math.atan2(v.y, Math.hypot(v.x, v.z));
      });
      return false;
    });
    assert.ok(bolts.size > 40, `${bolts.size} bolts`);
    const open = covered.filter((c) => !c).length;
    if (!gone.length) assert.equal(open, 0, 'no way round it');
    else assert.ok(Math.abs(open - 7.2 * gone.length) <= 1.5, `${gone.length} gone leave ${open * 10} degrees open`);
    assert.ok(pitch > 0.15 && Math.abs(mid.y) < 1e6, 'at your height');
  }
});

test('its missiles reach one far off, however slowly they circle there', () => {
  const sim = keep(), at = by(sim, 1200, 2, 200);
  let hits = 0;
  hold(sim, 30, (t) => new Vector3(at.x + Math.cos(t) * 45, at.y, at.z + Math.sin(t) * 45), (now) => { sim.walker.takes(sim.walker.core, 'player'); hits += now.filter((e) => e.type === 'playerHit').length; });
  assert.ok(hits > 2, `${hits} hits`);
});

test('every attack of its shows itself for its whole warning, and it has one for each place you may be', () => {
  const falls = {};
  const sim = keep(), { walker: w } = sim, at = { far: by(sim, 840, 0.6, 200), mid: by(sim, 380, Math.PI, 180), near: by(sim, 95, 1, 45), top: by(sim, 30, 1, 330) }, shown = {}, came = {};
  w.takes(w.core, 'player');
  strike(sim, w.knees[1], 1e5);
  for (const [name, place] of Object.entries(at)) hold(sim, 40, () => place, () => {
    for (const k of Object.keys(ATTACKS)) {
      const was = shown[k] ?? 0, lit = w.attacks.lit[k];
      if (lit < 0 && was > 0) { (falls[k] ??= []).push(was); (came[name] ??= new Set()).add(k); }
      shown[k] = Math.max(0, lit);
    }
  });

  for (const k of ['guns', 'flak', 'salvo', 'wheel', 'stamp', 'missiles']) {
    assert.ok(falls[k]?.length > 0, `${k} never comes`);
    for (const warned of falls[k]) assert.ok(warned >= ATTACKS[k].warn - 3 * DT, `${k} shows itself ${warned}`);
  }
  assert.ok(came.far.has('flak') && came.far.has('salvo') && came.mid.has('wheel') && came.near.has('stamp') && came.top.has('missiles'));
});

test('at its work it fires over the horizon and never at you', () => {
  const sim = keep();
  for (const e of sim.enemies) if (!sim.walker.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
  const place = by(sim, 700, Math.PI / 2, 300), events = hold(sim, 60, () => place);
  assert.equal(sim.walker.mode, 'work');
  assert.ok(told(events, 'horizon').length >= 2);
  assert.equal(sim.ordnance.activeCount + sim.projectiles.activeCount, 0);
});

test('which one comes: a side\'s own in half its meetings, the gantry\'s share to the others evenly while it does not fight, the Keep last of those tried', () => {
  assert.deepEqual([...DRAWN], ['siege', 'keep']);
  for (const [side, siege] of [['hegemony', 0.625], ['compact', 0.5], ['rogue', 0.375]]) {
    let n = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const order = shapesFor(seed, side);
      assert.equal(new Set(order).size, 2);
      if (order[0] === 'siege') n++;
    }
    assert.ok(Math.abs(n / 2000 - siege) < 0.035, `${side}: the siege gun in ${n / 20}%`);
  }
});
