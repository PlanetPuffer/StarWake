// The round's page: the game with its base, Cairn, on screen and its new life over it, one draw a kind (see `life.draws`).
// `life.stage(what)` stands it, `life.shot(view, size)` draws one moment; film-scenes.mjs drives the same from `npm run film`.
import '../../../src/main.js';
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { LOTS, SPOTS } from '../../../src/gen/baseplan.js';
import { DEFENCE_PAINTS } from '../../../src/gen/palettes.js';
import { GROUND } from '../../../src/gen/shipkit/ground.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { createSite } from '../../../src/render/base/parts.js';
import { burn, createNoise, skinMaterial } from '../../../src/render/base/skin.js';
import { createSmoke } from '../../../src/render/base/smoke.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { fireworks, flock, glows, hoses, searchlights } from './air.js';
import { lift, spout, water } from './cliff.js';
import { createMovers, lampSkin, movingSkin } from './movers.js';
import { SITES, outpost } from './outpost.js';
import { port, world } from './port.js';
import { carts, crew, crowd, mending, shuttles, walkers } from './town.js';

const { gfx } = starwake, root = new THREE.Group(), PAINT = DEFENCE_PAINTS.base, SHIP = { body: 0xefe6da, accent: PAINT.accent, patch: PAINT.patch, dark: PAINT.dark, glow: PAINT.glow, finish: 'worn' };
const same = { uTime: { value: 0 }, uWays: { value: null }, uLamp: { value: 0.62 } }, shut = { value: 0 };
let noise = null, stood = '', base = null, lights = null, moving = [], towed = null, movers = null, wings = [];

