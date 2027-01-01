// The page of the studio: the whole game (src/main.js), and `window.studio`, which stands any model on an empty stage in
// the game's own sky, light and ground, though no run of the game meets it, and takes its pictures. Bundled with the
// models to show by open.mjs, which hands them in as `window.DESIGN` (`MODELS`, and `FILMS` if it has them).
import '../../src/main.js';
import * as THREE from 'three';
import { groundLook } from '../../src/render/groundlook.js';
import { createRng } from '../../src/core/rng.js';
import { CAPTURED_PALETTE } from '../../src/gen/fusion.js';
import { altOf } from '../../src/gen/shipkit/raiders.js';
import { planShip } from '../../src/gen/shipplan.js';
import { SIDE_ROLES, planSideShip } from '../../src/gen/sidekits.js';
import { DRAWN_RADIUS } from '../../src/gen/shipkit/freighters.js';
import { ownSide } from '../../src/sim/sides.js';
import { oldGuardPalette, starwakePalette, wornPalette, pickPalette } from '../../src/gen/palettes.js';
import { pickSidePalette } from '../../src/gen/sidepaints.js';
import { createKit } from '../../src/gen/shipkit/kit.js';
import { buildShipMesh } from '../../src/render/ships.js';
import { assembleKitShip, paintsOf } from '../../src/render/kitship.js';
import { flamesOf } from '../../src/render/kitflames.js';
import { createCruiser } from '../../src/render/cruiser.js';
import { createGuard } from '../../src/render/capitalguards.js';
import { buildCapitalMesh, setDoors } from '../../src/render/capital.js';
import { CAPITAL_PLANS } from '../../src/gen/capitalplan.js';
import { createWarship, flatOf } from '../../src/render/warship.js';
import { posedWalker } from '../../src/render/walker.js';
import { createWreckFire } from '../../src/render/wreckfire.js';
import { KIT_BASE, kitState } from './check.js';

const turn = new THREE.Quaternion(), ground = new THREE.Vector3(), built = new Map(), standing = [];
/** A point of the stage in the world: its middle the world's (on a planet, a level spot of its ground). */
const at = (p) => new THREE.Vector3(...p).applyQuaternion(turn).add(ground);

/** A drawing of the kit's alone, painted as `model` says (a side's `palette`, the Compact's if none, and over it any slot's colour in `paints`; `look`: a ground target or vehicle by its id, as the game paints and lights it in that palette). */
function drawn(model, draw) {
  const k = createKit();
  draw(k);
  const palette = model.palette ?? wornPalette(createRng(3), 'compact');
  const look = model.look ? groundLook(palette, model.look) : null;
  const paints = { ...(look?.paints ?? paintsOf(palette)), ...Object.fromEntries(Object.entries(model.paints ?? {}).map(([slot, hex]) => [slot, new THREE.Color(hex)])) };
  const ship = assembleKitShip({ geometry: k.finish(), flames: k.engines.length ? flamesOf(k.engines) : null, parts: k.parts }, { palette, paints, radius: model.radius ?? 36, flame: model.flame ?? 13 });
  if (look) { look.dress(ship); ship.moves.stock(0, Infinity); } // (every round on it)
  for (const flame of ship.object.children.slice(1)) flame.userData.fire = true; // no part of the model's size or counts
  return ship;
}

