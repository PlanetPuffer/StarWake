// The common enemy fighters as the game draws them (docs/superpowers/specs/2026-12-23-enemy-looks-design.md): their
// budgets and spheres, their guns and turrets where the sim fires, their paint and what they are found by far off,
// what their moving parts tell, and their building in the jump.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { anyState, carried } from './kitpose.js';
import { DT, arena } from './simkit.js';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { RAIDER_SIDES, planSideShip } from '../src/gen/sidekits.js';
import { pickSidePalette } from '../src/gen/sidepaints.js';
import { overgrow } from '../src/gen/fusion.js';
import { wornPalette } from '../src/gen/palettes.js';
import { RAIDER_ROLES } from '../src/gen/shipkit/raiders.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { barrel, createPivots } from '../src/sim/pivots.js';
import { ROGUE_RINGS } from '../src/sim/sides.js';
import { createActors } from '../src/render/actors.js';
import { buildShipMesh } from '../src/render/ships.js';
import { get, isKitPlan, kitScale, peek, pending, raiderSpec, specOf } from '../src/render/kitbuild.js';
import { raiderLook, raiderPaints } from '../src/render/raiderlook.js';
import { raidersAhead } from '../src/render/raidersahead.js';
import { raiderTell } from '../src/render/raidertells.js';
import { ROLE_STATS } from '../src/sim/ai.js';

stubCanvas();
const drawn = [];
/** buildShipMesh's, let go once the test is over: a ship that is drawn keeps its geometry from being freed. */
const shipOf = (...args) => { drawn.push(buildShipMesh(...args)); return drawn.at(-1); };
afterEach(() => { for (const mesh of drawn.splice(0)) mesh.userData.dispose(); });
const LAYOUTS = (role) => (role === 'gunboat' ? [false, true] : [false]);
const every = function* () { for (const role of RAIDER_ROLES) for (const side of RAIDER_SIDES) for (const abreast of LAYOUTS(role)) yield { role, side, abreast, name: `${role} ${side}${abreast ? ' abreast' : ''}` }; };
const planOf = (role, side, seed = 3, bounty = 1) => (role === 'dropship' ? planShip(createRng(seed), role) : planSideShip(createRng(seed), role, side, { bounty }));
const triangles = (b) => b.geometry.attributes.position.count / 3 + b.flames.index.count / 3;
const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

// The design's triangles for each (its "Cost" table), the dearest builder's, and a twentieth more.
const MOST = { dart: [2944, 1052], strafer: [3532, 1580], rammer: [2284, 964], sniper: [1734, 930], minelayer: [3956, 2012], frigate: [4852, 2852], gunboat: [5132, 2476], dropship: [7962, 3540] };

test('each is two draws, inside its triangles, near and far', (t) => {
  for (const { role, side, abreast, name } of every()) {
    const n = [true, false].map((fine) => triangles(get(raiderSpec(role, side, { abreast }), fine)));
    t.diagnostic(`${name}: ${n[0]} near, ${n[1]} far`);
    n.forEach((v, i) => assert.ok(v <= MOST[role][i] * 1.05, `${name}: ${v} triangles, ${MOST[role][i]} drawn up`));
  }
  for (const role of RAIDER_ROLES) {
    let meshes = 0;
    shipOf(planOf(role, 'rogue'), pickSidePalette(createRng(1), 'rogue', role), { builder: 'rogue' }).traverse((o) => { if (o.isMesh || o.isSprite) meshes++; });
    assert.equal(meshes, 2, role);
  }
});

test('the Bloom grows over every one of them: a few lumps, on parts that stand still, and none of them nowhere', () => {
  for (const { role, side, abreast, name } of every()) for (const fine of [true, false]) {
    const bare = get(raiderSpec(role, side, { abreast }), fine), grown = get(raiderSpec(role, side, { abreast, growth: true }), fine);
    const more = triangles(grown) - triangles(bare);
    assert.ok(more > 200 && more <= (fine ? 2100 : 600), `${name}: ${more} more`);
    assert.ok(grown.geometry.attributes.position.array.every(Number.isFinite), name);
  }
});

