// The Beam carbine's beam (the new primaries design, §5): one ribbon from your ship's nose to where its last tick
// stopped, and a glow at each end, both made once and shown or hidden. Its ticks are not drawn: this is. It runs along
// your ship as it turns, so it follows your aim between ticks with no ray of its own. It opens thin and pale, widens to
// a white-hot core as the gun warms, and thins and fades as it drains. It is laid over the picture, not added to it,
// with a deep blue edge, so it reads over bright ice as over dark space. Show only: it reads the sim and writes nothing.
import * as THREE from 'three';

const PIECES = 24;
// Half widths: this much in world units, and this much of the distance from the eye (so it never thins to nothing far
// off), at full warmth; cold it is COLD of that.
const WIDE = 0.6, WIDE_FAR = 0.0055, COLD = 0.28;
const RUSH = 4000; // how fast a new beam runs out to its end (the tick's own speed)
const RISE = 0.05; // seconds it takes to open
const GLOW = 1.1, GLOW_FAR = 0.006, ROOT = 0.6; // the end's glow, its half width as the ribbon's; the root's, this share of it

// Only the thin warm core is brighter than the bloom's threshold: more, and High washes the beam to white, which is
// lost over ice and glares over space.
const EDGE = new THREE.Color(0x0c2f6e);   // deep blue: what tells against ice
const BODY = new THREE.Color(0x2f8fe8);   // the Compact's azure
const PALE = new THREE.Color(0x74bcf0);   // cold: pale and thin
const CORE = new THREE.Color(0xd8f2ff);   // white-hot, warm

const ribbonVertex = /* glsl */ `
  uniform vec3 start, along;
  uniform float span, width, widthFar;
  varying float across, run;
  void main() {
    across = position.x;
    run = position.z * span;
    vec3 p = start + along * run;
    vec3 eye = cameraPosition - p;
    vec3 side = normalize(cross(along, eye) + vec3(1e-6));
    p += side * position.x * (width + widthFar * length(eye));
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const ribbonFragment = /* glsl */ `
  uniform vec3 edge, body, pale, core;
  uniform float heat, fade, time, span, hit;
  varying float across, run;
  void main() {
    float r = abs(across);
    float hot = 1.0 - smoothstep(0.06, 0.1 + 0.24 * heat, r);
    float mid = 1.0 - smoothstep(0.38, 0.64, r);
    float rim = 1.0 - smoothstep(0.72, 1.0, r);
    // slow bands running out along it (about two a second at any point: a flow, never a flicker)
    float flow = 0.9 + 0.1 * sin(run * 0.11 - time * 13.0);
    vec3 tone = mix(pale, body, heat) * flow;
    vec3 c = mix(edge, tone, mid);
    c = mix(c, mix(pale, core, heat * heat), hot); // the white core is the sign it has warmed
    float a = rim * mix(0.75, 0.95, mid);
    a *= mix(1.0, 1.0 - smoothstep(span * 0.86, span, run), 1.0 - hit); // one that met nothing runs out
    gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * fade);
  }
`;

const glowVertex = /* glsl */ `
  uniform vec3 ends[2];
  uniform vec2 sizes;
  uniform float widthFar;
  attribute float which;
  varying vec2 at;
  void main() {
    at = position.xy;
    int i = int(which);
    vec4 p = viewMatrix * vec4(ends[i], 1.0);
    p.xy += position.xy * (sizes[i] + widthFar * -p.z * step(0.001, sizes[i]));
    gl_Position = projectionMatrix * p;
  }
`;
const glowFragment = /* glsl */ `
  uniform vec3 edge, body, core;
  uniform float heat, fade;
  varying vec2 at;
  void main() {
    float r = length(at);
    float hot = 1.0 - smoothstep(0.1, 0.45, r);
    float halo = 1.0 - smoothstep(0.2, 1.0, r);
    vec3 c = mix(mix(edge, body, halo), core, hot * heat);
    gl_FragColor = vec4(c, halo * 0.8 * fade);
  }
