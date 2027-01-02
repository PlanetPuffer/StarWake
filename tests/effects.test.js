import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Object3D, PerspectiveCamera, Vector3, Color, Quaternion, Matrix4 } from 'three';
import { createArc } from '../src/sim/arc.js';
import { hullOf } from '../src/sim/boss.js';
import { createEffects, heatColor, emitAlong } from '../src/render/effects.js';
import { POD_LONG } from '../src/gen/shipkit/bloomarmy.js';
import { HARD_GLOW } from '../src/render/tells.js';
import { createOrdnanceView } from '../src/render/ordnance.js';
import { createProjectiles } from '../src/sim/projectiles.js';
import { createOrdnance } from '../src/sim/ordnance.js';
import { createFlares } from '../src/sim/flares.js';
import { createFlaresView } from '../src/render/flares.js';
import { createBreachMarks, markOpacity } from '../src/render/breachmarks.js';
import { applyBreach, createBreach } from '../src/sim/breach.js';

const camera = new PerspectiveCamera();
const named = (scene, name) => {
  const out = [];
  scene.traverse((o) => { if (o.name === name) out.push(o); });
  return out;
};
const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

test('the fireball cools: white hot when fresh, dark at the end, never brightening on the way', () => {
  const c = new Color();
  let last = Infinity;
  for (let i = 20; i >= 0; i--) {
    const l = luminance(heatColor(i / 20, c));
    assert.ok(l <= last + 1e-9, `brightens at ${i / 20}`);
    last = l;
  }
  assert.ok(luminance(heatColor(1, c)) > 1.2, 'white hot when fresh');
  assert.ok(luminance(heatColor(0, c)) < 0.1, 'dark at the end');
  assert.ok(heatColor(0.5, c).r > heatColor(0.5, c).b * 3, 'orange in the middle of its life');
});

test('trails are laid by distance: one long step or ten short ones lay the same puffs', () => {
  const lay = (steps) => {
    const at = [];
    let carry = 0;
    const from = new Vector3();
    for (let k = 1; k <= steps; k++) {
      const to = new Vector3((100 * k) / steps, 0, 0);
      carry = emitAlong(from, to, 3, carry, (p) => at.push(p.x));
      from.copy(to);
    }
    return { at, carry };
  };
  const one = lay(1), ten = lay(10);
  assert.equal(one.at.length, 33);
  assert.equal(ten.at.length, one.at.length);
  one.at.forEach((x, k) => assert.ok(Math.abs(x - ten.at[k]) < 1e-9, `puff ${k} at ${x} vs ${ten.at[k]}`));
  assert.ok(Math.abs(one.at[0] - 3) < 1e-9 && one.carry < 3);
});

test('a storm of effects never overflows either pool, and everything burns out', () => {
  const scene = new Group();
  const fx = createEffects(scene);
  const p = new Vector3(1, 2, 3);
  for (let i = 0; i < 300; i++) {
    fx.explosion(p, 3);
    fx.hullHit(p);
    fx.rockHit(p);
    fx.sparks(p, true);
    fx.smoke(p, 2);
  }
  assert.ok(fx.liveParticles <= 3000 && fx.liveParticles > 2500, `additive ${fx.liveParticles}`);
  assert.ok(fx.liveSmoke <= 1500 && fx.liveSmoke > 1000, `smoke ${fx.liveSmoke}`);
  for (let i = 0; i < 20; i++) fx.update(0.5, 720, camera);
  assert.equal(fx.liveParticles, 0);
  assert.equal(fx.liveSmoke, 0);
});

test('a strong hit throws more and bigger sparks than a plain one, and a weak hit fewer', () => {
  const count = (hit) => {
    const fx = createEffects(new Group());
    hit(fx, new Vector3());
    return fx.liveParticles + fx.liveSmoke;
  };
  for (const [name, hit] of [['hull', (fx, p, e) => fx.hullHit(p, e)], ['shield', (fx, p, e) => fx.sparks(p, true, e)], ['structure', (fx, p, e) => fx.rockHit(p, e)]]) {
    const strong = count((fx, p) => hit(fx, p, 'strong')), plain = count((fx, p) => hit(fx, p, null)), weak = count((fx, p) => hit(fx, p, 'weak'));
    assert.ok(strong > plain && plain > weak, `${name}: strong ${strong}, plain ${plain}, weak ${weak}`);
  }
  const sealed = createEffects(new Group());
  sealed.hullHit(new Vector3(), 'sealed');
  assert.ok(sealed.liveParticles > 0 && sealed.liveParticles < count((fx, p) => fx.hullHit(p, null)), "a boss's sealed hull: fewer than a plain one…");
  assert.equal(sealed.liveSmoke, 0, '…and no smoke: nothing gave');
});

