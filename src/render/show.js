// The encounters show on screen (see sim/show.js and docs/superpowers/specs/2026-11-24-encounters-show-design.md):
// a staged show drawn by the game's own renderers into a scene of its own, for the dock's preview to play. The sim's
// actors draw as in flight (see actors.js), with the rocks of a bare field and, under a ground entry, a patch of its
// real ground fading out at its edge. A camera per section: a capital ship its whole hull, filling the view; fliers a
// pair camera that keeps the encounter's lead (and the stand-in when it is near) in view; bosses the game's chase
// camera behind the stand-in, aimed at the boss; ground a fixed three-quarter view from above. Each opens close on the
// encounter, turning slowly round it, then eases out to its framing. The show steps at a fixed 1/60 s, at most twice a
// frame, and comes round again from its seed when it ends. Its events are its actors' alone: nothing reaches the game.
import * as THREE from 'three';
import { OPENING, stageShow } from '../sim/show.js';
import { arriving } from '../sim/hyperspace.js';
import { isDestroyer } from '../sim/destroyer.js';
import { STRUCTURES } from '../gen/sites.js';
import { advanceAccumulator } from '../platform/loop.js';
import { createActors } from './actors.js';
import { bakeRelief } from './relief.js';
import { createCrescentView } from './crescentview.js';
import { createCruisers } from './cruiser.js';
import { createCruiserFight } from './cruiserfight.js';
import { createCapitalFight } from './capitalfight.js';
import { createCapitals } from './capital.js';
import { createAsteroids } from './asteroids.js';
import { createSatellites } from './satellites.js';
import { createSmokeView } from './smoke.js';
import { createChaseRig, updateChaseCamera } from './camera.js';
import { kitSwatch } from './playership.js';
import { turretSwatch } from './turrets.js';
import { rimSwatches } from './ships.js';
import { groundPatch } from './surface.js';
import { floatsAlone } from './gasgiant/floats.js';
import { createBurnerFlames } from './burners.js';
import { createAirfieldView } from './airfieldview.js';
import { createDiverView } from './diverview.js';
import { createFortView } from './fortview.js';
import { createWalkerView } from './walkerview.js';
import { FOV, TURN_FROM, TURN_SPEED, fitDistance, fitPoints, previewLights } from './preview.js';

export const EASE = 1.5;          // seconds after the opening over which a boss's or ground target's camera eases out
const FIXED_DT = 1 / 60;          // the show steps at the game's rate…
const MAX_STEPS = 2;              // …at most this many a frame, so a slow frame never snowballs
const FOLLOW = 2.5;               // 1/s: the pair camera's look point and distance settle at this rate
const NEAR_RADII = 8;             // the stand-in is framed with the encounter within this many of its group's radii…
const TOWARD = 0.3;               // …and the look point leans this share of the way toward it
const GROUND_FRAME = 45;          // a ground view frames this far round its target: the airspace its passes cross
// A ground view looks from the side the stand-in comes in from, up 38°.
const GROUND_FROM = new THREE.Vector3(0.45, 0.62, 0.64).normalize();
const WALKER_FRAME = 0.95;        // …or this many of a great walker's radii, or a diving warship's
const PATCH = 1.5;                // the ground patch reaches this many GROUND_FRAMEs from the target…
const FADE_FROM = 0.7;            // …and fades out from this share of its radius
const CHASE_CLIP = [0.5, 20000];  // the chase camera's near and far, as the game's…
const NO_CLIP = [Infinity, 0];    // …and none of its own to widen the pair camera's (a flier's, a ground view's)
const GROUND_FIRST = -10;         // the patch is drawn before everything see-through (smoke at -1 included): it is
                                  // see-through only at its fading edge, and the effects write no depth for it to test

