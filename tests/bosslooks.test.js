// The Ringfort and the Ironmaw as the game draws them, a part at a time on the ships' kit (src/gen/shipkit/bosses.js,
// docs/superpowers/specs/2026-12-23-enemy-looks-design.md): each part where the sim hits it, its guns pointing as they
// are aimed, its tells the sim's, the whole of it built before it comes.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { anyState, carried } from './kitpose.js';
import { DT, arena } from './simkit.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { pickPalette } from '../src/gen/palettes.js';
import { BOSS_PARTS } from '../src/gen/shipkit/bosses.js';
import { SLOTS } from '../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { CORE_FLAK, FORT_TELL, ROLE_STATS } from '../src/sim/ai.js';
import { hullGap, hullOf } from '../src/sim/boss.js';
import { bossParts } from '../src/sim/bossparts.js';
import { barrel, createPivots } from '../src/sim/pivots.js';
import { createActors } from '../src/render/actors.js';
import { buildShipMesh } from '../src/render/ships.js';
import { get, isKitPlan, kitScale, peek, pending, raiderOf, raiderSpec, specOf } from '../src/render/kitbuild.js';
import { raiderPaints } from '../src/render/raiderlook.js';
import { raiderTell } from '../src/render/raidertells.js';
import { HARD_GLOW } from '../src/render/tells.js';

stubCanvas();
const BOSSES = ['ringfort', 'ironmaw'], LOOKS = [1, 2, 3, 4, 5, 6];
const drawn = [];
const shipOf = (...args) => { drawn.push(buildShipMesh(...args)); return drawn.at(-1); };
afterEach(() => { for (const mesh of drawn.splice(0)) mesh.userData.dispose(); });
/** Boss `role` at look `seed` and each part it carries: `{ role, plan, host, drawn }`, `host` the role of what carries it, `drawn` what it is drawn as. */
const partsOf = (role, seed) => {
  const plan = planShip(createRng(seed), role);
  return [{ role, plan, host: null, drawn: role }, ...bossParts(plan, seed).map((p) => ({ role: p.role, plan: p.plan, host: role, drawn: raiderOf(p.plan, null, role)?.role, mount: p.mount }))];
};
const paintOf = (role, seed = 1) => pickPalette(createRng(seed), 'raider', role);
const triangles = (b) => b.geometry.attributes.position.count / 3 + (b.flames ? b.flames.index.count / 3 : 0);
/** Every corner of `built` in its plan's own frame, its parts stood by `state`, each given to `see(point, part)`. */
function corners(built, scale, state, see) {
  const moves = createMoves(built.parts), { position, part } = built.geometry.attributes, v = new THREE.Vector3();
  moves.set(state);
  for (let i = 0; i < position.count; i++) see(carried(moves.uniforms, v.fromBufferAttribute(position, i), part.getX(i)).multiplyScalar(scale), part.getX(i));
}

test('every part of either boss is a kit ship, and what other bosses carry too is drawn so for these alone', () => {
  for (const role of BOSSES) for (const seed of LOOKS) for (const p of partsOf(role, seed)) {
    assert.ok(isKitPlan(p.plan, p.host), `${role}: ${p.role}`);
    assert.ok(BOSS_PARTS[role].includes(p.drawn), `${role}: ${p.drawn} is not built ahead`);
  }
  for (const [role, host] of [['turret', 'carrier'], ['turret', 'maelstrom'], ['vent', 'dreadnought']]) assert.ok(!isKitPlan(planShip(createRng(1), role), host), `a ${host}'s ${role}`);
});

test('each part is one draw, or two with engines; the whole of it inside its triangles, near and far', () => {
  for (const [role, most] of Object.entries({ ringfort: [15192, 8972], ironmaw: [14524, 10152] })) { // the design's "Cost" table, and a twentieth more
    const parts = partsOf(role, 1);
    for (const [i, fine] of [true, false].entries()) {
      const n = parts.reduce((sum, p) => sum + triangles(get(specOf(p.plan, null, p.host), fine)), 0);
      assert.ok(n <= most[i] * 1.05, `${role}: ${n} triangles, ${most[i]} drawn up`);
    }
    for (const p of parts) {
      let meshes = 0;
      shipOf(p.plan, paintOf(role), { host: p.host }).traverse((o) => { if (o.isMesh || o.isSprite) meshes++; });
      assert.equal(meshes, ['ironmaw', 'pulser'].includes(p.role) ? 2 : 1, p.role);
    }
  }
});