test('a hit on a hardened part glows in the seams\' colour over its own flash, the more the harder it is; a soft one not at all', () => {
  const glowOf = (heat, effect) => {
    const root = new Group(), fx = createEffects(root), plain = createEffects(new Group());
    fx.hullHit(new Vector3(), effect, heat);
    plain.hullHit(new Vector3(), effect);
    const { array } = root.getObjectByName('light').geometry.attributes.aColor, reds = [];
    for (let i = 0; i < array.length; i += 3) if (array[i] > 0 && Math.abs(array[i] / array[i + 2] - HARD_GLOW.r / HARD_GLOW.b) < 1e-3) reds.push(array[i]);
    return { more: fx.liveParticles - plain.liveParticles, red: reds[0] ?? 0 };
  };
  for (const effect of [null, 'strong', 'weak']) {
    assert.deepEqual(glowOf(0, effect), { more: 0, red: 0 });
    const some = glowOf(0.3, effect), most = glowOf(0.9, effect);
    assert.deepEqual([some.more, most.more], [1, 1], 'one particle of the pool, no more');
    assert.ok(most.red > some.red && some.red > 0, `${some.red} ${most.red}`);
  }
});

test('one explosion stays in budget; a bigger one is bigger and smokes', () => {
  const sizes = {};
  for (const size of [1, 5]) {
    const fx = createEffects(new Group());
    fx.explosion(new Vector3(), size);
    sizes[size] = { add: fx.liveParticles, smoke: fx.liveSmoke };
  }
  for (const s of Object.values(sizes)) assert.ok(s.add <= 160 && s.smoke <= 40, JSON.stringify(s));
  assert.ok(sizes[5].add > sizes[1].add, 'more particles in a bigger blast');
  assert.ok(sizes[1].smoke > 0, 'even a small blast leaves smoke');
});

test('a shield flash rides with its ship and is gone after its life', () => {
  const scene = new Group();
  const fx = createEffects(scene);
  const ship = new Object3D();
  ship.position.set(10, 0, 0);
  fx.shieldFlash(ship, 3, new Vector3(0, 0, -1));
  fx.update(0.016, 720, camera);
  const [bubble] = named(scene, 'shield').filter((m) => m.visible);
  assert.ok(bubble, 'a bubble shows');
  assert.ok(bubble.position.distanceTo(ship.position) < 1e-9);
  assert.ok(bubble.scale.x > 3, 'it wraps the ship');
  ship.position.set(20, 5, 0);
  ship.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), 1);
  fx.update(0.016, 720, camera);
  assert.ok(bubble.position.distanceTo(ship.position) < 1e-9, 'it follows the ship');
  assert.ok(bubble.quaternion.angleTo(ship.quaternion) < 1e-6, 'and turns with it');
  fx.update(1, 720, camera);
  assert.equal(bubble.visible, false);
});

/** The lit shield bubbles after a step. */
function bubbles(scene, fx) {
  fx.update(0.016, 720, camera);
  return named(scene, 'shield').filter((m) => m.visible);
}

test("a small ship's shield is one bubble round the ship, lit the way the shot came", () => {
  for (const radius of [3, 4.4, 9]) {
    const scene = new Group(), fx = createEffects(scene), ship = new Object3D();
    ship.position.set(30, 0, -40);
    fx.shieldFlash(ship, radius, new Vector3(radius, 0, 0));
    fx.shieldFlash(ship, radius, new Vector3(0, 0, -radius));
    const lit = bubbles(scene, fx);
    assert.equal(lit.length, 1);
    assert.ok(lit[0].position.distanceTo(ship.position) < 1e-9);
    assert.ok(Math.abs(lit[0].scale.x - radius * 1.2) < 1e-9);
    assert.ok(lit[0].material.uniforms.uHit.value.distanceTo(new Vector3(0, 0, -1)) < 1e-9);
  }
});

