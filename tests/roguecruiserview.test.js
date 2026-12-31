// The rogues' cruiser drawn from the sim (src/render/cruiserfight.js): it stands and opens as it flies, a part shot off comes away as a piece
// of its own, it comes apart in three at its end, and once gone it is taken down with no show of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DYING } from '../src/gen/cruiserplan.js';
import { GUNS, NOSE_BORE, PROW, UNIT, aimOf, boreOf, drawnIn, muzzleAt, noseAt, prongEnd, PRONGS } from '../src/gen/roguecruiserplan.js';
import { madeBy } from './madekit.js';
import { DT, arena, controls } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { createCruisers } = await import('../src/render/cruiser.js');
const { createCruiserFight } = await import('../src/render/cruiserfight.js');
const EYE = new THREE.Vector3(0, 0, 400);

function called(hull = null) {
  const sim = arena({}, {}, 5), root = new THREE.Group(), counts = {};
  sim.invincible = true;
  const effects = new Proxy({}, { get: (_, name) => () => { counts[name] = (counts[name] ?? 0) + 1; return 0; } });
  const cruisers = createCruisers(root, effects, new THREE.Vector3(0, 0, -5000)), fight = createCruiserFight(sim, root, effects, cruisers, (ship) => (hull ? hull(ship) : ship.flight));
  const c = sim.callRogueCruiser();
  let time = 0;
  const frame = (step = true) => {
    fight.beforeStep();
    if (step) sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) fight.handle(e);
    fight.sync(DT, 1, EYE);
    cruisers.update(DT, (time += DT), 'high', EYE);
  };
  frame();
  return { sim, root, c, fight, cruisers, counts, frame, ship: cruisers.ships.find((s) => s.design === 'sheath') };
}

test('it is drawn where it flies, open as it is, its jets as its fins fire, and nothing of it snaps', () => {
  const { c, ship, frame } = called(), { state, object } = ship;
  let opened = 0, fired = 0, was = { act: state.act, engine: state.engine, yaw: state.guns.map((g) => g.yaw) };
  for (let i = 0; i < 60 * 25; i++) {
    frame();
    assert.ok(object.position.distanceTo(c.flight.position) < 1e-6 && Math.abs(state.act - c.fly.act) < 1e-9 && Math.abs(state.lean - c.fly.lean) < 1e-9);
    c.fly.fins.forEach((f, k) => { assert.equal(state.jets[k], f.fire); fired = Math.max(fired, f.fire); });
    assert.ok(Math.abs(state.act - was.act) < 0.05 && Math.abs(state.engine - was.engine) < 0.1, 'it eases');
    state.guns.forEach((g, k) => assert.ok(Math.abs(g.yaw - was.yaw[k]) < 0.05, `gun ${k} turns, it does not jump`));
    was = { act: state.act, engine: state.engine, yaw: state.guns.map((g) => g.yaw) };
    opened = Math.max(opened, state.act);
  }
  assert.ok(opened > 0.95 && fired > 0.3, `open to ${opened}, its jets to ${fired}`);
});

test('a part shot off comes away as a piece of its own, with a burst, and drifts from her', () => {
  const { c, ship, frame } = called();
  for (const name of [c.parts[0].of, c.parts[3].of, c.parts.at(-1).of]) {
    const before = ship.loose.length;
    ship.hurt(name, c.flight.velocity);
    assert.equal(ship.loose.length, before + 1);
    assert.ok(ship.gone.has(name));
    assert.equal(ship.hurt(name, c.flight.velocity), false, 'once');
    const { mesh } = ship.loose.at(-1);
    assert.ok(mesh.geometry.index.count > 0, `${name} has a body of its own`);
  }
  const from = ship.loose.map((l) => l.mesh.position.clone());
  for (let i = 0; i < 60; i++) frame();
  ship.loose.forEach((l, i) => assert.ok(l.mesh.position.distanceTo(from[i]) > 10));
  assert.ok(ship.fires[0].tongues.length > 0, 'its stumps burn');
});

