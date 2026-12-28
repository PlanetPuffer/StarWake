// The ship nobody knows, as the dock shows it (docs/superpowers/specs/2026-12-28-starwake-own-ability-design.md): its
// real outline and nothing else, black whatever light falls on it, before a faint haze that only the outline is seen
// against. Each chapter of the story done lets one more thing of it out of the black (`stage`, 0 to 5): a gold breath
// inside it, a thin rim of light along one wing, its engines' glow, the two bands of its wake, the seams of its plates.
// Won, the black peels off it from the nose back, a gold edge running before it (`peel`). Show only.
import * as THREE from 'three';
import { get, kitScale, specOf } from './kitbuild.js';

const BREATH = 5.5;          // seconds a breath
const LINE_ANGLE = 24;       // degrees between faces before a seam is drawn
const GOLD = new THREE.Color(0xffa83c), PALE = new THREE.Color(0xffe2b0);
const LIFT_TIME = 3;         // seconds the black takes to peel off, a moment held first
const HELD = 0.22;           // …this share of it

const vertex = /* glsl */ `
  varying vec3 at;
  varying vec2 off; // from the ship's middle, as the eye has it
  void main() {
    at = position;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.8, 1.0);
    off = seen.xy / seen.z * middle.z - middle.xy;
    gl_Position = projectionMatrix * seen;
  }
`;
// The outline alone: the hull drawn a hair larger, before the black, which covers all of it but its edge.
const rimVertex = /* glsl */ `
  varying float wing;
  void main() {
    wing = smoothstep(2.2, 4.8, position.x);
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    seen.xy += normalize(normalMatrix * normal + vec3(1e-5)).xy * 0.075;
    gl_Position = projectionMatrix * seen;
  }
`;
const rimFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float strength;
  varying float wing;
  void main() {
    if (wing < 0.02) discard;
    gl_FragColor = vec4(tint, strength * wing);
    #include <colorspace_fragment>
  }
`;
const shroudFragment = /* glsl */ `
  uniform float breath, edge, nose, tail;
  uniform vec3 gold;
  varying vec3 at;
  varying vec2 off;
  float jag(vec2 p) { return sin(p.x * 3.1) * sin(p.y * 4.3 + 1.7) + 0.5 * sin(p.x * 7.7 + p.y * 5.9); }
  void main() {
    float from = mix(nose - 1.0, tail + 1.0, edge) + 0.35 * jag(at.xy * 0.9 + at.z * 0.3);
    if (edge > 0.0 && at.z < from) discard; // peeled off already
    vec3 c = gold * breath * exp(-dot(off, off) * 0.16); // by where it is in the picture alone, so nothing of the hull is told by it
    if (edge > 0.0) c += gold * 2.6 * smoothstep(0.7, 0.0, at.z - from);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;
const glowFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float strength;
  varying vec2 spot;
  void main() {
    float r = length(spot);
    gl_FragColor = vec4(tint, strength * pow(max(0.0, 1.0 - r), 2.2));
    #include <colorspace_fragment>
  }
`;
const glowVertex = /* glsl */ `
  uniform vec2 size;
  varying vec2 spot;
  void main() {
    spot = position.xy;
    vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); // turned to the eye
    seen.xy += position.xy * size;
    gl_Position = projectionMatrix * seen;
  }
