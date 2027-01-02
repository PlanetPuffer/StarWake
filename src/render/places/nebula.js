// The nebula laid out by seed (gen/places/nebula.js) in the scene, in place of today's nebula sky and its banks: a great light beyond the lane,
// pillars of gas lit from behind over a sea of cloud (nebulagas.js), lightning in them, the lane's buoys, and the old lighthouse with its
// turning beam; where there is none, its beam from afar.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { makeNoise } from '../roguenoise.js';
import { PARS, builder, builtPaint, paintedSky } from './kit.js';
import { buildGas } from './nebulagas.js';

const TAU = Math.PI * 2, TURN = 0.13; // the beam's turn, radians a second
const STRIKE = 5.3, LASTS = 0.42; // seconds from one stroke of a pillar's lightning to its next, and how long it stands
const DEEP = { lake: 1, stair: 1 }; // the wide open stands, where the great light would lie on all alike: deeper colours, and clouds' shadows on their sea
const AGAINST = 3.2; // how bright the light along a far enemy's edge is
const FAR_LAMP = 3.2; // the far lighthouse by the near one's size, for its beam to be seen over the haze
/** How bright bolt `k` stands at `time`, 0 to 1: a stroke, and a second weaker one on its heels. */
export const strikeAt = (k, time) => { const t = (time + 1.6 + k * 2.9) % STRIKE; return t > LASTS ? 0 : t < 0.16 ? 1 - t * 2.5 : t < 0.2 ? 0.15 : 0.8 * (1 - (t - 0.2) / (LASTS - 0.2)); };

const SKY = /* glsl */ `
varying vec3 vDir; uniform vec3 uGlowWay, uSeaTint, uBodyTint, uEdgeTint;
${PARS}
void main() {
  vec3 d = normalize(vDir), q = d * 1.9 + 8.0;
  float f = fbm(q), g = fbm(q * 2.2 + f * 2.8), fine = fbm(q * 7.0 + g * 3.0), sun = dot(d, uGlowWay), gas = smoothstep(0.36, 0.64, f * 0.5 + g * 0.55);
  vec3 c = mix(vec3(0.006, 0.014, 0.035), uSeaTint * 0.3, gas * (0.3 + 1.3 * fine) * 0.75) + uBodyTint * 0.5 * smoothstep(0.45, 0.7, g) * fine;
  c += mix(uBodyTint, uEdgeTint, 0.5) * 0.55 * pow(max(sun, 0.0), 8.0) * (0.3 + 0.9 * smoothstep(0.35, 0.65, g * 0.6 + fine * 0.4)) + uEdgeTint * vec3(1.1, 1.15, 1.1) * 0.55 * pow(max(sun, 0.0), 34.0) * (0.55 + 0.9 * fine);
  c = mix(c, uSeaTint * 0.32 + vec3(0.02, 0.025, 0.04), smoothstep(0.05, -0.4, d.y) * 0.8);
  vec2 star = vec2(n3(floor(d * 300.0)), n3(floor(d * 300.0) + 50.0));
  c += vec3(0.85, 0.92, 1.0) * step(0.9972, star.x) * (0.4 + 2.0 * star.y * star.y) * smoothstep(0.45, 0.05, length(fract(d * 300.0) - 0.5)) * smoothstep(0.0, 0.2, d.y);
  gl_FragColor = vec4(held(c), 0.0);
}`;
const AIR = /* glsl */ `
vec3 hazed(vec3 c, vec3 at) { float far = length(at - cameraPosition); return mix(c, textureLod(uSky, normalize(at - cameraPosition), 4.0).rgb, 1.0 - exp(-far / 5600.0)); }
vec3 lightOn(vec3 paint, float sun, vec3 f) { return paint * (vec3(2.3, 1.2, 0.95) * sun + mix(vec3(0.14, 0.24, 0.36), vec3(0.3, 0.36, 0.6), f.y * 0.5 + 0.5)); }`;
const NO_SHADOW = 'float sunAt(vec3 at) { return 1.0; }';
// The beam: a strip along it, turned to the eye.
const RAY = /* glsl */ `
varying vec2 vOn; varying float vThin; uniform vec3 uLamp, uBeam; uniform float uLampSize;
void main() {
  float s = position.x * 4200.0 * uLampSize, wide = 9.0 * uLampSize + s * 0.05; vec3 p = uLamp + uBeam * s, look = p - cameraPosition, side = cross(uBeam, look);
  vOn = vec2(s / uLampSize, position.y * 4.5); vThin = length(side) / max(length(look), 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + side / max(length(side), 1e-3) * position.y * 4.5 * wide, 1.0);
}`;
const RAY_LIGHT = /* glsl */ `
varying vec2 vOn; varying float vThin;
void main() {
  float e = exp(-vOn.y * vOn.y * 1.6) + 0.16 * (exp(-abs(vOn.y) / 2.2) - 0.13);
  gl_FragColor = vec4(vec3(0.8, 0.95, 1.0) * 0.5 * max(e, 0.0) * min(0.6 * 30.0 / (21.0 + vOn.x * 0.05) / max(vThin, 0.3) + 0.14, 1.0) * exp(-vOn.x / 1500.0) * smoothstep(4200.0, 3000.0, vOn.x), 1.0);
}`;
// A bolt stands out of the gas it is in: it is drawn as if 350 nearer to you.
const BOLT = 'uniform float uOn; void main() { vec4 p = viewMatrix * vec4(position, 1.0), q = projectionMatrix * vec4(p.xyz * max(0.1, 1.0 - 350.0 / length(p.xyz)), 1.0); gl_Position = projectionMatrix * p; gl_Position.z = q.z / q.w * gl_Position.w; }';

