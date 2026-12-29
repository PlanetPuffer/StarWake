// The sky of a nebula in its uneven gas (fog.js), in place of src/render/backdrop.js in the mockup's build.
import { FOG_AT, bakeGas } from './fog.js';
import * as today from '../../../src/render/backdrop.js';

export function createBackdrop(nebula, seed, gate) {
  const made = today.createBackdrop(nebula, seed, gate), m = made.object.material;
  if (FOG_AT) m.fragmentShader = m.fragmentShader.replace('varying vec3 vDir;', `varying vec3 vDir;\n${FOG_AT}`).replace('mix(gl_FragColor.rgb, fogColor, fogged)', 'fogDensity > 0.0 ? mix(gl_FragColor.rgb * (0.5 + 0.7 * gasAt(dir)), fogAt(dir, fogColor), fogged) : gl_FragColor.rgb');
  if (!FOG_AT) return made;
  return { ...made, bake(renderer) { made.bake(renderer); bakeGas(renderer, nebula.colors[0] * 3 + nebula.colors[1] + seed % 4096); } };
}
