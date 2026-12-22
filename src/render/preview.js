// The dock's preview: one ship on a small canvas of its own, separate from the game's, turning slowly or drawn from
// above as a blueprint (the hull in cyan lines over a faint fill, the hardware solid and never hidden by the hull); or
// the Encounters tab's show, a scene of its own (see show.js).
// Without WebGL, or while its context is lost, it draws nothing and the dock says so (it is told of each change).
import * as THREE from 'three';
import { buildShipMesh, shipGeometries } from './ships.js';
import { splitHardware } from '../gen/hardware.js';

export const FOV = 30;       // degrees, vertical
const MARGIN = 0.82;         // the ship's sphere fills this much of the narrower half-view
export const TURN_SPEED = 0.35; // rad/s
const BLUEPRINT = 0x9fe2ff;  // the HUD's cyan
const EDGE_ANGLE = 30;       // degrees between faces before an edge is drawn
// Where the camera turns from: behind (+z), above and to the right.
export const TURN_FROM = Object.freeze(new THREE.Vector3(0.62, 0.42, 0.66).normalize());

/** How far off the camera sits for a sphere of `radius` to fit a canvas of `aspect` (width / height) at FOV. */
export function fitDistance(radius, aspect) {
  const half = THREE.MathUtils.degToRad(FOV / 2);
  const narrow = Math.min(half, Math.atan(Math.tan(half) * aspect));
  return radius / Math.sin(narrow) / MARGIN;
}

const _point = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3();

/**
 * How a camera looking back along the unit `from` (never straight down) holds every one of `points` (in a ship's frame,
 * the ship turned `turn` at `centre`) whole on a canvas of `aspect` at FOV, as near as it can: moves `centre` across
 * the view to the point to look at, and returns how far off along `from` to sit. Unlike a sphere round it (see
 * fitDistance), a long ship fills the view from any side.
 */
export function fitPoints(points, turn, from, aspect, centre) {
  const tall = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * MARGIN, wide = tall * aspect;
  _right.set(from.z, 0, -from.x).normalize();
  _up.crossVectors(from, _right);
  // Each side of the view, with the camera `d` off, is a plane: a point is inside it while its place across, plus the
  // slope times how far it stands toward the camera, is under the slope times `d`.
  let east = -Infinity, west = -Infinity, north = -Infinity, south = -Infinity;
  for (const p of points) {
    _point.copy(p).applyQuaternion(turn);
    const x = _point.dot(_right), y = _point.dot(_up), z = _point.dot(from);
    east = Math.max(east, x + wide * z);
    west = Math.max(west, wide * z - x);
    north = Math.max(north, y + tall * z);
    south = Math.max(south, tall * z - y);
  }
  centre.addScaledVector(_right, (east - west) / 2).addScaledVector(_up, (north - south) / 2);
  return Math.max((east + west) / (2 * wide), (north + south) / (2 * tall));
}

/**
 * Where the preview's camera sits for a ship of `radius` on a canvas of `aspect` (width / height): `turn` from
 * behind and above, `blueprint` straight down with the nose up the screen. The whole ship fits either way.
 */
export function previewCamera(radius, aspect, view) {
  const d = fitDistance(radius, aspect);
  if (view === 'blueprint') return { position: [0, d, 0], target: [0, 0, 0], up: [0, 0, -1], fov: FOV };
  return { position: TURN_FROM.clone().multiplyScalar(d).toArray(), target: [0, 0, 0], up: [0, 1, 0], fov: FOV };
}

/** The preview's lights: a warm key from above, a cool rim from behind, a little fill; the show's scene wears them too. */
export function previewLights() {
  const key = new THREE.DirectionalLight(0xfff4e6, 2.6);
  key.position.set(4, 7, 5);
  const rim = new THREE.DirectionalLight(0x9fc8ff, 1.1);
  rim.position.set(-5, 2, -6);
  return [key, rim, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6)];
}

/**
 * `plan` as a blueprint: the hull as see-through fill and edges that write no depth, the hardware solid over it. The
 * hardware is marked transparent (at full opacity) so three draws it with the hull's pieces, where renderOrder puts
 * it last; in the opaque list it would be drawn first, and the hull's edges over it.
 */
export function blueprintGroup(plan, palette) {
  const { hull, hardware } = splitHardware(plan);
  const group = new THREE.Group();
  const fillMaterial = new THREE.MeshBasicMaterial({ color: BLUEPRINT, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide });
  const lineMaterial = new THREE.LineBasicMaterial({ color: BLUEPRINT, transparent: true, opacity: 0.8, depthWrite: false });
  for (const geometry of Object.values(shipGeometries(hull))) {
    const fill = new THREE.Mesh(geometry, fillMaterial);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, EDGE_ANGLE), lineMaterial);
    fill.userData.blueprint = 'fill';
    edges.userData.blueprint = 'edges';
    edges.renderOrder = 1;
    group.add(fill, edges);
  }
  const parts = buildShipMesh(hardware, palette);
  parts.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.blueprint = 'hardware';
    for (const m of [o.material].flat()) m.transparent = true; // its own materials (see buildShipMesh)
    o.renderOrder = 2; // after the hull, which wrote no depth, so nothing of the hull covers it
  });
  group.add(parts);
  return group;
}

/**
 * Frees every geometry and material under `object` once. A built ship frees its own (see buildShipMesh); the hull
 * and glow textures and three's shared sprite quad are shared, and stay.
 */
