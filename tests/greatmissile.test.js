// The great missile of the Hegemony's destroyer as it is drawn (src/render/greatmissile.js, destroyerview.js; docs/superpowers/specs/2026-12-31-destroyers-design.md §5, H3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { GREAT_BODY } from '../src/gen/shipkit/destroyers.js';
import { GREAT_MISSILE, OPENS, PETAL } from '../src/sim/bigmissile.js';
import { createOrdnance } from '../src/sim/ordnance.js';
import { DT, arena, controls, openSpace } from './simkit.js';

// Enough of a 2D canvas for the textures, as actors.test.js has; there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { buildActors } = await import('../src/render/actors.js');
const { createDestroyers } = await import('../src/render/destroyerview.js');
const { createHeavyFire } = await import('../src/render/heavyfire.js');
const { GREAT_FIRE, SMALL_FIRE, createGreatMissiles } = await import('../src/render/greatmissile.js');
const { inOneGo } = await import('../src/core/steps.js');

const NAMES = ['greatMissile', 'greatMissileShell', 'greatMissileEngine', 'greatMissileSmall'];
/** One 500 ahead of you in open space, at its great missile; `count` how many of each are drawn. */
function drawn() {
  const sim = openSpace(arena()), root = new THREE.Group(), all = createDestroyers(root, new THREE.Vector3(0, 0, -1)), actors = inOneGo(buildActors(sim, root, null, null, all));
  const me = sim.player, ship = sim.spawnEnemy('destroyerhegemony', new THREE.Vector3(0, 0, -600).add(me.flight.position), new THREE.Quaternion(0, 1, 0, 0), { side: 'hegemony' });
  ship.small.left.fill(Infinity);
  ship.attacks.rest = 0;
  const home = me.flight.position.clone(), seen = [];
  const d = { sim, root, all, actors, ship, view: () => all.ships[0].fittings.missile,
    frame() { me.flight.position.copy(home); sim.step(DT, controls(sim)); me.dmg.hull = me.dmg.hullMax; for (const e of actors.sync(DT, 1, sim.time)) seen.push(e.type); all.update(DT, sim.time, 'high', home); actors.update?.(DT, { position: home }); },
    until(what, most = 20) { let t = 0; for (; !what() && t < most; t += DT) d.frame(); assert.ok(what(), `not within ${most} s: ${seen.filter((x) => /issile|radle/.test(x))}`); },
    count: () => NAMES.map((n) => root.getObjectByName(n).count) };
  return d;
}
const flat = { flame() {}, sparks() {}, smoke() {}, explosion() {} }, trail = { follow() {} };
/** What is drawn of the pool `ordnance`, alone. */
function alone(ordnance, fires = flat, ribbons = trail) {
  const scene = new THREE.Group(), great = createGreatMissiles(scene, fires, ribbons, 16);
  const frame = (dt = DT) => { great.begin(); ordnance.forEachActive((o) => great.add(o)); great.end(dt); };
  return { scene, great, frame, mesh: (name) => scene.getObjectByName(name) };
}
const fly = (pool, way, what) => pool.spawn({ kind: 'missile', pos: new THREE.Vector3(), vel: way, life: 8, ...what });
const BIG = { big: true, skin: GREAT_MISSILE.skin, size: GREAT_MISSILE.size }, SMALL = { petal: true, size: PETAL.size };

// (first here: after the other tests' many kinds of things the engine boxes more numbers)
test('drawing it, its opening and the six makes nothing', () => {
  const pool = createOrdnance(8), { great, frame } = alone(pool);
  for (let i = 0; i < 2; i++) fly(pool, new THREE.Vector3(0, 0, -90), BIG);
  for (let i = 0; i < 6; i++) fly(pool, new THREE.Vector3(0, 0, -110), SMALL);
  const ev = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1) }, add = (o) => great.add(o);
  const run = (n) => { for (let i = 0; i < n; i++) { if (i % 60 === 0) great.opens(ev); great.begin(); pool.forEachActive(add); great.end(DT); } };
  frame();
  run(20_000);
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc');
  let each = Infinity;
  for (let k = 0; k < 8 && each >= 300; k++) { // (until the engine has settled)
    gc();
    const was = process.memoryUsage().heapUsed;
    run(20_000);
    each = Math.min(each, (process.memoryUsage().heapUsed - was) / 20_000);
  }
  assert.ok(each < 300, `${each.toFixed(0)} bytes a frame`); // (numbers the engine boxes between calls; one vector for each thing drawn would be 1,000)
});

