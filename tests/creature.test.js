// The creatures drawn as animals (src/render/creature.js): within their radius, one mesh, stages apart, and alive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { pickPalette } from '../src/gen/palettes.js';
import { BROOD_PALETTE } from '../src/sim/broodwing.js';

// Any canvas call the hull textures make, doing nothing.
const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (() => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { BROOD_CREATURES, creatureGeometry, warmCreatures } = await import('../src/render/creature.js');
const { buildShipMesh, rimSwatches } = await import('../src/render/ships.js');
const { liveCreature } = await import('../src/render/actors.js');

const STAGES = ['hatchling', 'grown', 'elder'];
const plan = (kind) => planShip(createRng(5), kind, 4);
const meshesOf = (o) => { const out = []; o.traverse((m) => m.isMesh && out.push(m)); return out; };

test('every kind at every stage reaches its radius and no further, and the stages differ', () => {
  for (const kind of BROOD_CREATURES) {
    const counts = STAGES.map((stage) => {
      const g = creatureGeometry(plan(kind), BROOD_PALETTE, { stage, own: true }), p = g.attributes.position;
      let far = 0;
      for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
      assert.ok(Math.abs(far - 1) < 1e-4, `${kind} ${stage}: reaches ${far}`);
      for (const name of ['position', 'normal', 'color']) assert.ok(g.attributes[name].array.every(Number.isFinite), `${kind} ${name}`);
      return p.count;
    });
    assert.ok(counts[2] > counts[1], `${kind}: an elder has no more to it than a grown one`);
  }
});

test('a creature is one mesh scaled to its radius, sharing its geometry with its like and never freeing it', () => {
  for (const [kind, own] of [...BROOD_CREATURES.map((k) => [k, true]), ...['skimmer', 'veilwing', 'leech', 'rider', 'barbshell', 'jelly', 'leviathan'].map((k) => [k, false])]) {
    const p = plan(kind), palette = pickPalette(createRng(3), 'creature', kind);
    const a = buildShipMesh(p, palette, { own }), b = buildShipMesh(p, palette, { own });
    const [mesh, ...more] = meshesOf(a).filter((m) => m.material.name === 'creature');
    assert.equal(more.length, 0);
    assert.equal(meshesOf(a).length, 1, `${kind}: parts drawn besides`);
    assert.equal(mesh.scale.x, p.radius);
    assert.equal(mesh.geometry, meshesOf(b)[0].geometry, 'built twice');
    let freed = 0;
    mesh.geometry.addEventListener('dispose', () => freed++);
    a.userData.dispose();
    assert.equal(freed, 0, 'a ship freed the shared geometry');
    b.userData.dispose();
  }
});

test('a creature moves by the sim clock: it beats, flinches when hurt, swallows when fed, and holds still paused', () => {
  const mesh = buildShipMesh(plan('skimmer'), BROOD_PALETTE, { own: true, stage: 'grown' });
  const { uGait, uLife } = meshesOf(mesh)[0].material.userData.creature;
  const ship = { plan: plan('skimmer'), dmg: { hull: 100 }, flight: { velocity: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  const entry = { ship, mesh, prevQuat: new THREE.Quaternion() };
  liveCreature(entry, 1, 1 / 60, 7);
  const still = uGait.value.x;
  liveCreature(entry, 1, 1 / 60, 7);
  assert.equal(uGait.value.x, still, 'it beat while the sim stood still');
  liveCreature(entry, 1.1, 1 / 60, 7);
  const slow = (uGait.value.x - still + Math.PI * 2) % (Math.PI * 2);
  assert.ok(slow > 0);
  ship.flight.velocity.set(0, 0, -140);
  const from = uGait.value.x;
  ship.dmg.hull = 60;
  entry.life.gulp = 0;
  liveCreature(entry, 1.2, 1 / 60, 7);
  assert.ok((uGait.value.x - from + Math.PI * 2) % (Math.PI * 2) > slow * 2, 'no faster under thrust');
  assert.equal(uLife.value.y, 1, 'no flinch');
  assert.ok(uLife.value.z > 0, 'no swallow');
  liveCreature(entry, 3, 1 / 60, 7);
  liveCreature(entry, 3.1, 1 / 60, 7);
  assert.equal(uLife.value.y, 0);
  assert.equal(uLife.value.z, -1, 'still swallowing');
  liveCreature(entry, 3.2, 1 / 60, 7, 1);
  assert.ok(uLife.value.z >= 0, 'no swallow for a kill of its own');
});

test("the swatches hold the creatures' program, so no first creature compiles mid-fight", () => {
  const hides = meshesOf(rimSwatches().object).map((m) => m.material).filter((m) => m.customProgramCacheKey() === 'creature');
  assert.deepEqual(hides.map((m) => m.transparent), [false, true], 'solid, and veiled');
  for (const m of hides) assert.ok(m.forceSinglePass, 'a veiled creature is drawn twice');
});

test('no wild creature builds its geometry as it arrives: all are built with the sector', () => {
  const built = new Set(warmCreatures());
  for (const kind of ['skimmer', 'veilwing', 'needlefin', 'jelly', 'leech', 'rider', 'barbshell', 'leviathan', 'coil', 'node']) {
    for (let seed = 1; seed <= 60; seed++) {
      const g = creatureGeometry(planShip(createRng(seed), kind, 4), pickPalette(createRng(seed), 'creature', kind));
      assert.ok(built.has(g), `${kind} ${seed}`);
    }
  }
});

test('a mimic is an animal only as your own: a wild one is its rock still', () => {
  const wild = buildShipMesh(plan('mimic'), pickPalette(createRng(3), 'creature', 'mimic'));
  assert.ok(!meshesOf(wild).some((m) => m.material.name === 'creature'));
});

const WILD = { leech: 3684, rider: 3092, barbshell: 5104, jelly: 5204, leviathan: 7162, coil: 1416, node: 1120 }; // the triangles each was approved at

test('a wild leech, rider, barbshell, jelly and leviathan are each one skin, near what they were approved at, fitting the radius they are hit at', () => {
  for (const [kind, tris] of Object.entries(WILD)) {
    const p = plan(kind);
    const ship = buildShipMesh(p, pickPalette(createRng(3), 'creature', kind)), [mesh, ...more] = meshesOf(ship);
    assert.equal(more.length, 0, `${kind}: parts drawn besides`);
    const { geometry } = mesh, at = geometry.attributes.position;
    assert.ok(Math.abs(geometry.index.count / 3 - tris) < 0.05 * tris, `${kind}: ${geometry.index.count / 3} triangles`);
    let far = 0;
    for (let i = 0; i < at.count; i++) far = Math.max(far, Math.hypot(at.getX(i), at.getY(i), at.getZ(i)));
    assert.ok(far > 0.9 && far < 1.3, `${kind} reaches ${far}`); // what is past 1 the shader draws in to it
  }
});

test('its tell shows: a jaw or valve swings, a bell swells, its lights rise; far off they rise too, and its edge with them', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const kind of Object.keys(WILD)) {
    const p = plan(kind), wears = kind === 'coil' || kind === 'node' ? 'leviathan' : kind; // a boss's parts wear its colours
    const ship = buildShipMesh(p, pickPalette(createRng(3), 'creature', wears)), { creature, rim } = meshesOf(ship)[0].material.userData, ud = ship.userData;
    ud.setGlow(0);
    const rest = creature.uShine.value.y;
    ud.setGlow(1);
    assert.ok(kind === 'coil' ? creature.uShine.value.y === rest : creature.uShine.value.y > 1.3 * rest, kind);
    const look = (away) => { camera.position.set(0, 0, away); ud.lod(camera); ud.setGlow(0); return [creature.uShine.value.y, rim.value.r + rim.value.g + rim.value.b]; };
    const [near, edge] = look(40), [far, stood] = look(400);
    assert.ok(far > 1.5 * near && stood > 3 * edge, `${kind}: ${near} to ${far}, ${edge} to ${stood}`);
    ud.setLid(0.3);
    ud.setSwell(0.4);
    ud.setLife(1, 1, 1, 0, -1);
    assert.deepEqual([creature.uShape.value.y, creature.uShape.value.w], [0.6, 0.4], `${kind}: its life undoes its tell`);
  }
  const hinges = (kind) => new Set(creatureGeometry(plan(kind), pickPalette(createRng(3), 'creature', kind)).attributes.aShell.array);
  assert.deepEqual([...hinges('leviathan')].sort(), [-1, 0]);
  assert.deepEqual([...hinges('barbshell')].sort(), [0, 1]);
});

test("the leviathan's skin blanches as it hardens and seals, and it is lit no differently until then", () => {
  const ship = buildShipMesh(plan('leviathan'), pickPalette(createRng(3), 'creature', 'leviathan')), [{ material }] = meshesOf(ship);
  const lib = THREE.ShaderLib.standard, shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms.uBrace.value.toArray(), [0, 0, 0]);
  ship.userData.setBrace(1, true);
  assert.ok(shader.uniforms.uBrace.value.g > 1);
  assert.match(shader.fragmentShader, /mix\( diffuseColor/);
});

test('your mimic lies shut, then opens as it springs', () => {
  const mesh = buildShipMesh(plan('mimic'), BROOD_PALETTE, { own: true, stage: 'grown' });
  const { uShape } = meshesOf(mesh)[0].material.userData.creature;
  const ship = { plan: plan('mimic'), dmg: { hull: 100 }, brood: { shut: true }, flight: { velocity: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  const entry = { ship, mesh, prevQuat: new THREE.Quaternion() };
  liveCreature(entry, 1, 1 / 60, 7);
  assert.equal(uShape.value.y, 0);
  ship.brood.shut = false;
  liveCreature(entry, 1.1, 1 / 60, 7);
  assert.ok(uShape.value.y > 0 && uShape.value.y < 1, 'it snapped open');
  liveCreature(entry, 3, 1 / 60, 7);
  assert.equal(uShape.value.y, 1);
});