test('what is drawn of each part stands where the sim hits it, at every look, and all of it inside the sphere it is left undrawn by', () => {
  // How far a corner may stand out of what is hit: a share of the part's radius, a saw's its hooks, a pylon's the foot it stands on.
  const OUT = { ring: 0.04, pylon: 0.26, turret: 0.1, saw: 0.27, capacitor: 0.2, pulser: 0.1, gear: 0.24, vent: 0.06 };
  for (const role of BOSSES) for (const seed of LOOKS) for (const p of partsOf(role, seed)) {
    const built = get(specOf(p.plan, null, p.host), true), scale = kitScale(p.plan, p.host), r = p.plan.radius, out = { least: Infinity, most: 0, inside: 0, all: 0 };
    const ship = { plan: p.plan, hull: hullOf(p.plan), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } }, box = new THREE.Box3();
    corners(built, scale, restState(), (v) => {
      const gap = ship.hull ? hullGap(ship, v) : v.length() - r;
      out.most = Math.max(out.most, gap);
      out.all++;
      if (gap < 0.02 * r) out.inside++;
      box.expandByPoint(v);
    });
    if (p.role !== role) assert.ok(out.most <= OUT[p.role] * r, `${role} ${seed}: its ${p.role} drawn ${out.most.toFixed(1)} past where it is hit, ${r.toFixed(1)} wide`);
    else { // the hull: its bulk in its boxes (its engines, jaws, grapples and guns stand out of them), drawn to their very ends
      assert.ok(out.most < 0.35 * r, `${role} ${seed}: drawn ${out.most.toFixed(1)} past where it is hit`);
      assert.ok(out.inside / out.all > 0.4, `${role} ${seed}: ${(out.inside / out.all).toFixed(2)} of it inside its boxes`);
      for (const k of ['x', 'y', 'z']) assert.ok(box.max[k] >= ship.hull.max[k] - 0.03 * r && box.min[k] <= ship.hull.min[k] + 0.03 * r, `${role} ${seed}: hit along ${k} from ${ship.hull.min[k].toFixed(1)} to ${ship.hull.max[k].toFixed(1)}, drawn ${box.min[k].toFixed(1)} to ${box.max[k].toFixed(1)}`);
    }
    const rng = createRng(seed);
    for (let n = 0; n < 6; n++) {
      const turrets = Array.from({ length: 4 }, () => ({ yaw: rng.range(-3, 3), pitch: rng.range(-0.1, 1.2), kick: rng.range(0, 1), load: rng.range(0, 1) }));
      let reach = 0;
      corners(built, 1, { ...anyState(rng, n % 2), spin: rng.range(0, 9), turrets }, (v) => { reach = Math.max(reach, v.length()); });
      assert.ok(reach <= built.geometry.boundingSphere.radius, `${p.role}: ${reach.toFixed(1)} past ${built.geometry.boundingSphere.radius.toFixed(1)}`);
    }
  }
});

test('a ring’s gap is where the sim has it: bare rails there, plates round the rest', () => {
  const { plan } = partsOf('ringfort', 1).find((p) => p.role === 'ring'), built = get(specOf(plan, null, 'ringfort'), true), { position, slot } = built.geometry.attributes;
  let plates = 0;
  for (let i = 0; i < position.count; i++) {
    const a = Math.abs(Math.atan2(position.getX(i), -position.getZ(i)));
    if (slot.getX(i) !== 0) continue; // 0: the hull's own paint, a plate's
    plates++;
    assert.ok(a > Math.PI / 4 - 0.16, 'a plate in the gap');
  }
  assert.ok(plates > 0);
});

