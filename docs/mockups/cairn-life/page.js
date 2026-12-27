// The round's page: the game with its base, Cairn, on screen and its new life over it, one draw a kind (see `life.draws`).
// `life.stage(what)` stands it, `life.shot(view, size)` draws one moment; film-scenes.mjs drives the same from `npm run film`.
import '../../../src/main.js';
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { LOTS, SPOTS } from '../../../src/gen/baseplan.js';
import { HOME } from '../../../src/gen/homesystem.js';
import { DEFENCE_PAINTS } from '../../../src/gen/palettes.js';
import { GROUND } from '../../../src/gen/shipkit/ground.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { createSite } from '../../../src/render/base/parts.js';
import { LAMPS, burn, createNoise, skinMaterial } from '../../../src/render/base/skin.js';
import { createHours } from '../../../src/render/base/hours.js';
import { cloudTones } from '../../../src/render/skyclouds.js';
import { createSmoke } from '../../../src/render/base/smoke.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import * as kit from '../../../scripts/film/kit.js';
import { fireworks, flock, glows, hoses, searchlights, warnings } from './air.js';
import { lift, spout, water } from './cliff.js';
import { createMovers, lampSkin, movingSkin } from './movers.js';
import { SITES, outpost } from './outpost.js';
import { port, world } from './port.js';
import { SIRENS, carts, crew, crowd, mending, shuttles, sirens } from './town.js';

const { gfx } = starwake, root = new THREE.Group(), PAINT = DEFENCE_PAINTS.base, SHIP = { body: 0xefe6da, accent: PAINT.accent, patch: PAINT.patch, dark: PAINT.dark, glow: PAINT.glow, finish: 'worn' };
const same = { uTime: { value: 0 }, uWays: { value: null }, uLamp: { value: 0.62 } }, shut = { value: 0 };
let noise = null, stood = '', moving = [], towed = null, movers = null, wings = [];

