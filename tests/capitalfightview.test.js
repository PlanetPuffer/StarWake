// How two capitals fighting are drawn (see src/render/capitalfight.js and src/render/capital.js): each in its own
// colours; a broadside as a few glowing shells crossing between them; an exposed core glowing; the break-up's sections
// drawn from their own solids, scorched, where the sim has them, and gone when they go; the broken capital's own mesh
// gone with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Quaternion, Vector3 } from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, buildSectionMesh, createCapitals } from '../src/render/capital.js';
import { CORE_GLOW, createCapitalFight, fireSpots } from '../src/render/capitalfight.js';
import { MAX_LANES } from '../src/render/lanes.js';
import { LANE_TIME } from '../src/sim/broadside.js';
import { hullOf, shipHit } from '../src/sim/boss.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { BREAKUP_TIME, BROADSIDE_DAMAGE } from '../src/sim/capitalfight.js';
import { makeSolid, solidGap } from '../src/sim/solids.js';
import { DT, arena, controls, run } from './simkit.js';

/** Effects that only count what they are asked for. */
function stubEffects() {
  const calls = {};
  return new Proxy({ calls, room: () => true }, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => { (calls[key] ??= []).push(args); return 0; };
    },
  });
}

/** Every vertex colour of `mesh`'s first mesh, as hex. */
function colorsOf(object) {
  const out = new Set(), c = new THREE.Color();
  let mesh = null;
  object.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
  const a = mesh.geometry.attributes.color;
  for (let i = 0; i < a.count; i++) out.add(c.fromBufferAttribute(a, i).getHex());
  return out;
}

const hexOf = (h) => new THREE.Color(h).getHex();

test('each capital is drawn in its own colours: the Meridian ivory and azure, the Bastion iron grey and orange', () => {
  const meridian = colorsOf(buildCapitalMesh(MERIDIAN, 'low')), bastion = colorsOf(buildCapitalMesh(BASTION, 'low'));
  const azure = (set) => [...set].some((hex) => { const { h, s } = new THREE.Color(hex).getHSL({}), want = new THREE.Color(MERIDIAN.colors.stripe).getHSL({}); return s > 0.4 && Math.abs(h - want.h) < 0.02; }); // its bands, shaded
  assert.ok(meridian.has(hexOf(MERIDIAN.colors.hull)) && azure(meridian));
  assert.ok(bastion.has(hexOf(BASTION.colors.hull)) && bastion.has(hexOf(BASTION.colors.stripe)));
  assert.ok(!bastion.has(hexOf(MERIDIAN.colors.hull)) && !bastion.has(hexOf(MERIDIAN.colors.stripe)), "none of the Compact's ivory or azure");
});

test('a section is drawn from its own solids, as big as it collides, scorched', () => {
  const solids = MERIDIAN.solids.filter((s) => s.piece === 'shell3');
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  const mesh = buildSectionMesh(solids, MERIDIAN.colors, material, 'low');
  assert.equal(mesh.material, material);
  const box = new THREE.Box3().setFromObject(mesh), all = hullOf({ solids }), bare = hullOf({ solids: solids.filter((s) => s.part !== 'collar') }); // with its small guns' feet, and without
  for (const k of ['x', 'y', 'z']) for (const [end, out] of [['min', -1], ['max', 1]]) assert.ok(out * (box[end][k] - all[end][k]) < 6 && out * (bare[end][k] - box[end][k]) < 6, `drawn as it collides: its ${end} ${k} at ${box[end][k].toFixed(1)}`); // as near as the ship's is (capitalview)
  const hull0 = new THREE.Color(MERIDIAN.colors.hull);
  for (const hex of colorsOf(mesh)) assert.ok(new THREE.Color(hex).getHSL({}).l < hull0.getHSL({}).l * 0.7, 'darkened by fire');
});

/** A sim with a Meridian and a Bastion fighting, the Meridian on its last broadside's worth of hull, and a view of both. */
function fightView() {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-550, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: BROADSIDE_DAMAGE / 7000 });
  sim.warpCapital(new Vector3(550, 0, -900), new Quaternion(), 'bastion', { hull: 1 });
  const root = new THREE.Group(), effects = stubEffects();
  const capitals = createCapitals(sim, root, effects), fight = createCapitalFight(sim, root, effects);
  let time = 0;
  const frame = (seconds) => {
    const events = run(sim, seconds, () => controls(sim));
    capitals.sync(1, 'low', (time += seconds));
    for (const ev of events) { capitals.handle(ev); fight.handle(ev); }
    fight.sync(seconds, 'low');
    return events;
  };
  return { sim, a, root, effects, capitals, fight, frame };
}