test("a big ship's shield lights a frigate's bubble where it was struck, and it rides and turns with the ship", () => {
  const scene = new Group(), fx = createEffects(scene), ship = new Object3D(), bow = new Vector3(14, 6, -205);
  ship.position.set(10, 0, 0);
  fx.shieldFlash(ship, 235, bow);
  for (const turn of [0, 1.2]) {
    ship.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), turn);
    ship.position.x += 5;
    const [spot, ...rest] = bubbles(scene, fx);
    assert.equal(rest.length, 0);
    assert.ok(spot.position.distanceTo(bow.clone().applyQuaternion(ship.quaternion).add(ship.position)) < 1e-9, 'the spot is at the struck point');
    assert.ok(Math.abs(spot.scale.x - 9 * 1.2) < 1e-9, 'as big as a frigate\'s');
    const lit = spot.material.uniforms.uHit.value.clone().applyQuaternion(spot.quaternion);
    assert.ok(lit.angleTo(camera.position.clone().sub(spot.position)) < 1e-6, 'its light turned to the camera');
  }
});

test('a spot stays put under fire that lands in it, and hits far apart have their own, a few to a ship', () => {
  const scene = new Group(), fx = createEffects(scene), boss = new Object3D(), you = new Object3D();
  fx.shieldFlash(boss, 118, new Vector3(0, 0, -100));
  fx.shieldFlash(boss, 118, new Vector3(3, 2, -98));
  let lit = bubbles(scene, fx);
  assert.equal(lit.length, 1);
  assert.ok(lit[0].position.distanceTo(new Vector3(0, 0, -100)) < 1e-9, 'it does not jump about');
  fx.shieldFlash(boss, 118, new Vector3(20, 0, 40));
  lit = bubbles(scene, fx);
  assert.equal(lit.length, 2, 'two far hits, two spots');
  // A squadron spraying the hull holds only a few bubbles, so every other ship still has its own.
  for (let i = 0; i < 4; i++) fx.shieldFlash(boss, 118, new Vector3(30 + i * 30, 0, 0));
  const places = () => bubbles(scene, fx).filter((m) => m.scale.x > 9).map((m) => m.position.toArray().join()).sort();
  const held = places();
  for (let i = 0; i < 40; i++) fx.shieldFlash(boss, 118, new Vector3(0, 60, -100 + i * 30));
  assert.deepEqual(places(), held, 'lit spots do not hop about under more fire');
  const others = Array.from({ length: 8 }, (_, i) => Object.assign(new Object3D(), { name: `other ${i}` }));
  others.forEach((o, i) => { o.position.set(1000 + i * 100, 0, 0); fx.shieldFlash(o, 4, new Vector3(0, 0, -1)); });
  fx.shieldFlash(you, 4, new Vector3(0, 0, -1));
  lit = bubbles(scene, fx);
  assert.equal(lit.filter((m) => m.scale.x > 9).length, 5, 'the boss holds five');
  assert.equal(lit.length, 5 + 8 + 1);
  fx.update(0.2, 720, camera); // half faded: one moves to the newest hit
  fx.shieldFlash(boss, 118, new Vector3(0, -80, 0));
  assert.ok(bubbles(scene, fx).some((m) => m.position.distanceTo(new Vector3(0, -80, 0)) < 1e-9));
});

test('a second hit on the same ship reuses its bubble', () => {
  const scene = new Group();
  const fx = createEffects(scene);
  const ship = new Object3D();
  fx.shieldFlash(ship, 3, new Vector3(0, 0, -1));
  fx.shieldFlash(ship, 3, new Vector3(1, 0, 0));
  fx.update(0.016, 720, camera);
  assert.equal(named(scene, 'shield').filter((m) => m.visible).length, 1);
});