`;
const bandFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float strength;
  varying vec2 spot;
  void main() {
    float along = spot.x, across = abs(spot.y);
    gl_FragColor = vec4(tint, strength * (1.0 - across * across) * pow(max(0.0, 1.0 - along), 1.6) * smoothstep(0.0, 0.05, along));
    #include <colorspace_fragment>
  }
`;
const bandVertex = /* glsl */ `
  varying vec2 spot;
  void main() {
    spot = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const lit = (fragmentShader, vertexShader, uniforms, more = {}) => new THREE.ShaderMaterial({
  vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...more,
});

/**
 * `plan`'s ship as a mystery at `stage` (see above): `{ object, step(dt), peel(share) }`. `step` breathes it; `peel` takes
 * the black off it, `share` 0 (whole) to 1 (gone), for the ship itself to stand there under it. Everything in it is its
 * own, for the dock to dispose of.
 */
export function createMysteryShip(plan, stage) {
  const { geometry } = get(specOf(plan), true), object = new THREE.Group();
  const ship = new THREE.Group(); // in the kit's units
  ship.scale.setScalar(kitScale(plan));
  const hull = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) hull.setAttribute(name, geometry.attributes[name].clone());
  hull.computeBoundingBox();
  const { min, max } = hull.boundingBox;
  const shroud = {
    breath: { value: 0 }, edge: { value: 0 }, nose: { value: min.z }, tail: { value: max.z },
    gold: { value: GOLD },
  };
  const black = new THREE.Mesh(hull, new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: shroudFragment, uniforms: shroud, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, transparent: true }));
  black.renderOrder = -0.25; // over its own outline, under all that is lit
  ship.add(black);

  const extras = []; // what has come out of the black, each fading as it peels: [its strength's uniform, how strong]
  const add = (mesh, strength, full, parent = object) => { extras.push([strength, full]); parent.add(mesh); return mesh; };
  const quad = () => new THREE.PlaneGeometry(2, 2);
  const glow = (tint, size, full) => {
    const strength = { value: full };
    return add(new THREE.Mesh(quad(), lit(glowFragment, glowVertex, { tint: { value: tint }, size: { value: new THREE.Vector2(...size) }, strength })), strength, full);
  };
  const haze = glow(new THREE.Color(0x56657e), [plan.radius * 1.5, plan.radius * 1.1], 0.34); // behind it, so that the black is seen at all
  haze.renderOrder = -1;
  haze.material.depthTest = false;
  if (stage >= 2) {
    const strength = { value: 0.8 };
    const rim = add(new THREE.Mesh(hull, lit(rimFragment, rimVertex, { tint: { value: PALE }, strength }, { blending: THREE.NormalBlending, depthTest: false })), strength, 0.8, ship);
    rim.renderOrder = -0.5;
  }
  if (stage >= 3) for (const [x, y, z] of plan.engines) glow(GOLD, [plan.radius * 0.13, plan.radius * 0.13], 0.75).position.set(x, y, z + 0.25);
  if (stage >= 4) {
    for (const side of [-1, 1]) {
      const band = new THREE.PlaneGeometry(1, 1), at = band.attributes.position, uv = band.attributes.uv, long = plan.radius * 2.6, wide = plan.radius * 0.035;
      for (let i = 0; i < 4; i++) { // flat, from the wingtip back
        const along = uv.getX(i), across = uv.getY(i) * 2 - 1;
        at.setXYZ(i, side * plan.radius * 0.83 + across * wide, 0, plan.radius * 0.6 + along * long);
        uv.setXY(i, along, across);
      }
      const strength = { value: 0.3 };
      add(new THREE.Mesh(band, lit(bandFragment, bandVertex, { tint: { value: GOLD }, strength })), strength, 0.3);
    }
  }
  if (stage >= 5) {
    const seams = new THREE.LineSegments(new THREE.EdgesGeometry(hull, LINE_ANGLE), new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.32, depthWrite: false }));
    seams.scale.setScalar(1.002);
    seams.name = 'seams';
    ship.add(seams);
    extras.push([{ set value(v) { seams.material.opacity = v; } }, 0.32]);
  }
  object.add(ship);
  let t = 0;
  return {
    object,
    step(dt) {
      t += dt;
      shroud.breath.value = stage >= 1 ? 0.025 + 0.12 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / BREATH)) ** 2 : 0;
    },
    peel(share) {
      shroud.edge.value = share;
      for (const [strength, full] of extras) strength.value = full * Math.max(0, 1 - 1.6 * share);
      black.visible = share < 1;
    },
  };
}

/** How far the black has peeled `t` seconds after it began (0 to 1): held a moment, then off in one slow stroke. */
export const peeled = (t) => { const k = Math.min(1, Math.max(0, t / LIFT_TIME - HELD) / (1 - HELD)); return k * k * (3 - 2 * k); };
