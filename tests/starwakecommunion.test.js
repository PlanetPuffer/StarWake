// Communion, once in the last duel (src/sim/starwakecommunion.js): the sky opens, dozens of it, three hits on the real one, and the light.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { COMMUNION, FRIENDS, HEART, HINTS, LINES, REACH, STRIP } from '../src/sim/starwakecommunion.js';
import { STAYS, ageOf, inTrail } from '../src/sim/trail.js';
import { DT, controls } from './simkit.js';
import { starwakeSim } from './starwakekit.js';

/** The duel in round 3, Communion begun, you flying straight on; `twin` flying your violet self beside. */
function opened({ seed = 7, ship = 'wayfarer', twin = false, share = 0.27, ...of } = {}) {
  const sim = starwakeSim({ seed, ship, answers: [], ...of }), star = sim.starwake, { foe, road } = star, you = sim.player;
  sim.invincible = true;
  for (let i = 0; i < 5 * 60; i++) sim.step(DT, controls(sim, { throttle: 1 }));
  foe.dmg.hull = share * foe.dmg.hullMax;
  const { step } = road;
  let first = twin ? 'again' : 'communion';
  road.step = (dt, share_, may) => { road.round = 2; if (first && may && !road.busy) { const what = first; road.begin(what, you.flight); first = what === 'again' ? 'communion' : null; return what; } return step(dt, share_, false, false, you.flight); };
  const at = { sim, star, foe, you, road, c: road.communion };
  for (let i = 0; !at.c.on; i++) { assert.ok(i < 60 * 60, 'it never began'); if (first === 'communion' && twin && !road.twin && !road.busy) throw new Error('no violet ship'); step1(at); }
  return at;
}
const step1 = ({ sim }, how = {}) => { sim.step(DT, controls(sim, { throttle: 0.6, ...how })); return sim.drainEvents(); };
/** `seconds` on, or until `till()`; `each(events)` every step. */
function on(at, seconds, till = () => false, how = {}, each = () => {}) {
  let t = 0;
  for (; t < seconds && !till(); t += DT) each(step1(at, how));
  return t;
}
const inTheAir = ({ sim }) => { let n = 0; for (const pool of [sim.projectiles, sim.ordnance]) pool.forEachActive((b) => { if (b.owner === 'enemy') n++; }); return n; };
const seenAt = ({ foe, you }) => foe.flight.position.clone().sub(you.flight.position);

test('it comes once, in the third round, after the chases, and that round is not over before it has been, however fast its hull goes', () => {
  const sim = starwakeSim({ answers: [] }), { foe, road } = sim.starwake, begun = [], { begin } = road;
  road.begin = (what, you) => { begun.push(what); begin(what, you); };
  sim.invincible = true;
  const at = { sim };
  on(at, 5);
  foe.dmg.hull = 0.3 * foe.dmg.hullMax;
  on(at, 20, () => road.again.busy);
  foe.dmg.hull = 0.2 * foe.dmg.hullMax;
  on(at, 40, () => road.communion.on);
  assert.deepEqual(begun, ['breath', 'again', 'communion']);
  on(at, 70, () => !road.communion.on);
  begun.length = 0;
  foe.dmg.hull = 0.27 * foe.dmg.hullMax;
  on(at, 90);
  assert.ok(begun.length > 3 && !begun.includes('communion'), `${begun}`);
});

test('shot down to its last 4% before it, Communion comes at once, and only then the last pass', () => {
  const sim = starwakeSim({ answers: [] }), { foe, road } = sim.starwake, c = road.communion, at = { sim };
  sim.invincible = true;
  on(at, 5);
  foe.dmg.hull = 0.3 * foe.dmg.hullMax;
  on(at, 2);
  foe.dmg.hull = 0.04 * foe.dmg.hullMax;
  assert.ok(on(at, 40, () => c.on, {}, () => assert.ok(!sim.mission.done)) < 39);
  on(at, 70, () => !c.on);
  assert.ok(!sim.mission.done);
});