test('an engine shot off takes its own flame along, and no other', () => {
  const { c, ship } = called(), flame = ship.object.children.find((o) => o.name === 'flame');
  const engines = [...new Set(flame.geometry.attributes.part.array)], out = () => engines.filter((k) => flame.material.uniforms.uAt.value[k].w < -1.5).length; // (off: kitmoves.js)
  assert.ok(engines.length > 1 && engines.every((k) => k >= 0));
  assert.equal(out(), 0);
  ship.hurt('engine 2', c.flight.velocity);
  assert.equal(out(), 1);
});

test('her engines burn far brighter as she launches than as she glides', () => {
  const { c, ship, frame } = called(), glow = () => ship.object.children.find((o) => o.name === 'flame').material.uniforms.uGlow.value;
  const seen = { glide: 0, launch: 0 };
  for (let i = 0, was = 'run'; i < 60 * 45; i++) {
    frame();
    if (c.fly.state === 'run' && was !== 'run') { for (let k = 0; k < 30; k++) { frame(); seen.launch = Math.max(seen.launch, glow()); } break; }
    if (c.fly.state === 'glide') seen.glide = glow();
    was = c.fly.state;
  }
  assert.ok(seen.glide > 0 && seen.launch > 1.2 && seen.launch > seen.glide * 1.08, JSON.stringify(seen));
});

test('a part shot off is clear of her within three seconds: it does not hover along with her', () => {
  const { c, ship, frame } = called(), at = new THREE.Vector3(), mids = [];
  for (let i = 0; i < 60 * 14; i++) frame(); // open, and gliding
  for (const name of [c.parts[0].of, c.parts[1].of, c.parts[3].of]) { ship.hurt(name, c.flight.velocity); mids.push(ship.loose.at(-1).mid.clone()); }
  for (let i = 0; i < 180; i++) frame();
  ship.loose.forEach(({ mesh, mid }, i) => {
    const off = at.copy(mid).applyQuaternion(mesh.quaternion).add(mesh.position).distanceTo(mids[i].applyQuaternion(ship.object.quaternion).add(ship.object.position));
    assert.ok(off > 130, `piece ${i} is ${off} from its place on her`);
    at.copy(mid).applyQuaternion(mesh.quaternion).add(mesh.position);
    ship.object.worldToLocal(at).multiplyScalar(3);
    const beside = Math.hypot(at.x, at.y, Math.max(0, Math.abs(at.z) - 150));
    assert.ok(beside > 150, `piece ${i} is ${beside} from her middle line`);
  });
});

test('hurt to 15% she flies off, and once gone is taken down whole, with no show of it', () => {
  const { c, fight, cruisers, counts, ship, frame } = called();
  for (let i = 0; i < 60 * 14; i++) frame();
  c.dmg.hull = c.dmg.hullMax * 0.15;
  let t = 0, left = false;
  for (; t < 90 && cruisers.ships.includes(ship); t += DT) { frame(); left ||= c.fly.leaving; }
  assert.ok(left && c.left, `leaving: ${left}, gone: ${c.left}`);
  assert.ok(!cruisers.ships.includes(ship) && !ship.apart && ship.gone.size === 0, `${t} s`);
  assert.equal(ship.object.parent, null);
  assert.equal(counts.explosion ?? 0, 0);
  frame(); // and nothing of it is asked for after
  assert.ok(fight);
});

test('made ready before she comes she waits unseen, with all she will be drawn with, and is the one that comes', () => {
  const root = new THREE.Group(), cruisers = createCruisers(root, {}, new THREE.Vector3(0, 0, -5000));
  for (const _ of cruisers.prepare('sheath'));
  for (const _ of cruisers.prepare('sheath'));
  const [waits] = root.children, sides = new Set();
  assert.ok(root.children.length === 1 && !waits.visible && cruisers.ships.length === 0);
  waits.traverse((o) => { if (o.material?.userData.u) sides.add(o.material.side); });
  assert.ok(sides.has(THREE.DoubleSide) && sides.size === 2, 'her hull whole, and torn');
  const ship = cruisers.add('sheath', { position: new THREE.Vector3(1, 2, 3), quaternion: new THREE.Quaternion() });
  assert.ok(ship.object === waits && waits.visible && ship.draws === 2);
  cruisers.remove(ship);
  assert.equal(waits.parent, null);
});

