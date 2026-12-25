// What the Maelstrom (gen/warships/maelstrom.js) draws besides its armour, and what its fittings do in play: the black
// energy ball its three arms stand round, the little light past its edge and the crackle that leaps to it from each
// whole clamp. While it draws its orbs in and fires, the light quickens. At its end its arms splay, and the ball tears loose,
// swells, flickers and falls in on itself. All of it hangs on the ship's own picture, in the hull's units.
import * as THREE from 'three';
import { ARMS, BALL, MAELSTROM, UNIT, swung } from '../gen/warships/maelstrom.js';
import { FALLS } from '../sim/breakup.js';

/** Seconds into its fall: by when its arms are splayed, when the ball starts off, is biggest, begins to fall in, and is gone. */
export const END = Object.freeze({ splayed: 1.3, loose: 0.3, biggest: 1.8, collapse: 1.95, gone: 2.4 });
const DRIFT = 4.2, SWELL = 0.75; // the ball goes this far off its seat (hull units), and grows this much
const TICK = 1 / 9;              // the crackle leaps anew this often (s)
const LEAPS = 7, STEPS = 5, PADS = 4; // free crackles off its skin and their pieces; a clamp's two, and theirs
const SEGMENTS = LEAPS * STEPS + 3 * 2 * PADS;

