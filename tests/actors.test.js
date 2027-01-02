// The sim's actors as drawn (src/render/actors.js), the part of the game's view the encounters show shares: ships come
// and go by the sim's own events, a frame hands back the events it drew, and nothing is left behind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { get, specOf } from '../src/render/kitbuild.js';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors, emitterGlow, hoardSwell, mawHeat, mawRings } = await import('../src/render/actors.js');
const { SIZES } = await import('../src/sim/parthold.js');
const { arena, controls, DT } = await import('./simkit.js');

const camera = new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000);

/** Whether `object` is drawn under `root`. */
const under = (root, object) => {
  for (let o = object; o; o = o.parent) if (o === root) return true;
  return false;
};

/** A step of `sim` with its actors told first, as the game's loop does. */
function step(sim, actors) {
  actors.beforeStep();
  sim.step(DT, controls(sim));
}

/** One frame: the actors synced and drawn; the events they drained. */
function frame(actors, time, alpha = 1) {
  const events = actors.sync(DT, alpha, time);
  actors.draw(DT, camera, 800);
  return events;
}

test("a refit or a change of ship aboard rebuilds the player's mesh in place: the new one drawn, the old one gone", async () => {
  const { aboard } = await import('./landingkit.js');
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const { shipStats, startingProgress } = await import('../src/sim/progress.js');
  const { sim } = aboard();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  frame(actors, DT);
  const old = actors.meshOf(sim.player);
  sim.changeShip(shipStats({ ...startingProgress(1), side: 'compact' }, 'gunship'), mergeLoadout({}), []);
  const events = frame(actors, 2 * DT);
  assert.ok(events.some((e) => e.type === 'refit' && e.id === sim.player.id));
  const now = actors.meshOf(sim.player);
  assert.notEqual(now, old, 'a new mesh');
  assert.ok(under(root, now), 'drawn');
  assert.ok(!under(root, old), 'the old one gone');
});

test('the player is drawn at once; an enemy arrives by its spawn event and goes by its despawn', () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  assert.ok(actors.meshOf(sim.player), 'the player is not drawn');
  const [dart] = sim.spawnGroup('dart', new THREE.Vector3(0, 0, -200), 1);
  assert.equal(actors.meshOf(dart), null, 'drawn before its spawn event is drained');
  const events = frame(actors, DT);
  assert.ok(events.some((e) => e.type === 'spawn' && e.ship === dart), 'the spawn event is not handed back');
  const mesh = actors.meshOf(dart);
  assert.ok(mesh && under(root, mesh), 'the dart is not drawn under the root');
  // One overwhelming shot from just above it.
  const at = dart.flight.position;
  sim.projectiles.spawn({ pos: at.clone().add(new THREE.Vector3(0, dart.radius + 4, 0)), vel: new THREE.Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 10 && dart.alive; i++) step(sim, actors);
  assert.equal(dart.alive, false, 'the shot missed');
  assert.ok(frame(actors, 2 * DT).some((e) => e.type === 'despawn' && e.id === dart.id));
  assert.equal(actors.meshOf(dart), null);
  assert.ok(!under(root, mesh), 'its mesh stays');
  actors.dispose();
});

test("a ship is drawn between the sim's last two steps, and found where it is drawn", () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const p = sim.player.flight;
  p.velocity.set(0, 0, -60);
  frame(actors, DT);
  const before = p.position.clone();
  step(sim, actors);
  const after = p.position.clone();
  assert.ok(after.distanceTo(before) > 0.5, 'the player did not move');
  frame(actors, 2 * DT, 0.25);
  const want = before.clone().lerp(after, 0.25);
  assert.ok(actors.poseOf(sim.player).position.distanceTo(want) < 1e-6, 'not drawn a quarter of the way through the step');
  actors.dispose();
});

test('dispose leaves nothing under the root', () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  sim.spawnGroup('dart', new THREE.Vector3(0, 0, -150), 3);
  for (let i = 0; i < 60; i++) {
    step(sim, actors);
    frame(actors, i * DT);
  }
  let drawn = 0;
  root.traverse(() => drawn++);
  assert.ok(drawn > 20, `only ${drawn} objects drawn`);
  actors.dispose();
  assert.deepEqual(root.children.map((c) => c.type), []);
});

/** The EMP wind-up rings drawn this frame under `root`. */
const windRings = (root) => {
  const out = [];
  root.traverse((o) => { if (o.name === 'empWindRing' && o.visible) out.push(o); });
  return out;
};

/** A shielder with an EMP kit 80 ahead of the player, held there facing them. */
function empElite(sim) {
  const p = sim.player.flight;
  const e = sim.spawnEnemy('shielder', p.position.clone().add(new THREE.Vector3(0, 0, -80)));
  sim.armKit(e, { primary: null, secondaries: ['emp'], level: 1 });
  const hold = () => {
    p.velocity.set(0, 0, 0);
    e.flight.position.copy(p.position).add(new THREE.Vector3(0, 0, -80));
    e.flight.velocity.set(0, 0, 0);
  };
  return { e, hold };
}

/** Step and draw until `done()`, or `seconds` pass; the time reached. */
function until(sim, actors, root, hold, done, seconds, t0 = 0) {
  let t = t0;
  for (let i = 0; i < Math.round(seconds / DT) && !done(); i++) {
    hold();
    step(sim, actors);
    t += DT;
    frame(actors, t);
  }
  return t;
}

test('there is a wind-up ring for every enemy the biggest field holds (MAX_FIELD)', async () => {
  const { MAX_FIELD } = await import('../src/sim/world.js');
  const root = new THREE.Group();
  const actors = createActors(arena(), root);
  let n = 0;
  root.traverse((o) => { if (o.name === 'empWindRing') n++; });
  assert.ok(n >= MAX_FIELD, `${n} rings for ${MAX_FIELD}`);
  actors.dispose();
});

