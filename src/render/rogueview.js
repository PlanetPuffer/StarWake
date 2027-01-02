// The rogues' space drawn (its layout: gen/roguespace.js; its shapes: gen/shipkit/litter.js): the ships come apart, the
// whole hulks far off, and what drifts loose at the cuts, gone as it breaks; all in one paint (roguepaint.js), lit by the sun,
// whose shadows are a depth picture drawn once, for the great pieces hold still, and by the world below.
import * as THREE from 'three';
import { LITTER } from '../gen/shipkit/litter.js';
import { LOOSE } from '../gen/roguesolids.js';
import { RING } from '../gen/roguework.js';
import { DEFENCE_PAINTS } from '../gen/palettes.js';
import { createSunMap } from './deadshiplight.js';
import { LAMPS_GLSL, lampLight } from './roguelamps.js';
import { KIND, cutShapes, roguePaint, shapeOf, standKinds } from './roguepaint.js';
import { rogueSkyGlsl } from './roguesky.js';

/** The sun's depth picture, in texels: about 1.3 units each over the whole of the litter. */
const SHADOWS = Object.freeze([2048, 2048]);

/** What `put` moves that is no rock of the sim's: the magnet on the crane's hook. */
export const HOOK = Object.freeze({});

/** The sun, the sky above and the bright world below, the lamps they work by, and the haze: the sky itself, blurred. */
const LIGHT = /* glsl */ `
${rogueSkyGlsl()}
${LAMPS_GLSL}
const vec3 SUN = vec3(1.4, 1.37, 1.34), OVER = vec3(0.24, 0.24, 0.28), UNDER = vec3(0.36, 0.45, 0.57);
vec3 lightOn(vec3 paint, float sunny, vec3 at, vec3 face) {
  vec3 lit = paint * (SUN * sunny + mix(UNDER, OVER, 0.5 + 0.5 * face.y));
  return uFine > 0.5 ? lit + paint * lamplight(at, face) : lit;
}
vec3 hazed(vec3 lit, vec3 at) { return mix(lit, rogueSky(cameraPosition, normalize(at - cameraPosition), 0.08, 6.0).rgb, 1.0 - exp(-distance(at, cameraPosition) / 7000.0)); }`;

/** Every shape cut, in steps, if it is not yet. */
export const litterShapes = () => cutShapes(LITTER);

const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
/** Where loose thing `a` (a rock of the sim's) is drawn: its box's middle is not its drawing's. */
function placeLoose(a, out) {
  const { kind, turn, size } = a.litter;
  _q.fromArray(turn);
  return out.compose(_p.fromArray(LOOSE[kind].mid).multiplyScalar(-size).applyQuaternion(_q).add(a.pos), _q, _s.setScalar(size));
}

/** Loose thing `a` by itself as it broke, and the `cells` it comes apart in, along its length: for wreckage.js `burst`. */
export function brokenLitter(a) {
  const shape = shapeOf(a.litter.kind), { aPaint } = shape.attributes, root = new THREE.Group(), hull = new THREE.Mesh(shape);
  const own = new THREE.Color(a.litter.tint), long = a.litter.half.indexOf(Math.max(...a.litter.half));
  hull.userData.paintOf = (t, out) => (aPaint.getW(t * 3) % KIND.hull === KIND.own ? out.copy(own) : out.fromBufferAttribute(aPaint, t * 3));
  placeLoose(a, root.matrix);
  root.matrix.decompose(root.position, root.quaternion, hull.scale);
  root.add(hull);
  return { root, cells: [-0.75, -0.25, 0.25, 0.75].map((share, i) => {
    const seed = new THREE.Vector3().setComponent(long, share * a.litter.half[long]);
    seed.y += (i % 2 ? 1 : -1) * 2;
    return { seed, center: seed };
  }) };
}

/**
 * The litter of `sim`'s plan, made in steps, under `sky` (a createRogueSky) and lit along the unit way `sun`: `object` for the
 * scene, `bake(renderer)` its shadows, `put(what, pos)` where a plate one of the gangs carries (the sim's rock) or the `RING` under
 * tow is drawn now, or the crane's `HOOK`, `update(camera, quality)` each frame, `dispose()`.
 */
