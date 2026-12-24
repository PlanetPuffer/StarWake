// The enemy ships' design page: the new ships and today's in the game's own light, sky, bloom and tone mapping.
// Built from the game's ship kit (src/gen/shipkit); pictures.mjs bundles it and takes the pictures. The common fighters
// (group 1) and the odd ones (group 2) are in the game, so their `today` is the new ship.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../../../src/gen/shipplan.js';
import { SIDE_ROLES, planRole } from '../../../src/gen/sidekits.js';
import { ownSide } from '../../../src/sim/sides.js';
import { pickPalette, wornPalette } from '../../../src/gen/palettes.js';
import { pickSidePalette } from '../../../src/gen/sidepaints.js';
import { createBackdrop } from '../../../src/render/backdrop.js';
import { createHighFrame } from '../../../src/render/highframe.js';
import { FLAME } from '../../../src/render/flames.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { buildCapitalMesh } from '../../../src/render/capital.js';
import { BASTION } from '../../../src/gen/capitalplan.js';
import { SEAT, createMount } from '../../../src/sim/boss.js';
import { bossParts } from '../../../src/sim/bossparts.js';
import { createKit, pieceOf } from '../../../src/gen/shipkit/kit.js';
import { restState } from '../../../src/gen/shipkit/motion.js';
import { CARRIED, RAIDER_ROLES, altOf, drawRaider } from '../../../src/gen/shipkit/raiders.js';
import { buildKitShip, paintsOf } from '../../../src/render/kitship.js';
import { BEASTS, beast, onTrail } from './beasts.js';
import { HULKS } from './hulks.js';
import { SECONDS, createFilm } from './film.js';

const lerp = (a, b, t) => a + (b - a) * t;
const mid = (id) => (ROLE_RADIUS[id][0] + ROLE_RADIUS[id][1]) / 2;
const sided = (id) => SIDE_ROLES.has(id) || ownSide(id) || id === 'dropship';
const paletteOf = (id, side, shade) => (sided(id) ? pickSidePalette(createRng(shade), side, id) : pickPalette(createRng(shade), BEASTS.includes(id) ? 'creature' : 'raider', id));
/** The parts a boss of role `id` carries, planned for one of the middle size. */
const partsOf = (plan) => (plan.mounts || plan.body ? bossParts(plan, 5) : []);
const midPlan = (id) => { for (let i = 0; ; i++) { const plan = planShip(createRng(i), id); if (Math.abs(plan.radius / mid(id) - 1) < 0.02) return plan; } };

/** `make(part, i)`'s mesh of each of `parts` stood on its mount on `object`, as sim/boss.js pins them, `size` the host's scale. */
function placeParts(object, parts, size, make) {
  parts.forEach((p, i) => {
    const m = make(p, i), mount = createMount(null, p.mount);
    m.quaternion.copy(mount.rest);
    m.position.copy(mount.offset).addScaledVector(mount.normal, p.plan.radius * SEAT[p.role]).multiplyScalar(size);
    if (mount.offset.x < 0) m.scale.x *= -1;
    object.add(m);
  });
}

/** An enemy's paints: its side's, its lamps its type's colour, `flesh` the red of a rogue's bounty ring. */
function enemyPaints(palette) {
  const p = paintsOf({ patch: 0x8d9094, ...palette });
  if (palette.mark !== undefined) p.body = p.body.clone().lerp(new THREE.Color(0x59616c), 0.14); // a rogue's black, just off it, so its shape is seen
  return { ...p, lamp: new THREE.Color(palette.glow), flesh: new THREE.Color(palette.mark ?? palette.dark), vein: new THREE.Color(0xff5a20).multiplyScalar(2) }; // `vein`: a furnace
}

/**
 * Dark paint against black space, as the Bastion's was made to read (capitalplan.js BASTION `fill`): its darks lifted
 * toward a mid grey and a bigger share of it given off as light (`fill`). A `boss`, seen whole and from far, and the
 * tender, which no fire lights, more: plates, recesses and bare metal in even steps apart, and more edge light near (`edge`).
 */