test('a muzzle flash rides with the gun it came from, then goes out', () => {
  const scene = new Group();
  const fx = createEffects(scene);
  const ship = new Object3D();
  fx.muzzle(ship, new Vector3(1, 0, -2), new Color(0, 1, 1));
  fx.update(0.01, 720, camera);
  const [flash] = named(scene, 'muzzle').filter((m) => m.visible);
  assert.ok(flash, 'a flash shows');
  assert.ok(flash.position.distanceTo(new Vector3(1, 0, -2)) < 1e-9);
  ship.position.set(0, 0, -50);
  ship.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  fx.update(0.01, 720, camera);
  const want = new Vector3(1, 0, -2).applyQuaternion(ship.quaternion).add(ship.position);
  assert.ok(flash.position.distanceTo(want) < 1e-6, 'it stays on the gun as the ship moves and turns');
  fx.update(0.5, 720, camera);
  assert.equal(flash.visible, false);
});

test('a shot is drawn as large as it says, its core and its glow', () => {
  const scene = new Group(), fx = createEffects(scene), pool = createProjectiles(4), m = new Matrix4();
  for (const drawn of [undefined, 0.5]) pool.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -300), damage: 1, owner: 'enemy', life: 1, radius: 1, drawn });
  fx.syncBolts(pool);
  for (const layer of ['boltCore', 'boltGlow']) {
    const wide = [0, 1].map((i) => { named(scene, layer)[0].getMatrixAt(i, m); return new Vector3().setFromMatrixScale(m); });
    assert.ok(wide[0].distanceTo(wide[1].multiplyScalar(2)) < 1e-6, layer);
  }
});

test('bolts draw a hot core and a glow per live shot', () => {
  const scene = new Group();
  const fx = createEffects(scene);
  const pool = createProjectiles(20);
  for (const kind of ['bolt', 'pellet', 'slug', 'bolt', 'slug']) {
    pool.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -300), damage: 1, owner: 'player', life: 1, radius: 1, kind });
  }
  fx.syncBolts(pool);
  const [core] = named(scene, 'boltCore'), [glow] = named(scene, 'boltGlow');
  assert.equal(core.count, 5);
  assert.equal(glow.count, 5);
});

test('rail slugs leave a wake; pulse bolts do not', () => {
  const wake = (kind) => {
    const fx = createEffects(new Group());
    const pool = createProjectiles(4);
    pool.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -600), damage: 1, owner: 'player', life: 1, radius: 1, kind });
    for (let i = 0; i < 6; i++) {
      pool.step(1 / 60);
      fx.syncBolts(pool);
    }
    return fx.liveParticles;
  };
  assert.ok(wake('slug') > 5, 'a slug leaves a trail of light');
  assert.equal(wake('bolt'), 0);
});

test('no effect mesh switches shader on first use: instance colours exist from the start', () => {
  const scene = new Group();
  const fx = createEffects(scene);
  const ordnanceView = createOrdnanceView(scene, fx, 16);
  const instanced = [];
  scene.traverse((o) => { if (o.isInstancedMesh) instanced.push([o, o.instanceColor !== null]); });
  assert.ok(instanced.length >= 5);
  const shots = createProjectiles(8);
  shots.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -300), damage: 1, owner: 'enemy', life: 1, radius: 1, kind: 'bolt' });
  const ord = createOrdnance(8);
  for (const kind of ['missile', 'flak', 'mine']) ord.spawn({ kind, pos: new Vector3(), vel: new Vector3(0, 0, -100), life: 5 });
  fx.syncBolts(shots);
  ordnanceView.sync(ord, 0);
  for (const [mesh, had] of instanced) assert.equal(mesh.instanceColor !== null, had, `${mesh.name} changed its colour buffer on first use`);
});

test('missile smoke is laid by distance: the same flight at 30 or 240 frames a second smokes the same', () => {
  const smokeAt = (fps) => {
    const fx = createEffects(new Group());
    const view = createOrdnanceView(new Group(), fx, 4);
    const ord = createOrdnance(4);
    ord.spawn({ kind: 'missile', pos: new Vector3(), vel: new Vector3(0, 0, -120), life: 5 });
    for (let i = 0; i < fps / 2; i++) {
      ord.forEachActive((o) => o.pos.addScaledVector(o.vel, 1 / fps)); // half a second of flight, 60 units
      view.sync(ord, i / fps);
    }
    return fx.liveSmoke;
  };
  const slow = smokeAt(30), fast = smokeAt(240);
  assert.ok(slow > 5, `smokes at all: ${slow}`);
  assert.ok(Math.abs(fast - slow) <= 1, `30 fps: ${slow} puffs, 240 fps: ${fast}`);
});

