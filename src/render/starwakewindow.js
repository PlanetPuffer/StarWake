// The window at the end of the last duel (sim/starwakewindow.js), drawn: a wheel of stars whose arcs close to a rim, then a
// round hole with another sky in it and a boss you have beaten, and what that boss fires out of it. The hole is four things
// drawn in this order before all else that is see-through: the other sky over what is behind the hole; the boss and its
// light, each of whose pixels asks whether your eye looks through the hole there; and a glass over it, which carries the
// light of the boss's warning and whose depth hides all that flies behind the window from then on.
// The bosses are built ahead of the duel, a slice at a time (`windowShapes`), and stand ready, hidden.
import * as THREE from 'three';
import { DREADNOUGHTS } from '../gen/warships/dreadnought.js';
import { BALL, MAELSTROM, UNIT as MAEL_UNIT } from '../gen/warships/maelstrom.js';
import { ORGAN } from '../gen/warships/organ.js';
import { BULGE } from '../sim/organfront.js';
import { STARS, WORKS } from '../sim/starwakestars.js';
import { GUNS_LOW, LINES, SHELLS, SOUND, WINDOW, gunAt } from '../sim/starwakewindow.js';
import { NOISE_GLSL } from './glsl.js';
import { buildSlices, pending, want } from './kitbuild.js';
import { createWarship } from './warship.js';

const SLICE = 4; // ms of building a frame
const DESIGNS = Object.freeze({ organ: ORGAN, maelstrom: MAELSTROM, dreadnought: DREADNOUGHTS[3] });
/** The two `bosses` of a fight built a slice at a time, ahead of its view. */
export function* windowShapes(bosses) {
  for (const boss of bosses) want({ warship: DESIGNS[boss] }, true);
  for (; pending() > 0; yield) buildSlices(SLICE);
}

const turnOf = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
/**
 * How each stands in its window's frame (+Z to you): `at`, its size and turn; the other sky's two colours, the rim's, and that of the light of its warning, and, of one too dark to be known at a glance, how much of its own paint it gives (`fill`).
 * The Dreadnought's bow is to +X, and the whole of it mirrored by a half turn where the window has it to the other side.
 */
const STANDS = Object.freeze({
  organ: { at: [0, 0, -430], size: 1, turn: turnOf(0, Math.PI, 0), sky: [0x3a0d06, 0xc8421c], rim: 0xffb060, light: 0xffc070 },
  maelstrom: { at: [0, 0, -LINES.behind + BALL.z * MAEL_UNIT], size: 1, turn: turnOf(0, Math.PI, 0), sky: [0x0c0726, 0x5a3cc0], rim: 0xa884ff, light: 0x9a5cff },
  dreadnought: { at: [0, -10, -420], size: 0.95, turn: turnOf(0, -Math.PI / 2, 0), sky: [0x06222c, 0x2f8b9c], rim: 0x9fe8ff, light: 0xffb050, fill: 0.55 },
});

/** Which design `boss` is of, and how it is turned to face along +Z: for the road inside the jump, which remembers the same two (starwakeroadlights.js). */
export const bossDesign = (boss) => DESIGNS[boss], bossTurn = (boss) => STANDS[boss].turn;

// The hole, as every pixel drawn through it asks for it: its middle and its face in the eye's own space, how wide it is, and the picture's size as the eye sees it.
const HOLE = { uWinC: { value: new THREE.Vector3() }, uWinN: { value: new THREE.Vector3() }, uWinR: { value: 1 }, uWinView: { value: new THREE.Vector4() }, uWinTan: { value: new THREE.Vector2() } };
const THROUGH = `uniform vec3 uWinC, uWinN; uniform float uWinR; uniform vec4 uWinView; uniform vec2 uWinTan;
void throughHole() { vec3 d = vec3(((gl_FragCoord.xy - uWinView.xy) / uWinView.zw * 2.0 - 1.0) * uWinTan, -1.0); if (length(d * (dot(uWinC, uWinN) / dot(d, uWinN)) - uWinC) > uWinR) discard; }
void main() { throughHole();`;
/** The order they are drawn in: before everything else that is see-through. */
const ORDER = Object.freeze({ sky: -20, hull: -19, light: -18, glass: -17 });
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false };