test('as the sky opens nothing hostile is left in the air, it fires nothing, nothing marks it, and your violet self is gone', () => {
  const at = opened({ twin: true }), { foe, c, road, you } = at;
  assert.equal(road.twin, null);
  assert.equal(at.sim.enemies.filter((e) => e.alive && e.violet).length, 0);
  you.dmg.hull = 0.5 * you.dmg.hullMax;
  at.sim.invincible = false;
  on(at, COMMUNION.turn - 1, () => false, {}, () => {
    assert.equal(c.mode, 'turn');
    assert.equal(inTheAir(at), 0);
    assert.equal(at.sim.player.target, null);
    assert.ok(foe.hidden && !foe.cloaked);
  });
  assert.equal(you.dmg.hull, 0.5 * you.dmg.hullMax);
  assert.ok(seenAt(at).length() > 500 && seenAt(at).normalize().dot(new Vector3(...HEART)) > 0.95, 'it has drifted off to the heart');
});

test('then the many: the real one stands before you, near enough for any gun, leaves a wake that burns nobody, and fires a slow pass every 6 s', () => {
  const at = opened(), { c, star, foe, you, sim } = at;
  on(at, 14, () => c.mode === 'many');
  assert.ok(seenAt(at).normalize().dot(forwardOf(you.flight.quaternion, new Vector3())) > 0.5);
  const laid = star.trail.count;
  let shots = 0, was = 0;
  const times = [];
  on(at, 20, () => false, {}, () => {
    const n = inTheAir(at), d = seenAt(at).length();
    if (n > was && was === 0) times.push(c.t);
    shots = Math.max(shots, n);
    was = n;
    assert.ok(c.t < 3 || (d > 20 && d < 230), `${d} off after ${c.t} s`);
  });
  assert.ok(star.trail.count > laid + 350, 'its wake');
  assert.equal(shots, COMMUNION.shots);
  assert.equal(times.length, 3, `${times}`);
  sim.invincible = false;
  you.dmg.shield = 0;
  you.dmg.regenRate = 0;
  star.trail.at.forEach((_, i) => { star.trail.at[i] = you.flight.position.getComponent(i % 3); });
  star.trail.boxes.forEach((_, i) => { star.trail.boxes[i] = you.flight.position.getComponent(i % 3) + (i % 6 < 3 ? -20 : 20); });
  assert.ok(inTrail(star.trail, you.flight.position, 5, sim.time));
  const hull = you.dmg.hull;
  step1(at);
  assert.equal(you.dmg.hull, hull);
  assert.ok(foe.alive);
});

test('each hit tears the sky where it was struck, clear of the heart, and it moves off well aside; two at once count as one', () => {
  for (const seed of [1, 2, 3, 4]) {
    const at = opened({ seed }), { c, star } = at, heart = new Vector3(...HEART);
    on(at, 16, () => c.mode === 'many' && c.t > 2);
    const from = seenAt(at).normalize();
    star.struck(10);
    star.struck(10);
    assert.equal(c.hits, 1);
    const [{ way, off }] = c.strips;
    assert.ok(Math.abs(way.dot(heart)) < 1e-6 && off - STRIP.wide > Math.sin(REACH), 'clear of the heart');
    if (from.dot(way) > STRIP.clear) assert.ok(c.torn(from), 'where it was');
    let least = 1;
    on(at, 3, () => false, {}, () => { least = Math.min(least, seenAt(at).normalize().dot(from)); });
    assert.ok(least < Math.cos(0.7), `it moved ${Math.acos(least)} round`);
    star.struck(10);
    assert.equal(c.hits, 2);
    assert.ok(c.strips[0].way.angleTo(c.strips[1].way) > 1);
    assert.equal(c.mode, 'many');
  }
});

test('its sky has no edge: fly where you will, nothing turns you round', () => {
  const at = opened();
  at.you.flight.position.set(0, 0, 3 * at.sim.plan.arena);
  const way = forwardOf(at.you.flight.quaternion, new Vector3());
  on(at, 30);
  assert.ok(way.angleTo(forwardOf(at.you.flight.quaternion, new Vector3())) < 0.01);
});

