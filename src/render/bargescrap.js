// What the prison barge throws, torn plate, girder ends and cut hull skin, out of her scrap guns (sim/bargefight.js) and out of the ports about her hull
// (sim/bargeflak.js); and those ports as they heat, a fire at the bottom of each one's throat, dark smoke off each, with sparks and dark smoke as it throws. Every piece is where
// the sim has it. Four draw calls at the most, none while she throws nothing. bargeview.js steps it; a port's mouth is drawn by gen/warships/barge.js.
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { PORTS, UNIT } from '../gen/warships/bargelayout.js';
import { SCRAP } from '../sim/bargefight.js';
import { blockStands } from '../sim/bargebreak.js';
import { FLAK, portAt } from '../sim/bargeflak.js';

const COOLS = 1.1; // a plate is hot from the barrel for so long…
const STEELS = [[0.75, 0.8, 0.88], [0.42, 0.45, 0.5], [0.72, 0.36, 0.22], [0.95, 0.95, 0.92], [0.3, 0.3, 0.32]].map((c) => new Color(...c)); // …and then what it was torn off: pale plate, dark, rust
const MOST = SCRAP.each * 3 * 2 + 2 * FLAK.ports * FLAK.plates; // two blasts of each in the air
const DIES = 0.6, SMOKES = 0.22; // how long a throat cools, and the seconds between its puffs as it heats
const TRAIL = { big: 3.7, lasts: 0.5, every: 0.035, clear: 40 }; // a chute's plates so big trail smoke for so long, a puff so often, none so near you
const SPARK = { wide: 0.5, tip: 0.1, hair: 0.0011, near: 12, tail: 5 }, SPARKS = 6, FLY = 0.32, FIRE = new Color(2, 0.9, 0.28);
/** How many lines its sparks take. */
export const SPARK_LINES = FLAK.ports * SPARKS;

const geometry = (at, tint = null) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at.flat(), 3));
  g.setAttribute('color', new Float32BufferAttribute((tint ?? at.map(() => 1)).flatMap((v) => (Array.isArray(v) ? v : [v, v, v])), 3));
  g.computeVertexNormals();
  return g;
};
/** `g`, a plate, with how near a torn edge each of its corners is, 0 to 1, by `near` of its x and y. */
function torn(g, near) {
  const { array } = g.attributes.position;
  g.setAttribute('torn', new Float32BufferAttribute(Float32Array.from({ length: array.length / 3 }, (_, i) => Math.max(0, Math.min(1, near(array[3 * i], array[3 * i + 1])))), 1));
  return g;
}
const endwise = (x) => (x + 0.2) / 0.6; // torn at its far end
/** A sheet `thick` through: the outline `rim`, bent by `bend`, back, front and edge. */
function sheet(rim, bend, thick) {
  const at = [], h = thick / 2, p = ([x, y], z) => [x, y, bend(x, y) + z];
  rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length], m = [0, 0]; at.push(p(m, h), p(a, h), p(b, h), p(m, -h), p(b, -h), p(a, -h), p(a, -h), p(b, -h), p(b, h), p(a, -h), p(b, h), p(a, h)); });
  return at;
}
/** A bar from x `a` to `b`, its section `y0..y1` by `z0..z1`, its far end cut aslant by `torn`. */
function bar(a, b, [y0, y1], [z0, z1], torn = 0) {
  const c = (x, y, z) => [x + (x === b ? torn * (y - y0 + z - z0) : 0), y, z], at = [], quad = (p, q, r, s) => at.push(p, q, r, p, r, s);
  quad(c(a, y0, z1), c(b, y0, z1), c(b, y1, z1), c(a, y1, z1)); quad(c(b, y0, z0), c(a, y0, z0), c(a, y1, z0), c(b, y1, z0));
  quad(c(a, y1, z1), c(b, y1, z1), c(b, y1, z0), c(a, y1, z0)); quad(c(a, y0, z0), c(b, y0, z0), c(b, y0, z1), c(a, y0, z1));
  quad(c(b, y0, z1), c(b, y0, z0), c(b, y1, z0), c(b, y1, z1)); quad(c(a, y0, z0), c(a, y0, z1), c(a, y1, z1), c(a, y1, z0));
  return at;
}
const TEETH = [0.5, 0.36, 0.47, 0.3, 0.44, 0.5, 0.33, 0.46, 0.38]; // how far out a torn plate's edge is, round it
/** Each one across: a bent plate torn all round; a girder's end, a web between two flanges torn off at odd lengths; a panel of hull, cut straight on three sides and ripped on the fourth, two ribs on its back. */
const SHAPES = [
  () => torn(geometry(sheet(TEETH.map((r, i) => { const a = (i / TEETH.length) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r * 0.8]; }), (x, y) => 0.45 * x * x + 0.22 * x * y - 0.05, 0.08)), (x, y) => Math.hypot(x, 1.25 * y) / 0.48),
  () => torn(geometry([...bar(-0.5, 0.3, [-0.14, 0.14], [-0.025, 0.025], 0.5), ...bar(-0.5, 0.42, [0.14, 0.19], [-0.14, 0.14], 0.3), ...bar(-0.47, 0.2, [-0.19, -0.14], [-0.14, 0.14], -0.5)]), endwise),
  () => {
    const skin = sheet([[-0.48, -0.33], [0.3, -0.33], [0.5, -0.2], [0.34, -0.06], [0.46, 0.1], [0.28, 0.2], [0.36, 0.33], [-0.48, 0.33]], (x) => 0.3 * x * x - 0.03, 0.075), ribs = [-0.17, 0.17].flatMap((y) => bar(-0.46, 0.28, [y - 0.03, y + 0.03], [-0.1, 0]));
    return torn(geometry([...skin, ...ribs], [...skin.map(() => 1), ...ribs.map(() => 0.55)]), endwise);
  },
];

