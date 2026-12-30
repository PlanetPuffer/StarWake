// The war map's shapes: the game's own ships as flat drawings in two tones, their outline and what the light strikes, traced
// into paths. Run by mapshapes.mjs, which writes src/ui/mapshapes.js. A new or redrawn ship needs nothing here but a place in SHAPES (a
// boss, a capital or a ship you fly not even that; one that its side does not tell, a line in BEST): run it again.
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { drawBeacon } from '../src/gen/shipkit/beacon.js';
import { drawLivingHull } from '../src/gen/shipkit/livinghull.js';
import { buildKitShip } from '../src/render/kitship.js';
import { planShip, planStation } from '../src/gen/shipplan.js';
import { planRole } from '../src/gen/sidekits.js';
import { hullPalette, tenderPalette, wornPalette } from '../src/gen/palettes.js';
import { createActors } from '../src/render/actors.js';
import { createCapitalView } from '../src/render/capitalview.js';
import { createWarship } from '../src/render/warship.js';
import { ARSENAL } from '../src/gen/warships/arsenal.js';
import { DREADNOUGHTS } from '../src/gen/warships/dreadnought.js';
import { BALL, FIRES_AT, MAELSTROM, UNIT } from '../src/gen/warships/maelstrom.js';
import { BARGE } from '../src/gen/warships/barge.js';
import { ORGAN } from '../src/gen/warships/organ.js';
import { HORNS, UNIT as ORGAN_UNIT } from '../src/gen/warships/organlayout.js';
import { buildSlices, get, pending } from '../src/render/kitbuild.js';
import { buildShipMesh } from '../src/render/ships.js';
import { BOSS_DRAW } from '../src/sim/run.js';
import { RAIDED } from '../src/sim/capitalraid.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { BASE_SHIP, FLOWN_IDS } from '../src/sim/progress.js';
import { stageShow } from '../src/sim/show.js';
import { DEFAULT_LOADOUT } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';

// Where each is seen from (its bow is -z, and lies to the right), where up is and where the light comes from.
const SIDE = { from: [1, 0.2, 0.1], up: [0, 1, 0], sun: [0, 1, 0.35] };
const ABOVE = { from: [0, 1, 0], up: [-1, 0, 0], sun: [-0.7, 0.9, -0.3] };
const QUARTER = { from: [1, 0.75, -0.35], up: [0, 1, 0], sun: [0.2, 1, 0.5] };
const FRONT = { from: [0.35, 0.35, -1], up: [0, 1, 0], sun: [0.3, 1, -0.4] };
const VIEWS = { side: SIDE, above: ABOVE, quarter: QUARTER, front: FRONT };

const settle = (object) => { object.updateMatrixWorld(true); return object; };
/** Boss `id` whole, as the Encounters tab stages it, once it has flown for `flown` seconds; it alone. */
function boss(id, flown = 0, stand = null) {
  const variant = encounterVariants(id, {}, null)[0], show = stageShow({ id, variant, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
  const root = new THREE.Group(), actors = createActors(show.sim, root), { sim } = show, own = [sim.boss, ...sim.boss.parts];
  const frame = () => { for (const e of own) e.arrival = 0; stand?.(sim.boss); actors.sync(1 / 60, 1, sim.time, 'high'); };
  frame();
  if (pending()) { while (pending()) buildSlices(1000); actors.dispose(); return boss(id, flown, stand); } // its hull is built now: from the start with it
  for (let i = 0; i < 60 * flown; i++) { actors.beforeStep(); show.step(1 / 60); frame(); }
  for (let i = 0; i < (stand ? 180 : 6); i++) frame();
  const meshes = new Set(own.map((e) => actors.meshOf(e)));
  if (flown) for (const o of root.children[0].children) o.visible = meshes.has(o);
  for (const e of [sim.player, ...sim.enemies]) { const m = actors.meshOf(e); if (m && !meshes.has(m)) m.visible = false; }
  const turned = new THREE.Group(), inner = new THREE.Group(), { position, quaternion } = sim.boss.flight;
  root.position.copy(position).negate();
  inner.quaternion.copy(quaternion).invert();
  inner.add(root);
  turned.add(inner);
  settle(turned);
  turned.userData.box = own.filter((e) => e.alive).reduce((box, e) => { const at = root.localToWorld(e.flight.position.clone()), r = new THREE.Vector3(1, 1, 1).multiplyScalar(e.radius); return box.expandByPoint(at.clone().add(r)).expandByPoint(at.clone().sub(r)); }, new THREE.Box3());
  return turned;
}
const capital = (design) => { const v = createCapitalView({ design, broken: [] }); v.frame(0.016, 760, 420); return settle(v.model); };
const mesh = (plan, worn = 'compact') => settle(buildShipMesh(plan, wornPalette(createRng(3), worn)));
const raider = (role, side) => mesh(planRole(createRng(5), role, side));
const drone = () => new THREE.Mesh(get({ swarm: 'drone' }, true).geometry, new THREE.MeshBasicMaterial());

/** What belongs to those of `design`'s fittings that `names` fits, as BEST's `tells`. */
const fitted = (design, names) => design.fittings.flatMap(({ name }, i) => (names.test(name) ? [`dial == ${i}`] : [])).join(' || ');
/** Warship `design` with those of its fittings `open` names `far` open, and what it `held`. */
const posed = (design, open = /^$/, far = 1, held = null) => () => {
  const ship = createWarship(design);
  for (const [name, f] of Object.entries(ship.fittings)) if (open.test(name)) f.open = far;
  ship.pose();
  const g = new THREE.Group();
  g.add(ship.object);
  if (held) g.add(held());
  return settle(g);
};

/** The black ball between the Maelstrom's arms, which its hull does not hold. */
const ball = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(BALL.r * UNIT, 48, 32), new THREE.MeshBasicMaterial()); m.position.z = BALL.z * UNIT; return m; };

