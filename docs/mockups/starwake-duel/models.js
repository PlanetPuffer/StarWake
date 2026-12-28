// What stands in the duel's scenes: the Starwake with any of its guns on, ships and beaten bosses of light, the inside of
// the jump and the dark at the end of the road. Rough: for the film alone (docs/superpowers/specs/2026-12-27-starwake-boss-design.md).
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { starwakePalette, wornPalette } from '../../../src/gen/palettes.js';
import { arm } from '../../../src/gen/shipkit/arsenal.js';
import { DRAW } from '../../../src/gen/shipkit/ships.js';
import { ROLE_RADIUS, planShip } from '../../../src/gen/shipplan.js';
import { DEVILFISH } from '../../../src/gen/warships/devilfish.js';
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { hardware, specOf } from '../../../src/render/kitbuild.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { createWarship } from '../../../src/render/warship.js';

const item = (id) => ({ id, level: 5 });
const fit = (gun, second) => ({ primary: item(gun), secondarySlots: 2, secondaries: [item(second), item(second)], shield: item('standard') });
/** The Starwake in no side's paint, `gun` and `second` on its mounts. */
const armed = (gun, second) => {
  const spec = specOf(planShip(createRng(3), 'starwake', null, fit(gun, second)));
  return { name: `starwake ${gun}`, palette: starwakePalette(null), radius: ROLE_RADIUS.starwake[0], flame: 1.8, draw(k) { const made = DRAW.starwake(k, { turrets: spec.turrets, mounts: spec.mounts }); arm(k, made, spec); hardware(k, made, spec, (slot, draw) => draw()); } };
};
/** The pairs it changes through in the film. */
export const PAIRS = [['rail', 'seeker'], ['scatter', 'mines'], ['massdriver', 'swarm'], ['beamcarbine', 'flak'], ['needlegun', 'lance']];

/** Light in the shape of a thing: bright where it turns from you, so its edges draw it, and its near side hides its far one. `through`: seen through what is before it, all of it at once. */
const shine = (hex, through) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: !through, depthTest: !through, blending: through ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false, uniforms: { hex: { value: new THREE.Color(hex) }, k: { value: 1 }, base: { value: through ? 0.05 : 0.16 } },
  vertexShader: `varying vec3 vN, vE; void main() { vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    vec4 e = modelViewMatrix * p; vN = normalize(normalMatrix * n); vE = normalize(-e.xyz); gl_Position = projectionMatrix * e; }`,
  fragmentShader: 'uniform vec3 hex; uniform float k, base; varying vec3 vN, vE; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(hex * max(k, 1.0) * (base + 0.95 * f * f), min(1.0, 0.8 * k)); }' });
/** `make()`'s shape in light, `k` its state's brightness. */
const ofLight = (name, make, hex, { unit = 1, through = false } = {}) => ({
  name, origin: true, unit, pieces: { all: { object() { const look = shine(hex, through), o = make(); o.traverse((m) => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map(() => look) : look; m.onBeforeRender = () => {}; if (through) m.renderOrder = 5; } if (m.isLight || m.isSprite) m.visible = false; }); o.userData.look = look; return o; } } },
  pose({ k = 1 }, { all }) { all.children[0].userData.look.uniforms.k.value = k; },
});
const mesh = (id, palette, worn) => buildShipMesh(planShip(createRng(3), id, null, worn), palette);

