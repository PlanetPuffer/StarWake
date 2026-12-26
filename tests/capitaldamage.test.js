// A capital ship's damage and death as they are drawn (see src/render/breach.js, src/render/pods.js and the living
// capitals design, PR 3): which breaches burn and where their crews stand, the escape pods and their way out, and that
// it is show only, within its budget and allocates nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { hullGap, hullOf } from '../src/sim/boss.js';
import { settle } from '../src/sim/capitalraid.js';
import { buildCapitalMesh, createCapitals } from '../src/render/capital.js';
import { MERIDIAN_DETAIL } from '../src/render/talonship.js';
import { createLife, lifeUniforms } from '../src/render/capitallife.js';
import { BURNING, BURN_OUT, CATCH, CREW, CREW_AFTER, CREW_FROM, CREW_IN, DAMPED, SLOTS, createBreaches } from '../src/render/breach.js';
import { CRIPPLED_PODS, MAX_PODS, POD_LIFE, createPods, hatches, podWay } from '../src/render/pods.js';
import { fell, partsOf, raidSector, withParts } from './capitalkit.js';
import { DT, controls, run } from './simkit.js';

const PLANS = [MERIDIAN, BASTION];

/** A ship of `design` with its parts and its breaches, stepped a tenth of a second at a time by `at(seconds)`. */
function breached(design = 'meridian') {
  const { sim, cap } = withParts(5, design), uniforms = lifeUniforms(cap.plan, cap.hull), breaches = createBreaches(cap, uniforms);
  let time = 0;
  const pass = (seconds, crews = true) => { for (let k = 0; k < Math.round(seconds * 10); k++) breaches.step(time += 0.1, 0.1, crews); };
  const lit = () => breaches.slots.filter((s) => s.on).map((s) => cap.parts[s.part]);
  pass(0.1);
  return { sim, cap, uniforms, breaches, pass, lit };
}

test('a part broken leaves a breach burning where it was; whole, a ship has none', () => {
  for (const design of ['meridian', 'bastion']) {
    const { cap, uniforms, pass, lit } = breached(design);
    assert.equal(uniforms.uBurning.value, 0);
    const part = partsOf(cap, 'firenode')[0];
    part.alive = false;
    pass(CATCH + 0.1);
    assert.deepEqual(lit(), [part]);
    assert.equal(uniforms.uBurning.value, 1);
    const at = uniforms.uBreach.value.find((b) => b.w > 0);
    assert.equal(at.w, 1);
    assert.ok(new THREE.Vector3(at.x, at.y, at.z).distanceTo(part.mount.offset) < 1e-6);
  }
});

test('the last five parts to break burn, the oldest burning out as the sixth catches', () => {
  const { cap, uniforms, pass, lit } = breached(), guns = partsOf(cap, 'pdturret');
  for (let i = 0; i < BURNING + 1; i++) {
    guns[i].alive = false;
    pass(1);
  }
  assert.deepEqual(new Set(lit()), new Set(guns.slice(1, BURNING + 1)));
  assert.ok(uniforms.uBreach.value.filter((b) => b.w > 0).length === SLOTS, 'the first is still going out');
  pass(BURN_OUT);
  assert.equal(uniforms.uBurning.value, BURNING);
});

test('a finisher\'s own parts, pinned on once the ship is crippled, open no breach', () => {
  for (const holder of ['compact', 'hegemony']) {
    const sim = raidSector(3, 8, holder), root = new THREE.Group(), view = createCapitals(sim, root, { arrivalStreak: () => 0, arrivalFlash() {} });
    let time = 0;
    const frame = (events) => { for (const ev of events) view.handle(ev); view.sync(1, 'high', time += DT); };
    frame(run(sim, 8, () => controls(sim)));
    const cap = sim.capitals[0], had = cap.parts.length;
    for (let s = 0; s < 3; s++) frame(fell(sim, cap, s));
    for (let i = 0; i < 600 && !sim.finisher; i++) frame(run(sim, DT, () => controls(sim)));
    assert.ok(cap.parts.length > had, 'its couplings or its forge');
    for (let i = 0; i < 180; i++) frame(run(sim, DT, () => controls(sim))); // what burnt out has gone
    const { uBreach } = root.getObjectByName('hull').material.userData.uniforms, slots = () => JSON.stringify(uBreach.value.map((b) => b.toArray()));
    const before = slots();
    for (const p of cap.parts.slice(had)) p.alive = false;
    for (let i = 0; i < 5; i++) { view.sync(1, 'high', time += DT); assert.equal(slots(), before, holder); }
    view.dispose();
  }
});

