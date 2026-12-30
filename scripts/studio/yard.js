// The page side of round.mjs, beside the studio's stage (stage.js builds the models): a place to stand several at once,
// Cairn's ground under its own sun, open space or a planet, and `window.yard.shot`, one picture of them.
import * as THREE from 'three';
import { topAt } from '../../src/gen/baseplan.js';
import { glowTexture } from '../../src/render/textures.js';

const X = 420, Z = -10, shown = new Set(), halos = [];
let cairn = null, sun = null, was = null;

/** Cairn's landing ground, east of the town, in the dock: places are [x, up, z] from it. */
function onCairn() {
  const { gfx } = starwake, y = topAt(X, Z);
  starwake.showBase('middle', 'wide');
  gfx.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; });
  was = sun.position.clone().sub(sun.target.position);
  cairn = { at: (p) => new THREE.Vector3(X + p[0], y + p[1], Z + p[2]), turn: new THREE.Quaternion(), yaw: Math.PI / 2 };
}
const stage = () => cairn ?? { at: window.studio.at, turn: window.studio.turn, yaw: 0 };

/** The ground as a walker stood at `spot` turned `yaw` has it, under its own middle and from there. */
const underfoot = (spot, yaw) => (x, z) => {
  const c = Math.cos(yaw), s = Math.sin(yaw), u = spot.x + c * x + s * z, w = spot.z - s * x + c * z;
  return (cairn ? topAt(u, w) : starwake.sim.terrain?.surfaceAt(u, w) ?? spot.y) - spot.y;
};
/** The height of the ground under `p`, on Cairn or the planet the stage is on. */
const groundAt = ({ x, y, z }) => (cairn ? topAt(x, z) : starwake.sim.terrain?.surfaceAt(x, z) ?? y);
/** A model's size at rest, and whether it has a ground of its own to stand on. */
const size = (name) => { const m = window.studio.made(name); return { x: m.size.x, y: m.size.y, z: m.size.z, grounded: m.model.ground !== undefined }; };

/** What stands now, black on a pale sky and nothing else: its outline. */
function shape({ scene, renderer, camera }) {
  const hidden = scene.children.filter((o) => o.visible && ![...shown].some((m) => m.holder === o)), was = [scene.background, scene.overrideMaterial];
  for (const o of hidden) o.visible = false;
  scene.background = new THREE.Color(0xaeb9c8); scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0x05070b, side: THREE.DoubleSide, toneMapped: false, fog: false });
  renderer.setRenderTarget(null); renderer.render(scene, camera);
  scene.overrideMaterial.dispose(); [scene.background, scene.overrideMaterial] = was;
  for (const o of hidden) o.visible = true;
}
/**
 * One picture: `things` ({ name, at: [x, up, z], yaw, pitch, roll, scale (one, or one an axis), state, on: the index of the one it rides in, `at` then
 * in that one's drawing }), from `eye` to `look` (places, as `at`), the middle 1/`zoom` of the screen cut to `w` by `h`,
 * `stands` (a thing): `at`'s height is over the ground there. `words` ([title, line]) at its foot. `clear`: with no haze. `near` ([x, z], half): the sun's shadows drawn fine about there. `blasts` ([{ at, size }])
 * go off now, and all that have burn on by `step` seconds. `lights` ([{ at, color, size, on }]) are soft glows, `on` a thing (its index) in
 * that one's drawing. `up` is the way up in the picture. `bolts` ([{ at, way, kind, owner }]) are the game's own shots (effects.js boltShape), `rings` ([{ at, radius, color, light, from, sweep, thick, turn }])
 * its thin rings, or the `sweep` of one from the angle `from`, facing the camera, or turned by `turn` (three angles). `effects` ([{ do, at, color, light, size, life, ago, way }])
 * are its own bursts by name (BURSTS), going off now or `ago` seconds since, a billow drifting by `way` a second; `fresh`: with nothing left over from the picture before.
 */