test("an elite's EMP wind-up ring is drawn on the elite as it moves, grows toward its reach, and goes if the elite dies mid-wind", () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  const { e, hold } = empElite(sim);
  frame(actors, 0);
  let t = until(sim, actors, root, hold, () => e.kit.empWind > 0, 2);
  assert.ok(e.kit.empWind > 0, 'it never wound up');
  t = until(sim, actors, root, hold, () => e.kit.empWind < 0.7, 1, t);
  e.flight.position.add(new THREE.Vector3(30, 0, 0)); // it moves mid-wind: the ring goes with it
  t = until(sim, actors, root, () => {}, () => false, DT, t);
  let rings = windRings(root);
  assert.equal(rings.length, 1, 'one ring while it winds');
  assert.ok(rings[0].position.distanceTo(actors.poseOf(e).position) < 1e-6, 'drawn where the elite is drawn');
  const early = rings[0].scale.x;
  t = until(sim, actors, root, () => {}, () => e.kit.empWind < 0.3, 1, t);
  rings = windRings(root);
  assert.equal(rings.length, 1);
  assert.ok(rings[0].scale.x > early, 'it grows');
  assert.ok(rings[0].scale.x <= e.kit.secondaries[0].stats.radius + 1e-6, 'within its reach');
  e.alive = false;
  e.dmg.dead = true;
  until(sim, actors, root, () => {}, () => false, 2 * DT, t);
  assert.equal(windRings(root).length, 0, 'the ring stays after the elite died');
  actors.dispose();
});

test('an EMP wind-up called off (the elite stunned) takes its ring with it', () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  const { e, hold } = empElite(sim);
  frame(actors, 0);
  let t = until(sim, actors, root, hold, () => e.kit.empWind > 0, 2);
  t = until(sim, actors, root, hold, () => false, 0.2, t);
  assert.equal(windRings(root).length, 1);
  e.stun = 3;
  until(sim, actors, root, hold, () => false, 2 * DT, t);
  assert.equal(windRings(root).length, 0);
  actors.dispose();
});

/** Every call to `mesh.userData[name]` from now on, by its arguments. */
function spy(mesh, name) {
  const calls = [];
  const real = mesh.userData[name];
  mesh.userData[name] = (...args) => { calls.push(args.map((a) => (a?.constructor === Object ? { ...a } : a))); return real(...args); }; // as they were: a frame's `asked` is one object for every ship
  return calls;
}

test("an elite's overdrive glows its guns hot while it runs and puts them back as built once it ends", () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const e = sim.spawnEnemy('strafer', new THREE.Vector3(0, 0, -300));
  sim.armKit(e, { primary: null, secondaries: [], module: 'overdrive', level: 1 });
  frame(actors, 0);
  const mesh = actors.meshOf(e);
  const glow = spy(mesh, 'setGlow'), heat = spy(mesh, 'setHeat');
  e.kit.module.active = 1;
  frame(actors, DT);
  assert.ok(glow.length === 1 && glow[0][0] > 0.5, `hot: ${JSON.stringify(glow)}`);
  assert.deepEqual(heat, [[1]], 'its fins heat with it');
  e.kit.module.active = 0;
  frame(actors, 2 * DT);
  assert.deepEqual(glow.at(-1), [0], 'its guns are not put back');
  assert.deepEqual(heat.at(-1), [0]);
  frame(actors, 3 * DT);
  assert.equal(glow.length, 2, 'a cold elite is left alone after');
  actors.dispose();
});

test('by night at your base an enemy is drawn to stand out, you and your side are not', () => {
  const sim = arena(), actors = createActors(sim, new THREE.Group()), foe = sim.spawnEnemy('dart', new THREE.Vector3(0, 0, -300)), ally = sim.spawnEnemy('dart', new THREE.Vector3(60, 0, -300));
  ally.friendly = true;
  frame(actors, 0);
  const night = (e) => { let u = null; actors.meshOf(e).traverseVisible((o) => { u ??= o.material?.userData?.u?.uNight?.value ?? null; }); return u.toArray(); };
  const under = (foes) => { for (const t of [DT, 2 * DT]) { actors.sync(DT, 1, t); actors.draw(DT, camera, 800, foes); } return [foe, ally, sim.player].map(night); };
  assert.deepEqual(under(null), [[0, 0], [0, 0], [0, 0]], 'anywhere but there');
  assert.deepEqual(under({ dark: 1, pale: 0.5 }), [[1, 0.5], [0, 0], [0, 0]]);
  assert.deepEqual(under({ dark: 0, pale: 0 }), [[0, 0], [0, 0], [0, 0]], 'and by day no more');
  actors.dispose();
});

test("a nova elite's rim flickers only while its armed shield is low and still up", () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const e = sim.spawnEnemy('strafer', new THREE.Vector3(0, 0, -300));
  e.ace = 'VEX';
  sim.armKit(e, { primary: null, secondaries: [], shield: 'nova', level: 1 });
  frame(actors, 0);
  const elite = spy(actors.meshOf(e), 'setElite');
  const d = e.dmg;
  const flicker = (shield, armed = true) => {
    d.shield = shield;
    e.kit.novaArmed = armed;
    frame(actors, DT);
    return elite.at(-1)[1];
  };
  assert.equal(flicker(d.shieldMax), false, 'full');
  assert.equal(flicker(0.2 * d.shieldMax), true, 'low');
  assert.equal(flicker(0), false, 'broken');
  assert.equal(flicker(0.2 * d.shieldMax, false), false, 'spent');
  actors.dispose();
});

test("a breach's mark faces the camera the frame is drawn through, not the one before it moved", async () => {
  const { applyBreach } = await import('../src/sim/breach.js');
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new THREE.Vector3(0, 0, -200)));
  applyBreach(dart.breach, 1.5, sim.time, false);
  step(sim, actors);
  const placed = new THREE.PerspectiveCamera(); // the camera as it is placed for the frame, after the sync
  actors.sync(DT, 1, sim.time);
  placed.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.2);
  actors.draw(DT, placed, 800);
  const rings = [];
  root.traverse((o) => { if (o.isLineLoop && o.visible) rings.push(o); });
  assert.equal(rings.length, 1);
  assert.ok(rings[0].quaternion.angleTo(placed.quaternion) < 1e-9, 'the mark faces the camera as it was');
  actors.dispose();
});

test("the player's thrusters fire as it turns and not as it flies straight at a steady speed", () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  const jets = root.getObjectByName('thrusters');
  assert.ok(jets, 'no thrusters drawn');
  for (let i = 0; i < 60; i++) step(sim, actors); // flying straight on at its cruising speed
  frame(actors, DT);
  assert.equal(jets.count, 0, 'jets fire in straight, steady flight');
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(sim.player.flight.quaternion);
  for (let i = 0; i < 10; i++) {
    actors.beforeStep();
    sim.step(DT, controls(sim, { aimDir: right }));
  }
  frame(actors, 2 * DT);
  assert.ok(jets.count > 0, 'no jets fire in a hard turn');
  actors.dispose();
});

