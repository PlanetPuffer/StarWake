// The Snare drawn (see src/sim/snare.js), from the same points as its solids (gen/snareplan.js): in the paint of whoever
// built it (a navy's, or the rogues' patched scrap), the tear it holds, a line of light from each claw to your ship, and
// each claw cut off as its joint goes. Its joints are ships of their own, drawn by actors.js.
import * as THREE from 'three';
import { CLAW, CLAW_ANGLES, RADIATORS, TEAR_Z, clawOut, clawPoint } from '../gen/snareplan.js';
import { createKit, glowMaterial } from './meshkit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PAINTS = Object.freeze({
  compact: { hull: 0xc4c1b6, trim: 0x6a7482, dark: 0x3b4350, stripe: 0x2f6db5, window: 0xbfe4ff },
  hegemony: { hull: 0x424851, trim: 0x333840, dark: 0x1d2025, stripe: 0xc8964a, window: 0xffd89a },
  rogue: { hull: 0x6d6254, trim: 0x4d504a, dark: 0x141416, stripe: 0xffd23a, window: 0xff6a4a },
});
/** The plate rogues bolt on where their own ran out: each face of hull or trim may be one of these. */
const SCRAP = [0x8a5a3a, 0x565d68, 0x55603f, 0xb9b4a6, 0x3f3f46];
const LINE = [0.6, 1.3, 1.8], TEAR_LIGHT = [0.3, 0.7, 1.1];
const TEAR_SIZE = 150, TEAR_OPEN = 0.45;

/** Lights each face of `g` that looks at the tear, by how near it is. */
function tearLight(g) {
  const p = g.attributes.position, n = g.attributes.normal, glow = g.attributes.aGlow, d = V(0, 0, 0), centre = V(0, 0, TEAR_Z);
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).sub(centre);
    const l = d.length(), facing = -(d.x * n.getX(i) + d.y * n.getY(i) + d.z * n.getZ(i)) / l;
    glow.setX(i, Math.max(0, facing * 0.85 + 0.15) * Math.min(1.6, (95 / l) ** 2));
  }
}

/** A kit's painted mesh and lamps as one group, lit by the tear. */
function built(k, material) {
  const group = new THREE.Group(), g = k.geometry(), lamps = k.lamps();
  tearLight(g);
  group.add(new THREE.Mesh(g, material));
  if (lamps) group.add(lamps);
  return group;
}

