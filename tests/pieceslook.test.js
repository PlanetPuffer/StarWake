// A gunboat's engine or turret and a missile frigate's rack as they are shot off (src/sim/pieces.js), as drawn: the part goes
// from the ship and tumbles away, its stump smokes, and a ship with one engine gone leans to that side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DT, arena, controls } from './simkit.js';

// Enough of a 2D canvas for the glow's texture; there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const { get, specOf } = await import('../src/render/kitbuild.js');
const { createDamageLook } = await import('../src/render/damagelook.js');
const { overgrow } = await import('../src/gen/fusion.js');
const { createRng } = await import('../src/core/rng.js');
const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000);
const AT = new THREE.Vector3(0, 0, -90);

/** A bare sim and its view with one `role`, near and held still; `frame` steps and draws. */
function seen(role, look = 3, versions = [false, true]) {
  const sim = arena({}, {}, 5, { bare: {} }), root = new THREE.Group(), actors = createActors(sim, root);
  const ship = sim.spawnEnemy(role, AT.clone(), new THREE.Quaternion(), look, { side: 'compact' });
  for (const fine of versions) get(specOf(ship.plan, 'compact'), fine); // its far and its near version, as the jump builds them
  ship.dmg.shield = ship.dmg.regenRate = 0;
  const it = { sim, root, actors, ship, time: 0, frame(n = 1) {
    for (let i = 0; i < n; i++) {
      ship.flight.position.copy(AT); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0);
      ship.stun = 1;
      actors.beforeStep();
      sim.step(DT, controls(sim));
      ship.flight.position.copy(AT); ship.flight.quaternion.identity();
      ship.dmg.hull = ship.dmg.hullMax; // no smoke of its hull's
      it.time += DT;
      actors.sync(DT, 1, it.time);
      actors.draw(DT, camera, 800);
    }
  } };
  it.frame();
  return it;
}
/** Your shot takes piece `name` off, in the frame it lands in. */
function shed(it, name) {
  const { sim, ship } = it, p = ship.pieces.list.find((q) => q.name === name);
  const way = name.startsWith('engine') ? new THREE.Vector3(Math.sign(p.at.x) * 0.6, 0, 1) : name.startsWith('pod') ? new THREE.Vector3(Math.sign(p.at.x), 0, 0) : new THREE.Vector3(0, Math.sign(p.at.y), 0);
  const to = p.at.clone().add(AT), from = to.clone().addScaledVector(way.normalize(), 60);
  sim.player.flight.position.copy(from);
  sim.projectiles.spawn({ pos: from.clone(), vel: to.sub(from).setLength(600), damage: ship.dmg.hullMax * 0.6, owner: 'player', life: 0.5, radius: 0.6, source: sim.player.id });
  for (let i = 0; i < 20 && !p.off; i++) it.frame();
  assert.ok(p.off, `${name} came off`);
}
const hullOf = (mesh) => { let hull = null; mesh.traverseVisible((o) => { if (o.isMesh && o.userData.paintOf) hull = o; }); return hull; };
/** How many triangles of `mesh`'s hull are drawn. */
function drawn(mesh) {
  const hull = hullOf(mesh), n = hull.geometry.attributes.position.count / 3, c = new THREE.Color();
  let out = 0;
  for (let t = 0; t < n; t++) if (hull.userData.paintOf(t, c)) out++;
  return out;
}
const chunks = (root) => { const out = []; root.traverse((o) => { if (o.name === 'chunk') out.push(o); }); return out; };

test('a version of it built after the shot has none of the pieces it has lost', () => {
  const it = seen('frigate', 40, [false]), far = it.actors.meshOf(it.ship);
  assert.equal(far.userData.version, 'far');
  shed(it, 'pod');
  const less = () => { const hull = hullOf(it.actors.meshOf(it.ship)); return drawn(it.actors.meshOf(it.ship)) / (hull.geometry.attributes.position.count / 3); };
  assert.ok(less() < 0.8);
  get(specOf(it.ship.plan, 'compact'), true);
  it.frame();
  assert.equal(far.userData.version, 'near');
  assert.ok(less() < 0.8, `${less()} of it drawn`);
});

