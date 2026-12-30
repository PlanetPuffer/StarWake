// The rogues' space drawn (its layout: gen/roguespace.js; its shapes: gen/shipkit/litter.js): the ships come apart, the
// whole hulks far off, and what drifts loose at the cuts, gone as it breaks. Every kind of piece is one instanced draw, the
// same from any distance, so that nothing comes in as you near it (`gpuframe --nearing` looks for that). One paint for them
// all, lit here and by nothing of the scene's: by the sun, whose shadows are a depth picture drawn once, for the great
// pieces hold still, and by the world below. A light of the scene's that casts would have every ship's program compiled again.
import * as THREE from 'three';
import { LITTER } from '../gen/shipkit/litter.js';
import { LOOSE } from '../gen/roguesolids.js';
import { RING } from '../gen/roguework.js';
import { DEFENCE_PAINTS } from '../gen/palettes.js';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { createSunMap } from './deadshiplight.js';
import { panelMap } from './kitship.js';
import { LAMPS_GLSL, lampLight } from './roguelamps.js';
import { HELD_GLSL, VOLUME_GLSL, uNoise } from './roguenoise.js';

/** The sun's depth picture, in texels: about 1.3 units each over the whole of the litter. */
const SHADOWS = Object.freeze([2048, 2048]);

/** What `put` moves that is no rock of the sim's: the magnet on the crane's hook. */
export const HOOK = Object.freeze({});

const KIND = { plain: 0, own: 1, patch: 2, hull: 4 }; // what `aPaint.w` says: its ship's paint, a patch near it, and (added) a hull's skin, another paint under its waterline