test('its guns point as the sim aims them, on either side of it, and its shots leave by them', () => {
  const rng = createRng(4);
  let turned = 0;
  for (const role of BOSSES) for (const seed of LOOKS) for (const p of partsOf(role, seed)) {
    if (!p.plan.pivots?.length) continue;
    const built = get(specOf(p.plan, null, p.host), true), mirrored = p.mount?.pos?.[0] < 0, mesh = shipOf(p.plan, paintOf(role), { host: p.host, mirrored }), model = mesh.children[0], moves = createMoves(built.parts);
    const ship = { plan: p.plan, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }, pivots: createPivots(p.plan) }, scale = kitScale(p.plan, p.host);
    assert.equal(built.mounts.length, p.plan.pivots.length, p.role);
    p.plan.pivots.forEach((spec, k) => {
      const yaw = rng.range(-3, 3), pitch = rng.range(...spec.pitch), state = restState(), aim = barrel(Object.assign(ship, { pivots: ship.pivots.map((v, i) => (i === k ? Object.assign(v, { yaw, pitch }) : v)) }), k, new THREE.Vector3());
      Object.assign(state.turrets[k], { yaw, pitch, load: 1 });
      moves.set(state);
      const mount = new THREE.Vector3(...built.mounts[k]), at = built.parts.findIndex((q, i) => q.on >= 0 && built.parts[q.on].on < 0 && new THREE.Vector3(...q.at).distanceTo(mount) < 1e-6 && built.parts[q.on].at.every((v, j) => Math.abs(v - q.at[j]) < 1e-6) && i > 0);
      assert.ok(at >= 0, `${p.role}: no barrels at mount ${k}`);
      const [from, to] = [0, -1].map((z) => carried(moves.uniforms, mount.clone().add(new THREE.Vector3(0, 0, z)), at).multiply(new THREE.Vector3().copy(model.scale).divideScalar(scale)));
      assert.ok(to.sub(from).angleTo(aim) < 1e-3, `${role} ${seed}: its ${p.role}'s gun ${k}${mirrored ? ', on its left,' : ''} drawn ${to.toArray().map((n) => n.toFixed(2))}, fires ${aim.toArray().map((n) => n.toFixed(2))}`);
      if (role === p.role) assert.ok(mount.multiplyScalar(scale).distanceTo(new THREE.Vector3(...spec.at)) < 1e-6, `${role}: gun ${k} is not where it turns`);
      const seen = mesh.userData.muzzle(new THREE.Vector3(...spec.at).addScaledVector(aim, 4), new THREE.Vector3());
      assert.ok(seen.distanceTo(new THREE.Vector3(...built.mounts[k]).multiplyScalar(scale).addScaledVector(aim, 4)) < 1e-6);
      if (mirrored) turned++;
    });
  }
  assert.ok(turned > 0, 'no gun on a boss’s left was checked');
});

test('its paint is its own, every look of it: grey, or rust, lifted off the black of space, its furnace an ember', () => {
  const mean = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  for (const role of BOSSES) {
    const looks = LOOKS.map((seed) => paintOf(role, seed));
    for (const look of looks) for (const slot of ['body', 'accent', 'dark']) assert.equal(look[slot], looks[0][slot], `${role}: its ${slot}`);
    const { paints } = raiderPaints(looks[0], role);
    assert.ok(mean(paints.body) > 0.12 && mean(paints.dark) > 0.05, `${role}: ${mean(paints.body).toFixed(3)}, ${mean(paints.dark).toFixed(3)}`);
    assert.ok(mean(paints.body) > 1.5 * mean(paints.dark) && mean(paints.dark) > 1.5 * mean(paints.soot), 'its plates and recesses in steps apart');
    assert.ok(paints.vein.r > 1 && paints.vein.r > 4 * paints.vein.g, 'its furnace');
    for (const p of partsOf(role, 1)) assert.equal(shipOf(p.plan, looks[0], { host: p.host }).children[0].children[0].children[0].material.userData.u.uFill.value, 0.2, `${p.role}: the share of its paint it gives off`);
  }
});

