// The rogues' cruiser drawn from the sim (src/render/cruiserfight.js): it stands and opens as it flies, a part shot off comes away as a piece
// of its own, it comes apart in three at its end, and once gone it is taken down with no show of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DYING } from '../src/gen/cruiserplan.js';
import { GUNS, NOSE_BORE, PEAKS, PROW, UNIT, aimOf, boreOf, drawnIn, muzzleAt, noseAt, peakAt, prongEnd, PRONGS } from '../src/gen/roguecruiserplan.js';
import { boltShape, createEffects } from '../src/render/effects.js';
import { createRogueCharge, warned } from '../src/render/roguecharge.js';
import { FLIGHT } from '../src/sim/roguecruiserflight.js';
import { JET } from '../src/render/roguerockets.js';
import { LIGHT } from '../src/sim/roguecruiserguns.js';
import { madeBy } from './madekit.js';
import { EYE, balled, called, firing, room, stood } from './roguecruiserlook.js';
import { DT, controls } from './simkit.js';

const { createCruisers } = await import('../src/render/cruiser.js');
const { thornAt } = await import('../src/render/thornrow.js');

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
  const waits = root.getObjectByName('cruiser sheath'), sides = new Set();
  assert.ok(root.children.length === 2 && root.children.every((o) => !o.visible && o.userData.waits) && cruisers.ships.length === 0, 'she and her fire');
  waits.traverse((o) => { if (o.material?.userData.u) sides.add(o.material.side); });
  assert.ok(sides.has(THREE.DoubleSide) && sides.size === 2, 'her hull whole, and torn');
  const ship = cruisers.add('sheath', { position: new THREE.Vector3(1, 2, 3), quaternion: new THREE.Quaternion() });
  assert.ok(ship.object === waits && waits.visible && ship.draws === 2);
  cruisers.remove(ship);
  assert.equal(waits.parent, null);
});