const LIFT = {
  dark: { fill: 0.3, edge: 0.3, to: { body: [0x8b9199, 0.12], dark: [0x5d646d, 0.35], soot: [0x23272c, 0.6] } },
  boss: { fill: 0.2, edge: 0.5, to: { body: [0x8b9199, 0.62], patch: [0xa4a7a8, 0.6], dark: [0x5d646d, 0.6], metal: [0x9aa3ae, 0.5], soot: [0x23272c, 1] } },
};
const lightness = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const liftOf = (id, paints) => (HULKS[id] || id === 'tender' ? LIFT.boss : lightness(paints.body) < 0.12 ? LIFT.dark : null);
function lifted(paints, lift) {
  const p = { ...paints };
  for (const [slot, [grey, share]] of Object.entries(lift?.to ?? {})) p[slot] = p[slot].clone().lerp(new THREE.Color(grey), share);
  return p;
}

/**
 * The halo (paint.js `uHalo`) of a ship of role `id` with these `engines`, `dist` off: none up close, where you see the
 * hull; far off, where the glow is what you see first, enough that all its mouths' glow together is in step with the
 * ship's size, whatever the bells are (a glow's light goes by its mouth's area and by the halo's cube).
 */
const HALO = { near: 90, far: 280, light: 5, less: { ironmaw: 0.6, strafer: 0.6, sniper: 0.5, minelayer: 0.7, aegis: 0.45, courier: 0.65, reaver: 0.6, tether: 0.8 } }; // `less`: narrow ships, and those that burn several small fires
function haloAt(dist, id, engines) {
  const r = mid(id), light = HALO.light * (HALO.less[id] ?? 1);
  const t = Math.min(1, Math.max(0, (dist - HALO.near) / (HALO.far - HALO.near))), mouths = engines.reduce((n, [, , , w, h]) => n + Math.max(w, h) ** 2, 0);
  return 1 + t * Math.max(0, Math.cbrt((light * r * r) / mouths) - 1);
}

/** Role `id` redrawn as `side` builds it, or (`ally`) as one of your own wing wears it. `userData.pose(state, flame length)` stands it. */
function redrawn(id, { side = 'compact', shade = 3, fine = true, hurt = 0, hidden = [], lamp = 1, scale = 1, dist = 40, ally = false, alt = id === 'buzzsaw' && side === 'rogue', palette = ally ? wornPalette(createRng(shade), side, true) : paletteOf(id, side, shade) } = {}) {
  const far = Math.min(1, Math.max(0, (dist - 80) / 170)); // near, its paint says who built it; far off, its rim, its lamps and its engines' glow say where and what it is
  if (BEASTS.includes(id)) { const o = beast(id, paletteOf(id, side, shade), mid(id), { parts: partsOf(midPlan(id)), far }); o.scale.setScalar(scale); return o; }
  const k = createKit({ fine }), made = (RAIDER_ROLES.includes(id) ? drawRaider(k, { role: id, side, alt }) : HULKS[id](k, side)) ?? {};
  const paints = enemyPaints(palette), lift = liftOf(id, paints);
  const { object, hull, flame, moves } = buildKitShip(k, { seed: shade + 11, palette, radius: mid(id), flame: made.flame ?? mid(id) * 0.35, paints: lifted(paints, lift) }), { geometry, material } = hull;
  material.userData.u.uHurt.value = hurt;
  if (lift) material.userData.u.uFill.value = lift.fill;
  material.userData.u.uRim.value.multiplyScalar(lerp(lift?.edge ?? 0.22, id === 'tender' ? 2.82 : 1.2, far)); // a tender has no engines to be seen by
  hidden.forEach((name) => moves.hide(name));
  if (flame) flame.userData.glow(haloAt(dist, id, k.engines), far); // far off it stands behind the ship, so its outline shows against it
  if (CARRIED[id] && id !== 'reaver') { // the parts it carries on its mounts, each a ship of its own
    let plan;
    for (let i = 0; !plan || altOf(id, plan) !== alt; i++) plan = planRole(createRng(i), id, side);
    placeParts(object, partsOf(plan), mid(id) / plan.radius, () => redrawn(CARRIED[id], { side, fine, lamp, dist, palette }));
  }
  object.scale.setScalar(scale);
  object.userData = {
    made, palette, moves, material, geometry, parts: k.parts,
    pose: (state, length) => { moves.set(state); material.userData.u.uLamp.value = lamp * (0.7 + 1.8 * state.act) * (1 + 2.6 * far); if (flame) material.userData.u.uFire.value = flame.userData.set(length); },
    count: { tris: geometry.attributes.position.count / 3, flame: flame ? flame.geometry.index.count / 3 : 0, draws: flame ? 2 : 1, moving: k.parts.length },
  };
  return object;
}

