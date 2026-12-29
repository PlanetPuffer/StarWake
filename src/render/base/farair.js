// The air between Cairn and what stands in orbit over it (your satellite, their cruiser), as the ground sees them: all that is drawn of a hull, its shadows and its lights with its
// paint, is taken toward the colour of the sky it stands in. Paint alone taken so leaves the shadows black, and a hull with black shadows looks near, whatever its size.
import * as THREE from 'three';

const SKY = [new THREE.Color(0x6a8fca), new THREE.Color(0x131f42)], THICK = [0.56, 0.58]; // the sky's colour up there and the share of a hull it takes, by day and by night

/** `material` (a ship's or a cruiser's: its uniforms in `userData.u`), whose own patch stays, seen through that air: `hour(n)` sets it for the hour, `n` from day (0) to night (1). */
export function throughAir(material) {
  const patch = material.onBeforeCompile, key = material.customProgramCacheKey, uAir = { value: SKY[0].clone() }, uThick = { value: THICK[0] };
  Object.assign(material.userData.u, { uAir, uThick });
  material.fog = false;
  material.onBeforeCompile = (shader) => {
    patch.call(material, shader);
    shader.fragmentShader = `uniform vec3 uAir; uniform float uThick;\n${shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uAir, uThick);')}`;
  };
  material.customProgramCacheKey = () => `${key.call(material)} far`;
  return { hour(n) { uAir.value.copy(SKY[0]).lerp(SKY[1], n); uThick.value = THICK[0] + (THICK[1] - THICK[0]) * n; } };
}