test('it stays inside its sphere, grown over and all, however its parts stand', () => {
  const rng = createRng(5), v = new THREE.Vector3();
  for (const { role, side, abreast, name } of every()) {
    const built = get(raiderSpec(role, side, { abreast, growth: true }), true), { position, part } = built.geometry.attributes, moves = createMoves(built.parts);
    let reach = 0;
    for (let n = 0; n < 14; n++) {
      const turrets = Array.from({ length: 4 }, () => ({ yaw: rng.range(-3, 3), pitch: rng.range(-0.1, 1.2), kick: rng.range(0, 1), load: 0 }));
      moves.set(n ? { ...anyState(rng, n % 3), kick: rng.range(0, 1), spin: rng.range(0, 9), turrets } : restState());
      for (let i = 0; i < position.count; i++) if (!n || part.getX(i) >= 0) reach = Math.max(reach, carried(moves.uniforms, v.fromBufferAttribute(position, i), part.getX(i)).length());
    }
    assert.ok(reach <= built.geometry.boundingSphere.radius, `${name}: ${reach.toFixed(2)} past ${built.geometry.boundingSphere.radius.toFixed(2)}`);
  }
});

test('its shots are seen at its drawn guns, which stand where the sim fires', () => {
  for (const role of ['dart', 'strafer', 'sniper']) for (const side of RAIDER_SIDES) for (let seed = 0; seed < 4; seed++) {
    const plan = planOf(role, side, seed), mesh = shipOf(plan, pickSidePalette(createRng(1), side, role)), out = new THREE.Vector3();
    for (const [x, y, z] of plan.guns) {
      mesh.userData.muzzle(new THREE.Vector3(x, y, z), out);
      assert.ok(Math.hypot(out.x - x, out.y - y) <= 0.3 * kitScale(plan), `${plan.design} ${seed}: seen at ${out.toArray().map((n) => n.toFixed(2))}, fired at ${[x, y, z].map((n) => n.toFixed(2))}`);
    }
  }
});

test('its turrets point as the sim aims them, on deck and under the belly, and their shots leave by them', () => {
  const rng = createRng(4);
  for (const role of ['gunboat', 'dropship']) for (const side of RAIDER_SIDES) for (let seed = 0; seed < 6; seed++) {
    const plan = planOf(role, side, seed), built = get(specOf(plan, side), true), mesh = shipOf(plan, pickSidePalette(createRng(1), side, role), { builder: side });
    const ship = { plan, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }, pivots: createPivots(plan) }, moves = createMoves(built.parts);
    assert.equal(built.mounts.length, plan.pivots.length, `${role} ${side}`);
    plan.pivots.forEach((spec, k) => {
      const yaw = rng.range(-3, 3), pitch = rng.range(...spec.pitch), state = restState();
      Object.assign(ship.pivots[k], { yaw, pitch });
      Object.assign(state.turrets[k], { yaw, pitch });
      moves.set(state);
      const at = built.parts.findIndex((p) => built.parts[p.on]?.name === `turret${k}`); // its barrels
      assert.ok(at >= 0, `${role} ${side}: no turret${k}`);
      const [from, to] = [0, -1].map((z) => carried(moves.uniforms, new THREE.Vector3(...built.parts[at].at).add(new THREE.Vector3(0, 0, z)), at)), aim = barrel(ship, k, new THREE.Vector3());
      assert.ok(to.sub(from).angleTo(aim) < 1e-3, `${role} ${side} mount ${k}: drawn ${to.toArray().map((n) => n.toFixed(2))}, fires ${aim.toArray().map((n) => n.toFixed(2))}`);
      const local = new THREE.Vector3(...spec.at).addScaledVector(aim, 0.4), seen = mesh.userData.muzzle(local, new THREE.Vector3());
      assert.ok(seen.distanceTo(new THREE.Vector3(...built.mounts[k]).multiplyScalar(kitScale(plan)).addScaledVector(aim, 0.4)) < 1e-6, 'seen as far from the drawn turret as it left the sim’s');
    });
  }
});

