// The dock's preview: one ship on a small canvas of its own, separate from the game's, turning slowly or drawn from
// above as a blueprint (the hull in cyan lines over a faint fill, the hardware solid and never hidden by the hull); or
// the Encounters tab's show, a scene of its own (see show.js).
// Without WebGL, or while its context is lost, it draws nothing and the dock says so (it is told of each change).
import { addLightOnly } from './addedlight.js';
import * as THREE from 'three';
import { buildShipMesh } from './ships.js';
import { PREVIEW_FLAME } from './flames.js';
import { joinedGuns } from './twoguns.js';
import { get, kitScale, specOf } from './kitbuild.js';
import { assembleKitShip } from './kitship.js';
import { restState } from '../gen/shipkit/motion.js';
import { createPacer } from '../platform/loop.js';
import { createBakes } from './cubebake.js';
import { createMysteryShip, peeled } from './mysteryship.js';

export const FOV = 30;       // degrees, vertical
const MARGIN = 0.82;         // the ship's sphere fills this much of the narrower half-view
/** Milliseconds between a Starwake's breaths, turning in the hangar. */
const BREATH_EVERY = 10000;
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
const _seen = []; // fitPoints': each point's place across, up and toward the camera (kept, so a frame allocates nothing)
const PASSES = 4; // enough for centreOn to settle

/**
 * The least `east + west` of the points in _seen along `axis` (0 across, 1 up) at `slope`, and the middle between them:
 * a camera `d` off looking at the middle holds them all within `slope` when `width` is no more than `2 * slope * d`.
 */
function sides(axis, slope, out) {
  let east = -Infinity, west = -Infinity;
  for (let i = 0; i < _seen.length; i += 3) {
    const v = _seen[i + axis], z = _seen[i + 2];
    if (v + slope * z > east) { east = v + slope * z; out.zEast = z; }
    if (slope * z - v > west) { west = slope * z - v; out.zWest = z; }
  }
  out.width = east + west;
  out.middle = (east - west) / 2;
  return out;
}

const _sides = { width: 0, middle: 0, zEast: 0, zWest: 0 };

/**
 * Where across `axis` a camera `d` off looks so the points in _seen stand evenly either side of the view's middle:
 * from `slope` (the view's own), narrows to the slope they just fill (the view's own on the axis that set `d`).
 */
function centreOn(axis, slope, d) {
  let s = slope;
  for (let i = 0; i < PASSES; i++) {
    const { width, zEast, zWest } = sides(axis, s, _sides);
    s = (width - s * (zEast + zWest)) / (2 * d - zEast - zWest);
  }
  return sides(axis, s, _sides).middle;
}

/**
 * How a camera looking back along the unit `from` (never straight down) holds every one of `points` (in a ship's frame,
 * the ship turned `turn` at `centre`) whole on a canvas of `aspect` at FOV, as near as it can and in the middle: moves
 * `centre` across the view to the point to look at, and returns how far off along `from` to sit. Unlike a sphere round
 * it (see fitDistance), a long ship fills the view from any side.
 */