/**
 * How each boss and capital is best told from the rest, where it is not plainly from its side: `view`; `make`, how it stands;
 * `flown`, the seconds it flies first, for one whose body follows its head; and `tells`, what its light tone is: GLSL over a
 * point's place `at` and facing `n` (the ship's own: its bow is -z), the fitting `dial` it belongs to and its paint `slot`.
 * With no `tells`, the light tone is where the light strikes.
 */
const BEST = {
  carrier: { view: ABOVE, tells: 'n.y > 0.9 && at.y > 15.0 && at.y < 26.0' }, // its deck
  dreadnought: { view: ABOVE, make: posed(DREADNOUGHTS[3]), tells: fitted(DREADNOUGHTS[3], /^gun/) }, // its five rows of great guns, abeam
  arsenal: { view: SIDE, make: posed(ARSENAL, /^frame/), tells: fitted(ARSENAL, /^frame/) }, // its launch frames, raised
  maelstrom: { view: { from: [0, 0, -1], up: [0, 1, 0], sun: [0, 1, -0.5] }, make: posed(MAELSTROM, /^arm/, FIRES_AT, ball), tells: 'distance(at, vec3(0.0, 0.0, -59.4)) < 25.5 || at.z < -70.0' }, // the ball between its three arms, and their ends
  ironmaw: { view: ABOVE, make: () => boss('ironmaw', 0, (ship) => { ship.ai.open = 1.8; }), tells: 'at.y > 20.0 || at.z < -40.0' }, // its open jaw, its railgun
  prism: { view: ABOVE, tells: 'abs(at.x) > 52.0 || (at.z < -60.0 && abs(at.x) < 14.0)' }, // its lance and its mirrors
  hiveark: { view: ABOVE, tells: '(abs(at.x) > 92.0 && at.y < -20.0) || (abs(at.x) < 50.0 && at.y > 100.0)' }, // its three old hulls about the growth
  barge: { view: ABOVE, make: posed(BARGE), tells: fitted(BARGE, /^(drum|emitter)/) }, // its two cell blocks and the yard between, its drums and its beam
  organ: { view: { from: [0, 0, -1], up: [0, 1, 0], sun: [0, 1, -0.5] }, make: posed(ORGAN), tells: [fitted(ORGAN, /^sat/), ...HORNS.map((h) => `distance(at, vec3(${h.at.map((v) => (v * ORGAN_UNIT).toFixed(1))})) < ${(0.5 * Math.min(h.w, h.h) * ORGAN_UNIT).toFixed(1)}`)].join(' || ') }, // its bank of horns and its satellites, from in front
  stormfort: { view: ABOVE }, ghost: { view: ABOVE }, devilfish: { view: ABOVE },
};
/** The gate beacon: its tower alone. */
const livingHull = () => { const k = createKit(); drawLivingHull(k); return settle(buildKitShip(k, { palette: hullPalette(), radius: 1, flame: 0 }).object); };
const gateBeacon = () => { const k = createKit(); drawBeacon(k); return settle(buildKitShip(k, { palette: { ...tenderPalette(), rim: null }, radius: 1, flame: 0 }).object); };
const STATIONS = { compact: QUARTER, hegemony: SIDE };
/** Every shape: what builds it and its best view, its side where none is said. */
export const SHAPES = {
  ...Object.fromEntries([...Object.keys(BOSS_DRAW).filter((id) => id !== 'droneswarm'), 'barge'].map((id) => [id, { make: () => boss(id, BEST[id]?.flown), ...BEST[id] }])),
  ...Object.fromEntries(Object.values(RAIDED).map((id) => [id, { make: () => capital(id), ...BEST[id] }])),
  ...Object.fromEntries(FLOWN_IDS.map((id) => [id, { make: () => mesh(planShip(createRng(3), id)), view: ABOVE }])),
  ...Object.fromEntries(['compact', 'hegemony', 'rogue'].flatMap((side) => [
    [`raider-${side}`, { make: () => raider('strafer', side), view: ABOVE }],
    [`courier-${side}`, { make: () => raider('courier', side), view: ABOVE }],
  ])),
  ...Object.fromEntries(['compact', 'hegemony'].map((side) => [`station-${side}`, { make: () => mesh(planStation(createRng(5), side), side), view: STATIONS[side] }])),
  freighter: { make: () => mesh(planShip(createRng(5), 'freighter', null, null, 1, 'tanker')), view: ABOVE },
  oldguard: { make: () => mesh(planShip(createRng(5), 'oldguard')), view: ABOVE },
  gatebeacon: { make: gateBeacon, view: SIDE },
  livinghull: { make: livingHull, view: FRONT },
  creature: { make: () => mesh(planShip(createRng(5), 'veilwing')), view: ABOVE },
  drone: { make: drone, view: QUARTER },
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
const N = 1000;

/** `material` as itself, posed by its own shader, but showing how lit it is (red) and whether it is what `tells` (green). */
function shown(material, sun, eye, tells) {
  const was = material.onBeforeCompile, key = `${tells}|${sun}|${eye}|${material.customProgramCacheKey()}`;
  const vec = (v) => `vec3(${v.map((x) => x.toFixed(4)).join()})`;
  material.onBeforeCompile = (shader, r) => {
    was.call(material, shader, r);
    const has = (name) => new RegExp(`attribute [^;]*\\b${name}\\b`).test(shader.vertexShader);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 mAt; varying float mDial, mSlot;\nvoid main() {')
      .replace('#include <project_vertex>', `#include <project_vertex>\nmAt = (modelMatrix * vec4(transformed, 1.0)).xyz; mDial = ${has('act') ? 'act.x' : '-1.0'}; mSlot = ${has('slot') ? 'slot' : '-1.0'};`);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 mAt; varying float mDial, mSlot;\nvoid main() {')
      .replace(/}\s*$/, `  vec3 at = mAt, n = normalize(cross(dFdx(mAt), dFdy(mAt))); if (dot(n, ${vec(eye)}) < 0.0) n = -n;
  int dial = int(floor(mDial + 0.5)), slot = int(floor(mSlot + 0.5));
  gl_FragColor = vec4(max(0.0, dot(n, normalize(${vec(sun)}))), (${tells ?? 'false'}) ? 1.0 : 0.0, 0.0, 1.0);
}`);
  };
  material.customProgramCacheKey = () => key;
  material.side = THREE.DoubleSide;
  return material;
}

/** `object` from `view` with no perspective: how much of it covers each of N by N pixels, and how lit it is, 0 to 1, or how much of it `tells`, fine fittings blurred away. */
function seen(object, { from, up, sun }, tells, soft, calm) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1e5), ready = new Set();
  object.traverse((o) => {
    if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return;
    if (!o.isMesh || o.material.transparent || o.material.blending === THREE.AdditiveBlending) { o.visible = false; return; }
    if (o.material.isShaderMaterial) o.material = new THREE.MeshBasicMaterial();
    if (!ready.has(o.material)) { ready.add(o.material); shown(o.material, sun, from, tells); }
  });
  scene.add(object);
  scene.updateMatrixWorld(true);
  const box = object.userData.box ?? new THREE.Box3().setFromObject(object, true);
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length();
  cam.up.set(...up);
  cam.position.copy(c).addScaledVector(new THREE.Vector3(...from).normalize(), r * 2);
  cam.lookAt(c); cam.far = r * 4; cam.left = cam.bottom = -r * 0.55; cam.right = cam.top = r * 0.55;
  cam.updateProjectionMatrix();
  renderer.setSize(N, N, false);
  const k = document.createElement('canvas'), q = k.getContext('2d', { willReadFrequently: true });
  k.width = k.height = N;
  const read = (px) => { q.clearRect(0, 0, N, N); q.filter = px ? `blur(${px}px)` : 'none'; q.drawImage(renderer.domElement, 0, 0); return q.getImageData(0, 0, N, N).data; };
  // Close on it first, so every shape is traced at the same size whatever its box.
  renderer.render(scene, cam);
  const flat = read(0);
  let [x0, y0, x1, y1] = [N, N, 0, 0];
  for (let i = 3; i < flat.length; i += 4) if (flat[i] > 128) { const p = (i - 3) / 4, x = p % N, y = Math.floor(p / N); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const half = r * 0.55, at = (v) => (v / N) * 2 * half - half, size = (Math.max(x1 - x0, y1 - y0) / N) * half * 1.1, cx = at((x0 + x1) / 2), cy = -at((y0 + y1) / 2);
  Object.assign(cam, { left: cx - size, right: cx + size, bottom: cy - size, top: cy + size });
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  const body = read(soft), lit = read(calm), cover = new Float32Array(N * N), light = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { cover[i] = body[4 * i + 3] / 255; light[i] = lit[4 * i + (tells ? 1 : 0)] / 255 * (lit[4 * i + 3] / 255); }
  return { cover, light };
}

/** The outlines of where `f` is over `level`: closed runs of [x, y], by marching squares. */
function outlines(f, level) {
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : f[y * N + x]), next = new Map();
  const cut = (a, b) => (level - a) / (b - a);
  for (let y = -1; y < N; y++) for (let x = -1; x < N; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
    const code = (a > level) | ((b > level) << 1) | ((c > level) << 2) | ((d > level) << 3);
    if (!code || code === 15) continue;
    const T = () => [`${x},${y},h`, x + cut(a, b), y], R = () => [`${x + 1},${y},v`, x + 1, y + cut(b, c)], B = () => [`${x},${y + 1},h`, x + cut(d, c), y + 1], L = () => [`${x},${y},v`, x, y + cut(a, d)];
    // Each piece runs with the shape on its right.
    const run = { 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]] }[code];
    for (const [p, q] of run) { const [k0, px, py] = p(), [k1] = q(); next.set(k0, { to: k1, at: [px, py] }); }
  }
  const out = [];
  while (next.size) {
    const start = next.keys().next().value, line = [];
    for (let k = start; next.has(k);) { const n = next.get(k); next.delete(k); line.push(n.at); k = n.to; }
    out.push(line);
  }
  return out;
}
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0)) / 2;
/** `line` with only the points that matter by more than `e` (Douglas and Peucker). */
function thin(line, e) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < line.length - 1; i++) { const d = len === 1 && !dx && !dy ? Math.hypot(line[i][0] - a[0], line[i][1] - a[1]) : Math.abs((line[i][0] - a[0]) * dy - (line[i][1] - a[1]) * dx) / len; if (d > far) { far = d; at = i; } }
  return far <= e ? [a, b] : [...thin(line.slice(0, at + 1), e).slice(0, -1), ...thin(line.slice(at), e)];
}