function noiseMap() {
  if (noise) return noise; const made = createNoise(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vAt;\n${made.fragment}` })); quad.frustumCulled = false;
  const was = gfx.renderer.getRenderTarget(); gfx.renderer.setRenderTarget(made.map); gfx.renderer.render(quad, gfx.camera); gfx.renderer.setRenderTarget(was); return (noise = made.map.texture);
}
const shipOf = (id) => { const o = buildShipMesh(planShip(createRng(3), id), SHIP); o.userData.of = id; return o; };
/** The base's own window light, dimmed behind shutters by `shut`. */
function shutters(o) { const { material: m } = o; if (!m?.customProgramCacheKey || m.userData.shuts || !String(m.customProgramCacheKey()).startsWith('base')) return; const was = m.onBeforeCompile; m.userData.shuts = true; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uShut = shut; s.fragmentShader = `uniform float uShut;\n${s.fragmentShader.replace('lit * pane *', '(1.0 - uShut) * lit * pane *').replace('c * glass *', '(1.0 - 0.9 * uShut) * c * glass *')}`; }; const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key} shuts`; m.needsUpdate = true; }

/** `what`: { state (BASE_STATES), way 'A' | 'B' | null, level, posts: [[site, level, more]], town, people, birds, react: 'coming' | 'after' | 'won', only: a site alone }. */
function stage(what = {}) {
  const key = JSON.stringify(what); if (key === stood) return; stood = key;
  const { state = 'full', way = 'A', level = 5, posts = [['west', 4], ['north', 2], ['east', 3], ['south', 1]], town = true, people = town, cliffs = true, birds = true, react = null } = what;
  starwake.showBase(state, 'wide'); if (root.parent !== gfx.scene) gfx.scene.add(root);
  root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); root.clear(); moving = [];
  const c = { ...createSite(), lamps: [] }, far = posts.map(() => ({ ...createSite(), lamps: [] })), m = createMovers(), calm = react !== 'coming' && react !== 'after';
  if (way) { const quiet = calm ? m : createMovers(); port(c, quiet, way, level); }
  if (cliffs) { lift(c, m); spout(c); }
  posts.forEach(([site, lv, more], i) => outpost(far[i], m, site, lv, { salt: i, ...more }));
  if (town && calm) { shuttles(m, { port: Boolean(way) }); carts(m); } if (people && calm) walkers(m, { n: people === true ? 220 : people }); towed = town && calm ? crew(c, m) : null;
  const broken = react === 'after' ? mending(c, m, [[LOTS[5].x, LOTS[5].z, 30], [LOTS[6].x, LOTS[6].z, 26], [LOTS[2].x, LOTS[2].z, 32], [SPOTS[1].x, SPOTS[1].z, 18], [150, 200, -26]]) : null; if (react === 'won') crowd(c, m);
  if (react === 'coming') for (const [x, z] of [[-60, 218], [95, 216], [205, 184], [266, 112], [292, -50], [-205, 178], [-292, 70], [60, 120], [-70, 110], [120, 20]]) c.lamps.push([x, 236, z, 34, [1, 0.5, 0.08], 0.9], [x, 236, z, 13, [1, 0.5, 0.08], 0]);
  const skin = lampSkin(skinMaterial(noiseMap()), same);
  for (const site of [c, ...far]) { site.s.join(site.vines); site.s.join(site.glow); if (!site.s.pos.length) continue; const o = new THREE.Mesh(site.s.finish(0.5), skin); o.castShadow = o.receiveShadow = true; o.name = site === c ? 'port and cliff' : 'outpost'; if (site.burns.length) burn(o.geometry, site.burns); root.add(o);
    if (site.smoke.length) root.add(createSmoke(site.smoke, new THREE.Vector3(-0.1, 0.6, 0.8).normalize(), noiseMap()));
    for (const { id, x, y, z, yaw } of site.guns) { const plan = planShip(createRng(3), id), g = buildShipMesh(plan, { ...PAINT }, { ground: true }); g.position.set(x, y + (GROUND[id].foot * plan.radius) / GROUND[id].reach, z); g.rotation.y = yaw + Math.PI; root.add(g); }
    for (const { id, at, yaw } of site.ships) { const s = shipOf(id); s.position.set(at[0], at[1] + 1.5, at[2]); s.rotation.y = yaw + Math.PI; root.add(s); } }
  if (m.list.length) root.add(m.finish(movingSkin(skinMaterial(noiseMap()), same), same)); movers = m;
  const add = (o) => { moving.push(o); root.add(o); return o; };
  const lamps = [c, ...far].flatMap((s) => s.lamps); if (lamps.length) add(glows(lamps)); if (cliffs) add(water(noiseMap())); if (birds) add(flock([-60, 176, 470], 95)); if (react === 'coming') add(searchlights()); if (broken) add(hoses(broken));
  if (react === 'won') add(fireworks([[-150, 330, 130], [70, 372, 60], [-300, 300, 210], [-60, 330, 230], [140, 366, -40], [-250, 330, 60], [20, 384, 150], [-380, 320, 300]]));
  if (towed) { towed.ship = shipOf('interceptor'); root.add(towed.ship); }
  wings = []; root.traverse((o) => { o.userData.of && wings.push(o); });
  shut.value = react === 'coming' ? 0.94 : 0;
}
/** The evening come `k` of its way, 0 to 1. */
let eve = 0, hooked = null;
const hook = () => { const { view } = starwake; if (hooked === view) return; hooked = view; const { redraw } = view; view.redraw = (...a) => { redraw.apply(view, a); if (lights) dusk(eve); }; }; // (a redraw brings the day's air back)
function dusk(k) {
  eve = k; hook(); if (!k && !lights) return;
  if (!lights) { lights = { all: [], sky: null, mist: [], clouds: [], fog: gfx.scene.fog?.color.clone() }; gfx.scene.traverse((o) => { if (root.getObjectById(o.id)) return; if (o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight) lights.all.push([o, o.intensity, o.color.clone()]); const u = o.material?.uniforms; if (u?.uSky) lights.sky = o.material; if (u?.uColor && u?.uFar && u?.uNoise) lights.mist.push([u, u.uColor.value.clone(), u.uFar.value.clone()]); if (o.renderOrder === -2 && u) lights.clouds.push(o.material); });
    for (const m of lights.clouds) { m.uniforms.uEve = { value: 0 }; m.fragmentShader = `uniform float uEve;\n${m.fragmentShader.replace(/}\s*$/, 'gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.24, 0.15, 0.24), uEve); }')}`; m.needsUpdate = true; }
    const s = lights.sky; if (s) { s.uniforms.uEve = { value: 0 }; s.fragmentShader = `uniform float uEve;\n${s.fragmentShader.replace('#include <tonemapping_fragment>', 'float low = exp(-max(d.y, 0.0) * 8.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.13, 0.17, 0.3) * (1.2 - 0.75 * smoothstep(0.2, 0.9, gl_FragColor.r)) + vec3(0.42, 0.19, 0.12) * low * (0.45 + 0.55 * smoothstep(-0.9, 0.9, dot(normalize(d.xz + 1e-4), normalize(uSun.xz)))), uEve);\n#include <tonemapping_fragment>')}`; s.needsUpdate = true; } }
  const to = new THREE.Color(0.2, 0.115, 0.125), at = (c) => c.clone().lerp(to, k * 0.93);
  for (const [o, i, c] of lights.all) { o.intensity = i * (1 - k * (o.isDirectionalLight ? 0.86 : 0.78)); o.color.copy(c).lerp(new THREE.Color(...(o.isDirectionalLight ? [1, 0.5, 0.34] : [0.5, 0.5, 0.9])), k * 0.8); }
  for (const [u, a, b] of lights.mist) { u.uColor.value.copy(at(a)); u.uFar.value.copy(at(b)); } if (lights.sky) lights.sky.uniforms.uEve.value = k; for (const m of lights.clouds) m.uniforms.uEve.value = k;
  if (gfx.scene.fog) gfx.scene.fog.color.copy(at(lights.fog)); same.uLamp.value = 0.62 + 0.6 * k;
  for (const o of moving) { const u = o.material.uniforms; if (u.uDusk) u.uDusk.value = k; u.uFogTone?.value.copy(at(lights.fog)); }
}
/** All that moves at `time`; `ships`: [{ at, yaw, pitch, roll, id }] flown over it, the first one's `was` where it lately was. */
const flown = new Map();
function tick(time, { ships = [], evening = 0 } = {}) {
  dusk(evening); if (!lights) for (const o of moving) o.material.uniforms.uFogTone?.value.copy(gfx.scene.fog.color); same.uTime.value = time; for (const o of moving) { const u = o.material.uniforms; if (u.uTime) u.uTime.value = time; if (u.uTall) u.uTall.value = gfx.renderer.domElement.height; if (u.uShip) { const s = ships[0]; u.uShip.value.set(...(s?.at ?? [0, -999, 0])); u.uWas.value.set(...(s?.was ?? s?.at ?? [0, -999, 0])); } }
  if (towed) { const t = towed(time); towed.ship.visible = t.size > 0; towed.ship.position.set(t.at[0], t.at[1] + 1.4, t.at[2]); towed.ship.rotation.set(0, t.yaw + Math.PI, 0); }
  for (const o of flown.values()) o.visible = false;
  ships.forEach(({ id = 'wayfarer', at, yaw, pitch = 0, roll = 0 }, i) => { const k = `${id}${i}`; if (!flown.has(k)) flown.set(k, shipOf(id)); const o = flown.get(k); if (o.parent !== gfx.scene) gfx.scene.add(o); o.visible = true; o.position.set(...at); o.rotation.set(pitch, yaw + Math.PI, roll, 'YXZ'); o.userData.fly?.(1 / 60, { ...o.userData.state, speed: 0.9, act: 0 }); });
}
/** A pass by your ship in a straight line at `speed`: at `time`, `from` [x, y, z] along `yaw`. */
const pass = (from, yaw, speed, time, more = {}) => { const at = (t) => [from[0] + Math.sin(yaw) * speed * t, from[1], from[2] + Math.cos(yaw) * speed * t]; return { at: at(time), was: at(time - 1.3), yaw, ...more }; };

