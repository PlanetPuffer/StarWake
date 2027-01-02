// What the prison barge throws, torn plate, girder ends and cut hull skin, out of her scrap guns (sim/bargefight.js) and out of the ports about her hull
// (sim/bargeflak.js); and those ports as they heat, throat, lip and chute dull red and then orange, a thread of smoke off each, with sparks and dark smoke as it throws. Every piece is where
// the sim has it. Four draw calls at the most, none while she throws nothing. bargeview.js steps it; a port's mouth is drawn by gen/warships/barge.js.
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { PORTS, UNIT } from '../gen/warships/bargelayout.js';
import { SCRAP } from '../sim/bargefight.js';
import { blockStands } from '../sim/bargebreak.js';
import { FLAK, portAt } from '../sim/bargeflak.js';

const COOLS = 1.1; // a plate is hot from the barrel for so long…
const STEELS = [[0.75, 0.8, 0.88], [0.42, 0.45, 0.5], [0.72, 0.36, 0.22], [0.95, 0.95, 0.92], [0.3, 0.3, 0.32]].map((c) => new Color(...c)); // …and then what it was torn off: pale plate, dark, rust
const MOST = SCRAP.each * 3 * 2 + 2 * FLAK.ports * FLAK.plates; // two blasts of each in the air
const DULL = new Color(0.6, 0.05, 0.01), ORANGE = new Color(2.2, 0.56, 0.08), DIES = 0.6, SMOKES = 0.22; // a throat as it begins to heat and as it throws, how long it cools, and the seconds between its puffs as it heats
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
  () => torn(geometry(sheet(TEETH.map((r, i) => { const a = (i / TEETH.length) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r * 0.8]; }), (x, y) => 0.45 * x * x + 0.22 * x * y - 0.05, 0.05)), (x, y) => Math.hypot(x, 1.25 * y) / 0.48),
  () => torn(geometry([...bar(-0.5, 0.3, [-0.14, 0.14], [-0.025, 0.025], 0.5), ...bar(-0.5, 0.42, [0.14, 0.19], [-0.14, 0.14], 0.3), ...bar(-0.47, 0.2, [-0.19, -0.14], [-0.14, 0.14], -0.5)]), endwise),
  () => {
    const skin = sheet([[-0.48, -0.33], [0.3, -0.33], [0.5, -0.2], [0.34, -0.06], [0.46, 0.1], [0.28, 0.2], [0.36, 0.33], [-0.48, 0.33]], (x) => 0.3 * x * x - 0.03, 0.04), ribs = [-0.17, 0.17].flatMap((y) => bar(-0.46, 0.28, [y - 0.03, y + 0.03], [-0.1, 0]));
    return torn(geometry([...skin, ...ribs], [...skin.map(() => 1), ...ribs.map(() => 0.55)]), endwise);
  },
];

/** What of a port's chute heats (gen/warships/barge.js portChute), its mouth at the origin looking along +z: its throat, lit from the floor, its lip, and its outside, less and less the further back. Light laid over the steel it is on. */
function hotChute(half) {
  const at = [], tint = [], off = 0.03, ring = ([z0, r0, t0], [z1, r1, t1], red = false) => {
    for (let i = 0; i < 4; i++) {
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a, b] = [c[i], c[(i + 1) % 4]], ps = [[a, r0, z0], [b, r0, z0], [b, r1, z1], [a, r1, z1]].map(([[x, y], r, z]) => [x * r * UNIT, y * r * UNIT, z * UNIT]), ts = [t0, t0, t1, t1];
      for (const j of [0, 1, 2, 0, 2, 3]) { at.push(ps[j]); tint.push(red ? [ts[j], ts[j] * 0.45, ts[j] * 0.3] : ts[j]); }
    }
  };
  ring([0, half - off, 0.25], [-1.5, half - off, 0.8]);
  ring([-1.5, half - off, 0.8], [-1.5, 0, 1]);
  ring([off, half + 0.5, 0.42], [off, half, 0.6], true);
  ring([-0.8, half + 0.3 + off, 0.34], [off, half + 0.5 + off, 0.42], true);
  ring([-4.2, half + 0.3 + off, 0], [-0.8, half + 0.3 + off, 0.34], true);
  return geometry(at, tint);
}
const TURNS = PORTS.map(({ way }) => new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...way)));
const _m = new Matrix4(), _q = new Quaternion(), _spin = new Vector3(), _s = new Vector3(), _a = new Vector3(), _b = new Vector3(), _way = new Vector3(), _c = new Color();
const ONE = new Vector3(1, 1, 1), hash = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };

export function createBargeScrap(group, effects) {
  const steel = new MeshStandardMaterial({ color: 0x9a968f, roughness: 0.65, metalness: 0.25, vertexColors: true }), glow = new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false });
  // A plate is hot along its torn edges, which shine in shade too; its faces keep a little of their own colour there, or it is a black hole in her yard.
  steel.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float torn, heat;\nvarying vec2 vHeat;\nvoid main() {\n  vHeat = vec2(heat, torn);');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec2 vHeat;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', 'float burns = vHeat.x * smoothstep(1.0 - 0.7 * vHeat.x, 1.1, vHeat.y);\n  totalEmissiveRadiance += diffuseColor.rgb * 0.2 + burns * mix(vec3(0.5, 0.03, 0.005), vec3(1.7, 0.3, 0.03), burns);');
  };
  steel.customProgramCacheKey = () => 'barge scrap';
  const pool = (shape, material, most, name) => {
    const mesh = new InstancedMesh(shape, material, most);
    Object.assign(mesh, { name, frustumCulled: false, visible: false, count: 0 });
    mesh.setColorAt(0, DULL);
    if (material === steel) shape.setAttribute('heat', new InstancedBufferAttribute(new Float32Array(most), 1));
    group.add(mesh);
    return mesh;
  };
  const kinds = SHAPES.map((shape, i) => pool(shape(), steel, MOST, `barge scrap ${i}`)), throats = pool(hotChute(PORTS[0].wide), glow, PORTS.length, 'barge ports'), all = [...kinds, throats];
  const heat = PORTS.map(() => 0);
  let then = 0, of = null, thrown = 0, puffed = 0;
  const put = (mesh, color) => { mesh.setMatrixAt(mesh.count, _m); mesh.setColorAt(mesh.count++, color); };
  /** The pieces of a blast, `after` seconds on from where the sim left them, `left` of them burnt down. */
  function flies({ t: flown, pieces, serial }, after, left) {
    for (const p of pieces) {
      const mesh = kinds[p.salt % SHAPES.length];
      if (p.gone || mesh.count >= MOST) continue;
      const t = flown + after;
      _spin.set(Math.sin(p.salt * 7.1), Math.sin(p.salt * 3.7 + serial), Math.cos(p.salt * 5.3)).normalize();
      _m.compose(_a.copy(p.at).addScaledVector(p.vel, after), _q.setFromAxisAngle(_spin, p.salt + t * (2 + (p.salt % 5))), _s.setScalar(2 * p.r * left));
      mesh.geometry.attributes.heat.setX(mesh.count, Math.max(0, 1 - t / COOLS));
      put(mesh, STEELS[p.salt % STEELS.length]);
    }
  }
  /** Her ports: what glows, and what flies at a mouth as it throws. */
  function ports(barge, dt, { position, quaternion }, light) {
    const { flak } = barge.ai, blast = flak.blasts.at(-1);
    puffed += dt;
    const wisps = puffed >= SMOKES;
    if (wisps) puffed = 0;
    PORTS.forEach(({ side, way }, p) => {
      const heats = flak.mode === 'glows' && flak.ports.includes(p) ? flak.t / FLAK.tell : 0, stands = side === 0 || blockStands(barge.ai, side);
      heat[p] = stands ? Math.max(heats, heat[p] - dt / DIES) : 0;
      if (heat[p] <= 0) return;
      _m.compose(portAt({ flight: { position, quaternion } }, p, _a), _q.copy(quaternion).multiply(TURNS[p]), ONE);
      if (wisps && heats > 0.25) effects.fume(_a, _way.set(...way).applyQuaternion(quaternion), 6, 2.6, 0.9);
      put(throats, _c.copy(DULL).lerp(ORANGE, heat[p] ** 1.6).multiplyScalar(Math.min(1, heat[p] * 5)));
    });
    if (!blast || blast.t > FLY) return;
    const puffs = blast.serial !== thrown, u = blast.t / FLY;
    thrown = blast.serial;
    for (const p of new Set(blast.pieces.map(({ salt }) => Math.floor(salt / FLAK.plates)))) {
      portAt({ flight: { position, quaternion } }, p, _a);
      _way.set(...PORTS[p].way).applyQuaternion(quaternion);
      if (puffs) for (let i = 0; i < 3; i++) effects.fume(_b.copy(_a).addScaledVector(_way, 2 + 2 * i), _way, 12 + 12 * i, 5 + i, 0.8 + 0.25 * i);
      for (let i = 0; i < SPARKS; i++) {
        const k = i + p * SPARKS, far = (28 + 34 * hash(k, blast.serial)) * u;
        _s.set(hash(k, 1) - 0.5, hash(k, 2) - 0.5, hash(k, 3) - 0.5).multiplyScalar(1.1).add(_way).normalize();
        light.add(_b.copy(_a).addScaledVector(_s, far), _spin.copy(_a).addScaledVector(_s, far + 9 * (1 - u) + 1), FIRE, 1 - u, SPARK);
      }
    }
  }
  return {
    /** What `barge`, the one drawn last, has in the air, and her ports while she `stands`; she gone, `after` seconds on, `left` of it still to burn. */
    sync(barge, stands, after, left, time, poseOf, light) {
      const dt = Math.max(0, Math.min(0.1, time - then));
      then = time;
      if (barge !== of) { [of, thrown] = [barge, 0]; heat.fill(0); }
      for (const mesh of all) mesh.count = 0;
      if (barge && left > 0) for (const { blasts } of [barge.ai.scrap, barge.ai.flak]) for (const blast of blasts) flies(blast, after, left);
      if (barge && stands) ports(barge, dt, poseOf(barge), light);
      for (const mesh of all) if (mesh.visible = mesh.count > 0) {
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        if (mesh !== throats) mesh.geometry.attributes.heat.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of all) { group.remove(mesh); mesh.geometry.dispose(); mesh.dispose(); }
      steel.dispose();
      glow.dispose();
    },
  };
}
