// The Organ's sound, drawn: a blast is a thin, pale, see-through cap, bulging the way it flies, that bends what is
// behind it. It is laid over the finished frame, hidden where something that stands is nearer.
import * as THREE from 'three';

const VERT = 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// vAt.x from the middle (0) to the rim (1), vAt.y round it.
const FRAG = `uniform sampler2D screen; uniform vec2 size; uniform float strength; varying vec2 vAt;
void main() {
  float r = vAt.x, a = vAt.y * 6.28318;
  float rim = exp(-pow((r - 0.955) / 0.028, 2.0));
  float ripple = exp(-pow((r - 0.70) / 0.022, 2.0)) * 0.42 + exp(-pow((r - 0.44) / 0.02, 2.0)) * 0.26;
  float fill = 0.035 + 0.11 * r * r * r;
  vec2 uv = gl_FragCoord.xy / size;
  vec3 behind = texture2D(screen, uv + vec2(cos(a), sin(a)) * sin(r * 17.0) * 11.0 * r / size).rgb;
  float mixIn = clamp((rim * 0.8 + ripple + fill) * strength, 0.0, 0.9);
  gl_FragColor = vec4(mix(behind, vec3(0.80, 0.92, 0.95), mixIn), 1.0);
}`;

/** The cap of a blast: its middle at `at`, flying along `dir`, `r` across to the rim, its rim trailing. */
function cap(at, dir, r) {
  const d = new THREE.Vector3(...dir).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u);
  const RINGS = 20, ROUND = 64, pos = [], uv = [], index = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= ROUND; j++) {
    const k = i / RINGS, a = (j / ROUND) * Math.PI * 2;
    const p = new THREE.Vector3(...at).addScaledVector(u, Math.cos(a) * r * k).addScaledVector(v, Math.sin(a) * r * k).addScaledVector(d, -r * 0.45 * k * k);
    pos.push(p.x, p.y, p.z);
    uv.push(k, j / ROUND);
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < ROUND; j++) { const a = i * (ROUND + 1) + j, b = a + ROUND + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

let kept = null;
/** What the overlay draws with, made once for the frame's size. */
function overlay(canvas) {
  if (kept?.width === canvas.width && kept.height === canvas.height) return kept;
  const held = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
  const screen = new THREE.CanvasTexture(held);
  screen.minFilter = screen.magFilter = THREE.LinearFilter;
  screen.generateMipmaps = false;
  const target = new THREE.WebGLRenderTarget(canvas.width, canvas.height, { samples: 4 });
  const quad = (map) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); }' }));
  return (kept = { width: canvas.width, height: canvas.height, held, screen, target, under: quad(screen), over: quad(target.texture), flat: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) });
}

/** Lay `list` ([{ at, dir, r, strength }], in stage places, the stage turned by `turn`) over the frame as it stands. */
export function blasts(list, turn) {
  if (!list.length) return;
  const { renderer, camera, scene } = starwake.gfx, canvas = renderer.domElement, o = overlay(canvas);
  o.held.getContext('2d').drawImage(canvas, 0, 0);
  o.screen.needsUpdate = true;
  const clear = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(o.target);
  renderer.clear();
  renderer.render(o.under, o.flat);
  // What stands, into the depth only.
  const standing = scene.children.filter((c) => c.userData.stood && c.visible), was = [];
  for (const s of standing) s.traverse((m) => {
    if (!m.isMesh && !m.isSprite && !m.isPoints) return;
    was.push([m, m.visible, m.material.colorWrite]);
    m.material.colorWrite = false;
    if (m.material.transparent) m.visible = false;
  });
  for (const s of standing) renderer.render(s, camera);
  for (const [m, visible, write] of was.reverse()) { m.visible = visible; m.material.colorWrite = write; }
  const group = new THREE.Scene();
  group.quaternion.copy(turn);
  for (const { at, dir, r, strength = 1 } of list) {
    const mesh = new THREE.Mesh(cap(at, dir, r), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { screen: { value: o.screen }, size: { value: new THREE.Vector2(canvas.width, canvas.height) }, strength: { value: strength } } }));
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  renderer.render(group, camera);
  for (const m of group.children) { m.geometry.dispose(); m.material.dispose(); }
  renderer.setRenderTarget(null);
  renderer.render(o.over, o.flat);
  renderer.autoClear = clear;
}

/** The wake of a boost: a thin pale streak from `a` to `b`, stage places, the stage turned by `turn`. */
export function wake(a, b, turn, wide = 0.7) {
  const from = new THREE.Vector3(...a).applyQuaternion(turn), to = new THREE.Vector3(...b).applyQuaternion(turn), d = to.clone().sub(from);
  const group = new THREE.Group();
  for (const [off, w, bright] of [[0, wide, 0.5], [1.7, wide * 0.45, 0.3], [-1.7, wide * 0.45, 0.3]]) {
    const geo = new THREE.CylinderGeometry(w, w * 0.05, d.length(), 5);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: bright, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    mesh.position.copy(from).addScaledVector(d, 0.5).add(new THREE.Vector3(0, off, 0));
    group.add(mesh);
  }
  starwake.gfx.scene.add(group);
  return group;
}