test('a hurt ship smokes and burns as it is drawn; a cloaked one shows nothing', () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const [dart] = sim.spawnGroup('dart', new THREE.Vector3(0, 0, -200), 1);
  frame(actors, DT);
  dart.dmg.hull = 0.2 * dart.dmg.hullMax;
  for (let k = 1; k <= 60; k++) frame(actors, k * DT);
  assert.ok(actors.effects.liveSmoke > 0, 'no smoke off a burning dart');
  assert.ok(actors.effects.liveParticles > 0, 'no flame off a burning dart');
  actors.dispose();

  const quiet = arena();
  const view = createActors(quiet, new THREE.Group());
  quiet.player.dmg.hull = 0.05 * quiet.player.dmg.hullMax;
  quiet.player.cloaked = true;
  for (let k = 1; k <= 60; k++) frame(view, k * DT);
  assert.equal(view.effects.liveSmoke + view.effects.liveParticles + view.effects.livePanels, 0, 'a cloaked ship gives itself away');
  view.dispose();
});

test("a boss's phase mark tears panels off its hull", () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const boss = sim.spawnBoss(new THREE.Vector3(0, 0, -600), 'ironmaw'); // (a warship throws off its own plates: carrierhull, dreadnoughthull)
  boss.arrival = 0; // here now: a boss still jumping in sheds nothing
  for (let i = 0; i < 120; i++) frame(actors, DT); // its hull is built a part at a time
  boss.dmg.hull = 0.3 * boss.dmg.hullMax;
  sim.updateBossPhase();
  const events = frame(actors, 2 * DT);
  assert.ok(events.some((e) => e.type === 'bossPhase'), 'no phase mark');
  assert.ok(actors.effects.livePanels >= 8, `${actors.effects.livePanels} panels`);
  actors.dispose();
});

for (const role of ['carrier', 'dreadnought']) test(`a ${role}'s seams heat as it hardens, flare white as it seals and cool after; its parts' never do`, () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const boss = sim.spawnBoss(new THREE.Vector3(0, 0, -600), role);
  boss.arrival = 0;
  let t = 0;
  const step = () => { for (const e of sim.enemies) e.stun = 100; sim.step(DT, controls(sim)); return frame(actors, ++t * DT); };
  frame(actors, t);
  const glowOf = (ship) => {
    let hull = null;
    actors.meshOf(ship).traverse((m) => { hull ??= m.material?.userData.brace ?? m.material?.userData.u?.uBrace ?? null; }); // a kit hull's, or a warship's
    return hull?.value ?? null;
  };
  const s = boss.dmg.staying;
  assert.equal(glowOf(boss).r, 0);
  s.heat = 4 * s.knee * s.full;
  step();
  assert.ok(glowOf(boss).r > glowOf(boss).b, 'hot');
  s.heat = 0;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new THREE.Vector3(0, 0, 60)), vel: new THREE.Vector3(0, 0, -900), damage: 1e9, owner: 'player', life: 1, radius: 1, pierce: 4 });
  boss.dmg.shield = 0;
  boss.dmg.hull = 0.7 * boss.dmg.hullMax;
  let sealed = false;
  while (t < 60 && !sealed) sealed = step().some((e) => e.type === 'bossSeal');
  assert.ok(sealed, 'it never sealed');
  const flare = glowOf(boss).b;
  assert.ok(flare > glowOf(boss).r, 'white');
  for (let k = 0; k < 90; k++) step();
  assert.ok(glowOf(boss).b > 0 && glowOf(boss).b < flare / 2, 'the flare dies down to a steady glow');
  for (const p of boss.parts) if (p.alive) assert.equal(glowOf(p), null, p.role); // drawn with their ship: nothing of their own to glow
  s.heat = 0;
  for (let k = 0; k < 20 / DT; k++) step();
  assert.equal(s.seal, 0);
  assert.ok(glowOf(boss).r < 0.01, 'cool again');
  actors.dispose();
});

test("a shockwave emitter's glow, from its role's own pulse: a shock machine's and a pulse drone's dim between pulses and blaze through the tell", async () => {
  const { ROLE_STATS } = await import('../src/sim/ai.js');
  for (const role of ['pulser', 'pulsedrone']) {
    const { pulse } = ROLE_STATS[role];
    assert.equal(emitterGlow({ role, ai: { pulse: pulse.every } }, 0), 0.2, `${role}: dim`);
    assert.equal(emitterGlow({ role, ai: { pulse: pulse.tell } }, 0), 0.2, `${role}: dim a tell off`);
    assert.ok(emitterGlow({ role, ai: { pulse: 0 } }, 0) > 0.8, `${role}: lit as it pulses`);
    assert.equal(emitterGlow({ role, ai: { pulse: 0 }, stun: 2 }, 0), 0.2, `${role}: dim while stunned, its clock stopped`);
  }
  assert.ok(emitterGlow({ role: 'pulsedrone', ai: { pulse: 0.8 } }, 0) === 0.2 && emitterGlow({ role: 'pulser', ai: { pulse: 0.8 } }, 0) > 0.2, 'each by its own tell');
});

test('a scavenger fattens with its hoard, up to its hold, and its maw burns hotter for what it has chewed, and flares in its tell', async () => {
  const { ROLE_STATS, SCAVENGER_SPEW } = await import('../src/sim/ai.js');
  const hold = ROLE_STATS.scavenger.well.hold, tell = ROLE_STATS.scavenger.spew.tell;
  const ship = (taken, chewed, spew = SCAVENGER_SPEW) => ({ role: 'scavenger', ai: { hoard: Array.from({ length: taken }, () => ({ kind: 'credits' })), chewed, spew } });
  assert.equal(hoardSwell(ship(0, 0)), 1, 'empty: its own size');
  assert.ok(hoardSwell(ship(hold, 0)) > 1.1 && hoardSwell(ship(hold, 0)) <= 1.2, 'full: a little fatter');
  assert.ok(hoardSwell(ship(2, 0)) < hoardSwell(ship(4, 0)));
  assert.ok(mawHeat(ship(0, 3), 0) > mawHeat(ship(0, 0), 0), 'hotter for what it chewed');
  assert.equal(mawHeat(ship(0, 40), 0), mawHeat(ship(0, 4), 0), 'up to a cap');
  assert.equal(mawHeat(ship(0, 4, tell + 0.1), 0), mawHeat(ship(0, 4), 0), 'short of its tell: as it was');
  for (let t = 0; t < 1; t += 0.05) {
    assert.ok(mawHeat(ship(0, 4, tell / 2), t) > mawHeat(ship(0, 40), t), 'into its tell, it flares past the hottest chewing');
    assert.ok(mawHeat(ship(0, 0, 0.01), t) > mawHeat(ship(0, 0, tell / 2), t), 'brighter as its spit nears');
  }

  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const e = sim.spawnEnemy('scavenger', new THREE.Vector3(0, 0, -200));
  for (let k = 0; k < hold; k++) e.ai.hoard.push({ kind: 'credits', item: null, salvage: false });
  step(sim, actors);
  frame(actors, 1);
  assert.ok(Math.abs(actors.meshOf(e).scale.x - hoardSwell(e)) < 1e-9, 'drawn at its swell');
  actors.dispose();
});

