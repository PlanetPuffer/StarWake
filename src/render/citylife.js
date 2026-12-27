// A city's life on screen (docs/superpowers/specs/2026-12-07-city-look-design.md §6 to §9): flying traffic and its lights, the
// city lights, searchlights and steam, five draws at most (three on low), the last three laid out once by citylayout.js. The
// traffic is the sim's (sim/citytraffic.js): the shader flies each craft by the same rule, and is told of one again only when
// something has happened to it. Each frame it is handed the times and the quality; every craft, light, beam and puff moves in
// its vertex shader. Nothing is brighter than the bloom's threshold and nothing is red.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { cloudTexture } from './textures.js';
import { radialFog } from './fog.js';
import { VARIANT } from '../gen/citytraffic.js';
import { CLOSES, SHY } from '../sim/citytraffic.js';
import { COUNTS, KINDS, planLife } from './citylayout.js';

/** The lights' colours, linear, each under 0.68 in luminance (see the test). */
export const COLOURS = Object.freeze({
  head: [0.66, 0.64, 0.56], tail: [0.56, 0.45, 0.3], // warm white behind, never red
  lamp: [0.66, 0.47, 0.25], air: [0.52, 0.55, 0.62], strobe: [0.64, 0.66, 0.68], work: [0.55, 0.52, 0.42],
  beam: [0.55, 0.6, 0.68],
});
const BEAM = { long: 600, foot: 3, mouth: 60, opacity: 0.1, sides: 16 };
// Puffs far wider than the gaps between them, so a plume billows as one body and never reads as beads on a string.
const STEAM = { opacity: 0.3, rise: 120, from: 18, to: 80, spread: 16, last: [6, 9], wind: 6 };
/** How far from the camera Low draws every craft, and by where all but its COUNTS.low.craft of them have faded: farther than your guns reach. */
export const NEAR = Object.freeze({ all: 800, gone: 950 });
/** What a craft that was shot comes apart into, beside the wreck its own place in the list becomes: so many at once, of all that were hit, and so many each. */
const PIECES = Object.freeze({ most: 40, each: 3, fling: 16 });
const WRECK = 3, PLATE = 4, POD = 5; // the bodies of those, after VARIANT's
const FALLS = 10; // added to a body's number: it falls, and what its attributes hold is its fall
const POST = 9; // a street lamp's head over the road (citylayout.js's lamps): its post reaches down this far
const SHUTTLE_SIZE = 2.5;
const BODY = 0xffffff, DARK = 0x30343a, GLASS = 0x45627a;

/** `geo` as a part of a craft of `variant`: its colour, and the light on its faces (`lamp`, null for none). It carries no
 * normals: the craft are flat-shaded, and without them their corners can be shared. */
function part(geo, variant, color, lamp = null) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const n = g.attributes.position.count, c = new THREE.Color(color);
  const fill = (size, value) => new THREE.BufferAttribute(Float32Array.from({ length: n * size }, (_, i) => value[i % size]), size);
  g.setAttribute('color', fill(3, [c.r, c.g, c.b]));
  g.setAttribute('lamp', fill(3, lamp ?? [0, 0, 0]));
  g.setAttribute('part', fill(1, [variant]));
  return g;
}

/** A side profile ([x, y]…, nose toward +x) drawn out `wide` across. */
const hull = (profile, wide) => new THREE.ExtrudeGeometry(new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y))), { depth: wide, bevelEnabled: false })
  .translate(0, 0, -wide / 2);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A lamp's face at (x, y, z), looking forward (`way` 1) or back (-1). */
const face = (x, y, z, way) => new THREE.PlaneGeometry(0.55, 0.3).rotateY((way * Math.PI) / 2).translate(x, y, z);

/**
 * The three craft in one geometry, `part` saying which each corner is of: a car, a hauler with its round pod, a shuttle.
 * Every craft runs every corner (the other two variants' collapse to nothing), so the corners are shared.
 */
