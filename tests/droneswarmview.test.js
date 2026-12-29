// The Swarm as the game draws it: your own shot takes its last command drone, the frames after are drawn, and nothing is left.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { DT, arena, controls } from './simkit.js';
import { createActors } from '../src/render/actors.js';
import { WRECK_LIFE } from '../src/render/swarmlook.js';

const nothing = new THREE.Vector3(0, 0, -1);
/** A Swarm of `side`'s jumping in ahead of you, drawn: `frame(fire)` steps and draws one, `lit(k)` the k-th of the four numbers of every drone drawn, `broken()` how many are breaking up. */
function stage(side) {
  stubCanvas();
  const sim = arena({}, {}, 5, side ? { raiders: side } : {}), group = new THREE.Group(), actors = createActors(sim, group), camera = new THREE.PerspectiveCamera(), at = sim.player.flight;
  sim.invincible = true;
  sim.swarmWay = 'surprise';
  const boss = sim.spawnBoss(new THREE.Vector3(0, 0, -450), 'droneswarm');
  let t = 0;
  const frame = (fire = false) => {
    actors.beforeStep();
    sim.step(DT, { ...controls(sim), aimDir: nothing, fire });
    actors.sync(DT, 1, (t += DT));
    actors.draw(DT, camera, 900);
  };
  const named = (name) => group.getObjectByName(name), hulls = () => named('swarm drones');
  const each = (name, k) => { const m = hulls(), a = m.geometry.attributes[name]; return Array.from({ length: m.count }, (_, i) => a.array[a.itemSize * i + k]); };
  return {
    sim, group, actors, boss, s: sim.swarm, at, frame, named, hulls,
    still(seconds) { const p = at.position.clone(); for (let i = 0; i < seconds / DT; i++) { at.position.copy(p); at.velocity.set(0, 0, 0); frame(); } },
    until(done) { let i = 0; while (!done()) { assert.ok(i++ < 3000, 'never came'); this.still(DT); } },
    lit: (k) => each('light', k), broken: () => each('broken', 0).filter((age) => age > 0).length,
    where: () => { const m = new THREE.Matrix4(); return Array.from({ length: hulls().count }, (_, i) => { hulls().getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); }); },
  };
}

test('your own shot kills its command drones, the frames after are drawn, and its drones and they go out of the sky', () => {
  stubCanvas();
  const sim = arena(), group = new THREE.Group(), actors = createActors(sim, group);
  sim.invincible = true;
  sim.swarmWay = 'surprise';
  const boss = sim.spawnBoss(new THREE.Vector3(0, 0, -450), 'droneswarm'), bodies = boss.split.bodies;
  const camera = new THREE.PerspectiveCamera(), at = sim.player.flight;
  let t = 0;
  const frame = (fire = false, aim = new THREE.Vector3(0, 0, -1)) => {
    actors.beforeStep();
    sim.step(DT, { ...controls(sim), aimDir: aim, fire });
    actors.sync(DT, 1, (t += DT));
    actors.draw(DT, camera, 900);
  };
  while (boss.arrival > 0 || sim.swarm.launch) frame();
  frame();
  const meshes = () => { let n = 0; group.traverse((o) => { if (o.isInstancedMesh && o.visible && o.count > 0 && o.name.startsWith('swarm')) n++; }); return n; };
  assert.ok(meshes() > 0, 'its drones are drawn');
  const drawn = bodies.map((b) => actors.meshOf(b));
  assert.ok(drawn.every(Boolean));
  for (const b of bodies) {
    for (let i = 0; i < 900 && b.alive; i++) {
      Object.assign(b.dmg.staying, { seal: 0, heat: 0 });
      b.dmg.hull = Math.min(b.dmg.hull, 1);
      at.position.copy(b.flight.position).add(new THREE.Vector3(0, 0, 40));
      at.velocity.set(0, 0, 0);
      at.quaternion.identity(); // down -Z, at it
      frame(true);
    }
    assert.equal(b.alive, false, 'your gun never killed it');
    frame(); // the third's fall brings the fourth
  }
  assert.equal(sim.boss, null);
  // Its last drone breaks up as every other did: pieces in the sky for their whole life, though the fight is over.
  while (sim.swarm) frame();
  const broken = () => { const m = group.getObjectByName('swarm drones'); return m ? m.geometry.attributes.broken.array.filter((age, i) => i % 2 === 0 && i < 2 * m.count && age > 0).length : 0; };
  assert.ok(broken() > 0, 'its last pieces vanish');
  for (let i = 0; i < (WRECK_LIFE - 0.1) / DT; i++) frame();
  assert.ok(broken() > 0, 'its last pieces are cut short');
  for (let i = 0; i < 600; i++) frame();
  assert.equal(sim.swarm, null);
  assert.ok(bodies.every((b) => !actors.meshOf(b)), 'a command drone still drawn');
  assert.equal(meshes(), 0, 'drones still drawn');
  actors.dispose();
});