for (const [role, names] of [['gunboat', ['engine-left', 'turret0']], ['frigate', ['pod', 'pod-left']]]) {
  test(`a ${role}'s piece shot off is gone from it, and flies off as one chunk of what was drawn`, () => {
    const it = seen(role), whole = drawn(it.actors.meshOf(it.ship));
    let left = whole;
    names.forEach((name, i) => {
      shed(it, name);
      const now = drawn(it.actors.meshOf(it.ship)), flying = chunks(it.root);
      assert.ok(now < left, `${name}: ${now} of ${left}`);
      assert.equal(flying.length, i + 1);
      const chunk = flying[i], size = chunk.geometry.attributes.position.count / 3;
      assert.equal(size, left - now, 'every triangle of it');
      const p = it.ship.pieces.list.find((q) => q.name === name);
      assert.ok(chunk.position.distanceTo(p.at.clone().add(AT)) < 2, 'from where it was');
      left = now;
    });
    it.frame(30);
    for (const c of chunks(it.root)) assert.ok(c.position.distanceTo(AT) > it.ship.radius * 0.6, 'on its way');
  });
}

test('its stump smokes with its hull whole, and only once it has lost something', () => {
  const it = seen('frigate'), smoke = () => it.actors.effects.liveSmoke;
  it.frame(60);
  assert.equal(smoke(), 0);
  shed(it, 'pod');
  it.frame(180); // the chunk's own smoke, and the burst's, are gone
  assert.ok(smoke() > 0);
});

test('a lost gun’s smoke stays thin, however fast the ship flies', () => {
  const it = seen('gunboat'), fly = (name, wait) => {
    it.ship.pieces.list.forEach((p) => { p.off = p.name === name; });
    it.ship.pieces.lost = 1;
    let puffs = 0;
    const effects = { room: () => true, sparks() {}, damageSmoke() { puffs++; } }, look = createDamageLook(effects), entry = { ship: it.ship, mesh: it.actors.meshOf(it.ship) };
    it.ship.flight.velocity.set(0, 0, -90);
    for (let t = 0; t < wait; t += DT) look.update(entry, DT);
    return puffs / wait;
  };
  assert.ok(Math.abs(fly('engine', 4) - 40) < 3);
  assert.ok(Math.abs(fly('turret0', 4) - 16) < 2);
});

test('with one engine gone it leans to that side; with both, neither way', () => {
  const lean = (it) => new THREE.Euler().setFromQuaternion(it.actors.meshOf(it.ship).quaternion, 'YXZ').z;
  const it = seen('gunboat');
  it.frame(10);
  assert.equal(lean(it), 0);
  shed(it, 'engine'); // on its right
  assert.ok(Math.abs(lean(it)) < 0.03, 'not at once');
  it.frame(180);
  assert.ok(lean(it) < -0.1 && lean(it) > -0.3, `${lean(it)}: its right side down`);
  shed(it, 'engine-left');
  it.frame(300);
  assert.ok(Math.abs(lean(it)) < 0.02);
});

test('one a rider fuses is grown over with what it had lost still gone', () => {
  const it = seen('gunboat');
  shed(it, 'engine');
  get(specOf(overgrow(it.ship.plan, createRng(1)), 'compact'), true); // the grown shape, built
  const first = it.actors.meshOf(it.ship), rider = it.sim.spawnEnemy('rider', AT.clone().add(new THREE.Vector3(0, 0, 15)), new THREE.Quaternion()); // nose to it
  for (let i = 0; i < 1500 && !it.ship.fusion; i++) {
    it.sim.player.flight.position.set(0, 0, 900);
    it.frame();
  }
  it.frame(3);
  assert.ok(it.ship.fusion && !rider.alive, `fused: ${rider.latch?.host.role}, ${rider.ai.riding}`);
  const mesh = it.actors.meshOf(it.ship);
  assert.notEqual(mesh, first, 'drawn anew');
  const { geometry, userData: { paintOf } } = hullOf(mesh), on = mesh.userData.piece(['engine']), other = mesh.userData.piece(['engine-left']), n = geometry.attributes.position.count / 3, c = new THREE.Color();
  let gone = 0, stands = 0;
  for (let t = 0; t < n; t++) if (paintOf(t, c)) { gone += Number(on(geometry, t)); stands += Number(other(geometry, t)); }
  assert.equal(gone, 0);
  assert.ok(stands > 0);
});
