// The Gate's great fires as drawn (their shapes: sim/gateshapes.js): each a sheet or two of a fixed grid, laid anew every frame into the
// same numbers, and burning by a picture of noise that is scrolled over it twice. No place on the screen is under more than two of
// them for one fire, a sheet thins out within NEAR of the eye, and nothing is made once it stands. A fire is lit by naming it in
// the Gate's `ai.fire`.
import * as THREE from 'three';
import { SHEETS } from '../sim/gateshapes.js';
import { createRng } from '../core/rng.js';

const NEAR = 60;        // a sheet is seen through this near to the eye
const SIZE = 256;       // the noise's width in pixels
const AT_ONCE = 2;      // fires of one kind burning at once, at most
const HUES = Object.freeze({ wall: 0xff6a26, slot: 0xff5a22, hollow: 0x62e63c, filled: 0xff6a26 }); // green: you may be inside; orange: you may not

/** A noise that repeats, 0 to 1, in two grains: red the slow one, green the fine. */
function grain() {
  const data = new Uint8Array(SIZE * SIZE * 2), rng = createRng(41);
  for (const [c, first] of [[0, 4], [1, 6]]) {
    const layers = [0, 1, 2, 3].map((o) => { const n = first << o; return { n, amp: 0.5 ** (o + 1), at: Float32Array.from({ length: n * n }, () => rng.range(0, 1)) }; });
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      for (const { n, amp, at } of layers) {
        const u = (x / SIZE) * n, v = (y / SIZE) * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % n, j1 = (j + 1) % n;
        sum += amp * ((at[j * n + i] * (1 - s) + at[j * n + i1] * s) * (1 - t) + (at[j1 * n + i] * (1 - s) + at[j1 * n + i1] * s) * t);
      }
      data[2 * (y * SIZE + x) + c] = Math.round(255 * Math.min(1, sum));
    }
  }
  const map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGFormat);
  Object.assign(map, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true, anisotropy: 4 });
  return map;
}

const VERTEX = `
attribute float heat; attribute vec2 flow; varying float vHeat, vNear; varying vec2 vFlow; varying vec3 vAt, vOut;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vHeat = heat; vFlow = flow; vAt = at.xyz; vOut = normalMatrix * normal; vNear = smoothstep(4.0, ${NEAR.toFixed(1)}, length(at.xyz));
  gl_Position = projectionMatrix * at;
}`;
const FRAGMENT = `
uniform sampler2D map; uniform vec3 hue; uniform float time, core; varying float vHeat, vNear; varying vec2 vFlow; varying vec3 vAt, vOut;
void main() {
  float slow = texture2D(map, vec2(vFlow.x - time * 0.9, vFlow.y)).r, fine = texture2D(map, vec2(vFlow.x * 3.0 - time * 2.7 + slow * 0.3, vFlow.y * 3.0)).g;
  float lit = vHeat * max(0.0, 1.7 * slow + 1.1 * fine - 0.62);
  lit += core * exp(-vFlow.x * 1.1) * vHeat * pow(clamp(dot(normalize(vOut), -normalize(vAt)), 0.0, 1.0), 2.0) * (0.3 + slow); // white-hot by its mouth
  vec3 c = hue * pow(clamp(lit, 0.0, 1.5), 1.7) * 0.62 + mix(hue, vec3(1.0, 0.95, 0.8), 0.35) * pow(max(lit - 0.9, 0.0), 2.0) * 1.1;
  gl_FragColor = vec4(c * vNear, 1.0);
}`;

/** The sheet `spec` of gateshapes.js, to be laid. */
function sheetOf(spec, map, hue) {
  const { cols, rows, core, lay } = spec, n = cols * rows, place = new Float32Array(n * 3), out = new Float32Array(n * 3), heat = new Float32Array(n), flow = new Float32Array(n * 2), index = [];
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) { const a = r * cols + c; index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
  const geometry = new THREE.BufferGeometry(), live = (a, w) => new THREE.BufferAttribute(a, w).setUsage(THREE.DynamicDrawUsage), at = { position: live(place, 3), normal: live(out, 3), heat: live(heat, 1), flow: live(flow, 2) };
  for (const k in at) geometry.setAttribute(k, at[k]);
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, hue: { value: new THREE.Color(hue) }, time: { value: 0 }, core: { value: core } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: core ? THREE.FrontSide : THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material), p = [0, 0, 0, 0, 0, 0];
  Object.assign(mesh, { frustumCulled: false, visible: false, matrixAutoUpdate: true, renderOrder: 3 });
  return {
    mesh,
    lay(t) {
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        lay(c / (cols - 1), r / (rows - 1), t, p);
        place[3 * i] = p[0]; place[3 * i + 1] = p[1]; place[3 * i + 2] = p[2]; heat[i] = p[3]; flow[2 * i] = p[4]; flow[2 * i + 1] = p[5];
      }
      if (core) for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { // out from the middle of its row: its first corner and the one across it
        const a = 3 * r * cols, b = a + 3 * ((cols - 1) / 2);
        for (let k = 0; k < 3; k++) out[3 * i + k] = place[3 * i + k] - (place[a + k] + place[b + k]) / 2;
      }
      for (const k in at) if (k !== 'normal' || core) at[k].needsUpdate = true;
      material.uniforms.time.value = t;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

/** The Gate's fires, in `group`'s frame, which is the world's. */
export function createGateFire(group) {
  const map = grain(), pools = Object.fromEntries(Object.entries(SHEETS).map(([kind, specs]) => [kind, Array.from({ length: AT_ONCE }, () => specs.map((s) => sheetOf(s, map, HUES[kind])))])), used = {};
  const all = Object.values(pools).flat(2);
  for (const s of all) group.add(s.mesh);
  return {
    /** This frame's: `fires`, each `{ kind, t, at, turn }`, drawn `late` seconds before the sim's own time. */
    draw(fires, late) {
      for (const k in pools) used[k] = 0;
      for (const s of all) s.mesh.visible = false;
      for (const { kind, t, at, turn } of fires) {
        const set = pools[kind][used[kind]++];
        if (!set || t - late <= 0) continue;
        for (const s of set) {
          s.lay(t - late);
          s.mesh.position.copy(at);
          s.mesh.quaternion.copy(turn);
          s.mesh.visible = true;
        }
      }
    },
    dispose() { for (const s of all) { group.remove(s.mesh); s.dispose(); } map.dispose(); },
  };
}