test('one call ahead makes all she is drawn with, unseen till she comes: nothing is added to the scene, or to be compiled, as she arrives and fires', () => {
  const kit = called({ ahead: true }), { root, frame, sim } = kit, names = ['cruiser sheath', 'lines', 'rogue lightning', "the rogues' great rockets", 'crescent beams', 'crescent beams meet', 'wreckfire'];
  const all = () => { const out = new Set(); root.traverse((o) => { if (o.material) out.add(o); }); return out; };
  for (const name of names) {
    const o = root.getObjectByName(name);
    assert.ok(o && !o.visible && o.userData.waits, `${name} waits unseen`);
    if (o.isInstancedMesh) assert.ok(o.count > 0, `${name}: one of it is drawn as it is made ready`);
  }
  const before = all();
  for (let i = 0; i < 5; i++) frame();
  assert.ok(names.every((name) => !root.getObjectByName(name).visible), 'and it stays unseen');
  for (const name of names) { // (the warming draw is some frames off: what it is to draw is still there)
    const o = root.getObjectByName(name), drawn = o.isInstancedMesh ? o.count : o.geometry?.drawRange.count;
    assert.ok(o.isGroup || drawn === undefined || drawn > 0, `${name}: nothing left of it to draw, frames on`);
  }
  kit.call();
  const { c } = kit;
  for (let i = 0; i < 60 * 40; i++) {
    if (!c.arms.now.length && c.fly.act >= 1 && i % 240 === 0) c.arms.now = [{ name: ['great', 'rockets', 'lightning'][(i / 240) % 3], wait: 0, mark: sim.player, begun: false, struck: false, lines: [], gun: -1, t: 0 }];
    frame();
  }
  assert.ok(root.getObjectByName('cruiser sheath').visible && root.getObjectByName('lines').visible);
  assert.deepEqual([...all()].filter((o) => !before.has(o)).map((o) => o.name), []);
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
  for (let i = 0; i < 60 * 240 && !(burnt && parted > 0.99 && kicked && seen.size > 2); i++) {
    frame();
    c.arms.guns.forEach((g, k) => { if (g.on && g.lit === 1) seen.add(k); most[k] = Math.max(most[k], state.bores[k]); kicked = Math.max(kicked, state.guns[k].kick); });
    assert.equal(state.parted, c.arms.pose.parted);
    if (state.spark > 0.9) parted = Math.max(parted, state.parted);
    const lines = root.children.find((o) => o.name === 'lines'), burning = c.arms.lines.filter((l) => l.phase === 'burn' && l.spec === LIGHT);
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

/** The attacks `these` ([name, seconds it waits first]) begun on `mark`, if none is on and there is time for them: whether they are. */
function starts({ arms, fly }, mark, these) {
  Object.assign(arms, { rest: 9 });
  if (arms.now.length || fly.state !== 'glide' || fly.act < 1 || fly.stay - fly.since <= 5) return false;
  Object.assign(arms, { yours: true, now: these.map(([name, wait]) => ({ name, wait, mark, begun: false, struck: false, lines: [], gun: -1, t: 0 })) });
  return true;
}
/** `kit`'s cruiser, let do nothing but `name`, at you, until `done()`. */
function only({ sim, c, frame }, name, done) {
  for (let i = 0; i < 60 * 90; i++) {
    starts(c, sim.player, [[name, 0]]);
    frame();
    if (done()) return true;
  }
  return false;
}

test('a row of thorns is seen before it comes: out of the barrel as it is drawn, no wider than that, along the ways its thorns then take; and laid without making anything', () => {
  const kit = called(), { sim, c, ship, root, fight, frame } = kit, { state, object } = ship, { row, guns } = c.arms, from = new THREE.Vector3(), at = new THREE.Vector3(), m = new THREE.Matrix4(), size = new THREE.Vector3();
  const lines = () => root.children.find((o) => o.name === 'lines'), muzzle = () => muzzleAt(row.gun, 0, state.act, state.guns[row.gun], from).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
  /** How far the row laid now reaches from the muzzle, and how bright it is at most; it starts there and holds to its thorns' ways. */
  const seen = () => {
    let near = Infinity, far = 0, bright = 0;
    muzzle();
    for (let n = 0; n < lines().count; n++) {
      lines().getMatrixAt(n, m);
      assert.ok(size.setFromMatrixScale(m).x <= boreOf(row.gun) * UNIT, 'no wider than its bore');
      const long = size.z, off = at.setFromMatrixPosition(m).distanceTo(from);
      near = Math.min(near, off);
      far = Math.max(far, at.addScaledVector(size.setFromMatrixColumn(m, 2).normalize(), long).distanceTo(from));
      bright = Math.max(bright, lines().instanceColor.getY(n));
    }
    assert.ok(near < 1e-3, `it starts ${near} off the muzzle`);
    return { far, bright };
  };
  assert.ok(only(kit, 'thorns', () => row.fill > 0.2 && guns[row.gun].on), 'it warned');
  const early = seen(), whole = from.distanceTo(row.at);
  assert.ok(early.far < 0.4 * whole, `it grows out of the barrel: ${early.far} of ${whole}`);
  const made = madeBy(() => fight.sync(DT, 1, EYE));
  assert.ok(made < 0.2, `${made} a frame`);
  assert.ok(only(kit, 'thorns', () => row.fill === 1 && c.arms.now[0].t > 1.1), 'it lay still');
  const held = seen(), reach = from.distanceTo(row.at), thorns = () => { const out = []; sim.projectiles.forEachActive((p) => { if (p.kind === 'rowthorn') out.push(p); }); return out; };
  assert.ok(held.far >= reach * 0.99 && held.bright > 1.3 * early.bright, `all the way, and brighter: ${held.far} of ${reach}, ${early.bright} to ${held.bright}`);
  assert.ok(only(kit, 'thorns', () => thorns().length > 0), 'it was thrown');
  const thrown = thorns(), laid = { at: row.at.clone(), across: row.across.clone(), flies: row.flies };
  muzzle();
  let wide = 0;
  for (let t = 0; t < laid.flies * 0.8; t += DT) {
    for (const p of thrown) {
      let off = Infinity;
      for (let k = 0; k < 9; k++) for (const u of [t, t + DT]) off = Math.min(off, thornAt(laid, from, k, u / laid.flies, at).distanceTo(p.pos));
      assert.ok(off < 3, `a thorn ${off} off the ways shown, ${t} s on`);
    }
    wide = Math.max(wide, thrown[0].pos.distanceTo(thrown[thrown.length - 1].pos));
    c.arms.now = [];
    frame();
  }
  assert.ok(wide > 40, `they spread: ${wide}`);
  assert.equal(row.fill, 0);
  assert.equal(lines().count, 0, 'none of it once they fly');
});

test('a great shot and a volley warn in orange down thin lines out of the very barrels they leave, flash no wider than those, and kick their gun; laid without making anything', () => {
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), at = new THREE.Vector3(), from = new THREE.Vector3(), way = new THREE.Vector3(), hue = new THREE.Color(), bore = boreOf(1) * UNIT;
  for (const [name, count] of [['great', 1], ['volley', 4]]) {
    const kit = called(), { c, ship: { object, state }, root, fight } = kit, barrels = new Set(), phases = new Set(), lines = () => root.children.find((o) => o.name === 'lines');
    let kicked = 0, most = 0, flashed = 0;
    const looks = () => {
      kicked = Math.max(kicked, state.guns[1].kick, state.guns[3].kick);
      const up = c.arms.lines.filter((l) => l.ship.of !== 'prow');
      most = Math.max(most, up.length);
      for (const shot of up) {
        const gun = GUNS.findIndex((g) => g.name === shot.ship.of);
        phases.add(shot.phase);
        let near = Infinity;
        for (const b of [0, 1]) {
          muzzleAt(gun, b, state.act, state.guns[gun], from).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
          for (let n = 0; n < lines().count; n++) {
            lines().getMatrixAt(n, m);
            const wide = size.setFromMatrixScale(m).x, long = size.z, off = at.setFromMatrixPosition(m).distanceTo(from);
            way.setFromMatrixColumn(m, 2).normalize();
            assert.ok(wide <= (shot.phase === 'burn' ? bore : 0.3) || up.some((l) => l.phase === 'burn'), `${wide} wide`);
            assert.ok(wide <= bore);
            lines().getColorAt(n, hue);
            assert.ok(hue.r > 2 * hue.b && hue.r > hue.g, 'orange');
            if (off > 1e-3 || way.angleTo(shot.dir) > 0.08) continue;
            near = off;
            barrels.add(gun * 2 + b);
            if (wide > 0.3) { flashed++; assert.ok(long < 20, `a flame ${long} long`); }
          }
        }
        if (shot.phase !== 'burn' || shot.t > 0.1) assert.ok(near < 1e-3, `${name}: none out of its barrel as it ${shot.phase}s`);
      }
    };
    let begun = false;
    assert.ok(only(kit, name, () => { looks(); begun ||= c.arms.lines.length > 0; return begun && !c.arms.lines.length; }), name);
    for (const phase of ['hold', 'burn']) assert.ok(phases.has(phase), phase);
    assert.equal(most, count);
    assert.equal(barrels.size, count, `${[...barrels]}`);
    assert.ok(kicked > 0.5 && flashed, `kicked ${kicked}, flashed ${flashed}`);
    assert.ok(only(kit, name, () => c.arms.lines.length === count), 'again');
    const made = madeBy(() => fight.sync(DT, 1, EYE));
    assert.ok(made < 0.2, `${made} a frame`);
  }
});

test('its slug and its shells are orange, inside their barrel, the way they fly and never behind its mouth; and a rail driver keeps its violet', () => {
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), way = new THREE.Vector3(), corner = new THREE.Vector3(), hue = new THREE.Color();
  for (const [name, kind] of [['great', 'slug'], ['volley', 'laneshell']]) {
    const kit = called(), { sim } = kit, scene = new THREE.Scene(), fx = createEffects(scene), mine = [];
    const flying = () => { mine.length = 0; sim.projectiles.forEachActive((b) => { if (b.kind === kind) mine.push(b); }); return mine; };
    assert.ok(only(kit, name, () => flying().length > 0), name);
    for (let t = 0; t < 0.4; t += DT) {
      fx.syncBolts({ max: sim.projectiles.max, forEachActive: (each) => flying().forEach(each) });
      for (const layer of ['boltGlow', 'boltCore']) {
        const mesh = scene.getObjectByName(layer), box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
        mine.forEach((b, i) => {
          mesh.getMatrixAt(i, m);
          assert.ok(size.setFromMatrixScale(m).x * (box.max.x - box.min.x) <= 2 * boreOf(1) * UNIT);
          assert.ok(way.setFromMatrixColumn(m, 2).normalize().angleTo(corner.copy(b.vel)) < 0.01);
          assert.ok(corner.set(0, 0, box.min.z).applyMatrix4(m).sub(b.origin).dot(way) > -0.8);
          mesh.getColorAt(i, hue);
          assert.ok(hue.r > hue.g && hue.g > hue.b, 'orange');
        });
      }
      sim.step(DT, controls(sim));
    }
  }
  const rail = boltShape('slug', 'enemy');
  assert.ok(rail.color.b > rail.color.r);
});

test('its two great rockets are as thick as their barrels and no thicker, nose on, their flame behind them and inside their own width; both muzzles glow first; each bursts once', () => {
  const kit = called(), { root, counts, sim, frame, ship } = kit, mesh = () => root.getObjectByName("the rogues' great rockets");
  const mine = [], m = new THREE.Matrix4(), way = new THREE.Vector3(), at = new THREE.Vector3(), size = new THREE.Vector3(), bore = boreOf(1) * UNIT;
  const flying = () => { mine.length = 0; sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.clearOf?.rogue) mine.push(o); }); return mine; };
  let glow = 0;
  assert.ok(only(kit, 'rockets', () => { const a = kit.c.arms.now.find((x) => x.name === 'rockets' && x.gun >= 0); if (a && !flying().length) glow = Math.max(glow, ship.state.bores[a.gun]); return flying().length > 0; }));
  assert.ok(glow > 0.8, `its muzzles glow first (${glow})`);
  assert.equal(mine.length, 2, 'both barrels');
  const box = new THREE.Box3().setFromBufferAttribute(mesh().geometry.attributes.position).getSize(new THREE.Vector3());
  let most = 0;
  const left = mine[0].pos.clone();
  for (let t = 0; t < 7.5 && flying().length; t += DT) {
    mesh().getMatrixAt(0, m);
    if (mine[0].pos.distanceTo(left) < box.z * size.setFromMatrixScale(m).z) assert.ok(!counts.smoke, 'no smoke in the barrel: it begins a length behind');
    assert.equal(mesh().count, mine.length);
    mine.forEach((o, i) => {
      mesh().getMatrixAt(i, m);
      size.setFromMatrixScale(m).multiply(box);
      assert.ok(size.x <= 2 * bore && size.x > 1.4 * bore, `${size.x} wide, its barrel ${2 * bore}`);
      assert.ok(at.setFromMatrixPosition(m).distanceTo(o.pos) < 1e-3 && way.setFromMatrixColumn(m, 2).negate().normalize().angleTo(at.copy(o.vel)) < 0.01);
    });
    most = Math.max(most, mine.length);
    if (t > 0.5 && t < 0.52) assert.ok(madeBy(() => kit.fight.sync(DT, 1, EYE)) < 0.2, 'nothing is made a frame');
    frame();
  }
  assert.ok(counts.smoke > 0 && JET.wide <= 1 && JET.heart < JET.wide);
  frame();
  assert.equal(mesh().visible, flying().length > 0);
});