test('the third hit brings the light: it harms nobody, nothing is fired till 2 s after, and your violet self is back as hurt as it was', () => {
  const at = opened({ twin: true, seed: 3 }), { c, star, foe, road, sim, you } = at;
  on(at, 14, () => c.mode === 'many');
  on(at, 30, () => inTheAir(at) > 0); // just after one of its passes
  for (let k = 0; k < 3; k++) { if (k) on(at, COMMUNION.apart + 0.05); star.struck(10); }
  const wake = [...star.trail.born].filter((b) => b > sim.time - 60), out = (now) => wake.filter((b) => ageOf(star.trail, b, now) < 60).length;
  assert.equal(c.mode, 'light');
  assert.ok(wake.length > 20 && out(sim.time + STAYS.out + 0.1) <= 1, `its wake goes out: ${out(sim.time + STAYS.out + 0.1)} of ${wake.length} left`);
  sim.invincible = false;
  you.dmg.shield = 0;
  you.dmg.regenRate = 0;
  const hull = you.dmg.hull, its = foe.dmg.hull, t = on(at, 20, () => !c.on, {}, () => assert.equal(inTheAir(at), 0));
  assert.ok(Math.abs(t - COMMUNION.light - COMMUNION.rests) < 0.1, `${t} s`);
  assert.equal(you.dmg.hull, hull);
  assert.equal(foe.dmg.hull, its);
  assert.ok(!foe.hidden && road.twin?.alive);
});

test('your violet self comes back with the hull and the guns it had', () => {
  const at = opened({ seed: 5 }), { c, road, sim } = at;
  c.end();
  road.begin('again', at.you.flight);
  on(at, 40, () => road.twin !== null);
  const { twin } = road;
  twin.dmg.hull = 0.3 * twin.dmg.hullMax;
  const { hull } = twin.dmg, { kit } = twin;
  road.step = () => { road.step = () => null; c.done = false; road.begin('communion', at.you.flight); return 'communion'; };
  step1(at);
  assert.ok(c.on && road.twin === null && !twin.alive);
  c.mode = 'rests';
  c.t = COMMUNION.rests;
  step1(at);
  assert.ok(road.twin !== twin && road.twin.alive && sim.enemies.includes(road.twin));
  assert.equal(road.twin.dmg.hull, hull);
  assert.equal(road.twin.kit, kit);
});

test('left alone it ends by itself after 40 s; it has mended to 32% of its hull and no further', () => {
  const at = opened({ share: 0.22 }), { c, foe } = at;
  on(at, 14, () => c.mode === 'many');
  assert.ok(Math.abs(foe.dmg.hull / foe.dmg.hullMax - 0.22) < 1e-9);
  on(at, 5);
  assert.ok(Math.abs(foe.dmg.hull / foe.dmg.hullMax - 0.27) < 2e-3);
  const t = on(at, 60, () => c.mode === 'light') + 5;
  assert.ok(Math.abs(t - COMMUNION.lasts) < 0.1, `${t}`);
  assert.ok(Math.abs(foe.dmg.hull / foe.dmg.hullMax - COMMUNION.most) < 1e-9);
  const above = opened({ share: 0.33 });
  on(above, 30);
  assert.ok(Math.abs(above.foe.dmg.hull / above.foe.dmg.hullMax - 0.33) < 1e-9);
});

test('a shot of yours finds the real one without a lock; you lost or it beaten, nothing of it goes on', () => {
  const at = opened({ seed: 2 }), { c, foe, you } = at, aim = () => ({ aimDir: seenAt(at).addScaledVector(foe.flight.velocity.clone().sub(you.flight.velocity), seenAt(at).length() / 520).normalize(), fire: true });
  on(at, 14, () => c.mode === 'many');
  let t = 0;
  for (; t < 12 && c.hits === 0; t += DT) step1(at, aim());
  assert.ok(c.hits === 1, `no hit in ${t} s`);
  at.star.beaten();
  assert.ok(!c.on && !foe.hidden && c.torn(new Vector3(0, 1, 0)) !== undefined);
  const lost = opened({ seed: 2 });
  lost.sim.invincible = false;
  lost.you.alive = false;
  step1(lost);
  assert.ok(!lost.c.on);
});

