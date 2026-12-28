// Your violet self (sim/starwakeagain.js) as it is drawn and heralded: a ship of your own shape, never a ball of light, and its end no white blast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { createRng } from '../src/core/rng.js';
import { violetPalette } from '../src/gen/palettes.js';
import { planShip } from '../src/gen/shipplan.js';
import { createActors } from '../src/render/actors.js';
import { createEffects } from '../src/render/effects.js';
import { get, specOf } from '../src/render/kitbuild.js';
import { createViolet } from '../src/render/starwakeviolet.js';
import { AGAIN, createAgain, twinPilot } from '../src/sim/starwakeagain.js';
import { kitLoadout } from '../src/sim/kits.js';
import { SHIP_IDS } from '../src/sim/progress.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { DT, controls } from './simkit.js';
import { starwakeSim } from './starwakekit.js';

stubCanvas();
const V = THREE.Vector3, camera = new THREE.PerspectiveCamera(60, 2, 0.1, 5000);
const plan = (id, primary = 'pulse', second = 'seeker') => planShip(createRng(3).fork('ship'), id, null, kitLoadout(twinPilot(primary, second).kit));
const flight = () => ({ position: new V(), quaternion: new THREE.Quaternion(), velocity: new V(0, 0, -60) });
const quiet = { leaves() {}, aims() {}, strikes() {}, gathers() {}, stands() {} };
/** Its three chases and its gathering, you flying straight on: `each(again, you)` told of every step. */
function hunted(each) {
  const again = createAgain(), you = flight();
  for (let i = 0; i < 900; i++) { you.position.z -= 1; again.step(DT, you, 4, true, quiet); }
  again.begin();
  for (let i = 0; i < 60 * 40 && (again.busy || i === 0); i++) { you.position.z -= 1; again.step(DT, you, 4, true, quiet); each(again, you); }
}
const violet = (c) => c.b > 2 * c.g && c.b > c.r;

for (const id of [...SHIP_IDS, 'starwake']) test(`${id}: the light is that ship's own hull, its halo no wider than it, in two draws at the most all through`, () => {
  const group = new THREE.Group(), p = plan(id), look = createViolet(group, p), seen = new Set(), own = get(specOf(p), false).geometry;
  assert.equal(look.hull.geometry, own);
  own.computeBoundingBox();
  const wide = new THREE.Matrix4(), { aFrom, aTo, aHow } = look.strips.geometry.attributes;
  hunted((again, you) => {
    look.update(DT, again, you, null);
    const drawn = group.children.filter((m) => m.visible);
    assert.ok(drawn.length <= 2);
    if (!(again.on > 0) || !again.busy) return;
    seen.add(again.mode);
    look.hull.getMatrixAt(0, wide);
    const half = 0.5 * (own.boundingBox.max.x - own.boundingBox.min.x) * new V().setFromMatrixScale(wide).x;
    assert.ok(new V().setFromMatrixPosition(wide).distanceTo(again.position) < 1e-3);
    const n = look.strips.geometry.instanceCount;
    assert.ok(n > 0 && n <= aFrom.count, `${n} strips of ${aFrom.count}`);
    for (let k = 0; k < n; k++) assert.ok(aTo.getW(k) <= half * (1 + 1e-6) && (aHow.getZ(k) === 0 ? aTo.getW(k) < 3 : true), `${again.mode}: a strip ${aTo.getW(k)} wide, the ship ${half}`);
  });
  assert.deepEqual([...seen].sort(), ['commits', 'gathers', 'hunts', 'leaves']);
  const twin = { position: new V(5, 0, 0), quaternion: new THREE.Quaternion() };
  for (let i = 0; i < 90; i++) look.update(DT, { busy: false, on: 0 }, flight(), twin);
  assert.ok(!look.hull.visible && look.strips.visible, 'the real ship is drawn as every ship is, its light about it');
  look.update(DT, { busy: false, on: 0 }, flight(), null);
  assert.ok(!look.strips.visible, 'and nothing once it is gone');
  look.dispose();
  assert.equal(group.children.length, 0);
});

/** The live particles of `effects`' light and smoke in `root`: `{ at, size, color }` of each. */
function particles(root) {
  const out = { light: [], smoke: [] };
  root.traverse((m) => {
    if (!m.isPoints || !m.geometry.attributes.aSize) return;
    const { position, aSize, aColor, aAlpha } = m.geometry.attributes, list = m.material.blending === THREE.AdditiveBlending ? out.light : out.smoke, n = Math.min(position.count, m.geometry.drawRange.count);
    for (let i = 0; i < n; i++) if (aAlpha.getX(i) > 0 && aSize.getX(i) > 0) list.push({ at: new V().fromBufferAttribute(position, i), size: aSize.getX(i), color: new THREE.Color().fromBufferAttribute(aColor, i) });
  });
  return out;
}