test('a peak\'s thin warning line is drawn at 3% of full or not at all: fainter, it only showed as it cut across the prow', () => {
  const charge = createRogueCharge(new THREE.Group()), object = new THREE.Object3D(), state = { act: 0, peaks: [0, 0] }, drawn = [];
  const fly = { charging: true, state: 'shuts', since: 0, from: new THREE.Vector3(), pos: new THREE.Vector3(), line: new THREE.Vector3(0, 0, -1) };
  const c = { alive: true, fly, gone: new Set(), flight: { position: new THREE.Vector3() }, arms: { lines: [] } };
  const lines = { add: (from, to, color, wide, near) => { if (near === 60) drawn.push(color.g / 1.15); } }; // (the peaks' own: the one on ahead fades past your eye)
  for (let since = 0; since <= FLIGHT.shuts + FLIGHT.beat; since += 0.02) for (let act = 0.3; act <= 0.46; act += 0.01) for (const off of [0, 0.19, 0.2]) {
    fly.since = since; state.act = act; object.rotation.y = off;
    charge.add({ c, ship: { object, state } }, lines);
  }
  assert.ok(drawn.length > 100 && Math.max(...drawn) > 0.9, `${drawn.length} drawn, at most ${Math.max(...drawn)}`);
  assert.ok(Math.min(...drawn) >= 0.03 - 1e-9, `${Math.min(...drawn)}`);
});