const FACE = { floor: 0, wall: 1, lip: 2, trunk: 3, air: 4 }, WARM = 0.5, SHINES = 1.7; // how far back from its mouth a chute's outside is warm, and how far out of it its light is seen, in the units she is drawn in
/** Where a port's chute (gen/warships/barge.js portChute) is lit as it heats, its mouth at the origin looking along +z: all of its throat (here 1 deep, as deep as the port's in the shader), its lip, the first of its trunk, and the air before its mouth. Light laid over the steel it is on, which stays steel. */
function hotChute(half) {
  const at = [], face = [], off = 0.03, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const ring = (kind, [z0, r0], [z1, r1]) => corners.forEach(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % 4], p = (x, y, r, z) => [x * r * UNIT, y * r * UNIT, z * UNIT], [a, b, c, d] = [p(ax, ay, r0, z0), p(bx, by, r0, z0), p(bx, by, r1, z1), p(ax, ay, r1, z1)];
    for (const v of [a, b, c, a, c, d]) { at.push(v); face.push(kind); }
  });
  ring(FACE.wall, [0, half - off], [-1, half - off]);
  ring(FACE.floor, [-1, half - off], [-1, 0]);
  ring(FACE.lip, [off, half + 0.5], [off, half]);
  ring(FACE.trunk, [-WARM, half + 0.5 - 0.25 * WARM + off], [off, half + 0.5 + off]);
  ring(FACE.air, [off, half], [SHINES, 1.5 * half]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at.flat(), 3));
  g.setAttribute('face', new Float32BufferAttribute(face, 1));
  return g;
}
/** The light of a hot chute, by where on it a point is (`vAt`, in the units she is drawn in): a grate of dark bars over a fire, its walls redder and darker toward the mouth and ribbed, a lip whose inner edge catches it. */
const HOT = `
  float heat = vHot.x, face = vHot.y, in01 = -vAt.z, out1 = max(abs(vAt.x), abs(vAt.y));
  vec3 lit;
  if (face < 0.5) {
    float bars = smoothstep(0.1, 0.2, abs(fract(vAt.x * 1.7 + 0.5) - 0.5)) * smoothstep(0.05, 0.12, abs(vAt.y));
    lit = mix(vec3(0.5, 0.03, 0.005), vec3(2.5, 0.62, 0.07), heat) * heat * (0.18 + 0.82 * bars) * (1.0 - 0.45 * out1);
  } else if (face < 1.5) {
    float burns = heat * (0.1 + 0.9 * pow(clamp(in01, 0.0, 1.0), 1.2)), rib = smoothstep(0.03, 0.09, abs(fract(in01 * 4.0) - 0.5));
    lit = mix(vec3(0.5, 0.035, 0.006), vec3(2.5, 0.68, 0.08), burns) * burns * (0.35 + 0.65 * rib);
  } else if (face < 2.5) lit = vec3(1.5, 0.34, 0.05) * heat * exp(-9.0 * (out1 - ${(PORTS[0].wide).toFixed(2)}));
  else if (face < 3.5) lit = vec3(0.09, 0.02, 0.005) * heat * clamp(1.0 + vAt.z / ${WARM.toFixed(2)}, 0.0, 1.0);
  else lit = vec3(0.42, 0.11, 0.022) * heat * pow(clamp(1.0 - vAt.z / ${SHINES.toFixed(2)}, 0.0, 1.0), 2.0);
  diffuseColor.rgb = lit;
`;
/** A plate is drawn smaller the nearer it is to the eye, so that none fills more than about a tenth of the screen: what it does to you is as the sim has it. */
const NEAR = `#include <begin_vertex>
  float away = distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, cameraPosition), across = length(instanceMatrix[0].xyz);
  transformed *= away / length(vec2(away, 1.8 * across));`;
