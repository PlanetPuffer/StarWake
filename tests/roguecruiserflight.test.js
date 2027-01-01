// How the rogues' cruiser flies (src/sim/roguecruiserflight.js; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLIGHT, ROUND, charge, createFlight, meeting, kick, leave, tire, lose, share, stay, stepFlight, turnsOn } from '../src/sim/roguecruiserflight.js';
import { madeBy } from './madekit.js';
import { AGAINST, CALM, DT, LOSSES, flown, fly, hullBy, lost, pilot } from './roguecruiserkit.js';

const V = (...p) => new THREE.Vector3(...p), DEG = 180 / Math.PI;
/** You, weaving as you fly, at `speed`. */
function you(speed = 50) {
  const o = { pos: V(), vel: V() };
  return { ...o, step(t) { const a = t * 0.1 + 0.8 * Math.sin(t * 0.31); o.vel.set(Math.sin(a) * speed, speed * 0.2 * Math.sin(t * 0.4), -Math.cos(a) * speed); o.pos.addScaledVector(o.vel, DT); } };
}
const nose = (s) => V(0, 0, -1).applyQuaternion(s.q), off = (s, target) => nose(s).angleTo(target.pos.clone().sub(s.pos)) * DEG;
const across = (s, v) => v.clone().applyQuaternion(s.q.clone().invert()).setZ(0);
/** How far its own upright leans from the world's, seen along its nose. */
const rolled = (s) => { const up = V(0, 1, 0).applyQuaternion(s.q.clone().invert()); return Math.atan2(up.x, up.y) * DEG; };
const share95 = (list) => list.sort((a, b) => a - b)[Math.floor(list.length * 0.95)];
const SEEDS = [1, 2, 3, 4, 5, 6];

test('open, its prow stays on you as you weave, and it stays upright: the Y of its fins never turns over', () => {
  for (const seed of SEEDS) {
    const target = you(), s = createFlight({ seed, at: [0, 0, 430] }), offs = [], rolls = [];
    fly(s, target, 120, () => { if (s.state === 'glide') { offs.push(off(s, target)); rolls.push(Math.abs(rolled(s))); } });
    assert.ok(share95(offs) < 6, `seed ${seed}: ${share95(offs)} degrees off`);
    assert.ok(rolls.every((r) => r < 35), `seed ${seed}: rolled ${Math.max(...rolls)}`);
  }
});

test('it glides at gun range, for more of the fight than it runs, and slides both ways and up and down', () => {
  let glides = 0, runs = 0;
  const far = [], ways = new Set();
  for (const seed of SEEDS) {
    const target = you(), s = createFlight({ seed, at: [0, 0, 430] });
    fly(s, target, 120, () => {
      if (s.state === 'run') runs++;
      if (s.state !== 'glide') return;
      glides++; far.push(s.pos.distanceTo(target.pos));
      const v = across(s, s.vel.clone().sub(target.vel));
      if (v.length() > 25) ways.add(Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4)) & 7);
    });
  }
  far.sort((a, b) => a - b);
  assert.ok(far[Math.floor(far.length * 0.05)] > FLIGHT.near && far[Math.floor(far.length * 0.95)] < FLIGHT.far, `${far[Math.floor(far.length * 0.05)]} to ${far[Math.floor(far.length * 0.95)]}`);
  assert.ok(glides > 2 * runs, `${glides} against ${runs}`);
  assert.equal(ways.size, 8);
});

test('while it glides nothing but its fins pushes it across, each against its own jet, and none fires before it has glowed', () => {
  const target = { pos: V(), vel: V() }, s = createFlight({ seed: 3, at: [0, 0, 430] }), lit = [0, 0, 0], was = V();
  let pushed = 0, most = 0;
  was.copy(s.vel);
  fly(s, target, 13, () => {
    const got = across(s, s.vel.clone().sub(was).divideScalar(DT)), by = across(s, s.push);
    assert.ok(got.distanceTo(by) < 0.6, `${got.toArray()} against ${by.toArray()}`); // (the engines' own way turns with it in the step)
    pushed += by.length() > 5; most = Math.max(most, by.length());
    s.fins.forEach((f, i) => { if (f.fire > 0) assert.ok(lit[i] >= FLIGHT.glows - 0.03, `fin ${i} had glowed ${lit[i]}`); lit[i] = f.lit > 0 ? lit[i] + DT : 0; });
    was.copy(s.vel);
  });
  assert.ok(pushed > 60 && most > 15 && most <= FLIGHT.jet * 1.01);
});

