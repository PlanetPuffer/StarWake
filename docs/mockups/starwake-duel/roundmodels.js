// What stands in the rounds of the end of the road (roundscenes.js) and nowhere else in the duel: you made real in violet,
// and the window a closed constellation becomes, with a beaten boss behind it. Rough: for the film alone.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { MAELSTROM } from '../../../src/gen/warships/maelstrom.js';
import { ORGAN } from '../../../src/gen/warships/organ.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { createWarship } from '../../../src/render/warship.js';

// The window: a round hole `uWinR` wide, facing `uWinN`. What is behind it is drawn only where the eye looks through it.
let hole = null; // (its mesh: the stage does not stand at the world's middle)
const WIN = { uWinC: { value: new THREE.Vector3() }, uWinN: { value: new THREE.Vector3(0, 0, 1) }, uWinR: { value: 1 }, uWinEye: { value: new THREE.Vector3() }, uWinBack: { value: new THREE.Matrix4() }, uWinView: { value: new THREE.Vector4() } };
const CLIP = `uniform vec3 uWinC, uWinN, uWinEye; uniform float uWinR; uniform mat4 uWinBack; uniform vec4 uWinView;
  void winClip() { vec4 far = uWinBack * vec4((gl_FragCoord.xy - uWinView.xy) / uWinView.zw * 2.0 - 1.0, 1.0, 1.0); vec3 d = far.xyz / far.w - uWinEye; float s = dot(uWinC - uWinEye, uWinN) / dot(d, uWinN); if (s < 0.0 || length(uWinEye + d * s - uWinC) > uWinR) discard; }\n`;
/** `object` seen only through the window. */
function through(object) {
  object.traverse((m) => {
    if (!m.isMesh) return; const material = m.material, was = material.onBeforeCompile, drawn = m.onBeforeRender, key = material.customProgramCacheKey.bind(material); m.frustumCulled = false; m.castShadow = false;
    material.onBeforeCompile = (shader, renderer) => { was?.call(material, shader, renderer); Object.assign(shader.uniforms, WIN); shader.fragmentShader = CLIP + shader.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, 'void main() { winClip();'); };
    material.customProgramCacheKey = () => `${key()} window`; material.needsUpdate = true;
    m.onBeforeRender = (renderer, scene, camera, ...rest) => { drawn.call(m, renderer, scene, camera, ...rest); renderer.getCurrentViewport(WIN.uWinView.value); hole.getWorldPosition(WIN.uWinC.value); WIN.uWinEye.value.setFromMatrixPosition(camera.matrixWorld); WIN.uWinBack.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); };
  });
  return object;
}
const behind = (name, make, pose) => ({ name, origin: true, unit: 1, pieces: { all: { object: () => { const g = new THREE.Group(), it = make(); g.add(through(it.object), ...(it.more ?? []).map(through)); g.userData.it = it; return g; } } }, pose(state, { all }) { pose?.(state, all.children[0].userData.it); } });

/** What is seen through the window: another sky, `hex`, with a cloud in it. State: `c`, `r`, `hex`, `turn` about the upright. */
const WINDOW = {
  name: 'window', origin: true, unit: 1,
  pieces: { all: { object() {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { hex: { value: new THREE.Color() }, k: { value: 1 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${NOISE_GLSL} uniform vec3 hex; uniform float k; varying vec2 vP; void main() { float r = length(vP), cloud = 0.5 + 0.7 * fbm(vec3(vP * 2.2, 3.0), 4), edge = pow(r, 6.0); gl_FragColor = vec4(hex * (0.1 + 0.62 * max(cloud, 0.0) * (1.0 - 0.6 * r) + 0.9 * edge) * k, 1.0); gl_FragDepth = 0.999999; }` }));
    m.frustumCulled = false; m.renderOrder = -0.4; hole = m; return m; // (over the dark, under all else; as far off as can be, so that the boss stands before it)
  } } },
  pose({ c = [0, 0, 0], r = 1, hex = 0x803020, k = 1, turn = 0 }, { all }) { const m = all.children[0]; m.position.fromArray(c); m.rotation.y = turn; WIN.uWinN.value.set(Math.sin(turn), 0, Math.cos(turn)); m.scale.setScalar(Math.max(r, 0.01)); m.material.uniforms.hex.value.set(hex); m.material.uniforms.k.value = k; WIN.uWinR.value = r; },
};
const VIOLET = { body: 0x9468d8, accent: 0xe0c4ff, patch: 0x321560, glow: 0xe0a0ff, dark: 0x150826, rim: 0xd070ff };
export const MODELS = [
  { name: 'you made real', origin: true, unit: 1, pieces: { all: { object: () => buildShipMesh(planShip(createRng(3), 'wayfarer', null, null), { ...wornPalette(createRng(3), 'compact'), ...VIOLET }) } }, pose() {} },
  WINDOW,
  behind('the organ', () => createWarship(ORGAN), ({ heat = 0 }, it) => { for (const f of Object.values(it.fittings)) f.heat = heat; it.pose(); }),
  behind('the maelstrom', () => ({ ...createWarship(MAELSTROM), more: [new THREE.Mesh(new THREE.SphereGeometry(25, 40, 28).translate(0, 0, -59), new THREE.ShaderMaterial({
    toneMapped: false, vertexShader: 'varying vec3 vN, vE; void main() { vec4 e = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-e.xyz); gl_Position = projectionMatrix * e; }',
    fragmentShader: 'varying vec3 vN, vE; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(vec3(0.03, 0.01, 0.07) + vec3(0.95, 0.55, 1.7) * pow(f, 2.2), 1.0); }' }))] }), ({ open = 0 }, it) => { for (let i = 1; i < 4; i++) it.fittings[`arm-${i}`].open = open; it.pose(); }),
];