/** Role `id` as it is in the game today. */
function today(id, { side = 'compact', shade = 3, seed = 2 } = {}) {
  const plan = SIDE_ROLES.has(id) || ownSide(id) ? planRole(createRng(seed), id, side) : id === 'dropship' || BEASTS.includes(id) ? planShip(createRng(seed), id) : midPlan(id);
  const palette = paletteOf(id, side, shade), mesh = buildShipMesh(plan, palette), object = new THREE.Group(), parts = partsOf(plan), placed = [];
  parts.forEach((p, i) => { // its parts on their mounts, as sim/boss.js pins them
    const m = buildShipMesh(p.plan, palette), on = p.mount.on === undefined ? null : placed[p.mount.on];
    if (p.role === 'coil') onTrail(m, p.mount.dist);
    else {
      m.quaternion.copy(createMount(null, p.mount).rest);
      m.position.fromArray(p.mount.pos ?? [0, 0, 0]);
      if (on) { m.position.applyQuaternion(on.quaternion).add(on.position); m.quaternion.premultiply(on.quaternion); }
    }
    placed[i] = m;
  });
  object.add(mesh, ...placed);
  object.scale.setScalar(mid(id) / plan.radius);
  let tris = 0, draws = 0;
  object.traverse((o) => { if (o.isMesh || o.isSprite) { draws++; tris += o.isSprite ? 2 : (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
  object.userData = { pose: (state, length) => mesh.userData.setEngines?.(length, Math.min(length, FLAME.top)), count: { tris, draws, flame: 0 } };
  return object;
}

const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const frame = createHighFrame();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.5, 20000);
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0, 0);
const sky = createBackdrop({ colors: [0x14304e, 0x2a1c44], density: 0.5 }, 7);
sky.bake(renderer);
scene.add(sky.object);
const sun = new THREE.DirectionalLight(0xfff1dd, 2.6); // a sector's light (render/view.js buildSpaceWorld)
scene.add(sun, sun.target, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));
const stage = new THREE.Group();
scene.add(stage);

/** The Hegemony's capital, whose hull was made readable against black space: what a dark hull is measured by (see `tones`). */
function bastion() {
  const o = buildCapitalMesh(BASTION, 'high', true);
  o.userData.pose = () => {};
  return o;
}
const FLAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
/** One picture: `ships` ({ id, side, old, at, turn, state, length, hidden, ... }) from `eye` toward `aim`; `flat` their cut-outs, white on black. */
function draw({ ships, eye, aim, fov = 40, w, h, ratio = 2, sunAt = [-0.55, 0.7, 0.45], up = [0, 1, 0], flat = false }) {
  stage.clear();
  for (const s of ships) {
    const o = s.id === 'bastion' ? bastion() : s.old ? today(s.id, s) : redrawn(s.id, s);
    o.position.set(...(s.at ?? [0, 0, 0]));
    o.rotation.set(...(s.turn ?? [0, 0, 0]), 'YXZ');
    o.userData.pose({ ...restState(), ...s.state }, s.length ?? 1.4);
    if (flat) o.traverse((m) => { if (/flame|windows|lamps|lights/.test(m.name) || m.isSprite) m.visible = false; else if (m.isMesh) m.material = cutout(m.material); });
    stage.add(o);
  }
  sky.object.visible = !flat;
  sun.position.set(...sunAt).multiplyScalar(1000);
  size(w, h, ratio);
  camera.fov = fov;
  camera.up.set(...up);
  camera.position.set(...eye);
  camera.lookAt(...aim);
  camera.updateProjectionMatrix();
  sky.object.position.copy(camera.position);
  if (flat) { renderer.render(scene, camera); } else frame.render(renderer, scene, camera);
}
/** A ship's material as its bare outline: its moving parts still where they stand. */
function cutout(m) {
  if (!m.userData.u && !m.userData.creature) return FLAT;
  const c = new THREE.MeshStandardMaterial({ map: m.map, side: m.side });
  Object.assign(c.userData, { u: m.userData.u, creature: m.userData.creature, rim: m.userData.rim });
  c.onBeforeCompile = function (shader) { m.onBeforeCompile.call(this, shader); shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, 'gl_FragColor = vec4(1.0); }'); };
  c.customProgramCacheKey = () => (m.userData.u ? 'ship-kit-cutout' : 'creature-cutout');
  return c;
}
/** Several pictures on one sheet `w` by `h`: `tiles` ({ x, y, w, h, label, ...what `draw` takes }), `ink` text on it. Its data URL. */
function sheet({ tiles, w, h, ratio = 2, type = 'image/png', texts = [] }) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  for (const t of tiles) {
    draw({ ratio, ...t });
    g.imageSmoothingQuality = 'high';
    if (t.flat) g.filter = 'invert(1)';
    g.drawImage(canvas, t.x, t.y, t.w, t.h);
    g.filter = 'none';
    if (t.label) { g.font = `500 ${t.size ?? 26}px -apple-system, sans-serif`; g.fillStyle = t.flat ? '#333' : 'rgba(215,225,240,0.85)'; g.fillText(t.label, t.x + 18, t.y + (t.size ?? 26) + 12); }
  }
  for (const t of texts) { g.font = `500 ${t.size ?? 26}px -apple-system, sans-serif`; g.fillStyle = t.color ?? 'rgba(215,225,240,0.85)'; g.fillText(t.text, t.x, t.y); }
  return c.toDataURL(type, 0.92);
}
function size(w, h, ratio) {
  renderer.setPixelRatio(1);
  renderer.setSize(w * ratio, h * ratio, false);
  frame.setSize(w * ratio, h * ratio);
  camera.aspect = w / h;
}
/** What each builder's ship of role `id` costs, new (near and far off) and today's, and how far it reaches against its radius. */
function count(id, side) {
  const n = redrawn(id, { side }), hull = n.children[0], p = hull.geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p);
  let far = 0;
  for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) * hull.scale.x);
  const old = today(id, { side }), oldBox = new THREE.Box3();
  old.traverse((o) => { if (o.isMesh && !/flame|glow/.test(o.name)) oldBox.expandByObject(o); });
  const t0 = performance.now();
  redrawn(id, { side });
  const ms = +(performance.now() - t0).toFixed(0);
  return { id, side, today: old.userData.count, todayBox: [oldBox.min, oldBox.max].map((v) => v.toArray().map((n) => +n.toFixed(1))), fresh: n.userData.count, afar: redrawn(id, { side, fine: false }).userData.count, ms, radius: mid(id), reach: +far.toFixed(2), min: box.min.toArray().map((v) => +v.toFixed(1)), max: box.max.toArray().map((v) => +v.toFixed(1)) };
}
const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(70, 3), new THREE.MeshStandardMaterial({ color: 0x6d655c, roughness: 1, flatShading: true }));
rock.position.set(0, 0, -90);
const nebula = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2c3f63) })); // a nebula's brightest wash
nebula.position.set(0, 0, -900);
/**
 * How far a ship stands out in the game's own pixels (70 degrees over a screen 1080 high, two a point) from `dist` off,
 * over four ways it may face: the picture with it less the picture without it. `light` the sum of that, `spot` how many
 * pixels change by a twentieth of white or more, `peak` the most one changes. `behind`: 'sky', 'nebula' or 'rock'.
 */