/** The spine, reactor, radiators, cab and yoke, on `k` in `paint`; `gappy` the share of plates long gone. */
function drawBody(k, { hull, trim, dark, stripe, window: win }, gappy) {
  k.truss(V(0, 0, 12), V(0, 0, 226), 26, 26, 3.4, trim, 22);
  k.loft([{ p: V(0, 0, 14), w: 12, h: 12 }, { p: V(0, 0, 226), w: 12, h: 12 }], dark, { split: 14 });
  for (const [z, x, y, l] of [[120, 19, -6, 34], [120, -19, -6, 34], [164, 0, -21, 26], [196, 18, 6, 20]]) {
    k.loft([{ p: V(x, y, z - l), w: 8, h: 8, c: 3 }, { p: V(x, y, z - l + 6), w: 13, h: 13, c: 4 }, { p: V(x, y, z + l - 6), w: 13, h: 13, c: 4 }, { p: V(x, y, z + l), w: 8, h: 8, c: 3 }], hull, { split: 2 });
    for (const q of [-0.5, 0.5]) k.loft([{ p: V(x, y, z + q * l - 1.5), w: 15, h: 15, c: 4.5 }, { p: V(x, y, z + q * l + 1.5), w: 15, h: 15, c: 4.5 }], dark);
  }
  for (const s of [1, -1]) k.pipe([V(s * 9, 15, 20), V(s * 12, 17, 80), V(s * 9, 16, 150), V(s * 14, 20, 226)], 1.5, dark);
  // the reactor block: stepped hulls, plated, its bells, four long radiators
  k.loft([{ p: V(0, 0, 222), w: 40, h: 34 }, { p: V(0, 0, 230), w: 62, h: 50 }, { p: V(0, 0, 268), w: 66, h: 54 }, { p: V(0, 0, 276), w: 50, h: 42 }, { p: V(0, 0, 300), w: 44, h: 36 }], hull, { split: 2 });
  for (const s of [1, -1]) {
    k.plates(V(s * 33.2, s > 0 ? -18 : 18, 232), V(0, s, 0), V(0, 0, 1), 36, 34, { hex: hull, du: 9, dv: 12, miss: gappy });
    k.plates(V(s * 22, s * 27.2, 232), V(-s, 0, 0), V(0, 0, 1), 44, 34, { hex: hull, du: 9, dv: 12, miss: gappy });
  }
  for (const [x, y] of [[-12, -8], [12, -8], [0, 10]]) k.loft([{ p: V(x, y, 298), w: 9, h: 9, c: 3 }, { p: V(x, y, 304), w: 12, h: 12, c: 3.5 }, { p: V(x, y, 316), w: 20, h: 20, c: 6 }], dark, { cap: false });
  for (const a of RADIATORS) {
    const d = clawOut(a), z = V(0, 0, 1), o = d.clone().multiplyScalar(34).add(V(0, 0, 232));
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, new THREE.Vector3().crossVectors(z, d), z));
    k.bar(o.clone().add(V(0, 0, 18)), o.clone().addScaledVector(d, 84).add(V(0, 0, 26)), 3.5, 3.5, trim, { up: z });
    for (let i = 0; i < 6; i++) {
      if (k.rng.chance(gappy)) continue;
      k.box(o.clone().addScaledVector(d, 8 + i * 13).add(V(0, 0, 18 + i * 1.3)), [5.4, 0.7, 22 - i * 1.4], i === 5 ? stripe : dark, turn, { lo: 0.9, hi: 1.5 });
    }
  }
  // the cab, off to one side, and its mast
  k.loft([{ p: V(6, 26, 56), w: 10, h: 10 }, { p: V(6, 29, 64), w: 20, h: 20 }, { p: V(6, 29, 92), w: 20, h: 22 }, { p: V(6, 26, 102), w: 14, h: 14 }], hull, { split: 2 });
  k.bar(V(6, 12, 80), V(6, 22, 80), 9, 14, dark, { up: V(0, 0, 1) });
  for (let i = 0; i < 4; i++) k.lamp(V(6 + (i - 1.5) * 4, 31.5, 60.2), V(1.5, 0, 0), V(0, 1.3, -1.1), win, 1.6);
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) k.lamp(V(6 + s * 10.15, 31, 68 + i * 5), V(0, 0, 1.4), V(0, 1.1, 0), win, 1.3);
  k.bar(V(6, 38, 84), V(6, 74, 90), 1.4, 1.4, dark, { up: V(0, 0, 1) });
  k.bar(V(-3, 62, 88), V(15, 62, 88), 1, 1, dark);
  k.lamp(V(6, 75, 90), V(1.2, 0, 0), V(0, 1.2, 0), 0xff4636, 3);
  // the yoke: a heavy knuckled collar
  k.loft([{ p: V(0, 0, 26), w: 34, h: 34, c: 10 }, { p: V(0, 0, 18), w: 62, h: 62, c: 20 }, { p: V(0, 0, -6), w: 66, h: 66, c: 21 }, { p: V(0, 0, -16), w: 40, h: 40, c: 13 }], trim, { split: 2, lo: 0.7 });
  k.loft([{ p: V(0, 0, -15), w: 26, h: 26, c: 8 }, { p: V(0, 0, -40), w: 10, h: 10, c: 3 }], dark, { split: 3 });
}

/** The claw at angle `a` as far as its elbow, on `k` in `paint`. */
function drawArm(k, a, { hull, trim, dark, stripe }) {
  const at = (p, side = 0) => clawPoint(a, p, side), out = clawOut(a), across = V(-Math.sin(a), Math.cos(a), 0);
  k.loft([{ p: at([24, 14]), w: 30, h: 26 }, { p: at([44, 4]), w: 36, h: 30 }, { p: at([58, -4]), w: 30, h: 24 }], hull, { up: out });
  for (const s of [10.5, -10.5]) { // two side beams with the ram between them
    k.loft([{ p: at([46, 0], s), w: 6.5, h: 22 }, { p: at(CLAW.shoulder, s), w: 7.5, h: 27 }, { p: at(CLAW.upper, s), w: 6.5, h: 21 }, { p: at(CLAW.elbow, s), w: 7.5, h: 26 }], hull, { up: out, split: 3 });
    k.loft([{ p: at([64, -6], s * 1.42), w: 2, h: 11 }, { p: at([122, -62], s * 1.42), w: 2, h: 9 }], stripe, { up: out });
  }
  for (const t of [0.12, 0.38, 0.64, 0.88]) { const r = 60 + 72 * t, z = -8 - 66 * t; k.bar(at([r, z], -10), at([r, z], 10), 5, 7, dark, { up: out }); }
  k.bar(at([60, 14]), at([112, -30]), 8, 8, dark, { up: across });
  k.bar(at([104, -24]), at([142, -72]), 4.6, 4.6, 0xb8c0c8, { up: across });
  // the elbow: a drum on its side in a yoke, ringed with lamps
  const [r, z] = CLAW.elbow;
  k.loft([{ p: at([r + 2, z - 6], -17), w: 26, h: 26, c: 8 }, { p: at([r + 2, z - 6], -12), w: 33, h: 33, c: 10 }, { p: at([r + 2, z - 6], 12), w: 33, h: 33, c: 10 }, { p: at([r + 2, z - 6], 17), w: 26, h: 26, c: 8 }], trim, { up: out, lo: 0.7 });
  const flat = across.clone().cross(out);
  for (const s of [17.4, -17.4]) {
    for (let j = 0; j < 8; j++) {
      const b = (j / 8) * Math.PI * 2;
      k.lamp(at([r + 2 + Math.cos(b) * 8.6, z - 6 + Math.sin(b) * 8.6], s), flat.clone().multiplyScalar(1.6).applyAxisAngle(across, -b), out.clone().multiplyScalar(1.6).applyAxisAngle(across, -b), 0xff8a3a, 3.4);
    }
  }
}