test('the cradle lights for 1.2 s as it comes down, is empty while the missile flies, and has the next in it when the turn is over', () => {
  const d = drawn(), { cradle } = d.ship.attacks;
  d.frame();
  assert.deepEqual([d.view().open, d.view().heat, d.view().spent], [0, 0, 0]);
  d.until(() => cradle.phase === 'light');
  let open = 0, hot = 0;
  d.until(() => { if (cradle.phase === 'light') { assert.ok(d.view().open >= open - 1e-9 && d.view().spent === 0); open = d.view().open; hot = d.view().heat; } return cradle.phase === 'out'; });
  assert.ok(open > 0.9 && hot === 1, `${open} open, ${hot} hot`);
  assert.deepEqual([d.view().open, d.view().spent, d.count()[0]], [0, 1, 1], 'it hangs there as well as flying');
  d.until(() => cradle.phase === null);
  d.ship.attacks.rest = 99;
  d.until(() => d.view().heat === 0);
  assert.equal(d.view().spent, 0);
});

test('a light no wider than it is grows at its nose, and comes down with it, while the cradle has it lit', () => {
  const sizes = [], at = new THREE.Vector3(), { great } = alone(createOrdnance(1), { ...flat, flame: (p, c, size) => { at.copy(p); sizes.push(size); } });
  const ship = { flight: { position: new THREE.Vector3(10, 0, 0), quaternion: new THREE.Quaternion() }, attacks: { cradle: { t: GREAT_MISSILE.light } } };
  great.lights(ship);
  const high = at.y;
  ship.attacks.cradle.t = 0;
  great.lights(ship);
  const [x, y, z] = GREAT_MISSILE.from;
  assert.ok(high > at.y + 10, `${high} down to ${at.y}`);
  assert.ok(sizes[1] > 2 * sizes[0] && sizes[1] <= 2 * GREAT_BODY.r && at.x === 10 + x && at.y === y && at.z < z - GREAT_BODY.long / 2, `${sizes} at ${at.toArray()}`);
});

test('it flies, opens in six round its engine, and the six fly on; each is drawn once, and nothing of it stays', () => {
  const d = drawn();
  d.until(() => d.count()[0] === 1);
  assert.deepEqual(d.count(), [1, 0, 0, 0]);
  d.until(() => d.count()[3] > 0);
  assert.deepEqual(d.count(), [0, OPENS.count, 1, OPENS.count]);
  d.ship.attacks.rest = 99;
  d.until(() => d.count().every((n) => n === 0), 10);
});