test('a missile that takes a dead one\'s slot between frames starts its own trail, not one from the dead one', () => {
  const fx = createEffects(new Group());
  const view = createOrdnanceView(new Group(), fx, 4);
  const ord = createOrdnance(4);
  const a = ord.spawn({ kind: 'missile', pos: new Vector3(), vel: new Vector3(0, 0, -120), life: 5 });
  view.sync(ord, 0);
  a.pos.set(0, 0, -20);
  view.sync(ord, 0.1);
  ord.kill(a); // it blows up, and in the same frame a new missile launches into its slot far away
  const b = ord.spawn({ kind: 'missile', pos: new Vector3(500, 0, 0), vel: new Vector3(0, 0, -120), life: 5 });
  assert.equal(b, a, 'the pool hands the slot straight back');
  const before = fx.liveSmoke;
  view.sync(ord, 0.2);
  assert.ok(fx.liveSmoke - before <= 1, `a trail drawn across ${fx.liveSmoke - before} puffs`);
});

test('a slug that takes a dead one\'s slot between frames starts its own wake', () => {
  const fx = createEffects(new Group());
  const pool = createProjectiles(4);
  pool.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -600), damage: 1, owner: 'player', life: 1, radius: 1, kind: 'slug' });
  fx.syncBolts(pool);
  let old = null;
  pool.forEachActive((s) => { old = s; });
  pool.kill(old);
  pool.spawn({ pos: new Vector3(800, 0, 0), vel: new Vector3(0, 0, -600), damage: 1, owner: 'player', life: 1, radius: 1, kind: 'slug' });
  const before = fx.liveParticles;
  fx.syncBolts(pool);
  assert.equal(fx.liveParticles - before, 0);
});

test('a missile first seen away from the origin lays no trail from the origin', () => {
  const fx = createEffects(new Group());
  const view = createOrdnanceView(new Group(), fx, 4);
  const ord = createOrdnance(4);
  ord.spawn({ kind: 'missile', pos: new Vector3(500, 0, 0), vel: new Vector3(0, 0, -120), life: 5 });
  view.sync(ord, 0);
  assert.ok(fx.liveSmoke <= 1, `${fx.liveSmoke} puffs on its first frame`);
});

test('smoke draws under the light particles, so a dark puff never dims a fireball', () => {
  const scene = new Group();
  createEffects(scene);
  const [smoke] = named(scene, 'smoke'), [light] = named(scene, 'light');
  assert.ok(smoke.renderOrder < light.renderOrder);
});

test('disposing the effects and ordnance views leaves the scene as it was', () => {
  const scene = new Group();
  const fx = createEffects(scene);
  const view = createOrdnanceView(scene, fx, 16);
  fx.shieldFlash(new Object3D(), 2, new Vector3(0, 0, 1));
  fx.muzzle(null, new Vector3(), new Color(1, 1, 1));
  view.dispose();
  fx.dispose();
  assert.equal(scene.children.length, 0);
});

test('armed enemy mines glow red, the player\'s teal, so you can tell which will hurt you', () => {
  const scene = new Group();
  const view = createOrdnanceView(scene, createEffects(new Group()), 4);
  const ord = createOrdnance(4);
  ord.spawn({ kind: 'mine', pos: new Vector3(), vel: new Vector3(), life: 5, arm: 0, owner: 'enemy' });
  ord.spawn({ kind: 'mine', pos: new Vector3(10, 0, 0), vel: new Vector3(), life: 5, arm: 0, owner: 'player' });
  view.sync(ord, 0);
  const colorOf = (owner) => {
    const c = new Color();
    named(scene, owner === 'enemy' ? 'enemyMine' : 'mine')[0].getColorAt(0, c); // an enemy's in a mesh of its own
    return c;
  };
  const enemy = colorOf('enemy'), mine = colorOf('player');
  assert.ok(enemy.r > enemy.g * 3 && enemy.r > enemy.b * 3, 'enemy: red');
  assert.ok(mine.g > mine.r * 2 && mine.b > mine.r * 2, 'yours: teal');
});