function standsOut(id, { side, old, dist, behind = 'sky' }) {
  const n = 120, fov = (2 * Math.atan((n * 2 * Math.tan((35 * Math.PI) / 180)) / 2160 / 1) * 180) / Math.PI, ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.canvas.width = ctx.canvas.height = 2 * n;
  const read = () => { ctx.drawImage(canvas, 0, 0); return ctx.getImageData(0, 0, 2 * n, 2 * n).data; };
  const out = { light: 0, spot: 0, peak: 0 };
  for (const turn of [[0.1, 2.6, 0.2], [0, 1.4, 0], [0.2, 0.4, -0.3], [-0.3, -2.0, 0.4]]) {
    const shown = { eye: [0, 0, dist], aim: [0, 0, 0], fov, w: n, h: n, ratio: 2 }, prop = behind === 'rock' ? rock : behind === 'nebula' ? nebula : null;
    if (prop) scene.add(prop);
    draw({ ...shown, ships: [] });
    const bare = read();
    draw({ ...shown, ships: [{ id, side, old, dist, turn, length: 2 }] });
    const with_ = read();
    if (prop) scene.remove(prop);
    for (let i = 0; i < bare.length; i += 4) {
      const d = Math.abs(0.2126 * (with_[i] - bare[i]) + 0.7152 * (with_[i + 1] - bare[i + 1]) + 0.0722 * (with_[i + 2] - bare[i + 2])) / 255;
      out.light += d / 4;
      if (d >= 0.05) out.spot += 0.25;
      out.peak = Math.max(out.peak, d);
    }
  }
  return out;
}
const lstar = (r, g, b) => { // CIE L* of a screen colour (0 to 255 each)
  const lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
};
/**
 * How light a hull is on screen, `dist` off against black space, over four ways it may face: the CIE L* that a tenth, a
 * quarter, half and three quarters of its pixels lie under, and the share under 10 (black to the eye).
 */