test('its end is violet, no wider than three ships, without a cloud, and gone within a second', () => {
  const root = new THREE.Group(), fx = createEffects(root), radius = 4.5, at = new V(3, 2, 1);
  fx.violetBreak(at, radius);
  let most = 0, seen = 0;
  for (let t = 0; t < 1; t += DT) {
    fx.update(DT, 720, camera);
    const { light, smoke } = particles(root);
    assert.equal(smoke.length, 0);
    seen = Math.max(seen, light.length);
    for (const p of light) { assert.ok(violet(p.color), p.color.toArray().join()); most = Math.max(most, p.at.distanceTo(at) + p.size / 2); }
  }
  assert.ok(seen > 20, `${seen} lights`);
  assert.ok(most <= 3 * radius, `${most} from its middle, ${3 * radius} asked for`);
  assert.equal(fx.liveParticles, 0);
});

test('killed by a shot of yours in the game, it goes in its own light: no fireball and no smoke, while any other ship still has both; the Starwake falters then', () => {
  const sim = starwakeSim({ seed: 7, answers: [] }), root = new THREE.Group(), actors = createActors(sim, root), star = sim.starwake;
  const draw = () => { actors.sync(DT, 1, sim.time); actors.draw(DT, camera, 800); };
  sim.invincible = true;
  for (let i = 0; i < 300; i++) sim.step(DT, controls(sim, { throttle: 1 }));
  star.foe.dmg.hull = 0.28 * star.foe.dmg.hullMax;
  star.road.round = 2;
  star.road.begin('again', sim.player.flight);
  Object.assign(star.road.again, { mode: 'gathers', t: 0, chase: 2 });
  for (let i = 0; i < 90 && !star.road.twin; i++) { sim.step(DT, controls(sim, { throttle: 1 })); draw(); }
  const { twin } = star.road;
  draw();
  let was = null, now = null, falters = false;
  Object.assign(twin.dmg, { shield: 0, hull: 0.5, regenTimer: 9 });
  sim.projectiles.spawn({ pos: twin.flight.position.clone().add(new V(0, 6, 0)), vel: new V(0, -300, 0).add(twin.flight.velocity), damage: 40, owner: 'player', life: 1, radius: 1 });
  const near = (list, at) => list.filter((p) => p.at.distanceTo(at) < 25 && p.at.distanceTo(star.foe.flight.position) > 40).length;
  for (let i = 0; i < 20; i++) {
    const at = twin.flight.position.clone(), alive = twin.alive;
    if (alive) was = particles(root);
    sim.step(DT, controls(sim, { throttle: 1 }));
    draw();
    if (alive && !twin.alive) { now = particles(root); falters = star.foe.stun > 0; assert.ok(now.light.filter((p) => violet(p.color) && p.at.distanceTo(at) < 14).length > 30, 'its own light'); assert.ok(near(now.smoke, at) <= near(was.smoke, at) + 2, 'no cloud'); assert.ok(!now.light.some((p) => p.size > 25 && p.at.distanceTo(at) < 14 && !violet(p.color)), 'no flash of white'); }
  }
  assert.ok(now && falters);
});

test('while it hunts you it is on your radar in violet however far off, and its light grows on your own ship as it closes', () => {
  const sim = starwakeSim({ seed: 7, answers: [] }), blips = createBlips(), glow = violetPalette().glow, me = sim.player.flight, { again } = sim.starwake.road;
  const marks = () => blips.slice(0, radarBlips(sim, me, [], blips)).filter((b) => b.color === glow).length;
  assert.equal(marks(), 0);
  assert.equal(again.near, 0);
  Object.assign(again, { mode: 'hunts', gap: AGAIN.behind[0], chase: 0, on: 1 });
  again.position.set(0, 0, 900).add(me.position);
  assert.equal(marks(), 1);
  assert.equal(again.near, 0);
  let last = -1;
  for (const gap of [280, 150, 40]) { again.gap = gap; assert.ok(again.near > last); last = again.near; }
  again.mode = 'commits';
  assert.equal(again.near, 1);
  Object.assign(again, { mode: 'gathers' });
  assert.deepEqual([marks(), again.near], [0, 0]);
});

