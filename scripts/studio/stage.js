// The page of the studio: the whole game (src/main.js), and `window.studio`, which stands any model on an empty stage in
// the game's own sky and light, though no run of the game meets it. Bundled with the models to show by open.mjs, which
// hands them in as `window.MODELS`.
import '../../src/main.js';
import * as THREE from 'three';
import { createRng } from '../../src/core/rng.js';
import { planShip } from '../../src/gen/shipplan.js';
import { SIDE_ROLES, planSideShip } from '../../src/gen/sidekits.js';
import { ownSide } from '../../src/sim/sides.js';
import { wornPalette, pickPalette } from '../../src/gen/palettes.js';
import { pickSidePalette } from '../../src/gen/sidepaints.js';
import { createKit } from '../../src/gen/shipkit/kit.js';
import { buildShipMesh } from '../../src/render/ships.js';
import { assembleKitShip } from '../../src/render/kitship.js';
import { createCruiser } from '../../src/render/cruiser.js';
import { createGuard } from '../../src/render/capitalguards.js';
import { createWarship } from '../../src/render/warship.js';

const turn = new THREE.Quaternion(), built = new Map();
let standing = null;
/** A point of the stage in the world: its middle is the world's, the star `bearing` round from its -z. */
const at = (p) => new THREE.Vector3(...p).applyQuaternion(turn);

/** A drawing of the kit's alone, in `palette`. */
function drawn(draw, palette) {
  const k = createKit();
  draw(k);
  return assembleKitShip({ geometry: k.finish(), flames: null, parts: k.parts }, { palette }).object;
}

/** `model` (check.js) as something to stand in the world: the way the game builds it, where it says how (`show`). */
function build(model) {
  const { show } = model, palette = model.palette ?? wornPalette(createRng(3), 'compact');
  if (show?.kind === 'ship') return buildShipMesh(planShip(createRng(3), show.role, null, show.fitted), palette);
  if (show?.kind === 'raider') {
    const { role, side } = show;
    const sided = SIDE_ROLES.has(role) || ownSide(role) !== null;
    const plan = sided ? planSideShip(createRng(2), role, side) : planShip(createRng(2), role);
    const paint = sided || role === 'dropship' ? pickSidePalette(createRng(3), side, role) : pickPalette(createRng(3), 'raider', role);
    return buildShipMesh(plan, paint, { builder: side, far: false });
  }
  if (show?.kind === 'cruiser') return createCruiser(show.id).object;
  if (show?.kind === 'guard') return createGuard(show.side, show.id).object;
  if (model.warship) return createWarship(model.warship).object;
  if (model.pieces) {
    const root = new THREE.Group(), hinges = {};
    for (const [key, piece] of Object.entries(model.pieces)) {
      const stood = new THREE.Group(), hinge = new THREE.Group();
      if (piece.at) stood.position.fromArray(piece.at);
      if (piece.stood) stood.rotation.set(...piece.stood, 'YXZ');
      hinge.add(drawn(piece.draw, palette));
      stood.add(hinge);
      hinges[key] = hinge;
    }
    for (const [key, piece] of Object.entries(model.pieces)) (piece.on ? hinges[piece.on] : root).add(hinges[key].parent);
    return root;
  }
  return drawn(model.draw, palette);
}

/** The model named `name`, built once, stood at the middle of the stage. */
function put(name) {
  if (!built.has(name)) {
    const object = build(window.MODELS.find((m) => m.name === name)), holder = new THREE.Group().add(object);
    object.updateMatrixWorld(true);
    const box = new THREE.Box3();
    object.traverse((o) => { if (o.isMesh && o.visible) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
    object.position.sub(box.getCenter(new THREE.Vector3()));
    built.set(name, { holder, radius: box.getSize(new THREE.Vector3()).length() / 2 });
  }
  if (standing) starwake.gfx.scene.remove(standing.holder);
  standing = built.get(name);
  standing.holder.quaternion.copy(turn);
  starwake.gfx.scene.add(standing.holder);
}

/** The stage stood empty so the star lies `bearing` radians round from its -z toward +x: the sector's rocks and hulks, and your own ship, out of it. */
function stand(bearing) {
  const { sim, aim, gfx } = starwake, { pos } = sim.plan.star;
  turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - Math.atan2(pos[0], -pos[2]));
  const all = gfx.scene.children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false;
  for (const e of sim.enemies) e.alive = false;
  const f = sim.player.flight, far = at([4000, 4000, 4000]);
  f.position.copy(far);
  f.velocity.set(0, 0, 0);
  f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(far, far.clone().multiplyScalar(2), new THREE.Vector3(0, 1, 0)));
  aim.reset(f.quaternion);
  starwake.advance(1 / 60);
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}

/** The camera looking at the middle of the stage from toward `from`, the model filling the picture. */
function look(from, fill = 1.1) {
  const { camera } = starwake.gfx;
  camera.fov = 30;
  const away = (standing.radius * fill) / Math.sin((camera.fov * Math.PI) / 360);
  camera.position.copy(at(from).setLength(away));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  starwake.view.redraw();
}

const grab = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
/** The pixels on the screen now. */
function pixels() {
  const { domElement: c } = starwake.gfx.renderer;
  grab.canvas.width = c.width; grab.canvas.height = c.height;
  grab.drawImage(c, 0, 0);
  return grab.getImageData(0, 0, c.width, c.height).data;
}

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** CIE L* of a screen colour (0 to 255 each). */
const lstar = (r, g, b) => { const y = 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };

/** How light the standing model reads from toward `from`: its own pixels' L*, a count for each whole step of 100. Its pixels are cut out by drawing it green. */
function tone(from) {
  const meshes = [], flames = [];
  // Its hull alone: flames and glows burn over what is behind them.
  standing.holder.traverse((o) => { if (o.isMesh && o.visible) (o.material.transparent || o.material.blending === THREE.AdditiveBlending ? flames : meshes).push([o, o.material]); });
  for (const [o] of flames) o.visible = false;
  const green = new THREE.MeshBasicMaterial({ color: 0x00a000, toneMapped: false, fog: false });
  // A warship's wrecks, not shown while it is whole, are left out of the green too.
  const hull = green.clone();
  hull.onBeforeCompile = (s) => { s.vertexShader = `attribute vec4 act;\n${s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = act.y > 1.5 ? vec3(0.0) : position;')}`; };
  for (const [o] of meshes) o.material = o.geometry.attributes.act ? hull : green;
  look(from);
  const cut = pixels();
  for (const [o, m] of meshes) o.material = m;
  look(from);
  const full = pixels(), count = new Array(101).fill(0);
  for (let k = 0; k < full.length; k += 4) {
    if (cut[k + 1] < 140 || cut[k + 1] - Math.max(cut[k], cut[k + 2]) < 100) continue;
    count[Math.min(100, Math.floor(lstar(full[k], full[k + 1], full[k + 2])))]++;
  }
  for (const [o] of flames) o.visible = true;
  return count;
}

window.studio = { THREE, stand, put, look, tone, at };