/** All of `object` seen only through the hole: its solid parts first, then what is light. */
function behind(object) {
  object.traverse((m) => {
    if (!m.isMesh) return;
    const { material } = m, was = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material), light = material.transparent;
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      Object.assign(shader.uniforms, HOLE);
      shader.fragmentShader = shader.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, THROUGH);
    };
    material.customProgramCacheKey = () => `${key()} window`;
    if (!light) Object.assign(material, { transparent: true, blending: THREE.NoBlending }); // (drawn over the other sky, so after it)
    m.renderOrder = light ? ORDER.light : ORDER.hull;
    m.frustumCulled = false;
  });
  return object;
}

const BALL_LOOK = { // the Maelstrom's black ball: a violet rim round nothing
  toneMapped: false, fog: false, uniforms: { uHot: { value: 0 } },
  vertexShader: 'varying vec3 vN, vE; void main() { vec4 e = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-e.xyz); gl_Position = projectionMatrix * e; }',
  fragmentShader: 'uniform float uHot; varying vec3 vN, vE; void main() { float f = 1.0 - clamp(abs(dot(normalize(vN), normalize(vE))), 0.0, 1.0); gl_FragColor = vec4(vec3(0.02, 0.008, 0.05) + vec3(0.95, 0.55, 1.7) * pow(max(f, 0.0), 2.2) * (0.8 + 0.9 * uHot), 1.0); }',
};

/** Another sky, as far off as can be: two colours, a slow cloud, a few stars. */
const skyMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.NoBlending, fog: false, toneMapped: false,
  uniforms: { uDeep: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uFrom: { value: 0 } },
  vertexShader: 'varying vec3 vWay; varying vec2 vP; void main() { vP = position.xy; vec4 p = modelMatrix * vec4(position, 1.0); vWay = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `${NOISE_GLSL} uniform vec3 uDeep, uCloud; uniform float uFrom; varying vec3 vWay; varying vec2 vP;