test('its three fins can push it any way across; with one gone, not that one\'s way', () => {
  for (let a = 0; a < 6.28; a += 0.2) {
    const f = share(Math.cos(a), Math.sin(a), [true, true, true], [0, 0, 0]), way = [0, 1].map((c) => f.reduce((sum, v, i) => sum - v * [Math.sin(ROUND[i]), Math.cos(ROUND[i])][c], 0)); // each against its own jet
    assert.ok(Math.abs(Math.atan2(way[1], way[0]) - Math.atan2(Math.sin(a), Math.cos(a))) < 0.01, `${way} for ${a}`);
    assert.ok(f.filter((v) => v > 0).length <= 2 && Math.max(...f) <= 1 && Math.max(...f) > 0.55);
  }
  assert.deepEqual(share(0, 1, [true, true, false], [1, 1, 1]), [0, 0, 0]); // (the one that points down is what lifts it)
});

test('a fin shot off, it is slower to slide that fin\'s way, no worse the other, and glides less of the fight; two gone, less still', () => {
  const reach = (way, gone) => { // how far that way it has gone in 3 s
    const target = { pos: V(), vel: V() }, s = createFlight({ seed: 2, at: [0, 0, 430], slides: [[...way, 9]], gone });
    fly(s, target, 3); return -s.pos.x * Math.sign(way[0]) * (nose(s).z > 0 ? 1 : -1); // (its right is the world's: it looks down -z)
  };
  const left = [-55, 0], right = [55, 0];
  for (const [way, fin, spared] of [[left, 0, right], [right, 1, left]]) { // the fin up on its right pushes it left
    assert.ok(reach(way, [fin]) < reach(way, []) * 0.6, `${reach(way, [fin])} of ${reach(way, [])}`);
    assert.ok(reach(spared, [fin]) > reach(spared, []) * 0.9);
  }
  const glided = (gone) => SEEDS.reduce((sum, seed) => { const target = you(), s = createFlight({ seed, at: [0, 0, 430] }); s.stay = 1; gone.forEach((i) => lose(s, i)); fly(s, target, 120, () => { sum += s.state === 'glide'; }); return sum; }, 0);
  const all = [glided([]), glided([1]), glided([0, 1])];
  assert.ok(all[0] > all[1] && all[1] > all[2] && all.every((n) => n > (SEEDS.length * 60) / DT), all.join()); // (at least half its time, whatever is lost)
});

test('shut, it is as fast as you on the boost and runs straight but to give way; it goes by you, never through you', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const target = you(seed % 2 ? 60 : 45), s = createFlight({ seed, at: [0, 0, 430] }), straight = FLIGHT.turn / 2 + 0.02;
    let top = 0, turn = 0, most = 0, near = Infinity, was = 0, gave = false;
    fly(s, target, 120, () => {
      near = Math.min(near, s.pos.distanceTo(target.pos));
      if (s.state !== 'run') { gave = false; was = 0; return; }
      const turns = Math.hypot(s.spin.x, s.spin.y);
      top = Math.max(top, s.vel.length()); if (s.since > 1.5) most = Math.max(most, turns); // (before that, what is left of swinging round)
      gave = s.gives || (gave && turns > straight && turns <= was); // (and till that turn has died away)
      was = turns;
      if (!gave && s.since > 1.5 && s.pos.distanceTo(target.pos) > FLIGHT.meets + 40) turn = Math.max(turn, turns);
    });
    assert.ok(top > 140 && top < 156, `${top}`);
    assert.ok(turn < straight, `seed ${seed}: ${turn} going its way`);
    assert.ok(most < 0.65, `seed ${seed}: ${most} at the most`); // (giving way takes 0.62)
    assert.ok(near > 75, `seed ${seed}: ${near} from you`);
  }
});