test('its launch ship slides in with all it carries, stands while its racks empty, and is gone', () => {
  const v = stage(), { s, actors, boss } = v;
  v.still(0.1);
  const l = s.launch, bows = new THREE.Vector3(0, 0, -1).applyQuaternion(l.flight.quaternion);
  const lag = (at, home) => at.clone().sub(home).dot(bows);
  const drone = lag(v.where()[0], new THREE.Vector3(s.px[0], s.py[0], s.pz[0])), leader = lag(actors.meshOf(boss.split.bodies[0]).position, boss.split.bodies[0].flight.position);
  assert.ok(drone < -100, `its drones stand ${drone.toFixed(0)} from where they jump to`);
  assert.ok(Math.abs(drone - leader) < 12, `a command drone slides in ${(drone - leader).toFixed(0)} off its drones`);
  assert.ok(lag(v.named(l.design).position, l.flight.position) < -100);
  v.until(() => boss.arrival === 0);
  assert.ok(v.where().every((p, i) => p.distanceTo(new THREE.Vector3(s.px[i], s.py[i], s.pz[i])) < 1), 'its drones are drawn where they are');
  v.until(() => !s.launch);
  v.still(0.1);
  assert.equal(v.named(l.design), undefined, 'its launch ship still drawn');
  actors.dispose();
});

test("it flies in its holder's paint, its command drones too", () => {
  const accent = (side) => {
    const v = stage(side);
    v.still(0.1);
    assert.equal(v.boss.side, side);
    const own = (m) => m.userData.u.uPaint.value.map((c) => c.getHex()).join(), drones = own(v.hulls().material);
    const leader = v.actors.meshOf(v.boss.split.bodies[0]).children[0].material;
    assert.equal(own(leader), drones);
    v.actors.dispose();
    return drones;
  };
  assert.notEqual(accent('compact'), accent('hegemony'));
});

test('the drones round the way out of its cage are lit, and hold their light; as it is about to shut every gun is', () => {
  const v = stage(), { s } = v;
  v.until(() => !s.launch);
  s.begin('cage');
  v.until(() => s.act === 'hold');
  for (let i = 0; i < 20; i++) {
    v.still(0.1);
    const white = v.lit(1), off = v.where().map((p) => p.sub(s.at).normalize().angleTo(s.gap));
    const lip = white.filter((_, k) => off[k] > 0.55 && off[k] < 0.78), rest = Math.max(...white.filter((_, k) => off[k] > 0.85));
    assert.ok(lip.length >= 8, `${lip.length} drones on its lip`);
    assert.ok(lip.filter((x) => x > 0.8).length > 0.8 * lip.length, `its lip at ${lip}`); // one knocked off its place has none
    assert.ok(rest < 0.5, `the rest up to ${rest}`);
  }
  let most = 0;
  v.until(() => { const tells = v.lit(0); most = Math.max(most, tells.filter((x) => x > 0.5).length / tells.length); return s.shape !== 'cage'; });
  assert.ok(most > 0.8, `${(100 * most).toFixed(0)}% of its guns lit`);
  v.actors.dispose();
});

test('as the last command drone falls its drones go dark as the news reaches them, the nearest first', () => {
  const v = stage(), { s } = v;
  v.until(() => !s.launch);
  s.commands[0].ship.alive = s.commands[2].ship.alive = false;
  v.still(8); // their wings spent
  s.begin('wall');
  v.until(() => s.act === 'hold');
  const c = s.commands[1], at = c.pos.clone();
  c.ship.alive = false;
  const off = Array.from(s.px, (x, d) => new THREE.Vector3(x, s.py[d], s.pz[d]).distanceTo(at)); // each from it as it fell
  let seen = 0, last = 0;
  for (let i = 0; i < 90; i++) {
    v.still(DT);
    const power = v.lit(3), ids = [...s.state.keys()].filter((d) => s.state[d]); // as they are drawn
    const far = (on) => { const all = ids.flatMap((d, k) => (s.state[d] === 2 && (power[k] === 0) === on ? [off[d]] : [])); return { n: all.length, mean: all.reduce((a, b) => a + b, 0) / all.length }; };
    ids.forEach((d, k) => { if (s.state[d] === 1) assert.equal(power[k], 1, 'one with its orders went dark'); });
    const dark = far(true), lit = far(false);
    if (dark.n > 5 && lit.n > 5) {
      seen++;
      assert.ok(dark.mean < lit.mean, `dark at ${dark.mean.toFixed(0)}, lit at ${lit.mean.toFixed(0)}`);
    }
    last = Math.max(last, dark.n);
  }
  assert.ok(seen > 5, 'they went out at once');
  assert.ok(last > 30, `${last} went dark`);
  v.actors.dispose();
});

test('a drone shot down breaks up where it was, and its pieces are gone in a moment', () => {
  const v = stage(), { s } = v;
  v.until(() => !s.launch);
  v.still(1);
  const n = v.hulls().count, at = new THREE.Vector3(s.px[0], s.py[0], s.pz[0]);
  s.beam(at, at.clone().add(new THREE.Vector3(0, 0, 0.1)), 1e5, 'player');
  const lost = n - s.alive;
  assert.ok(lost > 0);
  v.still(DT);
  assert.equal(v.broken(), lost);
  v.still(1.6);
  assert.equal(v.broken(), 0);
  assert.equal(v.hulls().count, s.alive);
  v.actors.dispose();
});
