// The storm fort's lightning: channels that wander and fork, drawn as ribbons that face the camera, a hot thread in a soft
// haze; the glow round a charged head; and the bubble. All of the lightning in a picture is one mesh.
import * as THREE from 'three';

/** One cold colour: ice white, the whitest thing on the screen. Its haze is the same white, a little bluer. */
const CORE = [1, 1, 1], HAZE = [0.62, 0.76, 1];
export const YOURS = [0.3, 0.8, 1];

export function random(seed) {
  let a = Math.floor(seed * 7919 + 13) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const v = (p) => new THREE.Vector3(...p);
/** A way at random across `d`. */
function across(d, rnd) { const o = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5); return o.addScaledVector(d, -o.dot(d) / (d.lengthSq() || 1)).normalize(); }

/** A wandering line from a to b, each half's middle put off by up to `rough` of its length, down to pieces `fine` long. */
function wander(a, b, rough, fine, rnd) {
  let line = [a, b];
  for (let deep = 0; deep < 9 && line[0].distanceTo(line[1]) > fine; deep++) {
    const next = [line[0]], k = rough * (deep === 0 ? 0.75 : 1);
    for (let i = 1; i < line.length; i++) {
      const d = line[i].clone().sub(line[i - 1]), l = d.length();
      next.push(line[i - 1].clone().addScaledVector(d, 0.38 + 0.24 * rnd()).addScaledVector(across(d, rnd), l * k * (0.25 + rnd())), line[i]);
    }
    line = next;
  }
  return line;
}

/**
 * Lightning from `a` to `b` as strokes ({ line, wide, light, tail }): the channel, then forks that leave it forward, shorter,
 * thinner and dimmer, and fork again. `forks` how many leave the channel, `wide` its half width, `light` its strength.
 */
export function lightning(a, b, { seed = 1, rough = 0.17, fine = 1.6, forks = 7, wide = 0.4, light = 1, reach = 0.4 } = {}) {
  const rnd = random(seed), out = [];
  const grow = (p, q, w, l, n, deep, tail) => {
    const line = wander(p, q, rough * (deep ? 1.15 : 1), fine, rnd), whole = p.distanceTo(q);
    out.push({ line, wide: w, light: l, tail });
    for (let i = 0; i < n; i++) {
      const at = Math.floor(line.length * ((deep ? 0.08 : 0.2) + 0.7 * rnd())), from = line[at], on = line[Math.min(line.length - 1, at + 3)].clone().sub(from);
      if (on.lengthSq() < 1e-6) continue;
      const way = q.clone().sub(p).normalize().lerp(on.normalize(), 0.35), long = whole * reach * (0.25 + 0.75 * rnd() * rnd()) * (deep ? 0.8 : 1);
      way.addScaledVector(across(way, rnd), 0.35 + 0.6 * rnd()).normalize();
      grow(from, from.clone().addScaledVector(way, long), w * (0.35 + 0.25 * rnd()), l * (0.3 + 0.35 * rnd()), deep ? 0 : Math.floor(rnd() * 3.4), deep + 1, 0);
    }
  };
  grow(v(a), v(b), wide, light, forks, 0, 1);
  return out;
}

/** Lightning along a way already laid (`path`, places): it keeps to it, wandering no more than its gas is wide. */
export function lightningAlong(path, { seed = 1, rough = 0.1, fine = 1.6, forks = 6, wide = 0.4, light = 1, reach = 0.25, most } = {}) {
  const rnd = random(seed), pts = path.map(v), line = [pts[0]], out = [];
  for (let i = 1; i < pts.length; i++) line.push(...wander(pts[i - 1], pts[i], rough, fine, rnd).slice(1));
  // Its light is uneven along it, as gas is: a bead here, a gap there.
  const beads = Array.from({ length: 9 }, () => 0.45 + 0.75 * rnd());
  out.push({ line, wide, light, tail: 1, most, along: (u) => { const x = u * 7.99, i = Math.floor(x); return beads[i] + (beads[i + 1] - beads[i]) * (x - i); } });
  const whole = pts[0].distanceTo(pts.at(-1));
  for (let i = 0; i < forks; i++) {
    const at = Math.floor(line.length * (0.1 + 0.8 * rnd())), from = line[at], on = line[Math.min(line.length - 1, at + 4)].clone().sub(from);
    if (on.lengthSq() < 1e-6) continue;
    const way = on.normalize();
    way.addScaledVector(across(way, rnd), 0.6 + 0.7 * rnd()).normalize();
    out.push(...lightning(from.toArray(), from.clone().addScaledVector(way, whole * reach * (0.2 + 0.8 * rnd() * rnd())).toArray(), { seed: seed * 3 + i, forks: Math.floor(rnd() * 2.5), wide: wide * 0.45, light: light * (0.3 + 0.35 * rnd()), fine }).map((s, n) => ({ ...s, tail: n ? s.tail : 0, most })));
  }
  return out;
}