test('drawing her makes nothing anew a frame, gliding, hurt and smoking', () => {
  const { c, fight, frame } = called();
  c.parts[3].dmg.hull = c.parts[3].dmg.hullMax * 0.2;
  for (let i = 0; i < 60 * 14; i++) frame();
  const made = madeBy(() => { fight.beforeStep(); fight.sync(DT, 1, EYE); });
  assert.ok(made < 0.2, `${made} objects and arrays a frame`);
});

test('a part the sim has shot off goes from the picture with a blast; one badly hurt smokes', () => {
  const { c, ship, counts, frame } = called(), [fin, , gun] = c.parts;
  gun.dmg.hull = gun.dmg.hullMax * 0.2;
  fin.alive = false;
  c.gone.add(fin.of);
  frame();
  assert.ok(ship.gone.has(fin.of) && counts.explosion === 1 && ship.loose.length === 1);
  assert.equal(ship.fires[0].trails.length, 2, 'the stump, and the hurt one');
  frame();
  assert.equal(counts.explosion, 1);
});

test('it comes apart in three at its end, and gone it is taken down', () => {
  const { c, fight, ship, frame } = called();
  fight.handle({ type: 'cruiserDown', id: c.id, pos: c.flight.position });
  c.alive = false;
  for (let i = 0; i < (DYING + 1) * 60; i++) frame(false);
  assert.ok(ship.apart && !ship.hull.visible);
  assert.equal(ship.fires.length, 3);
  const other = called();
  other.fight.handle({ type: 'sheath', what: 'gone', id: other.c.id });
  assert.ok(!other.cruisers.ships.includes(other.ship));
});

test('as she launches her engines are at their full burn within 0.3 s, a white-hot core at each mouth no wider than it', () => {
  const { c, ship, frame } = called(), child = (name) => ship.object.children.find((o) => o.name === name);
  const fires = child('rogue cruiser fires'), long = () => child('flame').material.uniforms.uLong.value;
  const mouths = child('flame').geometry.attributes, wide = new Map(); // each engine's mouth, by its place across her
  for (let v = 0; v < mouths.centre.count; v++) wide.set(mouths.centre.getX(v).toFixed(1), mouths.size.getX(v) * 2);
  /** The fires at her stern: how wide each, and at which engine. */
  const cores = () => Array.from({ length: fires.visible ? fires.count : 0 }, (_, i) => {
    const m = new THREE.Matrix4(), at = new THREE.Vector3();
    fires.getMatrixAt(i, m);
    at.setFromMatrixPosition(m);
    return { x: at.x.toFixed(1), z: at.z, wide: new THREE.Vector3().setFromMatrixColumn(m, 0).length() };
  }).filter((f) => f.z > 50);
  let was = 'run';
  for (let i = 0; i < 60 * 45 && !(c.fly.state === 'run' && was !== 'run'); i++) { was = c.fly.state; frame(); }
  assert.ok(c.fly.state === 'run' && was !== 'run', 'she launches');
  assert.equal(wide.size, 3);
  const lengths = [];
  for (let i = 0; i < 18; i++) frame();
  lengths.push(long());
  const at = cores();
  for (let i = 0; i < 60; i++) { frame(); lengths.push(long()); }
  assert.ok(lengths[0] >= 0.95 * Math.max(...lengths), `${lengths[0]} of ${Math.max(...lengths)}`);
  assert.equal(new Set(at.map((f) => f.x)).size, 3, JSON.stringify(at));
  for (const f of at) assert.ok(f.wide <= wide.get(f.x) + 1e-6, `${f.wide} in a mouth ${wide.get(f.x)}`);
  for (let i = 0; i < 60 * 45 && c.fly.state !== 'glide'; i++) frame();
  for (let i = 0; i < 60; i++) frame();
  assert.equal(cores().length, 0, 'none as she glides');
});

