// The encounters show on screen (see sim/show.js and docs/superpowers/specs/2026-11-24-encounters-show-design.md):
// a staged show drawn by the game's own renderers into a scene of its own, for the dock's preview to play. The sim's
// actors draw as in flight (see actors.js), with the rocks of a bare field and, under a ground entry, a patch of its
// real ground fading out at its edge. A camera per section: fliers a pair camera that keeps the encounter's lead (and
// the stand-in when it is near) in view; bosses the game's chase camera behind the stand-in, aimed at the boss; ground
// a fixed three-quarter view from above. Each opens close on the encounter, turning slowly round it, then eases out to
// its framing. The show steps at a fixed 1/60 s, at most twice a frame, and comes round again from its seed when it
// ends. Its events are its actors' alone: nothing reaches the game.
import * as THREE from 'three';
import { OPENING, stageShow } from '../sim/show.js';
import { STRUCTURES } from '../gen/sites.js';
import { advanceAccumulator } from '../platform/loop.js';
import { createActors } from './actors.js';
import { createAsteroids } from './asteroids.js';
import { createSatellites } from './satellites.js';
import { createChaseRig, updateChaseCamera } from './camera.js';
import { rimSwatches } from './ships.js';
import { groundPatch } from './surface.js';
import { TURN_SPEED, previewCamera, previewLights } from './preview.js';

export const EASE = 1.5;          // seconds after the opening over which a boss's or ground target's camera eases out
const FIXED_DT = 1 / 60;          // the show steps at the game's rate…
const MAX_STEPS = 2;              // …at most this many a frame, so a slow frame never snowballs
const FOLLOW = 2.5;               // 1/s: the pair camera's look point and distance settle at this rate
const NEAR_RADII = 8;             // the stand-in is framed with the encounter within this many of its group's radii…
const TOWARD = 0.3;               // …and the look point leans this share of the way toward it
const GROUND_FRAME = 45;          // a ground view frames this far round its target: the airspace its passes cross
// A ground view looks from the side the stand-in comes in from, up 38°.
const GROUND_FROM = new THREE.Vector3(0.45, 0.62, 0.64).normalize();
const PATCH = 1.5;                // the ground patch reaches this many GROUND_FRAMEs from the target…
const FADE_FROM = 0.7;            // …and fades out from this share of its radius
const CHASE_CLIP = [0.5, 20000];  // the chase camera's near and far, as the game's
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

/**
 * What the camera keeps in view, each `{ key, at, r }`: a boss whole (its hull and parts), as drawn; else the lead of
 * the group staged (the first of it still flying: a pack breaking away spreads far too wide to frame whole, and its
 * others pass through the lead's frame), or its structures, or a derelict.
 */
function membersOf({ sim, staged }, poseOf) {
  const out = [];
  const ships = staged.ships.filter((e) => e.alive);
  for (const e of sim.boss ? ships : ships.slice(0, 1)) {
    out.push({ key: `s${e.id}`, at: poseOf(e).position, r: e.radius });
  }
  for (const s of staged.structures) {
    if (!s.alive) continue;
    const k = STRUCTURES[s.kind];
    const at = new THREE.Vector3(s.x, s.y + k.height / 2, s.z);
    out.push({ key: `k${s.id}`, at, r: Math.max(k.radius, k.height / 2) });
  }
  staged.rocks.forEach((r, i) => { if (r.alive && r.satellite) out.push({ key: `r${i}`, at: r.pos, r: r.radius }); });
  return out;
}

/** The middle of `members` and the radius about it that holds them all. */
function sphereOf(members) {
  const mid = new THREE.Vector3();
  for (const m of members) mid.add(m.at);
  mid.divideScalar(members.length);
  return { mid, radius: Math.max(...members.map((m) => m.at.distanceTo(mid) + m.r)) };
}

/**
 * Show `options` (stageShow's: `{ id, variant, phase, ship, loadout, tuning }`) on screen: `{ scene, camera, show,
 * frame(dt, width, height), dispose() }`. `frame` steps the show (`dt` seconds since the last frame) and places the
 * camera for a canvas `width` × `height` device pixels, ready to render; `show` is the show staged now.
 * `compile(scene, camera)` readies the shaders of what is staged, each time it is (the renderer's, from the preview).
 */