let sun = null;
function shade(near) { // the base's sun, its shadows drawn fine about `near` ([x, y, z], half)
  if (!sun) gfx.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = { o, way: o.position.clone().sub(o.target.position), to: o.target.position.clone() }; });
  const { o, way, to } = sun, h = near ? near[1] : 640, mid = near ? new THREE.Vector3(...near[0]) : to; o.position.copy(mid).add(way); o.target.position.copy(mid); o.target.updateMatrixWorld(); Object.assign(o.shadow.camera, { left: -h, right: h, top: h, bottom: -h }); o.shadow.camera.updateProjectionMatrix(); gfx.renderer.shadowMap.needsUpdate = true;
}
/** One picture: `what` stood, at `time`, from `eye` to `look`. */
function shot({ what, time = 20, ships, evening = 0, eye, look, fov = 48, near = null, zoom = 1 }, [width, height]) {
  stage(what); tick(time, { ships, evening }); gfx.scene.traverse(shutters); shade(near);
  const cam = gfx.camera; cam.clearViewOffset(); cam.position.set(...eye); cam.up.set(0, 1, 0); cam.lookAt(...look); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  starwake.view.redraw(); gfx.render(); const { width: W, height: H } = gfx.renderer.domElement, c = shot.c ??= document.createElement('canvas'), k = Math.min(W / width, H / height) / zoom; c.width = width; c.height = height;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(gfx.renderer.domElement, (W - width * k) / 2, (H - height * k) / 2, width * k, height * k, 0, 0, width, height); return c.toDataURL('image/jpeg', 0.92);
}
/** Its draws, by name: triangles or points each. */
const draws = () => { const out = {}; root.traverse((o) => { const n = o.geometry?.attributes.position?.count; if (n) { const k = o.name || 'guns and ships'; (out[k] ??= [0, 0])[0]++; out[k][1] += o.isPoints ? n : Math.round((o.geometry.index?.count ?? n) / 3); } }); return out; };
window.life = { stage, tick, shot, draws, pass, world, SITES, shade, shutters, mover: (name, time) => movers.list.map((m, i) => [m.name, i]).filter(([n]) => n.startsWith(name)).map(([, i]) => movers.at(i, time)), root };
