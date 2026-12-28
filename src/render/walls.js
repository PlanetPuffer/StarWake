// The walls of light the shield vehicles of two armies hold up (sim/walls.js): a sheet of its navy's colour each, a little bowed, of faint hexagons in a
// bright edge, so that it is seen from any height and what stands behind it is seen through it. It opens from its posts outward; where a shot stops a ring
// runs over it; the nearer it is to bursting the harder its cells flicker; it bursts cell by cell from its middle, and so it goes with its vehicle. One draw a wall, and nothing is made a frame.
import * as THREE from 'three';
import { WALL } from '../sim/walls.js';
import { calm } from './playership.js';
import { NAVY } from './warshots.js';

const MOST = 4;                       // walls drawn at once: one an army, and those still bursting
const OPENS = 0.55, SHUTS = 0.35, BURSTS = 0.7; // s each takes
const RINGS = 6, RING = 0.7;          // rings at once on one, and how long each runs (s)
const BOW = [2.5, 6];                 // its middle stands so far before the flat sheet that stops the shots, its ends so much further back (units at Cairn's size)
const FOOT = 14, COLUMNS = 24;        // it goes on so far into the ground, for a slope
const BRIGHT = 1.5;

const VERTEX = /* glsl */ `
  varying vec2 vAt; // across it from its middle, up it from the ground
  varying float vFar;
  void main() {
    vAt = position.xy;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vFar = length(seen.xyz);
    gl_Position = projectionMatrix * seen;
  }
`;
const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec4 uState; // how far it is open (0 to 1), how far it has burst (0 to 1), its strain (0 to 1), the time
  uniform vec4 uRings[${RINGS}]; // where each was struck, how long ago (s), and how hard
  varying vec2 vAt;
  varying float vFar;
  float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    const vec2 HALF = vec2(${(WALL.wide / 2).toFixed(1)}, ${WALL.high.toFixed(1)}), K = vec2(1.0, 1.7320508);
    float from = abs(abs(vAt.x) - 10.5) / 20.0; // the posts, where it opens from
    float open = uState.x * 1.15 - from;
    if (open <= 0.0) discard;
    vec2 p = vAt / 6.0, a = mod(p, K) - K * 0.5, b = mod(p - K * 0.5, K) - K * 0.5, g = dot(a, a) < dot(b, b) ? a : b, cell = p - g;
    float side = max(abs(g.x), dot(abs(g), normalize(K))), dice = chance(floor(cell * 4.0 + 0.5));
    float wide = clamp(fwidth(side) * 1.4, 0.02, 0.3), line = smoothstep(0.5 - wide - 0.03, 0.5 - 0.02, side) * (1.0 - smoothstep(0.12, 0.3, wide));
    float edge = min(HALF.x - abs(vAt.x), HALF.y - vAt.y), rim = exp(-max(edge, 0.0) * 1.6) + 0.22 * exp(-max(edge, 0.0) * 0.4);
    float glow = 0.085 + 0.06 * (1.0 - clamp(vAt.y / HALF.y, 0.0, 1.0)) + 0.16 * line + 0.85 * rim;
    glow += uState.z * (0.1 + 0.35 * line) * (0.55 + 0.45 * sin(uState.w * (9.0 + 14.0 * dice) + dice * 40.0));
    glow += 1.6 * exp(-open * 9.0) * step(uState.x, 0.999);
    for (int i = 0; i < ${RINGS}; i++) {
      vec4 r = uRings[i];
      if (r.z >= ${RING.toFixed(2)}) continue;
      float d = distance(vAt, r.xy), left = 1.0 - r.z / ${RING.toFixed(2)}, run = (d - 4.0 - r.z * 42.0) / 3.2;
      glow += r.w * left * (0.9 * exp(-run * run) * (0.45 + line) + 1.5 * left * exp(-d * d / 14.0));
    }
    if (uState.y > 0.0) { // each cell goes in its turn, those at the middle first, flaring as it does
      float turn = (uState.y * 1.5 - 0.25 * dice - 0.6 * length(vAt / HALF.xx)) / 0.4;
      if (turn >= 1.0 || side > 0.5 - 0.42 * max(turn, 0.0)) discard;
      glow *= 1.0 + 3.0 * smoothstep(-0.4, 0.1, turn);
      glow *= 1.0 - max(turn, 0.0);
    }
    glow *= exp(-vFar * vFar * 5.0e-7); // the haze
    gl_FragColor = vec4(uColor * glow, min(0.55, 0.3 * glow)); // light, over a little of its own shade: by day the ground is as bright as it
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** A wall's sheet at Cairn's size, its foot's middle at 0, its front toward -z. */
function sheetGeometry() {
  const at = [], index = [];
  for (let i = 0; i <= COLUMNS; i++) {
    const t = (2 * i) / COLUMNS - 1, x = (t * WALL.wide) / 2, z = -BOW[0] + BOW[1] * t * t;
    at.push(x, -FOOT, z, x, WALL.high, z);
    if (i) index.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

/** The walls of `sim`'s armies, or of whoever attacks your base (`sideOf(id)`: whose shield vehicle `id` is), under `root`: `hit(ev)` for a `wallHit`, `update(dt, time, drawn)` each frame, `drawn(id)` where ship `id` is drawn in it (null: not yet), `dispose()` to free them. */
export function createWalls(sim, root, sideOf = sim.groundFight.sideOf) {
  const geometry = sheetGeometry();
  const shown = Array.from({ length: MOST }, () => {
    const uniforms = { uColor: { value: new THREE.Color() }, uState: { value: new THREE.Vector4() }, uRings: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, RING, 0)) } };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    mesh.name = 'wall of light';
    mesh.visible = false;
    mesh.renderOrder = 3; // over the smoke, which stands behind it as often as before it
    root.add(mesh);
    return { mesh, wall: null, state: uniforms.uState.value, rings: uniforms.uRings.value, color: uniforms.uColor.value, next: 0 };
  });

  function take(wall) {
    const s = shown.find((o) => !o.wall);
    if (!s) return;
    s.wall = wall;
    s.state.set(0, 0, 0, 0);
    for (const r of s.rings) r.z = RING;
    s.color.copy(NAVY[sideOf(wall.id)] ?? NAVY.hegemony).multiplyScalar(BRIGHT);
  }
  const drawnBy = (wall) => { for (const s of shown) if (s.wall === wall) return s; return null; };

  return {
    shown,
    hit({ id, pos }) {
      const s = shown.find((o) => o.wall?.id === id);
      if (!s) return;
      const { sheet } = s.wall, size = sheet.half * 2 / WALL.wide;
      s.rings[s.next++ % RINGS].set(((pos.z - sheet.z) * sheet.nx - (pos.x - sheet.x) * sheet.nz) / size, (pos.y - sheet.y) / size, 0, 1);
    },
    update(dt, time, drawn) {
      for (let i = 0; i < sim.walls.length; i++) if (sim.walls[i].up && !drawnBy(sim.walls[i])) take(sim.walls[i]);
      for (const s of shown) {
        const { wall, mesh, state } = s;
        if (!wall) continue;
        const { sheet } = wall, gone = !sim.walls.includes(wall);
        if (wall.up && !gone) {
          if (state.y > 0) state.x = state.y = 0;
          state.x = Math.min(1, state.x + dt / OPENS);
        } else if (gone || wall.down > 0 || state.y > 0) state.y += dt / BURSTS;
        else state.x -= dt / SHUTS;
        if (state.x <= 0 && !wall.up || state.y >= 1) { s.wall = null; mesh.visible = false; continue; }
        state.z = wall.strain / wall.breakAt;
        state.w = calm() ? 0 : time;
        for (const r of s.rings) if (r.z < RING) r.z += dt;
        const p = gone ? null : drawn(wall.id), size = (sheet.half * 2) / WALL.wide;
        mesh.position.set(sheet.x, sheet.y, sheet.z);
        if (p) { mesh.position.x = p.x + sheet.nx * sheet.ahead; mesh.position.z = p.z + sheet.nz * sheet.ahead; }
        mesh.rotation.y = Math.atan2(-sheet.nx, -sheet.nz);
        mesh.scale.setScalar(size);
        mesh.visible = true;
      }
    },
    dispose() {
      geometry.dispose();
      for (const { mesh } of shown) mesh.material.dispose();
    },
  };
}