test('a sniper\'s beam is red where the lance is blue', () => {
  const scene = new Group();
  const view = createOrdnanceView(scene, createEffects(new Group()), 4);
  const coreColor = () => named(scene, 'beam').find((g) => g.visible).children[0].material.color.clone();
  view.beam(new Vector3(), new Vector3(0, 0, -100), 'enemy');
  const red = coreColor();
  assert.ok(red.r > red.b, 'enemy beam: red');
  view.update(1, camera); // fade it out
  view.beam(new Vector3(), new Vector3(0, 0, -100), 'player');
  const blue = coreColor();
  assert.ok(blue.b > blue.r, 'lance: blue');
});

test("an overcharged lance's beam is thicker and brighter, scaling with the overcharge", () => {
  const look = (owner, over, heavy) => {
    const scene = new Group();
    const view = createOrdnanceView(scene, createEffects(new Group()), 4);
    view.beam(new Vector3(), new Vector3(0, 0, -100), owner, { over, heavy });
    view.update(0.05, camera);
    const [core, glow] = named(scene, 'beam').find((g) => g.visible).children;
    return { width: glow.scale.x, core: core.scale.x, bright: core.material.color.r + core.material.color.g + core.material.color.b };
  };
  const plain = look('player', 0), half = look('player', 0.5), full = look('player', 1);
  assert.ok(half.width > plain.width && full.width > half.width, 'the glow widens with the overcharge');
  assert.ok(full.core > plain.core, 'the core thickens');
  assert.ok(half.bright > plain.bright && full.bright > half.bright, 'and brightens');
  assert.deepEqual(look('enemy', undefined), look('enemy', 0), "a beam with no overcharge (a sniper's) is the plain one");
  assert.ok(Math.abs(look('enemy', 0, true).width - 3 * look('enemy', 0).width) < 1e-9, "a heavy beam (an Ironmaw's rail) is still three times as wide");
});

// ---- flares and breaches ----

test('a breaching hit throws more sparks than a strong hit', () => {
  const count = (hit) => {
    const fx = createEffects(new Group());
    hit(fx, new Vector3());
    return fx.liveParticles;
  };
  const crack = count((fx, p) => fx.breachHit(p)), strong = count((fx, p) => fx.hullHit(p, 'strong'));
  assert.ok(crack > strong, `breach ${crack}, strong ${strong}`);
});

test('each burning flare glows, and its smoke is laid by time: 30 or 240 frames a second smoke the same', () => {
  const smokeAt = (fps) => {
    const scene = new Group(), fx = createEffects(scene), pool = createFlares(8);
    const view = createFlaresView(scene, fx, pool.max);
    for (let i = 0; i < 3; i++) pool.spawn({ pos: new Vector3(i * 10, 0, 0), vel: new Vector3(), life: 10 });
    for (let k = 0; k < fps; k++) view.sync(pool, 1 / fps, k / fps);
    return { smoke: fx.liveSmoke, glowing: view.glowing };
  };
  const slow = smokeAt(30), fast = smokeAt(240);
  assert.equal(slow.glowing, 3);
  assert.ok(slow.smoke > 10, `${slow.smoke} puffs in a second`);
  assert.ok(Math.abs(slow.smoke - fast.smoke) <= 3, `30 fps ${slow.smoke}, 240 fps ${fast.smoke}`);
});

test('a burnt-out flare stops glowing', () => {
  const scene = new Group(), pool = createFlares(4);
  const view = createFlaresView(scene, createEffects(scene), pool.max);
  const f = pool.spawn({ pos: new Vector3(), vel: new Vector3(), life: 10 });
  view.sync(pool, 1 / 60, 0);
  assert.equal(view.glowing, 1);
  pool.kill(f);
  view.sync(pool, 1 / 60, 0);
  assert.equal(view.glowing, 0);
});

