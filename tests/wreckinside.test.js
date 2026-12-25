// What is inside the dead ship (src/sim/wreckinside.js): where its guns and crates are, how a gun lives and dies, what a
// crate gives, the shield in there, what a flight through costs (tests/tools/wreckflight.mjs --once and --camp measure
// more of it), how both are drawn, and the camera kept out of its walls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Line3, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { deadShip } from '../src/gen/deadshipplan.js';
import { hullGap, hullOf, shipHit } from '../src/sim/boss.js';
import { CRATE, GUN, INSIDE_REGEN, fittings, withinWreck } from '../src/sim/wreckinside.js';
import { createChaseRig, keepOutOfWalls, updateChaseCamera } from '../src/render/camera.js';
import { createWreckInsideView, eyeOf } from '../src/render/wreckinside.js';
import { flyThrough, wreckSim } from './wreckkit.js';
import { DT, controls } from './simkit.js';

const off = (p, a, b) => new Line3(a, b).closestPointToPoint(p, true, new Vector3()).distanceTo(p);

test('five to seven guns on its walls and two or three crates deep in it, off every way in and off the way through', () => {
  const faces = new Set(), counts = new Set();
  for (let seed = 1; seed <= 120; seed++) {
    const plan = deadShip(seed), hull = hullOf(plan), still = { hull, flight: { position: new Vector3(), quaternion: new Quaternion() } };
    const { guns, crates } = fittings(plan, hull), offLine = (p) => Math.min(...plan.line.slice(1).map((b, i) => off(p, plan.line[i], b)));
    assert.ok(guns.length >= 5 && guns.length <= 7, `seed ${seed}: ${guns.length} guns`);
    assert.ok(crates.length >= 2 && crates.length <= 3, `seed ${seed}: ${crates.length} crates`);
    counts.add(`${guns.length} guns`).add(`${crates.length} crates`);
    for (const kind of ['hall', 'heart', 'sideless']) assert.ok(guns.some((g) => plan.pieces[g.piece].kind === kind), `seed ${seed}: none in its ${kind}`);
    for (const { pos, up } of guns) {
      faces.add(up.toArray().map((v) => Math.round(v)).join());
      assert.ok(hullGap(still, pos) > 1 && hullGap(still, pos) < GUN.radius, `seed ${seed}: it stands on a wall`);
      assert.ok(offLine(pos) > 20 + GUN.radius, `seed ${seed}: 20 of the way through stay clear`);
      for (const { inside, outside } of plan.ways) assert.ok(off(pos, inside, outside) >= 40, `seed ${seed}: one in the mouth of a way in`);
    }
    for (const { pos, piece } of crates) {
      assert.ok(['hall', 'heart', 'sideless'].includes(plan.pieces[piece].kind) && withinWreck(plan, pos));
      assert.ok(hullGap(still, pos) > CRATE.radius && offLine(pos) > 12 + CRATE.radius, `seed ${seed}`);
    }
    assert.deepEqual(fittings(plan, hull), { guns, crates }, 'the same each time');
  }
  assert.equal(faces.size >= 4, true, [...faces].join(' '));
  assert.equal(counts.size, 5);
});

/** A dead ship's sector with no waves, you held `far` out from the middle of its gun or crate `of`, and each step's events. */
function beside(pick, far, options) {
  const { sim, ship } = wreckSim(options), p = sim.player, thing = pick(ship), at = new Vector3();
  sim.phaseTimer = Infinity;
  const middle = ship.plan.pieces.map((q) => q.middles[0].clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position)).sort((a, b) => a.distanceTo(thing.pos) - b.distanceTo(thing.pos))[0];
  at.copy(middle).sub(thing.pos).setLength(far).add(thing.pos);
  const events = [];
  const step = (seconds, where = at) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      p.flight.position.copy(where);
      p.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      events.push(...sim.drainEvents().map((e) => ({ ...e, at: sim.time })));
    }
  };
  const shoot = (to, over = {}) => {
    const dir = to.pos.clone().sub(at).normalize();
    sim.projectiles.spawn({ pos: to.pos.clone().addScaledVector(dir, -to.radius - 3), vel: dir.multiplyScalar(400), damage: 20, owner: 'player', life: 1, radius: 0.6, ...over });
  };
  return { sim, ship, thing, at, events, step, shoot };
}
const gunOf = (ship) => ship.guns[0];

