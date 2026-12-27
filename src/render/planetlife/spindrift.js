// Snow blown off the peaks of a rocky planet: soft ribbons down the wind from the crests over the snow line, where the ground falls away behind them.
// Looked for a few squares of land a frame, those near you packed together, so that only they are drawn.
import * as THREE from 'three';
import { createRng, hashSeed } from '../../core/rng.js';
import { radialFog } from '../fog.js';
import { crowd, letGo, slowNoise } from './living.js';

/** The side of the squares looked at, with one ribbon each at most, and tries in each; how far over the mean ground a crest is (grounddetail.js's snow); how far the ground falls behind it, within how far; how long one is; how far off they are drawn; how far from a target's ground. */
export const DRIFT = Object.freeze({ cell: 110, tries: 2, over: 205, falls: 13, within: 26, long: [40, 66], reach: 1000, off: 60 });
const SIDE = 2 * Math.ceil(DRIFT.reach / DRIFT.cell) + 1, MOST = 60, ALONG = 8;
const VERTEX = /* glsl */ `
attribute vec4 aAt, aWay, aHow; uniform float uLifeTime; varying vec4 vRun;
#include <fog_pars_vertex>
void main() { // aAt: its crest, how long it is; aWay: the wind, and its luck; aHow: when it was found
  float along = position.x + 0.5, far = distance(aAt.xz, cameraPosition.xz), luck = aWay.w; vec3 on = aAt.xyz + aWay.xyz * (along * aAt.w - 4.0) + vec3(0.0, 1.0 + 5.0 * along - 11.0 * along * along + 1.6 * sin(uLifeTime * 1.7 + along * 5.0 + luck * 40.0) * along, 0.0);
  vec3 side = normalize(cross(aWay.xyz, on - cameraPosition)); on += side * position.y * (3.0 + 15.0 * along);
  vRun = vec4(along, position.y * 2.0, luck, (1.0 - smoothstep(${(DRIFT.reach * 0.75).toFixed(1)}, ${DRIFT.reach.toFixed(1)}, far)) * smoothstep(20.0, 90.0, far) * smoothstep(0.0, 2.0, uLifeTime - aHow.x));
  vec4 mvPosition = viewMatrix * vec4(on, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uSlow; uniform float uLifeTime; uniform vec3 uLit; varying vec4 vRun;
#include <fog_pars_fragment>
void main() {
  float g = texture2D(uSlow, vec2(vRun.x * 0.32 - uLifeTime * 0.36 + vRun.z * 7.0, vRun.y * 0.11 + vRun.z * 3.0)).g, gust = 0.55 + 0.45 * sin(uLifeTime * 0.5 + vRun.z * 30.0);
  gl_FragColor = vec4(uLit, 0.5 * vRun.w * gust * smoothstep(0.0, 0.08, vRun.x) * pow(max(1.0 - vRun.x, 0.0), 0.8) * (1.0 - vRun.y * vRun.y) * smoothstep(0.25, 0.65, g));
  if (gl_FragColor.a < 0.004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function createSpindrift({ terrain, seed, shared, fought }) {
  const { wind } = terrain.plan, wx = Math.cos(wind), wz = Math.sin(wind), line = terrain.mean + DRIFT.over, plane = new THREE.PlaneGeometry(1, 1, ALONG, 1), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.attributes.position);
  const told = crowd(geometry, MOST), material = radialFog(new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLifeTime: shared.uLifeTime, uSlow: { value: slowNoise() }, uLit: shared.uLit },
  })), mesh = new THREE.Mesh(geometry, material);
  told.set(0, 0, 0, 0, 1, wx, 0, wz, 0, 1e9, 0, 0, 0); // (none found yet: one that never comes up, so that the warm-up draws it)
  geometry.instanceCount = 1;
  mesh.name = 'spindrift';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1.5;
  const held = Array.from({ length: SIDE * SIDE }, () => ({ i: 1 << 30, j: 0, crest: null }));
  const order = held.map((_, k) => ({ a: (k % SIDE) - (SIDE - 1) / 2, b: Math.floor(k / SIDE) - (SIDE - 1) / 2 })).sort((p, q) => Math.hypot(p.a, p.b) - Math.hypot(q.a, q.b)); // the nearest squares first
  /** The highest crest tried in square (i, j), or null. */
  function look(i, j, budget) {
    const r = createRng(hashSeed(seed, 'spindrift', i, j));
    let best = null;
    for (let t = 0; t < DRIFT.tries; t++) {
      const x = (i + r.next()) * DRIFT.cell, z = (j + r.next()) * DRIFT.cell, luck = r.next(), y = terrain.heightAt(x, z);
      budget.left--;
      if (y < line || (best && y < best.y) || fought(x, z, DRIFT.off)) continue;
      budget.left -= 2;
      if (y - terrain.heightAt(x + wx * DRIFT.within, z + wz * DRIFT.within) > DRIFT.falls && y > terrain.heightAt(x - wx * 14, z - wz * 14) - 3) best = { x, y, z, luck, born: shared.uLifeTime.value };
    }
    return best;
  }
  let whole = false, ci = 1 << 30, cj = 0;
  return {
    object: mesh, held,
    update(dt, ship, budget) {
      const i = Math.floor(ship.x / DRIFT.cell), j = Math.floor(ship.z / DRIFT.cell);
      if (whole && i === ci && j === cj) return;
      ci = i; cj = j;
      let changed = false;
      whole = true;
      for (const { a, b } of order) {
        const x = i + a, y = j + b, cell = held[(((y % SIDE) + SIDE) % SIDE) * SIDE + (((x % SIDE) + SIDE) % SIDE)];
        if (cell.i === x && cell.j === y) continue;
        if (budget.left <= 0) { whole = false; break; }
        const old = cell.crest;
        Object.assign(cell, { i: x, j: y, crest: look(x, y, budget) });
        changed ||= Boolean(old || cell.crest);
      }
      if (!changed) return;
      let n = 0;
      for (const { crest: c } of held) if (c && n < MOST) told.set(n++, c.x, c.y, c.z, DRIFT.long[0] + (DRIFT.long[1] - DRIFT.long[0]) * c.luck, wx, 0, wz, c.luck, c.born, 0, 0, 0);
      geometry.instanceCount = n;
      told.send();
    },
    dispose() { geometry.dispose(); plane.dispose(); letGo(material); },
  };
}