test('a rogue wears as many rings as its bounty: one, an elite two, an ace three, one with no bounty none', () => {
  for (const role of RAIDER_ROLES.filter((r) => r !== 'dropship')) for (const rings of [0, ROGUE_RINGS.plain, ROGUE_RINGS.elite, ROGUE_RINGS.ace]) {
    const mesh = shipOf(planOf(role, 'rogue', 3, rings), pickSidePalette(createRng(1), 'rogue', role)), hull = mesh.children[0].children[0].children[0];
    const { part, position } = hull.geometry.attributes, parts = get(raiderSpec(role, 'rogue'), true).parts, seen = new Set(), color = new THREE.Color();
    for (let i = 0; i < position.count; i += 3) { const p = parts[part.getX(i)]; if (/^bounty/.test(p?.name) && hull.userData.paintOf(i / 3, color)) seen.add(p.name); }
    assert.equal(seen.size, rings, `${role} ${rings}`);
  }
});

test('its paint is its builder’s, its lamps its type’s; a dark one is lifted off the black of space', () => {
  for (const role of RAIDER_ROLES) for (const side of RAIDER_SIDES) for (let seed = 0; seed < 6; seed++) {
    const palette = pickSidePalette(createRng(seed), side, role), { paints, dark } = raiderPaints(palette);
    assert.equal(paints.lamp.getHex(), new THREE.Color(palette.glow).getHex());
    assert.equal(dark, side !== 'compact', `${side} ${role}`);
    if (dark) for (const [slot, least] of [['body', 1.05], ['dark', 1.5]]) assert.ok(luminance(paints[slot]) > luminance(new THREE.Color(palette[slot])) * least, `${side} ${role}: its ${slot} no lighter than its paint`);
    assert.equal(shipOf(planOf(role, side), palette, { builder: side }).children[0].children[0].children[0].material.userData.u.uFill.value, dark ? 0.3 : 0.12, 'the share of its paint it gives off');
    if (!dark) assert.deepEqual(paints.accent.toArray(), new THREE.Color(palette.accent).toArray());
  }
});

test('no marking is painted over it: every triangle its own paint', () => {
  for (const { role, side, name } of every()) {
    const palette = pickSidePalette(createRng(1), side, role), hull = shipOf(planOf(role, side), palette, { builder: side }).children[0].children[0].children[0];
    const { slot } = hull.geometry.attributes, u = hull.material.userData.u, color = new THREE.Color();
    assert.deepEqual(u.uBand.value.toArray(), [0, 0, 0, 0], name);
    for (let i = 0; i < slot.count; i += 3) if (hull.userData.paintOf(i / 3, color)) assert.ok(color.equals(u.uPaint.value[slot.getX(i)]), name);
  }
});

test('near, its glow is as its engines burn; far off it stands behind the ship, wider, and its edge and lamps rise', () => {
  const plan = planOf('dart', 'hegemony'), palette = pickSidePalette(createRng(1), 'hegemony', 'dart'), camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000);
  for (const fine of [true, false]) get(specOf(plan), fine);
  const mesh = shipOf(plan, palette, { far: true });
  const at = (away) => {
    camera.position.set(0, 0, away);
    mesh.userData.lod(camera, 1080);
    mesh.userData.setEngines(1);
    const [hull, flame] = mesh.children[0].children.find((o) => o.visible).children;
    return { lamp: hull.material.userData.u.uLamp.value, rim: hull.material.userData.u.uRim.value.r, halo: flame.material.uniforms.uHalo.value, back: flame.material.uniforms.uStand.value.y };
  };
  const near = at(40), far = at(400);
  assert.equal(near.halo, 1);
  assert.equal(Math.abs(near.back), 0);
  assert.ok(far.halo > 2 && far.back < -plan.radius * 0.9 && far.rim > near.rim * 3 && far.lamp > near.lamp * 3, JSON.stringify([near, far]));
  const look = raiderLook(plan, palette);
  assert.ok(look.lamps(1, 1, 0) > look.lamps(0, 1, 0) * 2, 'its tell lights its lamps');
});