// The Bloom's abilities (the creature expansion, PR 4b): a shoal's skimmers drawn as they burst out, its call and their
// going drawn as effects, and their meshes gone when it ends.
test("a shoal's skimmers are drawn as they come and gone when it ends; its call and their going are drawn", async () => {
  const { shipStats, startingProgress } = await import('../src/sim/progress.js');
  const { statsFor } = await import('../src/sim/arsenal.js');
  const sim = arena({ abilities: { bloom: { id: 'callshoal', level: 1 } } }, {}, 5, { ship: shipStats({ ...startingProgress(0), side: 'bloom' }) });
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  for (let i = 0; i < 4; i++) {
    actors.beforeStep();
    sim.step(DT, controls(sim, { ability: i === 2 }));
  }
  const events = frame(actors, 4 * DT);
  assert.ok(events.some((e) => e.type === 'shoalCall'));
  const shoal = sim.enemies.filter((e) => e.alive && e.called === 'callshoal');
  const meshes = shoal.map((s) => actors.meshOf(s));
  assert.ok(meshes.length > 0 && meshes.every((m) => m && under(root, m)), 'each skimmer drawn');
  const steps = Math.ceil(statsFor('callshoal', 1).duration / DT) + 2;
  const later = [];
  for (let i = 0; i < steps; i++) {
    step(sim, actors);
    later.push(...frame(actors, (5 + i) * DT));
  }
  assert.equal(later.filter((e) => e.type === 'calledGone').length, shoal.length);
  assert.ok(meshes.every((m) => !under(root, m)), 'each gone');
  actors.dispose();
});

test('every engined ship’s flame is read against its own flight: it grows with its speed, draws in as it brakes', async () => {
  const { flameLength } = await import('../src/render/flames.js');
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  for (const read = actors.read('high'); !read.next().done;); // its ship built, as in the jump
  const [dart] = sim.spawnGroup('dart', new THREE.Vector3(0, 0, -200), 1);
  frame(actors, DT);
  // A kit ship (yours, and every common raider) burns by a dial on its one flame mesh; every other by its flame meshes' scale.
  const flame = (ship) => actors.meshOf(ship).getObjectsByProperty('name', 'flame').find((o) => o.parent.visible); // of the version shown
  const flameOf = (ship) => flame(ship).material.uniforms?.uLong.value ?? flame(ship).scale.z;
  const sizeOf = (ship) => {
    const drawn = actors.meshOf(ship).userData.kit ? get(specOf(ship.plan, ship.side), true).flame : flame(ship).scale.x / 0.65;
    return flameOf(ship) / drawn / (ship.radius / 2.7) ** 0.2;
  };
  for (const ship of [sim.player, dart]) {
    assert.ok(ship.params.maxSpeed > 0, `${ship.role} knows its flight numbers`);
    ship.flight.velocity.set(0, 0, -ship.params.maxSpeed);
    actors.beforeStep();
    for (let i = 0; i < 120; i++) actors.sync(DT, 1, DT);
    assert.ok(Math.abs(sizeOf(ship) - flameLength(ship.params.maxSpeed, 0, ship.params)) < 1e-3, ship.role);
  }
  const cruise = flameOf(sim.player);
  assert.equal(sim.player.params, sim.playerParams, 'yours are the numbers as they stand, a cloak’s included');
  actors.beforeStep(); // braking over a step
  sim.step(DT, controls(sim));
  sim.player.flight.velocity.set(0, 0, -sim.playerParams.maxSpeed + sim.playerParams.accel * DT * 2);
  for (let i = 0; i < 60; i++) actors.sync(DT, 1, DT);
  assert.ok(flameOf(sim.player) < cruise * 0.4, 'drawn in');
  actors.dispose();
});

test('a knock that takes a ship’s speed in one step dims its glow as gently as its flame: no flash', () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const glow = () => actors.meshOf(sim.player).getObjectByName('flame').material.uniforms.uGlow.value; // the Wayfarer's glow is in its flame's mesh
  sim.player.flight.velocity.set(0, 0, -sim.playerParams.boostSpeed);
  actors.beforeStep();
  actors.sync(DT, 1, DT);
  const full = glow();
  actors.beforeStep();
  sim.player.flight.velocity.set(0, 0, 0);
  actors.sync(DT, 1, 2 * DT);
  assert.ok(glow() > full * 0.9, `${glow()} from ${full}`);
  for (let i = 0; i < 120; i++) actors.sync(DT, 1, 2 * DT);
  assert.ok(glow() < full * 0.6, `${glow()} from ${full}`);
  actors.dispose();
});

test("an arc bolt's strike is drawn from the gun to where it ran out, once", () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  frame(actors, DT);
  const strikes = root.getObjectByName('strikeArcs');
  assert.ok(!strikes.visible);
  const at = sim.player.flight.position;
  sim.projectiles.spawn({ pos: at.clone(), vel: new THREE.Vector3(0, 0, -4000), damage: 8, owner: 'player', life: 0.08, radius: 0.6, kind: 'arc' });
  for (let i = 0; i < 6; i++) step(sim, actors);
  frame(actors, 7 * DT);
  assert.ok(strikes.visible, 'not drawn');
  const p = strikes.geometry.attributes.position;
  let far = 0;
  for (let i = 0; i < p.count; i++) far = Math.max(far, at.z - p.getZ(i));
  assert.ok(far > 250, `it reaches ${far}`);
  for (let i = 0; i < 30; i++) frame(actors, (8 + i) * DT);
  assert.ok(!strikes.visible, 'drawn again from the same record');
});

