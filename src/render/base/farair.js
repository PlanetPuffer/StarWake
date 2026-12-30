// The air between the ground (Cairn's, or a planet's) and what stands in orbit over it (your satellite, theirs, their cruiser), as the ground sees them: all that is drawn of a hull, its shadows and its lights with its
// paint, is taken toward the colour of the sky it stands in. Paint alone taken so leaves the shadows black, and a hull with black shadows looks near, whatever its size.
import * as THREE from 'three';

const SKY = [new THREE.Color(0x6a8fca), new THREE.Color(0x131f42)], THICK = [0.56, 0.58]; // the sky's colour up there and the share of a hull it takes, by day and by night
// three's fog, less of it the more of the air a body still wears (`vAir`)
const FOG = THREE.ShaderChunk.fog_fragment.replace('fogFactor );', 'fogFactor * ( 1.0 - vAir ) );');
if (!FOG.includes('vAir')) throw new Error("three's fog chunk no longer mixes by fogFactor");

/** The air of `sky` ([by day, by night]; Cairn's own unless said), `thick` the share of it taken, before `material` (a ship's or a cruiser's: its uniforms in `userData.u`), whose own patch stays, seen through that air: `hour(n)` sets it for the hour, `n` from day (0) to night (1).
 * `fades`: for an InstancedMesh come out of that air into the ground's fog, each instance by the share in its attribute `air` (1 all air, 0 all fog). */
export function throughAir(material, sky = SKY, thick = THICK, fades = false) {
  const patch = material.onBeforeCompile, key = material.customProgramCacheKey, uAir = { value: sky[0].clone() }, uThick = { value: thick[0] };
  Object.assign(material.userData.u, { uAir, uThick });
  if (!fades) material.fog = false;
  material.onBeforeCompile = (shader) => {
    patch.call(material, shader);
    if (fades) shader.vertexShader = `attribute float air; varying float vAir;\n${shader.vertexShader.replace('#include <project_vertex>', 'vAir = air;\n#include <project_vertex>')}`;
    shader.fragmentShader = `uniform vec3 uAir; uniform float uThick;${fades ? ' varying float vAir;' : ''}\n${shader.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uAir, uThick${fades ? ' * vAir' : ''});`)}`;
    if (fades) shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', FOG);
  };
  material.customProgramCacheKey = () => `${key.call(material)} ${fades ? 'fading' : 'far'}`;
  return { hour(n) { uAir.value.copy(sky[0]).lerp(sky[1], n); uThick.value = thick[0] + (thick[1] - thick[0]) * n; } };
}