test('a breach mark shows on every breached target, however many there are', () => {
  const scene = new Group(), marks = createBreachMarks(scene);
  const marked = () => {
    const b = createBreach();
    applyBreach(b, 1.4, 10, false);
    return { pos: new Vector3(), radius: 3, breach: b };
  };
  marks.sync([marked(), marked(), marked()], 0, camera);
  assert.equal(marks.shown, 3);
  marks.sync(Array.from({ length: 40 }, marked), 0, camera);
  assert.equal(marks.shown, 40);
  assert.equal(scene.children.filter((c) => c.visible).length, 40);
  marks.sync([], 0, camera);
  assert.equal(marks.shown, 0);
  marks.dispose();
  assert.equal(scene.children.length, 0);
});

test('a breach mark is full while it holds and fades over its last second', () => {
  const b = createBreach();
  assert.equal(markOpacity(b), 0);
  applyBreach(b, 1.4, 10, false);
  assert.equal(markOpacity(b), 1, 'for good');
  const t = createBreach();
  applyBreach(t, 1.4, 5, true);
  assert.equal(markOpacity(t), 1);
  t.left = 0.4;
  assert.equal(markOpacity(t), 0.4);
});

test("a particle keeps its size in the scene whatever the camera's field of view (the game's as tuned, the show's narrow one)", () => {
  const scale = (fov) => {
    const scene = new Group(), fx = createEffects(scene), cam = new PerspectiveCamera(fov, 1.5, 0.5, 2000);
    fx.update(0.016, 720, cam);
    return named(scene, 'light')[0].material.uniforms.uScale.value;
  };
  assert.ok(Math.abs(scale(70) - 720 * 0.9) < 1e-6, 'the game camera\'s particles changed size');
  const focal = (fov) => 1 / Math.tan((fov * Math.PI) / 360);
  assert.ok(Math.abs(scale(30) / scale(70) - focal(30) / focal(70)) < 1e-9, 'a narrow camera draws particles smaller than its meshes');
});

test("a carrier's flak ring stands at its full size from the first frame till the shell is due, one closing on it from within", () => {
  const scene = new Group(), view = createOrdnanceView(scene, createEffects(scene), 4);
  view.flakMark(new Vector3(1, 2, 3), 22, 0.8);
  const rings = () => named(scene, 'ring').filter((r) => r.visible);
  const inner = [];
  for (let i = 0; i < 7; i++) {
    view.update(0.1, camera);
    assert.equal(rings().length, 2);
    const [small, big] = rings().map((r) => r.scale.x).sort((a, b) => a - b);
    assert.equal(big, 22);
    inner.push(small);
  }
  assert.ok(inner.every((v, i) => i === 0 || v > inner[i - 1]) && inner.at(-1) > 15);
  view.update(0.11, camera);
  assert.equal(rings().length, 0, 'gone as it bursts');
});

test('an arc strikes a ship with hit boxes on its hull, not at its middle, where the spot would be inside it', () => {
  const ship = (z, plan) => ({ id: z, radius: 100, alive: true, hull: plan && hullOf(plan), flight: { position: new Vector3(0, 0, z), quaternion: new Quaternion() } });
  const near = ship(-20, null), long = ship(-300, { boxes: [[0, 0, 0, 10, 10, 100]] }), struck = [];
  const sim = { time: 0 };
  const leap = createArc(sim, { foesFor: () => ({ before: [long], ships: [], chunks: [], takes: [], after: [] }), oneBody: (e) => e, passes: () => false, credit: () => null, emit: () => {}, hurt: (e, damage, at) => struck.push(at) });
  leap({ serial: 1, leaps: 1, leap: 1000, falloff: 0.5, damage: 10, hits: [], owner: 'player' }, near);
  assert.ok(struck[0].distanceTo(new Vector3(0, 0, -200)) < 0.01, `struck at ${struck[0].toArray()}`);
});

test("what the Bloom's ground army bursts into has no orange in it: its own acid green, and grey", () => {
  const scene = new Group(), fx = createEffects(scene);
  fx.sapBurst(new Vector3(), 5);
  assert.ok(fx.liveParticles > 0 && fx.liveParticles <= 160 && fx.liveSmoke > 0 && fx.liveSmoke <= 40, `${fx.liveParticles} ${fx.liveSmoke}`);
  let seen = 0;
  scene.traverse((o) => {
    if (!o.isPoints) return;
    const colors = o.geometry.attributes.aColor.array;
    for (let i = 0; i < colors.length; i += 3) {
      const [r, g, b] = colors.slice(i, i + 3);
      if (r + g + b === 0) continue;
      seen++;
      assert.ok(r <= g * 1.15, `orange: ${r} ${g} ${b}`);
    }
  });
  assert.ok(seen > 40);
});