test('its charge: its peaks light one after another before its beams do, which run from both as drawn to the one point ahead, no wider at heart than their mouths, and are gone with the sim\'s; a peak shot off is dark', () => {
  const kit = called(), { root, c, frame, ship, fight } = kit, { state, object } = ship, rods = () => root.getObjectByName('crescent beams');
  assert.ok(only(kit, 'charge', () => c.fly.charging && c.fly.state === 'shuts'));
  let first = 0, burned = 0, was = 0;
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), mouth = new THREE.Vector3(), size = new THREE.Vector3(), burning = () => c.arms.lines.filter((l) => l.ship.of.startsWith('peak') && l.phase === 'burn');
  for (let i = 0; i < 60 * 14 && c.fly.charging; i++) {
    frame();
    const lit = burning(), up = warned(c);
    if (!c.fly.charging) break;
    assert.equal(rods().visible, lit.length > 0);
    assert.ok(rods().material.uniforms.uDown.value < 0.6, 'dimmed down their length, or the ship behind them is lost');
    assert.ok(up >= was - 1e-6 && state.peaks[0] >= state.peaks[1], 'one after another');
    was = up;
    if (state.peaks[0] > 0.95 && state.peaks[1] < 0.2) first++;
    if (!lit.length) continue;
    assert.ok(state.peaks[1] > 0.95 && rods().count === lit.length);
    if (burned++ === 5) assert.ok(madeBy(() => fight.sync(DT, 1, EYE)) < 0.2, 'nothing is made a frame');
    lit.forEach((l, k) => {
      rods().getMatrixAt(k, m);
      const n = PEAKS.findIndex((p) => p.name === l.ship.of);
      assert.ok(at.setFromMatrixPosition(m).distanceTo(peakAt(n, state.act, mouth).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position)) < 1e-3, 'from its mouth as drawn');
      assert.ok(at.set(0, 0, 1).applyMatrix4(m).distanceTo(l.at) < 1, 'to where they meet');
      assert.ok(size.setFromMatrixScale(m).x * 0.34 <= PEAKS[n].r * UNIT, 'its heart inside its mouth');
    });
  }
  // (its beams end for good once it has turned off its line: some 14 frames here, where they used to burn on as it turned)
  assert.ok(first > 3 && burned > 10, `${first} frames with only the first lit, ${burned} burning`);
  assert.ok(!rods().visible);
  for (let i = 0; i < 3; i++) frame();
  assert.deepEqual(state.peaks, [0, 0]);
});