const UP = new THREE.Vector3(0, 1, 0);
const _look = new THREE.Matrix4();
const _aim = new THREE.Quaternion();
const smoothstep = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** A lit ground material whose fragments fade out between FADE_FROM and all of `radius` from (x, z). */
function fadingGround(x, z, radius) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPatch = { value: new THREE.Vector3(x, z, radius) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPatch;')
      .replace('#include <project_vertex>',
        '#include <project_vertex>\nvPatch = (modelMatrix * vec4(transformed, 1.0)).xz;');
    const fade = `smoothstep(uPatch.z * ${FADE_FROM.toFixed(2)}, uPatch.z, distance(vPatch, uPatch.xy))`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uPatch;\nvarying vec2 vPatch;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - ${fade};`);
  };
  return material;
}

/** How far round its target a ground view frames, by what stands on it. */
const groundFrame = (sim) => (sim.walker || sim.diver || sim.fort ? (sim.walker ?? sim.diver ?? sim.fort).body.radius * WALKER_FRAME : GROUND_FRAME);

const STAND_IN = -1; // the stand-in's key among what is framed

/** Entry `n` of `out`, made the first time it is needed and kept: `{ key, at, r }`. */
const memberAt = (out, n) => (out[n] ??= { key: 0, at: new THREE.Vector3(), r: 0 });

const RIM = 16; // points round each end of a hull's round solid, for its outline

/** The outline of `hull` (see sim/solids.js), in its frame: its boxes' and blocks' corners and its cylinders' and rings' rims. */
export function outlineOf(hull) {
  const points = [];
  for (const s of hull.solids) {
    const own = [];
    if (s.type === 'box') {
      for (let i = 0; i < 8; i++) own.push(new THREE.Vector3(i & 1 ? s.half.x : -s.half.x, i & 2 ? s.half.y : -s.half.y, i & 4 ? s.half.z : -s.half.z));
    } else if (s.type === 'hull') for (const p of s.corners) own.push(new THREE.Vector3(...p));
    else {
      for (let i = 0; i < RIM; i++) {
        const a = (i / RIM) * Math.PI * 2, x = Math.cos(a) * s.outer, y = Math.sin(a) * s.outer;
        own.push(new THREE.Vector3(x, y, -s.half), new THREE.Vector3(x, y, s.half));
      }
    }
    for (const p of own) {
      if (s.turn) p.applyQuaternion(s.turn);
      points.push(p.add(s.center));
    }
  }
  return points;
}

/** A navy's cruiser of `sim` under `root`, drawn as the game's view draws it: the ship, its lamps' beams, its lane and its shell. */
function createNavyCruiser(sim, root, { effects, poseOf }, capitals) {
  const ships = createCruisers(root, effects, new THREE.Vector3(...sim.plan.star.pos));
  const views = [createCruiserFight(sim, root, effects, ships, poseOf), createCapitalFight(sim, root, effects, capitals)], [ship, shots] = views;
  return {
    beforeStep: () => ship.beforeStep(),
    handle(ev) { for (const v of views) v.handle(ev); },
    sync(dt, alpha, eye, time) {
      ship.sync(dt, alpha, eye);
      ships.update(dt, time, 'high', eye);
      shots.sync(dt, 'high', eye, alpha);
    },
    draw: (camera, heightPx) => ship.draw(camera, heightPx),
    dispose() {
      for (const v of views) v.dispose();
      ships.dispose();
    },
  };
}

/** The capital ship staged, or the cruiser, while it flies: it is framed by its hull alone (see fitPoints), its parts and escort on it. */
function capitalOf({ sim }) {
  for (const c of sim.capitals) if (c.alive) return c;
  return sim.waveCruiser?.alive ? sim.waveCruiser : null;
}

/**
 * What the camera keeps in view of a show with no capital ship, into `out`'s first entries (see memberAt; their count
 * is returned): a boss whole (its hull and parts),
 * as drawn (or, while it is still jumping in, where it is arriving: the camera waits for it there,
 * not chasing its slide); else the lead of the group staged (the first of it still flying: a pack breaking away
 * spreads far too wide to frame whole, and its others pass through the lead's frame), or its structures, or a
 * derelict. Each `key` is its own (a ship's, a structure's or a rock's), so a change in what is framed shows.
 */
function membersOf({ sim, staged }, poseOf, out) {
  let n = 0;
  const mini = sim.walker ?? sim.diver ?? sim.fort;
  if (mini) { // a great walker or a diving warship whole, not a part of it
    const { id, flight, radius } = mini.body, m = memberAt(out, n++);
    m.key = id * 3;
    m.at.copy(flight.position);
    m.r = radius;
    return n;
  }
  for (const e of staged.ships) {
    if (!e.alive) continue;
    const m = memberAt(out, n++);
    m.key = e.id * 3;
    m.at.copy(arriving(e) ? e.flight.position : poseOf(e).position);
    m.r = e.radius;
    if (!sim.boss) break;
  }
  for (const s of staged.structures) {
    if (!s.alive) continue;
    const k = STRUCTURES[s.kind], m = memberAt(out, n++);
    m.key = s.id * 3 + 1;
    m.at.set(s.x, s.y + k.height / 2, s.z);
    m.r = Math.max(k.radius, k.height / 2);
  }
  for (let i = 0; i < staged.rocks.length; i++) {
    const r = staged.rocks[i];
    if (!r.alive || !r.satellite) continue;
    const m = memberAt(out, n++);
    m.key = i * 3 + 2;
    m.at.copy(r.pos);
    m.r = r.radius;
  }
  return n;
}

/** The middle of the first `n` of `members`, into `mid`. */
function middleOf(members, n, mid) {
  mid.set(0, 0, 0);
  for (let i = 0; i < n; i++) mid.add(members[i].at);
  return mid.divideScalar(n);
}

/** The radius about `at` that holds the first `n` of `members`. */
function reachOf(members, n, at) {
  let radius = 0;
  for (let i = 0; i < n; i++) radius = Math.max(radius, members[i].at.distanceTo(at) + members[i].r);
  return radius;
}

/**
 * Show `options` (stageShow's: `{ id, variant, phase, pilot, ship, loadout, tuning }`) on screen: `{ scene, camera, show,
 * frame(dt, width, height), dispose() }`. `frame` steps the show (`dt` seconds since the last frame) and places the
 * camera for a canvas `width` × `height` device pixels, ready to render; `show` is the show staged now.
 * `compile(scene, camera)` readies the shaders of what is staged, each time it is, and `bake(draw)`
 * draws a picture it reads and returns what forgets it (the renderer's, from the preview).
 */
export function createShowView({ compile = () => {}, bake = () => () => {}, ...options }) {
  const scene = new THREE.Scene();
  const lights = previewLights();
  scene.add(...lights);
  const swatches = rimSwatches(); // so staging compiles every enemy hull's material
  const kit = kitSwatch(); // and the kit ships' (yours may be another, and a rival fly one)
  const gun = turretSwatch(); // (a capital's turrets are drawn instanced)
  scene.add(swatches.object, kit, gun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 4000);

  let stage = null, baked = false;
  let ground = null; // the patch under a ground entry: the same terrain every time it comes round, so built once
  let acc = 0;

  // The pair camera's state: the look point as an error from its target (so a moving target is followed without lag,
  // and a jump in what is framed eases), the distance, and what it framed last (its keys, its target and radius; none
  // until it has framed something). Its working entries and vectors are kept, so a frame allocates nothing.
  const pair = { err: new THREE.Vector3(), look: new THREE.Vector3(), dist: 0, keys: [], radius: 0, held: new THREE.Vector3(), framed: false };
  const members = [];
  const mid = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3();
  const orbit = new THREE.PerspectiveCamera(30, 1, 0.1, 4000); // the pair camera's pose
  const chase = new THREE.PerspectiveCamera(70, 1, ...CHASE_CLIP); // the chase camera's pose
  let rig = null;
  let ready = false;

  /**
   * Stage the show afresh. The new stage is compiled while the last one still holds its shaders, then the last one
   * goes: shaders the two share are kept, so a show coming round stalls no frame.
   */
  function restage() {
    const last = stage;
    const show = stageShow(options);
    const root = new THREE.Group();
    scene.add(root);
    if (show.sim.terrain && !baked) { bake(bakeRelief); baked = true; } // a site's paving reads it (paving.js)
    const actors = createActors(show.sim, root, bake);
    const capitals = createCapitals(show.sim, root, actors.effects, { atRest: true }); // a capital ship is drawn by its own view, not the actors'; shown at rest
    const crescent = show.sim.crescent ? createCrescentView(show.sim, root, actors.effects, new THREE.Vector3(...show.sim.plan.star.pos)) : null;
    const cruiser = show.sim.cruisers.length ? createNavyCruiser(show.sim, root, actors, capitals) : null;
    const smoke = show.sim.enemies.some((e) => e.role === 'smokegun') ? createSmokeView(show.sim, root, scene, actors.effects) : null;
    for (const step of smoke?.ready() ?? []) void step;
    let rocks = null;
    if (show.sim.asteroids.length) {
      rocks = [createAsteroids(show.sim, bake), createSatellites(show.sim)];
      for (const r of rocks) root.add(r.object);
    }
    if (show.sim.terrain && !ground) {
      const { x, z } = (show.sim.walker ?? show.sim.diver ?? show.sim.fort)?.body.flight.position ?? { x: 0, z: 0 }, wide = groundFrame(show.sim) * PATCH;
      const material = fadingGround(x, z, wide);
      const meshes = groundPatch(show.sim.terrain, x, z, wide).map((g) => {
        const mesh = new THREE.Mesh(g, material);
        mesh.userData.ground = true;
        mesh.renderOrder = GROUND_FIRST;
        return mesh;
      });
      const object = new THREE.Group();
      object.add(...meshes);
      scene.add(object);
      ground = { object, meshes, material };
    }
    const burners = options.id === 'burner' ? createBurnerFlames(show.sim, root, 1) : null;
    const walker = show.sim.walker ? createWalkerView(show.sim, root, lights.find((l) => l.isDirectionalLight).position, actors.effects) : null;
    const airfield = show.sim.airfield ? createAirfieldView(show.sim, root, lights.find((l) => l.isDirectionalLight).position, actors.effects, { meshOf: actors.meshOf }) : null;
    const diver = show.sim.diver ? createDiverView(show.sim, root, lights.find((l) => l.isDirectionalLight).position, actors.effects) : null;
    const fort = show.sim.fort ? createFortView(show.sim, root, lights.find((l) => l.isDirectionalLight).position, actors.effects) : null;
    const floats = show.sim.afloat.length ? floatsAlone(show.sim.afloat, show.sim.terrain.mean) : null;
    if (floats) root.add(floats.object);
    const n = membersOf(show, actors.poseOf, members);
    const capital = capitalOf(show);
    stage = { show, root, actors, capitals, crescent, cruiser, smoke, rocks, burners, walker, airfield, diver, fort, floats, outline: capital && outlineOf(capital.hull), stoodAct: capital?.stood?.act, centre: n ? middleOf(members, n, new THREE.Vector3()) : new THREE.Vector3() };
    rig = createChaseRig();
    ready = false;
    acc = 0;
    compile(scene, camera);
    if (last) dropStage(last);
  }

  function dropStage({ actors, capitals, crescent, cruiser, smoke, rocks, burners, walker, airfield, diver, fort, floats, root }) {
    walker?.dispose();
    airfield?.dispose();
    diver?.dispose();
    fort?.dispose();
    floats?.dispose();
    actors.dispose();
    smoke?.dispose();
    burners?.dispose();
    capitals.dispose();
    crescent?.dispose();
    cruiser?.dispose();
    for (const r of rocks ?? []) r.dispose();
    scene.remove(root);
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }

  /**
   * The pair camera into `orbit`, from a direction turning slowly round: on a capital ship, on the middle of its hull
   * and near enough that it fills the view; else looking at the encounter's middle, leaning toward the stand-in while
   * `withStandIn` and it is near, far enough back to hold them all.
   */
  function placePair(aspect, dt, withStandIn) {
    const { show, actors } = stage;
    const capital = capitalOf(show);
    const n = capital ? 0 : membersOf(show, actors.poseOf, members);
    if (!capital && n === 0 && !pair.framed) return; // nothing ever framed: stay put
    from.copy(TURN_FROM).applyAxisAngle(UP, TURN_SPEED * show.sim.time);
    let dist = 0;
    let changed = false; // whether what is framed changed
    if (n) {
      middleOf(members, n, mid);
      const standIn = actors.poseOf(show.sim.player).position;
      const far = show.sim.enemies.some((e) => e.alive && isDestroyer(e.role)); // one fights from too far off for both to be seen: framed alone
      const near = withStandIn && !far && show.sim.player.alive && standIn.distanceTo(mid) < NEAR_RADII * reachOf(members, n, mid);
      target.copy(mid);
      if (near) target.lerp(standIn, TOWARD);
      let radius = reachOf(members, n, target);
      if (near) radius = Math.max(radius, standIn.distanceTo(target) + show.sim.player.radius);
      const count = n + (near ? 1 : 0);
      changed = count !== pair.keys.length;
      for (let i = 0; i < count; i++) {
        const key = i < n ? members[i].key : STAND_IN;
        if (pair.keys[i] !== key) changed = true;
        pair.keys[i] = key;
      }
      pair.keys.length = count;
      pair.held.copy(target);
      pair.radius = radius;
      pair.framed = true;
    }
    if (capital) {
      pair.held.copy(capital.flight.position);
      if (capital.stood && capital.stood.act !== stage.stoodAct) { // the rogues' cruiser: its hull slides open and shut
        stage.outline = outlineOf(capital.hull);
        stage.stoodAct = capital.stood.act;
      }
      dist = fitPoints(stage.outline, capital.flight.quaternion, from, aspect, pair.held);
    } else dist = fitDistance(pair.radius, aspect);
    const settle = 1 - Math.exp(-FOLLOW * dt);
    if (!ready) {
      pair.err.set(0, 0, 0);
      pair.dist = dist;
    } else {
      if (changed) pair.err.copy(pair.look).sub(pair.held); // what is framed changed: ease from where it looked
      pair.err.multiplyScalar(1 - settle);
      pair.dist += (dist - pair.dist) * settle;
    }
    pair.look.copy(pair.held).add(pair.err);
    orbit.position.copy(pair.look).addScaledVector(from, pair.dist);
    orbit.up.copy(UP);
    orbit.lookAt(pair.look);
    orbit.fov = FOV;
    orbit.near = Math.max(0.1, pair.dist * 0.02);
    orbit.far = Math.max(4000, pair.dist * 8);
  }

  /** The section's own framing after the opening, eased into from the pair camera's: a boss's chase, a ground view. */
  function placeCamera(aspect, dt) {
    const { show, actors } = stage;
    const t = show.sim.time;
    const flier = !show.sim.boss && !show.sim.terrain;
    placePair(aspect, dt, flier && t >= OPENING);
    let to = null;
    if (show.sim.boss) {
      // Aimed at the boss, as a player keeps it in their sights: the stand-in's own heading turns it away on each pass.
      const p = actors.poseOf(show.sim.player).position;
      _aim.setFromRotationMatrix(_look.lookAt(p, actors.poseOf(show.sim.boss).position, UP));
      updateChaseCamera(chase, rig, p, _aim, dt, 0, 0);
      to = chase;
    } else if (show.sim.terrain) {
      chase.fov = FOV;
      chase.position.copy(stage.centre).addScaledVector(GROUND_FROM, fitDistance(groundFrame(show.sim), aspect));
      chase.up.copy(UP);
      chase.lookAt(stage.centre);
      to = chase;
    }
    const b = to ? smoothstep((t - OPENING) / EASE) : 0;
    camera.position.lerpVectors(orbit.position, to?.position ?? orbit.position, b);
    camera.quaternion.slerpQuaternions(orbit.quaternion, to?.quaternion ?? orbit.quaternion, b);
    camera.fov = THREE.MathUtils.lerp(orbit.fov, to?.fov ?? orbit.fov, b);
    const [near, far] = show.sim.boss ? CHASE_CLIP : NO_CLIP;
    camera.near = b > 0 ? Math.min(orbit.near, near) : orbit.near;
    camera.far = Math.max(orbit.far, far, show.sim.terrain ? chase.position.distanceTo(stage.centre) * 4 : 0);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    ready = true;
  }

  restage();

  return {
    scene, camera,
    get show() { return stage.show; },
    frame(dt, width, height) {
      const r = advanceAccumulator(acc, dt, FIXED_DT, MAX_STEPS);
      acc = r.acc;
      for (let i = 0; i < r.steps; i++) {
        stage.actors.beforeStep();
        stage.capitals.beforeStep();
        stage.crescent?.beforeStep();
        stage.cruiser?.beforeStep();
        stage.show.step(FIXED_DT);
      }
      if (stage.show.ended) restage();
      const { sim } = stage.show;
      const events = stage.actors.sync(dt, acc / FIXED_DT, sim.time); // its events go no further but a capital's, a cruiser's and a smoke gun's
      stage.capitals.sync(acc / FIXED_DT, 'high', sim.time);
      stage.crescent?.sync(dt, acc / FIXED_DT, camera.position, 'high');
      for (const ev of events) {
        stage.capitals.handle(ev);
        stage.cruiser?.handle(ev);
        stage.smoke?.handle(ev);
      }
      stage.cruiser?.sync(dt, acc / FIXED_DT, camera.position, sim.time);
      for (const rocks of stage.rocks ?? []) rocks.update(sim.time, camera);
      stage.burners?.update(sim.time);
      stage.floats?.update(sim.time);
      stage.walker?.sync(dt, sim.time, 'high', camera.position);
      stage.airfield?.sync(dt, sim.time, 'high');
      stage.diver?.sync(dt, sim.time, 'high', camera.position);
      stage.fort?.sync(dt, sim.time, 'high', camera.position);
      placeCamera(width / height, dt);
      stage.smoke?.update(dt, sim.time, camera, 'high');
      stage.actors.draw(dt, camera, height);
      stage.cruiser?.draw(camera, height);
      stage.airfield?.draw(camera, height);
    },
    dispose() {
      dropStage(stage);
      stage = null;
      if (ground) {
        scene.remove(ground.object);
        for (const m of ground.meshes) m.geometry.dispose();
        ground.material.dispose();
        ground = null;
      }
      scene.remove(swatches.object);
      swatches.dispose();
      scene.remove(kit);
      kit.userData.dispose();
      scene.remove(gun);
      gun.userData.dispose();
      scene.remove(...lights);
    },
  };
}