/** What `ship` shows after `steps` frames, `each` called before each. */
function told(ship, sim, { since = Infinity, steps = 1, each = () => {} } = {}) {
  const entry = { ship, own: {}, mesh: { userData: { raider: ship.plan.role } } }, out = {}, kick = (age) => (age >= 0 && age < 0.2 ? 1 - age * 5 : 0);
  const seen = [];
  for (let i = 0; i < steps; i++) { each(i); Object.assign(out, { act: 0, spin: 0, kick: 0 }); raiderTell(out, entry, sim, since, DT, kick); sim.time += DT; seen.push({ ...out }); }
  return seen;
}
const flying = (role, ai, more = {}) => ({ plan: planOf(role, 'compact'), ai, pivots: [], flight: { position: new THREE.Vector3(0, 0, 0) }, ...more });

test('what its moving parts tell: each by what the sim says it is about to do', () => {
  const sim = { time: 10 };
  const act = (role, ai, o) => told(flying(role, ai), sim, o).at(-1).act;
  assert.deepEqual([act('dart', { mode: 'attack' }), act('dart', { mode: 'break' })], [1, 0]);
  assert.deepEqual([act('strafer', { mode: 'run' }), act('strafer', { mode: 'orbit' })], [1, 0]);
  assert.deepEqual([act('dart', null, { since: 0.1 }), act('dart', null, { since: 5 })], [1, 0], 'one of your wing, by its shots');
  assert.equal(act('rammer', { charge: 0.4 }), 0.4);
  assert.deepEqual([act('frigate', { timer: 4 }), act('frigate', { timer: 0.6 }), act('frigate', { timer: -2 })], [0, 0.5, 1]);
  const sniper = { mode: 'aim', charge: 0.5, locked: false };
  const shots = told(flying('sniper', sniper), sim, { steps: 4, each: (i) => { if (i === 1) Object.assign(sniper, { locked: true, charge: 1 }); if (i === 2) Object.assign(sniper, { mode: 'move', charge: 0, locked: false, timer: ROLE_STATS.sniper.lance.rest[0] - DT }); } });
  assert.deepEqual(shots.map((s) => s.act), [0.5, 1, 0, 0]);
  assert.ok(shots[1].kick === 0 && shots[2].kick === 1 && shots[3].kick > 0, 'thrown back as it looses');
  for (const [why, timer] of [['stunned', -0.1], ['its sight of you lost', 1]]) {
    const ai = { mode: 'aim', charge: 0.9, locked: true, timer: -0.1 };
    assert.equal(told(flying('sniper', ai), sim, { steps: 3, each: (i) => { if (i === 1) Object.assign(ai, { mode: 'move', charge: 0, locked: false, timer }); } }).at(-1).kick, 0, `${why}, it did not shoot`);
  }
  const layer = { mode: 'lay', gap: 0.9 };
  const mines = told(flying('minelayer', layer), sim, { steps: 200, each: (i) => { layer.gap = i < 120 ? 0.9 - ((i * DT) % 0.9) : 0; layer.mode = i < 120 ? 'lay' : 'run'; } });
  for (let i = 1; i < mines.length; i++) assert.ok(mines[i].spin >= mines[i - 1].spin - 1e-9, `its mines run back at ${i}`);
  assert.ok(mines[119].spin > 2 && mines[119].spin < 3, `${mines[119].spin} mines on`);
  assert.equal(mines.at(-1).act, 0);
});

test('a dropship stands its engines on end and lets down its legs and ramp as it nears the ground, never at once', () => {
  const ship = flying('dropship', null, { landing: { phase: 'down' } }), sim = { time: 0, terrain: { surfaceAt: () => 0 } };
  ship.flight.position.y = 400;
  assert.equal(told(ship, sim, { steps: 60 }).at(-1).act, 0);
  ship.flight.position.y = 40;
  const down = told(ship, sim, { steps: 240 });
  for (let i = 1; i < down.length; i++) assert.ok(Math.abs(down[i].act - down[i - 1].act) < 0.02, 'all at once');
  assert.equal(down.at(-1).act, 1);
  assert.equal(told({ ...ship, landing: null }, sim, { steps: 60 }).at(-1).act, 0, 'in space');
});