test('you run, and it catches you', () => {
  const target = { pos: V(), vel: V(0, 0, -60) }, s = createFlight({ seed: 1, at: [0, 0, 1500], open: false });
  target.step = () => target.pos.addScaledVector(target.vel, DT);
  let opened = 0;
  fly(s, target, 60, (t) => { if (!opened && s.state === 'glide' && s.pos.distanceTo(target.pos) < 620) opened = t; });
  assert.ok(opened > 0 && opened < 30, `${opened}`);
});

test('it charges straight at you, and its hull goes by at 60 and more: it bears off as what its beams meet at reaches you', () => {
  for (const seed of SEEDS) {
    const target = { pos: V(), vel: V() }, s = createFlight({ seed, at: [0, 0, 430] });
    const hull = hullBy(s);
    let near = Infinity, point = Infinity;
    charge(s);
    fly(s, target, 7, () => { near = Math.min(near, hull.gap(target.pos)); if (s.state === 'run') point = Math.min(point, s.pos.clone().addScaledVector(nose(s), FLIGHT.meets).distanceTo(target.pos)); });
    assert.ok(point < 25, `its beams come within ${point} of you, if you stay`);
    assert.ok(near > 60, `its hull ${near}`);
  }
});

test('a charge goes by you: its hull 60 off if you stay or fly straight, 35 if you weave or come at it, and it never touches one who circles', () => {
  for (const [how, least] of [['still', 60], ['straight', 60], ['weaves', 35], ['at', 35], ['circles', 0]]) { // (on the boost you can still fly into it: a knock as with any great hull, tests/roguecruisersim.test.js)
    let charges = 0;
    for (const seed of [...Array.from({ length: 20 }, (_, i) => i + 1), 26, 52]) { // (52 met one who circles, and 26 one who weaves, while it led them by where they had been going)
      const target = pilot(how), s = createFlight({ seed, at: [0, 0, 430] }), hull = hullBy(s);
      let near = Infinity, when = '', state = '', on = false;
      fly(s, target, 100, (t) => {
        if (s.state === 'glide' && s.since > 2 + (seed % 5)) charge(s);
        if (s.state === 'run' && state !== 'run') { on = s.charging; charges += on; }
        state = s.state;
        if (!on || s.pos.distanceTo(target.pos) > 420) return;
        const g = hull.gap(target.pos);
        if (g < near) { near = g; when = `${s.state} at ${t.toFixed(1)}`; }
      });
      assert.ok(near > least, `${how}, seed ${seed}: ${near} off (${when})`);
    }
    assert.ok(charges > 80, `${how}: ${charges} charges`);
  }
});

test('a charge\'s line is laid as it launches: you step aside, and it goes on down it, by where you were', () => {
  for (const side of [-1, 1]) for (const seed of SEEDS) {
    const target = { pos: V(), vel: V() }, s = createFlight({ seed, at: [0, 0, 430] }), line = V();
    target.step = () => target.pos.addScaledVector(target.vel, DT);
    let launched = false, near = Infinity;
    charge(s);
    fly(s, target, 12, () => {
      if (s.state !== 'run' || !s.charging) return;
      if (!launched) { launched = true; line.copy(s.line); assert.ok(line.angleTo(target.pos.clone().sub(s.pos)) < 0.05); target.vel.set(150 * side, 0, 0); }
      const was = line.angleTo(target.pos.clone().sub(s.pos)), now = s.line.angleTo(target.pos.clone().sub(s.pos));
      assert.ok(now > was - 1e-9 || now > Math.PI / 2, `seed ${seed}: bent ${was - now} towards you`);
      near = Math.min(near, s.pos.distanceTo(target.pos));
    });
    assert.ok(launched && near > 200, `seed ${seed}: ${near}`);
    assert.ok(s.line.angleTo(line) < 1e-6, `seed ${seed}: its line moved by ${s.line.angleTo(line)}`);
  }
});