const named = (root, name) => root.children.filter((o) => o.name === name);

test("an exposed core's glow is bigger than the hub it sits in, so it shows past the hull on every side", () => {
  const host = { hull: hullOf(MERIDIAN), flight: { position: new Vector3(), quaternion: new Quaternion() } };
  const core = new Vector3(...MERIDIAN.core);
  for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) {
    const way = new Vector3(...dir), out = core.clone().addScaledVector(way, 220), glow = Math.abs(way.dot(new Vector3(...MERIDIAN.coreGlow)));
    const t = shipHit(host, out, core, 0, 1);
    const surface = out.distanceTo(core) * (1 - t);
    assert.ok(glow > surface + 5, `the glow (${glow}) reaches past the hull ${surface.toFixed(0)} out along ${dir}`);
  }
  const bastion = { hull: hullOf(BASTION), flight: host.flight }, forge = new Vector3(...BASTION.core);
  const above = forge.clone().add(new Vector3(0, 200, 0)), surface = above.distanceTo(forge) * (1 - shipHit(bastion, above, forge, 0, 1));
  assert.ok(CORE_GLOW > surface + 5, `the Bastion's forge glows up out of its canyon past the hull ${surface.toFixed(0)} above it`);
});

test('a broadside is a few shells crossing between them, a flash at each gun and a blast where each lands', () => {
  const { root, effects, fight, frame } = fightView();
  frame(CAPITAL_ARRIVAL);
  frame(0.3); // both lay their lanes as this starts
  assert.ok(fight.lanesLit >= 8 && fight.lanesLit <= MAX_LANES, `${fight.lanesLit} lanes lit`);
  assert.ok(named(root, 'lanes').length === 1, 'in one draw');
  assert.equal(fight.shellsInFlight, 0, 'no shell yet');
  frame(LANE_TIME);
  assert.ok(fight.shellsInFlight > 0 && fight.shellsInFlight <= MAX_LANES, `${fight.shellsInFlight} shells drawn`);
  assert.ok(named(root, 'shells').length === 1, 'in one draw');
  for (let i = 0; i < 40; i++) frame(0.1);
  assert.equal(fight.shellsInFlight, 0, 'all landed');
  assert.equal(fight.lanesLit, 0, 'their lanes dark');
  assert.ok(effects.calls.pop.length >= 8, 'a flash at each gun of both broadsides');
  assert.ok(effects.calls.explosion.length >= 8, 'a blast where each shell landed');
});

test('an exposed core glows; once broken up the capital\'s mesh gives way to its sections, which go when the sim\'s do', () => {
  const { sim, a, root, fight, frame } = fightView();
  frame(CAPITAL_ARRIVAL + LANE_TIME + 3);
  assert.ok(a.core);
  assert.equal(fight.coresGlowing, 1);
  frame(2);
  assert.ok(fight.podsOut > 0, 'its escape pods away');
  const before = root.children.filter((o) => o.name === 'capital').length;
  assert.equal(before, 2);
  a.fall.finish();
  frame(BREAKUP_TIME + 0.5);
  assert.equal(root.children.filter((o) => o.name === 'capital').length, 1, 'the broken capital\'s mesh is gone');
  assert.equal(fight.coresGlowing, 0);
  assert.ok(fight.podsOut > 0, 'its escape pods fly on');
  const sections = named(root, 'section');
  assert.equal(sections.length, sim.capitalWrecks.length);
  const s = sim.capitalWrecks[0], mesh = sections.find((m) => m.userData.id === s.id);
  frame(1);
  assert.ok(mesh.position.distanceTo(s.flight.position) < 1e-6 && mesh.quaternion.angleTo(s.flight.quaternion) < 1e-6, 'where the sim has it');
  frame(45);
  assert.equal(sim.capitalWrecks.length, 0);
  assert.equal(named(root, 'section').length, 0, 'gone with the sim\'s');
  assert.equal(fight.podsOut, 0);
  fight.dispose();
  assert.equal(root.children.length, root.children.filter((o) => o.name === 'capital').length, 'nothing of the fight left');
});

test('a broken capital burns on its faces, not inside it', () => {
  for (const plan of [MERIDIAN, BASTION]) for (const spec of plan.solids) {
    const solid = makeSolid(spec);
    for (const p of fireSpots([spec])) assert.ok(Math.abs(solidGap(solid, p)) < 0.01, `${plan.name}'s ${spec.part}: a fire ${solidGap(solid, p).toFixed(1)} off its face`);
  }
});
