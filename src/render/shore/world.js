// The Breaking Shore in the scene, in place of a planet's surface (as gasgiant/world.js is for the gas giant): its sky, its
// ground and sea, the hulls and all that stands about them, and the chimneys' smoke. Everything is there from the first
// frame and drawn one way at any distance (roguepaint.js); its light is its own, the scene's is for the ships alone.
import * as THREE from 'three';
import { LITTER } from '../../gen/shipkit/litter.js';
import { SHORE_KINDS } from '../../gen/shipkit/shore.js';
import { DEFENCE_PAINTS } from '../../gen/palettes.js';
import { createSunMap } from '../deadshiplight.js';
import { makeNoise, uNoise } from '../roguenoise.js';
import { cutShapes, roguePaint, shapeOf, standKinds } from '../roguepaint.js';
import { buildShoreGround } from './ground.js';
import { AIR, LIGHT_GLSL, SUN_WAY, shutIn } from './light.js';
import { createShoreSky } from './sky.js';
import { createShoreSmoke } from './smoke.js';

const SHADOWS = Object.freeze([4096, 2048]), CAST = 2600; // the sun's depth picture, in texels, and how far along the shore what throws a shadow may lie
const KINDS = Object.freeze({ ...LITTER, ...SHORE_KINDS });
const REACTOR_SIZE = 0.92, YELLOW = 0xd8b032; // what is left of a reactor, as big as it stood; and its paint
const LINK = 1.62 * 5;                      // from one link of a chain to the next, at size 1

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1), HALF_TURN = new THREE.Quaternion().setFromAxisAngle(Z, Math.PI / 2);

/** The links of a chain from `from` to `to` that hangs `sag` deep, each `{ pos, turn, size }`: every other one on its side; or the lengths of a `cable`. */
function* links([from, to, sag, size, name = 'link']) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), n = Math.max(2, Math.round((a.distanceTo(b) + sag * 0.6) / (LINK * size))), on = (t) => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
  for (let i = 0; i < n; i++) {
    const p = on(i / n), q = on((i + 1) / n), turn = new THREE.Quaternion().setFromUnitVectors(Z, q.clone().sub(p).normalize());
    yield { name, pos: p.lerp(q, 0.5).toArray(), turn: (i % 2 ? turn.multiply(HALF_TURN) : turn).toArray(), size, tint: 0xffffff };
  }
}

/** What is left of each yard once it is broken (sim/yards.js), each with `shows()`, whether it is there to be seen yet: its reactor burst, and every gun it had shot off or gone dead, hanging over the hull's shoulder. */
function brokenYards(yards) {
  const across = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  return yards.list.flatMap((yard) => [
    { name: 'deadreactor', pos: yard.plan.at, turn: across.toArray(), size: REACTOR_SIZE, tint: YELLOW, shows: () => yard.down < Infinity },
    ...yard.guns.flatMap((g, k) => {
      const { hang, turn } = yard.plan.seats[k], shows = () => yard.seats[k] < Infinity;
      return [
        { name: 'hunggun', pos: hang.at(-1), turn, size: 1, tint: DEFENCE_PAINTS[yard.plan.navy].body, shows },
        ...hang.slice(1).flatMap((to, i) => [...links([hang[i], to, 0, 0.42])].map((link) => ({ ...link, shows }))),
      ];
    }),
  ]);
}

const unseen = (o) => o.shows !== undefined && !o.shows();
/** The smoke of `yard`, from when its reactor bursts: off that, and thinner off the first of its mounts. */
const burning = (sim, yard) => {
  const { plan } = yard, ago = () => sim.time - yard.down;
  const [x, y, z] = plan.at, [sx, sy, sz] = plan.seats[0].pos;
  return [...[1.9, 1.5, 2.2].map((size, i) => [x + 5 * (i - 1), y + 8, z + 4 * (i % 2), size, ago]), ...[1.2, 0.9].map((size, i) => [sx + 4 * i, sy + 4, sz, size, ago])]; // (puffs of each at times of their own)
};

/** The shore of `sim` (whose `terrain` is one) under `root`, drawn by `gfx`, made in steps. */
export function* buildShoreWorld(sim, root, scene, gfx) {
  const { shore, wind } = sim.terrain.plan;
  yield* makeNoise();
  yield* cutShapes(KINDS);
  scene.fog = new THREE.Fog(new THREE.Color(...AIR).multiplyScalar(0.8), 1500, 26000); // for the ships
  const sky = createShoreSky(), forget = [gfx.bake(sky.bake)];
  root.add(sky.object);
  yield;
  const stood = new Map(Object.keys(KINDS).map((name) => [name, []])), all = [...shore.hulls, ...shore.things];
  for (const { name, pos, turn, size, tint, shows } of [...all, ...shore.lines.flatMap((line) => [...links(line)]), ...(sim.yards ? brokenYards(sim.yards) : [])]) {
    const matrix = new THREE.Matrix4().compose(_p.fromArray(pos), _q.fromArray(turn), _s.setScalar(size)), list = stood.get(name);
    list.push({ matrix, tint: [..._c.set(tint).toArray(), (list.length * 0.381966 + 0.13) % 1], ball: shapeOf(name).boundingSphere.clone().applyMatrix4(matrix), off: 0, shows });
  }
  yield;
  const spheres = all.flatMap((o) => o.spheres ?? []), shut = shutIn(spheres);
  yield;
  const near = (o) => Math.abs(o.ball.center.z) < CAST && !o.shows, sunMap = createSunMap([...stood.values()].flat().filter(near).map(({ ball: { center, radius } }) => ({ center: center.toArray(), half: [radius, radius, radius] })), SUN_WAY, SHADOWS);
  const uFine = { value: 1 }, uTime = { value: 0 }, uniforms = { ...sunMap.uniforms, ...shut.uniforms, uSky: { value: sky.texture }, uNoise, uSunWay: { value: SUN_WAY }, uTime, uFine };
  const stands = yield* standKinds(stood, KINDS, roguePaint(LIGHT_GLSL, uniforms, { shore: true }), 'shore');
  root.add(stands.object);
  forget.push(gfx.bake((renderer) => sunMap.draw(renderer, stands.casts(near))));
  yield;
  const ground = yield* buildShoreGround(sim.terrain, uniforms), smoke = createShoreSmoke([...shore.smokes, ...(sim.yards?.list ?? []).flatMap((yard) => burning(sim, yard))], [Math.cos(wind), Math.sin(wind)], uniforms);
  root.add(ground.object, smoke.object);

  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.72, 0.5), 3.4);
  sun.position.copy(SUN_WAY).multiplyScalar(1000);
  root.add(sun, sun.target, new THREE.HemisphereLight(0xd6dcff, 0xd0a898, 1.5));
  return {
    sky: sky.object, sun,
    update(time, camera, quality) {
      uTime.value = time;
      uFine.value = quality === 'low' ? 0 : 1;
      stands.update(camera, unseen);
      smoke.update(time, camera);
    },
    dispose() {
      for (const f of forget) f();
      sky.dispose();
      sunMap.dispose();
      shut.dispose();
      ground.dispose();
      stands.dispose();
      scene.fog = null;
    },
  };
}