export function fitPoints(points, turn, from, aspect, centre) {
  const tall = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * MARGIN, wide = tall * aspect;
  _right.set(from.z, 0, -from.x).normalize();
  _up.crossVectors(from, _right);
  _seen.length = 0;
  for (const p of points) {
    _point.copy(p).applyQuaternion(turn);
    _seen.push(_point.dot(_right), _point.dot(_up), _point.dot(from));
  }
  const d = Math.max(sides(0, wide, _sides).width / (2 * wide), sides(1, tall, _sides).width / (2 * tall));
  centre.addScaledVector(_right, centreOn(0, wide, d)).addScaledVector(_up, centreOn(1, tall, d));
  return d;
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
 * Your ship's `plan` as a blueprint: the hull as see-through fill and edges that write no depth, the hardware solid over it. The
 * hardware is marked transparent (at full opacity) so three draws it with the hull's pieces, where renderOrder puts
 * it last; in the opaque list it would be drawn first, and the hull's edges over it.
 */
export function blueprintGroup(plan, palette) {
  const { hull, hardware } = split(plan, palette), scale = kitScale(plan);
  const group = new THREE.Group();
  const fillMaterial = new THREE.MeshBasicMaterial({ color: BLUEPRINT, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide });
  const lineMaterial = new THREE.LineBasicMaterial({ color: BLUEPRINT, transparent: true, opacity: 0.8, depthWrite: false });
  const fill = new THREE.Mesh(hull, fillMaterial);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(hull, EDGE_ANGLE), lineMaterial);
  fill.userData.blueprint = 'fill';
  edges.userData.blueprint = 'edges';
  edges.renderOrder = 1;
  fill.scale.setScalar(scale);
  edges.scale.setScalar(scale);
  group.add(fill, edges);
  hardware.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.blueprint = 'hardware';
    for (const m of [o.material].flat()) m.transparent = true; // its own materials (see buildShipMesh)
    o.renderOrder = 2; // after the hull, which wrote no depth, so nothing of the hull covers it
  });
  group.add(hardware);
  return group;
}

/** `plan`'s ship split for its blueprint, from its ranges of triangles: its hull's geometry (in the kit's units), and its hardware's mesh. Both geometries are the blueprint's own, freed with it. */
function split(plan, palette) {
  const built = get(specOf(plan), true), { geometry, ranges } = built;
  const slice = (spans, names) => {
    const out = new THREE.BufferGeometry();
    for (const name of names) {
      const { array, itemSize } = geometry.attributes[name], each = 3 * itemSize;
      const data = new array.constructor(spans.reduce((n, [from, to]) => n + (to - from) * each, 0));
      spans.reduce((at, [from, to]) => { data.set(array.subarray(from * each, to * each), at); return at + (to - from) * each; }, 0);
      out.setAttribute(name, new THREE.BufferAttribute(data, itemSize));
    }
    return out;
  };
  const rest = Object.entries(ranges).filter(([slot]) => slot !== 'hull').flatMap(([, spans]) => spans);
  const carried = assembleKitShip({ geometry: slice(rest, Object.keys(geometry.attributes)), flames: null, parts: built.parts }, { palette, radius: plan.radius, flame: built.flame, night: built.night });
  carried.pose(restState(built.act), 0);
  carried.object.scale.setScalar(kitScale(plan));
  return { hull: slice(ranges.hull, ['position']), hardware: carried.object };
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
    show() {}, showUnknown() {}, lift(done) { done(); }, settle() {}, play() {}, clear() {}, setView() {}, resize() {}, start() {}, stop() {},
    project: (points) => points.map(() => null),
  };
}

/**
 * The preview: `show(plan, palette, { guns })` sets the ship, with the two guns (twoguns.js) at its tail where they fly with it; `showUnknown({ plan, palette }, stage)` the ship nobody knows, all
 * black (mysteryship.js), and `lift(done)` takes the black off it to the ship itself, then calls `done` (at once with nothing to draw it), `settle()` ending that now; `play(make)` a show in its place (`make(compile, bake)` stages it: `{
 * scene, camera, frame(dt, width, height), dispose() }`, see show.js, calling `compile(scene, camera)` to ready its
 * shaders whenever it stages, and `bake(draw)` to have `draw(renderer)` draw a picture it reads; the preview draws its scene through its camera, frames it each animation frame with the
 * canvas's size in device pixels, disposes of it when it is replaced, and stages it afresh when a lost context comes
 * back); `clear()` nothing; `setView('turn' | 'blueprint')` how a ship is drawn (a show has its own camera);
 * `resize(w, h)` its size in CSS pixels (none: not shown); `start()` / `stop()` its animation frames (a ship's
 * turning, a show's running); and `project(points)` where points of the ship's plan (a show's: of its `model`, if it has
 * one) land on the canvas, in CSS pixels ([x, y], or null when it cannot draw). `status` is 'ready', 'lost' (the context, until it comes back) or 'none' (no
 * WebGL); `onChange()` hears it change. `rate(idle)` is the frames a second to draw at (see platform/loop.js; every refresh unless told), a ship
 * turning being idle and a show not. `makeRenderer(canvas)` makes its renderer (a WebGL one; a test's stand-in).
 */