/** The claw at angle `a`'s talon: a heavy tapering hook, its back plated, a lit channel down its inner side. */
function drawTalon(k, a, { hull, stripe }) {
  const at = (p, side = 0) => clawPoint(a, p, side), out = clawOut(a), across = V(-Math.sin(a), Math.cos(a), 0), { talon, wide, deep } = CLAW;
  k.loft(talon.map((p, i) => ({ p: at(p), w: wide[i], h: deep[i], c: wide[i] * 0.24 })), hull, { up: out, split: 2 });
  /** `q` moved `e` along the normal of the talon's run `i` on the side `sgn` of r. */
  const off = (i, q, e, sgn) => {
    const d = V(talon[i + 1][0] - talon[i][0], talon[i + 1][1] - talon[i][1], 0).normalize();
    const flip = -d.y > 0 ? sgn : -sgn;
    return [q[0] - d.y * flip * e, q[1] + d.x * flip * e];
  };
  for (let i = 0; i < talon.length - 2; i++) {
    const [r0, z0] = talon[i], [r1, z1] = talon[i + 1];
    k.loft([{ p: at(off(i, [r0, z0 + 3], deep[i] * 0.5 + 3.5, 1)), w: wide[i] * 0.98, h: 4.5, c: 1.4 }, { p: at(off(i, [r1, z1 + 5], deep[i + 1] * 0.5 + 1, 1)), w: wide[i + 1] * 0.94, h: 3, c: 1 }], i === 1 ? stripe : hull, { up: out, lo: 0.95, hi: 1.25 });
  }
  for (let i = 1; i < talon.length - 1; i++) {
    const p0 = at(off(i, talon[i], deep[i] * 0.5 + 0.4, -1)), p1 = at(off(i, talon[i + 1], deep[i + 1] * 0.5 + 0.4, -1));
    k.lamp(p0.clone().lerp(p1, 0.5), p1.clone().sub(p0).multiplyScalar(0.42), across.clone().multiplyScalar(1.5 + wide[i] * 0.05), 0x9fe4ff, 1.4);
  }
}

/** What is left past a cut elbow: torn struts. */
function drawStub(k, a, { dark }) {
  const at = (p, side) => clawPoint(a, p, side);
  for (let i = 0; i < 7; i++) k.bar(at([132 + i * 2, -84 - i], (i - 3) * 3), at([140 + k.rng.range(-4, 12), -100 - k.rng.range(4, 16)], (i - 3) * 4), 2.2, 2.2, dark);
}