test('its thorns and its spit are drawn apart and small: out of their own barrel, never wider than it, each the way it flies, a row dim till it has parted', () => {
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), way = new THREE.Vector3(), corner = new THREE.Vector3(), at = new THREE.Vector3();
  for (const [name, kind] of [['thorns', 'rowthorn'], ['spit', 'rogueacid']]) {
    const kit = called(), { sim } = kit, scene = new THREE.Scene(), fx = createEffects(scene), mine = [];
    const flying = () => { mine.length = 0; sim.projectiles.forEachActive((b) => { if (b.kind === kind) mine.push(b); }); return mine; };
    assert.ok(only(kit, name, () => flying().length > 0), name);
    const born = new Map(), bore = boreOf(4) * UNIT, light = [];
    let parted = 0;
    for (let t = 0; t < 1.2; t += DT) {
      fx.syncBolts({ forEachActive: (each) => flying().forEach(each) });
      for (const layer of ['boltGlow', 'boltCore']) {
        const mesh = scene.getObjectByName(layer), box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
        assert.equal(mesh.count, mine.length);
        mine.forEach((b, i) => {
          const from = born.get(b) ?? born.set(b, b.origin.clone()).get(b), flown = b.pos.distanceTo(from);
          mesh.getMatrixAt(i, m);
          size.setFromMatrixScale(m);
          assert.ok(size.x * (box.max.x - box.min.x) <= bore, `${layer} of ${kind}: ${size.x * (box.max.x - box.min.x)}`);
          assert.ok(way.setFromMatrixColumn(m, 2).normalize().angleTo(at.copy(b.vel)) < 0.01, 'the way it flies');
          if (kind === 'rogueacid' && layer === 'boltGlow') assert.ok(size.x * (box.max.x - box.min.x) > 1.5, 'thick enough to be drawn steadily from far off');
          if (kind === 'rogueacid') assert.ok(size.z * (box.max.z - box.min.z) > 4 * size.x * (box.max.x - box.min.x), 'a long drop, not a square dot');
          if (kind !== 'rowthorn') return;
          assert.ok(corner.set(0, 0, box.min.z).applyMatrix4(m).sub(from).dot(way) > -0.4, 'nothing of it behind its muzzle'); // (it is a step on its way as it is first seen)
          if (layer === 'boltGlow') { if (flown < 10) light.push(mesh.instanceColor.getY(i)); else if (flown > 60) assert.ok(mesh.instanceColor.getY(i) > 3 * Math.max(...light)); }
          if (i && flown > 60) { parted++; assert.ok(b.pos.distanceTo(mine[i - 1].pos) > 3 * size.x * (box.max.x - box.min.x), 'dark between them'); }
        });
      }
      kit.c.arms.now = [];
      sim.step(DT, controls(sim));
    }
    assert.ok(kind !== 'rowthorn' || (parted > 100 && light.length), `${parted}`);
  }
});

