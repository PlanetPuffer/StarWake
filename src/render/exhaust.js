// Lines of cooling exhaust, brightest where they are laid now: ribbons turned to the eye, every line of them one draw. A
// point is laid every few units flown and fades over its line's life. The Ghost's (ghostview.js).
import * as THREE from 'three';

const vertex = /* glsl */`
attribute vec3 way;
attribute vec2 born; // when it was laid, and which edge of the line it is
uniform float uTime, uLife, uWide;
varying float vAge, vSide;
void main() {
  vAge = clamp((uTime - born.x) / uLife, 0.0, 1.0);
  vSide = born.y;
  vec3 eye = cameraPosition - position, side = normalize(cross(way, eye) + vec3(1e-5));
  float wide = max(uWide * (0.55 + 1.5 * vAge), length(eye) * 0.0026); // never thinner than two pixels or so, however far off
  gl_Position = projectionMatrix * viewMatrix * vec4(position + side * born.y * wide, 1.0);
}`;
const fragment = /* glsl */`
uniform vec3 uHot, uCool;
varying float vAge, vSide;
void main() {
  if (vAge >= 1.0) discard;
  float in_ = max(0.0, 1.0 - abs(vSide));
  float a = pow(max(0.0, 1.0 - vAge), 1.8) * (0.7 * pow(in_, 5.0) + 0.45 * pow(in_, 1.4));
  gl_FragColor = vec4(mix(uHot, uCool, smoothstep(0.0, 0.22, vAge)) * a, 1.0);
}`;
const FAR_PAST = -1e4;
const JUMPED = 50; // a mouth this far from where it was last has not flown there: its line begins anew

/**
 * `lines` of them in `group`, `most` points each, a point every `step` units, gone in `life` seconds; `hot` where they
 * leave and `cool` soon after, in linear light. `lay(l, at, time)`: line `l`'s mouth is at `at` (null: gone out, its line
 * ends there and a new one begins once it is lit again, or is somewhere else at once). `update(time)` each frame, after.
 */
export function createExhaust(group, { lines, most, life, wide, step, hot, cool }) {
  const n = lines * most * 2, at = new Float32Array(n * 3), way = new Float32Array(n * 3), born = new Float32Array(n * 2).fill(FAR_PAST), index = [];
  for (let l = 0; l < lines; l++) for (let i = 0; i < most - 1; i++) { const a = (l * most + i) * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const geometry = new THREE.BufferGeometry(), own = [['position', at, 3], ['way', way, 3], ['born', born, 2]].map(([name, array, size]) => {
    const a = new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  });
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLife: { value: life }, uWide: { value: wide }, uHot: { value: hot }, uCool: { value: cool } },
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'exhaust';
  mesh.frustumCulled = false; // its corners are the world's
  mesh.renderOrder = 3;       // over the hull seen through behind it (warship.js veil)
  group.add(mesh); // drawn, though nothing of it shows, until the first `update`: its shader is compiled before it is needed

  const rows = Array.from({ length: lines }, () => ({ last: new THREE.Vector3(), count: 0, lit: false }));
  const _d = new THREE.Vector3();
  let last = FAR_PAST, moved = false; // when the newest point of any was laid
  /** Point `i` of line `l` at `p`, going `_d`, laid at `time`. */
  function put(l, i, p, time) {
    for (let v = (l * most + i) * 2, side = -1; side <= 1; v++, side += 2) {
      p.toArray(at, 3 * v);
      _d.toArray(way, 3 * v);
      born[2 * v] = time;
      born[2 * v + 1] = side;
    }
  }
  return {
    mesh,
    lay(l, p, time) {
      const row = rows[l], from = l * most * 2;
      if (!p) { row.lit = false; return; }
      last = time;
      moved = true;
      if (!row.lit || row.last.distanceToSquared(p) > JUMPED * JUMPED) { // a new line: the old one's points go, for it would be joined to them
        Object.assign(row, { lit: true, count: 1 });
        row.last.copy(p);
        _d.set(0, 0, 1);
        for (let i = 0; i < most; i++) put(l, i, p, time);
        return;
      }
      const far = _d.copy(p).sub(row.last).length();
      if (far > 1e-3) _d.divideScalar(far); else _d.set(0, 0, 1);
      if (row.count >= most) { // the oldest goes
        for (const [array, size] of [[at, 3], [way, 3], [born, 2]]) array.copyWithin(from * size, (from + 2) * size, (from + most * 2) * size);
        row.count--;
      }
      for (let i = row.count; i < most; i++) put(l, i, p, time); // its head, and what is not laid yet on top of it
      if (far > step) { row.last.copy(p); row.count++; }
    },
    update(time) {
      mesh.visible = time - last < life;
      material.uniforms.uTime.value = time;
      if (moved) for (const a of own) a.needsUpdate = true;
      moved = false;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