test("a held strike stays on the muzzle that fired it when the next shot leaves the other", () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  frame(actors, DT);
  const at = sim.player.flight.position, drain = sim.drainEvents;
  const side = (x) => at.clone().add(new THREE.Vector3(x, 0, 0));
  const shot = (pos) => ({ type: 'shot', owner: 'player', id: sim.player.id, weapon: 'arccaster', pos, dir: new THREE.Vector3(0, 0, -1) });
  const events = (list) => { sim.drainEvents = () => { sim.drainEvents = drain; return [...drain.call(sim), ...list]; }; };
  events([shot(side(-2))]);
  sim.projectiles.spawn({ pos: side(-2), vel: new THREE.Vector3(0, 0, -4000), damage: 8, owner: 'player', life: 0.05, radius: 0.6, kind: 'arc' });
  for (let i = 0; i < 5; i++) step(sim, actors);
  frame(actors, 6 * DT);
  const p = root.getObjectByName('strikeArcs').geometry.attributes.position;
  const near = p.getX(0);
  events([shot(side(2))]);
  frame(actors, 7 * DT);
  assert.ok(Math.abs(p.getX(0) - near) < 0.5, `its near end moved from ${near} to ${p.getX(0)}`);
  actors.dispose();
});

test('a ring closes on the Ironmaw\'s maw through its spit\'s tell and its jaws\', both when both are due', () => {
  const rings = (spew, jaws = 0, stun = 0) => {
    const out = [];
    mawRings({ role: 'ironmaw', stun, ai: { spew, jaws } }, (radius, share) => out.push({ radius, share }));
    return out;
  };
  assert.equal(rings(5).length, 0);
  assert.ok(rings(0.9)[0].share > rings(0.2)[0].share, 'it closes as the spit nears');
  assert.ok(rings(5, 1)[0].share > rings(5, 0.2)[0].share, 'and as the jaws shut');
  assert.equal(rings(0.2, 0.2).length, 2, 'neither hides the other');
  assert.equal(rings(0.2, 0.2, 1).length, 0, 'nothing comes of a stunned one');
});

test('your carbine is drawn as its beam, on the ship it hits, and not as bolts; it goes when you die', async () => {
  const { dartAhead } = await import('./simkit.js');
  const sim = arena({ primary: { id: 'beamcarbine', level: 1 } });
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  const dart = dartAhead(sim, 200);
  const at = dart.flight.position.clone();
  for (let i = 0; i < 40; i++) {
    dart.flight.position.copy(at);
    dart.flight.velocity.set(0, 0, 0);
    actors.beforeStep();
    sim.step(DT, controls(sim, { fire: true }));
    frame(actors, i * DT);
  }
  const ribbon = root.getObjectByName('carbineBeam'), u = ribbon.material.uniforms;
  assert.ok(ribbon.visible);
  const end = u.start.value.clone().addScaledVector(u.along.value, u.span.value);
  assert.ok(end.distanceTo(at) < 15, `ends on the ship: ${end.distanceTo(at).toFixed(1)}`);
  assert.equal(u.hit.value, 1);
  sim.player.alive = false;
  actors.draw(DT, camera, 800);
  assert.ok(!ribbon.visible);
});

test("your carbine's ticks are not drawn as bolts, and one a mirror turns back is", async () => {
  const { createEffects } = await import('../src/render/effects.js');
  const root = new THREE.Group();
  const effects = createEffects(root);
  const tick = (turned) => ({ kind: 'beamlet', owner: 'player', turned, vel: new THREE.Vector3(0, 0, -1), pos: new THREE.Vector3(), index: 0 });
  const drawn = (bolts) => {
    effects.syncBolts({ max: 4, forEachActive: (fn) => bolts.forEach(fn) });
    const counts = [];
    root.traverse((o) => { if (o.isInstancedMesh) counts.push(o.count); });
    return counts;
  };
  const none = drawn([]);
  assert.deepEqual(drawn([tick(false)]), none);
  assert.notDeepEqual(drawn([tick(true)]), none);
});

/** `emit(event)` puts `event` among those `sim` next hands its view. */
function emitting(sim) {
  const extra = [], real = sim.drainEvents;
  sim.drainEvents = () => [...real(), ...extra.splice(0)];
  return (event) => extra.push(event);
}

test('a turret’s or a drone’s shot does not recoil your guns or spin their barrels; your own shot does', () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  frame(actors, 0);
  const calls = spy(actors.meshOf(sim.player), 'recoil');
  const emit = emitting(sim);
  const shot = (extra) => {
    calls.length = 0;
    emit({ type: 'shot', owner: 'player', id: sim.player.id, pos: new THREE.Vector3(0, 0, -5), dir: new THREE.Vector3(0, 0, -1), ...extra });
    frame(actors, DT);
    for (let i = 0; i < 4; i++) {
      step(sim, actors);
      frame(actors, DT);
    }
    return calls.some(([share]) => share > 0);
  };
  assert.ok(!shot({ turret: true }), 'a turret');
  assert.ok(!shot({ drone: true }), 'the drone');
  assert.ok(shot({}), 'your own guns');
  actors.dispose();
});

test('a wingman refitted mid-fight is drawn as they were until their new ship is built', async () => {
  const { planShip } = await import('../src/gen/shipplan.js');
  const { createRng } = await import('../src/core/rng.js');
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  const e = sim.spawnEnemy('strafer', new THREE.Vector3(0, 0, -100));
  const fitted = (primary) => planShip(createRng(9), 'wayfarer', null, { primary: { id: primary, level: 1 }, secondaries: [], shield: null, modules: [] });
  e.plan = fitted('pulse');
  e.dmg.hull = e.dmg.hullMax * 0.2;
  const emit = emitting(sim);
  frame(actors, 0);
  for (let i = 0; i < 200 && !actors.meshOf(e).userData.version; i++) frame(actors, i * DT);
  const old = actors.meshOf(e);
  e.plan = fitted('ricochet');
  emit({ type: 'refit', id: e.id });
  frame(actors, DT);
  assert.equal(actors.meshOf(e), old, 'still the old one');
  assert.ok(under(root, old));
  for (let i = 0; i < 200 && actors.meshOf(e) === old; i++) frame(actors, DT);
  assert.ok(actors.meshOf(e) !== old && actors.meshOf(e).userData.version, 'the new one, built');
  let hurt = null;
  actors.meshOf(e).traverse((o) => { hurt ??= o.material?.userData.u?.uHurt?.value; });
  assert.ok(hurt >= 3, `as badly hurt as the old one from its first frame: ${hurt}`);
  assert.ok(under(root, actors.meshOf(e)) && !under(root, old));
  actors.dispose();
});