test("its acid has drops of its own: a sprayer's of yours, of an enemy's and turned back are drawn short, as before", () => {
  for (const owner of ['player', 'enemy', 'wing']) {
    const drop = boltShape('rogueacid', owner), spray = boltShape('spray', owner);
    assert.deepEqual(spray.scale, [1.2, 1.2, 3], owner);
    assert.ok(drop.scale[2] > 2 * spray.scale[2] && drop.glow.g < spray.glow.g, owner);
  }
});

test('a drop of its acid coming at your eye loses its glow over the last 120 units, and its core shrinks and dims over the last 60', () => {
  const scene = new THREE.Group(), fx = createEffects(scene), camera = new THREE.PerspectiveCamera(), m = new THREE.Matrix4(), size = new THREE.Vector3();
  camera.position.set(0, 0, 400);
  fx.update(0, 720, camera);
  const seen = (name, away) => {
    fx.syncBolts({ max: 1, forEachActive: (fn) => fn({ kind: 'rogueacid', owner: 'enemy', drawn: 1, pos: new THREE.Vector3(0, 0, 400 - away), vel: new THREE.Vector3(0, 0, 300) }) });
    const mesh = scene.getObjectByName(name);
    mesh.getMatrixAt(0, m);
    return { lit: mesh.instanceColor.array[1], size: size.setFromMatrixScale(m).clone() };
  };
  const far = seen('boltGlow', 500);
  assert.equal(seen('boltGlow', 125).lit, far.lit, 'whole till it is near');
  assert.ok(seen('boltGlow', 60).lit < 0.5 * far.lit && seen('boltGlow', 60).lit > seen('boltGlow', 30).lit && seen('boltGlow', 5).lit < 0.02 * far.lit, 'and gone as it reaches you');
  const core = seen('boltCore', 500);
  for (const away of [100, 60]) assert.deepEqual(seen('boltCore', away), core, `as it is at ${away}`);
  const half = seen('boltCore', 30), last = seen('boltCore', 5);
  assert.ok(half.size.z < 0.6 * core.size.z && half.size.x < 0.6 * core.size.x && half.lit < 0.3 * core.lit, 'half the size and dim half way in');
  assert.ok(last.size.z < 0.1 * core.size.z && last.lit < 0.02 * core.lit, 'nothing large or white crosses the view');
});

