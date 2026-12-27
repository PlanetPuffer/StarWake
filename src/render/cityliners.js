// The freight liners and airships of a city's traffic (sim/citytraffic.js), as they go round and as they come down: two draws of a few bodies,
// on both qualities. One shot down noses over, burning; half way down it breaks in two, and each half is the same body with
// the other's end left undrawn, glowing where it tore.
import * as THREE from 'three';
import { fallen } from '../sim/citytraffic.js';
import { PLACE } from './planetlife/landbodies.js';
import { FILL } from './planetlife/index.js';
import { LAMPS, crowd, lamplight, letGo, living } from './planetlife/living.js';
import { HUES } from './planetlife/overcity.js';
import { airship, liner } from './planetlife/worldbodies.js';

const TORN = { both: `${LAMPS.both} varying vec2 vTorn; varying vec3 vBody;`, glow: `${LAMPS.glow}
  if (vTorn.x != 0.0) { // one half of it: its own end, up to a ragged edge
    float edge = vBody.z * sign(vTorn.x) + 0.9 * sin(vBody.x * 2.3 + vBody.y * 1.7) + 0.6 * sin(vBody.y * 4.1 - vBody.x * 3.0);
    if (edge < 0.0) discard;
    totalEmissiveRadiance += vec3(0.62, 0.3, 0.09) * (1.0 - smoothstep(0.0, 2.6, edge)) * vTorn.y;
  }` };
const PLACED = `${PLACE} vTorn = vec2(aTorn.x, aTorn.y); vBody = position; if (aTorn.y > 0.0) { vColor.rgb *= 0.55; transformed = aAt.xyz + rolled(aTorn.zw) * local * aAt.w; objectNormal = rolled(aTorn.zw) * way; }`;
const ROLLED = `attribute vec4 aTorn; // [which half of it (1 fore, -1 aft, 0 whole), 1: it is coming down; how far it has nosed over and rolled]
mat3 rolled(vec2 a) { mat3 m = standing(); float c = cos(a.x), s = sin(a.x); vec3 f = m[2] * c - m[1] * s, u = m[1] * c + m[2] * s; c = cos(a.y); s = sin(a.y); return mat3(m[0] * c + u * s, u * c - m[0] * s, f); }`;

/** Those of `sim`'s city, in the light of `sun`: `update(time, seen)` each frame, `seen` the sim's time as the frame shows it. */
export function createCityLiners(sim, sun) {
  const { traffic } = sim, uLamps = { value: 0 }, shared = { uLifeTime: { value: 0 } }, group = new THREE.Group(), at = {}, down = {};
  const material = living(shared, { name: 'city liner', fill: FILL, uniforms: { uLamps }, pars: ROLLED, place: PLACED, ...TORN });
  group.name = 'city liners';
  const fleets = [['liner', liner], ['airship', airship]].map(([kind, draw]) => {
    const list = traffic.craft.filter((c) => c.kind === kind), geometry = draw(), told = crowd(geometry, Math.max(1, 2 * list.length)); // (two halves each)
    const torn = new THREE.InstancedBufferAttribute(new Float32Array(8 * Math.max(1, list.length)), 4).setUsage(THREE.DynamicDrawUsage), mesh = new THREE.Mesh(geometry, material);
    geometry.setAttribute('aTorn', torn);
    mesh.name = `city ${kind}s`;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { list, geometry, told, torn, mesh };
  });
  return {
    object: group,
    update(time, seen) {
      shared.uLifeTime.value = time;
      uLamps.value = lamplight(sun);
      for (const { list, geometry, told, torn, mesh } of fleets) {
        let n = 0;
        for (const c of list) {
          const hue = HUES[c.hue % HUES.length], f = c.fall, whole = !f || seen < f.from + f.lasts;
          traffic.whereIs(c, Math.min(seen, c.gone), at); // (once it falls, the way it faced)
          for (let i = 0; i < (whole ? 1 : 2); i++) {
            const fall = whole ? f : f.halves[i];
            if (fall && seen >= c.gone) {
              if (seen > fall.from + fall.lasts) continue;
              fallen(fall, seen, down);
              const t = seen - f.from, own = whole ? 0 : seen - fall.from, way = i ? -1 : 1; // the fore half noses down, the aft one falls back
              torn.setXYZW(n, whole ? 0 : way, 1, 0.07 * t * t * (whole ? 1 : 0) + (whole ? 0 : 0.07 * f.lasts * f.lasts + way * 0.55 * own), (c.index % 2 ? 0.14 : -0.14) * t + 0.3 * own * way);
              told.set(n++, down.x, down.y, down.z, 1, at.ax, 0, at.az, 1, hue.r, hue.g, hue.b, 0);
              continue;
            }
            torn.setXYZW(n, 0, 0, 0, 0);
            told.set(n++, at.x, at.y, at.z, 1, at.ax, 0, at.az, 1, hue.r, hue.g, hue.b, 0);
          }
        }
        mesh.visible = n > 0;
        geometry.instanceCount = n;
        told.send();
        torn.needsUpdate = true;
      }
    },
    dispose() {
      for (const { geometry } of fleets) geometry.dispose();
      letGo(material);
    },
  };
}