function tones(id, { side = 'rogue', shade = 3, old = false, dist, tall }) {
  const n = 240, ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), all = [];
  ctx.canvas.width = ctx.canvas.height = n;
  const read = () => { ctx.drawImage(canvas, 0, 0); return ctx.getImageData(0, 0, n, n).data; };
  for (const turn of [[0.1, 2.6, 0.2], [0, 1.4, 0], [0.2, 0.4, -0.3], [-0.3, -2.0, 0.4]]) {
    const shown = { eye: [0, 0, dist], aim: [0, 0, 0], fov: (2 * Math.atan(tall / 2 / dist) * 180) / Math.PI, w: n, h: n, ratio: 1, ships: [{ id, side, shade, old, dist, turn, length: 1 }] };
    draw(shown);
    const lit = read();
    draw({ ...shown, flat: true });
    const mask = read();
    for (let i = 0; i < mask.length; i += 4) if (mask[i] > 100) all.push(lstar(lit[i], lit[i + 1], lit[i + 2]));
  }
  all.sort((a, b) => a - b);
  return [0.1, 0.25, 0.5, 0.75].map((q) => +all[Math.floor(q * all.length)].toFixed(1)).concat(+(all.filter((v) => v < 10).length / all.length).toFixed(2));
}
let reel = null;
/** The film's frame at `t` seconds, `w` by `h`. */
function filmAt(t, w, h) {
  if (!reel) { stage.clear(); reel = createFilm({ group: stage, camera, make: redrawn, pieceOf }); }
  sky.object.visible = true;
  sun.position.set(-550, 700, 450);
  size(w, h, 1);
  reel.at(t);
  camera.updateProjectionMatrix();
  sky.object.position.copy(camera.position);
  frame.render(renderer, scene, camera);
  return canvas.toDataURL('image/jpeg', 0.95);
}
window.enemyLooks = { SECONDS, filmAt, standsOut, tones, sheet, count, mid };