test('a gun sleeps until someone is near and in sight, wakes with its tell, fires bursts with its barrel still, and goes dark again', () => {
  const { sim, thing: gun, events, step } = beside(gunOf, 45), out = new Vector3(0, 3000, 0);
  step(2, out);
  assert.equal(gun.mode, 'asleep');
  assert.equal(eyeOf(gun), 0);
  step(0.3);
  assert.equal(gun.mode, 'waking');
  step(6);
  const tell = events.find((e) => e.type === 'wreckGunWakes' && e.id === gun.id), shots = events.filter((e) => e.type === 'shot' && e.id === gun.id);
  assert.ok(tell && shots.length > GUN.shots);
  assert.ok(shots[0].at - tell.at >= GUN.wake, `it fired ${(shots[0].at - tell.at).toFixed(2)} s from its tell`);
  const gaps = shots.slice(1).map((s, i) => s.at - shots[i].at);
  assert.ok(gaps.slice(0, GUN.shots - 1).every((g) => g < 0.2) && gaps[GUN.shots - 1] > GUN.rest, 'a burst, then a rest');
  const spread = shots.slice(0, GUN.shots).map((s) => s.dir.angleTo(shots[0].dir));
  assert.ok(Math.max(...spread) < 0.09, 'its barrel is still through a burst');
  assert.ok(sim.player.dmg.shield < sim.player.dmg.shieldMax, 'it hurts');
  step(GUN.sleep + 4, out);
  assert.equal(gun.mode, 'asleep');
});

test('it is nobody\'s: it fires at whoever is nearest, your pursuer too, and through no wall', () => {
  const { sim, ship, thing: gun, step } = beside(gunOf, 90);
  const foe = sim.spawnEnemy('strafer', gun.pos.clone().addScaledVector(gun.up, 35));
  foe.arrival = 0;
  const hull = foe.dmg.hull + foe.dmg.shield, here = foe.flight.position.clone();
  for (let i = 0; i < 6 / DT && foe.alive; i++) {
    foe.flight.position.copy(here);
    foe.flight.velocity.set(0, 0, 0);
    step(DT);
  }
  assert.ok(!foe.alive || foe.dmg.hull + foe.dmg.shield < hull, 'the nearest was shot at');
  const wall = beside(gunOf, 45), behind = wall.thing.pos.clone().addScaledVector(wall.thing.up, -40); // the other side of its own wall
  wall.step(12, behind);
  assert.equal(wall.thing.mode, 'asleep');
  assert.equal(sim.score, 0, 'and nobody is paid');
});

test('shot, it stays broken and says so once; your side\'s and an enemy\'s fire break it alike', () => {
  for (const owner of ['player', 'enemy']) {
    const { sim, thing: gun, events, step, shoot } = beside(gunOf, 45), score = sim.score;
    for (let i = 0; i < 12 && gun.alive; i++) { shoot(gun, { owner }); step(0.1); }
    assert.equal(gun.alive, false, owner);
    assert.equal(events.filter((e) => e.type === 'explode' && e.role === 'wreckgun').length, 1);
    assert.equal(sim.score, score);
    const before = events.length;
    step(8);
    assert.equal(events.slice(before).some((e) => e.type === 'shot' && e.id === gun.id), false);
    assert.equal(eyeOf(gun), 0);
  }
});

test('a crate breaks to your fire alone and lets go of one consumable, which you fly through to collect', () => {
  const { sim, thing: crate, events, step, shoot, ship } = beside((s) => s.crates[0], 30), away = new Vector3(0, 3000, 0); // you far off, as its drop would be drawn to you
  for (const g of ship.guns) g.alive = false;
  for (let i = 0; i < 6; i++) { shoot(crate, { owner: 'enemy' }); step(0.1, away); }
  assert.equal(crate.alive, true, 'another\'s fire stops on it');
  shoot(crate);
  step(0.2, away);
  assert.equal(crate.alive, false);
  assert.ok(events.some((e) => e.type === 'asteroidBreak' && e.satellite));
  const got = sim.pickups.filter((p) => p.alive && p.kind === 'consumable');
  assert.equal(got.length, 1);
  assert.ok(got[0].pos.distanceTo(crate.pos) < 1);
  step(1, got[0].pos.clone());
  assert.ok(events.some((e) => e.type === 'pickup' && e.kind === 'consumable'));
  assert.equal(sim.pickups.some((p) => p.alive && p.kind === 'consumable'), false);
});