const NOISE = `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const VERTEX = `varying vec3 vN, vV, vP;
void main() { vP = position * ${UNIT.toFixed(1)}; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
/** The black ball: nothing inside, a thin violet-white rim, a faint crackle near it. */
const BALL_FRAGMENT = `uniform float uTime, uHot; varying vec3 vN, vV, vP; ${NOISE}
void main() {
  float edge = 1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
  vec3 p = vP * 0.16 + vec3(0.0, uTime * 0.7, uTime * 0.4);
  float rim = pow(edge, 6.0), crack = smoothstep(0.035, 0.0, abs(n3(p) - 0.5)) * smoothstep(0.55, 0.75, n3(p * 0.45 + 7.0)) * pow(edge, 1.2);
  gl_FragColor = vec4(vec3(0.5, 0.34, 0.95) * rim * (1.25 + 0.7 * uHot) + vec3(0.8, 0.74, 1.0) * pow(edge, 12.0) * 0.8 + vec3(0.45, 0.3, 0.85) * crack * (0.5 + 0.6 * uHot), 1.0);
}`;
/** The little light round it: just past its edge, gone a quarter of its radius out. */
const HALO_FRAGMENT = `uniform float uTime, uHot; varying vec3 vN, vV, vP;
void main() {
  float a = pow(clamp(abs(dot(normalize(vN), normalize(vV))) / 0.62, 0.0, 1.0), 3.0);
  gl_FragColor = vec4(vec3(0.36, 0.22, 0.75) * a * (0.17 + 0.4 * uHot), 1.0);
}`;

const rand = (n, i) => { const x = Math.sin(n * 37.1 + i * 91.7) * 43758.5453; return x - Math.floor(x) - 0.5; };
const ease = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const _v = new THREE.Vector3(), _at = new THREE.Vector3(), _step = new THREE.Vector3(), _to = new THREE.Vector3();

/** Its clamps' wounds, arm by arm: what burns at one rides its arm. */
const CLAMP_WOUNDS = [1, 2, 3].map((n) => MAELSTROM.fittings.find((f) => f.name === `clamp-${n}`).wound.at);

/** The Maelstrom's fittings at `time`, by name: its arms as far open as `host`'s are, its clamps lit. */
export function poseMaelstrom(fittings, _rows, host) {
  for (let i = 1; i <= 3; i++) {
    fittings[`arm-${i}`].open = host?.ai.arms?.[i - 1] ?? 0;
    fittings[`clamp-${i}`].heat = 1;
  }
}

/** The Maelstrom `ship` (warship.js) as it falls, `t` in, still whole: its arms splay, and `more`, its ball, goes its own way. */
export function maelstromDies(ship, t, more) {
  for (let i = 1; i <= 3; i++) {
    const arm = ship.fittings[`arm-${i}`];
    arm.from ??= arm.open; // as far open as it was when it died
    arm.open = arm.from + (1 - arm.from) * ease(t, 0, END.splayed);
  }
  ship.pose();
  ride(ship);
  more.falls(t);
}

/** What burns at a clamp's wound rides its arm, as far as it has swung. */
function ride(ship) {
  for (const fire of ship.fires) {
    fire.shut ??= fire.at; // where it stood before the arm swung off with it
    const i = CLAMP_WOUNDS.indexOf(fire.shut);
    if (i < 0) continue;
    const { open } = ship.fittings[`arm-${i + 1}`];
    if (fire.open === open) continue; // worked out anew only as the arm moves
    fire.open = open;
    fire.at = swung(i, fire.shut.map((v) => v / UNIT), open).map((v) => v * UNIT);
  }
}

/** What one of them draws besides its hull, hung on `ship` (warship.js). See the top of this file. */
export function createMaelstromView(_group, ship) {
  const sphere = new THREE.SphereGeometry(1, 40, 28);
  const uniforms = { uTime: { value: 0 }, uHot: { value: 0 } };
  const shaded = (fragmentShader, more) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, ...more });
  const ball = new THREE.Mesh(sphere, shaded(BALL_FRAGMENT));
  const halo = new THREE.Mesh(sphere, shaded(HALO_FRAGMENT, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }));
  const points = new THREE.BufferAttribute(new Float32Array(SEGMENTS * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute('position', points);
  const crackle = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x9a82e8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  const centre = new THREE.Group();
  centre.name = 'maelstrom ball';
  centre.position.z = BALL.z;
  centre.add(ball, halo, crackle);
  for (const m of [ball, halo, crackle]) m.frustumCulled = false;
  ball.scale.setScalar(BALL.r);
  halo.scale.setScalar(BALL.r * 1.28);
  ship.object.add(centre);

  let tick = -1;
  /** Lay the crackle anew for tick `n`, to the pads of the clamps `live` says are whole (null: none, only off its skin). */
  function leap(n, live) {
    let k = 0;
    const R = BALL.r, put = (a, b) => { points.setXYZ(k++, a.x, a.y, a.z); points.setXYZ(k++, b.x, b.y, b.z); };
    const way = (i) => _v.set(rand(n, i), rand(n, i + 1), rand(n, i + 2)).normalize();
    for (let j = 0; j < LEAPS; j++) {
      _at.copy(way(j * 11 + 100)).multiplyScalar(R * 1.01);
      _step.copy(way(j * 11 + 130)).multiplyScalar(R * 0.24);
      for (let i = 0; i < STEPS; i++) {
        _to.copy(_at).add(_step).addScaledVector(way(j * 11 + 160 + i * 3), R * 0.12).setLength(R * (1.02 + Math.abs(rand(n, j + i * 5)) * 0.22));
        put(_at, _to);
        _at.copy(_to);
      }
    }
    ARMS.forEach((a, i) => {
      if (!live?.[i]) return;
      for (const side of [-1, 1]) {
        _at.set(Math.sin(a) * (R + 0.1) + Math.cos(a) * side * 0.75, Math.cos(a) * (R + 0.1) - Math.sin(a) * side * 0.75, side * 0.35);
        for (let s = 1; s <= PADS; s++) {
          const u = s / PADS, r = R * (1 + 0.1 * Math.sin(u * Math.PI)), turn = a + side * (0.18 + 0.25 * u);
          _to.set(Math.sin(turn) * r + rand(n, i * 20 + s * 2 + side) * 0.55, Math.cos(turn) * r + rand(n, i * 20 + s * 2 + 1 + side) * 0.55, side * 0.35 + rand(n, i * 9 + s + side) * 1.5);
          put(_at, _to);
          _at.copy(_to);
        }
      }
    });
    geometry.setDrawRange(0, k);
    points.needsUpdate = true;
  }
  leap(0, [true, true, true]);
  const live = [true, true, true];

  return {
    /** A frame on, `view` (warshipview.js) standing where it is drawn: `time` the sim's. */
    update(view, time) {
      const { host, ship: hull } = view, mode = host.ai.mode;
      const surge = mode === 'open' || mode === 'volley' || mode === 'clear' ? 1 : (host.debris?.draw ?? 0); // quickening as it draws its orbs in
      uniforms.uTime.value = time % 1000;
      uniforms.uHot.value = surge;
      ride(hull);
      const n = Math.floor(time / (TICK * (1 - 0.6 * surge))); // quicker as it draws in and fires
      if (n === tick) return;
      tick = n;
      for (let i = 0; i < 3; i++) live[i] = !hull.fittings[`clamp-${i + 1}`].gone;
      leap(n, live);
    },
    /** Its end, `t` in: torn off its seat, swelling, flickering, and in on itself. */
    falls(t) {
      const off = ease(t, END.loose, END.collapse), grown = 1 + SWELL * ease(t, END.loose, END.biggest), left = 1 - ease(t, END.collapse, END.gone);
      const flicker = t > 0.8 ? 0.5 + 0.5 * Math.sin(t * 46) * Math.sin(t * 17) : 0;
      centre.position.z = BALL.z - DRIFT * off;
      centre.scale.setScalar(Math.max(1e-4, grown * left));
      centre.visible = t < END.gone && t < FALLS;
      uniforms.uTime.value = t * 4;
      uniforms.uHot.value = Math.min(1, flicker + ease(t, END.collapse, END.gone));
      const n = Math.floor(t * 16);
      if (n !== tick) leap((tick = n), null);
    },
    dark: false,
    bends: () => false,
    dispose() {
      centre.removeFromParent();
      sphere.dispose();
      geometry.dispose();
      for (const m of [ball, halo, crackle]) m.material.dispose();
    },
  };
}