/** `model` (check.js) as `{ object, set(state) }`: built the way the game builds it where it says how (`show`). */
function build(model) {
  const { show } = model, still = (object) => ({ object, set() {} });
  if (show?.kind === 'ship') return still(buildShipMesh(planShip(createRng(3), show.role, null, show.fitted), show.role === 'starwake' ? starwakePalette('compact') : wornPalette(createRng(3), 'compact')));
  if (show?.kind === 'freighter') { // `side`'s, drawn as `look`; `lost`: less the parts named
    const ship = buildShipMesh(planShip(createRng(3), 'freighter', DRAWN_RADIUS, null, 1, show.look), wornPalette(createRng(3), show.side, true));
    ship.userData.lose(show.lost ?? []);
    return still(ship);
  }
  if (show?.kind === 'raider') {
    const { role, side } = show, sided = SIDE_ROLES.has(role) || ownSide(role) !== null;
    if (show.captured) { // as the Bloom has it, that part of it lost
      const plan = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((seed) => planSideShip(createRng(seed), role, side)).find((p) => altOf(role, p) === (show.alt ?? false));
      return still(buildShipMesh({ ...plan, captured: show.captured }, CAPTURED_PALETTE, { builder: side, far: false }));
    }
    const plan = sided ? planSideShip(createRng(2), role, side) : planShip(createRng(2), role);
    const paint = role === 'oldguard' ? oldGuardPalette(!show.alt) : sided || role === 'dropship' ? pickSidePalette(createRng(3), side, role) : pickPalette(createRng(3), 'raider', role);
    return still(buildShipMesh(plan, paint, { builder: side, far: false }));
  }
  if (show?.kind === 'capital') { // its bays open
    const plan = CAPITAL_PLANS[show.id], ship = buildCapitalMesh(plan, 'high');
    setDoors(ship, plan.bays.map(() => 1));
    return still(ship);
  }
  if (show?.kind === 'cruiser') return still(createCruiser(show.id).object);
  if (show?.kind === 'guard') return still(createGuard(show.side, show.id).object);
  if (model.walker) return posedWalker(model.walker, model);
  if (model.warship) {
    let ship = createWarship(model.warship);
    const sites = new Set(model.warship.fittings.filter((f) => f.wound).map((f) => f.name));
    const breaks = Object.fromEntries(model.warship.fittings.filter((f) => f.kind === 'break').map((f) => [f.name, true])); // gone, once it has come apart
    let hurt = new Set(), pieces = null;
    const object = new THREE.Group().add(ship.object);
    // A number under a fitting's own name opens it alone, one under `heat <name>` lights it; one under `spent <name>` is the share of its rounds gone; what is in the list `gone` is shot off, its wound burning.
    // `dress(ship, state)` is the design's own last touch: how a body that bends stands (`ship.flying`), or a finish tried on its material before the game has it.
    const set = (state = {}) => {
      if (pieces && !(state.broken > 0)) { // whole again: a ship come apart does not mend, so another
        ship.dispose();
        ship = createWarship(model.warship);
        object.add(ship.object);
        pieces = null;
        hurt = new Set();
      }
      const { open = 0, turretYaw = 0, turretPitch = 0, gone = false } = state, lost = new Set(Array.isArray(gone) ? gone.filter((n) => sites.has(n)) : []);
      for (const name of hurt) if (!lost.has(name)) ship.mend(name);
      for (const [name, f] of Object.entries(ship.fittings)) Object.assign(f, { open: state[name] ?? open, spent: state[`spent ${name}`] ?? 0, heat: state[`heat ${name}`] ?? state.heat ?? model.warship.fittings.find((w) => w.name === name).heat ?? 0, yaw: turretYaw, pitch: turretPitch, gone: gone === true || Boolean(gone?.includes?.(name)) || (Boolean(pieces) && name in breaks) });
      for (const name of lost) if (!hurt.has(name)) ship.hurt(name);
      hurt = lost;
      model.dress?.(ship, state);
      ship.pose();
      if (!(state.broken > 0)) return;
      // Come apart these seconds ago, each piece drifting as `model.drift` says ({ way, spin }, units and radians a second).
      if (!pieces) object.add(...(pieces = ship.breakUp()).map((p) => p.object));
      pieces.forEach((p, i) => {
        const { way, spin } = model.drift[i], axis = new THREE.Vector3(...spin), rate = axis.length();
        p.object.position.copy(p.at).addScaledVector(new THREE.Vector3(...way), state.broken);
        p.object.quaternion.setFromAxisAngle(axis.normalize(), rate * state.broken);
      });
    };
    /** Its fires as they burn where it now stands, long alight. */
    const fires = () => {
      if (!ship.fires.length) return [];
      ship.object.updateWorldMatrix(true, false);
      for (const f of ship.fires) f.age = 10;
      ship.update(0);
      const at = object.getWorldQuaternion(new THREE.Quaternion());
      for (const { stand } of pieces ?? []) { stand.position.applyMatrix4(object.matrixWorld); stand.quaternion.premultiply(at); }
      return ship.fires;
    };
    set();
    return { object, set, fires };
  }
  if (model.pieces) {
    const object = new THREE.Group(), hinges = {};
    for (const [key, piece] of Object.entries(model.pieces)) {
      const stood = new THREE.Group(), hinge = new THREE.Group();
      if (piece.at) stood.position.fromArray(piece.at);
      if (piece.stood) stood.rotation.set(...piece.stood, 'YXZ');
      if (piece.object) { // no drawing of the kit's (a shot, a glow): no part of the model's size or counts
        hinge.add(piece.object());
        hinge.traverse((o) => { o.userData.fire = true; });
      } else hinge.add(drawn({ ...model, paints: { ...model.paints, ...piece.paints } }, piece.draw).object);
      stood.add(hinge);
      hinges[key] = hinge;
    }
    for (const [key, piece] of Object.entries(model.pieces)) (piece.on ? hinges[piece.on] : object).add(hinges[key].parent);
    const rest = Object.values(hinges).map((o) => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
    const set = (state = {}) => {
      for (const [o, p, q, s] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
      model.pose({ ...model.base, ...state }, hinges);
    };
    set();
    return { object, set };
  }
  const ship = drawn(model, model.draw);
  // The kit's dials (check.js), with any of the design's own passed straight on; `burn`, how hard its engines flame.
  return { object: ship.object, set: (state = {}) => { const v = { ...KIT_BASE, ...model.base, ...state }; ship.pose({ ...v, ...kitState(v), ...(state.turrets && { turrets: state.turrets }) }, state.burn ?? 0, true); } };
}

/**
 * The model named `name`: `{ holder, set, radius, size, triangles, draws }`, built once. `holder`'s middle is the model's
 * (for one that stands on the ground, the ground under its middle; with `origin`, where it was drawn from), in the world's units (`unit` of them to one of its drawing's).
 * Another `key` builds it again, to stand it twice in one picture.
 */
function made(name, key = name) {
  if (built.has(key)) return built.get(key);
  const model = window.DESIGN.MODELS.find((m) => m.name === name);
  if (!model) throw new Error(`no model named ${name}`);
  const { object, set, fires = () => [] } = build(model), holder = new THREE.Group(), scaled = new THREE.Group().add(object);
  scaled.scale.setScalar(model.unit ?? 1);
  holder.add(scaled);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let triangles = 0, draws = 0;
  object.traverse((o) => {
    if (!o.isMesh || !o.visible || o.userData.fire) return;
    const g = o.geometry;
    g.computeBoundingBox();
    box.union(g.boundingBox.clone().applyMatrix4(o.matrixWorld));
    triangles += ((g.index?.count ?? g.attributes.position.count) / 3) * (o.count ?? 1);
    draws++;
  });
  if (model.size) { const [w, h, l] = model.size; box.set(new THREE.Vector3(-w / 2, 0, -l / 2), new THREE.Vector3(w / 2, h, l / 2)); } // one stood by its own legs says how much room it takes
  const middle = box.getCenter(new THREE.Vector3());
  if (model.ground !== undefined) middle.y = model.ground * (model.unit ?? 1);
  if (model.origin) middle.set(0, 0, 0);
  scaled.position.sub(middle);
  const size = box.getSize(new THREE.Vector3());
  built.set(key, { model, holder, set, fires, middle, size, radius: size.length() / 2, lift: model.ground === undefined ? 0 : size.y / 2, triangles: Math.round(triangles), draws });
  return built.get(key);
}

let fire = null;
/** The fire and smoke of what of `models` (made) burns, where they stand now, at `time`. */
function burn(models, time = 0) {
  const all = models.flatMap((m) => m.fires());
  if (all.length) fire ??= createWreckFire(starwake.gfx.scene, 400, new THREE.Vector3(...starwake.sim.plan.star.pos).normalize());
  fire?.sync(all, time, 'high');
}

/** Take everything off the stage. */
function clear() { for (const s of standing.splice(0)) starwake.gfx.scene.remove(s.holder); }

/** Model `name` stood at `spot` of the stage, turned `yaw`, its moving parts as `state` says; `keep`: beside what stands there. */
function put(name, { state, spot = [0, 0, 0], yaw = 0, pitch = 0, keep = false } = {}) {
  if (!keep) clear();
  const m = made(name);
  m.set(state);
  m.holder.position.copy(at(spot));
  m.holder.quaternion.copy(turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')));
  if (!standing.includes(m)) standing.push(m);
  starwake.gfx.scene.add(m.holder);
  burn(standing, state?.time);
  return m;
}

/** The stage stood empty in space so the star lies `bearing` radians round from its -z toward +x: the sector's rocks and hulks, and your own ship, out of it. */
function stand(bearing) {
  const { sim, gfx } = starwake, { pos } = sim.plan.star;
  turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - Math.atan2(pos[0], -pos[2]));
  ground.set(0, 0, 0);
  const all = gfx.scene.children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false;
  park(at([4000, 4000, 4000]));
}

const GREAT = 60; // a model this far across is seen over what stands about it: only what is near its feet is in its way
/**
 * How much the planet round (x, z) is in the way of a model `radius` across: the most the ground rises over the middle
 * as far out as the camera stands, or differs from it under the model, or anything solid stands that near.
 */
function inTheWay(x, z, radius) {
  const t = starwake.sim.terrain, middle = t.surfaceAt(x, z);
  const spot = new THREE.Vector3(x, middle, z), near = [], far = radius > GREAT ? 2 : 5, reach = radius * far;
  starwake.sim.obstacleGrid.query(spot, reach, near);
  let worst = Math.max(0, ...near.filter((o) => o.alive).map((o) => reach - (o.pos.distanceTo(spot) - o.radius)));
  for (let ring = 1; ring <= 8; ring++) {
    const out = (ring / 8) * radius * far;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, rise = t.surfaceAt(x + Math.sin(a) * out, z + Math.cos(a) * out) - middle;
      worst = Math.max(worst, out <= radius ? Math.abs(rise) : rise * 0.5);
    }
  }
  return worst;
}

/**
 * The stage on the ground of the planet the sim is on, at the clearest spot for model `name`, your ship over it out of
 * sight. Throws if the planet has no spot clear enough to see it.
 */
function land(name) {
  const t = starwake.sim.terrain, radius = Math.max(8, name ? made(name).radius : 0);
  let best = null;
  for (let x = -1600; x <= 1600; x += 80) {
    for (let z = -1600; z <= 1600; z += 80) {
      const worst = inTheWay(x, z, radius);
      if (!best || worst < best.worst) best = { x, z, worst };
    }
  }
  if (best.worst > radius * 0.6) throw new Error(`no clear ground for ${name}: the ground would stand ${Math.round(best.worst)} in its way; name another biome`);
  turn.identity();
  ground.set(best.x, t.surfaceAt(best.x, best.z), best.z);
  // Your own ship stays over the stage, where the ground is drawn for it, out of the camera's sight.
  park(new THREE.Vector3(best.x, ground.y + radius * 8 + 300, best.z));
  starwake.view.poseOf(starwake.sim.player).traverse((o) => o.layers.set(5));
}

/** Every enemy dead and your own ship at `far`, flying away. */
function park(far) {
  const { sim, aim } = starwake, f = sim.player.flight;
  for (const e of sim.enemies) e.alive = false;
  f.position.copy(far);
  f.velocity.set(0, 0, 0);
  f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(far, far.clone().multiplyScalar(2), new THREE.Vector3(0, 1, 0)));
  aim.reset(f.quaternion);
  starwake.advance(1 / 60);
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}