const vertexShader = /* glsl */ `
attribute vec4 aPaint, aTint;
attribute vec2 aFit;
uniform mat4 uSunMatrix;
varying vec3 vPaint, vOwn, vWay, vAt, vFace, vSunAt;
varying vec4 vFin; // whether it is worn paint, whether a hull's skin, the grain, the waterline
varying float vSeed;
void main() {
  float hull = step(${(KIND.hull - 0.5).toFixed(1)}, aPaint.w), kind = aPaint.w - ${KIND.hull.toFixed(1)} * hull;
  vPaint = kind > 1.5 ? mix(aPaint.rgb, aTint.rgb, 0.62) : kind > 0.5 ? aTint.rgb : aPaint.rgb;
  vFin = vec4(step(0.5, kind), hull, aFit);
  vSeed = aTint.w;
  vOwn = position;
  vWay = normal;
  vec4 at = instanceMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  vFace = normalize(mat3(instanceMatrix) * normal);
  vSunAt = (uSunMatrix * vec4(vAt + vFace * 1.6, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
const fragmentShader = /* glsl */ `
precision highp sampler2DShadow;
varying vec3 vPaint, vOwn, vWay, vAt, vFace, vSunAt;
varying vec4 vFin;
varying float vSeed;
uniform sampler2D uPanels;
uniform sampler2DShadow uSunMap;
uniform samplerCube uSky;
uniform vec2 uSunTexel;
uniform vec3 uSunWay;
uniform float uFine;
${VOLUME_GLSL}
${HELD_GLSL}
${LAMPS_GLSL}
const vec3 SUN = vec3(1.4, 1.37, 1.34), OVER = vec3(0.24, 0.24, 0.28), UNDER = vec3(0.36, 0.45, 0.57); // the sun, the sky above and the bright world below
vec3 keel(float h) { return h < 0.6 ? vec3(0.42, 0.075, 0.06) : h < 0.8 ? vec3(0.04, 0.27, 0.23) : vec3(0.05, 0.09, 0.2); }
void main() {
  vec3 own = vOwn + vSeed * 370.0, face = normalize(vFace) * (gl_FrontFacing ? 1.0 : -1.0), w = abs(vWay), g = own / vFin.z, dx = dFdx(g), dy = dFdy(g);
  bool x = w.x > w.y && w.x > w.z, y = !x && w.y > w.z;
  float panel = textureGrad(uPanels, x ? g.zy : y ? g.zx : g.xy, x ? dx.zy : y ? dx.zx : dx.xy, x ? dy.zy : y ? dy.zx : dy.xy).g;
  float away = distance(vAt, cameraPosition), close = uFine * smoothstep(1000.0, 650.0, away), big = fbm(g * 2.2), fine = 0.47, run = 0.5;
  if (close > 0.0) { // too small to see from far off
    fine = mix(fine, fbmAt(own * 0.9, max(0.0, log2(away / 90.0))), close);
    run = mix(run, n3(vec3(own.x * 0.5, vAt.y * 0.035, own.z * 0.5)), close);
  }
  run *= 1.0 - 0.7 * abs(face.y);
  vec3 paint = vPaint;
  if (vFin.y > 0.5 && vFin.x > 0.5) paint = vOwn.y < vFin.w ? keel(fract(vSeed * 71.3)) : vOwn.y < vFin.w * 0.68 ? vec3(0.76) : paint;
  paint = mix(paint, vec3(dot(paint, vec3(0.34)) + 0.12), mix(0.4, 1.0, vFin.x) * (0.1 + 0.32 * smoothstep(0.35, 0.65, big))); // faded by the sun
  paint *= mix(1.0, panel, 0.7) * (0.86 + 0.26 * big);
  float rust = smoothstep(0.58, 0.76, big * 0.66 + run * 0.24 + fine * 0.2 + (1.0 - panel) * 0.3);
  paint = mix(paint, mix(vec3(0.16, 0.075, 0.05), vec3(0.36, 0.17, 0.11), fine * 1.2), rust * 0.62);
  paint *= mix(1.0, 0.72, smoothstep(0.6, 0.85, run) * (1.0 - abs(face.y)));
  float sunny = max(0.0, dot(face, uSunWay));
  if (uFine > 0.5 && sunny > 0.0) sunny *= 0.25 * (texture(uSunMap, vSunAt + vec3(vec2(-0.4, -0.9) * uSunTexel, 0.0)) + texture(uSunMap, vSunAt + vec3(vec2(0.9, -0.4) * uSunTexel, 0.0))
    + texture(uSunMap, vSunAt + vec3(vec2(0.4, 0.9) * uSunTexel, 0.0)) + texture(uSunMap, vSunAt + vec3(vec2(-0.9, 0.4) * uSunTexel, 0.0)));
  vec3 lit = paint * (SUN * sunny + mix(UNDER, OVER, 0.5 + 0.5 * face.y));
  if (uFine > 0.5) lit += paint * lamplight(vAt, face);
  lit = mix(lit, textureLod(uSky, vAt - cameraPosition, 6.0).rgb, 1.0 - exp(-away / 7000.0));
  gl_FragColor = vec4(held(lit), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const shapes = new Map(); // by kind, cut once a page: every sector's are the same
/** What the kit drew of LITTER's `name`, in world units, as the paint above reads it. */
function* shapeOf({ draw, unit, paints, skin }) {
  const k = createKit(), color = new THREE.Color();
  draw(k);
  yield;
  const drawn = yield* k.finishSteps({ shade: false }), { slot, position, normal } = drawn.attributes, paint = new Float32Array(slot.count * 4);
  const by = SLOTS.map((name) => {
    const own = name === 'accent', patch = skin && name === 'patch';
    return [...color.set(paints[name] ?? 0xffffff).toArray(), (own ? KIND.own : patch ? KIND.patch : KIND.plain) + (skin && (own || patch) ? KIND.hull : 0)];
  });
  for (let i = 0; i < slot.count; i++) paint.set(by[slot.array[i]], i * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4));
  g.scale(unit, unit, unit);
  g.computeBoundingSphere();
  return g;
}
/** Every shape cut, in steps, if it is not yet. */
export function* litterShapes() {
  for (const [name, spec] of Object.entries(LITTER)) {
    if (shapes.has(name)) continue;
    shapes.set(name, yield* shapeOf(spec));
    yield;
  }
}

const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
/** Where loose thing `a` (a rock of the sim's) is drawn: its box's middle is not its drawing's. */
function placeLoose(a, out) {
  const { kind, turn, size } = a.litter;
  _q.fromArray(turn);
  return out.compose(_p.fromArray(LOOSE[kind].mid).multiplyScalar(-size).applyQuaternion(_q).add(a.pos), _q, _s.setScalar(size));
}

/** Loose thing `a` by itself as it broke, and the `cells` it comes apart in, along its length: for wreckage.js `burst`. */
export function brokenLitter(a) {
  const shape = shapes.get(a.litter.kind), { aPaint } = shape.attributes, root = new THREE.Group(), hull = new THREE.Mesh(shape);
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
    const ball = shapes.get(name).boundingSphere.clone().applyMatrix4(matrix), list = stood.get(name);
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
  const uFine = { value: 1 }, group = new THREE.Group(), kinds = [];
  group.name = 'rogue litter';
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, side: THREE.DoubleSide, uniforms: { ...map.uniforms, ...lamps.uniforms, uNoise, uPanels: { value: panelMap() }, uSky: { value: sky.texture }, uSunWay: { value: sun }, uFine } });
  for (const [name, list] of stood) {
    if (!list.length) continue;
    const g = new THREE.BufferGeometry(), { grain, line } = LITTER[name], fit = new Float32Array(list.length * 2);
    for (const [key, attribute] of Object.entries(shapes.get(name).attributes)) g.setAttribute(key, attribute);
    for (let i = 0; i < list.length; i++) fit.set([grain, line], i * 2);
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aFit', new THREE.InstancedBufferAttribute(fit, 2));
    const mesh = new THREE.InstancedMesh(g, material, list.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = `litter ${name}`;
    mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    group.add(mesh);
    kinds.push({ list, mesh });
    yield;
  }
  const put = (mesh, o) => {
    const i = mesh.count++;
    mesh.instanceMatrix.array.set(o.matrix.elements, i * 16);
    mesh.geometry.attributes.aTint.array.set(o.tint, i * 4);
  };
  const show = (mesh) => {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.geometry.attributes.aTint.needsUpdate = true;
  };
  const cone = new THREE.Frustum(), eye = new THREE.Matrix4(), nearer = (a, b) => a.off - b.off;
  return {
    object: group,
    /** The great pieces' shadows, what is loose may be gone the next moment, and throws none. */
    bake(renderer) {
      const casts = [];
      for (const { list, mesh } of kinds) {
        const cast = new THREE.InstancedMesh(mesh.geometry, material, list.length);
        cast.count = 0;
        for (const o of list) if (!o.moves && !o.isFar) cast.setMatrixAt(cast.count++, o.matrix);
        if (cast.count) casts.push(cast);
      }
      map.draw(renderer, casts);
    },
    put(what, pos) {
      const o = moved.get(what);
      o.matrix.setPosition(what.litter ? _p.fromArray(LOOSE[what.litter.kind].mid).multiplyScalar(-what.litter.size).applyQuaternion(_q.fromArray(what.litter.turn)).add(pos) : pos);
      o.ball.copy(shapes.get(what.litter?.kind ?? (what === HOOK ? 'hook' : RING.name)).boundingSphere).applyMatrix4(o.matrix);
    },
    /** What is in sight, the nearest first, so that what they hide is not painted. */
    update(camera, quality) {
      uFine.value = quality === 'low' ? 0 : 1;
      cone.setFromProjectionMatrix(eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { list, mesh } of kinds) {
        mesh.count = 0;
        for (const o of list) if (o.rock && !o.rock.carried && !o.was.equals(o.rock.pos)) { // dragged off
          o.was.copy(o.rock.pos);
          o.ball.copy(shapes.get(o.rock.litter.kind).boundingSphere).applyMatrix4(placeLoose(o.rock, o.matrix));
        }
        for (const o of list) o.off = o.ball.center.distanceTo(camera.position) - o.ball.radius;
        list.sort(nearer);
        for (const o of list) if ((o.rock?.alive !== false || o.rock.carried) && cone.intersectsSphere(o.ball)) put(mesh, o);
        show(mesh);
      }
    },
    dispose() {
      map.dispose();
      material.dispose();
      lamps.dispose();
      for (const mesh of group.children) { mesh.geometry.dispose(); mesh.dispose(); }
    },
  };
}
