// What the ears are told of the Bloom's diggers (src/audio/diggerear.js): each thing one does has its sound, the knocks keep time with its blades, the nearest alone at
// each is heard, the drill rises, and every sound that goes on ends with what made it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createDiggerEar } from '../src/audio/diggerear.js';
import { createHearing } from '../src/audio/hearing.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';

/** An ear that writes down `[name, ...arguments]` of what it is asked to play, the place as it stood. */
function ear(camera = new PerspectiveCamera()) {
  const list = [];
  const audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], name); list.push([name, ...args.map((a) => (typeof a === 'object' ? { ...a } : a))]); } });
  return { list, named: (n) => list.filter(([name]) => name === n), ...createDiggerEar(audio, createHearing(camera)) };
}
/** A digger as the ear reads one, `x` units off, and a fight of such. */
const digger = (phase, o = {}, x = 30, id = 1) => ({ digger: true, phase, t: 0, roll: 0, face: 0, on: { alive: true }, ship: { id, alive: true, stun: 0, flight: { position: new Vector3(x, 0, 0) } }, ...o });
const fightOf = (...bells) => ({ time: 0, player: { flight: { position: new Vector3() } }, baseFight: { over: null, packs: [{ bells }] } });
/** `seconds` of frames of `sim`, `each(dt)` before each listening. */
function run(e, sim, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) { sim.time += DT; each(DT); e.listen(sim); }
}

test('rolling, a knock as each blade comes down, unevenly; standing still, nothing', () => {
  const e = ear(), b = digger('rolls'), sim = fightOf(b);
  run(e, sim, 10, (dt) => { b.roll += 1.9 * dt; });
  const knocks = e.named('diggerRolls');
  assert.ok(Math.abs(knocks.length - (19 * 5) / (2 * Math.PI)) <= 1, `${knocks.length} knocks`);
  assert.ok(new Set(knocks.map(([, weight]) => weight)).size >= 4, 'no two alike');
  run(e, sim, 3);
  assert.equal(e.named('diggerRolls').length, knocks.length);
});

test('it is louder the nearer it is', () => {
  const near = ear(), far = ear();
  for (const [e, x] of [[near, 30], [far, 250]]) { const b = digger('under', {}, x); run(e, fightOf(b), 0.1); }
  assert.ok(near.list[0][1].near > 2 * far.list[0][1].near);
});

test('cutting in and coming out it rips, under the ground it grinds, again and again, and each stops when it leaves that', () => {
  for (const [phase, name] of [['tips', 'diggerTears'], ['cuts', 'diggerTears'], ['rises', 'diggerTears'], ['under', 'diggerGrinds']]) {
    const e = ear(), b = digger(phase), sim = fightOf(b);
    run(e, sim, 3);
    const some = e.named(name).length;
    assert.ok(some >= 4 && some <= 11 && some === e.list.length, `${phase}: ${some}`);
    assert.ok(3 / some <= SOUNDS[name].dur + 0.02, `${name}: one runs into the next, no holes`);
    b.phase = 'stands';
    run(e, sim, 2);
    assert.equal(e.list.length, some, phase);
  }
});

test('drilling it saws at each bite, higher the longer, heard even from far off; not while it lays itself on, is stunned, or has felled the thing', () => {
  const e = ear(), b = digger('drills', {}, 900), sim = fightOf(b);
  run(e, sim, 2);
  assert.equal(e.list.length, 0, 'not on it yet');
  b.face = 1;
  run(e, sim, 10, (dt) => { b.t += dt; });
  const bites = e.named('diggerDrills');
  assert.ok(Math.abs(bites.length - 20) <= 1, `${bites.length} in 10 s`);
  assert.ok(bites[0][1] < 0.1 && bites.at(-1)[1] === 1 && bites.every(([, h], i) => i === 0 || h >= bites[i - 1][1]));
  assert.ok(bites[0][2].near >= 0.2, 'come here');
  for (const stop of [() => { b.ship.stun = 1; }, () => { b.ship.stun = 0; b.on.alive = false; }]) {
    stop();
    run(e, sim, 2);
    assert.equal(e.named('diggerDrills').length, bites.length);
  }
});

test('nothing goes on once it is dead or the fight is over; of two, the nearer alone', () => {
  for (const end of [(b) => { b.ship.alive = false; }, (b, sim) => { sim.baseFight.over = 'fell'; }, (b, sim) => { sim.baseFight = null; }]) {
    const e = ear(), b = digger('under'), sim = fightOf(b);
    run(e, sim, 1);
    const some = e.list.length;
    end(b, sim);
    run(e, sim, 3);
    assert.equal(e.list.length, some);
  }
  const e = ear();
  run(e, fightOf(digger('under', {}, 200, 1), digger('under', {}, -40, 2)), 0.1);
  assert.equal(e.list.length, 1);
  assert.ok(e.list[0][1].near > 0.8, 'the near one');
});

test('in a fight: its knocks, its rips, its grinding, it breaking out and drilling; thrown out it flies and lands, and broken its blades fall', () => {
  const camera = new PerspectiveCamera(), e = ear(camera);
  const sim = baseSim({ by: 'bloom', size: 'assault', base: baseWith({}, { free: false }), sector: 8, seed: 1 });
  let b = null, since = 0;
  /** Flown till `until` is true of the digger, you 60 over it. */
  function fly(until, seconds = 120) {
    for (let t = 0; t < seconds; t += DT) {
      for (const o of sim.enemies) if (!o.ofLanding && !o.grounded && !o.friendly) o.alive = false;
      b ??= sim.baseFight.packs.flatMap((p) => p.bells).find((s) => s.digger && s.ship.alive) ?? null;
      if (b) {
        for (const p of sim.baseFight.packs) for (const o of p.bells) if (o !== b) o.ship.alive = false;
        sim.player.flight.position.copy(b.ship.flight.position).add({ x: 0, y: 60, z: 0 });
        sim.player.flight.velocity.set(0, 0, 0);
        camera.position.copy(sim.player.flight.position);
      }
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'digger') e.told(ev);
      e.listen(sim);
      if (b && until()) return;
    }
    assert.fail(`never: ${b?.phase}`);
  }
  const took = () => { const names = new Set(e.list.slice(since).map(([n]) => n)); since = e.list.length; return [...names].sort(); };
  fly(() => b.phase === 'under');
  assert.deepEqual(took(), ['diggerGrinds', 'diggerRolls', 'diggerTears'], 'rolling, cutting itself down, and gone under');
  fly(() => b.phase === 'drills' && b.face >= 1);
  assert.deepEqual(took(), ['diggerBreaks', 'diggerDrills', 'diggerGrinds', 'diggerRolls', 'diggerTears']);
  b.ship.dmg.hull = 0;
  b.ship.alive = false;
  fly(() => true, 1);
  fly((() => { let t = 0; return () => (t += DT) > 2; })());
  assert.deepEqual(took(), ['diggerDies'], 'once, and nothing after');

  b = null;
  fly(() => b.phase === 'under' && b.broken > 2);
  took();
  b.ship.thrown = true;
  fly(() => b.phase === 'goes');
  assert.deepEqual(took().filter((n) => n !== 'diggerRolls'), ['diggerLands', 'diggerThrown']);
});