test('a whole section broken at once leaves five burning, never more', () => {
  const { cap, uniforms, pass, lit } = breached('bastion');
  for (const p of cap.parts) p.alive = false;
  pass(0.1);
  assert.equal(lit().length, BURNING);
  pass(4);
  assert.equal(uniforms.uBurning.value, BURNING);
});

test('a fallen section keeps a fire while others break elsewhere', () => {
  const { cap, pass, lit } = breached('bastion');
  for (const p of cap.parts) if (p.mount.section === 0 && ['terracegun', 'firenode', 'bay'].includes(p.role)) p.alive = false;
  settle(cap);
  assert.ok(cap.fallen.has(0));
  pass(3);
  for (const p of cap.parts.filter((q) => q.alive && q.mount.section !== 0).slice(0, 9)) {
    p.alive = false;
    pass(3);
    assert.ok(lit().some((q) => q.mount.section === 0), 'the dead section still burns');
    assert.ok(lit().includes(p), 'and the part just broken');
  }
});

test('a part repaired is put out', () => {
  const { cap, uniforms, pass, lit } = breached(), part = partsOf(cap, 'pdturret')[0];
  part.alive = false;
  pass(2);
  part.alive = true;
  pass(BURN_OUT + 0.2);
  assert.deepEqual(lit(), []);
  assert.equal(uniforms.uBurning.value, 0);
});

test('a part under repair: its fire damped, its crew out at once though the ship is crippled; done, it is put out; broken again, it burns', () => {
  const { cap, uniforms, breaches, pass, lit } = breached(), [part, ...others] = [...partsOf(cap, 'firenode').slice(0, 1), ...partsOf(cap, 'pdturret')];
  part.alive = false;
  pass(CATCH + 0.1);
  for (const p of others.slice(0, BURNING)) { // newer fires have its slot by now
    p.alive = false;
    pass(0.2);
  }
  assert.ok(!lit().includes(part));
  Object.assign(part, { alive: true, mending: true });
  pass(BURN_OUT, false);
  const slot = breaches.slots.findIndex((s) => s.on && cap.parts[s.part] === part), crew = uniforms.uCrew.value.slice(slot * CREW, (slot + 1) * CREW);
  assert.ok(slot >= 0, 'its fire is back');
  assert.ok(Math.abs(uniforms.uBreach.value[slot].w - DAMPED) < 1e-9);
  assert.ok(crew.every((c) => c.w === 1));
  part.alive = false;
  pass(CATCH + 0.1);
  assert.equal(uniforms.uBreach.value[slot].w, 1);
  part.alive = true;
  pass(0.2);
  part.mending = false;
  pass(BURN_OUT + 0.2);
  assert.ok(!lit().includes(part));
});