export function createPreview({ onChange = () => {}, rate = () => Infinity, makeRenderer = (canvas) => new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) } = {}) {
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
  addLightOnly(renderer);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1000);
  scene.add(...previewLights());
  const pivot = new THREE.Group(); // turns the ship; the model sits in it
  scene.add(pivot);

  let build = null, radius = 0, view = 'turn', model = null; // build(view) makes the ship to show
  let make = null, playing = null; // make(compile, bake) stages the show to play, in place of a ship
  let width = 0, height = 0;
  let running = false, frameId = 0, last = 0;
  let unknown = null; // the black over the ship nobody knows, while one is shown
  let lifting = null; // that coming off: `{ t, done }`
  let breathed = 0; // the breaths begun, one each BREATH_EVERY
  const pacer = createPacer();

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
  const compile = (s, c) => renderer.compile(s, c), bake = createBakes(canvas, renderer).add;

  function rebuild() {
    if (model) {
      pivot.remove(model);
      disposeTree(model);
      model = null;
    }
    unknown = null;
    playing?.dispose();
    playing = null;
    if (context.lost) return;
    if (make) {
      playing = make(compile, bake);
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
    if (!pacer.due(now, rate(!playing && !lifting))) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing && !context.lost && width) play(dt);
    else if (view === 'turn') {
      pivot.rotation.y += TURN_SPEED * dt;
      const breaths = Math.floor(now / BREATH_EVERY);
      model?.userData.breathe?.(dt, breaths > breathed);
      breathed = breaths;
    }
    unknown?.step(dt);
    if (lifting) {
      lifting.t += dt;
      model?.userData.bare?.(true);
      unknown?.peel(peeled(lifting.t));
    }
    draw();
    if (lifting && (!unknown || peeled(lifting.t) >= 1)) lifted();
  }

  /** The black is off, or nothing is left to draw it on. */
  function lifted() {
    const { done } = lifting;
    lifting = null;
    done();
  }

  const context = watchContext(canvas, (lost) => {
    if (!lost) rebuild();
    else if (lifting) lifted();
    onChange();
  });

  const _v = new THREE.Vector3();
  return {
    get status() { return context.lost ? 'lost' : 'ready'; },
    canvas,
    show(plan, palette, { guns = false } = {}) {
      make = null;
      build = (v) => {
        radius = plan.radius;
        if (v === 'blueprint') return blueprintGroup(plan, palette);
        const ship = buildShipMesh(plan, palette);
        ship.userData.setEngines(PREVIEW_FLAME);
        if (guns) ship.add(joinedGuns(plan));
        return ship;
      };
      rebuild();
    },
    showUnknown({ plan, palette }, stage) {
      make = null;
      build = () => {
        radius = plan.radius;
        const both = new THREE.Group(), ship = buildShipMesh(plan, palette);
        ship.userData.setEngines(PREVIEW_FLAME);
        ship.visible = false; // until the black comes off it
        unknown = createMysteryShip(plan, stage);
        both.add(ship, unknown.object);
        both.userData.breathe = ship.userData.breathe;
        both.userData.bare = (on) => { ship.visible = on; };
        return both;
      };
      rebuild();
      unknown?.step(0);
    },
    lift(done) {
      if (context.lost || !unknown) return done();
      lifting = { t: 0, done };
    },
    settle() {
      if (lifting) lifted();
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
      pacer.reset();
      frameId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frameId);
    },
    project(points) {
      const on = playing ? playing.model : model && pivot, through = playing ? playing.camera : camera;
      if (context.lost || !on || !width) return points.map(() => null);
      on.updateMatrixWorld();
      through.updateMatrixWorld();
      return points.map((p) => {
        _v.fromArray(p).applyMatrix4(on.matrixWorld).project(through);
        return [(_v.x + 1) / 2 * width, (1 - _v.y) / 2 * height];
      });
    },
  };
}