/** The lighthouse: a tall thin tower, its lamp room at the top, and a ring of docks round its waist where the sim has them. Its lamp stands at the frame's middle. */
function lighthouse(b) {
  const white = 0xd9d4c8, red = 0xa8443a, steel = 0x7d8894, lamp = 0xffc070, foot = -560, mid = -370, R = 118, n = 20;
  const ring = (y, r, h, color) => b.drum([0, y, 0], r, h, color), on = (a, r, y = mid) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let i = 0; i < 13; i++) {
    ring(foot + 20 + i * 40, 21 - i * 0.8, 40, i % 4 === 1 ? red : white);
    ring(foot + 40 + i * 40, 22.6 - i * 0.8, 3, steel);
    for (let k = 0; k < 6; k++) if ((i * 5 + k * 3) % 4) b.box(on((k / 6) * TAU + i, 21.4 - i * 0.8, foot + 24 + i * 40), [2.6, 5, 2.6], lamp, 2.2);
  }
  ring(-34, 27, 5, steel); ring(-24, 15, 16, white); ring(20, 19, 5, steel);
  b.ball([0, 24, 0], 16, red, 0, 0.75).beam([0, 30, 0], [0, 74, 0], 1.2, steel).ball([0, 75, 0], 2.6, 0xff5a3c, 5).ball([0, 0, 0], 9, 0xffffff, 9);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; b.beam(on(a, 15, -18), on(a, 15, 18), 0.9, steel).beam(on(a, 26, -32), on(a, 26, -22), 0.6, steel); }
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU, c = ((k + 1) / n) * TAU;
    b.truss(on(a, R), on(c, R), 13, 3, steel); b.beam(on(a, R + 9), on(c, R + 9), 5, white, { square: true });
    if (k % 2) b.ball(on(a, R + 13), 2.2, lamp, 3.5);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.47;
    b.truss(on(a, 18), on(a, R), 9, 7, steel); b.beam(on(a, R), on(a, R + 62), 6, white, { square: true });
    b.ball(on(a, R + 62, mid + 6), 2.6, 0x86ffd0, 4).box(on(a, R + 34, mid + 7), [13, 8, 13], red);
  }
  ring(mid, 34, 30, white); ring(mid + 17, 30, 4, steel); ring(foot, 40, 22, steel); ring(foot - 30, 26, 40, white); ring(foot - 70, 9, 60, steel);
}