export function craftGeometry() {
  const { car, hauler, shuttle } = VARIANT, parts = [];
  const lamps = (variant, front, back, y, z) => {
    // Black but for its light: what a lamp gives off is its colour alone, under the bloom's threshold.
    for (const side of [-z, z]) parts.push(part(face(front, y, side, 1), variant, 0x000000, COLOURS.head), part(face(back, y, side, -1), variant, 0x000000, COLOURS.tail));
  };
  parts.push(
    part(hull([[-2.5, -0.45], [1.9, -0.45], [2.75, -0.05], [1.3, 0.3], [-2.2, 0.5], [-2.75, 0.15]], 2), car, BODY),
    part(hull([[-1.2, 0.3], [1.35, 0.25], [0.5, 0.95], [-0.6, 1]], 1.4), car, GLASS),
    part(box(2.6, 0.25, 0.5, -0.6, -0.35, -1.2), car, DARK), part(box(2.6, 0.25, 0.5, -0.6, -0.35, 1.2), car, DARK),
  );
  lamps(car, 2.76, -2.76, -0.02, 0.6);
  parts.push(
    part(hull([[1, -0.6], [2.6, -0.6], [3, -0.1], [2.2, 0.85], [1, 0.85]], 1.8), hauler, BODY),
    part(hull([[2.22, 0.8], [2.75, 0.18], [2.3, 0.18], [2, 0.6]], 1.85), hauler, GLASS),
    part(new THREE.CylinderGeometry(1.05, 1.05, 3.7, 8).rotateZ(Math.PI / 2).translate(-1.05, 0.2, 0), hauler, 0xb8bcbc),
    part(new THREE.CylinderGeometry(1.12, 1.12, 0.35, 8, 1, true).rotateZ(Math.PI / 2).translate(-1.05, 0.2, 0), hauler, DARK),
    part(box(5.6, 0.3, 0.8, -0.2, -0.75, 0), hauler, DARK),
  );
  lamps(hauler, 3.02, -3.02, -0.2, 0.55);
  // A liner, round and stubby-winged, so it is not taken for a fighter.
  const tube = (r, long, x, y, z, open = false) => new THREE.CylinderGeometry(r, r, long, 6, 1, open).rotateZ(Math.PI / 2).translate(x, y, z);
  parts.push(
    part(tube(0.62, 3.9, -0.35, 0, 0), shuttle, BODY),
    part(new THREE.CylinderGeometry(0.16, 0.62, 1.1, 6, 1, true).rotateZ(-Math.PI / 2).translate(2.15, 0, 0), shuttle, BODY),
    part(tube(0.64, 0.45, 1.25, 0, 0, true), shuttle, GLASS),
    part(box(1.1, 0.14, 3, -0.9, -0.2, 0), shuttle, BODY),
    part(tube(0.28, 1.4, -1.1, -0.3, -1.55, true), shuttle, DARK), part(tube(0.28, 1.4, -1.1, -0.3, 1.55, true), shuttle, DARK),
    part(hull([[-2.3, 0.45], [-1.4, 0.45], [-2.05, 1.35], [-2.5, 1.35]], 0.14), shuttle, BODY),
    part(tube(0.45, 0.55, -2.5, 0, 0), shuttle, DARK),
  );
  lamps(shuttle, 2.72, -2.8, 0, 0.14);
  parts.push( // the shell of a car, torn open aft; a plate of its skin, bent; an engine
    part(hull([[-1.1, -0.45], [1.9, -0.45], [2.75, -0.05], [1.3, 0.3], [0.2, 0.85], [-0.5, 0.35], [-0.2, 0]], 1.8), WRECK, BODY),
    part(hull([[-1.2, -0.1], [0.1, -0.3], [1.3, 0.15], [0.2, -0.12]], 1.5), PLATE, BODY),
    part(new THREE.CylinderGeometry(0.42, 0.5, 1.7, 6).rotateZ(Math.PI / 2), POD, DARK),
  );
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  const shared = mergeVertices(merged);
  merged.dispose();
  return shared;
}

/**
 * Where a craft is now, how it is turned and how large it is drawn (0: not at all), by sim/citytraffic.js's rule (whereIs, shyness),
 * shuttleAt's curve for a shuttle. What falls has other things in its attributes: see `tell`.
 */