test('its light hides the sky it brings back: the same sun and planets, everybody by them as they were when it shut; cut short, they are there too', () => {
  for (const cut of [false, true]) {
    const at = opened(), { c, star, sim, you, foe } = at, bodies = [...sim.bodies];
    assert.ok(bodies.length > 0);
    on(at, 8, () => c.v >= COMMUNION.shuts - DT);
    const shut = you.flight.position.clone();
    on(at, 10, () => c.mode === 'many');
    assert.ok(sim.bodies.length === 0 && star.emptied);
    on(at, 20, () => false, { throttle: 1, boost: true });
    assert.ok(you.flight.position.distanceTo(shut) > 1000);
    const from = seenAt(at);
    if (cut) star.beaten();
    else {
      for (let k = 0; k < 3; k++) { on(at, 2); star.struck(10); }
      const events = [];
      on(at, COMMUNION.homes - DT, () => false, {}, () => assert.equal(sim.bodies.length, 0));
      from.copy(seenAt(at));
      on(at, 3 * DT, () => !star.emptied, {}, (evs) => events.push(...evs));
      assert.equal(events.filter((e) => e.type === 'starwakeHome').length, 1);
    }
    assert.deepEqual(sim.bodies, bodies);
    assert.ok(!star.emptied && you.flight.position.distanceTo(shut) < 6, `${you.flight.position.distanceTo(shut)}`);
    assert.ok(seenAt(at).distanceTo(from) < 12, `${seenAt(at).distanceTo(from)}`);
    assert.ok(foe.alive);
  }
});

test('its three lines are said in the comms, the second by your own ship, however soon you strike it', () => {
  for (const soon of [false, true]) {
    const at = opened({ seed: 4 }), { c, star } = at, said = [], note = (evs) => said.push(...evs.filter((e) => e.type === 'callout' && LINES.some(({ text }) => text === e.text)).map((e) => [e.text, e.name, e.foe]));
    on(at, 14, () => c.mode === 'many', {}, note);
    assert.deepEqual(said.map(([text]) => text), [LINES[0].text]);
    if (soon) for (let k = 0; k < 3; k++) { on(at, 1.6, () => false, {}, note); star.struck(10); }
    on(at, 14, () => false, {}, note);
    assert.deepEqual(said.map(([text]) => text), LINES.map((l) => l.text));
    assert.equal(said[1][1], 'Wayfarer');
    assert.ok(said.every(([, , foe]) => foe !== true), 'by friends');
    assert.ok(FRIENDS.includes(said[0][1]) && FRIENDS.includes(said[2][1]));
  }
});

test('two hints: a star shuts in the first round, and in the second somebody who is not there speaks', () => {
  const sim = starwakeSim({ answers: [] }), { foe } = sim.starwake, at = { sim }, got = [];
  sim.invincible = true;
  const note = (evs) => got.push(...evs.filter((e) => e.type === 'starwakeHint' || (e.type === 'callout' && e.text === HINTS.text)).map((e) => e.type));
  on(at, 5);
  foe.dmg.hull = 0.48 * foe.dmg.hullMax;
  on(at, 40, () => got.length > 0, {}, note);
  assert.deepEqual(got, ['starwakeHint']);
  foe.dmg.hull = 0.39 * foe.dmg.hullMax;
  on(at, 40, () => got.length > 1, {}, note);
  assert.deepEqual(got, ['starwakeHint', 'callout']);
  on(at, 25, () => false, {}, note);
  assert.equal(got.length, 2, 'each once');
});

test('a first round soon over loses its star, never the voice of the second', () => {
  const sim = starwakeSim({ answers: [] }), { foe, road } = sim.starwake, at = { sim }, heard = [];
  sim.invincible = true;
  const hear = (events) => heard.push(...events.filter((ev) => ev.type === 'starwakeHint' || ev.text === HINTS.text).map((ev) => ev.text ?? 'star'));
  on(at, 5);
  foe.dmg.hull = 0.48 * foe.dmg.hullMax;
  on(at, 40, () => road.breath.busy, {}, hear);
  on(at, 2, () => false, {}, hear);
  foe.dmg.hull = 0.4 * foe.dmg.hullMax;
  on(at, 60, () => heard.length > 0, {}, hear);
  assert.deepEqual(heard, [HINTS.text]);
});

test('who has been through it before is taken in within 6 s, by the same steps, and the rest is as it was', () => {
  const at = opened({ communed: true }), { c, foe, you } = at;
  let shut = null;
  const t = on(at, 14, () => c.mode === 'many', {}, () => { if (at.star.emptied) shut ??= c.v; });
  assert.ok(Math.abs(t - COMMUNION.again) < 0.1, `${t} s`);
  assert.ok(Math.abs(shut - COMMUNION.shuts) < 0.1);
  assert.ok(foe.flight.position.distanceTo(you.flight.position) < 260);
  const v = c.v;
  on(at, 2);
  assert.ok(Math.abs(c.v - v - 2) < 0.05, 'at its own pace again');
});