/** The way a jet of gas takes from a to b: it sways, `t` seconds in, as far as `grown` (0 to 1) of the way. Places. */
export function streamWay(a, b, { seed = 1, t = 0, grown = 1 } = {}) {
  const A = v(a), B = v(b), d = B.clone().sub(A), l = d.length(), rnd = random(seed), x = across(d, rnd), y = d.clone().cross(x).normalize(), line = [], n = 110;
  const waves = Array.from({ length: 10 }, (_, i) => [2 + i * 3.1 + rnd() * 2, rnd() * 6.3, (rnd() - 0.5) * (3 + i), 0.0085 / (1 + i * 0.62)]);
  for (let i = 0; i <= n * grown; i++) {
    const u = i / n, hold = Math.min(1, u * 3, (1 - u) * 14);
    let [p, q] = [0, 0];
    waves.forEach(([f, o, w, k], j) => { const s = Math.sin(u * f * 3.1 + o + t * w * 1.6) * k * l * hold; if (j % 2) p += s; else q += s; });
    line.push(A.clone().addScaledVector(d, u).addScaledVector(x, p).addScaledVector(y, q));
  }
  return line.map((p) => p.toArray());
}

const MATERIAL = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: 'attribute vec3 tint; attribute vec4 q; varying vec3 vTint; varying vec4 vQ; void main() { vTint = tint; vQ = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vTint; varying vec4 vQ; uniform float uTime;
    float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      float l = vQ.w;
      if (vQ.z < -0.5) { // a jet of gas, seen by its puffs, that run along it
        float x = abs(vQ.x), f = 1.0 - x, c = n(vec2(vQ.y * 0.16 - uTime * 5.0, vQ.x * 1.6 + 3.0)) * 0.6 + n(vec2(vQ.y * 0.5 - uTime * 9.0, vQ.x * 3.5)) * 0.4;
        gl_FragColor = vec4(vTint * f * f * (0.25 + 1.1 * smoothstep(0.3, 0.75, c)) * l, 1.0);
        return;
      }
      float r = vQ.z < 0.5 ? abs(vQ.x) : length(vQ.xy);
      if (r > 1.0) discard;
      float fall = 1.0 - r;
      if (vQ.z < 0.5) { // a ribbon: its thread a ninth of it, its haze the rest
        float core = 1.0 - smoothstep(0.05, 0.12, r);
        gl_FragColor = vec4((vec3(${CORE}) * core * 1.2 + vTint * (0.07 * pow(fall, 3.0) + 0.32 * pow(fall, 9.0))) * l, 1.0);
      } else if (vQ.z < 1.5) gl_FragColor = vec4(vTint * (0.16 * pow(fall, 2.2) + 0.7 * pow(fall, 9.0)) * l, 1.0); // a glow
      else if (vQ.z > 9.5) { // a puff of gas
        float s = vQ.z * 3.7, c = n(vQ.xy * 1.6 + s) * 0.65 + n(vQ.xy * 4.2 - s + uTime * 0.4) * 0.35;
        gl_FragColor = vec4(vTint * pow(fall, 1.3) * smoothstep(0.22, 0.85, c + 0.25 * fall) * l, 1.0);
      } else { // a burst of fire
        float s = vQ.z * 7.0, c = n(vQ.xy * 3.0 + s) * 0.6 + n(vQ.xy * 7.0 - s) * 0.4, k = smoothstep(0.15, 0.75, fall + (c - 0.5) * 0.9);
        gl_FragColor = vec4(mix(vec3(0.5, 0.09, 0.02), vec3(1.6, 0.8, 0.32), k * k) * k * l, 1.0);
      }
    }`,
});

/** The one mesh all of it is drawn in: `draw(strokes, glows, eye, pixel, fine)`, places in the world's; `pixel` the world's width of one at a distance of 1, `fine` how high the picture is beside a sheet's. */
export function lightMesh() {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), MATERIAL());
  m.frustumCulled = false;
  m.renderOrder = 5;
  const draw = (strokes, glows, eye, pixel, fine) => {
    const pos = [], tint = [], q = [], index = [], side = new THREE.Vector3(), way = new THREE.Vector3(), see = new THREE.Vector3();
    for (const { line, wide, light, tail = 1, hue = HAZE, spread = 9, most = 3.4, along, gas } of strokes) {
      const base = pos.length / 3, n = line.length - 1;
      let run = 0;
      if (n < 1) continue;
      line.forEach((p, i) => {
        way.copy(line[Math.min(n, i + 1)]).sub(line[Math.max(0, i - 1)]);
        see.copy(p).sub(eye);
        const far = see.length(), u = i / n, thin = tail + (1 - tail) * (1 - u), dot = pixel * far, w = gas ? Math.max(gas(u), dot * 2) : Math.min(dot * most * fine, Math.max(wide * (0.3 + 0.7 * thin), dot * 0.42)) * spread, l = gas ? light * (along?.(u) ?? 1) : light * thin * (along?.(u) ?? 1) * Math.min(1, 0.35 + (wide * thin) / (dot * 0.5));
        if (i) run += p.distanceTo(line[i - 1]);
        side.crossVectors(way, see);
        const flat = Math.min(1, 0.05 + 1.2 * (side.length() / (way.length() * far + 1e-6)) ** 1.6); // seen end on, its haze would pile up
        side.normalize().multiplyScalar(w);
        pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
        tint.push(...hue, ...hue);
        q.push(-1, run, gas ? -1 : 0, l * flat, 1, run, gas ? -1 : 0, l * flat);
        if (i < n) { const b = base + i * 2; index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      });
    }
    for (const { p, r, light, hue = HAZE, kind = 1, squash = 1, lie } of glows) {
      const base = pos.length / 3;
      see.copy(p).sub(eye).normalize();
      side.set(0, 1, 0).cross(see).normalize();
      way.crossVectors(see, side).multiplyScalar(squash);
      if (lie) { side.set(1, 0, 0); way.set(0, 0, 1); } // lies flat in the ring's own plane
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (side.x * x + way.x * y) * r, p.y + (side.y * x + way.y * y) * r, p.z + (side.z * x + way.z * y) * r); tint.push(...hue); q.push(x, y, kind, light); }
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    m.geometry.dispose();
    m.geometry = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', pos, 3], ['tint', tint, 3], ['q', q, 4]]) m.geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    m.geometry.setIndex(index);
  };
  return { mesh: m, draw, time: m.material.uniforms.uTime };
}

const LAMPS = 4;
/** The charged gas round the fort, `inner` the bubble's radius and `outer` where it is gone: faint, thicker inside, lit up where there is lightning (`uLamp`: place, strength). It lies behind the hulls. */
export function hazeMesh(inner, outer) {
  const u = { uTime: { value: 0 }, uShare: { value: 1 }, uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uEye: { value: new THREE.Vector3() } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(outer, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vAt; uniform float uTime, uShare; uniform vec4 uLamp[${LAMPS}]; uniform vec3 uEye;
      float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 d = normalize(vAt - uEye);
        float b = dot(uEye, d), c = dot(uEye, uEye) - ${(outer * outer).toFixed(1)}, q = sqrt(max(0.0, b * b - c)), t0 = max(0.0, -b - q), t1 = -b + q, w = (t1 - t0) / 22.0, sum = 0.0;
        float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 0; i < 22; i++) {
          vec3 p = uEye + d * (t0 + (float(i) + j) * w);
          float r = length(p * vec3(1.0, 1.35, 1.0)), body = r < ${inner.toFixed(1)} ? 1.0 : 0.6 * pow(max(0.0, 1.0 - (r - ${inner.toFixed(1)}) / ${(outer - inner).toFixed(1)}), 1.6);
          float a = atan(p.x, p.z), lump = n(vec3(p.x, p.y * 1.7, p.z) * 0.014 + vec3(uTime * 0.05, 0.0, 0.0)) * 0.6 + n(p * 0.037 - vec3(0.0, uTime * 0.09, 0.0)) * 0.4;
          float gas = body * smoothstep(0.34, 0.78, lump), lit = 0.00021;
          for (int k = 0; k < ${LAMPS}; k++) lit += uLamp[k].w * 0.0011 * exp(-distance(p, uLamp[k].xyz) / 55.0);
          sum += gas * lit * w;
        }
        gl_FragColor = vec4(vec3(0.72, 0.83, 1.0) * sum * uShare, 1.0);
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 3;
  return { mesh: m, u };
}

const HITS = 6;
/** The bubble, in the game's shield blue: seen by its edge and by slow veins over it; a ring runs out where a shot lands. `uThin` (0 to 1) wears it, `uPatch` (place, reach) gutters. `burst` 0 to 1 tears it open. */
export function bubbleMesh(radius) {
  const u = { uTime: { value: 0 }, uBurst: { value: 0 }, uThin: { value: 0 }, uPatch: { value: new THREE.Vector4() }, uShare: { value: 1 }, uTone: { value: new THREE.Color(0x5fd0ff) }, uHit: { value: Array.from({ length: HITS }, () => new THREE.Vector4(0, 0, 0, -1)) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vAt, vN, vSee; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vSee = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vAt, vN, vSee; uniform float uTime, uBurst, uShare, uThin; uniform vec4 uPatch; uniform vec3 uTone; uniform vec4 uHit[${HITS}];
      float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        float edge = 1.0 - abs(dot(normalize(vN), normalize(vSee))), slow = n(vAt * 0.022 + uTime * 0.12) * 0.65 + n(vAt * 0.06 - uTime * 0.2) * 0.35;
        float vein = 1.0 - smoothstep(0.0, 0.03, abs(slow - 0.5)), l = 0.006 + 0.26 * pow(edge, 3.6) + 0.03 * vein * (0.25 + edge);
        float ring = 0.0;
        for (int i = 0; i < ${HITS}; i++) if (uHit[i].w >= 0.0) { float d = distance(vAt, uHit[i].xyz), a = uHit[i].w; ring = max(ring, (1.0 - a) * (0.4 * (1.0 - smoothstep(0.0, 6.0, abs(d - a * 46.0))) + 0.22 * (1.0 - smoothstep(0.0, 26.0, d)))); }
        l += ring;
        l *= 1.0 - 0.45 * uThin * (0.6 + 0.8 * slow); // thinner for every coil gone
        if (uPatch.w > 0.0) { // over a coil gone it gutters: a ragged hole that opens and half closes
          float near = 1.0 - smoothstep(0.0, uPatch.w, distance(vAt, uPatch.xyz) + (slow - 0.5) * 60.0), beat = 0.5 + 0.5 * sin(uTime * 7.0 + 5.0 * n(vAt * 0.05)), gap = n(vAt * 0.09 + uTime * 0.5) + 0.35 * beat;
          l *= 1.0 - near * smoothstep(0.35, 0.6, gap); l += near * (0.34 * (1.0 - smoothstep(0.0, 0.04, abs(gap - 0.45))) + 0.05 * step(gap, 0.45));
        }
        if (uBurst > 0.0) { float t = n(vAt * 0.016) * 0.8 + n(vAt * 0.07) * 0.2 - uBurst * 1.15 + 0.12; if (t < 0.0) discard; l = l * (1.0 - uBurst) + 0.8 * (1.0 - smoothstep(0.0, 0.025, t)) * (1.0 - uBurst); }
        gl_FragColor = vec4(uTone * l * uShare, 1.0);
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 4;
  return { mesh: m, u };
}