test('the raiders a sector brings are built before they come: near and far, a gunboat both ways, by whoever built each', () => {
  const sim = arena(), root = new THREE.Group(), actors = createActors(sim, root);
  sim.waves = [[{ role: 'gunboat', side: 'rogue', count: 2 }, { role: 'dart', host: 'compact', count: 3 }, { role: 'shielder', count: 1 }], [{ role: 'rammer', count: 2 }, { role: 'leech', side: 'bloom', count: 1 }]];
  sim.mission = { attacks: [{ groups: [{ role: 'minelayer', side: 'rogue', count: 1 }] }] };
  sim.raiders = 'hegemony';
  for (let i = 0, read = actors.read('high'); i < 5000 && !read.next().done; i++);
  assert.equal(pending(), 0);
  for (const [name, spec] of Object.entries({
    gunboat: raiderSpec('gunboat', 'rogue'), 'gunboat abreast': raiderSpec('gunboat', 'rogue', { abreast: true }), 'a fusion’s host': raiderSpec('dart', 'compact', { growth: true }),
    'the holder’s': raiderSpec('rammer', 'hegemony'), 'an escort’s attackers': raiderSpec('minelayer', 'rogue'),
  })) for (const fine of [true, false]) assert.ok(peek(spec, fine), `${name}: not built ${fine ? 'near' : 'far'}`);
});

test('a jump out of time builds what is there, and leaves the raiders on their way to be built in play', () => {
  const sim = arena(), actors = createActors(sim, new THREE.Group()), read = actors.read('high');
  sim.waves = [[{ role: 'dropship', side: 'rogue', count: 1 }]]; // no other test here has its far one built
  sim.spawnEnemy('rammer', new THREE.Vector3(0, 0, -90), undefined, 5, { side: 'compact' });
  let steps = 0;
  for (; steps < 5000 && !read.next(true).done; steps++);
  assert.ok(actors.meshOf(sim.enemies[0]).userData.version, 'one that is here can be seen');
  assert.ok(pending() > 0, 'nothing is left for play');
  for (let i = 0; i < 5000 && pending() > 0; i++) actors.draw(DT, new THREE.PerspectiveCamera(), 900);
  assert.equal(pending(), 0);
  actors.dispose();
});

test('a battle’s fleets, a raided capital’s scramble and a boss’s fighters are known from the first step', () => {
  const sim = { waves: [], raiders: 'rogue', ship: { side: 'compact' } }, of = (...events) => raidersAhead(sim, events).map((g) => `${g.host ?? g.side ?? sim.raiders} ${g.role}${g.host ? ' grown' : ''}`);
  assert.deepEqual(of(), ['rogue dart']);
  const battle = of({ type: 'battleOpen' });
  for (const side of ['compact', 'hegemony']) for (const role of ['dart', 'strafer', 'frigate', 'gunboat']) assert.ok(battle.includes(`${side} ${role}`), `${side} ${role}`);
  const raid = of({ type: 'capitalRaid', side: 'hegemony' });
  for (const role of ['strafer', 'dart', 'minelayer', 'sniper']) assert.ok(raid.includes(`hegemony ${role}`), role);
  const ark = of({ type: 'capitalRaid', side: 'bloom' });
  for (const role of ['strafer', 'dart']) assert.ok(ark.includes(`hegemony ${role} grown`), `a fusion ${role}`);
});

test('only what draws it is new: every raider’s plan says who built it, and a creature or a ship of the odd kind is none of these', () => {
  for (const role of RAIDER_ROLES) for (const side of RAIDER_SIDES) assert.ok(isKitPlan(planOf(role, side)));
  for (const role of ['shielder', 'courier', 'scavenger']) assert.equal(isKitPlan(planSideShip(createRng(1), role, 'compact')), false);
  for (const role of ['leech', 'jelly', 'carrier']) assert.equal(isKitPlan(planShip(createRng(1), role)), false);
  const plan = planOf('gunboat', 'compact', 2);
  assert.equal(specOf(overgrow(plan, createRng(1))).growth, true);
  const ally = shipOf(planOf('dart', 'compact'), wornPalette(createRng(1), 'compact', true));
  assert.ok(ally.userData.kit, 'a wing you call flies the same ship, in your colours');
});