test('your missiles and flak break them as they do a derelict', () => {
  for (const pick of [gunOf, (s) => s.crates[0]]) for (const shell of [{ kind: 'missile' }, { kind: 'flak', blast: 12, fuse: 6 }]) {
    const { sim, thing, at, step } = beside(pick, 58), dir = thing.pos.clone().sub(at).normalize();
    thing.hp = 8;
    sim.ordnance.spawn({ ...shell, pos: thing.pos.clone().addScaledVector(dir, -9), vel: dir.multiplyScalar(300), damage: 12, life: 1, owner: 'player', damageKind: 'explosive' });
    step(0.3);
    assert.equal(thing.alive, false, shell.kind);
  }
});

test('a gun passes over who its bolts cannot hurt: a boss\'s own, a bounty\'s ace, one asleep as a rock', () => {
  for (const [mark, theirs] of [[{}, true], [{ fenced: true }, false], [{ ace: true }, false], [{ hidden: true }, false]]) {
    const { sim, thing: gun, at, step } = beside(gunOf, 70), foe = sim.spawnEnemy('strafer', at.clone());
    foe.arrival = 0;
    Object.assign(foe, mark);
    foe.flight.position.copy(at).lerp(gun.pos, 0.5); // nearer than you
    sim.step(DT, controls(sim));
    for (let i = 0; i < 0.5 / DT; i++) {
      foe.flight.position.copy(at).lerp(gun.pos, 0.5);
      step(DT);
    }
    assert.equal(gun.mark, theirs ? foe : sim.player, JSON.stringify(mark));
  }
});

test('your shield recharges at half speed inside it, and as ever outside', () => {
  const { sim, ship, step } = beside(gunOf, 45), p = sim.player;
  for (const g of ship.guns) g.alive = false;
  const middle = ship.plan.pieces[4].middles[0].clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  const gained = (where) => {
    step(0.1, where);
    p.dmg.shield = 1;
    p.dmg.regenTimer = 0;
    step(1, where);
    return p.dmg.shield - 1;
  };
  const inside = gained(middle), out = gained(middle.clone().add(new Vector3(0, 400, 0)));
  assert.ok(out > 1 && Math.abs(inside / out - INSIDE_REGEN) < 0.01, `${inside.toFixed(2)} inside, ${out.toFixed(2)} outside`);
});

test('a phase blink ends in none of its walls', () => {
  const { sim, ship } = wreckSim({ seed: 2, abilities: { compact: { id: 'phaseblink', level: 1 } } }), p = sim.player, f = p.flight, turn = new Quaternion(), dir = new Vector3();
  const line = ship.plan.line.map((v) => v.clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position));
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  let blinks = 0, stopped = 0;
  for (let i = 0; i < 60; i++) {
    sim.step(DT, controls(sim)); // the key let go
    f.position.copy(line[1 + (i % (line.length - 2))]);
    f.velocity.set(0, 0, 0);
    f.quaternion.copy(turn.setFromUnitVectors(new Vector3(0, 0, -1), dir.set(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.sin(i * 0.9 + 1)).normalize()));
    p.ability.cooldown = p.ability.active = 0;
    sim.step(DT, controls(sim, { ability: true }));
    const e = sim.drainEvents().find((x) => x.type === 'blink');
    if (!e) continue;
    blinks++;
    if (e.to.distanceTo(e.from) < p.ability.stats.distance - 1) stopped++;
    assert.ok(hullGap(ship, e.to) >= p.radius * 0.8 || e.to.distanceTo(e.from) < 1e-6, `blink ${i} ended ${hullGap(ship, e.to).toFixed(1)} from a wall`);
  }
  assert.ok(blinks > 30 && stopped > 2, `${blinks}, ${stopped} cut short`);
});

test('the comms say what it is once, as you come near', () => {
  const { events, step, at } = beside(gunOf, 45), said = () => events.filter((e) => e.type === 'callout' && /Dead warship/.test(e.text ?? e.line ?? JSON.stringify(e)));
  step(0.5, at.clone().add(new Vector3(0, 3000, 0)));
  assert.equal(said().length, 0);
  step(2);
  step(1, at.clone().add(new Vector3(0, 3000, 0)));
  step(2);
  assert.equal(said().length, 1);
  assert.doesNotMatch(JSON.stringify(said()[0]), /hid(e|ing)/i);
});