test('a sector left or begun again with its missile, the six or a cradle lit in it leaves none of it behind', () => {
  for (const when of [(d) => d.ship.attacks.cradle.phase === 'light', (d) => d.count()[0] === 1, (d) => d.count()[3] > 0]) {
    const d = drawn();
    d.until(() => when(d));
    d.actors.dispose();
    d.all.dispose();
    d.root.traverse((o) => assert.ok(!NAMES.includes(o.name) && !(o.isMesh && o.visible && o.count !== 0), `${o.name || o.type} stays`));
    const next = createDestroyers(d.root, new THREE.Vector3(0, 0, -1)), sim = openSpace(arena()), actors = inOneGo(buildActors(sim, d.root, null, null, next)); // (as main.js does: the next sector is a sim and its drawing made anew)
    for (let i = 0; i < 10; i++) { sim.step(DT, controls(sim)); actors.sync(DT, 1, sim.time); next.update(DT, sim.time); }
    assert.deepEqual(d.count(), [0, 0, 0, 0]);
    assert.equal(next.ships.length, 0);
  }
});
test('it is no wider than its cradle holds, far bigger than any of the six, and every fire is narrower than what it drives', () => {
  const pool = createOrdnance(8), flames = [], wide = [], { frame, mesh } = alone(pool, { ...flat, flame: (p, c, size) => flames.push(size) }, { follow: (o, at, w) => wide.push(w) });
  const way = new THREE.Vector3(0.3, 0.2, -1).normalize().multiplyScalar(90);
  for (const what of [BIG, SMALL]) {
    const o = fly(pool, way.clone(), what);
    flames.length = wide.length = 0;
    frame();
    const m = mesh(what.big ? 'greatMissile' : 'greatMissileSmall'), at = m.geometry.attributes.position;
    let r = 0, long = 0, nose = 0, z = -Infinity;
    for (let i = 0; i < at.count; i++) { r = Math.max(r, Math.hypot(at.getX(i), at.getY(i))); long = Math.max(long, Math.abs(at.getZ(i)) * 2); if (at.getZ(i) > z) { z = at.getZ(i); nose = Math.hypot(at.getX(i), at.getY(i)); } }
    assert.equal(m.count, 1);
    const _m = new THREE.Matrix4(), ahead = new THREE.Vector3();
    m.getMatrixAt(0, _m);
    assert.ok(ahead.setFromMatrixColumn(_m, 2).angleTo(way) < 1e-3, 'nose first');
    if (what.big) assert.ok(r <= GREAT_BODY.r * 1.06 && long === GREAT_BODY.long, `${r} round, ${long} long`);
    else assert.ok(r < GREAT_BODY.r / 5 && long < GREAT_BODY.long / 6, `${r} round, ${long} long`);
    assert.ok(long < r * 9 && nose < r * 0.5, 'a fat one');
    assert.ok(flames.length === 1 && flames[0] <= 2 * r, `a flame ${flames} on a body ${2 * r}`);
    assert.ok(wide.length === 1 && wide[0] * 1.8 <= r, `a ribbon ${wide} on a body ${r} round`);
    o.active = false;
  }
  assert.ok(GREAT_FIRE.glow > 4 * SMALL_FIRE.glow);
});

test('a Garage\'s fight, where great rockets are drawn, leaves it to its own drawing', () => {
  const pool = createOrdnance(4), sim = { ordnance: pool, baseFight: null, groundFight: {}, terrain: null, drones: [], enemies: [] };
  const fire = createHeavyFire(new THREE.Group(), sim, new Proxy({}, { get: () => () => {} }));
  const o = fly(pool, new THREE.Vector3(0, 0, -90), { ...BIG, side: 'hegemony' });
  fire.update(DT, 0);
  assert.equal(fire.rockets.count, 0);
  o.big = false;
  fire.update(DT, 0);
  assert.equal(fire.rockets.count, 1, '(one that is not it is drawn there)');
});

test('it opens with a short hard flash and a ring of bolts, wide enough to see from 600 off, and both are over within a second', () => {
  const flames = [], ev = { pos: new THREE.Vector3(0, 0, 0), dir: new THREE.Vector3(0, 0, -1) }, { great, frame, mesh } = alone(createOrdnance(1), { ...flat, flame: (p, c, size, life) => flames.push([size, life]) });
  great.opens(ev);
  assert.ok(Math.max(...flames.map(([size]) => size)) >= 40 && flames.every(([, life]) => life <= 0.2), `${flames}`);
  const bolts = mesh('greatMissileBolts'), { aFrom } = bolts.geometry.attributes, out = () => Array.from({ length: bolts.geometry.instanceCount }, (_, i) => Math.hypot(aFrom.getX(i), aFrom.getY(i)));
  for (let t = 0; t < 0.4; t += DT) frame();
  assert.ok(bolts.visible && out().length >= 24 && Math.min(...out()) > 30 && Math.max(...out()) < 90, `${out().map(Math.round)}`);
  for (let t = 0; t < 0.6; t += DT) frame();
  assert.ok(!bolts.visible && mesh('greatMissileShell').count === 0);
});