test('its acid splashes a few green drops off you, small and soon gone, none of them toward your eye', () => {
  const scene = new THREE.Group(), fx = createEffects(scene), camera = new THREE.PerspectiveCamera(), at = new THREE.Vector3(0, 0, 0);
  camera.position.set(0, 0, 14);
  const light = scene.getObjectByName('light'), { position, aColor, aSize } = light.geometry.attributes;
  const drops = () => Array.from(aSize.array.keys()).filter((i) => aSize.array[i] > 0);
  fx.update(0, 720, camera);
  for (let n = 0; n < 20; n++) {
    fx.acidSplash(at);
    fx.update(0.1, 720, camera);
    for (const i of drops()) assert.ok(position.array[i * 3 + 2] <= 1e-6, `${position.array[i * 3 + 2]} toward the eye`);
    fx.update(0.3, 720, camera);
    assert.equal(drops().length, 0, 'gone in under 0.4 s');
  }
  fx.acidSplash(at);
  fx.update(0.01, 720, camera);
  assert.ok(drops().length >= 3 && drops().length <= 8, `a few: ${drops().length}`);
  for (const i of drops()) assert.ok(aSize.array[i] < 0.7 && aColor.array[i * 3 + 1] > 2 * aColor.array[i * 3] && aColor.array[i * 3 + 1] > 2 * aColor.array[i * 3 + 2], 'small and acid green');
  fx.update(0.4, 720, camera);
  fx.acidSplash(new THREE.Vector3(0, 0, 11));
  fx.update(0.01, 720, camera);
  assert.equal(drops().length, 0, 'none before your eye');
});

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
    if (shot.phase === 'hold') { // it runs on past you, where your eye is: there it is all but gone
      const mark = kit.c.arms.now.find((a) => a.lines.includes(shot)).mark.flight.position.distanceTo(nose);
      let before = 0, past = 0;
      for (const { p, kind, light: k } of corners(lightOf(root))) {
        if (kind > 0.5) continue;
        const from = p.distanceTo(nose);
        if (from > 20 && from < mark - 5) before = Math.max(before, k); else if (from > mark + 20) past = Math.max(past, k);
      }
      assert.ok(past < 0.1 * before, `${before} before its mark, ${past} past it`);
    }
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
  for (let i = 0; i < 60 * 240 && seen < 60; i++) {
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

test("its lamps' light is whole as far as whom it is on, ends there if it burns them, and else is from there on, where your eye is, gone but from far off", () => {
  const { c, root, frame } = called(), lines = () => root.children.find((o) => o.name === 'lines'), at = new THREE.Vector3(), way = new THREE.Vector3(), m = new THREE.Matrix4();
  for (const phase of ['hold', 'burn']) {
    let shot = null;
    for (let i = 0; i < 60 * 180 && !shot; i++) { frame(); shot = c.arms.lines.find((l) => l.phase === phase && c.arms.now.some((a) => a.name === 'lamps' && a.lines.includes(l))); }
    assert.ok(shot, phase);
    const mark = c.arms.now.find((a) => a.lines.includes(shot)).mark.flight.position, near = lines().geometry.getAttribute('aNear');
    const laid = c.arms.lines.map((l) => new THREE.Line3(l.from, l.to)), on = new THREE.Vector3(), end = new THREE.Vector3();
    let past = 0, out = 0, aside = 0;
    for (let n = 0; n < lines().count; n++) {
      lines().getMatrixAt(n, m);
      at.setFromMatrixPosition(m);
      way.setFromMatrixColumn(m, 2);
      end.copy(at).add(way);
      if (near.getX(n) < 100 && end.distanceTo(shot.from) > out) { out = end.distanceTo(shot.from); aside = Math.min(...laid.map((line) => end.distanceTo(line.closestPointToPoint(end, false, on)))); }
      // (measured along the light: a line laid still is flown off sideways, and ends as far out as whom it was on)
      const dir = way.clone().normalize(), along = (p) => Math.abs(p.clone().sub(mark).dot(dir));
      const begins = along(at), ends = along(at.clone().add(way));
      if (near.getX(n) < 100) assert.ok(ends < 12, `it ends ${ends} short of or past its mark`);
      else { past++; assert.ok(begins < 12 && near.getX(n) >= 300, `past it, from ${begins} off`); }
    }
    assert.equal(past === 0, shot.struck.size > 0, `${phase}: ${past} past it`); // (it burns whoever is first on it, and nobody behind)
    assert.ok(aside < 2, `its far end ${aside} to the side of its line`); // (its own: two are laid)
  }
});

test('a ship it shocked has small sparks over its hull for as long as that lasts, and none after', () => {
  const hull = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8)), kit = called({ hull: (ship) => { hull.position.copy(ship.flight.position); return hull; } }), { sim, root, frame } = kit;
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
  const hull = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8)), kit = called({ hull: () => hull }), { sim, c, fight, frame } = kit;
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