test('a gun on a mark lies on it as its shot leaves, its bore lit, and its light starts at the muzzle as it is drawn, no wider than that', () => {
  const { c, ship, frame, root } = called(), { state, object } = ship, seen = new Set(), most = GUNS.map(() => 0), to = new THREE.Vector3(), at = new THREE.Vector3(), m = new THREE.Matrix4();
  let burnt = 0, parted = 0, kicked = 0;
  for (let i = 0; i < 60 * 90 && !(burnt && parted > 0.99 && kicked && seen.size > 2); i++) {
    frame();
    c.arms.guns.forEach((g, k) => { if (g.on && g.lit === 1) seen.add(k); most[k] = Math.max(most[k], state.bores[k]); kicked = Math.max(kicked, state.guns[k].kick); });
    assert.equal(state.parted, c.arms.pose.parted);
    if (state.spark > 0.9) parted = Math.max(parted, state.parted);
    const lines = root.children.find((o) => o.name === 'lines'), burning = c.arms.lines.filter((l) => l.phase === 'burn' && l.ship.of !== 'prow');
    burning.forEach((shot) => {
      const k = GUNS.findIndex((g) => g.name === shot.ship.of), aim = aimOf(k, to.copy(c.arms.guns[k].to).sub(object.position).applyQuaternion(object.quaternion.clone().invert()).divideScalar(UNIT), state.act);
      assert.ok(Math.hypot(aim.yaw - state.guns[k].yaw, aim.pitch - state.guns[k].pitch) < 0.06, `gun ${k} lies ${aim.yaw - state.guns[k].yaw} off as it burns`);
      seen.add(k);
      burnt++;
      muzzleAt(k, 0, state.act, state.guns[k], at).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
      let near = Infinity;
      for (let n = 0; n < lines.count; n++) {
        lines.getMatrixAt(n, m);
        near = Math.min(near, at.distanceTo(to.setFromMatrixPosition(m)));
        assert.ok(to.setFromMatrixScale(m).x <= boreOf(k) * UNIT, 'no wider than its bore');
      }
      assert.ok(near < 1e-3, `it starts ${near} off the muzzle`);
    });
  }
  assert.ok(burnt && parted > 0.99 && kicked > 0.1 && seen.size > 2, `burnt ${burnt}, parted ${parted}, kicked ${kicked}, guns ${[...seen]}`);
  for (const k of seen) assert.ok(most[k] >= 1, `gun ${k}'s bore came to ${most[k]}`);
});

/** The nose's shot whole, from a cruiser on you: `each(shot, frame number)` after every frame of it. */
function strikes(kit, each) {
  const { c, frame } = kit;
  let seen = 0;
  for (let i = 0; i < 60 * 240; i++) {
    frame();
    const shot = c.arms.lines.find((l) => l.ship.of === 'prow');
    if (shot) each(shot, seen++); else if (seen) return seen;
  }
  return seen;
}
const lightOf = (root) => root.children.find((o) => o.name === 'rogue lightning');
/** Every corner laid this frame: its place, its kind and half as wide as its haze may be. */
function* corners(mesh) {
  const { position, shape, size } = mesh.geometry.attributes, p = new THREE.Vector3();
  for (let i = 0; i < (mesh.visible ? (mesh.geometry.drawRange.count / 6) * 4 : 0); i++) yield { p: p.fromBufferAttribute(position, i), kind: shape.getZ(i), light: shape.getW(i), wide: size.getX(i) * (shape.getZ(i) < 0.5 ? 9 : 1) };
}