test('what a charge\'s beams meet at comes to whoever flies on as they were, straight at it too: its line stays there as it bears off itself', () => {
  for (const how of ['still', 'straight', 'at']) {
    let met = 0, charges = 0;
    for (const seed of SEEDS) {
      const target = pilot(how), s = createFlight({ seed, at: [0, 0, 430] }), end = V(), way = V();
      let miss = Infinity;
      charge(s);
      fly(s, target, 7, () => {
        if (s.state !== 'run' || !s.charging || s.since < FLIGHT.lights) return;
        way.subVectors(meeting(s, end), s.pos);
        miss = Math.min(miss, way.multiplyScalar(Math.max(0, Math.min(1, V().subVectors(target.pos, s.pos).dot(way) / way.lengthSq()))).add(s.pos).distanceTo(target.pos));
      });
      charges++;
      if (miss < 12) met++;
    }
    assert.ok(met >= 0.8 * charges, `${how}: ${met} of ${charges} came to them`);
  }
});

test('a charge asked for as it runs waits for its next; one it breaks off to leave goes by you as well', () => {
  const target = { pos: V(), vel: V() }, late = createFlight({ seed: 3, at: [0, 0, 430] });
  let point = Infinity;
  late.stay = 0;
  fly(late, target, 3); charge(late);
  fly(late, target, 25, () => { if (late.charging && late.state === 'run') point = Math.min(point, late.pos.clone().addScaledVector(nose(late), FLIGHT.meets).distanceTo(target.pos)); });
  assert.ok(point < 30, `${point}`);
  for (const seed of SEEDS) {
    const s = createFlight({ seed, at: [0, 0, 430] });
    let near = Infinity;
    charge(s);
    fly(s, target, 1.6); leave(s);
    fly(s, target, 8, () => { near = Math.min(near, s.pos.distanceTo(target.pos)); });
    assert.ok(near > 60, `seed ${seed}: ${near}`);
  }
});

test('right on top of you it is still somewhere', () => {
  const target = { pos: V(), vel: V() }, s = fly(createFlight(), target, 5);
  assert.ok([...s.pos.toArray(), ...s.q.toArray()].every(Number.isFinite));
});

test('a great gun\'s kick shoves it back, and its fins lean aft and stop it', () => {
  const target = { pos: V(), vel: V() }, s = createFlight({ seed: 2, at: [0, 0, 430], slides: [[0, 0, 60]] });
  let far = 0, aft = 0;
  kick(s, 40);
  fly(s, target, 4, () => { far = Math.max(far, s.pos.z - 430); if (s.fins.every((f) => f.fire > 0.3)) aft = Math.min(aft, s.lean); });
  assert.ok(far > 20 && far < 90, `${far}`);
  assert.ok(aft < -0.4 && s.vel.length() < 15, `${aft}, ${s.vel.length()}`);
});

test('it has had enough: it shuts and is gone, and does not open again', () => {
  const target = you(), s = createFlight({ seed: 4, at: [0, 0, 430] });
  leave(s);
  fly(s, target, 25, (t) => assert.ok(t < 1 || s.state === 'shuts' || s.state === 'run'));
  assert.ok(s.pos.distanceTo(target.pos) > 1500);
});

test('the longer it has been under fire, the slower it leaves: fresh as fast as any run, after a long fight half worn out', () => {
  const goes = (fire) => { const target = you(), s = createFlight({ seed: 4, at: [0, 0, 430] }); tire(s, fire); s.hurt = true; leave(s); fly(s, target, 25); return s.vel.length(); };
  const [fresh, mid, worn, later] = [0, (FLIGHT.wears[0] + FLIGHT.wears[1]) / 2, FLIGHT.wears[1], 600].map(goes);
  assert.ok(Math.abs(fresh - FLIGHT.run) < 5 && fresh > FLIGHT.tired + 10, `${fresh}`);
  assert.ok(mid < fresh - 20 && worn < mid - 20, `${fresh}, ${mid}, ${worn}`);
  assert.ok(Math.abs(worn - FLIGHT.goes[1]) < 5 && Math.abs(later - worn) < 1, `${worn}, ${later}`);
});