/** A stroke from `from` to `to` in `b`, with two branches. */
function stroke(b, r, from, to) {
  const a = new THREE.Vector3(...from), z = new THREE.Vector3(...to), long = a.distanceTo(z), n = 16, points = [a];
  const draw = (p, q, wide) => b.at(0, 0, 0).beam(p.toArray(), q.toArray(), wide, 0xffffff, { glow: 1 });
  for (let i = 1; i <= n; i++) {
    const q = a.clone().lerp(z, i / n);
    if (i < n) q.add(new THREE.Vector3(r.range(-1, 1), r.range(-0.4, 0.4), r.range(-0.6, 0.6)).multiplyScalar(long * 0.075));
    draw(points.at(-1), q, 4.5 * (1.2 - (0.6 * i) / n)); points.push(q);
  }
  for (const i of [5, 10]) { let p = points[i]; const way = r.range(-1, 1) < 0 ? -1 : 1; for (let k = 0; k < 4; k++) { const q = p.clone().add(new THREE.Vector3(way * r.range(0.02, 0.07), -r.range(0.02, 0.06), r.range(-0.02, 0.02)).multiplyScalar(long)); draw(p, q, 2.4 - k * 0.45); p = q; } }
}

/** The nebula `sim.plan.place` under `root`, drawn by `gfx`, made in steps; what it gives stands in for a backdrop (backdrop.js), with its `fog`, `update(camera, quality)` for each frame, and all in it that may be hidden (`far`). */
export function* buildNebulaPlace(sim, root, gfx) {
  const { place } = sim.plan, { lane, lighthouse: house, far, colours } = place, r = createRng(sim.seed).fork('places:nebula:look'), made = [];
  const keep = (o) => { made.push(o); return o; };
  yield* makeNoise();
  const tints = [colours.sea, colours.body, colours.edge].map((hex, i) => new THREE.Color(hex).multiplyScalar([1.25, 1.35, 1.1][i])), deep = DEEP[place.stand] ?? 0;
  tints[2].lerp(tints[1], deep * 0.65);
  const ahead = lane.ways[4] + r.range(0.15, 0.45) * (r.chance(0.5) ? 1 : -1), up = r.range(0.34, 0.5), glowWay = new THREE.Vector3(Math.sin(ahead) * Math.sqrt(1 - up * up), up, -Math.cos(ahead) * Math.sqrt(1 - up * up));
  const sky = keep(paintedSky(SKY, { uGlowWay: { value: glowWay }, uSeaTint: { value: tints[0] }, uBodyTint: { value: tints[1] }, uEdgeTint: { value: tints[2] } }));
  // New stars in the pillars, on the side toward the lane's start, each in the hollow it has blown.
  const young = place.pillars.filter(({ spine }) => spine[0][2] < 300).slice(0, 8).map(({ spine }) => {
    const [x, y, z, w] = spine[Math.round((spine.length - 1) * r.range(0.45, 0.8))], a = Math.atan2(-x, -z) + r.range(-0.9, 0.9), off = w * 0.84;
    return [x + Math.sin(a) * off, y + r.range(-60, 60), z + Math.cos(a) * off, r.range(0.7, 1.1)];
  });
  const size = house?.size ?? FAR_LAMP, lamp = new THREE.Vector3(...(house ? house.lamp : [Math.sin(far.toward) * far.away, far.up, -Math.cos(far.toward) * far.away])), beam = (house ?? far).beam, way = new THREE.Vector3();
  const bolts = [0, 1].map(() => new THREE.Vector4()), star = sim.plan.star, uniforms = { uStar: { value: new THREE.Vector4(...star.pos, star.radius) }, uStarTint: { value: new THREE.Color(star.color).lerp(tints[2], 0.5) }, uSky: { value: sky.texture }, uSunWay: { value: glowWay }, uTime: { value: 0 }, uLamp: { value: lamp }, uBeam: { value: way }, uLampSize: { value: size }, uBolts: { value: bolts } };
  const gas = keep(yield* buildGas(place, gfx, { tints, glowWay, young, uniforms, deep, held: colours.held }));

  const b = builder(), spot = new THREE.Matrix4();
  if (house) lighthouse(b.on(spot.makeScale(size, size, size).setPosition(lamp)));
  else b.at(...lamp).ball([0, 0, 0], 26, 0xffffff, 9);
  for (const { pos: [x, y, z], radius, side } of place.buoys) b.on(spot.makeScale(radius / 7, radius / 7, radius / 7).setPosition(x, y, z)).beam([0, -16, 0], [0, 3, 0], 1, 0x8a949c).box([0, -16, 0], [6, 4, 6], 0x8a949c).ball([0, 2, 0], 4.2, side < 0 ? 0xffb04a : 0x7dffc8, 7);
  for (const [x, y, z, k] of young) for (let i = 0; i < 3; i++) b.at(x, y, z).ball(i ? [r.range(-70, 70), r.range(-60, 60), r.range(-20, 60)] : [0, 0, 0], (i ? 3 : 7) * k, 0xffe6c4, i ? 3 : 5);
  const meshes = [b.mesh(keep(builtPaint(AIR, uniforms, [0.3, 0.32, 0.36], { shadow: NO_SHADOW })))];
  yield;
  const strokes = place.bolts.map(({ from, to }) => {
    const s = builder(), on = { value: 0 };
    stroke(s, r, from, to);
    const mesh = s.mesh(keep(new THREE.ShaderMaterial({ uniforms: { uOn: on }, vertexShader: BOLT, fragmentShader: 'uniform float uOn; void main() { gl_FragColor = vec4(vec3(1.5, 1.6, 2.6) * uOn, 1.0); }', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    meshes.push(mesh);
    return { mesh, on, mid: from.map((v, i) => (v + to[i]) / 2) };
  });
  const strip = new THREE.PlaneGeometry(1, 2, 24, 1).translate(0.5, 0, 0), ray = new THREE.Mesh(strip, keep(new THREE.ShaderMaterial({ uniforms, vertexShader: RAY, fragmentShader: RAY_LIGHT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
  meshes.push(ray);
  for (const m of meshes) m.frustumCulled = false;
  root.add(...meshes, gas.mesh);
  return {
    object: sky.mesh, bake: sky.bake, bend: new THREE.Vector4(), // (as a backdrop's; its few stars stay where they are)
    far: [gas.mesh, ...meshes].map((object) => ({ object })),
    fog: { color: tints[0].clone().multiplyScalar(0.3).lerp(tints[1], 0.12), density: 0.00022 }, // for the ships: they stand out at any fighting distance
    light: { way: glowWay, color: tints[2].clone().lerp(new THREE.Color(0xffffff), 0.45), sky: tints[1].clone().lerp(tints[2], 0.5), ground: tints[0] }, // what the gas gives of its own glow to all that flies in it (view.js)
    foes: { dark: 0, pale: 0, edge: colours.against ? new THREE.Color(colours.against).multiplyScalar(AGAINST) : null },
    update(camera, quality) {
      const a = beam.way + sim.time * TURN, flat = Math.sqrt(1 - beam.up * beam.up);
      way.set(Math.sin(a) * flat, beam.up, -Math.cos(a) * flat);
      strokes.forEach(({ mesh, on, mid }, k) => { on.value = strikeAt(k, sim.time); mesh.visible = gas.mesh.visible && on.value > 0; bolts[k].set(...mid, on.value); });
      if (gas.mesh.visible) gas.update(camera, quality);
    },
    dispose() {
      for (const o of made) o.dispose();
      for (const m of meshes) m.geometry.dispose();
    },
  };
}