function noiseMap() {
  if (noise) return noise; const made = createNoise(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vAt;\n${made.fragment}` })); quad.frustumCulled = false;
  const was = gfx.renderer.getRenderTarget(); gfx.renderer.setRenderTarget(made.map); gfx.renderer.render(quad, gfx.camera); gfx.renderer.setRenderTarget(was); return (noise = made.map.texture);
}
const shipOf = (id) => { const o = buildShipMesh(planShip(createRng(3), id), SHIP); o.userData.of = id; return o; };
/** The base's own window light, dimmed behind shutters by `shut`. */
function shutters(o) { const { material: m } = o; if (!m?.customProgramCacheKey || m.userData.shuts || !String(m.customProgramCacheKey()).startsWith('base')) return; const was = m.onBeforeCompile; m.userData.shuts = true; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uShut = shut; s.fragmentShader = `uniform float uShut;\n${s.fragmentShader.replace('lit * pane *', '(1.0 - uShut) * lit * pane *').replace('c * glass *', '(1.0 - 0.9 * uShut) * c * glass *')}`; }; const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key} shuts`; m.needsUpdate = true; }

/** `what`: { state (BASE_STATES), level (the port's, 0 for none), posts: [[site, level, more]], town, birds, react: 'coming' | 'after' | 'won', only: a site alone }. */
function stage(what = {}) {
  const key = JSON.stringify(what); if (key === stood) return; stood = key;
  const { state = 'full', level = 5, posts = [['west', 4], ['north', 2], ['east', 3], ['south', 1]], town = true, cliffs = true, birds = true, react = null } = what;
  starwake.showBase(state, 'wide'); const home = theBase().object; if (root.parent !== home) home.add(root);
  root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); root.clear(); moving = [];
  const c = { ...createSite(), lamps: [] }, far = posts.map(() => ({ ...createSite(), lamps: [] })), m = createMovers(), calm = react !== 'coming' && react !== 'after';
  if (level) { const quiet = calm ? m : createMovers(); port(c, quiet, level); }
  if (cliffs) { lift(c, m); spout(c); }
  posts.forEach(([site, lv, more], i) => outpost(far[i], m, site, lv, { salt: i, ...more }));
  if (town && calm) { shuttles(m, { port: level > 0 }); carts(m); } towed = town && calm ? crew(c, m) : null;
  const broken = react === 'after' ? mending(c, m, [[LOTS[5].x, LOTS[5].z, 30], [LOTS[6].x, LOTS[6].z, 26], [LOTS[2].x, LOTS[2].z, 32], [SPOTS[1].x, SPOTS[1].z, 18], [150, 200, -26]]) : null; if (react === 'won') crowd(c, m);
  if (react === 'coming') sirens(c);
  const skin = lampSkin(skinMaterial(noiseMap()), same);
  for (const site of [c, ...far]) { site.s.join(site.vines); site.s.join(site.glow); if (!site.s.pos.length) continue; const o = new THREE.Mesh(site.s.finish(0.5), skin); o.castShadow = o.receiveShadow = true; o.name = site === c ? 'port and cliff' : 'outpost'; if (site.burns.length) burn(o.geometry, site.burns); root.add(o);
    if (site.smoke.length) root.add(createSmoke(site.smoke, { way: new THREE.Vector3(-0.1, 0.6, 0.8).normalize(), tone: new THREE.Color(1, 1, 1) }, noiseMap()));
    for (const { id, x, y, z, yaw } of site.guns) { const plan = planShip(createRng(3), id), g = buildShipMesh(plan, { ...PAINT }, { ground: true }); g.position.set(x, y + (GROUND[id].foot * plan.radius) / GROUND[id].reach, z); g.rotation.y = yaw + Math.PI; root.add(g); }
    for (const { id, at, yaw } of site.ships) { const s = shipOf(id); s.position.set(at[0], at[1] + 1.5, at[2]); s.rotation.y = yaw + Math.PI; root.add(s); } }
  if (m.list.length) root.add(m.finish(movingSkin(skinMaterial(noiseMap()), same), same)); movers = m;
  const add = (o) => { moving.push(o); root.add(o); return o; };
  const lamps = [c, ...far].flatMap((s) => s.lamps); if (lamps.length) add(glows(lamps)); if (cliffs) add(water(noiseMap())); if (birds) add(flock([-60, 176, 470], 95)); if (react === 'coming') { add(searchlights()); add(warnings(SIRENS)); } if (broken) add(hoses(broken));
  if (react === 'won') add(fireworks([[-150, 330, 130], [70, 372, 60], [-300, 300, 210], [-60, 330, 230], [140, 366, -40], [-250, 330, 60], [20, 384, 150], [-380, 320, 300]]));
  if (towed) { towed.ship = shipOf('interceptor'); root.add(towed.ship); }
  wings = []; root.traverse((o) => { o.userData.of && wings.push(o); });
  theBase().recast(); shut.value = react === 'coming' ? 0.94 : 0;
}
/** Cairn's own hour (src/render/base/hours.js), and the lamps and birds of this page with it. */
let hour = 11, hourSeconds = null; // `hourSeconds`: the clock itself, for a day that goes by
const theBase = () => starwake.homeBase, clockOf = () => hourSeconds ?? (hour / 24) * HOME.day;
function lightTo(at, seconds = null) {
  hour = at; hourSeconds = seconds; theBase().clock = clockOf; same.uLamp.value = 0.62 + 0.6 * LAMPS.value;
  for (const o of moving) { const u = o.material.uniforms; if (u.uDusk) u.uDusk.value = LAMPS.value; u.uFogTone?.value.copy(gfx.scene.fog.color); }
}
/** All that moves at `time`; `ships`: [{ at, yaw, pitch, roll, id }] flown over it, the first one's `was` where it lately was. */
const flown = new Map();
function tick(time, { ships = [], hour: at = 11, clock = null } = {}) {
  lightTo(at, clock); same.uTime.value = time; for (const o of moving) { const u = o.material.uniforms; if (u.uTime) u.uTime.value = time; if (u.uTall) u.uTall.value = gfx.renderer.domElement.height; if (u.uShip) { const s = ships[0]; u.uShip.value.set(...(s?.at ?? [0, -999, 0])); u.uWas.value.set(...(s?.was ?? s?.at ?? [0, -999, 0])); } }
  if (towed) { const t = towed(time); towed.ship.visible = t.size > 0; towed.ship.position.set(t.at[0], t.at[1] + 1.4, t.at[2]); towed.ship.rotation.set(0, t.yaw + Math.PI, 0); }
  for (const o of flown.values()) o.visible = false;
  ships.forEach(({ id = 'wayfarer', at, yaw, pitch = 0, roll = 0 }, i) => { const k = `${id}${i}`; if (!flown.has(k)) flown.set(k, shipOf(id)); const o = flown.get(k); if (o.parent !== gfx.scene) gfx.scene.add(o); o.visible = true; o.position.set(...at); o.rotation.set(pitch, yaw + Math.PI, roll, 'YXZ'); o.userData.fly?.(1 / 60, { ...o.userData.state, speed: 0.9, act: 0 }); });
}
/** A pass by your ship in a straight line at `speed`: at `time`, `from` [x, y, z] along `yaw`. */
const pass = (from, yaw, speed, time, more = {}) => { const at = (t) => [from[0] + Math.sin(yaw) * speed * t, from[1], from[2] + Math.cos(yaw) * speed * t]; return { at: at(time), was: at(time - 1.3), yaw, ...more }; };