test('a crew comes out to each breach but a bay\'s, stands on the hull, and leaves a crippled ship', () => {
  for (const design of ['meridian', 'bastion']) {
    for (const role of ['firenode', 'pdturret', 'emitter', 'terracegun', 'bay']) {
      const { cap, uniforms, breaches, pass } = breached(design), part = partsOf(cap, role)[0];
      if (!part) continue;
      part.alive = false;
      pass(CREW_AFTER - 0.5);
      const slot = breaches.slots.findIndex((s) => s.on), crew = uniforms.uCrew.value.slice(slot * CREW, (slot + 1) * CREW);
      assert.ok(crew.every((c) => c.w === 0), 'not yet');
      pass(CREW_IN + 1);
      const out = crew.filter((c) => c.w === 1);
      assert.equal(out.length, role === 'bay' ? 0 : CREW, `${design} ${role}: ${out.length} came`);
      const still = { hull: cap.hull, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
      for (const c of out) assert.ok(Math.abs(hullGap(still, new THREE.Vector3(c.x, c.y, c.z))) < 0.1, `${design} ${role}: a foot off the hull`);
      pass(0.1, false);
      assert.ok(crew.every((c) => c.w === 0), 'gone');
    }
  }
});

test('a shell torn loose takes its breaches with it, and no other', () => {
  const { sim, cap } = withParts(), root = new THREE.Group(), view = createCapitals(sim, root, { arrivalStreak: () => 0, arrivalFlash() {} });
  const emitters = partsOf(cap, 'emitter');
  view.sync(1, 'high', 0);
  for (const p of emitters) p.alive = false;
  sim.time += 1;
  view.sync(1, 'high', 1);
  const { uBreach } = root.getObjectByName('hull').material.userData.uniforms;
  const burning = () => uBreach.value.filter((b) => b.w > 0).map(({ x, y, z }) => [x, y, z]), pieceOf = (at) => MERIDIAN_DETAIL.pieceAt(at);
  const { piece } = cap.plan.shells[1], others = burning().filter((at) => pieceOf(at) !== piece);
  assert.ok(others.length > 0 && others.length < burning().length);
  view.handle({ type: 'shellTorn', id: cap.id, shell: 1, piece, sections: [] });
  sim.time += 0.05;
  view.sync(1, 'high', 1.05);
  assert.deepEqual(burning(), others);
  view.dispose();
});

test('a burning ship adds no draw, and its points and crews are within the budget', () => {
  const drawables = (group) => { let n = 0; group.traverse((o) => { if (o.isMesh || o.isPoints) n++; }); return n; };
  for (const plan of PLANS) for (const [quality, points] of [['high', 340], ['low', 160]]) {
    const whole = buildCapitalMesh(plan, quality), armed = buildCapitalMesh(plan, quality, false);
    assert.equal(drawables(armed), drawables(whole), `${plan.name} at ${quality}`);
    const n = armed.getObjectByName('lamps').geometry.attributes.position.count;
    assert.ok(n <= points, `${plan.name} at ${quality}: ${n} points`);
    const bays = armed.getObjectByName('bays').geometry;
    assert.ok(bays.attributes.position.count / 3 <= 11000, `${plan.name}: ${bays.attributes.position.count / 3} triangles`);
    const crews = new Set();
    for (let i = 0; i < bays.attributes.aBay.count; i++) if (bays.attributes.aBay.getY(i) >= CREW_FROM) crews.add(bays.attributes.aBay.getY(i));
    assert.equal(crews.size, quality === 'high' ? SLOTS * CREW : 0, 'no figures at Low');
  }
});

test('every pod has a clear way out from a hatch on its flank, port and starboard in turn', () => {
  for (const plan of PLANS) {
    const list = hatches(plan), hull = hullOf(plan), ship = { hull, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } }, p = new THREE.Vector3();
    assert.equal(list.length, 8);
    list.forEach(({ pos, way }, i) => {
      assert.equal(Math.sign(way.x), i % 2 ? 1 : -1);
      assert.ok(hullGap(ship, pos) > 0 && hullGap(ship, pos) < 1, `${plan.name}: a hatch off its hull`);
      for (let t = 0.2; t <= POD_LIFE; t += 0.05) assert.ok(hullGap(ship, p.copy(pos).addScaledVector(way, podWay(t))) > 2.5, `${plan.name}: pod ${i} strikes it at ${t.toFixed(1)} s`);
    });
    assert.ok(new Set(list.map(({ pos }) => pos.z)).size >= 7, 'along its length');
  }
});

/** A scene of one capital for its pods, `pass(seconds, quality)` stepping it. */
function podScene(plan = BASTION) {
  const cap = { id: 4, plan, alive: true, crippled: false, core: null, breakup: null, flight: { position: new THREE.Vector3(100, 0, 0), quaternion: new THREE.Quaternion() } };
  const sim = { time: 0, capitals: [cap], player: { flight: { position: new THREE.Vector3() } }, plan: { star: { pos: [0, 0, 900] } } };
  const pods = createPods(sim, new THREE.Group());
  const pass = (seconds, quality = 'high', dt = 1 / 30) => { for (let t = 0; t < seconds - 1e-9; t += dt) { sim.time += dt; pods.step(quality); } };
  return { cap, sim, pods, pass };
}

test('a whole ship sends off no pods, a crippled one a few, a falling one a stream off both flanks', () => {
  const { cap, pods, pass } = podScene();
  pass(3);
  assert.equal(pods.mesh.visible, false, 'no draw with none out');
  cap.crippled = true;
  pass(POD_LIFE);
  assert.ok(pods.out > 0 && pods.out <= CRIPPLED_PODS);
  pass(3 * POD_LIFE);
  assert.equal(pods.out, 0, 'no more after');
  assert.equal(pods.mesh.visible, false);
  cap.core = { left: 20 };
  pass(POD_LIFE);
  assert.ok(pods.out >= 0.9 * MAX_PODS.high && pods.out <= MAX_PODS.high, `${pods.out} out`);
  const way = pods.mesh.geometry.attributes.aWay;
  const port = Array.from({ length: way.count }, (_, i) => way.getX(i) < 0).filter(Boolean).length;
  assert.ok(port > 0.4 * way.count && port < 0.6 * way.count);
});