test('each ship’s own motion runs while what sets it off does, and stops after', async () => {
  const { mergeProgress, shipStats } = await import('../src/sim/progress.js');
  const flying = (id, loadout) => {
    const progress = mergeProgress({ fleet: { [id]: { tracks: {}, secondarySlots: 2, moduleSlots: 1 } }, ship: id });
    const sim = arena(loadout, {}, 5, { ship: shipStats(progress, id) }), actors = createActors(sim, new THREE.Group());
    for (let i = 0; i < 200; i++) { // a Shepherd's pack is out, and its deck shut
      step(sim, actors);
      frame(actors, i * DT);
    }
    let mesh = null, calls = null;
    const act = () => {
      if (actors.meshOf(sim.player) !== mesh) calls = spy(mesh = actors.meshOf(sim.player), 'fly');
      frame(actors, DT);
      return calls.at(-1)[1].act;
    };
    const hurt = () => { act(); return calls.at(-1)[1].hurt; };
    if (id === 'nightjar') sim.player.cloaked = false;
    assert.equal(act(), 0, `${id} at rest`);
    return { p: sim.player, sim, emit: emitting(sim), act, hurt, later: (s) => { for (let i = 0; i < s / DT; i++) step(sim, actors); } };
  };
  const arms = { secondarySlots: 2, secondaries: [{ id: 'swarm', level: 1 }, { id: 'mines', level: 1 }], moduleSlots: 1, modules: [{ id: 'repair', level: 1 }] };

  const gunship = flying('gunship', arms);
  gunship.emit({ type: 'hit', targetId: gunship.p.id, shield: false, pos: new THREE.Vector3(0, 0, -1) });
  gunship.act();
  assert.equal(gunship.act(), 1, 'hit: its plates clamp');
  gunship.later(1);
  assert.equal(gunship.act(), 0);

  const tender = flying('tendership', arms);
  tender.p.modules[0].active = 1;
  assert.equal(tender.act(), 1, 'a module runs: its crane works');
  tender.p.modules[0].active = 0;
  assert.equal(tender.act(), 0);

  const nightjar = flying('nightjar', arms);
  nightjar.p.cloaked = true;
  assert.equal(nightjar.act(), 1, 'dark: its slits are covered');
  nightjar.p.cloaked = false;
  assert.equal(nightjar.act(), 0);

  const mattock = flying('mattock', arms), [swarm, mines] = mattock.p.secondaries;
  swarm.phase = 'painting';
  assert.equal(mattock.act(), 1, 'aiming a secondary: its bays are out');
  swarm.phase = 'idle';
  assert.equal(mattock.act(), 0);
  mines.charges--;
  assert.equal(mattock.act(), 1, 'one gone from its bay');
  mattock.later(1.2);
  assert.equal(mattock.act(), 0);
  mines.charges = 0; // refitted aboard: a weapon newly fitted comes with none
  mattock.emit({ type: 'refit', id: mattock.p.id });
  mattock.act();
  assert.equal(mattock.act(), 0, 'a refit is no shot');

  const shepherd = flying('shepherd', arms), drones = shepherd.sim.pack.drones;
  drones[0].alive = false;
  assert.equal(shepherd.act(), 0, 'one lost opens nothing');
  drones[0].alive = true;
  assert.equal(shepherd.act(), 1, 'one launched: its deck opens');
  shepherd.later(2.5);
  assert.equal(shepherd.act(), 0);
  drones.at(-1).alive = true;
  assert.equal(shepherd.act(), 0, 'the module’s drone leaves its cradle, not the deck');
  shepherd.p.landing = {};
  assert.equal(shepherd.act(), 0, 'aboard a capital');
  shepherd.p.landing = null;
  assert.equal(shepherd.act(), 1, 'launched from its bay, the pack with it');

  const grafter = flying('grafter', arms), { rack } = grafter.sim, { dmg } = grafter.p;
  rack.prey = grafter.sim.spawnEnemy('dart', new THREE.Vector3(0, 0, -60));
  grafter.act();
  assert.equal(grafter.act(), 1, 'its tendril is out: its bow stands open');
  rack.prey = null;
  for (let i = 0; i < 30; i++) grafter.act();
  assert.equal(grafter.act(), 0, 'and shuts once it is back');
  assert.equal(grafter.hurt(), 0, 'whole');
  dmg.hull = dmg.hullMax * 0.3;
  assert.ok(Math.abs(grafter.hurt() - 0.5) < 1e-9, 'half way from where its flesh starts to split');
  gunship.p.dmg.hull = gunship.p.dmg.hullMax * 0.3;
  assert.equal(gunship.hurt(), 0, 'only a Grafter has flesh to split');
});

test('made ready in steps, a rival flight’s ships are all built; asked to hurry, their near versions are left for play', async () => {
  const { matesAt } = await import('./handskit.js');
  const { mateShip } = await import('../src/sim/squadron.js');
  const { kitLoadout } = await import('../src/sim/kits.js');
  const { planShip } = await import('../src/gen/shipplan.js');
  const { createRng } = await import('../src/core/rng.js');
  const { buildSlices, peek, pending, specOf } = await import('../src/render/kitbuild.js');
  while (pending() > 0) buildSlices(50);
  const ready = (seed, hurry) => {
    const sim = arena(), pilots = matesAt('hegemony', 'regular', 4, seed);
    sim.flight = { pilots };
    const steps = createActors(sim, new THREE.Group()).read('high');
    while (!steps.next(hurry).done);
    return pilots.map((pilot) => specOf(planShip(createRng(1), mateShip(pilot), null, kitLoadout(pilot.kit))));
  };
  const flight = ready(3, true);
  assert.ok(flight.length >= 4 && flight.every((spec) => peek(spec, false)), 'one could not be seen');
  assert.ok(pending() > 0, 'nothing left for play');
  while (pending() > 0) buildSlices(0);
  assert.ok(flight.every((spec) => peek(spec, true)));
  ready(4, false);
  assert.equal(pending(), 0);
});