test('the same seed flies the same', () => {
  const end = () => { const s = createFlight({ seed: 9, at: [0, 0, 430] }); return fly(s, you(), 60).pos.toArray(); };
  assert.deepEqual(end(), end());
});

test('no ram: its hull goes by you 60 off and more, whether you stay, fly on, weave or come straight at it; and it never lies down on you', () => {
  for (const [how, least] of [['still', 60], ['straight', 60], ['weaves', 60], ['at', 60], ['circles', 30]]) { // (in a tight ring at full you turn into it again and again)
    for (let seed = 1; seed <= 20; seed++) {
      const target = pilot(how), s = createFlight({ seed, at: [0, 0, 430] }), hull = hullBy(s);
      let near = Infinity, when = '';
      fly(s, target, 100, (t) => { if (s.pos.distanceTo(target.pos) > 420) return; const g = hull.gap(target.pos); if (g < near) { near = g; when = `${s.state} at ${t.toFixed(1)}`; } });
      assert.ok(near > least, `${how}, seed ${seed}: ${near} off (${when})`);
    }
  }
});

test('with a fin or two off, or engines, it still goes by you, still holds its nose on you, and is slower by its engines', () => {
  for (const [gone, engines] of [[[0], 3], [[1], 3], [[2], 3], [[0, 1], 3], [[0, 1, 2], 3], [[], 1], [[], 0]]) {
    const most = FLIGHT.run * FLIGHT.power[3 - engines], tops = [];
    for (const seed of SEEDS) {
      const target = pilot('weaves'), s = createFlight({ seed, at: [0, 0, 430], gone }), hull = hullBy(s, new Set(gone.map((i) => `fin ${i + 1}`))), offs = [];
      let near = Infinity, top = 0, any = 0, from = 0;
      s.engines = engines;
      fly(s, target, 100, () => {
        near = Math.min(near, hull.gap(target.pos)); any = Math.max(any, s.vel.length());
        if (s.state !== 'run') from = s.vel.length(); else if (from < most) top = Math.max(top, s.vel.length()); // (with no engines a slide, by you as you fly, can be faster than its run)
        if (s.state === 'glide') offs.push(off(s, target));
      });
      assert.ok(near > 40, `fins ${gone} off, ${engines} engines, seed ${seed}: ${near}`);
      assert.ok(share95(offs) < 8, `${share95(offs)} degrees off`);
      assert.ok(top < most + 12, `fins ${gone} off, ${engines} engines, seed ${seed}: ${top}`);
      tops.push(top);
      assert.ok(any < FLIGHT.run + 12, `fins ${gone} off, ${engines} engines, seed ${seed}: ${any}, whatever it does`);
    }
    assert.ok(Math.max(...tops) > most - 12, `fins ${gone} off, ${engines} engines: ${tops}`); // (a run may be over, a second long, before it is at its top)
  }
});

/** What lies about it, as the ship hands it over. */
const about = (...at) => ({ n: at.length, at: at.map(([x, y, z, r]) => ({ pos: V(x, y, z), r })) });
test('it goes round what lies in its way: never nearer than 60 to a planet, a wreck or a great ship, and never stopped dead by one', () => {
  const places = [about([500, 0, 0, 260]), about([-420, 60, 200, 90], [420, -40, -150, 120]), about([0, -620, 0, 420]), about([0, 0, -500, 60], [380, 0, 380, 60], [-380, 0, 380, 60])];
  for (const [k, around] of places.entries()) for (const seed of SEEDS) {
    const target = pilot(k % 2 ? 'still' : 'weaves'), s = createFlight({ seed, at: [0, 0, 430] }), hull = hullBy(s), was = V();
    let near = Infinity, jolt = 0;
    was.copy(s.vel);
    if (k % 2 === 0) target.step = (t) => { target.vel.set(Math.cos(t * 0.3) * 40, 0, Math.sin(t * 0.5) * 40); target.pos.addScaledVector(target.vel, DT); };
    fly(s, target, 100, () => { for (const b of around.at) near = Math.min(near, hull.gap(b.pos) + 6 - b.r); jolt = Math.max(jolt, was.distanceTo(s.vel) / DT); was.copy(s.vel); }, around);
    assert.ok(near > 55, `place ${k}, seed ${seed}: ${near}`);
    assert.ok(jolt < 400, `place ${k}, seed ${seed}: thrown at ${jolt}`);
  }
});