const CRAFT_GLSL = /* glsl */ `
attribute vec3 aFrom, aTo;
attribute vec3 aMove; // [phase (units along its lane, or a share of a shuttle's way), speed (units, or ways, a second), its body]
attribute vec4 aShy;  // [along, up, across: how far it shies, and since when]
attribute vec4 aSlip; // [how far up its lane it had closed a gap, and is to, and since when; when it was shot down]
uniform float uTime, uFew;
float shyness(float t) { return t <= 0.0 ? 0.0 : smoothstep(0.0, ${SHY.out.toFixed(2)}, t) * (1.0 - smoothstep(${(SHY.out + SHY.hold).toFixed(2)}, ${(SHY.out + SHY.hold + SHY.back).toFixed(2)}, t)); }
float ends(float s, float span) { return smoothstep(0.0, 20.0, s) * smoothstep(0.0, 20.0, span - s); }
void craft(out vec3 centre, out mat3 turn, out float size) {
  vec3 d = aTo - aFrom, ahead;
  if (aMove.z > 9.5) {
    float t = uTime - aMove.x;
    centre = aFrom + aTo * t - vec3(0.0, 0.5 * aShy.z * t * t, 0.0);
    vec3 side = normalize(cross(aSlip.xyz, vec3(0.0, 1.0, 0.0))), top = cross(side, aSlip.xyz);
    float dive = aShy.x * t, roll = aShy.y * t;
    ahead = aSlip.xyz * cos(dive) - top * sin(dive);
    top = cross(side, ahead);
    turn = mat3(ahead, top * cos(roll) + side * sin(roll), side * cos(roll) - top * sin(roll));
    size = t < 0.0 || t > aMove.y ? 0.0 : aShy.w;
    return;
  }
  if (aMove.z > 1.5) {
    float u = clamp((fract(uTime * aMove.y + aMove.x) - 0.15) / 0.85, 0.0, 1.0); // a while on the ground between ways
    float rise = smoothstep(0.0, 0.45, u), out_ = pow(max((u - 0.3) / 0.7, 0.0), 1.5);
    centre = aFrom + d * vec3(out_, rise, out_);
    ahead = normalize(vec3(d.x, 0.0, d.z));
    size = ${SHUTTLE_SIZE.toFixed(1)} * smoothstep(0.0, 0.03, u) * (1.0 - smoothstep(0.96, 1.0, u));
  } else {
    float span = length(d), since = uTime - aShy.w, shy = shyness(since);
    float s = mod(aMove.x + uTime * aMove.y + mix(aSlip.x, aSlip.y, smoothstep(0.0, ${CLOSES.takes.toFixed(1)}, uTime - aSlip.z)), span);
    vec3 way = d / span, side = normalize(cross(way, vec3(0.0, 1.0, 0.0)));
    centre = aFrom + way * (s + aShy.x * shy) + vec3(0.0, aShy.y * shy, 0.0) + side * aShy.z * shy;
    ahead = normalize(way * aMove.y + (vec3(0.0, aShy.y, 0.0) + side * aShy.z) * (shyness(since + 0.05) - shyness(since - 0.05)) * 10.0);
    size = min(ends(s, span), ends(s + aShy.x * shy, span));
  }
  if (uTime >= aSlip.w) size = 0.0;
  float away = distance(centre, cameraPosition);
  size *= smoothstep(12.0, 16.0, away); // it never fills the screen
  if (uFew > 0.5 && gl_InstanceID >= ${COUNTS.low.craft}) size *= 1.0 - smoothstep(${NEAR.all.toFixed(1)}, ${NEAR.gone.toFixed(1)}, away);
  vec3 side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0)));
  turn = mat3(ahead, cross(side, ahead), side);
}
`;
/** `source` with `anchor` replaced by `text`; throws when the anchor is missing, so a three upgrade fails loudly. */
function patch(source, anchor, text) {
  if (!source.includes(anchor)) throw new Error(`missing shader anchor ${anchor}`);
  return source.replace(anchor, text);
}
const before = (source, anchor, text) => patch(source, anchor, `${text}\n${anchor}`);
const after = (source, anchor, text) => patch(source, anchor, `${anchor}\n${text}`);