/** What a plate was before it was torn off: `worn` paints its steel (seams, two rows of rivets along one, rust, scratches to the metal; on some a hazard band, on some a stencilled mark) and says how bare it is. Its edge shows the metal it is made of. */
const WORN = `
float fall(float lo, float hi, float x) { return 1.0 - smoothstep(lo, hi, x); }
float bit(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vMark * 7.3) * 43758.5453); }
float blotch(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(bit(i), bit(i + vec2(1, 0)), f.x), mix(bit(i + vec2(0, 1)), bit(i + 1.0), f.x), f.y); }
float worn(inout vec3 steel) {
  vec2 p = vOn.xy, soft = fwidth(p) + 0.0015;
  float side = max(soft.x, soft.y), rusts = blotch(p * 7.0) * 0.65 + blotch(p * 23.0) * 0.35, kind = mod(vMark, 3.0);
  if (vFlat < 0.5) { steel = mix(vec3(0.42, 0.4, 0.38), vec3(0.2, 0.11, 0.07), rusts) * (0.8 + 0.4 * blotch(vec2(p.x + p.y, vOn.z) * 60.0)); return 0.8; }
  vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p;
  float line = bit(vec2(floor(q.y * 70.0), 3.0)), runs = blotch(vec2(q.x * 5.0 + line * 40.0, floor(q.y * 70.0)));
  float bare = step(0.72, line) * smoothstep(0.62, 0.7, runs) * fall(0.2, 0.5, abs(fract(q.y * 70.0) - 0.5)) * fall(0.008, 0.03, side);
  if (kind < 0.5) { // a hazard band
    float band = fall(0.0, side, abs(p.x + 0.2) - 0.1), dark = smoothstep(-1.0, 1.0, (abs(fract((p.x + p.y) * 6.0) - 0.5) - 0.25) / (6.0 * side));
    steel = mix(steel, mix(vec3(0.75, 0.4, 0.03), vec3(0.025), dark), band * fall(0.58, 0.72, rusts));
  } else if (kind < 1.5) { // a stencilled number, and the corner it stands in
    vec2 s = (p - vec2(-0.32, 0.07)) / vec2(0.075, 0.14), cell = floor(s), in1 = abs(fract(s) - 0.5);
    float figure = step(0.0, s.x) * step(s.x, 4.0) * step(0.0, s.y) * step(s.y, 1.0) * step(in1.x, 0.36) * step(in1.y, 0.44);
    figure *= 1.0 - step(in1.x, 0.14) * step(0.1, abs(fract(s.y + 0.25 * step(0.5, bit(cell))) - 0.5)) * step(abs(in1.y - 0.2), 0.16);
    figure = max(figure, step(abs(p.y - 0.04), 0.008) * step(-0.36, p.x) * step(p.x, 0.0));
    steel = mix(steel, vec3(0.8, 0.78, 0.7), figure * fall(0.55, 0.68, rusts));
  }
  steel = mix(steel, vec3(0.16, 0.065, 0.03), 0.75 * smoothstep(0.5, 0.75, rusts));
  float seam = min(abs(p.y + 0.06), min(abs(p.x - 0.06), abs(p.x + 0.36))); // plates welded edge to edge
  steel *= (1.0 - 0.8 * fall(0.004, 0.008 + side, seam)) * (1.0 + 0.5 * fall(0.0, 0.008 + side, abs(seam - 0.017)));
  vec2 r = vec2(fract(p.x / 0.07) - 0.5, (abs(p.y + 0.06) - 0.045) / 0.07); // a row on each side of the long seam
  float head = length(r), fine = fall(0.01, 0.03, side);
  steel *= 1.0 - fine * 0.65 * fall(0.25, 0.42, head);
  bare = max(bare, fine * fall(0.16, 0.24, head) * (0.55 + 0.45 * sign(p.y + 0.06) * r.y * 4.0));
  steel = mix(steel, vec3(0.62, 0.6, 0.56), clamp(bare, 0.0, 1.0) * 0.85);
  return clamp(bare, 0.0, 1.0);
}`;
const TURNS = PORTS.map(({ way }) => new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...way)));
const _m = new Matrix4(), _q = new Quaternion(), _spin = new Vector3(), _s = new Vector3(), _a = new Vector3(), _b = new Vector3(), _way = new Vector3();
const ONE = new Vector3(1, 1, 1), hash = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };

export function createBargeScrap(group, effects) {
  const steel = new MeshStandardMaterial({ color: 0x9a968f, roughness: 0.65, metalness: 0.25, vertexColors: true }), glow = new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true });
  // A plate is hot along its torn edges, which shine in shade too; its faces keep a little of their own colour there, or it is a black hole in her yard.
  steel.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float torn, heat;\nvarying vec2 vHeat;\nvarying vec3 vOn;\nflat varying float vMark;\nvarying float vFlat;\nvoid main() {\n  vHeat = vec2(fract(heat), torn);\n  vMark = floor(heat);\n  vOn = position;\n  vFlat = abs(normal.z);')
      .replace('#include <begin_vertex>', NEAR);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec2 vHeat;\nvarying vec3 vOn;\nflat varying float vMark;\nvarying float vFlat;\n${WORN}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n  float bare = worn(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor -= 0.3 * bare;')
      .replace('#include <emissivemap_fragment>', 'float burns = vHeat.x * smoothstep(1.0 - 0.7 * vHeat.x, 1.1, vHeat.y);\n  totalEmissiveRadiance += diffuseColor.rgb * 0.2 + burns * mix(vec3(0.5, 0.03, 0.005), vec3(1.7, 0.3, 0.03), burns);');
  };
  steel.customProgramCacheKey = () => 'barge scrap';
  glow.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', `attribute float heat, deep, face;\nvarying vec2 vHot;\nvarying vec3 vAt;\nvoid main() {\n  vHot = vec2(heat, face);\n  vAt = position / ${UNIT.toFixed(4)};`);
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (face < 1.5) transformed.z *= deep;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec2 vHot;\nvarying vec3 vAt;\nvoid main() {').replace('#include <color_fragment>', HOT);
  };
  glow.customProgramCacheKey = () => 'barge ports';
  const pool = (shape, material, most, name) => {
    const mesh = new InstancedMesh(shape, material, most);
    Object.assign(mesh, { name, frustumCulled: false, visible: false, count: 0 });
    if (material === steel) mesh.setColorAt(0, STEELS[0]);
    shape.setAttribute('heat', new InstancedBufferAttribute(new Float32Array(most), 1));
    group.add(mesh);
    return mesh;
  };
  const kinds = SHAPES.map((shape, i) => pool(shape(), steel, MOST, `barge scrap ${i}`)), throats = pool(hotChute(PORTS[0].wide), glow, PORTS.length, 'barge ports'), all = [...kinds, throats];
  throats.geometry.setAttribute('deep', new InstancedBufferAttribute(new Float32Array(PORTS.length), 1));
  const heat = PORTS.map(() => 0);
  let then = 0, of = null, thrown = 0, puffed = 0, trailed = 0;
  /** Another of `mesh` at `_m`, so `hot`, 0 to 1; a plate's whole part, its `mark`, is what is painted on it. */
  const put = (mesh, hot, mark = 0) => { mesh.setMatrixAt(mesh.count, _m); mesh.geometry.attributes.heat.setX(mesh.count++, mark + hot); };
  /** The pieces of a blast, `after` seconds on from where the sim left them, `left` of them burnt down; smoke behind the larger as it `trails`, clear of `you`. */
  function flies({ t: flown, pieces, serial }, after, left, trails, you) {
    for (const p of pieces) {
      const mesh = kinds[p.salt % SHAPES.length];
      if (p.gone || mesh.count >= MOST) continue;
      const t = flown + after;
      _spin.set(Math.sin(p.salt * 7.1), Math.sin(p.salt * 3.7 + serial), Math.cos(p.salt * 5.3)).normalize();
      _m.compose(_a.copy(p.at).addScaledVector(p.vel, after), _q.setFromAxisAngle(_spin, p.salt + t * (2 + (p.salt % 5))), _s.setScalar(2 * p.r * left));
      mesh.setColorAt(mesh.count, STEELS[p.salt % STEELS.length]);
      put(mesh, 0.99 * Math.max(0, 1 - t / COOLS), p.salt % 97);
      if (trails && p.r > TRAIL.big && t < TRAIL.lasts && _a.distanceTo(you) > TRAIL.clear) effects.fume(_a, _way.set(0, 0, 0), 0, 1.3 * p.r, 0.5);
    }
  }
  /** Her ports: what glows, and what flies at a mouth as it throws. */
  function ports(barge, dt, { position, quaternion }, light) {
    const { flak } = barge.ai, blast = flak.blasts.at(-1);
    puffed += dt;
    const wisps = puffed >= SMOKES;
    if (wisps) puffed = 0;
    PORTS.forEach(({ side, way, deep }, p) => {
      const heats = flak.mode === 'glows' && flak.ports.includes(p) ? flak.t / FLAK.tell : 0, stands = side === 0 || blockStands(barge.ai, side);
      heat[p] = stands ? Math.max(heats, heat[p] - dt / DIES) : 0;
      if (heat[p] <= 0) return;
      _m.compose(portAt({ flight: { position, quaternion } }, p, _a), _q.copy(quaternion).multiply(TURNS[p]), ONE);
      if (wisps && heats > 0.25) effects.fume(_a, _way.set(...way).applyQuaternion(quaternion), 9, 7, 1);
      throats.geometry.attributes.deep.setX(throats.count, deep);
      put(throats, heat[p]);
    });
    if (!blast || blast.t > FLY) return;
    const puffs = blast.serial !== thrown, u = blast.t / FLY;
    thrown = blast.serial;
    for (const p of new Set(blast.pieces.map(({ salt }) => Math.floor(salt / FLAK.plates)))) {
      portAt({ flight: { position, quaternion } }, p, _a);
      _way.set(...PORTS[p].way).applyQuaternion(quaternion);
      if (puffs) effects.belch(_b.copy(_a).addScaledVector(_way, 2), _way);
      for (let i = 0; i < SPARKS; i++) {
        const k = i + p * SPARKS, far = (28 + 34 * hash(k, blast.serial)) * u;
        _s.set(hash(k, 1) - 0.5, hash(k, 2) - 0.5, hash(k, 3) - 0.5).multiplyScalar(1.1).add(_way).normalize();
        light.add(_b.copy(_a).addScaledVector(_s, far), _spin.copy(_a).addScaledVector(_s, far + 9 * (1 - u) + 1), FIRE, 1 - u, SPARK);
      }
    }
  }
  return {
    /** What `barge`, the one drawn last, has in the air, and her ports while she `stands`; she gone, `after` seconds on, `left` of it still to burn. */
    sync(barge, stands, after, left, time, poseOf, light, you) {
      const dt = Math.max(0, Math.min(0.1, time - then));
      then = time;
      if (barge !== of) { [of, thrown] = [barge, 0]; heat.fill(0); }
      trailed += dt;
      const trails = trailed >= TRAIL.every;
      if (trails) trailed = 0;
      for (const mesh of all) mesh.count = 0;
      if (barge && left > 0) for (const from of [barge.ai.scrap, barge.ai.flak]) for (const blast of from.blasts) flies(blast, after, left, trails && from === barge.ai.flak, you);
      if (barge && stands) ports(barge, dt, poseOf(barge), light);
      for (const mesh of all) if (mesh.visible = mesh.count > 0) {
        mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.heat.needsUpdate = (mesh === throats ? mesh.geometry.attributes.deep : mesh.instanceColor).needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of all) { group.remove(mesh); mesh.geometry.dispose(); mesh.dispose(); }
      steel.dispose();
      glow.dispose();
    },
  };
}