`;

export function createCarbineBeam(scene) {
  const at = [], index = [];
  for (let k = 0; k <= PIECES; k++) at.push(-1, 0, k / PIECES, 1, 0, k / PIECES);
  for (let k = 0; k < PIECES; k++) index.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
  const ribbonShape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  ribbonShape.setIndex(index);
  const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
  const glowShape = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute([...quad, ...quad], 3))
    .setAttribute('which', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1));
  glowShape.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);

  const shared = {
    edge: { value: EDGE }, body: { value: BODY }, pale: { value: PALE }, core: { value: CORE },
    heat: { value: 0 }, fade: { value: 0 },
  };
  const uniforms = {
    ...shared, start: { value: new THREE.Vector3() }, along: { value: new THREE.Vector3(0, 0, -1) }, span: { value: 0 },
    width: { value: WIDE }, widthFar: { value: WIDE_FAR }, time: { value: 0 }, hit: { value: 0 },
  };
  const glows = {
    ...shared, ends: { value: [new THREE.Vector3(), new THREE.Vector3()] }, sizes: { value: new THREE.Vector2() }, widthFar: { value: GLOW_FAR },
  };
  const layer = (name, geometry, u, vertexShader, fragmentShader) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 2; // over what else is see-through there
    scene.add(mesh);
    return mesh;
  };
  const ribbon = layer('carbineBeam', ribbonShape, uniforms, ribbonVertex, ribbonFragment);
  const glow = layer('carbineBeamGlow', glowShape, glows, glowVertex, glowFragment);

  // The last tick, in your ship's own frame: the gun it left, the way to where it stopped, and how far.
  const muzzle = new THREE.Vector3(), way = new THREE.Vector3(0, 0, -1), inverse = new THREE.Quaternion(), world = new THREE.Vector3();
  let reach = 0, shown = 0, open = 0, live = false, met = false;

  return {
    /** A tick fired from `pos` along `dir` (world) by the ship flying as `flight`, reaching `range`. */
    shot(pos, dir, range, flight) {
      inverse.copy(flight.quaternion).invert();
      muzzle.copy(pos).sub(flight.position).applyQuaternion(inverse);
      if (live) return; // a beam already open takes its way from where its ticks stop
      live = true;
      met = false;
      way.copy(dir).applyQuaternion(inverse);
      reach = range;
      shown = 0;
    },
    /** A tick's end (a record of projectiles.js `strikes`, yours and not turned back): the beam lands there. */
    strike({ to, hit }, flight) {
      if (!live) return;
      world.copy(muzzle).applyQuaternion(flight.quaternion).add(flight.position);
      way.copy(to).sub(world);
      reach = way.length();
      if (reach < 1e-3) return;
      way.divideScalar(reach).applyQuaternion(inverse.copy(flight.quaternion).invert());
      met = hit;
    },
    /**
     * A frame on: `gun` your primary (null: not the carbine, or nothing to show), `pose` your ship as drawn, `nose` how
     * far ahead of its middle the beam leaves it.
     */
    update(dt, gun, pose, nose) {
      if (gun?.held && live) open = Math.min(1, open + dt / RISE);
      else open = gun ? Math.max(0, open - dt / gun.stats.warmDown) : 0;
      if (open === 0 && !gun?.held) live = false;
      ribbon.visible = glow.visible = open > 0;
      if (open === 0) return;
      const heat = gun.ramp, warm = COLD + (1 - COLD) * heat;
      shown = Math.min(reach, shown + RUSH * dt);
      uniforms.along.value.copy(way).applyQuaternion(pose.quaternion);
      // from the nose on, along the tick's own line: what lies between the gun and the nose is in the ship
      const skip = Math.min(shown, Math.max(0, nose + muzzle.z));
      uniforms.start.value.copy(muzzle).applyQuaternion(pose.quaternion).add(pose.position).addScaledVector(uniforms.along.value, skip);
      uniforms.span.value = shown - skip;
      uniforms.width.value = WIDE * warm * open;
      uniforms.widthFar.value = WIDE_FAR * warm * open;
      uniforms.hit.value = met && shown === reach ? 1 : 0;
      uniforms.time.value = (uniforms.time.value + dt) % 1000;
      shared.heat.value = heat;
      shared.fade.value = open;
      glows.ends.value[0].copy(uniforms.start.value);
      glows.ends.value[1].copy(uniforms.start.value).addScaledVector(uniforms.along.value, uniforms.span.value);
      const size = GLOW * warm;
      glows.sizes.value.set(size * ROOT, uniforms.hit.value ? size : 0);
      glows.widthFar.value = GLOW_FAR * warm;
    },
    dispose() {
      for (const mesh of [ribbon, glow]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