test('crippled first and falling later, its pods go one by one, never a crowd at once', () => {
  const { cap, pods, pass } = podScene();
  cap.crippled = true;
  pass(20);
  cap.core = { left: 20 };
  pass(1 / 30);
  assert.ok(pods.out <= 1, `${pods.out} at once`);
  pass(1);
  assert.ok(pods.out >= 4 && pods.out <= 6, `${pods.out} in a second`);
});

test('the quality changed as they stream, they go on streaming', () => {
  for (const [from, to] of [['low', 'high'], ['high', 'low']]) {
    const { cap, pods, pass } = podScene();
    cap.core = { left: 20 };
    pass(12, from);
    pass(2 * POD_LIFE, to);
    assert.ok(pods.out >= 0.85 * MAX_PODS[to] && pods.out <= MAX_PODS[to], `${from} to ${to}: ${pods.out}`);
  }
});

test('the stream is as thick however long a frame takes, and Low sends fewer', () => {
  for (const [quality, most] of Object.entries(MAX_PODS)) for (const dt of [1 / 60, 0.5]) {
    const { cap, pods, pass } = podScene(MERIDIAN);
    cap.core = { left: 20 };
    pass(2 * POD_LIFE, quality, dt);
    assert.ok(pods.out >= 0.85 * most && pods.out <= most, `${quality} at ${dt}: ${pods.out}`);
  }
});

test('the pods fly on after their ship has split, and then are gone', () => {
  const { cap, sim, pods, pass } = podScene();
  cap.breakup = { t: 0 };
  pass(5);
  sim.capitals.length = 0;
  pass(4);
  assert.ok(pods.out > 5 && pods.mesh.visible, `${pods.out} left`);
  pass(POD_LIFE);
  assert.equal(pods.out, 0);
  assert.equal(pods.mesh.visible, false);
});

test('burning and falling replace no buffer and add no object', () => {
  const { cap, pods, pass } = podScene(), g = pods.mesh.geometry, arrays = () => Object.values(g.attributes).map((a) => a.array);
  const first = arrays();
  cap.core = { left: 20 };
  pass(12);
  assert.ok(arrays().every((a, i) => a === first[i]));
  const { cap: ship, uniforms, pass: burn } = breached(), kept = [...uniforms.uBreach.value, ...uniforms.uBreachUp.value, ...uniforms.uCrew.value];
  for (const p of ship.parts) { p.alive = false; burn(0.3); }
  assert.ok([...uniforms.uBreach.value, ...uniforms.uBreachUp.value, ...uniforms.uCrew.value].every((v, i) => v === kept[i]));
});

test('a raid with its capital burning and crippled runs step for step the same drawn and not', () => {
  const [drawn, bare] = [raidSector(3), raidSector(3)], root = new THREE.Group();
  const view = createCapitals(drawn, root, { arrivalStreak: () => 0, arrivalFlash() {} }), pods = createPods(drawn, root);
  const state = (sim) => JSON.stringify([sim.player, ...sim.enemies, ...sim.capitals].map((s) => [s.id, s.flight.position.toArray(), s.dmg?.hull, s.alive, s.crippled]));
  let burnt = 0, flown = 0;
  const hull = () => root.getObjectByName('hull')?.material.userData.uniforms;
  for (let k = 0; k < 24; k++) {
    for (const sim of [drawn, bare]) {
      const events = run(sim, 0.5, () => controls(sim));
      if (k >= 16 && k < 19) events.push(...fell(sim, sim.capitals[0], k - 16)); // a section, then the next, then the last: crippled
      if (sim === drawn) for (const ev of events) view.handle(ev);
    }
    view.sync(1, 'high', k * 0.5);
    pods.step('high');
    burnt = Math.max(burnt, hull()?.uBurning.value ?? 0);
    flown = Math.max(flown, pods.out);
    assert.equal(state(drawn), state(bare), `${k * 0.5} s in`);
  }
  assert.ok(drawn.capitals[0].crippled && flown > 0, 'crippled, its pods away');
  assert.ok(burnt > 2, `${burnt} breaches burning`);
  view.dispose();
  pods.dispose();
});

test('shown at rest nothing burns, and the preview\'s ship keeps its uniforms still', () => {
  const { sim, cap } = withParts(), uniforms = lifeUniforms(cap.plan, cap.hull), life = createLife(cap, uniforms, { atRest: true });
  cap.parts[0].alive = false;
  for (let k = 0; k < 20; k++) { sim.time += 0.1; life.step(sim, k / 10, 'high', 1); }
  assert.equal(uniforms.uBurning.value, 0);
});