/** One picture: `what` stood, at `time`, from `eye` to `look`. */
function shot({ what, time = 20, ships, hour: at = 11, eye, look, fov = 48, zoom = 1 }, [width, height]) {
  stage(what); tick(time, { ships, hour: at }); gfx.scene.traverse(shutters);
  const cam = gfx.camera; cam.clearViewOffset(); cam.position.set(...eye); cam.up.set(0, 1, 0); cam.lookAt(...look); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  starwake.view.redraw(); lightTo(at); starwake.view.redraw(); gfx.render(); const { width: W, height: H } = gfx.renderer.domElement, c = shot.c ??= document.createElement('canvas'), k = Math.min(W / width, H / height) / zoom; c.width = width; c.height = height;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(gfx.renderer.domElement, (W - width * k) / 2, (H - height * k) / 2, width * k, height * k, 0, 0, width, height); return c.toDataURL('image/jpeg', 0.92);
}
/** Its draws, by name: triangles or points each. */
const draws = () => { const out = {}; root.traverse((o) => { const n = o.geometry?.attributes.position?.count; if (n) { const k = o.name || 'guns and ships'; (out[k] ??= [0, 0])[0]++; out[k][1] += o.isPoints ? n : Math.round((o.geometry.index?.count ?? n) / 3); } }); return out; };
window.life = { stage, tick, shot, draws, pass, world, SITES, shutters, mover: (name, time) => movers.list.map((m, i) => [m.name, i]).filter(([n]) => n.startsWith(name)).map(([, i]) => movers.at(i, time)), root };
/** The same moment of the attack on the base, from your seat, at whatever hour: `what` 'ground' its vehicles, 'air' its raiders. Which enemy is before you. */
let foe = null;
function fight(what) {
  stage({ level: 5, posts: [], town: false, birds: false }); kit.roll({}, 60); kit.attackBase();
  const { sim } = starwake, war = sim.baseFight, f = sim.player.flight, far = (w) => w.lane.left[w.next] > 150;
  if (what === 'ground') { kit.until(() => war.vehicles.filter(far).length >= 4, 260); foe = war.vehicles.filter(far).at(-1).ship; kit.from(foe.flight.position, 170, 62, 24); }
  else { kit.until(() => (foe = war.fliers.find((e) => e.alive && e.flight.position.y > 240)), 260); kit.chase(foe, 90); }
  for (let k = 0; k < 50; k++) { kit.engage(foe); if (foe.dmg.hull < foe.dmg.hullMax * 0.6) foe.dmg.hull = foe.dmg.hullMax; f.position.y = Math.max(f.position.y, 236); starwake.advance(1 / 60); }
  return foe.role ?? foe.type;
}
/** That moment lit as at `at`; the enemies on screen, [x, y, half their size] in pixels each. */
function fightAt(at) {
  lightTo(at); starwake.view.redraw(); lightTo(at); starwake.advance(1 / 240); const { sim } = starwake, cam = gfx.camera, W = innerWidth, H = innerHeight;
  return sim.enemies.filter((e) => e.alive).map((e) => { const p = e.flight.position.clone().project(cam), d = e.flight.position.distanceTo(cam.position); return { role: e.role, x: (p.x + 1) * W / 2, y: (1 - p.y) * H / 2, z: p.z, r: (e.radius ?? 4) / d / Math.tan(cam.fov * Math.PI / 360) * H / 2, d }; }).filter(({ x, y, z }) => z < 1 && x > 0 && y > 0 && x < W && y < H);
}
Object.assign(window.life, { fight, fightAt, lightTo });
/** What a frame costs in milliseconds, each waited for, with the day held and passing in turn, so that what else the machine is at falls on both alike. */
window.life.timed = ({ n = 120, hour: at = 10, view }) => {
  const { renderer } = gfx, gl = renderer.getContext(), px = new Uint8Array(4), took = { held: [], passing: [] }; let now = (at / 24) * HOME.day; theBase().clock = () => now;
  const cam = gfx.camera; cam.clearViewOffset(); cam.position.set(...view.eye); cam.up.set(0, 1, 0); cam.lookAt(...view.look); cam.fov = view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const wait = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, one = () => { wait(); const t = performance.now(); starwake.view.redraw(); gfx.render(); wait(); return performance.now() - t; };
  for (let k = -4; k < n; k++) for (const way of ['held', 'passing']) { if (way === 'passing') now += 1 / 60; const t = one(); if (k >= 0) took[way].push(t); }
  const said = (l) => { const s = [...l].sort((a, b) => a - b), q = (v) => +s[Math.floor((s.length - 1) * v)].toFixed(2); return { quarter: q(0.25), median: q(0.5), p95: q(0.95) }; };
  return Object.fromEntries(Object.entries(took).map(([w, l]) => [w, said(l)]));
};
/** Off your strip at `at` and up into the space over Cairn, from the dock; then a picture of it, from your ship towards the giant with Cairn's edge below. */
function toSpace(at) {
  const { loop } = starwake; starwake.showBase('full', 'strip'); theBase().clock = () => (at / 24) * HOME.day; document.querySelector('.dock-launch').click(); loop.setPaused(true);
  for (let i = 0; i < 6000 && starwake.takeoff?.phase !== 'space'; i++) starwake.advance(1 / 60); for (let i = 0; i < 75; i++) starwake.advance(1 / 60); return starwake.takeoff?.phase ?? starwake.mode;
}
function space({ fov = 62, side = 0, up = 0 }, [width, height]) {
  const { sim } = starwake, [cairn, giant] = sim.plan.planets, cam = gfx.camera, at = sim.player.flight.position, V = (p) => new THREE.Vector3(...p), high = at.clone().sub(V(cairn.pos)).normalize(), to = V(giant.pos).sub(at).normalize(), right = to.clone().cross(high);
  starwake.view.redraw(); cam.position.copy(at).addScaledVector(to, -34).addScaledVector(high, 9); cam.up.copy(high); cam.lookAt(at.clone().addScaledVector(to, 400).addScaledVector(right, side * 400).addScaledVector(high, up * 400)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); gfx.render();
  const { width: W, height: H } = gfx.renderer.domElement, c = document.createElement('canvas'), k = Math.min(W / width, H / height); c.width = width; c.height = height; c.getContext('2d').drawImage(gfx.renderer.domElement, (W - width * k) / 2, (H - height * k) / 2, width * k, height * k, 0, 0, width, height); return c.toDataURL('image/jpeg', 0.92);
}
Object.assign(window.life, { toSpace, space });
/** Another planet of `biome` in the light of `at`: Cairn's own hours laid over its colours, the sun coming round from where its plan has it. Its lamps, its shadows and its stars are not there yet. */
let of = null;
function planet(biome, at) {
  if (of?.biome !== biome) { root.removeFromParent(); kit.roll({}, 60); kit.planet(biome); kit.run(3); const { world } = starwake.view; of = { biome, world, day: world.day, power: world.sun.intensity, hours: createHours(world.day) }; }
  const { world, day, power, hours } = of, n = hours.at(12), was = Object.fromEntries(['horizon', 'top', 'lit', 'dark', 'sky', 'key'].map((k) => [k, n[k].clone()])), [hemi, ambient] = [n.hemi, n.ambient], l = hours.at(at), by = (c, k) => c.clone().multiply(new THREE.Color(l[k].r / was[k].r, l[k].g / was[k].g, l[k].b / was[k].b));
  const { plan } = starwake.sim.terrain, turn = plan.sunAzimuth - HOME.star.noon.azimuth, way = (v) => v.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), turn), tones = cloudTones(biome, day);
  world.paint({ ...l, horizon: by(day.horizon, 'horizon'), top: by(day.zenith, 'top'), sun: way(l.sun), hemi: 0.75 * (l.hemi / hemi), ambient: 0.1 * (l.ambient / ambient) }, { lit: by(tones.lit, 'lit'), shade: by(tones.shade, 'dark'), under: by(tones.under, 'dark'), glow: tones.glow });
  world.sun.position.copy(way(l.way)).multiplyScalar(1000); world.sun.color.copy(l.key); world.sun.intensity = power * (l.power / 1.7); starwake.advance(1 / 60);
}
Object.assign(window.life, { planet });
