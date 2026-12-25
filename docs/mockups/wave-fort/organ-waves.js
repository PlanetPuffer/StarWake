// The Organ's sound, drawn: a blast is a thin, pale, see-through front, bulging the way it flies, that bends what is
// behind it; behind it a few fading ripples and a faint shaken column back to the mouth that drove it. It leaves as wide
// as that mouth and is squeezed into the front. Only the front hurts. It is laid over the finished frame, hidden where
// something that stands is nearer.
import * as THREE from 'three';

// vAt.x from the middle (0) to the edge (1), vAt.y round it. A front, not a hoop: densest and bending most in the middle,
// faint bands running outward, one firm edge where it ends.
const FRAG = `uniform sampler2D screen; uniform vec2 size; uniform float strength; uniform float phase; varying vec2 vAt; varying float vSee;
void main() {
  float r = vAt.x, a = vAt.y * 6.28318;
  float fill = 0.42 - 0.17 * r * r;
  float bands = pow(0.5 + 0.5 * cos((r * 4.0 - phase) * 6.28318), 5.0) * 0.13;
  float edge = smoothstep(0.945, 0.965, r) * (1.0 - smoothstep(0.992, 1.0, r));
  vec2 at = gl_FragCoord.xy;
  vec2 shake = vec2(sin(at.y * 0.045 + r * 11.0 - phase * 6.28318), cos(at.x * 0.04 - r * 9.0 + phase * 6.28318)) * 8.0 * (1.0 - 0.75 * r);
  vec2 push = vec2(cos(a), sin(a)) * sin((r * 4.0 - phase) * 6.28318) * 7.0 * min(1.0, r * 3.0);
  vec3 behind = texture2D(screen, (at + shake + push) / size).rgb;
  // Thicker where it is seen slantwise, so it is the brightest thing in its train from the side as well.
  float mixIn = clamp((mix(fill + bands, 0.82, edge) + 0.5 * (1.0 - vSee)) * strength, 0.0, 0.92);
  gl_FragColor = vec4(mix(behind, vec3(0.74, 0.86, 0.90), mixIn), 1.0);
}`;

/** A blast's radius once it has come `d` from the horns: what hits. */
export const radiusAt = (d) => 8 + 0.04 * d;

const SQUEEZE = 60;                     // it is squeezed from the mouth's width to its own within this far
const RIPPLES = 5, GAP = 24;            // so many ripples behind the front, so far apart
/** How wide it is drawn `d` from a mouth `mouth` in radius, `size` of a great horn's blast. */
const drawnAt = (d, mouth, size) => {
  const k = THREE.MathUtils.smoothstep(Math.min(d, SQUEEZE), 0, SQUEEZE);
  return THREE.MathUtils.lerp(mouth, size * radiusAt(Math.max(d, SQUEEZE)), k);
};