const SIZE = 5; // the jump's tunnel as the game draws it, this much larger: ships fight in it
export const ROAD = { radius: 30 * SIZE, long: 600 * SIZE, behind: 60 * SIZE };
/** The jump's tunnel in the world, down -z: the game's own streaks, and up to three rents in its wall (`holes`: [angle, z, half its length, how far open]), what is outside seen through them. `mouth`: its far end is open. */
const TUNNEL = {
  name: 'tunnel', origin: true, unit: 1,
  pieces: { all: { object() {
    const g = new THREE.Group(), tube = new THREE.CylinderGeometry(ROAD.radius, ROAD.radius, ROAD.long, 96, 24, true).rotateX(Math.PI / 2).translate(0, 0, ROAD.behind - ROAD.long / 2), uniforms = { uTravel: { value: 0 }, uShine: { value: 1 }, uGrey: { value: 0 }, uHoles: { value: [0, 1, 2].map(() => new THREE.Vector4()) } };
    const walls = new THREE.Mesh(tube, new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, uniforms,
      vertexShader: 'varying vec2 vUv; varying vec3 vAt; void main() { vUv = vec2(uv.x, 1.0 - uv.y); vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${NOISE_GLSL} uniform float uTravel, uShine, uGrey; uniform vec4 uHoles[3]; varying vec2 vUv; varying vec3 vAt;
        float h1(float n) { return fract(sin(n) * 43758.5453); }
        void main() {
          float lane = floor(vUv.x * 72.0), h = h1(lane), k = h1(lane + 17.0), t = fract(vUv.y * (2.0 + 4.0 * h) + uTravel * (0.5 + 0.9 * k) + 10.0 * h);
          float streak = smoothstep(0.0, 0.03, t) * pow(1.0 - t, 6.0), across = pow(1.0 - abs(fract(vUv.x * 72.0) - 0.5) * 2.0, 2.0), depth = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          vec3 color = mix(vec3(0.75, 0.9, 1.0), vec3(0.55, 0.3, 1.0), h1(lane + 41.0));
          float haze = 0.05 + 0.03 * sin(vUv.x * 18.85 + uTravel * 0.7 + vUv.y * 9.0);
          vec3 c = color * (streak * across * 1.3 + haze) * depth * uShine * (1.0 - uGrey * step(h1(lane + 5.0), uGrey));
          for (int i = 0; i < 3; i++) { vec4 q = uHoles[i]; if (q.w <= 0.0) continue; // a rent: a long lens with torn edges
            float a = atan(vAt.y, vAt.x) - q.x; a = atan(sin(a), cos(a)) * ${ROAD.radius.toFixed(1)}; float run = (vAt.z - q.y) / q.z; if (abs(run) > 1.6) continue;
            float jag = fbm(vec3(vAt.z * 0.03, sign(a) * 4.0, q.x * 9.0), 3) + 0.5 * fbm(vec3(vAt.z * 0.11, sign(a) * 9.0, q.x), 2), e = q.w * q.z * 0.42 * pow(max(0.0, 1.0 - run * run), 0.8) * (1.0 + jag * 0.8) - abs(a);
            if (e > 0.0) discard;
            c += vec3(0.7, 1.05, 1.3) * (exp(e * 0.35) * 1.6 + exp(e * 0.05) * 0.28) * exp(-max(0.0, abs(run) - 1.0) * 6.0) * q.w; }
          gl_FragColor = vec4(c + vec3(0.004, 0.006, 0.016), 1.0); }` }));
    const end = new THREE.Mesh(new THREE.CircleGeometry(ROAD.radius * 1.02, 48).translate(0, 0, ROAD.behind - ROAD.long + 2), new THREE.MeshBasicMaterial({ color: 0x010106, toneMapped: false, fog: false }));
    walls.frustumCulled = end.frustumCulled = false; g.add(walls, end); g.userData.uniforms = uniforms;
    return g;
  } } },
  pose({ travel = 0, shine: s = 1, grey = 0, holes = [], mouth = false }, { all }) { const u = all.children[0].userData.uniforms; all.children[0].children[1].visible = !mouth; u.uTravel.value = travel; u.uShine.value = s; u.uGrey.value = grey; u.uHoles.value.forEach((q, i) => (holes[i] ? q.set(...holes[i]) : q.set(0, 0, 1, 0))); },
};
/** Past the last beacon: nearly black, a few far stars, one cold smear of what is left of the road's light behind. */
const DARK = {
  name: 'dark', origin: true, unit: 1,
  pieces: { all: { object() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${NOISE_GLSL} varying vec3 vD; float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main() { vec3 d = normalize(vD), g = d * 90.0, i = floor(g), f = fract(g) - 0.5; float s = h3(i), star = step(0.988, s) * exp(-dot(f, f) * 90.0) * (0.25 + 0.75 * h3(i + 3.0));
          float cloud = max(0.0, fbm(d * 2.2 + 4.0, 4)), road = exp(-pow(d.y * 5.0 + 0.4 * d.x, 2.0)) * smoothstep(0.1, 1.0, d.z);
          gl_FragColor = vec4(vec3(0.006, 0.007, 0.016) + vec3(0.03, 0.02, 0.055) * cloud + vec3(0.02, 0.05, 0.07) * road + vec3(0.7, 0.8, 1.0) * star, 1.0); }` }));
    m.frustumCulled = false; m.renderOrder = -0.5; // over the sky, under all that burns
    m.userData.dark = true; return m;
  } } },
  /** The sky's star and planet put out: there are none here (every scene after these is dark too). */
  pose({ on }) { if (on) globalThis.starwake?.gfx.scene.traverse((o) => { if ((o.isSprite && o.parent?.children.length <= 3 && o.scale.x > 300) || (o.isMesh && !o.userData.dark && /Sphere|Icosahedron/.test(o.geometry.type) && o.getWorldPosition(new THREE.Vector3()).length() > 0 && (o.geometry.parameters?.radius ?? 0) * o.getWorldScale(new THREE.Vector3()).x > 60)) o.visible = false; }); },
};
export const GOLD = 0xffc070, STOLEN = 0xb45cff;
export const MODELS = [
  ...PAIRS.map(([a, b]) => armed(a, b)),
  ofLight('starwake of light', () => mesh('starwake', starwakePalette(null), fit('rail', 'seeker')), 0xffe6c4),
  ofLight('you of light', () => mesh('wayfarer', wornPalette(createRng(3), 'compact'), null), STOLEN),
  ofLight('dreadnought of light', () => createWarship(DREADNOUGHTS[3]).object, 0xff8a50, { through: true }),
  ofLight('devilfish of light', () => createWarship(DEVILFISH).object, 0xc070ff, { through: true }),
  TUNNEL, DARK,
];