test('its lightning warns by a thin thread, then strikes once: from the nose as it is drawn, by where the shot goes, no wider than its bore, dying down and gone', () => {
  const kit = called(), { ship, root } = kit, { state, object } = ship, nose = new THREE.Vector3(), way = new THREE.Vector3(), off = new THREE.Vector3(), phases = {}, burn = [];
  const total = strikes(kit, (shot) => {
    noseAt(state.act, nose).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
    way.copy(shot.to).sub(nose).normalize();
    let near = Infinity, far = 0, light = 0, strays = 0;
    for (const { p, light: k, wide } of corners(lightOf(root))) {
      off.copy(p).sub(nose);
      const along = off.dot(way);
      assert.ok(wide <= NOSE_BORE * UNIT + 1e-6, `${wide} wide`);
      near = Math.min(near, off.length());
      if (along < 1) continue; // (the arcs in its jaws)
      light = Math.max(light, k);
      far = Math.max(far, along);
      strays = Math.max(strays, off.addScaledVector(way, -along).length());
    }
    assert.ok(near < 1e-3 && far > 100, `from ${near} off the nose to ${far}`);
    phases[shot.phase] = Math.max(phases[shot.phase] ?? 0, strays);
    if (shot.phase === 'burn') burn.push(light);
  });
  assert.ok(total > 0, 'it was fired');
  assert.ok(phases.follow < 1 && phases.hold < 1, `the thread lies on its line: ${JSON.stringify(phases)}`);
  assert.ok(phases.burn > 1 && phases.burn < 5 * NOSE_BORE * UNIT, `jagged, and forked: ${phases.burn}`);
  assert.ok(burn.length >= 11 && burn.length <= 13, `${burn.length} frames`);
  burn.slice(1).forEach((k, i) => assert.ok(k <= burn[i] * 1.15, 'one flash, dying down'));
});

test('the light in its opened nose stays between the prongs: never before their ends, never outside them', () => {
  const { c, ship, root, frame } = called(), { state, object } = ship, p = new THREE.Vector3(), end = new THREE.Vector3(), back = new THREE.Quaternion();
  let seen = 0;
  for (let i = 0; i < 60 * 90 && seen < 60; i++) {
    frame();
    if (!(state.spark > 0.5) || c.arms.lines.some((l) => l.ship.of === 'prow')) continue;
    const front = Math.min(...PRONGS.map((q) => prongEnd(q, state.parted, end).z)) + drawnIn(state.act), side = Math.max(...PRONGS.map((q) => Math.abs(prongEnd(q, state.parted, end).x)));
    back.copy(object.quaternion).invert();
    for (const corner of corners(lightOf(root))) {
      p.copy(corner.p).sub(object.position).applyQuaternion(back).divideScalar(UNIT);
      assert.ok(p.z > front - 1e-4 && p.z < PROW.hinge + drawnIn(state.act) + 2 && Math.abs(p.x) < side + 1.2, `at ${p.toArray()}`);
      seen++;
    }
  }
  assert.ok(seen >= 60, `${seen} seen`);
});

test('a ship it shocked has small sparks over its hull for as long as that lasts, and none after', () => {
  const hull = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8)), kit = called((ship) => { hull.position.copy(ship.flight.position); return hull; }), { sim, root, frame } = kit;
  frame();
  const none = () => [...corners(lightOf(root))].length;
  assert.equal(none(), 0);
  sim.shocks.push({ who: sim.player, by: kit.c, left: 1, next: 0.5 });
  let lit = 0;
  while (sim.shocks.length && lit < 200) {
    frame();
    if (!sim.shocks.length) break;
    lit++;
    let any = 0;
    for (const { p, wide } of corners(lightOf(root))) { any++; assert.ok(p.distanceTo(hull.position) < 8 && wide < 0.5, `${p.distanceTo(hull.position)} off`); }
    assert.ok(any > 0);
  }
  assert.ok(lit > 50 && lit < 70, `${lit} frames`);
  assert.equal(none(), 0);
});

test('its lightning and its sparks are laid without making anything', () => {
  const hull = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8)), kit = called(() => hull), { sim, c, fight, frame } = kit;
  let shot = null;
  for (let i = 0; i < 60 * 240 && !shot; i++) { frame(); shot = c.arms.lines.find((l) => l.ship.of === 'prow' && l.phase === 'hold'); }
  assert.ok(shot, 'it was fired');
  sim.shocks.push({ who: sim.player, by: c, left: 9, next: 0.5 });
  for (const phase of ['hold', 'burn']) {
    Object.assign(shot, { phase, t: 0.1 });
    const made = madeBy(() => fight.sync(DT, 1, EYE));
    assert.ok(made < 0.2, `${made} a frame (${phase})`);
  }
});
