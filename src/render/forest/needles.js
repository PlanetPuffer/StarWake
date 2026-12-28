// Needles and leaves that fly where your ship brushes a crown (see wood.js). One draw of points, thrown by the ship and let fall by the shader: a frame
// only writes those it throws. Nothing here is met, and nothing is made after the planet is.
import * as THREE from 'three';
import { BARE, CROWN, FIR, GOLD } from '../../gen/woods.js';

export const NEEDLES = 220, LASTS = 1.6;  // how many there can be, and for how long each is in the air
const A_SECOND = 90, WING = 5;            // thrown while you are in a crown; how far from your middle you still touch one
const GREENS = [ // what a fir, a broad crown and a golden one of either let fly
  new THREE.Color(0.05, 0.12, 0.04), new THREE.Color(0.2, 0.26, 0.06), new THREE.Color(0.42, 0.26, 0.04)];

/** Whether a ship at (x, y, z) is in the crown of the tree at (tx, ty, tz), `h` high and of `kind`. */
export function brushes(x, y, z, tx, ty, tz, h, kind) {
  const up = (y - ty) / h;
  if (kind === BARE || up < 0.08 || up > 1 + WING / h) return false;
  const wide = CROWN[kind] * h * (kind === FIR ? Math.max(0, 1 - up) : up > 0.4 ? 1 : up / 0.4);
  return Math.hypot(x - tx, z - tz) < wide + WING;
}

/** `update(dt, time, ship)` each frame, `ship` { position, velocity }, with `near` (a wood's) to ask what stands there. */
export function createNeedles(light) {
  const g = new THREE.BufferGeometry(), at = new Float32Array(NEEDLES * 4).fill(-100), way = new Float32Array(NEEDLES * 3), tint = new Float32Array(NEEDLES * 3);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NEEDLES * 3), 3)); // (three asks for one; `at` is where each was thrown, and when)
  for (const [name, of, n] of [['at', at, 4], ['way', way, 3], ['tint', tint, 3]]) g.setAttribute(name, new THREE.BufferAttribute(of, n).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLight: { value: light }, uHigh: { value: 1 } },
    vertexShader: /* glsl */ `attribute vec4 at; attribute vec3 way, tint; uniform float uTime, uHigh; varying vec3 vTint; varying vec2 vWay;
      void main() {
        float t = uTime - at.w, k = t / ${LASTS.toFixed(1)};
        vec3 p = at.xyz + way * (1.0 - exp(-2.2 * t)) / 2.2 + vec3(0.5 * sin(t * 7.0 + at.x), -2.6 * t * t, 0.5 * cos(t * 6.0 + at.z));
        vTint = tint; vec4 seen = viewMatrix * vec4(p, 1.0);
        gl_Position = k < 0.0 || k > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
        gl_PointSize = clamp(0.5 * (1.0 - k * k) * uHigh * projectionMatrix[1][1] / max(1.0, -seen.z), 1.0, 0.07 * uHigh); // (never a great leaf before your eyes)
        float turn = at.x * 3.0 + t * (3.0 + fract(at.z) * 6.0); vWay = vec2(cos(turn), sin(turn)); // each tumbles its own way
      }`,
    fragmentShader: /* glsl */ `varying vec3 vTint; varying vec2 vWay; uniform vec3 uLight;
      void main() {
        vec2 p = gl_PointCoord - 0.5; float along = abs(dot(p, vWay)), across = abs(dot(p, vec2(-vWay.y, vWay.x)));
        if (along + 1.6 * across > 0.46 || across > 0.13) discard;
        gl_FragColor = vec4(vTint * uLight, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, material), size = new THREE.Vector2();
  points.name = 'needles';
  points.frustumCulled = false;
  points.onBeforeRender = (renderer) => { material.uniforms.uHigh.value = 0.5 * renderer.getDrawingBufferSize(size).y; };
  let next = 0, owed = 0, last = -Infinity, touched = null;
  const ship = { x: 0, y: 0, z: 0 };
  const r = () => Math.random() - 0.5;
  const touch = (tx, ty, tz, h, kind, tint = 0) => { if (touched === null && brushes(ship.x, ship.y, ship.z, tx, ty, tz, h, kind)) touched = tint >= GOLD ? 2 : kind === FIR ? 0 : 1; };
  return {
    points,
    update(dt, time, { position: p, velocity: v }, near) {
      material.uniforms.uTime.value = time;
      ship.x = p.x; ship.y = p.y; ship.z = p.z; touched = null;
      if (dt > 0) near(p.x, p.z, touch);
      points.visible = touched !== null || time - last < LASTS || last === -Infinity; // (seen until the first, for the view's warm-up: none is in the air)
      if (touched === null) { owed = 0; return; }
      const speed = Math.hypot(v.x, v.y, v.z), from = next;
      for (owed += A_SECOND * dt * Math.min(1.5, speed / 60); owed >= 1; owed--) {
        const c = GREENS[touched], light = 0.7 + Math.random() * 0.7;
        const a = next * 4, b = next * 3;
        at[a] = p.x + r() * 9; at[a + 1] = p.y + r() * 3 - 1; at[a + 2] = p.z + r() * 9; at[a + 3] = time;
        way[b] = v.x * 0.45 + r() * 26; way[b + 1] = v.y * 0.3 + 5 + r() * 16; way[b + 2] = v.z * 0.45 + r() * 26;
        tint[b] = c.r * light; tint[b + 1] = c.g * light; tint[b + 2] = c.b * light;
        next = (next + 1) % NEEDLES;
        last = time;
      }
      if (from !== next) for (const name of ['at', 'way', 'tint']) g.attributes[name].needsUpdate = true;
    },
    dispose() { g.dispose(); material.dispose(); },
  };
}
