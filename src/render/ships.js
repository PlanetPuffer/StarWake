// Turns a ShipPlan into a mesh: one merged geometry per material, plus engine
// glows and exhaust flames that the view scales with throttle and boost, and the
// faint shimmer a cloaked ship shows.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glowTexture } from './textures.js';

const GLOW_BOOST = 3.2; // HDR multiplier so glow parts catch the bloom

/** A cloaked ship's opacity at `time`: a faint, uneven flicker between 0.08 and 0.2. */
export function cloakOpacity(time) {
  return 0.14 + 0.06 * Math.sin(time * 11.3) * Math.sin(time * 3.7);
}

/**
 * Open cone from the nozzle (z = 0) back to its tip (z = 1). Vertex colours fade
 * to black along its length, which additive blending draws as nothing, so the
 * exhaust tapers off instead of reading as a solid shape.
 */
function flameGeometry() {
  const g = new THREE.ConeGeometry(0.5, 1, 12, 4, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const fade = (1 - Math.min(1, Math.max(0, p.getZ(i)))) ** 1.6;
    colors.fill(fade, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function shapeGeometry(shape) {
  switch (shape) {
    case 'box': return new THREE.BoxGeometry(1, 1, 1);
    case 'wedge': {
      const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i); // nose at -Z tapers to 30%
        const k = z < 0 ? 0.3 : z > 0 ? 1 : 0.8;
        p.setX(i, p.getX(i) * k);
        p.setY(i, p.getY(i) * (z < 0 ? 0.45 : 1));
      }
      g.computeVertexNormals();
      return g;
    }
    case 'cone': return new THREE.ConeGeometry(0.5, 1, 14).rotateX(-Math.PI / 2);
    case 'cylinder': return new THREE.CylinderGeometry(0.5, 0.5, 1, 14).rotateX(Math.PI / 2);
    case 'sphere': return new THREE.SphereGeometry(0.5, 18, 12);
    default: throw new Error(`unknown ship shape ${shape}`);
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

function placed(part, mirrored) {
  const g = shapeGeometry(part.shape);
  if (g.index === null) throw new Error('ship parts must be indexed');
  const [rx, ry, rz] = part.rot;
  _e.set(rx, mirrored ? -ry : ry, mirrored ? -rz : rz);
  _q.setFromEuler(_e);
  _p.set(mirrored ? -part.pos[0] : part.pos[0], part.pos[1], part.pos[2]);
  _s.fromArray(part.size);
  return g.applyMatrix4(_m.compose(_p, _q, _s));
}

function materialsFor(palette) {
  return {
    body: new THREE.MeshStandardMaterial({ color: palette.body, metalness: 0.55, roughness: 0.42, flatShading: true }),
    accent: new THREE.MeshStandardMaterial({ color: palette.accent, metalness: 0.3, roughness: 0.5, flatShading: true }),
    dark: new THREE.MeshStandardMaterial({ color: palette.dark, metalness: 0.6, roughness: 0.65, flatShading: true }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(palette.glow).multiplyScalar(GLOW_BOOST), toneMapped: false }),
  };
}

export function buildShipMesh(plan, palette) {
  const group = new THREE.Group();
  const byMaterial = { body: [], accent: [], dark: [], glow: [] };
  for (const part of plan.parts) {
    byMaterial[part.material].push(placed(part, false));
    if (part.mirror) byMaterial[part.material].push(placed(part, true));
  }
  const materials = materialsFor(palette);
  const geometries = [];
  for (const [key, list] of Object.entries(byMaterial)) {
    if (list.length === 0) continue;
    const merged = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    geometries.push(merged);
    group.add(new THREE.Mesh(merged, materials[key]));
  }

  const glowColor = new THREE.Color(palette.glow);
  const engines = plan.engines.map((e) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: glowColor.clone().multiplyScalar(0.55),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, // fog tints additive glows into haze
    }));
    sprite.position.fromArray(e);
    group.add(sprite);
    const flame = new THREE.Mesh(flameGeometry(), new THREE.MeshBasicMaterial({
      color: glowColor.clone().multiplyScalar(1.3), vertexColors: true,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false,
    }));
    flame.position.fromArray(e);
    group.add(flame);
    return { sprite, flame };
  });

  const engineSize = plan.radius * 0.38;
  group.userData = {
    /** throttle 0..1, boost 0..1 */
    setEngines(throttle, boost) {
      const heat = 0.35 + throttle * 0.65 + boost * 0.8;
      for (const { sprite, flame } of engines) {
        sprite.scale.setScalar(engineSize * (1.0 + heat * 0.9));
        flame.scale.set(engineSize * 0.65, engineSize * 0.65, engineSize * (0.5 + throttle * 1.6 + boost * 3.5));
      }
    },
    setGlow(level) {
      materials.glow.color.setHex(palette.glow).multiplyScalar(GLOW_BOOST * (0.6 + level * 2.4));
    },
    /** Draw the hull at `opacity` (1: solid, as built). Below 1 it is see-through and the engines are dark. */
    setCloak(opacity) {
      const see = opacity < 1;
      for (const mat of Object.values(materials)) {
        if (mat.transparent !== see) {
          mat.transparent = see;
          mat.depthWrite = !see;
          mat.needsUpdate = true;
        }
        mat.opacity = see ? opacity : 1;
      }
      for (const { sprite, flame } of engines) sprite.visible = flame.visible = !see;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      Object.values(materials).forEach((mat) => mat.dispose());
      for (const { sprite, flame } of engines) {
        sprite.material.dispose();
        flame.geometry.dispose();
        flame.material.dispose();
      }
    },
  };
  group.userData.setEngines(0.5, 0);
  return group;
}