/** A taut line of light, a unit long, thin at your ship's end: placed each frame (see stretch). */
function lightLine() {
  const group = new THREE.Group();
  for (const [wide, thin, opacity] of [[0.45, 0.08, 0.9], [1.4, 0.2, 0.18]]) {
    group.add(new THREE.Mesh(new THREE.CylinderGeometry(wide, thin, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(...LINE), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  }
  return group;
}

const _along = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** `line` laid from `from` to `to`. */
function stretch(line, from, to) {
  _along.subVectors(to, from);
  line.scale.set(1, _along.length(), 1);
  line.position.copy(from).addScaledVector(_along, 0.5);
  line.quaternion.setFromUnitVectors(Y, _along.normalize());
}

/** The tear: a ragged rent in space with the tunnel seen through it, its corners pulled toward the claws. */
function createTear() {
  const uTime = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime }, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vAt; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ return n(p)*0.5 + n(p*2.1+7.0)*0.27 + n(p*4.3+3.0)*0.15 + n(p*9.1)*0.08; }
      void main(){
        vec2 p = vAt / ${TEAR_SIZE.toFixed(1)};
        float r = length(p), a = atan(p.y, p.x);
        float lobe = 0.0;
        ${CLAW_ANGLES.map((q) => `{ float d = abs(atan(sin(a - ${q.toFixed(3)}), cos(a - ${q.toFixed(3)}))); lobe = max(lobe, exp(-d * 4.2)); }`).join('\n        ')}
        float jag = (fbm(vec2(a * 2.2 + 40.0, uTime * 0.2)) - 0.5) * 0.5 + (abs(fract(a * 3.4 + fbm(vec2(a * 5.0, 2.0))) - 0.5) - 0.25) * 0.28;
        float edge = (0.13 + 0.40 * lobe) * ${(0.65 + TEAR_OPEN).toFixed(2)} * (1.0 + jag * (1.0 - 0.5 * lobe));
        float s = (edge - r) / edge; // >0 inside
        float px = fwidth(r) / edge;
        float inside = smoothstep(-px, px, s);
        float lane = floor(a * 14.0), ls = h(vec2(lane, 1.0));
        float run = fract(log(r + 0.02) * (1.2 + ls) - uTime * 0.4 + ls * 9.0);
        float across = pow(max(1.0 - abs(fract(a * 14.0) - 0.5) * 2.0, 0.0), 1.5);
        vec3 streak = mix(vec3(0.5, 0.8, 1.0), vec3(0.5, 0.25, 1.0), h(vec2(lane, 5.0))) * smoothstep(0.0, 0.08, run) * pow(max(1.0 - run, 0.0), 4.0) * across;
        vec3 deep = vec3(0.02, 0.05, 0.12) + streak * 1.1 * smoothstep(0.02, 0.2, r);
        float rim = exp(-max(0.0, s) * 13.0), fray = exp(-max(0.0, -s) * 7.0) * (0.35 + 0.65 * fbm(vec2(a * 6.0, r * 14.0 - uTime)));
        vec3 c = inside * (deep + vec3(0.5, 0.85, 1.1) * rim) + (1.0 - inside) * vec3(0.25, 0.55, 0.95) * fray * 0.4;
        float fade = 1.0 - smoothstep(0.7, 1.0, r);
        gl_FragColor = vec4(c * fade, inside * 0.92);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(TEAR_SIZE * 2, TEAR_SIZE * 2), material);
  mesh.position.z = TEAR_Z - 4;
  return { mesh, uTime };
}

/**
 * The view of `sim`'s Snare under `root`: `build()` (a generator, a claw a step, as buildView's) makes it, `sync(time,
 * ship)` lays the lines to your ship at `ship` and follows the claws and the gate. The view's dispose takes its
 * geometries with the rest of `root`'s.
 */
export function createSnareView(sim, root) {
  const snare = sim.snare, paint = PAINTS[snare.side] ?? PAINTS.rogue, scrap = !(snare.side in PAINTS) || snare.side === 'rogue';
  const tint = scrap ? (rng, hex) => ((hex === paint.hull || hex === paint.trim) && rng.chance(0.3) ? rng.pick(SCRAP) : hex) : undefined;
  const gappy = scrap ? 0.3 : 0.08;
  const body = new THREE.Group();
  body.name = 'snare';
  body.position.copy(snare.flight.position);
  body.quaternion.copy(snare.flight.quaternion);
  body.updateMatrix();
  const claws = [], tips = [], end = new THREE.Vector3();
  let tear = null;
  return {
    *build() {
      const material = glowMaterial(TEAR_LIGHT, 0.1);
      const piece = (seed, draw) => {
        const k = createKit(seed, tint);
        draw(k);
        return built(k, material);
      };
      body.add(piece(1, (k) => drawBody(k, paint, gappy)));
      yield;
      for (const [i, a] of CLAW_ANGLES.entries()) {
        const claw = { talon: piece(10 + i, (k) => drawTalon(k, a, paint)), stub: piece(20 + i, (k) => drawStub(k, a, paint)), line: lightLine() };
        body.add(piece(30 + i, (k) => drawArm(k, a, paint)), claw.talon, claw.stub);
        claws.push(claw);
        tips.push(clawPoint(a, CLAW.talon.at(-1)).applyQuaternion(snare.flight.quaternion).add(snare.flight.position));
        root.add(claw.line);
        yield;
      }
      tear = createTear();
      body.add(tear.mesh);
      root.add(body);
      this.sync(0, sim.player.flight.position);
    },
    sync(time, ship) {
      tear.uTime.value = time;
      tear.mesh.visible = !sim.gate; // the gate takes its place (see gate.js)
      for (let i = 0; i < claws.length; i++) {
        const claw = claws[i], broken = snare.broken[i];
        claw.talon.visible = !broken;
        claw.stub.visible = broken;
        claw.line.visible = !broken && sim.player.alive;
        if (claw.line.visible) stretch(claw.line, end.copy(ship), tips[i]);
      }
    },
  };
}