/** The camera at `eye` looking at `target` (stage points), and the picture drawn. */
function camera(eye, target, fov = 30) {
  const { camera: cam } = starwake.gfx;
  cam.position.copy(at(eye));
  cam.up.set(0, 1, 0);
  cam.lookAt(at(target));
  cam.fov = fov;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  // Twice: what is drawn by how near the camera is catches up with a camera moved this far on the second.
  starwake.view.redraw();
  starwake.view.redraw();
}

/** The camera looking at what was stood first from toward `from`, `radius` round it filling the picture (`fill` over 1: smaller). */
function look(from, fill = 1.1, radius = standing[0].radius) {
  const middle = [0, standing[0].lift, 0], away = (radius * fill) / Math.sin((30 * Math.PI) / 360);
  camera(new THREE.Vector3(...from).setLength(away).add(new THREE.Vector3(...middle)).toArray(), middle);
}

const grab = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
/** The pixels on the screen now, `w` by `h`. */
function pixels(w = starwake.gfx.renderer.domElement.width, h = starwake.gfx.renderer.domElement.height) {
  grab.canvas.width = w; grab.canvas.height = h;
  grab.drawImage(starwake.gfx.renderer.domElement, 0, 0, w, h);
  return grab.getImageData(0, 0, w, h).data;
}

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** CIE L* of a screen colour (0 to 255 each). */
const lstar = (r, g, b) => { const y = 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };

const GREEN = { color: 0x00a000, toneMapped: false, fog: false }, green = new THREE.MeshBasicMaterial(GREEN);

/** The picture now with what stands drawn flat green, flames and glows out of it: its pixels, and whether pixel `k` is the model's. */
function cutOut() {
  const meshes = [], flames = [];
  for (const s of standing) s.holder.traverse((o) => { if (o.isMesh && o.visible) (o.material.transparent || o.material.blending === THREE.AdditiveBlending ? flames : meshes).push([o, o.material]); });
  for (const [o] of flames) o.visible = false;
  for (const [o, m] of meshes) o.material = o.geometry.attributes.act ? flatOf(m.userData.u, GREEN) : green; // a warship's, its parts where they stand and its wrecks left out
  starwake.view.redraw();
  const cut = pixels();
  for (const [o, m] of meshes) { if (o.material !== green) o.material.dispose(); o.material = m; }
  starwake.view.redraw();
  const full = pixels();
  for (const [o] of flames) o.visible = true;
  return { full, own: (k) => cut[k + 1] >= 140 && cut[k + 1] - Math.max(cut[k], cut[k + 2]) >= 100 };
}

/** How light what stands reads from toward `from`: its own pixels' L*, a count for each whole step of 100. */
function tone(from) {
  look(from);
  const { full, own } = cutOut(), count = new Array(101).fill(0);
  for (let k = 0; k < full.length; k += 4) if (own(k)) count[Math.min(100, Math.floor(lstar(full[k], full[k + 1], full[k + 2])))]++;
  return count;
}

