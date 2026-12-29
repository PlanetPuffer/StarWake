// The page: the two places on the game's own renderer. `stage.shot(o)` a picture, `stage.film(i)` a frame, `stage.hear()` its sound.
import * as THREE from 'three';
import { createRenderer } from '../../../src/render/renderer.js';
import { U, sky } from './air.js';
import { setLight } from './lights.js';
import { buildShore } from './shore.js';
import { buildSpace } from './space.js';
import { streaks, yours } from './ships.js';
import { CHOICE, DOWN, FPS, SECONDS, flight, pilotAt } from './flight.js';
import { hearFlight } from './heard.js';

const canvas = document.querySelector('canvas'), gfx = createRenderer(canvas, { quality: 'high' }), { renderer, camera } = gfx, scene = gfx.scene, sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x808080, 1), dome = sky(), me = yours(), lines = streaks(900);
gfx.resize(); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 1.6; sun.shadow.bias = -0.0004; sun.shadow.radius = 2; renderer.shadowMap.autoUpdate = false;
scene.add(dome, sun, sun.target, hemi, me, lines);
const places = {}, V = (a) => (a.isVector3 ? a : new THREE.Vector3(...a)), BOX = { shore: [1700, [-150, 60, -150]], space: [1350, [-50, 0, -560]] }; let open = null;
/** Place `name` ('shore', 'space') on the stage in `light` (lights.js), its shadows drawn once with all of it standing. */
function stand(name, light = CHOICE[name]) {
  const p = (places[name] ??= name === 'shore' ? buildShore() : buildSpace()), moved = open !== name;
  if (moved) { for (const [n, q] of Object.entries(places)) q.root.visible = n === name; if (!p.root.parent) scene.add(p.root); p.field.use(); open = name; }
  if (setLight(light, renderer, sun, hemi) || moved) {
    const [R, mid] = BOX[name]; sun.target.position.set(...mid); sun.position.set(...mid).addScaledVector(U.uSunWay.value, 2900); sun.target.updateMatrixWorld(); Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 200, far: 5800 }); sun.shadow.camera.updateProjectionMatrix();
    for (const b of [p.built, ...(p.also ?? [])]) { b.see(null); if (b !== p.built) b.group.visible = false; }
    renderer.shadowMap.needsUpdate = true; gfx.render(); for (const b of p.also ?? []) b.group.visible = true;
  }
  return p;
}
/** Your ship at `at` looking at `to`, rolled; the eye behind it as in the game (or at `eye`), `fov` wide. */
function frame({ at, to, roll = 0, eye = null, aim = null, fov = 70, boost = 0 }) {
  const p = V(at), m = new THREE.Matrix4().lookAt(p, V(to), new THREE.Vector3(0, 1, 0)), flat = new THREE.Quaternion().setFromRotationMatrix(m);
  me.position.copy(p); me.quaternion.copy(flat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll)); me.userData.pose(boost ? 5 : 2.4, { boost, roll });
  if (eye) { camera.position.copy(V(eye)); camera.up.set(0, 1, 0); camera.lookAt(V(aim ?? to)); } else { const half = flat.clone().slerp(me.quaternion, 0.45); camera.position.set(0, 3.2, 11).applyQuaternion(half).add(p); camera.quaternion.copy(half); }
  camera.fov = fov; camera.near = 2; camera.far = 40000; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function draw(t) {
  U.uTime.value = t; const p = places[open], bits = [];
  for (const c of p.torches) c.set(t, bits, open === 'shore' ? 30 : 0); for (const m of p.movers ?? []) m(t);
  p.haze?.userData.set(t, camera.position); for (const b of [p.built, ...(p.also ?? [])]) b.see(camera); lines.userData.set(bits); gfx.render();
}
const over = document.createElement('canvas'), pen = over.getContext('2d');
/** What is on the canvas, white laid over it by `k`: the cloud between the two places. */
function whitened(k) { if (k <= 0) return canvas.toDataURL('image/jpeg', 0.93); over.width = canvas.width; over.height = canvas.height; pen.drawImage(canvas, 0, 0); pen.fillStyle = `rgba(236,243,250,${k ** 0.7})`; pen.fillRect(0, 0, over.width, over.height); return over.toDataURL('image/jpeg', 0.93); }
const ROUND = [[0, 0, 0], [6, 0, 0], [-6, 0, 0], [0, 5, 0], [0, -4, 0], [0, 0, 6], [0, 0, -6]];
const stage = (window.stage = {
  FPS, SECONDS,
  shot({ place = 'shore', light, t = 3, ...o }) { const p = stand(place, light); frame(o); draw(t); return { url: canvas.toDataURL('image/jpeg', 0.95), triangles: Math.round(p.built.triangles), draws: p.built.draws }; },
  film(i, o = {}) { const t = i / FPS, f = { ...flight(t), ...o }; stand(f.place, f.light); frame(f); draw(f.place === 'shore' ? t + 20 : t); return whitened(f.white); },
  clear() { const hit = []; for (let t = 0; t < SECONDS; t += 0.05) { const { field } = stand(t < DOWN ? 'space' : 'shore'); if (ROUND.some((o) => field.solid(pilotAt(t).add(V(o))))) hit.push(t.toFixed(2)); } return hit.join(' ') || 'clear'; },
  hear: () => hearFlight(),
  async cost(o, n = 40) { stage.shot(o); if (!gfx.probeGpu(true)) return null; const ms = []; for (let i = 0; i < n; i++) { gfx.render(); await new Promise((ok) => setTimeout(ok, 30)); ms.push(...gfx.pollGpu().map((x) => x.ms)); } gfx.probeGpu(false); ms.sort((a, b) => a - b); return { ms: ms[Math.floor(ms.length / 2)], least: ms[0], size: [canvas.width, canvas.height] }; },
});