test('one flight through it, shooting its guns or not, hurts and does not kill, and the crates pay for it', () => {
  const mean = (a, f) => a.reduce((n, r) => n + f(r), 0) / a.length;
  for (const hands of ['average', 'good']) for (const shoots of [true, false]) {
    const runs = Array.from({ length: 10 }, (_, i) => flyThrough({ hands, shoots, seed: i + 1 })), who = `${hands}, ${shoots ? 'shooting' : 'not shooting'}`;
    assert.ok(runs.every((r) => r.through && !r.died), `${who}: one did not come out`);
    const lost = mean(runs, (r) => r.lost);
    assert.ok(lost > 0.05 && lost < 0.4, `${who}: ${(100 * lost).toFixed(0)}% of shield and hull lost`);
    if (shoots) assert.ok(mean(runs, (r) => r.got) >= 1.3 && mean(runs, (r) => r.broke) >= 2.5, `${who}: ${mean(runs, (r) => r.got)} crates, ${mean(runs, (r) => r.broke)} guns`);
  }
});

test('its guns and crates are drawn in four meshes, dark asleep, lit awake, gone when broken', () => {
  const { ship, thing: gun } = beside(gunOf, 45), root = new Group(), view = createWreckInsideView(ship, root), camera = new PerspectiveCamera();
  camera.position.copy(ship.flight.position);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 4);
  assert.ok(meshes.reduce((n, m) => n + (m.geometry.attributes.position.count / 3) * m.count, 0) < 4000);
  const lights = meshes[3], k = ship.guns.indexOf(gun), lit = (i) => lights.instanceMatrix.array[i * 16 + 15] === 1 && Math.hypot(...lights.instanceMatrix.array.slice(i * 16, i * 16 + 3)) > 0;
  view.sync(1, camera);
  assert.equal(lit(k), false);
  assert.equal(lit(ship.guns.length), true, 'a crate\'s lamp');
  gun.mode = 'steady';
  ship.crates[0].alive = false;
  view.sync(2, camera);
  assert.equal(lit(k), true);
  assert.equal(lit(ship.guns.length), false);
  gun.alive = false;
  view.sync(3, camera);
  assert.equal(lit(k), false);
  camera.position.x += 5000;
  view.sync(4, camera);
  assert.equal(root.children[0].visible, false, 'and not at all from far off');
  view.dispose();
});

test('the camera is never in its walls: it comes in at once, goes back slowly, and says when it is in the ship', () => {
  const { ship } = wreckSim(), camera = new PerspectiveCamera(), rig = createChaseRig(), q = new Quaternion();
  const world = (v) => v.clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  const place = (at) => {
    updateChaseCamera(camera, rig, at, q, DT, 0, 0);
    const free = camera.position.distanceTo(at), clear = keepOutOfWalls(camera, rig, at, ship, DT);
    return { free, far: camera.position.distanceTo(at), clear };
  };
  const inside = world(ship.plan.pieces[4].middles[0]);
  assert.ok(Math.abs(place(inside).far - place(inside).free) < 1e-6, 'in the open of a hall it is where it always is');
  let near = 0, hidden = 0;
  for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) {
    const d = new Vector3(...dir).applyQuaternion(ship.flight.quaternion), to = inside.clone().addScaledVector(d, 200), t = shipHit(ship, inside, to, 3, 1);
    if (t === null) continue;
    q.setFromUnitVectors(new Vector3(0, 0, -1), d.clone().negate()); // your back to the wall
    rig.ready = false;
    const at = inside.clone().lerp(to, t), { far, free, clear } = place(at);
    assert.ok(hullGap(ship, camera.position) > 0, 'out of the wall');
    if (far < free - 1) near++;
    if (!clear) hidden++;
    const back = place(inside).far;
    assert.ok(back < 11, 'and it is let out slowly');
    for (let i = 0; i < 4 / DT; i++) place(inside);
    assert.ok(place(inside).far > 11.4);
  }
  assert.ok(near >= 2 && hidden >= 1, `${near} drawn in, ${hidden} in the ship`);
});