void main() {
  vec3 way = normalize(vWay); float r = length(vP), cloud = 0.5 + 0.7 * fbm(way * 3.2 + uFrom, 3);
  vec3 cell = floor(way * 90.0); float star = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  vec3 c = mix(uDeep, uCloud, 0.75 * clamp(cloud, 0.0, 1.0)) + step(0.994, star) * (1.0 - smoothstep(0.1, 0.45, length(fract(way * 90.0) - 0.5))) * 0.9;
  gl_FragColor = vec4(c * (0.55 + 0.5 * pow(max(r, 0.0), 5.0)), 1.0);
}`,
});
/** The glass: the light of the warning, gathering to its middle in rings, and the flash as it is fired. */
const glassMaterial = () => new THREE.ShaderMaterial({
  ...additive, depthWrite: true,
  uniforms: { uLight: { value: new THREE.Color() }, uGuns: { value: new THREE.Vector3() }, uCharge: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uLight; uniform vec3 uGuns; uniform float uCharge, uFlash, uTime; varying vec2 vP;
void main() {
  float r = length(vP), ring = fract(r * 2.0 + uTime * 1.6), k = uCharge * (0.5 * exp(-r * r * 9.0) + 0.55 * smoothstep(0.86, 1.0, ring) * smoothstep(0.12, 0.35, r) * r) + uFlash * exp(-r * r * 3.0);
  if (uGuns.x != 0.0) { // the Dreadnought's: a lamp to each gun, the bow's first; a white one as it fires, and then none
    float at = clamp(floor((${gunAt(0).toFixed(2)} - vP.x * uGuns.x) * ${((SHELLS.guns - 1) / (gunAt(0) - gunAt(SHELLS.guns - 1))).toFixed(4)} + 0.5), 0.0, ${SHELLS.guns - 1}.0);
    vec2 off = vec2(vP.x * uGuns.x - ${gunAt(0).toFixed(2)} + at * ${(gunAt(0) - gunAt(1)).toFixed(4)}, vP.y - ${GUNS_LOW.toFixed(2)});
    float lit = clamp(uGuns.y - at, 0.0, 1.0), gone = uGuns.z - at, flash = step(0.0, gone) * exp(-gone * 3.0), near = dot(off, off);
    k += (lit * step(gone, 0.0) * 1.5 + flash * 4.0) * (exp(-near * 1500.0) + 0.3 * exp(-near * 160.0));
  }
  gl_FragColor = vec4(uLight * k, 1.0);
}`,
});
const RIM = 1.3; // the rim's square is so many windows wide each way
/** The wheel and then the rim: `uLaid` stars of it cast, each with an arc of light behind it, that runs on to the next as the wheel closes (`uShut`). */
const rimMaterial = () => new THREE.ShaderMaterial({
  ...additive, side: THREE.DoubleSide,
  uniforms: { uTint: { value: new THREE.Color() }, uTurn: { value: 0 }, uLaid: { value: 0 }, uShut: { value: 0 }, uOpen: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vP; void main() { vP = position.xy * ${RIM.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }`,
  fragmentShader: `uniform vec3 uTint; uniform float uTurn, uLaid, uShut, uOpen, uTime; varying vec2 vP;
void main() {
  float r = length(vP), edge = uOpen > 0.0 ? uOpen : 1.0, off = r - edge; if (abs(off) > 0.3) discard;
  float turn = mod((atan(vP.y, vP.x) - uTurn) / 6.2831853 * ${STARS.count}.0, ${STARS.count}.0), k = ceil(turn), back = k - turn; // (how far behind the star before it, in stars)
  float there = step(mod(k, ${STARS.count}.0) + 0.5, uLaid), reach = mix(0.62, 1.05, uShut), arc = there * mix(pow(max(0.0, 1.0 - back / reach), 1.4), 1.0, uShut);
  float line = 1.0 - smoothstep(0.004, 0.016, abs(off)), soft = exp(-abs(off) * 26.0) * 0.35, wave = 0.85 + 0.15 * sin(turn * 9.0 - uTime * 6.0);
  vec3 c = mix(vec3(1.0, 0.93, 0.8), uTint, 0.35 + 0.65 * smoothstep(0.0, 0.1, off) * uOpen);
  float side = fract(turn + 0.5) - 0.5, bead = uOpen * 1.6 * exp(-1500.0 * off * off) * exp(-60.0 * side * side);
  gl_FragColor = vec4(c * (arc * (1.9 * line + soft * (1.0 + 1.6 * uOpen)) * wave + bead) * (1.0 - smoothstep(0.22, 0.3, abs(off))), 1.0);
}`,
});
/** The Organ's front: a round cap that bulges the way it flies, firm at its edge, faint in its middle, and three ripples after it. */
const CAPS = 4, GAP = 26;
const frontMaterial = () => new THREE.ShaderMaterial({
  ...additive, side: THREE.DoubleSide, uniforms: { uWide: { value: 0 }, uFlown: { value: 0 }, uLeft: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `uniform float uWide, uFlown; varying float vR, vN, vNear; varying vec3 vP;
void main() { // position: from the middle (0) to the rim (1), round it (0 to 1), which of them
  float a = position.y * 6.2831853, d = uFlown - position.z * ${GAP}.0, r = position.x * uWide * (1.0 - 0.06 * position.z); vR = position.x; vN = position.z;
  vec4 p = modelViewMatrix * vec4(cos(a) * r, sin(a) * r, d - ${BULGE.toFixed(2)} * uWide * position.x * position.x, 1.0); vP = vec3(cos(a) * r, sin(a) * r, step(4.0, d)); vNear = smoothstep(4.0, 60.0, length(p.xyz)); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float uLeft, uTime; varying float vR, vN, vNear; varying vec3 vP;
void main() {
  float bands = pow(max(0.5 + 0.5 * cos((vR * 4.0 - uTime * 3.0) * 6.2831853), 0.0), 5.0), edge = smoothstep(0.93, 0.96, vR) * (1.0 - smoothstep(0.99, 1.0, vR));
  float k = vN < 0.5 ? 0.13 + 0.16 * bands * vR + 1.1 * edge + 0.25 * vR * vR * vR : (0.05 + 0.5 * edge) / vN;
  gl_FragColor = vec4(mix(vec3(1.0, 0.6, 0.22), vec3(1.0, 0.85, 0.6), edge) * k * uLeft * vP.z * mix(0.25, 1.0, vNear), 1.0);
}`,
});
/** Its straight things, each a strip that faces you: `aFrom`, `aTo` and half its width, `aTint`. */
const strokesMaterial = () => new THREE.ShaderMaterial({
  ...additive, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 aFrom; attribute vec4 aTo; attribute vec4 aTint; varying float vY, vX, vNear; varying vec4 vTint;
void main() { vec3 p = mix(aFrom, aTo.xyz, position.x), eye = cameraPosition - p; float far = length(eye); vY = position.y; vX = position.x; vTint = aTint; vNear = smoothstep(6.0, 110.0, far);
  p += normalize(cross(aTo.xyz - aFrom, eye) + vec3(1e-5)) * position.y * max(min(aTo.w, 0.03 * far), 0.0012 * far); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: 'varying float vY, vX, vNear; varying vec4 vTint; void main() { float y = abs(vY), k = 0.55 * (1.0 - y) + 1.6 * (1.0 - smoothstep(0.1, 0.4, y)); gl_FragColor = vec4(vTint.rgb * k * vNear * mix(1.0, vX, vTint.a), 1.0); }',
});

const quad = () => new THREE.PlaneGeometry(2, 2), clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { const k = clamp(x); return k * k * (3 - 2 * k); };
function capGeometry() {
  const pos = [], index = [], ROWS = 14, ROUND = 56;
  for (let n = 0; n < CAPS; n++) {
    const first = pos.length / 3;
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= ROUND; j++) pos.push(i / ROWS, j / ROUND, n);
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < ROUND; j++) { const a = first + i * (ROUND + 1) + j, b = a + ROUND + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index);
}

/** One boss, ready behind the hole: `pose(window)` each frame it is seen. */
function createBoss(boss) {
  const design = DESIGNS[boss], stand = STANDS[boss], ship = createWarship(design), group = new THREE.Group(), more = [];
  if (boss === 'maelstrom') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 40, 28), new THREE.ShaderMaterial({ ...BALL_LOOK, uniforms: { uHot: { value: 0 } } }));
    ball.position.z = BALL.z;
    ship.object.add(ball);
    more.push(ball);
  }
  group.add(behind(ship.object));
  ship.object.position.fromArray(stand.at);
  ship.object.quaternion.copy(stand.turn);
  ship.object.scale.multiplyScalar(stand.size);
  if (stand.fill) ship.object.traverse((m) => { const u = m.material?.userData.u; if (u) u.uFill.value = stand.fill; });
  const fittings = Object.values(ship.fittings);
  /** The Dreadnought's guns down one flank, bow first: `rows[0]` is what it shows turned as it stands, `rows[1]` turned about. */
  const rows = boss === 'dreadnought' ? [1, -1].map((flank) => design.fittings.filter((f) => f.kind === 'gun' && f.at[0] * flank > 0).sort((a, b) => a.order - b.order).map((f) => ship.fittings[f.name])) : [];
  const poses = {
    organ(w) {
      const full = ease(w.since / SOUND.warns) * (w.front ? 0.3 : 1);
      for (let i = 0; i < fittings.length; i++) fittings[i].heat = 0.25 + 0.75 * full;
      ship.fittings.horns.open = full * Math.abs(Math.sin(w.t * 19));
    },
    maelstrom(w) {
      for (let i = 1; i <= 3; i++) { ship.fittings[`arm-${i}`].open = ease((w.t - 0.1) / 0.6); ship.fittings[`clamp-${i}`].heat = 1; }
      more[0].material.uniforms.uHot.value = w.lot >= 0 && w.burning < LINES.burns ? clamp(1 + w.burning / LINES.warns) : 0;
    },
    dreadnought(w) { // its lamps light from the bow back, and each gun kicks as it fires
      const row = rows[w.side > 0 ? 0 : 1];
      for (let k = 0; k < row.length; k++) {
        const gun = row[k], mine = SHELLS.warns + Math.floor((k * SHELLS.guns) / row.length) * SHELLS.every, since = w.since - mine;
        gun.heat = since > 0.3 ? 0 : clamp((w.since - 0.5 * (mine - SHELLS.warns)) / 0.4);
        gun.kick = since > 0 ? Math.exp(-5 * since) : 0;
      }
    },
  };
  return {
    boss, group, ship, stand,
    pose(w, dt) {
      ship.object.position.x = stand.at[0] * w.side;
      if (boss === 'dreadnought') ship.object.quaternion.copy(stand.turn).premultiply(w.side > 0 ? ASIS : ABOUT);
      poses[boss](w);
      ship.pose();
      ship.update(dt);
    },
    dispose() { for (const m of more) { m.geometry.dispose(); m.material.dispose(); } ship.dispose(); },
  };
}
const ASIS = new THREE.Quaternion(), ABOUT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const VIOLET = new THREE.Color(0.75, 0.42, 1.5), BURNING = new THREE.Color(0.32, 0.17, 0.8), SHELL = new THREE.Color(1.9, 1.05, 0.4);

/** Under `group` for the constellation `road.stars`, its two bosses standing ready: `update(dt, camera)` each frame. */
export function createStarwakeWindow(road, group) {
  const { stars } = road, w = stars.window, root = new THREE.Group(), round = new THREE.CircleGeometry(1, 72);
  const sky = new THREE.Mesh(round, skyMaterial()), glass = new THREE.Mesh(round, glassMaterial()), rim = new THREE.Mesh(quad(), rimMaterial()), front = new THREE.Mesh(capGeometry(), frontMaterial());
  const bosses = new Map(road.windows.map((boss) => [boss, createBoss(boss)]));
  sky.renderOrder = ORDER.sky;
  glass.renderOrder = ORDER.glass;
  for (const m of [sky, glass, rim, front]) m.frustumCulled = false;
  root.add(sky, glass, rim);
  root.name = 'the window';
  for (const { group: g } of bosses.values()) root.add(g);
  const MOST = Math.max(LINES.across * LINES.high, 2 * SHELLS.guns), strokes = new THREE.InstancedBufferGeometry(), of = {};
  strokes.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 0.5, -1, 0, 0.5, 1, 0, 1, -1, 0, 1, 1, 0], 3));
  strokes.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]);
  for (const [name, size] of [['aFrom', 3], ['aTo', 4], ['aTint', 4]]) strokes.setAttribute(name, of[name] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.Mesh(strokes, strokesMaterial());
  lines.frustumCulled = false;
  group.add(root, front, lines);
  const face = new THREE.Vector3(), at = new THREE.Vector3(), to = new THREE.Vector3(), ball = new THREE.Sphere(), frustum = new THREE.Frustum(), seen = new THREE.Matrix4();
  let time = 0, n = 0, unseen = false;
  sky.onBeforeRender = (renderer, _, camera) => { // where the hole is to the eye that draws now, for all that is seen through it
    HOLE.uWinC.value.setFromMatrixPosition(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    HOLE.uWinN.value.copy(face).transformDirection(camera.matrixWorldInverse);
    HOLE.uWinR.value = sky.scale.x;
    renderer.getCurrentViewport(HOLE.uWinView.value);
    HOLE.uWinTan.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
  };
  const stroke = (from, end, wide, tint, k, fades) => {
    of.aFrom.setXYZ(n, from.x, from.y, from.z);
    of.aTo.setXYZW(n, end.x, end.y, end.z, wide);
    of.aTint.setXYZW(n++, tint.r * k, tint.g * k, tint.b * k, fades);
  };
  const starsLaid = () => {
    let sum = 0;
    for (let i = 0; i < stars.stars.length; i++) if (stars.stars[i].on >= 1) sum++;
    return sum;
  };
  function showFires() {
    n = 0;
    if (w.boss === 'maelstrom' && w.lot >= 0 && w.burning < LINES.burns) {
      const laid = ease((w.burning + LINES.warns) / 0.25), burns = w.burning >= 0, k = burns ? clamp(w.burning / 0.06) * clamp((LINES.burns - w.burning) / 0.15) : 0.55 + 0.45 * clamp(1 + w.burning / LINES.warns);
      for (let i = 0; i < w.lines.length; i++) {
        const dir = w.lines[i], out = Math.max(0.2, dir.dot(face));
        at.copy(w.ball).addScaledVector(dir, LINES.behind / out); // where it comes through the window
        to.copy(w.ball).addScaledVector(dir, LINES.behind / out + (LINES.reach - LINES.behind) * laid);
        stroke(at, to, burns ? LINES.wide : 0.5, burns ? BURNING : VIOLET, k, 0);
      }
    }
    for (const s of w.shells) if (s.state === 'flies') {
      at.copy(s.from).addScaledVector(s.dir, Math.max(0, s.flown - 60));
      stroke(at, to.copy(s.from).addScaledVector(s.dir, s.flown), 4.2, SHELL, 1.2, 1);
    }
    lines.visible = n > 0;
    strokes.instanceCount = n;
    if (n > 0) for (const a of Object.values(of)) a.needsUpdate = true;
    front.visible = w.front !== null;
    if (w.front) {
      const { uWide, uFlown, uLeft, uTime } = front.material.uniforms, f = w.front;
      front.position.copy(f.from);
      front.quaternion.setFromUnitVectors(at.set(0, 0, 1), f.dir);
      uFlown.value = f.flown;
      uWide.value = f.kind.mouth + (f.kind.size + f.kind.grows * f.flown - f.kind.mouth) * ease(f.flown / 60);
      uLeft.value = clamp((f.reach - f.flown) / 90);
      uTime.value = time;
    }
  }
  /** All of it shown for one frame, that a view being made ready (warmup.js) draws once before anyone sees it: nothing is left to do as the window opens. */
  function ready() {
    for (const o of [root, sky, glass, rim, front, lines, ...[...bosses.values()].map((b) => b.group)]) o.visible = true;
    strokes.instanceCount = 1;
    unseen = true;
  }
  const hide = () => { root.visible = front.visible = lines.visible = false; };
  hide();
  return {
    root, front, lines, bosses, ready,
    update(dt, camera) {
      time = (time + dt) % 1000;
      if (unseen) { unseen = false; return; }
      showFires();
      root.visible = w.on;
      if (!w.on) return;
      const { open } = w, stand = STANDS[w.boss], mine = bosses.get(w.boss), tells = clamp(w.since / 0.9);
      root.position.copy(w.at);
      root.quaternion.copy(w.facing);
      face.set(0, 0, 1).applyQuaternion(w.facing);
      const { uTint, uTurn, uLaid, uShut, uOpen, uTime } = rim.material.uniforms;
      uTint.value.set(stand.rim);
      uTurn.value = stars.wheel;
      uLaid.value = stars.t < WORKS ? starsLaid() : STARS.count;
      uShut.value = ease((stars.t - WORKS + STARS.joins) / STARS.joins);
      uOpen.value = open;
      uTime.value = time;
      rim.scale.setScalar(WINDOW.wide);
      rim.visible = w.t < 0 || open > 0;
      const before = at.setFromMatrixPosition(camera.matrixWorld).sub(w.at).dot(face) > 0; // from behind it there is nothing but its rim
      frustum.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const shows = open > 0 && before && frustum.intersectsSphere(ball.set(w.at, WINDOW.wide));
      sky.visible = glass.visible = shows;
      for (const b of bosses.values()) b.group.visible = shows && b === mine;
      if (!shows) return;
      const wide = WINDOW.wide * Math.max(0.001, 1 - (1 - open) ** 2);
      sky.scale.setScalar(wide);
      glass.scale.setScalar(wide);
      uOpen.value = wide / WINDOW.wide;
      sky.material.uniforms.uDeep.value.set(stand.sky[0]);
      sky.material.uniforms.uCloud.value.set(stand.sky[1]);
      const g = glass.material.uniforms;
      g.uLight.value.set(stand.light);
      g.uTime.value = time;
      g.uCharge.value = w.boss !== 'dreadnought' && w.fires ? tells : 0;
      g.uGuns.value.set(w.boss === 'dreadnought' ? w.side : 0, clamp(w.since / (0.8 * SHELLS.warns)) * SHELLS.guns, Math.max(-1, (w.since - SHELLS.warns) / SHELLS.every));
      g.uFlash.value = w.front ? Math.exp(-w.front.flown / 40) * 1.4 : 0;
      mine.pose(w, dt);
    },
    dispose() {
      group.remove(root, front, lines);
      for (const b of bosses.values()) b.dispose();
      round.dispose();
      for (const m of [sky, glass, rim, front, lines]) { m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