test("a sky guard's flak: a puff that stays small, and a few tiny drops that show how far it hurts", () => {
  const scene = new Group(), fx = createEffects(scene), camera = new PerspectiveCamera(70, 1.6, 0.1, 1000), at = new Vector3(), wide = 2, reach = 16, spot = new Vector3();
  fx.dartBurst(at, wide);
  const puff = fx.liveParticles;
  fx.flakBurst(at, wide, reach);
  const drops = fx.liveParticles - 2 * puff;
  assert.ok(drops >= 8 && drops <= 20, `${drops} drops`);
  let most = 0, late = 0;
  for (let t = 0; t < 1; t += 1 / 60) {
    fx.update(1 / 60, 900, camera);
    scene.traverse((o) => {
      if (!o.isPoints) return;
      const { position, aSize } = o.geometry.attributes;
      for (let i = 0; i < aSize.count; i++) {
        const far = aSize.getX(i) > 0 ? spot.fromBufferAttribute(position, i).length() : 0;
        if (far > 1.25 * wide) assert.ok(aSize.getX(i) < 1, `${aSize.getX(i)} across at ${far.toFixed(1)}`);
        if (far > 0.8 * reach) late++;
        most = Math.max(most, far);
      }
    });
  }
  assert.ok(most > 0.9 * reach && most <= reach, `out to ${most.toFixed(1)}`);
  assert.ok(late > 12 * drops, 'they slow down there, so its edge is seen');
  assert.equal(fx.liveParticles, 0, 'gone within a second');
});
test("a bulwark's missile landing: a burst as wide as it is asked for, seen from the first and gone in 0.7 s", () => {
  const scene = new Group(), fx = createEffects(scene), camera = new PerspectiveCamera(70, 1.6, 0.1, 1000), at = new Vector3(), wide = 7;
  fx.dartBurst(at, wide);
  assert.ok(fx.liveParticles > 10 && fx.liveSmoke > 0);
  const across = () => {
    let most = 0;
    scene.traverse((o) => {
      if (!o.isPoints) return;
      const { position, aSize } = o.geometry.attributes;
      for (let i = 0; i < aSize.count; i++) if (aSize.getX(i) > 0) most = Math.max(most, 2 * at.distanceTo(new Vector3().fromBufferAttribute(position, i)) + aSize.getX(i));
    });
    return most;
  };
  assert.ok(across() >= 0.9 * wide, `${across()} wide as it lands`);
  for (let t = 0; t < 0.7; t += 0.05) {
    fx.update(0.05, 900, camera);
    assert.ok(across() <= 1.25 * wide, `${across().toFixed(1)} wide at ${t.toFixed(2)} s`);
  }
  assert.equal(fx.liveParticles + fx.liveSmoke, 0);
});

test("a pod shot apart bursts no wider than half again its own length, and soon over: its pieces are what is seen", () => {
  const scene = new Group(), fx = createEffects(scene), camera = new PerspectiveCamera(70, 1.6, 0.1, 1000), at = new Vector3();
  fx.podBurst(at, POD_LONG);
  assert.ok(fx.liveParticles > 0 && fx.liveSmoke > 0);
  const wide = () => {
    let most = 0;
    scene.traverse((o) => {
      if (!o.isPoints || o.name !== 'light') return;
      const { position, aSize, aColor } = o.geometry.attributes;
      for (let i = 0; i < aSize.count; i++) {
        if (aColor.getX(i) + aColor.getY(i) + aColor.getZ(i) === 0 || aSize.getX(i) === 0) continue;
        most = Math.max(most, 2 * at.distanceTo(new Vector3().fromBufferAttribute(position, i)) + aSize.getX(i) * 1.26);
      }
    });
    return most;
  };
  for (let t = 0; t < 1.5; t += 0.05) {
    fx.update(0.05, 900, camera);
    assert.ok(wide() <= 1.5 * POD_LONG, `${wide().toFixed(1)} wide at ${t.toFixed(2)} s`);
  }
  assert.equal(fx.liveParticles, 0);
});