function shot({ things, eye, look, fov = 45, zoom = 1, near = null, words = null, blasts = [], step = 0, clear = false, outline = false, lights = [], up = [0, 1, 0], bolts = [], rings = [], effects = [], fresh = false }, [w, h]) {
  const { gfx } = starwake, place = stage(), stood = [], used = new Map();
  for (const m of shown) gfx.scene.remove(m.holder);
  shown.clear();
  for (const t of things) {
    const n = used.get(t.name) ?? 0;
    used.set(t.name, n + 1);
    const m = window.studio.made(t.name, n ? `${t.name} ${n}` : t.name), own = new THREE.Quaternion().setFromEuler(new THREE.Euler(t.pitch ?? 0, t.yaw ?? 0, t.roll ?? 0, 'YXZ'));
    m.set(m.model.walker && t.at[1] === 0 ? { ...t.state, ground: underfoot(place.at(t.at), t.yaw ?? 0) } : t.state);
    m.holder.scale.set(...(Array.isArray(t.scale) ? t.scale : Array(3).fill(t.scale ?? 1)));
    if (t.on === undefined) { m.holder.position.copy(place.at(t.at)); if (t.stands) m.holder.position.y = t.at[1] + groundAt(m.holder.position); m.holder.quaternion.copy(place.turn).multiply(own); }
    else { const host = stood[t.on], unit = host.model.unit ?? host.model.warship?.unit ?? 1; m.holder.position.set(...t.at).multiplyScalar(unit).sub(host.middle).applyQuaternion(host.holder.quaternion).add(host.holder.position); m.holder.quaternion.copy(host.holder.quaternion).multiply(own); }
    gfx.scene.add(m.holder);
    shown.add(m);
    stood.push(m);
    m.holder.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  window.studio.burn(stood, things[0].state?.time ?? 0);
  while (halos.length < lights.length) halos.push(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })));
  halos.forEach((halo, i) => {
    if (i >= lights.length) { gfx.scene.remove(halo); return; }
    const { at, color, size, on } = lights[i], host = stood[on];
    if (host) halo.position.set(...at).multiplyScalar(host.model.unit ?? 1).sub(host.middle).multiply(host.holder.scale).applyQuaternion(host.holder.quaternion).add(host.holder.position);
    else halo.position.copy(place.at(at));
    halo.material.color.set(color);
    halo.scale.setScalar(size);
    gfx.scene.add(halo);
  });
  if (cairn) {
    const half = near?.[1] ?? 540, mid = near ? cairn.at([near[0][0], 0, near[0][1]]) : sun.target.position.clone();
    sun.position.copy(mid).add(was); sun.target.position.copy(mid); sun.target.updateMatrixWorld();
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); sun.shadow.camera.updateProjectionMatrix();
    gfx.renderer.shadowMap.needsUpdate = true;
  }
  const cam = gfx.camera;
  cam.clearViewOffset(); cam.position.copy(place.at(eye)); cam.up.fromArray(up).applyQuaternion(place.turn); cam.lookAt(place.at(look)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const fx = starwake.view.effects, on = (dt) => { for (let left = dt; left > 1e-6; left -= 1 / 30) fx.update(Math.min(left, 1 / 30), gfx.renderer.domElement.height, cam); };
  if (fresh) on(4);
  [...effects].sort((a, b) => (b.ago ?? 0) - (a.ago ?? 0)).forEach((e, i, all) => {
    BURSTS[e.do](fx, place.at(e.at), new THREE.Color(e.color ?? 0xffffff).multiplyScalar(e.light ?? 2), { ...e, way: new THREE.Vector3(...(e.way ?? [0, 2, 0])).applyQuaternion(place.turn).toArray() });
    on((e.ago ?? 0) - (all[i + 1]?.ago ?? 0));
  });
  for (const b of blasts) fx.explosion(place.at(b.at), b.size);
  if (step || effects.length) fx.update(step, gfx.renderer.domElement.height, cam);
  starwake.view.redraw();
  if (bolts.length || shot.fired) fx.syncBolts({ max: bolts.length, forEachActive: (draw) => bolts.forEach((b, index) => { const at = place.at(b.at); draw({ kind: b.kind ?? 'bolt', owner: b.owner ?? 'player', pos: at, prev: at, vel: new THREE.Vector3(...b.way).applyQuaternion(place.turn), index, serial: (shot.serial = (shot.serial ?? 0) + 1) }); }) });
  shot.fired = bolts.length > 0;
  hoops(rings, place, cam);
  // No haze: the fog pushed out past everything, not taken off (the ground's life needs it in its program, groundlife.js).
  const { fog } = gfx.scene, haze = fog && { near: fog.near, far: fog.far, density: fog.density };
  if (clear && fog) Object.assign(fog, { near: 1e8, far: 2e8, density: 0 }); // (the surface's fog, or space's)
  if (outline) shape(gfx); else gfx.render();
  if (haze) Object.assign(fog, haze);
  const c = (shot.c ??= document.createElement('canvas')); c.width = w; c.height = h;
  const g = c.getContext('2d'), { width: W, height: H } = gfx.renderer.domElement, k = Math.min(W / w, H / h) / zoom;
  g.imageSmoothingQuality = 'high';
  g.drawImage(gfx.renderer.domElement, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k, 0, 0, w, h);
  if (words) {
    g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10;
    words.forEach((line, i) => { g.font = `${i ? 500 : 700} ${Math.round(h * (i ? 0.043 : 0.055))}px system-ui`; g.fillText(line, w * 0.03, h * (0.885 + 0.062 * i)); });
    g.shadowBlur = 0;
  }
  return c.toDataURL('image/jpeg', 0.93);
}