test('a hit on any ship is drawn, a capital’s turrets and a shoal’s needlefins too, which are drawn all as one', async () => {
  const { capitalRaid } = await import('./benchkit.js');
  const { TURRET_ROLE } = await import('../src/render/turrets.js');
  const shoal = arena();
  shoal.spawnGroup('needlefin', new THREE.Vector3(0, 0, -200), 1);
  for (const [sim, role] of [[capitalRaid(), TURRET_ROLE], [shoal, 'needlefin']]) {
    const actors = createActors(sim, new THREE.Group()), emit = emitting(sim);
    sim.drainEvents();
    for (const ship of sim.enemies) emit({ type: 'spawn', ship }); // a raid's own were drained as it was flown
    frame(actors, 0);
    assert.ok(sim.enemies.some((e) => e.role === role && actors.ships.has(e.id)), `no ${role}`);
    for (const e of sim.enemies) emit({ type: 'hit', targetId: e.id, shield: false, pos: e.flight.position.clone(), normal: new THREE.Vector3(0, 1, 0) });
    frame(actors, DT);
  }
});

test('your fire into a Storm Fort from outside makes its bubble ripple; nobody else\'s does', () => {
  const sim = arena({}, {}, 3), scene = new THREE.Group(), actors = createActors(sim, scene), boss = sim.spawnBoss(new THREE.Vector3(0, 0, -500), 'stormfort');
  boss.arrival = 0;
  sim.invincible = true;
  const ripples = () => scene.getObjectByName('stormbubble').material.uniforms.uRipple.value.filter((r) => r.w >= 0).length;
  const shot = (owner) => {
    const top = boss.flight.position.clone().add(new THREE.Vector3(0, 100, 1));
    sim.projectiles.spawn({ pos: top, vel: new THREE.Vector3(0, -600, 0), damage: 5, owner, life: 0.2, radius: 0.6 });
    for (let i = 0; i < 8; i++) { step(sim, actors); frame(actors, sim.time); }
  };
  shot('wing');
  assert.equal(ripples(), 0);
  shot('player');
  assert.equal(ripples(), 1);
});

test('your hit that kills a boss, whichever it is, is drawn though the boss is gone by then, and so are the frames after it', async () => {
  const { BOSS_NAMES, messageFor } = await import('../src/ui/messages.js'), { bossBar } = await import('../src/ui/hud.js');
  for (const role of Object.keys(BOSS_NAMES)) {
    const sim = arena({}, {}, 3), actors = createActors(sim, new THREE.Group());
    sim.swarmWay = 'three';
    const boss = sim.spawnBoss(new THREE.Vector3(0, 0, -500), role);
    boss.arrival = 0;
    sim.invincible = true;
    if (role === 'greatgate') boss.ai.whole = 'done'; // (at its last quarter it takes no more till it has been whole again: its killing blow comes after)
    let late = 0;
    const bodies = boss.split?.bodies ?? [boss]; // a boss in several bodies is hit on them, the last one's death its own
    const frames = (n) => {
      for (let i = 0; i < n; i++) {
        step(sim, actors);
        for (const ev of frame(actors, sim.time)) { // drained and drawn, then said, as the game's loop does
          messageFor(ev, sim);
          if (ev.type === 'hit' && bodies.some((b) => b.id === ev.targetId) && (boss.split || ev.by === 'player') && sim.boss === null) late++; // only a whole boss's hit says whose
        }
        bossBar(sim);
      }
    };
    frames(20); // met, and drawn whole
    assert.equal(sim.boss, boss);
    for (const p of [...boss.parts]) if (!bodies.includes(p)) p.alive = false;
    for (const body of bodies) {
      Object.assign(body.dmg, { shield: 0, hull: 0.01 });
      body.dmg.staying.marks = [];
    }
    for (const body of bodies) for (const way of [[0, 0, 1], [0, 1, 0], [1, 0, 0], [0, -1, 0], [0, 0, -1], [-1, 0, 0]]) { // from close by, whichever side of it is open
      if (!body.alive) break;
      const out = new THREE.Vector3(...way);
      body.dmg.staying.seal = 0; // (a Swarm's last one is sealed as more come in to it)
      sim.projectiles.spawn({ pos: body.flight.position.clone().addScaledVector(out, body.radius + 10), vel: out.multiplyScalar(-900), damage: 1e6, owner: 'player', life: 0.5, radius: 2 });
      frames(30);
    }
    assert.equal(sim.boss, null, `the ${role} stood`);
    assert.ok(late > 0, `the ${role}'s last hit was not yours`);
    frames(200); // its fall, its last light and its wreck
  }
});

test('a jump trap is drawn, its joints on a machine that is no planned ship, from the fall in to its gate and past it', async () => {
  const { trapRun, trapSim } = await import('./snarekit.js');
  for (const side of ['compact', 'hegemony']) {
    const sim = trapSim(trapRun(8, side)), actors = createActors(sim, new THREE.Group()), { snare } = sim;
    sim.invincible = true;
    const frames = (n) => {
      for (let i = 0; i < n; i++) {
        step(sim, actors);
        frame(actors, sim.time);
      }
    };
    frames(30);
    assert.equal(snare.parts.length, 3);
    for (const joint of snare.parts) assert.ok(actors.meshOf(joint), 'a joint not drawn');
    for (const joint of snare.parts) { // each shot off from the open air outside it
      const out = joint.mount.normal.clone().applyQuaternion(snare.flight.quaternion);
      joint.dmg.staying = null; // broken by hand (parthold.js)
      sim.projectiles.spawn({ pos: joint.flight.position.clone().addScaledVector(out, joint.radius + 10), vel: out.multiplyScalar(-900), damage: 1e6, owner: 'player', life: 0.5, radius: 2 });
      frames(30);
      assert.ok(!joint.alive, 'a joint stood');
    }
    assert.ok(sim.gate, 'no gate');
    frames(120);
  }
});