export function disposeTree(object) {
  const done = new Set();
  const resources = (o) => [o.geometry, ...[o.material].flat()].filter(Boolean);
  object.traverse((o) => {
    if (typeof o.userData.dispose !== 'function') return;
    o.userData.dispose();
    o.traverse((c) => resources(c).forEach((r) => done.add(r)));
  });
  object.traverse((o) => {
    for (const r of resources(o)) {
      if (done.has(r) || (o.isSprite && r === o.geometry)) continue;
      done.add(r);
      r.dispose();
    }
  });
}

/**
 * Watches `canvas` for its WebGL context being lost (it asks for it back) and restored; `lost` says which it is now,
 * and `onChange(lost)` hears each change.
 */
export function watchContext(canvas, onChange) {
  const context = { lost: false };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // ask for it back
    context.lost = true;
    onChange(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    context.lost = false;
    onChange(false);
  });
  return context;
}

/** A preview with no WebGL: it keeps its canvas so the dock can lay it out, and draws nothing. */
function blankPreview(canvas) {
  return {
    status: 'none', canvas,
    show() {}, play() {}, clear() {}, setView() {}, resize() {}, start() {}, stop() {},
    project: (points) => points.map(() => null),
  };
}

/**
 * The preview: `show(plan, palette)` sets the ship; `play(make)` a show in its place (`make(compile)` stages it: `{
 * scene, camera, frame(dt, width, height), dispose() }`, see show.js, calling `compile(scene, camera)` to ready its
 * shaders whenever it stages; the preview draws its scene through its camera, frames it each animation frame with the
 * canvas's size in device pixels, disposes of it when it is replaced, and stages it afresh when a lost context comes
 * back); `clear()` nothing; `setView('turn' | 'blueprint')` how a ship is drawn (a show has its own camera);
 * `resize(w, h)` its size in CSS pixels (none: not shown); `start()` / `stop()` its animation frames (a ship's
 * turning, a show's running); and `project(points)` where points of the ship's plan land on the canvas, in CSS pixels
 * ([x, y], or null when it cannot draw). `status` is 'ready', 'lost' (the context, until it comes back) or 'none' (no
 * WebGL); `onChange()` hears it change. `makeRenderer(canvas)` makes its renderer (a WebGL one; a test's stand-in).
 */
export function createPreview({ onChange = () => {}, makeRenderer = (canvas) => new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) } = {}) {
  const canvas = document.createElement('canvas');
  let renderer;
  try {
    renderer = makeRenderer(canvas);
  } catch {
    return blankPreview(canvas);
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0); // the pane's own background shows through

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1000);
  scene.add(...previewLights());
  const pivot = new THREE.Group(); // turns the ship; the model sits in it
  scene.add(pivot);

  let build = null, radius = 0, view = 'turn', model = null; // build(view) makes the ship to show
  let make = null, playing = null; // make(compile) stages the show to play, in place of a ship
  let width = 0, height = 0;
  let running = false, frameId = 0, last = 0;

  function frame() {
    if (!model || !width) return;
    const c = previewCamera(radius, width / height, view);
    camera.fov = c.fov;
    camera.far = Math.hypot(...c.position) + 2 * radius;
    camera.aspect = width / height;
    camera.position.fromArray(c.position);
    camera.up.fromArray(c.up);
    camera.lookAt(new THREE.Vector3().fromArray(c.target));
    camera.updateProjectionMatrix();
  }

  function draw() {
    if (context.lost || !width) return;
    if (playing) renderer.render(playing.scene, playing.camera);
    else if (model) renderer.render(scene, camera);
  }

  /** The show, moved on `dt` seconds and framed for the canvas as it is now. */
  const play = (dt) => playing.frame(dt, canvas.width, canvas.height);
  /** A show's shaders, readied as it stages, so its first shot or blast stalls no frame. */
  const compile = (s, c) => renderer.compile(s, c);

  function rebuild() {
    if (model) {
      pivot.remove(model);
      disposeTree(model);
      model = null;
    }
    playing?.dispose();
    playing = null;
    if (context.lost) return;
    if (make) {
      playing = make(compile);
      if (width) play(0);
    } else if (build) {
      model = build(view);
      pivot.add(model);
      frame();
    }
    draw();
  }

  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing && !context.lost && width) play(dt);
    else if (view === 'turn') pivot.rotation.y += TURN_SPEED * dt;
    draw();
  }

  const context = watchContext(canvas, (lost) => {
    if (!lost) rebuild();
    onChange();
  });

  const _v = new THREE.Vector3();
  return {
    get status() { return context.lost ? 'lost' : 'ready'; },
    canvas,
    show(plan, palette) {
      make = null;
      build = (v) => {
        radius = plan.radius;
        if (v === 'blueprint') return blueprintGroup(plan, palette);
        const ship = buildShipMesh(plan, palette);
        ship.userData.setEngines(0.3, 0);
        return ship;
      };
      rebuild();
    },
    play(m) {
      build = null;
      make = m;
      rebuild();
    },
    clear() {
      build = null;
      make = null;
      rebuild();
    },
    setView(v) {
      if (v === view) return;
      view = v;
      pivot.rotation.y = 0;
      if (build) rebuild(); // a show is drawn the same either way
    },
    resize(w, h) {
      if (!(w > 0 && h > 0)) { // collapsed to nothing: not shown, so a show waits rather than stepping unseen
        width = height = 0;
        return;
      }
      width = w;
      height = h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      if (playing) play(0);
      else frame();
      draw();
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      frameId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frameId);
    },
    project(points) {
      if (context.lost || !model || !width) return points.map(() => null);
      pivot.updateMatrixWorld();
      camera.updateMatrixWorld();
      return points.map((p) => {
        _v.fromArray(p).applyMatrix4(pivot.matrixWorld).project(camera);
        return [(_v.x + 1) / 2 * width, (1 - _v.y) / 2 * height];
      });
    },
  };
}