export function* buildRogueLitter(sim, sky, sun) {
  yield* litterShapes();
  const { ships, far, work } = sim.plan.litter, lamps = lampLight(work.lamps), moved = new Map(), stood = new Map(Object.keys(LITTER).map((name) => [name, []]));
  /** One of `name` stands at `matrix`; `rock`: moved with this, and gone once it is not alive; `sky`: too far off to throw a shadow here. */
  const stand = (name, matrix, tint, { rock = null, sky: isFar = false, moves = rock } = {}) => {
    const ball = shapeOf(name).boundingSphere.clone().applyMatrix4(matrix), list = stood.get(name);
    list.push({ matrix, tint: [..._c.set(tint).toArray(), (list.length * 0.381966 + 0.13) % 1], ball, rock, was: rock?.pos.clone(), isFar, moves, off: 0 });
    if (moves) moved.set(moves, list.at(-1));
  };
  const at = ({ pos, turn, size }) => new THREE.Matrix4().compose(_p.fromArray(pos), _q.fromArray(turn), _s.setScalar(size));
  for (const { pieces, tint } of ships) for (const p of pieces) stand(p.name, at(p), tint);
  const steel = ships.find((s) => s.kind === 'wreck').tint;
  stand('crane', at(work.crane), DEFENCE_PAINTS.rogue.accent);
  stand('hook', at({ pos: work.crane.pos, turn: work.crane.turn, size: 1 }), steel, { moves: HOOK });
  stand(RING.name, at({ pos: work.tow.from, turn: work.tow.turn, size: RING.size }), ships[work.cutters[0].ship].tint, { moves: RING });
  for (const f of far) stand(f.name, at(f), f.tint, { sky: true });
  for (const a of sim.asteroids) if (a.litter) stand(a.litter.kind, placeLoose(a, new THREE.Matrix4()), a.litter.tint, { rock: a });

  const map = createSunMap(ships.flatMap((s) => s.pieces.flatMap((p) => p.spheres.map(({ pos, radius }) => ({ center: pos, half: [radius, radius, radius] })))), sun, SHADOWS);
  const uFine = { value: 1 }, material = roguePaint(LIGHT, { ...map.uniforms, ...lamps.uniforms, uSky: { value: sky.texture }, uSunWay: { value: sun }, uFine });
  const stands = yield* standKinds(stood, LITTER, material, 'rogue litter'), gone = (o) => o.rock?.alive === false && !o.rock.carried;
  return {
    object: stands.object,
    /** The great pieces' shadows, what is loose may be gone the next moment, and throws none. */
    bake(renderer) { map.draw(renderer, stands.casts((o) => !o.moves && !o.isFar)); },
    put(what, pos) {
      const o = moved.get(what);
      o.matrix.setPosition(what.litter ? _p.fromArray(LOOSE[what.litter.kind].mid).multiplyScalar(-what.litter.size).applyQuaternion(_q.fromArray(what.litter.turn)).add(pos) : pos);
      o.ball.copy(shapeOf(what.litter?.kind ?? (what === HOOK ? 'hook' : RING.name)).boundingSphere).applyMatrix4(o.matrix);
    },
    /** What is in sight, the nearest first, so that what they hide is not painted. */
    update(camera, quality) {
      uFine.value = quality === 'low' ? 0 : 1;
      for (const { list } of stands.kinds) for (const o of list) if (o.rock && !o.rock.carried && !o.was.equals(o.rock.pos)) { // dragged off
        o.was.copy(o.rock.pos);
        o.ball.copy(shapeOf(o.rock.litter.kind).boundingSphere).applyMatrix4(placeLoose(o.rock, o.matrix));
      }
      stands.update(camera, gone);
    },
    dispose() {
      map.dispose();
      lamps.dispose();
      stands.dispose();
    },
  };
}