test("between two armies a siege gun's burst, the great moment, has its one ring; a flak tank's, by the dozen, has none; your own side's still do", async () => {
  const { warSim } = await import('./groundwarkit.js');
  const sim = warSim(), root = new THREE.Group(), actors = createActors(sim, root), rings = () => { let n = 0; root.traverse((m) => { if (m.name === 'ring' && m.visible) n++; }); return n; };
  frame(actors, DT);
  const { id } = sim.groundFight.armies[1].driven.list[0]?.ship ?? { id: 9999 }, pos = new THREE.Vector3(0, 500, 0);
  const burst = (kind, by, bomb) => { sim.drainEvents = () => [{ type: 'burst', kind, pos, radius: 20, by, ...(bomb && { bomb }) }]; frame(actors, DT); };
  for (let k = 0; k < 3; k++) burst('flak', id);
  burst('shell', id, true); // (nor has a bomb let go of over it)
  assert.equal(rings(), 0);
  burst('shell', id);
  assert.equal(rings(), 1);
  burst('shell', sim.player.id);
  assert.equal(rings(), 2);
  sim.wing.push({ id: 8888 });
  burst('flak', 8888);
  assert.equal(rings(), 3, "and a squadmate's");
});

test('a missile that hits you goes off small: the camera is a ship\'s length behind it, and a blast as wide as on another ship was all you saw', () => {
  const largest = (targetId) => {
    const sim = arena(), root = new THREE.Group(), actors = createActors(sim, root), at = sim.player.flight.position.clone();
    frame(actors, DT);
    sim.drainEvents = () => [{ type: 'ordnanceHit', targetId, pos: at }];
    frame(actors, DT);
    let size = 0;
    root.traverse((o) => { const a = o.name === 'light' && o.geometry?.getAttribute('aSize'); if (a) for (const x of a.array) size = Math.max(size, x); });
    actors.dispose();
    return size;
  };
  assert.ok(largest(null) > 10 && largest(arena().player.id) < 7, `${largest(null)} ${largest(arena().player.id)}`);
});

test("the rogues' cruiser's acid on you splashes five times a second at most, its shield flash with it; every other hit as before", () => {
  const sim = arena(), actors = createActors(sim, new THREE.Group()), emit = emitting(sim), fx = actors.effects, calls = [];
  for (const name of ['sparks', 'hullHit', 'shieldFlash', 'acidSplash']) {
    const real = fx[name];
    fx[name] = (...args) => { calls.push(name); return real(...args); };
  }
  frame(actors, 0);
  const count = (name) => calls.filter((c) => c === name).length;
  const hit = (more) => emit({ type: 'hit', targetId: sim.player.id, pos: sim.player.flight.position.clone(), effect: null, cls: sim.player.class, ...more });
  const stream = (more) => {
    calls.length = 0;
    for (let i = 0; i < 60; i++) { // a second of it, a hit every third step
      step(sim, actors);
      if (i % 3 === 0) hit(more);
      frame(actors, sim.time);
    }
  };
  const once = (more) => { calls.length = 0; hit(more); frame(actors, sim.time); return calls; };
  for (const [more, flashes] of [[{ shield: true }, true], [{ shield: false }, false], [{ shield: false, plate: true }, false]]) {
    stream({ shot: 'rogueacid', ...more });
    assert.ok(count('acidSplash') >= 4 && count('acidSplash') <= 5, `${count('acidSplash')} splashes`);
    assert.equal(count('shieldFlash'), flashes ? count('acidSplash') : 0);
    assert.equal(count('sparks') + count('hullHit'), 0, 'no pale sparks, no orange');
  }
  for (const shot of ['bolt', 'spray', undefined]) {
    assert.deepEqual(once({ shot, shield: true }), ['shieldFlash', 'sparks']);
    assert.deepEqual(once({ shot, shield: false }), ['hullHit']);
    assert.deepEqual(once({ shot, shield: false, plate: true }), ['sparks']);
  }
  assert.deepEqual(once({ shot: 'rogueacid', shield: false, targetId: -1 }), ['hullHit'], 'on another, as any');
});

/** Sims with a host whose parts harden (sim/parthold.js), at sector `n`, and its parts: the prison barge, the rogues' cruiser, a great walker. */
const HARD_HOSTS = {
  async barge(n) {
    const sim = arena();
    sim.sector = n;
    const boss = sim.spawnBoss(new THREE.Vector3(0, 0, -900), 'barge');
    boss.arrival = 0;
    return { sim, parts: boss.parts.filter((p) => p.role in SIZES) };
  },
  async 'rogue cruiser'(n) {
    const { createSim } = await import('../src/sim/world.js');
    const sim = createSim({ seed: 3, sector: { number: n, curve: n, boss: null, stage: 'space', planet: false, hull: null, score: 0, slot: 0 }, environment: 'belt' });
    sim.callRogueCruiser(n);
    return { sim, parts: [sim.waveCruiser, ...sim.waveCruiser.parts].filter((p) => p.role in SIZES) }; // (its own hull: no ship of actors.js's)
  },
  async walker(n) {
    const { createSim } = await import('../src/sim/world.js');
    const sim = createSim({ seed: 1, sector: { number: n, curve: n, boss: null, stage: 'surface', planet: true, hull: null, score: 0, slot: 0 }, surface: { biome: 'desert', walker: 'keep', airfield: false } }), { walker: w } = sim;
    return { sim, parts: [w.core, ...w.knees, ...w.guns.filter(Boolean)] };
  },
};
for (const [name, host] of Object.entries(HARD_HOSTS)) test(`the ${name}'s parts, hit, glow as they harden, each by its own hardness; at sector 3 never`, async () => {
  for (const n of [3, 8]) {
    const { sim, parts } = await host(n), actors = createActors(sim, new THREE.Group()), emit = emitting(sim), glows = [];
    actors.effects.hullHit = (p, effect, heat) => glows.push(heat);
    frame(actors, 0);
    const hit = (part) => {
      glows.length = 0;
      emit({ type: 'hit', targetId: part.id, pos: part.flight.position.clone(), shield: false, effect: null, cls: part.class });
      frame(actors, sim.time);
      return glows[0];
    };
    assert.ok(parts.length > 0);
    for (const part of parts) {
      assert.ok(part === sim.waveCruiser || actors.meshOf(part), part.role);
      assert.equal(hit(part), 0, `${part.role}: soft`);
      const s = part.dmg.staying;
      assert.equal(s !== null, n === 8, part.role);
      if (!s) continue;
      s.heat = s.knee * s.full;
      const some = hit(part);
      s.heat *= 8;
      assert.ok(some > 0 && hit(part) > some, part.role);
      s.heat = 0;
    }
    actors.dispose();
  }
});
