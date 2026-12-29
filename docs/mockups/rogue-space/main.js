// The page: the two places on the game's own renderer. `stage.shot(o)` a picture, `stage.film(i)` a frame, `stage.hear()` its sound.
import * as THREE from 'three';
import { createRenderer } from '../../../src/render/renderer.js';
import { U, sky, starfield } from './air.js';
import { setLight } from './lights.js';
import { buildShore } from './shore.js';
import { buildSpace } from './space.js';
import { streaks, yours } from './ships.js';
import { CHOICE, DOWN, FPS, SECONDS, flight, pilotAt } from './flight.js';
import { fight } from './fight.js';
import { hearFlight } from './heard.js';

const canvas = document.querySelector('canvas'), gfx = createRenderer(canvas, { quality: 'high' }), { renderer, camera } = gfx, scene = gfx.scene, sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x808080, 1), dome = sky(), me = yours(), lines = streaks(1400), foes = fight();
gfx.resize(); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 1.6; sun.shadow.bias = -0.0004; sun.shadow.radius = 2; renderer.shadowMap.autoUpdate = false;
scene.add(dome, starfield(), sun, sun.target, hemi, me, lines, foes.group);
me.traverse((o) => { o.renderOrder = -3; });
const places = {}, V = (a) => (a.isVector3 ? a : new THREE.Vector3(...a)), BOX = { shore: [1700, [-150, 60, -150]], space: [1450, [-50, 0, -640]] }; let open = null;
/** Place `name` ('shore', 'space') on the stage in `light` (lights.js), its shadows drawn once with all of it standing. */
function stand(name, light = CHOICE[name], full = 2) {
  const key = name === 'space' ? `space${full}` : name;
  const p = (places[key] ??= name === 'shore' ? buildShore() : buildSpace(full)), moved = open !== key;
  if (moved) { for (const [n, q] of Object.entries(places)) q.root.visible = n === key; if (!p.root.parent) scene.add(p.root); p.field.use(); open = key; }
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
/** The place at time `t`; `film`: the film's own time, for its fights. */
function draw(t, film = -9) {
  U.uTime.value = t; const p = places[open], bits = [];
  for (const c of p.torches) c.set(t, bits, open === 'shore' ? 30 : 0); for (const m of p.movers ?? []) m(t, bits);
  p.haze?.userData.set(t, camera.position); for (const b of [p.built, ...(p.also ?? [])]) b.see(camera); foes.set(film, bits); lines.userData.set(bits); gfx.render();
}
const over = document.createElement('canvas'), pen = over.getContext('2d');
/** What is on the canvas, white laid over it by `k`: the cloud between the two places. */
function whitened(k) { if (k <= 0) return canvas.toDataURL('image/jpeg', 0.93); over.width = canvas.width; over.height = canvas.height; pen.drawImage(canvas, 0, 0); pen.fillStyle = `rgba(236,243,250,${k ** 0.7})`; pen.fillRect(0, 0, over.width, over.height); return over.toDataURL('image/jpeg', 0.93); }
const parts = { gfx, scene, sun, dome, me, places, lines, THREE };
const ROUND = [[0, 0, 0], [6, 0, 0], [-6, 0, 0], [0, 5, 0], [0, -4, 0], [0, 0, 6], [0, 0, -6]];
const stage = (window.stage = {
  FPS, SECONDS,
  shot({ place = 'shore', light, full, t = 3, ...o }) { stand(place, light, full); frame(o); draw(t); return { url: canvas.toDataURL('image/jpeg', 0.95) }; },
  film(i, o = {}) { const t = i / FPS, f = { ...flight(t), ...o }; stand(f.place, f.light); frame(f); draw(t, t); return whitened(f.white); },
  clear() { const hit = []; for (let t = 0; t < SECONDS; t += 0.05) { const { field } = stand(t < DOWN ? 'space' : 'shore'); if (ROUND.some((o) => field.solid(pilotAt(t).add(V(o))))) hit.push(t.toFixed(2)); } return hit.join(' ') || 'clear'; },
  hear: () => hearFlight(),
  /** The GPU's milliseconds a frame of `shots` (`{ film: seconds }`: a moment of the film), as `npm run gpuframe` takes them (frames back to back, the GPU waited for), in turns so that a busy moment falls on all alike: { name: [shot, a function that changes the stage and gives back its undoing] }. */
  cost(shots, turns = 8, frames = 6) {
    const got = {}, gl = renderer.getContext(), one = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    for (let n = 0; n < turns; n++) for (const [name, [o, change]] of Object.entries(shots)) {
      const undo = change?.(parts); if (o.film === undefined) stage.shot(o); else stage.film(Math.round(o.film * FPS)); gfx.render(); wait();
      const from = performance.now(); for (let i = 0; i < frames; i++) gfx.render(); wait(); (got[name] ??= []).push((performance.now() - from) / frames); undo?.();
    }
    return Object.fromEntries(Object.entries(got).map(([n, a]) => [n, { best: +Math.min(...a).toFixed(1), median: +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) }]));
  },
});