/** `material`, in the surface's radial fog, its program patched by `edit(shader)` with `uniforms` handed to it. */
function patched(name, material, uniforms, edit) {
  radialFog(material);
  const fogged = material.onBeforeCompile;
  material.customProgramCacheKey = () => `city ${name}`;
  material.userData.uniforms = uniforms; // the shot tool finds a craft by its time
  material.onBeforeCompile = (shader, renderer) => {
    fogged.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    edit(shader);
  };
  return material;
}

/** A soft dot filling its sprite, `vA` opaque. */
const DOT = `
    diffuseColor.a *= vA * (1.0 - smoothstep(0.5, 1.0, 2.0 * length(gl_PointCoord - 0.5)));
    if (diffuseColor.a < 0.01) discard;`;

/** A points draw's program: `vertex` sets `vA` (its opacity) and `px` scales and bounds its size; drawn as soft dots. */
function dots(shader, { pars, move, size }) {
  shader.vertexShader = before(shader.vertexShader, 'void main() {', `${pars}\nvarying float vA;`);
  shader.vertexShader = after(shader.vertexShader, '#include <begin_vertex>', move);
  shader.vertexShader = after(shader.vertexShader, '#include <logdepthbuf_vertex>', size);
  shader.fragmentShader = before(shader.fragmentShader, 'void main() {', 'varying float vA;');
  shader.fragmentShader = after(shader.fragmentShader, '#include <color_fragment>', DOT);
}

/** A point under `least` pixels is held there and dimmed, so far lights never sparkle; none grows past `most`. */
const BOUND = (least, most) => `
  if (gl_PointSize < ${least.toFixed(1)}) { vA *= max(0.3, gl_PointSize / ${least.toFixed(1)}); gl_PointSize = ${least.toFixed(1)}; }
  gl_PointSize = min(gl_PointSize, ${most.toFixed(1)});`;

const points = (name, geometry, material) => {
  const out = new THREE.Points(geometry, material);
  out.name = name;
  out.frustumCulled = false;
  return out;
};
const floats = (list, size, value) => {
  const out = new Float32Array(list.length * size);
  list.forEach((item, i) => out.set(value(item, i), i * size));
  return new THREE.BufferAttribute(out, size);
};

const PER = { aFrom: 3, aTo: 3, aMove: 3, aShy: 4, aSlip: 4 };
/** What the shader is told of a craft `c` of the sim's traffic: by its lane, or how what is left of it falls. */
function tellOf(c) {
  if (c.fall) {
    const luck = (c.index * 0.618) % 1;
    return fallOf(c.fall, [c.shuttle ? VARIANT.shuttle : c.kind === 'hauler' ? VARIANT.hauler : WRECK], [c.b[0] - c.a[0], 0, c.b[2] - c.a[2]], { dive: (c.shuttle ? 0.35 : 1.2) + luck, roll: (luck - 0.5) * (c.shuttle ? 2 : 9), size: c.shuttle ? SHUTTLE_SIZE : 1 });
  }
  const { shy, slip } = c;
  return { aFrom: c.a, aTo: c.b, aMove: [c.phase, c.speed, c.variant], aShy: [shy.along, shy.up, shy.across, shy.from], aSlip: [slip.was, slip.to, slip.from, c.gone === Infinity ? 1e9 : c.gone] };
}
/** What it is told of a body that falls: `f` (fallFrom), nose to `ahead` as it starts, `dive` and `roll` radians a second. */
function fallOf(f, [body], [x, y, z], { dive, roll, size }) {
  const long = Math.hypot(x, y, z) || 1;
  return { aFrom: [f.x, f.y, f.z], aTo: [f.vx, f.vy, f.vz], aMove: [f.from, f.lasts, body + FALLS], aShy: [dive, roll, f.g, size], aSlip: [x / long, y / long, z / long, 0] };
}