// ---------- pictures ----------

const jpeg = () => starwake.gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
/** The picture with "you" written over `spot`: your ship is a speck beside the big ones. */
function pointed(spot) {
  const { domElement: screen } = starwake.gfx.renderer, c = Object.assign(document.createElement('canvas'), { width: screen.width, height: screen.height }), g = c.getContext('2d');
  const p = at(spot).project(starwake.gfx.camera), x = ((p.x + 1) / 2) * c.width, y = ((1 - p.y) / 2) * c.height;
  g.drawImage(screen, 0, 0);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.font = `bold ${Math.round(c.width / 24)}px system-ui`; g.textAlign = 'center';
  g.fillText('you', x, y - 34);
  g.beginPath(); g.moveTo(x, y - 28); g.lineTo(x, y - 12); g.stroke();
  return c.toDataURL('image/jpeg', 0.92);
}

/** The standing model's shape alone, black on white, as it is seen now. */
function outline() {
  const { own } = cutOut(), { width, height } = starwake.gfx.renderer.domElement, out = new ImageData(width, height);
  for (let k = 0; k < out.data.length; k += 4) out.data.set(own(k) ? [0, 0, 0, 255] : [255, 255, 255, 255], k);
  const c = Object.assign(document.createElement('canvas'), { width, height });
  c.getContext('2d').putImageData(out, 0, 0);
  return c.toDataURL('image/jpeg', 0.92);
}

/** The views every design is shown in, by name. */
const VIEWS = {
  'Front quarter': [1, 0.35, -0.9], Side: [1, 0.02, 0], 'From behind': [0.05, 0.25, 1], 'From above': [0.01, 1, 0],
  Outline: [1, 0.02, 0], 'Beside your ship': [1, 0.15, 0],
};
/**
 * View `view` of model `name` as `state` says, a picture, framed for the biggest of `alike` (its before and after), so a
 * change of size shows.
 */