/** The run it comes by, from 1800 off, round `target` with what lies `around` (`each()`: moved along with it): when it first opens (s), and its shortest whole glide in `seconds`. */
function comes(target, around, { seed, seconds = 60, each = () => {} }) {
  const s = createFlight({ seed, at: [0, 100, 1800], speed: 150, open: false, comes: true }), got = { opened: Infinity, away: 0, glide: Infinity };
  let state = s.state, glided = 0;
  each(); turnsOn(s, target, around);
  fly(s, target, seconds, (t) => {
    if (s.state !== state) { if (s.state === 'opens' && got.opened === Infinity) { got.opened = t; got.away = s.pos.distanceTo(target.pos); } state = s.state; }
    if (s.state === 'shuts' && s.since === 0) got.glide = Math.min(got.glide, glided);
    if (s.state === 'glide') glided = s.since + DT;
    each();
  }, around);
  return got;
}
test('the run it comes by ends at you, though you lie in a ring of great bodies or one keeps pace close behind you', () => {
  const ring = about(...[0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * Math.PI) / 3) * 550, 0, Math.sin((i * Math.PI) / 3) * 550, 180])), pace = about([0, 0, 400, 300]);
  for (let seed = 1; seed <= 10; seed++) {
    const you = pilot('straight');
    for (const [what, got] of [['ring', comes(pilot('still'), ring, { seed })], ['pace', comes(you, pace, { seed, each: () => pace.at[0].pos.set(0, 0, 400).add(you.pos) })]]) {
      assert.ok(got.opened < FLIGHT.comes && got.away < FLIGHT.far, `${what}, seed ${seed}: opened at ${got.opened}, ${got.away} from you`);
      assert.ok(got.glide >= FLIGHT.least, `${what}, seed ${seed}: shut again ${got.glide} s into a glide`);
    }
  }
});

test('one it cannot get to: it gives up its run and opens where it is, and glides there a while; it does not flicker open and shut', () => {
  const wall = about([0, 0, 0, 700]); // (as wide as keeps it out of its guns' reach)
  for (const seed of SEEDS) for (const [what, target, around] of [['flees', { pos: V(), vel: V(0, 0, -150), step() { this.pos.addScaledVector(this.vel, DT); } }, undefined], ['walled in', pilot('still'), wall]]) {
    const got = comes(target, around, { seed, seconds: 120 });
    assert.ok(got.opened < FLIGHT.comes + 0.1, `${what}, seed ${seed}: opened at ${got.opened}`);
    assert.ok(got.glide >= FLIGHT.least && got.glide < 60, `${what}, seed ${seed}: shut again ${got.glide} s into a glide`);
  }
});

test('a new mark is turned to, never jumped to', () => {
  for (const seed of SEEDS) for (const after of [6, 14, 16.5, 19]) {
    const a = pilot('weaves'), b = { pos: V(300, 40, -300), vel: V(0, 0, 20) }, s = createFlight({ seed, at: [0, 0, 430] }), was = { pos: s.pos.clone(), way: nose(s), spin: s.spin.clone() }, target = { pos: V(), vel: V() };
    let on = a, jump = 0, turn = 0, jerk = 0, found = 0;
    fly(s, target, 45, (t) => {
      jump = Math.max(jump, was.pos.distanceTo(s.pos) / DT); turn = Math.max(turn, was.way.angleTo(nose(s)) / DT); jerk = Math.max(jerk, was.spin.setZ(0).distanceTo(s.spin.clone().setZ(0)) / DT);
      was.pos.copy(s.pos); was.way.copy(nose(s)); was.spin.copy(s.spin);
      a.step(t, s); b.pos.addScaledVector(b.vel, DT);
      if (on === a && t > after) { on = b; target.pos.copy(b.pos); target.vel.copy(b.vel); turnsOn(s, target); }
      target.pos.copy(on.pos); target.vel.copy(on.vel);
      if (on === b && s.state === 'glide' && off(s, target) < 8) found = 1;
    });
    assert.ok(jump < 215 && turn < 1.3 && jerk < 2.6, `seed ${seed} at ${after}: ${jump} u/s, ${turn} rad/s, ${jerk} rad/s²`);
    assert.equal(found, 1, 'and it comes to glide with its prow on that');
  }
});