/** The bursts a picture may ask for by name, each the game's own (render/effects.js). */
const BURSTS = {
  muzzle: (fx, at, color) => fx.muzzle(null, at, color),
  spray: (fx, at, color) => fx.bounceSpark(at, color),
  spark: (fx, at, color) => fx.arcSpark(at, color),
  hit: (fx, at) => fx.hullHit(at),
  flame: (fx, at, color, { size = 3, life = 0.2 }) => fx.flame(at, color, size, life),
  puff: (fx, at, color, { size = 0.6 }) => fx.smoke(at, size),
  explosion: (fx, at, color, { size = 1 }) => fx.explosion(at, size),
  billow: (fx, at, color, { way, size = 3, life = 2 }) => fx.billow(at, ...way, size, life), // pale smoke or dust on its way
  soot: (fx, at, color, { size = 3, life = 2 }) => fx.soot(at, size, life), // dark smoke that hangs
  debris: (fx, at, color, { size = 3 }) => fx.debris(at, size),
};

const drawn = [];
/** `rings` drawn as ordnance.js draws its own, thin and round however near. */
function hoops(rings, place, cam) {
  while (drawn.length < rings.length) drawn.push(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })));
  drawn.forEach((mesh, i) => {
    if (i >= rings.length) { starwake.gfx.scene.remove(mesh); return; }
    const { at, radius, color, light = 1, from = 0, sweep = Math.PI * 2, turn, thick = 0.03 } = rings[i];
    mesh.geometry.dispose();
    mesh.geometry = new THREE.TorusGeometry(1, thick, 6, 128, sweep).rotateZ(from);
    mesh.material.color.set(color).multiplyScalar(light);
    mesh.position.copy(place.at(at));
    if (turn) mesh.quaternion.copy(place.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn))); else mesh.quaternion.copy(cam.quaternion);
    mesh.scale.setScalar(Math.max(1e-3, radius));
    starwake.gfx.scene.add(mesh);
  });
}

window.yard = { onCairn, land: (name) => window.studio.land(name), size, shot, yaw: () => stage().yaw };