function shot(name, view, state, alike = [name]) {
  const radius = Math.max(...alike.map((n) => made(n).radius)), m = put(name, { state });
  if (view === 'Beside your ship') {
    // Off its nose, clear of its hull, where even a speck shows.
    const long = Math.max(...alike.map((n) => made(n).size.z)), gap = Math.max(5, long * 0.05), you = made('your ship').size.z;
    const spot = [0, m.lift, -(long / 2 + gap + you / 2)], middle = [0, m.lift, -(gap + you) / 2];
    put('your ship', { spot, keep: true });
    // Back off by its half width too: its near side is that much nearer than its middle.
    const away = (Math.max(radius, (long + gap + you) / 2) * 0.75) / Math.sin((30 * Math.PI) / 360) + m.size.x / 2;
    camera(new THREE.Vector3(...VIEWS[view]).setLength(away).add(new THREE.Vector3(...middle)).toArray(), middle);
    return pointed(spot);
  }
  look(VIEWS[view], state ? 1.2 : 0.9, radius); // a pose may reach beyond what stands at rest
  return view === 'Outline' ? outline() : jpeg();
}

/** A sheet of `cells` ({ url, label }) in two columns under `lines` (the first its title), readable on a phone: a JPEG. */
async function sheet(lines, cells) {
  const W = 540, H = 338, LABEL = 46, HEAD = 70 + 40 * (lines.length - 1);
  const c = Object.assign(document.createElement('canvas'), { width: W * 2, height: HEAD + Math.ceil(cells.length / 2) * (H + LABEL) }), g = c.getContext('2d');
  g.fillStyle = '#10141c'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  lines.forEach((line, i) => { g.font = i ? '28px system-ui' : 'bold 40px system-ui'; g.fillText(line, 18, 50 + 40 * i, W * 2 - 36); });
  for (const [i, { url, label }] of cells.entries()) {
    const x = (i % 2) * W, y = HEAD + Math.floor(i / 2) * (H + LABEL), image = await createImageBitmap(await (await fetch(url)).blob());
    g.fillStyle = '#fff'; g.font = 'bold 30px system-ui'; g.fillText(label, x + 14, y + 34, W - 28);
    g.drawImage(image, x + 2, y + LABEL, W - 4, H);
  }
  return c.toDataURL('image/jpeg', 0.9);
}

// ---------- films ----------

/**
 * Frame `n` of film `name` at `rate` a second: `{ url, light }` (the mean L* of each of
 * 8 by 6 parts of the picture). A film: `{ name, model, seconds, sky?,
 * biome?, from, away?, fill?, state?(t), spot?(t), yaw?(t), captions?: [[from second, words]] }`. `from`: 'seat' (from
 * your ship's seat, `away` units off), or a direction, or `(t) => direction`, to look at it from outside.
 */
function frame(name, n, rate) {
  const film = window.DESIGN.FILMS.find((f) => f.name === name), t = n / rate;
  const m = put(film.model, { state: film.state?.(t), spot: film.spot?.(t), yaw: film.yaw?.(t) ?? 0 });
  if (film.from === 'seat') {
    const away = film.away ?? Math.max(80, m.radius * 3), you = [0, m.lift + away * 0.06, away];
    put('your ship', { spot: you, keep: true });
    camera([0, you[1] + 5.5, you[2] + 17], [0, m.lift, 0], 62);
  } else look(typeof film.from === 'function' ? film.from(t) : film.from, film.fill);
  const c = Object.assign(document.createElement('canvas'), { width: starwake.gfx.renderer.domElement.width, height: starwake.gfx.renderer.domElement.height }), g = c.getContext('2d');
  g.drawImage(starwake.gfx.renderer.domElement, 0, 0);
  const data = pixels(64, 36);
  const light = new Array(48).fill(0);
  for (let k = 0; k < data.length; k += 4) light[Math.floor(k / 4 / 64 / 6) * 8 + Math.floor(((k / 4) % 64) / 8)] += lstar(data[k], data[k + 1], data[k + 2]) / 48;
  const words = film.captions?.filter(([from]) => from <= t).at(-1)?.[1];
  if (words) {
    g.font = `bold ${Math.round(c.width / 28)}px system-ui`; g.textAlign = 'center';
    const h = c.width / 18;
    g.fillStyle = '#000a'; g.fillRect(0, c.height - h * 1.3, c.width, h);
    g.fillStyle = '#fff'; g.fillText(words, c.width / 2, c.height - h * 0.6, c.width - 30);
  }
  return { url: c.toDataURL('image/jpeg', 0.92), light };
}

window.studio = { made, burn, at, turn, stand, land, put, look, tone, shot, sheet, frame, counts: (name) => { const { triangles, draws } = made(name); return { triangles, draws }; }, views: Object.keys(VIEWS) };
