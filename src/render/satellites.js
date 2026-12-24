// Derelict satellites: three dead designs, each drawn as one InstancedMesh, and their slow-blinking white lights as one
// more. Every part sits inside the unit sphere, the sim's collision sphere before instance scaling, so what you see is
// what you hit. Instances follow the sim's derelicts (the rocks with a `satellite` design) and vanish once broken. The one
// that holds a recording (sim/voyage.js) has a slow amber light in place of its white one, one mesh more where there is one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { SATELLITE_DESIGNS } from '../gen/satellites.js';

const HULL = new THREE.Color(0x6a6e74), DARK = new THREE.Color(0x3a3d42), FOIL = new THREE.Color(0x8a7342), PANEL = new THREE.Color(0x2c3550);
const SCORCH = new THREE.Color(0x2a2522); // a corona's derelicts are burnt nearly black
export const BLINK_EVERY = 2.4, BLINK_ON = 0.25; // seconds: each light flashes this briefly once a cycle…
export const BLINK_STAGGER = 0.37; // …each derelict's this much later than the one before
const LIGHT_SIZE = 0.09;                  // in the satellite's radius
const AMBER = 0xffb24a;                   // the HUD's --hull, which its bracket wears
const AMBER_EVERY = 3.6, AMBER_ON = 1.8;  // seconds: it swells and dies away over the second, once every first
const AMBER_SIZE = 0.13, AMBER_GLOW = 6;  // its light in the satellite's radius, and its glow in the light's
const AMBER_LEAST = 0.035;                 // its glow is never less than this much of its distance across, so it is seen from afar

/** How bright the amber light is at `time`, 0 to 1. */
export const amberAt = (time) => {
  const t = (time % AMBER_EVERY) / AMBER_ON;
  return t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
};

/** The amber light of a recording's satellite: a bright point in a soft round glow, facing `camera`. */
function createAmberLight() {
  const material = new THREE.ShaderMaterial({
    uniforms: { shade: { value: new THREE.Color(AMBER) }, on: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 shade; uniform float on; varying vec2 vAt;
      void main() {
        float r = length(vAt), glow = pow(max(0.0, 1.0 - r), 2.5), point = smoothstep(0.24, 0.14, r);
        gl_FragColor = vec4(shade * (glow * 0.7 + point * 1.6) * on, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    show(at, radius, time, camera) {
      const on = amberAt(time);
      mesh.visible = on > 0;
      material.uniforms.on.value = on;
      mesh.position.copy(at);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.setScalar(Math.max(radius * AMBER_SIZE * AMBER_GLOW, AMBER_LEAST * at.distanceTo(camera.position)));
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

/** `geometry` (made non-indexed) painted `shade`, each triangle varied a little by `rng`, its uvs dropped. */
function paint(geometry, shade, rng) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const colors = new Float32Array(g.attributes.position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < g.attributes.position.count; i += 3) {
    c.copy(shade).multiplyScalar(rng.range(0.8, 1.1));
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

const placed = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);

/** The parts of one design, each inside the unit sphere, and where its light sits. */
function designParts(design, rng) {
  switch (design) {
    case 'bus': return { // a foil-wrapped box with two panel wings folded half shut, and a stub antenna
      parts: [
        paint(new THREE.BoxGeometry(0.62, 0.5, 0.5), FOIL, rng),
        paint(placed(new THREE.BoxGeometry(0.42, 0.02, 0.36), 0.52, 0.1, 0, 0, 0, 0.7), PANEL, rng),
        paint(placed(new THREE.BoxGeometry(0.42, 0.02, 0.36), -0.52, -0.05, 0, 0, 0, 2.6), PANEL, rng),
        paint(placed(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5), 0, 0.42, 0.1), DARK, rng),
      ],
      light: [0, 0.64, 0.1],
    };
    case 'dish': return { // an open dish on a lattice truss, tipped off its mount
      parts: [
        paint(placed(new THREE.SphereGeometry(0.62, 14, 5, 0, Math.PI * 2, 0, 0.75), 0, 0.2, 0, 0.35), HULL, rng),
        paint(placed(new THREE.CylinderGeometry(0.07, 0.1, 0.95, 6), 0, -0.3, 0), DARK, rng),
        paint(placed(new THREE.BoxGeometry(0.34, 0.24, 0.34), 0, -0.72, 0), FOIL, rng),
      ],
      light: [0, -0.86, 0.12],
    };
    default: { // a long boom with a cracked sphere at one end and a small block at the other
      const sphere = new THREE.IcosahedronGeometry(0.34, 1);
      const pos = sphere.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) { // a few dents for the crack
        v.fromBufferAttribute(pos, i);
        if (v.x > 0.15 && v.y > 0) v.multiplyScalar(0.72);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      return {
        parts: [
          paint(placed(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5), 0, 0, 0, 0, 0, Math.PI / 2), DARK, rng),
          paint(placed(sphere, 0.6, 0, 0), HULL, rng),
          paint(placed(new THREE.BoxGeometry(0.2, 0.16, 0.16), -0.72, 0, 0), FOIL, rng),
        ],
        light: [-0.84, 0.06, 0],
      };
    }
  }
}

/** One design's geometry (merged) and where its light sits. */
export function satelliteGeometry(design) {
  const { parts, light } = designParts(design, createRng(SATELLITE_DESIGNS.indexOf(design) + 1));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  return { geometry: geo, light: new THREE.Vector3(...light) };
}

export function createSatellites(sim) {
  const group = new THREE.Group();
  const derelicts = sim.asteroids.filter((a) => a.satellite !== null); // they keep their slots: no piece ever takes one
  const scorched = sim.plan.environment === 'corona';
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.45, side: THREE.DoubleSide });
  const designs = SATELLITE_DESIGNS.map((design) => {
    const { geometry, light } = satelliteGeometry(design);
    const mine = derelicts.filter((a) => a.satellite === design);
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, mine.length));
    mesh.count = mine.length;
    mesh.frustumCulled = false;
    if (scorched) for (let i = 0; i < mine.length; i++) mesh.setColorAt(i, SCORCH);
    group.add(mesh);
    return { mesh, light, mine };
  });
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, derelicts.length));
  lights.count = derelicts.length;
  lights.frustumCulled = false;
  group.add(lights);
  const amber = sim.voyage?.amber ? createAmberLight() : null;
  if (amber) group.add(amber.mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), axis = new THREE.Vector3(), at = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    object: group,
    update(time, camera) {
      let k = 0;
      for (const { mesh, light, mine } of designs) {
        mine.forEach((a, i) => {
          const n = k++;
          if (!a.alive) {
            mesh.setMatrixAt(i, hidden);
            lights.setMatrixAt(n, hidden);
            if (amber && a === sim.voyage.amber) amber.mesh.visible = false;
            return;
          }
          axis.fromArray(a.axis);
          q.setFromAxisAngle(axis, a.spin * time + a.index);
          s.setScalar(a.radius);
          m.compose(a.pos, q, s);
          mesh.setMatrixAt(i, m);
          const on = (time + a.index * BLINK_STAGGER) % BLINK_EVERY < BLINK_ON;
          at.copy(light).applyMatrix4(m);
          if (amber && a === sim.voyage.amber) {
            amber.show(at, a.radius, time, camera);
            lights.setMatrixAt(n, hidden);
            return;
          }
          lights.setMatrixAt(n, on ? m.compose(at, q, s.setScalar(a.radius * LIGHT_SIZE)) : hidden);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      lights.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const { mesh } of designs) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      lights.geometry.dispose();
      lights.material.dispose();
      lights.dispose();
      amber?.dispose();
      material.dispose();
    },
  };
}