test('the six are six wide lights nose along the flower while it lasts, and small fires again after', () => {
  const glows = [], pool = createOrdnance(1), { frame, mesh } = alone(pool, { ...flat, flame: (p, c, size) => glows.push(size) }), way = new THREE.Vector3(0, 0, -PETAL.speed);
  const o = fly(pool, way.clone(), { ...SMALL, flower: PETAL.flower, aside: new THREE.Vector3(1, 0, 0) }), m = new THREE.Matrix4(), nose = new THREE.Vector3();
  const step = () => { pool.step(DT, []); frame(); mesh('greatMissileSmall').getMatrixAt(0, m); nose.setFromMatrixColumn(m, 2); };
  for (let t = 0; t < 0.1; t += DT) step();
  assert.ok(nose.x > 0.5, `${nose.toArray()}`);
  for (let t = 0.1; t < PETAL.flower.out; t += DT) step();
  assert.ok(Math.max(...glows) > 6, `${Math.max(...glows)} wide`);
  for (let t = 0; t < PETAL.flower.back + 0.1; t += DT) step();
  glows.length = 0;
  step();
  assert.ok(Math.abs(nose.x) < 1e-6 && Math.max(...glows) === SMALL_FIRE.glow, `${nose.toArray()}, ${glows}`);
});

test('whole or in six, near or far, each is drawn at its own place on every frame; and opened close on one who flies in, the six do him no more harm than it whole would have, and never over a third of a healthy ship', () => {
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), from = new THREE.Vector3(), turn = new THREE.Quaternion(), harm = { six: 0, whole: 0 };
  let near = 0, struck = 0, seen = 0;
  for (const off of [300, 350, 450, 600, 800]) for (const speed of [30, 60, 100]) for (const over of [0, 30, 60]) {
    const flown = (way) => { // from a little above, straight at it or `over` it; `whole`: one that never opens
      const sim = openSpace(arena()), me = sim.player, { frame, mesh } = alone(sim.ordnance), home = me.flight.position.clone(), ship = sim.spawnEnemy('destroyerhegemony', home.clone(), new THREE.Quaternion(), { side: 'hegemony' });
      from.set(0, 0.25, -1).normalize(); turn.setFromUnitVectors(new THREE.Vector3(0, 0, -1), at.copy(from).negate());
      const him = home.clone().addScaledVector(from, off), r = { opened: null, harm: 0 };
      him.y += over;
      ship.small.left.fill(Infinity); ship.attacks.rest = 0; ship.attacks.last = 'railgun'; sim.invincible = false;
      for (let t = 0, out = false; t < 14; t += DT) {
        him.addScaledVector(from, -speed * DT);
        me.flight.position.copy(him); me.flight.quaternion.copy(turn); me.flight.velocity.copy(from).multiplyScalar(-speed);
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        sim.step(DT, controls(sim));
        r.harm += me.dmg.hullMax - me.dmg.hull;
        frame();
        let six = 0, whole = 0;
        sim.ordnance.forEachActive((o) => {
          if (!o.big && !o.petal) return;
          if (o.big && way === 'whole') o.opens = null;
          if (o.petal) r.opened ??= o.pos.distanceTo(him);
          mesh(o.big ? 'greatMissile' : 'greatMissileSmall').getMatrixAt(o.big ? whole++ : six++, m);
          assert.ok(at.setFromMatrixPosition(m).distanceTo(o.pos) < 1e-3, `${at.distanceTo(o.pos)} off its place`); seen++;
        });
        if (six + whole) out = true; else if (out) break;
      }
      assert.ok(r.harm <= me.dmg.hullMax / 3, `${r.harm}`);
      return r;
    };
    const six = flown('six');
    if (six.opened === null || six.opened > 180) continue;
    near++; struck += six.harm > 0 ? 1 : 0;
    harm.six += six.harm; harm.whole += flown('whole').harm;
  }
  assert.ok(near >= 8 && struck >= 4 && seen > 1000, `${near} opened close, ${struck} struck, ${seen} seen`);
  assert.ok(harm.six <= harm.whole, `${harm.six} against ${harm.whole}`);
});