/** What `ship`'s tell shows (raidertells.js), step by step. */
function told(role, ai, more = {}, steps = 1) {
  const entry = { ship: { role, ai, ...more }, own: {}, mesh: { userData: { raider: role } } }, seen = [];
  for (let i = 0; i < steps; i++) { const out = { act: 0, spin: 0 }; raiderTell(out, entry, { time: i * DT }, Infinity, DT, () => 0); seen.push(out); }
  return seen;
}

test('its moving parts tell what the sim is about to do: the shutters a pulse and, once it sows, a shell; the jaws their slam', () => {
  const fort = (ai, phase = 1) => told('ringfort', { pulse: 9, timer: 9, ...ai }, { phase })[0].act;
  assert.equal(fort({}), 0);
  assert.ok(Math.abs(fort({ pulse: FORT_TELL / 4 }) - 0.75) < 1e-9);
  assert.equal(fort({ pulse: 0 }), 1);
  const sows = [1, 2, 3].map((phase) => fort({ timer: 0 }, phase));
  assert.ok(sows.includes(0) && sows.includes(1), `its shells told in the phases that sow alone: ${sows}`);
  const { tell } = ROLE_STATS.ironmaw.jaws, still = told('ironmaw', { jaws: 0 }, {}, 60), opens = told('ironmaw', { jaws: tell / 50 }, {}, 60);
  assert.equal(still.at(-1).act, 0);
  assert.equal(opens.at(-1).act, 1);
  assert.ok(still.at(-1).spin > still[0].spin && opens.at(-1).spin > 2 * still.at(-1).spin, 'the roller turns, and faster as they open');
});

/** Boss `role` in the game: its `actors` drawn up to and with it. */
function met(role) {
  const sim = arena(), boss = sim.spawnBoss(new THREE.Vector3(0, 0, -500), role), actors = createActors(sim, new THREE.Group());
  boss.arrival = 0;
  for (const p of boss.parts) p.arrival = 0;
  const frame = (t) => { actors.beforeStep(); actors.sync(DT, 1, t); actors.draw(DT, new THREE.PerspectiveCamera(), 900); };
  for (let i = 0; i < 4000 && (i < 2 || pending() > 0); i++) frame(0);
  return { sim, boss, actors, frame, dials: (ship) => actors.meshOf(ship).children[0].children.find((o) => o.visible).children[0].material.userData.u, mesh: (ship) => actors.meshOf(ship) };
}

test('in the game its shutters part and its lamps light before a pulse, and the cap about to fire runs its shell up', () => {
  const { boss, actors, frame, dials, mesh } = met('ringfort');
  Object.assign(boss.ai, { pulse: 9, timer: 9, cap: 1, cannon: 9 });
  for (let i = 0; i < 90; i++) frame(i * DT);
  const lamps = dials(boss).uLamp.value;
  assert.ok(mesh(boss).userData.state.act < 0.01);
  assert.deepEqual(mesh(boss).userData.state.turrets.slice(0, 2).map((t) => t.load), [0, 0]);
  Object.assign(boss.ai, { pulse: 0.05, cannon: CORE_FLAK.tell / 100 });
  boss.ai.sees = true;
  for (let i = 0; i < 90; i++) frame(i * DT);
  assert.ok(mesh(boss).userData.state.act > 0.9, 'its shutters');
  assert.ok(dials(boss).uLamp.value > 2 * lamps, 'its furnace’s light');
  actors.dispose();
});

test('a siege gun’s light is out of sight in its house until it is about to fire, then runs up outside its barrel to the mouth', () => {
  const { plan } = partsOf('ringfort', 1)[0], built = get(specOf(plan), true), { slot } = built.geometry.attributes, moves = createMoves(built.parts), v = new THREE.Vector3();
  const { position, part } = built.geometry.attributes, scale = kitScale(plan);
  /** How far ahead of its pivot cap 0's light reaches with its shell `load` of the way, and how far off its barrel's line. */
  const light = (load) => {
    const out = { ahead: -Infinity, off: 0 }, y = plan.pivots[0].at[1] ?? plan.pivots[0].at.y;
    moves.set({ ...restState(), turrets: [0, 1, 2, 3].map(() => ({ yaw: 0, pitch: 0, kick: 0, load })) });
    for (let i = 0; i < slot.count; i++) {
      if (SLOTS[slot.getX(i)] !== 'lamp' || part.getX(i) < 0) continue;
      carried(moves.uniforms, v.fromBufferAttribute(position, i), part.getX(i)).multiplyScalar(scale);
      if (Math.sign(v.y) !== Math.sign(y) || Math.abs(v.y - y) > 4 || Math.abs(v.x) > 4) continue;
      out.ahead = Math.max(out.ahead, -v.z);
      out.off = Math.max(out.off, Math.hypot(v.x, v.y - y));
    }
    return out;
  };
  assert.ok(light(0).ahead < 5 * scale, `${light(0).ahead} ahead at rest`);
  assert.ok(light(1).ahead > 12 * scale, `${light(1).ahead} ahead as it fires`);
  assert.ok(light(1).off > 1.75 * scale, 'inside its barrel');
});