/** Shape `name`: `{ w, h, body, lit }`, 100 units along its longer side, its paths filled even-odd. */
function trace(name, view) {
  const { make, tells } = SHAPES[name], [soft, calm, fine, spots] = tells ? [4, 4, 1.7, 500] : [7, 20, 2.4, 1500], { cover, light } = seen(make(), view, tells, soft, calm);
  const runs = (f, level, least) => outlines(f, level).filter((p) => area(p) > least).map((p) => { const half = p.length >> 1; return [...thin(p.slice(0, half + 1), fine).slice(0, -1), ...thin([...p.slice(half), p[0]], fine).slice(0, -1)]; }).filter((p) => p.length > 2);
  const body = runs(cover, 0.5, 300), sorted = Float32Array.from(light).filter((v, i) => cover[i] > 0.5).sort(), level = tells ? 0.5 : sorted[Math.floor(sorted.length * 0.62)] ?? 0.5; // the lightest four parts in ten
  const lit = runs(light.map((v, i) => (cover[i] > 0.5 ? v : 0)), level, spots);
  if (!body.length) throw new Error(`${name}: nothing of it is drawn`);
  const xs = body.flat().map((p) => p[0]), ys = body.flat().map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0, k = 100 / Math.max(W, H);
  const n = (v) => String(Math.round(v * 10) / 10), d = (all) => all.map((p) => `M${p.map(([x, y]) => `${n((x - x0) * k)} ${n((y - y0) * k)}`).join('L')}Z`).join('');
  return { w: Math.round(W * k), h: Math.round(H * k), body: d(body), lit: d(lit) };
}
window.names = () => Object.keys(SHAPES);
window.trace = (name, view) => trace(name, (typeof view === 'string' ? VIEWS[view] : view) ?? SHAPES[name].view ?? SIDE);
