// What your ship throws up flying low: dust, snow, ash or spray off the ground under you, hanging behind. A fixed ring of
// soft puffs in one draw, each let go from the ground below and grown, blown and faded in the shader.
import * as THREE from 'three';

const PUFFS = 150, LIFE = 2.6, HIGH = 48;
const AIR = {
  rocky: [[0.5, 0.47, 0.4], 0.3], ice: [[0.86, 0.91, 0.97], 0.42], desert: [[0.74, 0.52, 0.32], 0.4], lava: [[0.2, 0.15, 0.14], 0.45], ocean: [[0.86, 0.93, 0.97], 0.4], alien: [[0.42, 0.3, 0.5], 0.3],
};
export function createWake(terrain, sunDir) {
  const at = new Float32Array(PUFFS * 3), born = new Float32Array(PUFFS * 3).fill(-99), g = new THREE.BufferGeometry(), [color, most] = AIR[terrain.plan.biome];
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('born', new THREE.BufferAttribute(born, 3)); // when, how thick, its own luck
  const water = terrain.plan.biome === 'ocean' ? 1 : 0;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uTall: { value: 1000 }, uColor: { value: new THREE.Color(...color) }, uWind: { value: new THREE.Vector2(Math.cos(terrain.plan.wind), Math.sin(terrain.plan.wind)) } },
    vertexShader: /* glsl */ `attribute vec3 born; uniform float uTime, uTall; uniform vec2 uWind; varying float vThick, vLuck;
      void main() { float t = (uTime - born.x) / ${LIFE.toFixed(1)}; vec3 p = position; p.xz += uWind * t * 7.0; p.y += ${water ? '9.0 * t - 11.0 * t * t' : '1.5 + 6.0 * sqrt(max(t, 0.0))'};
        vThick = t < 0.0 || t > 1.0 ? 0.0 : born.y * smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.6); vLuck = born.z;
        vec4 q = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; vThick *= smoothstep(6.0, 22.0, -q.z);
        gl_PointSize = vThick <= 0.0 ? 0.0 : min(420.0, uTall * projectionMatrix[1][1] * (${water ? '1.6 + 5.5' : '3.0 + 15.0'} * sqrt(max(t, 0.0))) * (0.7 + 0.6 * born.z) / -q.z); }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; varying float vThick, vLuck;
      void main() { vec2 d = gl_PointCoord - 0.5; float a = atan(d.y, d.x), r = length(d) * 2.0 * (1.0 + 0.16 * sin(a * 3.0 + vLuck * 40.0) + 0.1 * sin(a * 7.0 + vLuck * 90.0));
        gl_FragColor = vec4(uColor * (0.75 + 0.4 * (0.5 - gl_PointCoord.y)), vThick * smoothstep(1.0, 0.15, r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  let next = 0, last = null, owed = 0;
  return {
    points,
    update(time, ship, tall) {
      material.uniforms.uTime.value = time; material.uniforms.uTall.value = tall / 2;
      const p = ship.position, ground = terrain.surfaceAt(p.x, p.z), over = p.y - ground, dt = last === null ? 0 : Math.max(0, Math.min(0.1, time - last)), speed = ship.velocity.length();
      last = time;
      const thick = Math.max(0, 1 - over / HIGH) * Math.min(1, Math.max(0, speed - 25) / 60);
      owed = thick > 0.02 ? owed + dt * 56 : 0;
      for (; owed >= 1; owed--) {
        const u = Math.random(), side = (Math.random() - 0.5) * 9, back = u * speed * dt + 6, x = p.x - (ship.velocity.x / (speed || 1)) * back - (ship.velocity.z / (speed || 1)) * side, z = p.z - (ship.velocity.z / (speed || 1)) * back + (ship.velocity.x / (speed || 1)) * side;
        at.set([x, terrain.surfaceAt(x, z), z], next * 3); born.set([time, most * thick, Math.random()], next * 3);
        next = (next + 1) % PUFFS;
        g.attributes.position.needsUpdate = g.attributes.born.needsUpdate = true;
      }
    },
    dispose() { g.dispose(); material.dispose(); },
  };
}