test('nothing it fires is drawn through its own nose, a fin or another gun of its own', () => {
  const seen = new Set();
  for (const [sector, seed, left, turns] of [[8, 2, 0.3, 0], [8, 5, 0.3, 1], [12, 3, 0.3, 1], [12, 107, 0.3, 0]]) {
    const kit = called({ sector, seed }), { sim, c, ship, frame } = kit, side = new THREE.Vector3();
    let charged = false; // the rarest is put in once at the end, with the lightning it comes with
    for (let i = 0; i < 60 * 60; i++) {
      c.dmg.hull = left * c.dmg.hullMax;
      frame(true, { throttle: 1, ...(turns && { aimDir: side.set(1, 0, 0).applyQuaternion(sim.player.flight.quaternion) }) });
      if (!charged && i > 60 * 30 && !starts(c, sim.player, [['lightning', 0], ['charge', 1]])) charged = c.fly.charging;
      if (i % 6) continue;
      const drawn = firing(kit);
      if (!drawn.length) continue;
      const tris = balled(stood(ship.state, { gone: [...c.gone] }));
      for (const { a, b, own } of drawn) {
        const others = tris.filter((t) => !own || !(t.part.startsWith(own) || (own === 'prow' && t.part.startsWith('prong'))));
        room(a, b, others, (t) => assert.fail(`sector ${sector}, seed ${seed}, ${(i / 60).toFixed(1)} s, ${c.arms.now.map((n) => n.name)}: out of ${own ?? 'the air'} through ${t.part}`));
        seen.add(own);
      }
    }
  }
  for (const own of ['gun 1', 'gun 2', 'gun 3', 'gun 4', 'gun 5', 'peak 1', 'peak 2', 'prow']) assert.ok(seen.has(own), `${own} never fired`);
});

test('asleep it is drawn dark, no flame and no gun light; awake the light comes up over a second and a half, then its engines light', () => {
  const { sim, ship, frame, c } = called({ dark: { position: new THREE.Vector3(0, 0, -1200), quaternion: new THREE.Quaternion() } });
  const { uWake } = ship.hull.material.userData.u, eng = () => ship.state.engine;
  for (let i = 0; i < 30; i++) frame();
  assert.equal(sim.darkCruiser, c);
  assert.deepEqual([uWake.value, eng(), Math.max(...ship.state.jets), Math.max(...ship.state.heat), ship.state.spark], [0, 0, 0, 0, 0]);
  sim.projectiles.spawn({ pos: c.flight.position.clone().add(new THREE.Vector3(0, 60, 0)), vel: new THREE.Vector3(0, -400, 0), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 60 && sim.darkCruiser; i++) frame();
  assert.equal(sim.darkCruiser, null);
  for (let i = 0; i < 45; i++) frame();
  assert.ok(uWake.value > 0.3 && uWake.value < 0.7, `half up: ${uWake.value}`);
  assert.equal(eng(), 0);
  for (let i = 0; i < 90; i++) frame();
  assert.equal(uWake.value, 1);
  assert.ok(eng() > 0.1, `engines ${eng()}`);
});

test('one that never slept is drawn lit from its first frame', () => {
  assert.equal(called().ship.hull.material.userData.u.uWake.value, 1);
});