export function createShowView({ compile = () => {}, ...options }) {
  const scene = new THREE.Scene();
  const lights = previewLights();
  scene.add(...lights);
  const swatches = rimSwatches(); // so staging compiles every enemy hull's material
  scene.add(swatches.object);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 4000);

  let stage = null;
  let ground = null; // the patch under a ground entry: the same terrain every time it comes round, so built once
  let acc = 0;

  // The pair camera's state: the look point as an error from its target (so a moving target is followed without lag,
  // and a jump in what is framed eases), the distance, and what it framed last.
  const pair = { err: new THREE.Vector3(), look: new THREE.Vector3(), dist: 0, keys: '', radius: 0, held: null };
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
    const actors = createActors(show.sim, root);
    let rocks = null;
    if (show.sim.asteroids.length) {
      rocks = [createAsteroids(show.sim), createSatellites(show.sim)];
      for (const r of rocks) root.add(r.object);
    }
    if (show.sim.terrain && !ground) {
      const material = fadingGround(0, 0, GROUND_FRAME * PATCH);
      const meshes = groundPatch(show.sim.terrain, 0, 0, GROUND_FRAME * PATCH).map((g) => {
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
    const first = membersOf(show, actors.poseOf);
    stage = { show, root, actors, rocks, centre: first.length ? sphereOf(first).mid : new THREE.Vector3() };
    rig = createChaseRig();
    ready = false;
    acc = 0;
    compile(scene, camera);
    if (last) dropStage(last);
  }

  function dropStage({ actors, rocks, root }) {
    actors.dispose();
    for (const r of rocks ?? []) r.dispose();
    scene.remove(root);
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }

  /**
   * The pair camera into `orbit`: looking at the encounter's middle, leaning toward the stand-in while `withStandIn`
   * and it is near, far enough back to hold them all, from a direction turning slowly round.
   */
  function placePair(aspect, dt, withStandIn) {
    const { show, actors } = stage;
    const members = membersOf(show, actors.poseOf);
    if (members.length === 0 && !pair.held) return; // nothing ever framed: stay put
    let target = pair.held, radius = pair.radius, keys = pair.keys;
    if (members.length) {
      const group = sphereOf(members);
      const standIn = actors.poseOf(show.sim.player).position;
      const near = withStandIn && show.sim.player.alive && standIn.distanceTo(group.mid) < NEAR_RADII * group.radius;
      target = near ? group.mid.clone().lerp(standIn, TOWARD) : group.mid;
      const held = near ? [...members, { at: standIn, r: show.sim.player.radius }] : members;
      radius = Math.max(...held.map((m) => m.at.distanceTo(target) + m.r));
      keys = held.map((m) => m.key ?? 'stand-in').join();
    }
    const fit = previewCamera(radius, aspect, 'turn');
    const dist = Math.hypot(...fit.position);
    const settle = 1 - Math.exp(-FOLLOW * dt);
    if (!ready) {
      pair.err.set(0, 0, 0);
      pair.dist = dist;
    } else {
      if (keys !== pair.keys) pair.err.copy(pair.look).sub(target); // what is framed changed: ease from where it looked
      pair.err.multiplyScalar(1 - settle);
      pair.dist += (dist - pair.dist) * settle;
    }
    pair.look.copy(target).add(pair.err);
    Object.assign(pair, { held: target.clone(), radius, keys });
    const from = new THREE.Vector3(...fit.position).normalize().applyAxisAngle(UP, TURN_SPEED * show.sim.time);
    orbit.position.copy(pair.look).addScaledVector(from, pair.dist);
    orbit.up.copy(UP);
    orbit.lookAt(pair.look);
    orbit.fov = fit.fov;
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
      const fit = previewCamera(GROUND_FRAME, aspect, 'turn');
      chase.fov = fit.fov;
      chase.position.copy(stage.centre).addScaledVector(GROUND_FROM, Math.hypot(...fit.position));
      chase.up.copy(UP);
      chase.lookAt(stage.centre);
      to = chase;
    }
    const b = to ? smoothstep((t - OPENING) / EASE) : 0;
    camera.position.lerpVectors(orbit.position, to?.position ?? orbit.position, b);
    camera.quaternion.slerpQuaternions(orbit.quaternion, to?.quaternion ?? orbit.quaternion, b);
    camera.fov = THREE.MathUtils.lerp(orbit.fov, to?.fov ?? orbit.fov, b);
    const clip = show.sim.boss ? CHASE_CLIP : [orbit.near, orbit.far];
    camera.near = b > 0 ? Math.min(orbit.near, clip[0]) : orbit.near;
    camera.far = Math.max(orbit.far, clip[1], show.sim.terrain ? chase.position.distanceTo(stage.centre) * 4 : 0);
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
        stage.show.step(FIXED_DT);
      }
      if (stage.show.ended) restage();
      const { sim } = stage.show;
      stage.actors.sync(dt, acc / FIXED_DT, sim.time, camera); // its events go no further
      for (const rocks of stage.rocks ?? []) rocks.update(sim.time);
      placeCamera(width / height, dt);
      stage.actors.draw(dt, camera, height);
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
      scene.remove(...lights);
    },
  };
}