test('in the game a saw’s lamps go out while it is jammed, a bank lights in its turn, and the Ironmaw’s furnace burns hotter as it is hurt', () => {
  const { boss, actors, frame, dials } = met('ironmaw'), saw = boss.parts.find((p) => p.role === 'saw'), bank = boss.parts.find((p) => p.role === 'capacitor');
  frame(1);
  const calm = dials(saw).uLamp.value, cold = dials(boss).uVein.value, dark = dials(bank).uLamp.value;
  saw.stun = 1;
  boss.dmg.hull = boss.dmg.hullMax * 0.1;
  Object.assign(boss.ai.charge, { mode: 'lock', charge: 1 });
  frame(1);
  frame(1);
  assert.ok(calm > 0.5);
  assert.equal(dials(saw).uLamp.value, 0, 'its lamps still lit');
  assert.ok(dials(boss).uVein.value > cold + 0.4, 'its furnace no hotter');
  assert.ok(dials(bank).uLamp.value > 2 * dark, 'its bank dark');
  actors.dispose();
});

test('as its hull braces its seams glow, and go dark again', () => {
  const plan = planShip(createRng(1), 'ironmaw'), mesh = shipOf(plan, paintOf('ironmaw')), u = mesh.children[0].children[0].children[0].material.userData.u;
  mesh.userData.setBrace(0.5);
  mesh.userData.setEngines(1);
  assert.deepEqual(u.uBrace.value.toArray(), HARD_GLOW.clone().multiplyScalar(0.5).toArray());
  mesh.userData.setBrace(0);
  mesh.userData.setEngines(1);
  assert.deepEqual(u.uBrace.value.toArray(), [0, 0, 0]);
});

test('warned of, all it is drawn from is built before it lands', () => {
  for (const role of BOSSES) {
    const sim = arena(), actors = createActors(sim, new THREE.Group()), drain = sim.drainEvents;
    sim.drainEvents = () => [...drain.call(sim), ...(role ? [{ type: 'bossWarning', role }] : [])];
    actors.sync(DT, 1, 0);
    sim.drainEvents = drain;
    for (let i = 0; i < 240 && pending() > 0; i++) actors.draw(DT, new THREE.PerspectiveCamera(), 900); // BOSS_DELAY is 4 s
    assert.equal(pending(), 0, role);
    for (const part of BOSS_PARTS[role]) for (const fine of [true, false]) assert.ok(peek(raiderSpec(part, 'alone'), fine), `${role}: its ${part}`);
    actors.dispose();
  }
});

test('each part is wounded on its own hull, one of bare metal too', () => {
  for (const role of BOSSES) for (const p of partsOf(role, 1)) {
    const { wounds, geometry, woundUnit } = get(specOf(p.plan, null, p.host), true), { position } = geometry.attributes, v = new THREE.Vector3();
    assert.ok(wounds.length >= 3, `${role}: ${p.drawn} has ${wounds.length} wounds`);
    for (const at of wounds) {
      let near = Infinity;
      for (let i = 0; i < position.count; i++) near = Math.min(near, v.fromBufferAttribute(position, i).distanceTo(at));
      assert.ok(near < 1.2 * woundUnit, `${role}: ${p.drawn} is wounded ${near.toFixed(1)} off it`);
    }
  }
});
