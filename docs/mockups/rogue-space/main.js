// The page: the two places on the game's own renderer. `stage.shot(o)` a picture, `stage.film(i)` a frame, `stage.hear()` its sound.
import * as THREE from 'three';
import { createRenderer } from '../../../src/render/renderer.js';
import { U, sky } from './look.js';
import { buildShore } from './shore.js';
import { buildSpace } from './space.js';
import { rogue, streaks, yours } from './ships.js';
import { FPS, SECONDS, createFlight, hour, pilotAt } from './flight.js';
import { hearFlight } from './heard.js';

const canvas = document.querySelector('canvas'), gfx = createRenderer(canvas, { quality: 'high' }), { renderer, camera } = gfx, scene = gfx.scene, sun = new THREE.DirectionalLight(0xffffff, 3), dome = sky(), me = yours(), lines = streaks(900);
gfx.resize(); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 1.6; sun.shadow.bias = -0.0004; sun.shadow.radius = 2;
scene.add(dome, sun, sun.target, me, lines);
let open = null; const places = {}, V = (a) => (a.isVector3 ? a : new THREE.Vector3(...a));
/** Place `name` ('shore', 'thin', 'thick') on the stage, its shadows drawn once. */
function stand(name, turn = null) {
  if (open !== name) { for (const [n, p] of Object.entries(places)) p.root.visible = n === name; const p = (places[name] ??= name === 'shore' ? buildShore() : buildSpace(name === 'thick' ? 1 : 0)); if (!p.root.parent) scene.add(p.root); p.root.visible = true; p.field.use(); open = name; lamps(name); }
  return places[name];
}
function lamps(name) {
  const shore = name === 'shore', R = shore ? 1500 : 1150, mid = shore ? [-150, 60, -150] : [0, 0, -400], way = shore ? new THREE.Vector3(0.78, 0.2, -0.5).normalize() : new THREE.Vector3(0.75, 0.34, -0.42).normalize();
  sun.target.position.set(...mid); sun.position.set(...mid).addScaledVector(way, 2600); sun.target.updateMatrixWorld(); Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 200, far: 5400 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true; U.uSunWay.value.copy(shore ? new THREE.Vector3(0.8, 0.075, -0.52).normalize() : way);
  if (!shore) { U.uSpace.value = 1; U.uNight.value = 0; U.uShare.value = 0.75; U.uLamps.value = 1; U.uHigh.value.setRGB(0.006, 0.0045, 0.004); U.uLowSky.value.setRGB(0.1, 0.05, 0.026); U.uGlow.value.setRGB(0.9, 0.42, 0.16); U.uSunTone.value.setRGB(1, 0.72, 0.42); U.uUpper.value.setRGB(0.5, 0.42, 0.36); U.uUnder.value.setRGB(0.27, 0.3, 0.36); U.uHaze.value.set(1 / 1900, 0, 0.0012); sun.color.setRGB(1, 0.66, 0.38); sun.intensity = 6.6; } else hour(0, sun);
}
/** Your ship at `at` looking at `to`, rolled; the eye behind it as in the game (or at `eye`), \`fov\` wide. */
function frame({ at, to, roll = 0, eye = null, aim = null, fov = 70, boost = 0 }) {
  const p = V(at), m = new THREE.Matrix4().lookAt(p, V(to), new THREE.Vector3(0, 1, 0)), flat = new THREE.Quaternion().setFromRotationMatrix(m);
  me.position.copy(p); me.quaternion.copy(flat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll)); me.userData.pose(boost ? 5 : 2.4, { boost, roll });
  if (eye) { camera.position.copy(V(eye)); camera.up.set(0, 1, 0); camera.lookAt(V(aim ?? to)); } else { const half = flat.clone().slerp(me.quaternion, 0.45); camera.position.set(0, 3.2, 11).applyQuaternion(half).add(p); camera.quaternion.copy(half); }
  camera.fov = fov; camera.near = 0.5; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function draw(t, bits = []) { U.uTime.value = t; const p = places[open]; for (const c of p.torches) c.set(t, bits, open === 'shore' ? 30 : 0); p.haze?.userData.set(t, camera.position); lines.userData.set(bits); renderer.shadowMap.autoUpdate = false; gfx.render(); }
let flight = null, gang = null;
/** Rogue ships out from behind the thick drift's pieces, firing: the space sheet's one rough fight. */
function ambush(on, bits) {
  if (!on) { if (gang) gang.visible = false; return; }
  if (!gang) { gang = new THREE.Group(); for (const [role, at, to] of [['strafer', [80, 0, 164], [44, -14, 214]], ['dart', [98, -20, 150], [80, -20, 206]], ['gunboat', [104, 6, 128], [70, -10, 200]], ['dart', [62, 8, 142], [36, -6, 206]]]) { const o = rogue(role, at[0], 2); o.position.set(...at); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(at), V(to), new THREE.Vector3(0.3, 1, 0))); gang.add(o); } scene.add(gang); }
  gang.visible = true; for (const o of gang.children) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(o.quaternion); for (const d of [16, 40]) bits.push({ a: o.position.clone().addScaledVector(f, d), b: o.position.clone().addScaledVector(f, d + 9), r: 0.28, color: 0xff6a30, k: 2.6 }); }
}
const stage = (window.stage = {
  FPS, SECONDS, THREE, U,
  shot({ place = 'shore', night = 0, t = 3, foes = false, ...o }) { const p = stand(place), bits = []; flight?.hide(); ambush(foes, bits); if (place === 'shore') hour(night, sun); frame(o); draw(t, bits); return { url: canvas.toDataURL('image/jpeg', 0.95), ...p.built, group: 0, cells: p.field.cells, large: p.large, middle: p.middle }; },
  film(i, o = {}) { stand('shore'); flight ??= createFlight(scene); const t = i / FPS, f = flight.at(t); hour(f.night, sun); frame({ ...f, ...o }); draw(t + 2, f.bits); return canvas.toDataURL('image/jpeg', 0.93); },
  clear() { const { field } = stand('shore'), hit = []; for (let t = 0; t < SECONDS; t += 0.05) for (const [x, y, z] of [[0, 0, 0], [6, 0, 0], [-6, 0, 0], [0, 5, 0], [0, -4, 0], [0, 0, 6], [0, 0, -6]]) if (field.solid(pilotAt(t).add(new THREE.Vector3(x, y, z)))) { hit.push(t.toFixed(2)); break; } return hit.join(' ') || 'clear'; },
  hear: () => hearFlight(),
  async cost(o, n = 40) { stage.shot(o); if (!gfx.probeGpu(true)) return null; const ms = []; for (let i = 0; i < n; i++) { gfx.render(); await new Promise((ok) => setTimeout(ok, 30)); ms.push(...gfx.pollGpu().map((x) => x.ms)); } gfx.probeGpu(false); ms.sort((a, b) => a - b); return { ms: ms[Math.floor(ms.length / 2)], size: [canvas.width, canvas.height] }; },
});