test('a glide once begun lasts 6 s and more, however near you lie: its jets take it off you, it does not shut', () => {
  for (const gone of [[], [0]]) for (const near of [250, 300, 360, 420]) for (const seed of SEEDS) {
    const { shortest } = flown(pilot('still'), { seed, gone, at: [0, 0, near] });
    assert.ok(shortest >= FLIGHT.least - DT, `from ${near}, fins ${gone} off, seed ${seed}: shut again ${shortest} s into a glide`);
  }
});

test('one that cannot leave after all glides no longer for the time it spent going', () => {
  for (const seed of SEEDS) {
    const target = pilot('still'), s = createFlight({ seed, at: [0, 0, 430] });
    leave(s);
    fly(s, target, 60, () => target.pos.set(0, 0, 430).add(s.pos)); // (one who keeps up with it)
    stay(s, target);
    let glided = 0;
    fly(s, target, 90, () => { if (s.state === 'glide' && glided >= 0) glided += DT; else if (glided > 0) glided = -glided; });
    assert.ok(Math.abs(glided) > FLIGHT.least && Math.abs(glided) < 20, `seed ${seed}: ${Math.abs(glided)} s in its first glide`);
  }
});

// Every pilot against every loss (tests/tools/roguecruiserflown.mjs prints it over more seeds). Known and accepted: with all three fins gone one who flies straight at it is touched.
test('whoever flies against it, whatever it has lost: no long run or opening, no short glide, and it glides half the time and more', () => {
  const touched = [];
  let calm = 0;
  for (const [who, make] of Object.entries(AGAINST)) for (const code of LOSSES) {
    let mean = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      if (seed > 2 && !CALM.includes(who)) break;
      const got = flown(make(), { seed, ...lost(code) }), what = `${who}, lost ${code}, seed ${seed}`;
      assert.ok(got.run <= 5.5 + DT && got.opening <= 5, `${what}: ran ${got.run} s, opening ${got.opening} s`);
      assert.ok(got.shortest >= FLIGHT.least - DT && got.glide >= 0.4, `${what}: a glide of ${got.shortest} s, ${got.glide} of its time`);
      if (seed <= 2) mean += got.glide / 2;
      if (CALM.includes(who)) { calm++; if (got.near < 0) touched.push(what); }
    }
    assert.ok(mean >= 0.5, `${who}, lost ${code}: glides ${mean} of its time`);
  }
  assert.ok(touched.length <= calm / 100, `of ${calm} calm flights, touched in ${touched.join('; ')}`);
});

test('a charge is 8 s at most, whoever flies against it and whatever it has lost', () => {
  for (const [who, make] of Object.entries(AGAINST)) for (const code of LOSSES) {
    const got = flown(make(), { seed: 1, charges: true, ...lost(code) });
    assert.ok(got.charge > 0 && got.charge <= 8 + DT && got.run <= 5.5 + DT && got.opening <= 5, `${who}, lost ${code}: charged ${got.charge} s, ran ${got.run} s, opening ${got.opening} s`);
  }
});

test('a step makes nothing anew', () => {
  const target = pilot('straight'), s = createFlight({ seed: 2, at: [0, 0, 430] });
  const made = madeBy(() => { target.pos.addScaledVector(target.vel, DT); stepFlight(s, target, DT); });
  assert.ok(made < 0.2, `${made} objects and arrays a step`); // (some 0.05 are the look's own, the rest a choice every few seconds)
});