const PALE = 'vec3(0.74, 0.86, 0.90)';
const LIT_VERT = `varying vec2 vAt; varying float vSee; varying float vFade; attribute float fade;
void main() {
  vAt = uv; vFade = fade;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vSee = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
// A ripple: a soft lens with no edge of its own, showing most where it is seen slantwise (so from the side).
const RIPPLE = `varying vec2 vAt; varying float vSee; varying float vFade;
void main() {
  float soft = 1.0 - smoothstep(0.45, 1.0, vAt.x);
  gl_FragColor = vec4(${PALE}, vFade * soft * (0.55 + 1.1 * (1.0 - vSee)));
}`;
// The column: thickest seen through its middle, nothing at its sides, pulses running out along it.
const COLUMN = `uniform float time; varying vec2 vAt; varying float vSee; varying float vFade;
void main() {
  float run = 0.9 + 0.1 * sin(vAt.x * 0.22 - time * 34.0);
  gl_FragColor = vec4(${PALE}, vFade * pow(vSee, 1.6) * run);
}`;

/** A frame about a blast's way `dir`: two unit vectors across it. */
const across = (dir) => { const d = new THREE.Vector3(...dir).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d).normalize(); return [d, u, d.clone().cross(u)]; };

/** A grid of `rows` by `round` quads, its corners from `at(i, j)` ([point, u, v, fade]), added to `into`. */
function grid(into, rows, round, at) {
  const first = into.pos.length / 3;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= round; j++) {
    const [p, u, v, fade] = at(i, j);
    into.pos.push(p.x, p.y, p.z);
    into.uv.push(u, v);
    into.fade.push(fade);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < round; j++) { const a = first + i * (round + 1) + j, b = a + round + 1; into.index.push(a, b, b + 1, a, b + 1, a + 1); }
}
const made = () => ({ pos: [], uv: [], fade: [], index: [] });
function built({ pos, uv, fade, index }) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('fade', new THREE.Float32BufferAttribute(fade, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** A cap: its middle at `mid`, flying along `dir`, `r` across to the rim, its rim trailing `deep` of that behind. */
function cap(into, mid, dir, r, rings, round, fade, deep) {
  const [d, u, v] = across(dir);
  grid(into, rings, round, (i, j) => {
    const k = i / rings, a = (j / round) * Math.PI * 2;
    return [mid.clone().addScaledVector(u, Math.cos(a) * r * k).addScaledVector(v, Math.sin(a) * r * k).addScaledVector(d, -r * deep * k * k), k, j / round, fade];
  });
}

/**
 * The three pieces of one blast (`from` its mouth, flying `dir`, `flown` so far): the front, its ripples (one mesh) and
 * the column back to the mouth (one mesh). `time` shakes them.
 */
function pieces({ from, dir, flown, size, mouth, strength, time }) {
  const [d, u, v] = across(dir), at = (x) => new THREE.Vector3(...from).addScaledVector(d, x);
  const front = made(), ripples = made(), column = made();
  cap(front, at(flown), dir, drawnAt(flown, mouth, size), 12, 48, 1, 0.45);
  for (let n = RIPPLES; n >= 1; n--) {
    const x = flown - n * GAP * Math.max(0.55, size);
    if (x < 4) continue;
    cap(ripples, at(x), dir, drawnAt(x, mouth, size) * (0.96 - 0.07 * n), 6, 32, strength * 0.42 * (1 - (n - 1) / 6), 0.95); // deeper than the front, so from the side each is a chevron
  }
  grid(column, 40, 24, (i, j) => {
    const x = (flown * i) / 40, a = (j / 24) * Math.PI * 2;
    const r = drawnAt(x, mouth, size) * 0.8 * (1 + 0.14 * Math.sin(x * 0.21 - time * 40 + a * 3));
    const fade = strength * (0.14 + 0.24 * Math.exp((x - flown) / 170));
    return [at(x).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r), x, j / 24, fade];
  });
  return { front: built(front), ripples: built(ripples), column: built(column) };
}

/** One blast's three draws, in the order to draw them (column, ripples, front); the front bends \`screen\`, the frame behind it, \`canvas\`'s size. */
export function blastMeshes(blast, screen, canvas) {
  const time = blast.flown / 150, { front, ripples, column } = pieces({ strength: 1, time, ...blast });
  const drawn = (geo, fragmentShader, side, uniforms = {}) => {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: LIT_VERT, fragmentShader, uniforms, side, transparent: true, depthWrite: false }));
    mesh.frustumCulled = false;
    return mesh;
  };
  return [
    drawn(column, COLUMN, THREE.FrontSide, { time: { value: time } }),
    drawn(ripples, RIPPLE, THREE.DoubleSide),
    drawn(front, FRAG, THREE.DoubleSide, { screen: { value: screen }, size: { value: new THREE.Vector2(canvas.width, canvas.height) }, strength: { value: blast.strength ?? 1 }, phase: { value: time * 3 } }),
  ];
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

/** Lay `list` ([{ from, dir, flown, size, mouth, strength }], in stage places, the stage turned by `turn`) over the frame as it stands. */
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
  for (const blast of list) for (const mesh of blastMeshes(blast, o.screen, canvas)) { mesh.renderOrder = group.children.length; group.add(mesh); }
  renderer.render(group, camera);
  for (const m of group.children) { m.geometry.dispose(); m.material.dispose(); }
  renderer.setRenderTarget(null);
  renderer.render(o.over, o.flat);
  renderer.autoClear = clear;
}
