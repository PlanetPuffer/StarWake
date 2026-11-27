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
import { CORE_GLOW, MAX_SHELLS, createCapitalFight } from '../src/render/capitalfight.js';
import { capitalReadout } from '../src/ui/hud.js';
import { hullOf, shipHit } from '../src/sim/boss.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { BREAKUP_TIME, BROADSIDE_DAMAGE, CORE_HP } from '../src/sim/capitalfight.js';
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

test('each capital is drawn in its own colours: the Meridian ivory and azure, the Bastion graphite and bronze', () => {
  const meridian = colorsOf(buildCapitalMesh(MERIDIAN, 'low')), bastion = colorsOf(buildCapitalMesh(BASTION, 'low'));
  assert.ok(meridian.has(hexOf(MERIDIAN.colors.hull)) && meridian.has(hexOf(MERIDIAN.colors.stripe)));
  assert.ok(bastion.has(hexOf(BASTION.colors.hull)) && bastion.has(hexOf(BASTION.colors.stripe)));
  assert.ok(!bastion.has(hexOf(MERIDIAN.colors.hull)) && !bastion.has(hexOf(MERIDIAN.colors.stripe)), "none of the Compact's ivory or azure");
});

test('a section is drawn from its own solids, as big as it collides, scorched', () => {
  const solids = MERIDIAN.solids.filter((s) => s.center[2] > 150);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  const mesh = buildSectionMesh(solids, MERIDIAN.colors, material, 'low');
  assert.equal(mesh.material, material);
  const box = new THREE.Box3().setFromObject(mesh), hull = hullOf({ solids });
  assert.ok(box.min.distanceTo(hull.min) < 1 && box.max.distanceTo(hull.max) < 1, 'drawn as it collides');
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
    const out = core.clone().addScaledVector(new Vector3(...dir), 150); // from inside the middle ring's hole
    const t = shipHit(host, out, core, 0, 1);
    const surface = out.distanceTo(core) * (1 - t);
    assert.ok(CORE_GLOW > surface + 5, `the glow (${CORE_GLOW}) reaches past the hull ${surface.toFixed(0)} out along ${dir}`);
  }
  const bastion = { hull: hullOf(BASTION), flight: host.flight }, forge = new Vector3(...BASTION.core);
  const above = forge.clone().add(new Vector3(0, 200, 0)), surface = above.distanceTo(forge) * (1 - shipHit(bastion, above, forge, 0, 1));
  assert.ok(CORE_GLOW > surface + 5, `the Bastion's forge glows up out of its canyon past the hull ${surface.toFixed(0)} above it`);
});

test('the HUD reads out both hull bars in a line, and an exposed core\'s time left; nothing without bars', () => {
  const sim = arena();
  assert.equal(capitalReadout(sim), null, 'no capitals');
  sim.warpCapital(new Vector3(0, 0, -900), new Quaternion());
  assert.equal(capitalReadout(sim), null, 'a capital without a bar');
  const { sim: fighting, a } = fightView();
  fighting.capitals[1].hullBar.hp = 3500;
  assert.equal(capitalReadout(fighting), 'COMPACT HULL 1% · HEGEMONY HULL 50%');
  run(fighting, CAPITAL_ARRIVAL + 3, () => controls(fighting));
  assert.ok(a.core);
  assert.match(capitalReadout(fighting), /^COMPACT CORE EXPOSED · (1\d|20)s · HEGEMONY HULL (4\d|50)%$/);
  a.finishedBy = 'player';
  assert.match(capitalReadout(fighting), /^COMPACT BREAKING UP · HEGEMONY/);
});

test('a broadside is a few shells crossing between them, a flash at each gun and a blast where each lands', () => {
  const { root, effects, fight, frame } = fightView();
  frame(CAPITAL_ARRIVAL);
  frame(0.3); // both fire as this starts
  assert.ok(fight.shellsInFlight > 0 && fight.shellsInFlight <= MAX_SHELLS, `${fight.shellsInFlight} shells drawn`);
  assert.ok(named(root, 'shells').length === 1, 'in one draw');
  for (let i = 0; i < 40; i++) frame(0.1);
  assert.equal(fight.shellsInFlight, 0, 'all landed');
  assert.ok(effects.calls.pop.length >= 8, 'a flash at each gun of both broadsides');
  assert.ok(effects.calls.explosion.length >= 8, 'a blast where each shell landed');
});

test('an exposed core glows; once broken up the capital\'s mesh gives way to its sections, which go when the sim\'s do', () => {
  const { sim, a, root, fight, frame } = fightView();
  frame(CAPITAL_ARRIVAL + 3);
  assert.ok(a.core);
  assert.equal(fight.coresGlowing, 1);
  const before = root.children.filter((o) => o.name === 'capital').length;
  assert.equal(before, 2);
  sim.projectiles.spawn({ pos: a.flight.position.clone().add(new Vector3(70, 0, 0)), vel: new Vector3(-900, 0, 0), damage: CORE_HP, owner: 'player', life: 1, radius: 0.6 });
  frame(BREAKUP_TIME + 0.5);
  assert.equal(root.children.filter((o) => o.name === 'capital').length, 1, 'the broken capital\'s mesh is gone');
  assert.equal(fight.coresGlowing, 0);
  const sections = named(root, 'section');
  assert.equal(sections.length, sim.capitalWrecks.length);
  const s = sim.capitalWrecks[0], mesh = sections.find((m) => m.userData.id === s.id);
  frame(1);
  assert.ok(mesh.position.distanceTo(s.flight.position) < 1e-6 && mesh.quaternion.angleTo(s.flight.quaternion) < 1e-6, 'where the sim has it');
  frame(45);
  assert.equal(sim.capitalWrecks.length, 0);
  assert.equal(named(root, 'section').length, 0, 'gone with the sim\'s');
  fight.dispose();
  assert.equal(root.children.length, root.children.filter((o) => o.name === 'capital').length, 'nothing of the fight left');
});
