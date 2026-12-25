// Trails of cooling exhaust, brightest where they are laid now: ribbons turned to the eye, every line of them one draw. A
// point is laid every few units flown and fades over `life` seconds. The Ghost's three, which never hide, and a wave of the
// Arsenal's missiles, a line each.
import * as THREE from 'three';

export function createTrail({ lines = 3, most = 160, life = 7, wide = 4, hot = 0xffc79a, cool = 0x9a5238, step = 5 } = {}) {
  const n = lines * most * 2, at = new Float32Array(n * 3), way = new Float32Array(n * 3), born = new Float32Array(n * 2).fill(-99), index = [];
  for (let l = 0; l < lines; l++) for (let i = 0; i < most - 1; i++) { const a = (l * most + i) * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('way', new THREE.BufferAttribute(way, 3));
  g.setAttribute('born', new THREE.BufferAttribute(born, 2));
  g.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLife: { value: life }, uWide: { value: wide }, uHot: { value: new THREE.Color(hot) }, uCool: { value: new THREE.Color(cool) }, uGlow: { value: 1 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 way; attribute vec2 born; uniform float uTime, uLife, uWide; varying float vAge, vSide;
      void main() { vAge = clamp((uTime - born.x) / uLife, 0.0, 1.0); vSide = born.y; vec3 eye = cameraPosition - position;
        vec3 side = normalize(cross(way, eye) + vec3(1e-5)); float far = length(eye);
        float w = max(uWide * (0.55 + 1.5 * vAge), far * 0.0026); // never thinner than two pixels or so, however far off
        gl_Position = projectionMatrix * viewMatrix * vec4(position + side * born.y * w, 1.0); }`,
    fragmentShader: `uniform vec3 uHot, uCool; uniform float uGlow; varying float vAge, vSide;
      void main() { float a = pow(1.0 - vAge, 1.8) * (0.7 * pow(max(0.0, 1.0 - abs(vSide)), 5.0) + 0.45 * pow(max(0.0, 1.0 - abs(vSide)), 1.4)); if (vAge >= 1.0) discard;
        gl_FragColor = vec4(mix(uHot * 1.2, uCool * 0.75, smoothstep(0.0, 0.22, vAge)) * a * uGlow, 1.0); }`,
  });
  const object = new THREE.Mesh(g, material), last = Array.from({ length: lines }, () => null), count = new Array(lines).fill(0);
  object.frustumCulled = false;
  object.renderOrder = 3;
  const write = (l, i, p, d, t) => { const v = (l * most + i) * 2; for (const s of [0, 1]) { p.toArray(at, (v + s) * 3); d.toArray(way, (v + s) * 3); born[(v + s) * 2] = t; born[(v + s) * 2 + 1] = s ? 1 : -1; } };
  return {
    object,
    /** The mouths are at `points` (world; null: gone out, till it is lit again) at time `t`: the newest point of each line follows them. */
    lay(points, t) {
      points.forEach((p, l) => {
        if (!p) { last[l] = null; return; }
        if (!last[l]) { last[l] = p.clone(); for (let i = 0; i < most; i++) write(l, i, p, new THREE.Vector3(0, 0, 1), t); count[l] = 1; return; }
        const d = p.clone().sub(last[l]), far = d.length();
        if (far > 1e-3) d.divideScalar(far); else d.set(0, 0, 1);
        if (count[l] >= most) { const a = l * most * 2; at.copyWithin(a * 3, (a + 2) * 3, (a + most * 2) * 3); way.copyWithin(a * 3, (a + 2) * 3, (a + most * 2) * 3); born.copyWithin(a * 2, (a + 2) * 2, (a + most * 2) * 2); count[l]--; }
        for (let i = count[l]; i < most; i++) write(l, i, p, d, t); // the head, and what is not laid yet on top of it
        if (far > step) { last[l] = p.clone(); count[l]++; }
      });
      for (const k of ['position', 'way', 'born']) g.attributes[k].needsUpdate = true;
    },
    update(t) { material.uniforms.uTime.value = t; },
    material,
  };
}