function createTraffic(traffic, look, uniforms) {
  const craft = traffic.plan.small, slots = craft.length + PIECES.most;
  const geometry = craftGeometry();
  for (const [name, size] of Object.entries(PER)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(slots * size), size));
  const material = patched('traffic', new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), uniforms, (shader) => {
    let v = before(shader.vertexShader, 'void main() {', `${CRAFT_GLSL}\nattribute float part;\nattribute vec3 lamp;\nvarying vec3 vLamp;`);
    v = patch(v, '#include <begin_vertex>', `
      vec3 centre; mat3 turn; float size;
      craft(centre, turn, size);
      bool falls = aMove.z > 9.5;
      if (abs(part - aMove.z + (falls ? ${FALLS}.0 : 0.0)) > 0.5) size = 0.0;
      vec3 transformed = centre + turn * (position * size);
      vLamp = falls ? vec3(0.0) : lamp;
      if (falls) vColor.rgb *= 0.45; // scorched`);
    shader.vertexShader = v;
    let f = before(shader.fragmentShader, 'void main() {', 'varying vec3 vLamp;\nuniform float uDusk;');
    // Its lamps glow, fuller as the light goes; the body gives off a little of its own colour, as the buildings do.
    f = after(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance += vLamp * (0.35 + 0.65 * uDusk) + diffuseColor.rgb * (0.08 + 0.22 * uDusk);');
    shader.fragmentShader = f;
  });
  const mesh = new THREE.InstancedMesh(geometry, material, slots);
  mesh.name = 'city traffic';
  mesh.frustumCulled = false;
  // Mostly the city's own walls' colours and pale grey, a few in its second accent: nothing that could read as an enemy.
  const tints = [look.clad.spaceport[0], look.clad.downtown[1], look.clad.residential[2], look.clad.industrial[2], look.accents[1], 0xd8dad6, 0x9aa4ac].map((hex) => new THREE.Color(hex));
  const tintOf = (c) => tints[Math.floor(c.tint * tints.length)];
  for (let i = 0; i < slots; i++) mesh.setColorAt(i, i < craft.length ? tintOf(craft[i]) : tints[0]);
  /** What is in `slot` from now on. */
  const tell = (slot, told) => { for (const [name, value] of Object.entries(told)) { const a = geometry.attributes[name]; a.set(value, slot * a.itemSize); a.addUpdateRange(slot * a.itemSize, a.itemSize); a.needsUpdate = true; } };
  craft.forEach((c, i) => tell(i, tellOf(c)));
  for (const name of Object.keys(PER)) geometry.attributes[name].clearUpdateRanges();
  mesh.count = craft.length;
  let next = 0;
  return {
    mesh,
    /** Craft `c` as it is now; one just shot down throws off its pieces. */
    tell(c) {
      tell(c.index, tellOf(c));
      if (!c.fall) return;
      const { fall } = c;
      for (let k = 0; k < PIECES.each; k++) {
        const slot = craft.length + next, a = Math.random() * Math.PI * 2, up = Math.random() * 1.2 - 0.2, out = PIECES.fling * (0.5 + Math.random());
        next = (next + 1) % PIECES.most;
        mesh.count = Math.max(mesh.count, slot + 1); // (a slot never filled holds no craft at all)
        const f = traffic.fallFrom(fall, { x: fall.vx + Math.cos(a) * out, y: fall.vy + up * out, z: fall.vz + Math.sin(a) * out }, 30, fall.from);
        tell(slot, fallOf(f, [k ? PLATE : POD], [Math.cos(a), 0, Math.sin(a)], { dive: 4 + Math.random() * 8, roll: Math.random() * 12 - 6, size: c.shuttle ? 2 : 1 }));
        mesh.setColorAt(slot, tintOf(c));
        mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}

/** Each craft's head and tail lights as points, for the dusk. */
function createGlows(craft, uniforms) {
  const ends = [[2.9, COLOURS.head], [-2.9, COLOURS.tail]];
  const list = craft.flatMap((c) => ends.map(([x, color]) => ({ told: tellOf(c), x, color })));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', floats(list, 3, (g) => [g.x, 0, 0]));
  geometry.setAttribute('color', floats(list, 3, (g) => g.color));
  for (const [name, size] of Object.entries(PER)) geometry.setAttribute(name, floats(list, size, (g) => g.told[name]));
  const material = patched('glows', new THREE.PointsMaterial({ size: 2.6, vertexColors: true, transparent: true, depthWrite: false }), uniforms, (shader) => dots(shader, {
    pars: `${CRAFT_GLSL}\nuniform float uDusk;\nfloat drawn;`,
    move: `
      vec3 centre; mat3 turn;
      craft(centre, turn, drawn);
      if (aMove.z > 9.5) drawn = 0.0; // out
      transformed = centre + turn[0] * position.x * drawn;
      vA = 0.85 * uDusk * min(drawn, 1.0);`,
    size: `${BOUND(2, 9)}\n  if (drawn <= 0.0) gl_PointSize = 0.0;`,
  }));
  return {
    points: points('city glows', geometry, material),
    tell(c) {
      for (const [name, value] of Object.entries(tellOf(c))) {
        const a = geometry.attributes[name];
        for (const k of [0, 1]) a.set(value, (c.index * 2 + k) * a.itemSize);
        a.addUpdateRange(c.index * 2 * a.itemSize, 2 * a.itemSize);
        a.needsUpdate = true;
      }
    },
  };
}

function createLights(lights, look, uniforms) {
  // The pads' chase and the rail's guides in the palette's second accent, its cooler one.
  const accent = new THREE.Color(look.accents[1]).toArray();
  const colours = { ...COLOURS, pad: accent, rail: accent };
  const byKind = Object.entries(KINDS).reduce((out, [name, kind]) => Object.assign(out, { [kind]: colours[name] }), []);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', floats(lights, 3, (l) => l.pos));
  geometry.setAttribute('color', floats(lights, 3, (l) => byKind[l.kind]));
  geometry.setAttribute('aLight', floats(lights, 2, (l) => [l.kind, l.phase]));
  const material = patched('lights', new THREE.PointsMaterial({ size: 1, vertexColors: true, transparent: true, depthWrite: false }), uniforms, (shader) => dots(shader, {
    pars: 'attribute vec2 aLight;\nuniform float uTime;\nuniform float uDusk;\nvarying vec3 vPost;\nfloat across;',
    move: `
      int kind = int(aLight.x + 0.5);
      float w;
      if (kind == ${KINDS.air}) { // a soft blink
        w = fract(uTime / 1.5 + aLight.y);
        vA = 0.15 + 0.85 * smoothstep(0.0, 0.15, w) * (1.0 - smoothstep(0.35, 0.6, w));
        across = 3.4;
      } else if (kind == ${KINDS.strobe}) { // a double flash
        w = fract(uTime / 1.4 + aLight.y);
        vA = 0.12 + 0.88 * (step(w, 0.06) + step(0.14, w) * step(w, 0.2));
        across = 3.8;
      } else if (kind == ${KINDS.pad}) { // running round its pad
        vA = 0.25 + 0.75 * smoothstep(0.55, 1.0, fract(uTime * 0.7 - aLight.y));
        across = 3.4;
      } else if (kind == ${KINDS.rail}) {
        vA = 0.3 + 0.6 * uDusk;
        across = 1.5;
      } else { // street lamps and the works' lights, off by day
        vA = uDusk;
        across = kind == ${KINDS.lamp} ? 2.6 : 2.2;
      }`,
    size: `gl_PointSize *= across;${BOUND(1.5, 12)}
  vPost = vec3(0.0);
  if (kind == ${KINDS.lamp} && vA > 0.0) {
    // A lamp is a head on a post: the sprite grows to reach the foot's place on screen (size is the pixel ratio, the
    // material's own being 1), and draws the post down to it.
    vec4 foot = projectionMatrix * modelViewMatrix * vec4(transformed - vec3(0.0, ${POST.toFixed(1)}, 0.0), 1.0);
    if (foot.w > 0.0) {
      vec2 down = (foot.xy / foot.w - gl_Position.xy / gl_Position.w) * scale * size * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
      float reach = min(length(down), 150.0);
      if (reach > 3.0) {
        float whole = max(2.0 * reach + 2.0, gl_PointSize);
        vPost = vec3(normalize(down) * vec2(1.0, -1.0) * reach / whole, gl_PointSize / whole);
        gl_PointSize = whole;
      }
    }
  }
  if (vA <= 0.0) gl_PointSize = 0.0;`,
  }));
  const headed = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    headed.call(material, shader, renderer);
    // Every light is a soft dot; a lamp's is smaller in its sprite, over a thin dark post.
    let f = before(shader.fragmentShader, 'void main() {', 'varying vec3 vPost;');
    f = patch(f, DOT, `
    if (vPost.z <= 0.0) {${DOT}
    } else {
      vec2 q = gl_PointCoord - 0.5;
      float head = 1.0 - smoothstep(0.5, 1.0, 2.0 * length(q) / vPost.z);
      float along = clamp(dot(q, vPost.xy) / dot(vPost.xy, vPost.xy), 0.0, 1.0);
      float post = 1.0 - smoothstep(0.03, 0.09, length(q - vPost.xy * along) / max(length(vPost.xy), 0.01) * 2.0);
      diffuseColor.rgb = mix(vec3(0.05, 0.05, 0.06), diffuseColor.rgb, head);
      diffuseColor.a *= max(vA * head, 0.7 * post * (1.0 - head)); // the post stands as solid at a faint dusk
      if (diffuseColor.a < 0.01) discard;
    }`);
    shader.fragmentShader = f;
  };
  return points('city lights', geometry, material);
}

/** A beam: an open cone up +y from its foot, fading along it. */
function createBeams(beams, uniforms) {
  const geometry = new THREE.CylinderGeometry(BEAM.mouth, BEAM.foot, BEAM.long, BEAM.sides, 1, true).translate(0, BEAM.long / 2, 0);
  geometry.setAttribute('aBase', new THREE.InstancedBufferAttribute(floats(beams, 3, (b) => b.pos).array, 3));
  geometry.setAttribute('aSweep', new THREE.InstancedBufferAttribute(floats(beams, 3, (b) => [b.bearing, b.period, b.phase]).array, 3));
  const material = patched('beams', new THREE.MeshBasicMaterial({ color: new THREE.Color(...COLOURS.beam), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), uniforms, (shader) => {
    let v = before(shader.vertexShader, 'void main() {', 'attribute vec3 aBase, aSweep;\nuniform float uTime;\nvarying float vAlong;');
    // Its bearing swings 50° each way, its height between 55° and 80°: up into the sky, never down at the fight.
    v = patch(v, '#include <begin_vertex>', `
      float turn = 6.2831853 * (uTime / aSweep.y + aSweep.z);
      float bearing = aSweep.x + 0.8727 * sin(turn), lift = 1.1781 + 0.2182 * sin(turn * 1.37 + 2.0);
      vec3 up_ = vec3(cos(lift) * cos(bearing), sin(lift), cos(lift) * sin(bearing));
      vec3 side = normalize(cross(up_, vec3(0.0, 0.0, 1.0))), other = cross(side, up_);
      vec3 transformed = aBase + mat3(side, up_, other) * position;
      vAlong = position.y / ${BEAM.long.toFixed(1)};`);
    shader.vertexShader = v;
    let f = before(shader.fragmentShader, 'void main() {', 'varying float vAlong;');
    f = patch(f, '#include <fog_fragment>', `
      gl_FragColor.a = ${BEAM.opacity.toFixed(2)} * pow(max(1.0 - vAlong, 0.0), 1.5);
      #ifdef USE_FOG
        gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
      #endif`);
    shader.fragmentShader = f;
  });
  const mesh = new THREE.InstancedMesh(geometry, material, beams.length);
  mesh.name = 'city searchlights';
  mesh.frustumCulled = false;
  return mesh;
}

/** Puffs up from each steaming stack, carried down the wind. The first few of every stack are low quality's. */
function createSteam(stacks, wind, horizon, uniforms) {
  const list = Array.from({ length: COUNTS.high.puffs }, (_, k) => stacks.map((pos, i) => ({
    pos, age: (k * 0.6180339887 + i * 0.37) % 1, last: STEAM.last[0] + ((i * 7 + 3) % 10) / 10 * (STEAM.last[1] - STEAM.last[0]),
  }))).flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', floats(list, 3, (p) => p.pos));
  geometry.setAttribute('aPuff', floats(list, 2, (p) => [p.age, p.last]));
  const color = new THREE.Color(0xd4d6d6).lerp(new THREE.Color(horizon), 0.45);
  const material = patched('steam', new THREE.PointsMaterial({ size: 1, color, map: cloudTexture(), transparent: true, depthWrite: false }), { ...uniforms, uWind: { value: new THREE.Vector3(Math.cos(wind) * STEAM.wind, 0, Math.sin(wind) * STEAM.wind) } }, (shader) => {
    let v = before(shader.vertexShader, 'void main() {', 'attribute vec2 aPuff;\nuniform float uTime;\nuniform vec3 uWind;\nvarying float vA;\nfloat age;');
    v = after(v, '#include <begin_vertex>', `
      age = fract(aPuff.x + uTime / aPuff.y);
      transformed += uWind * age * aPuff.y + vec3(0.0, ${STEAM.rise.toFixed(1)} * pow(max(age, 0.0), 0.85), 0.0);
      // …each drifting off the plume's middle its own way as it climbs.
      transformed.xz += age * ${STEAM.spread.toFixed(1)} * vec2(sin(aPuff.x * 39.0), cos(aPuff.x * 71.0));
      vA = ${STEAM.opacity.toFixed(2)} * (1.0 - age) * smoothstep(0.0, 0.08, age);`);
    v = after(v, '#include <logdepthbuf_vertex>', `gl_PointSize = min(gl_PointSize * mix(${STEAM.from.toFixed(1)}, ${STEAM.to.toFixed(1)}, age), 220.0);`);
    shader.vertexShader = v;
    let f = before(shader.fragmentShader, 'void main() {', 'varying float vA;');
    f = after(f, '#include <map_particle_fragment>', 'diffuseColor.a *= vA;\n  if (diffuseColor.a < 0.01) discard;');
    shader.fragmentShader = f;
  });
  const steam = points('city steam', geometry, material);
  steam.renderOrder = -1; // under the glows, so a plume never washes over a beacon (as effects.js's smoke)
  return steam;
}

/**
 * The life of `sim`'s city in the palette `look`: `object` goes in the scene; `update(time, seen, quality)` each frame, `seen` the sim's own
 * time as the frame shows it (its traffic's); `dispose()` frees it. `layout` is citylayout.js's plan of all but the traffic.
 */
export function createCityLife(sim, look, layout = planLife(sim)) {
  const { traffic } = sim, craft = traffic.plan.small, dusk = { value: look.dusk };
  const uniforms = { uTime: { value: 0 }, uDusk: dusk }, flying = { uTime: { value: 0 }, uFew: { value: 0 }, uDusk: dusk };
  const object = new THREE.Group();
  object.name = 'city life';
  const flown = createTraffic(traffic, look, flying);
  const lit = look.dusk > 0 ? createGlows(craft, flying) : null, glows = lit?.points ?? null;
  const lights = createLights(layout.lights.list, look, uniforms);
  const beams = look.dusk >= 0.5 && layout.beams.length ? createBeams(layout.beams, uniforms) : null;
  const steam = layout.stacks.length ? createSteam(layout.stacks, sim.terrain.plan.wind, look.sky.horizon, uniforms) : null;
  const all = [flown.mesh, glows, lights, beams, steam].filter(Boolean);
  let told = traffic.changed.length; // how much of what has happened to the traffic is drawn
  object.add(...all);
  return {
    object, layout,
    update(time, seen, quality) {
      const low = quality === 'low', counts = low ? COUNTS.low : COUNTS.high;
      uniforms.uTime.value = time;
      flying.uTime.value = seen;
      flying.uFew.value = low ? 1 : 0;
      for (; told < traffic.changed.length; told++) {
        const c = craft[traffic.changed[told]];
        if (!c) continue; // a liner: see cityliners.js
        flown.tell(c);
        lit?.tell(c);
      }
      if (glows) glows.visible = !low;
      lights.geometry.setDrawRange(0, low ? layout.lights.low : layout.lights.list.length);
      if (beams) beams.visible = !low;
      steam?.geometry.setDrawRange(0, layout.stacks.length * counts.puffs);
    },
    dispose() {
      for (const o of all) {
        o.geometry.dispose();
        o.material.dispose();
        o.dispose?.(); // an instanced mesh's own buffers
      }
    },
  };
}
