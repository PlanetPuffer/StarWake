// A nebula's cloud banks: big soft sprites in the sky's colours that sway
// slowly and turn in place. They are fogged, so distant banks melt into the gas.
import * as THREE from 'three';
import { cloudTexture } from './textures.js';

const SWAY = 40; // units each bank drifts to either side

export function createClouds(clouds, colors) {
  const group = new THREE.Group();
  const a = new THREE.Color(colors[0]), b = new THREE.Color(colors[1]);
  const banks = clouds.map((c, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTexture(), color: a.clone().lerp(b, c.tint), transparent: true, opacity: c.opacity, depthWrite: false,
    }));
    sprite.scale.setScalar(c.radius * 2);
    sprite.position.fromArray(c.pos);
    group.add(sprite);
    return { sprite, base: sprite.position.clone(), spin: c.spin, phase: i * 1.7 };
  });
  return {
    object: group,
    update(time) {
      for (const { sprite, base, spin, phase } of banks) {
        sprite.position.set(
          base.x + Math.sin(time * 0.05 + phase) * SWAY,
          base.y + Math.sin(time * 0.035 + phase * 1.3) * SWAY * 0.3,
          base.z + Math.cos(time * 0.045 + phase) * SWAY,
        );
        sprite.material.rotation = phase + time * spin;
      }
    },
    dispose() {
      for (const { sprite } of banks) sprite.material.dispose();
    },
  };
}
