// The page the pictures are taken in: the whole game (src/main.js), and `bosslooks`, which stands the redrawn Maelstrom
// or Ovarch in a sector the game is flying, in that sector's light, beside today's ships as the game flies them. Each
// ship is a few pieces drawn once with the ship kit and moved as a whole (an arm, a belly door, a plate); what is not
// armour (the black ball, the beams, the brood) is drawn by shaders of its own.
import '../../../src/main.js';
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';
import * as M from './design.js';
import { TURRETS, GUN, PITCH, basis, house, barrels } from './guns.js';
import { arcs as turretArcs, aim, floorAt } from './arcs.js';
import * as O from '../ovarch-look/design.js';

const UNIT = 10, still = createMoves([]);
const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const COMMON = { glass: c(0x0a1118), soot: c(0x0b0c0f), flesh: c(0x888888), mark: c(0x888888), bar: c(0x888888), heat: c(0x3a4048) };
/** Cool warship grey with rust on the clamps alone, violet-white where the field is, warm windows. Bone, plum and acid. */
const PAINTS = {
  maelstrom: { ...COMMON, body: c(0x99a1ac), patch: c(0x757d89), dark: c(0x3d4550), metal: c(0x6d747f), accent: c(0xa9541f), fire: c(0xff9a3c), lamp: c(0xffdfa0), vein: c(0xa884ff, 0.9) },
  ovarch: { ...COMMON, body: c(0x847d74), patch: c(0x50394a), dark: c(0x291b28), metal: c(0x8b816f), accent: c(0x6d3b5c), fire: c(0x86e04a), lamp: c(0xb6f258), vein: c(0xd9786a) },
};
/** The whole ship's size beside its drawing: the Maelstrom about 235 long, the Ovarch today's 127 and its bow. */
const SIZE = { maelstrom: 0.9, ovarch: 0.86 };

const made = new Map();
/** A piece drawn once: its geometry in `ship`'s paint and its engines. */
function piece(ship, key, draw) {
  const id = `${ship}:${key}`;
  if (!made.has(id)) {
    const k = createKit();
    draw(k);
    const geo = bake(k.finish(), PAINTS[ship], UNIT);
    if (ship === 'ovarch') { const f = geo.attributes.finish; for (let i = 0; i < f.count; i++) { f.setZ(i, f.getZ(i) * 0.3); f.setW(i, f.getW(i) * 0.15); } } // grown plate shows little of a navy's panel lines, or its worn edges
    made.set(id, { geo, engines: k.engines.map((e) => [...e.slice(0, 5), -1]), triangles: k.size() });
  }
  return made.get(id);
}
const hullMesh = (ship, key, draw, material) => { const m = new THREE.Mesh(piece(ship, key, draw).geo, material); m.frustumCulled = false; return m; };
function paintFor(window = 1) {
  const m = hullMaterial({ fill: 0.36, rim: 0x4a5a78, window });
  for (const w of m.userData.u.uWound.value) w.set(0, 0, 0, 0); // whole: no char anywhere (a new Vector4 has a w of 1)
  m.userData.u.uFire.value = 1.15;
  m.userData.u.uLamp.value = 0.62;
  return m;
}

// ---------- what is not armour --------------------------------------------------------------------------------------

const NOISE = `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const VERT = `varying vec3 vN, vV, vP; varying float vSeed;
void main() { vP = position; vSeed = modelMatrix[3].x * 0.013 + modelMatrix[3].z * 0.031;
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const shader = (uniforms, body, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: `uniform float uTime, uHot, uAlpha; uniform vec3 uColor; varying vec3 vN, vV, vP; varying float vSeed; ${NOISE}
void main() { float ndv = abs(dot(normalize(vN), normalize(vV))); ${body} }`, ...o });
const uni = (color = 0xffffff, o = {}) => ({ uTime: { value: 0 }, uHot: { value: 0 }, uAlpha: { value: 1 }, uColor: { value: new THREE.Color(color) }, ...o });
const glowing = (o = {}) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });

/** The black ball: nothing inside, a thin violet-white rim, a faint crackle near it. `uHot` as it fires. */
const ballMat = () => shader(uni(), `
  vec3 p = vP * 0.16 + vec3(0.0, uTime * 0.7, uTime * 0.4);
  float rim = pow(1.0 - ndv, 7.0), crack = smoothstep(0.035, 0.0, abs(n3(p) - 0.5)) * smoothstep(0.55, 0.75, n3(p * 0.45 + 7.0)) * pow(1.0 - ndv, 1.2);
  vec3 col = vec3(0.62, 0.45, 1.0) * rim * (2.4 - 1.5 * uHot) + vec3(0.9, 0.86, 1.0) * pow(1.0 - ndv, 12.0) * (1.6 - uHot) + vec3(0.45, 0.3, 0.85) * crack * (0.55 - 0.3 * uHot);
  gl_FragColor = vec4(col, 1.0);`);
/** The little light round it: just past its edge, gone a quarter of its radius out. */
const haloMat = () => shader(uni(), `float a = pow(clamp(ndv / 0.62, 0.0, 1.0), 3.0); gl_FragColor = vec4(vec3(0.36, 0.22, 0.75) * a * (0.2 + 0.3 * uHot), 1.0);`, glowing({ side: THREE.BackSide }));
const beamMat = (core) => shader(uni(0, {}), core
  ? `float f = 0.75 + 0.5 * n3(vec3(vP.y * 0.09, vSeed, 0.0)); gl_FragColor = vec4(mix(vec3(0.55, 0.38, 1.0), vec3(0.95, 0.92, 1.0), ndv * ndv) * uAlpha * 0.8 * f, 1.0);`
  : `gl_FragColor = vec4(vec3(0.34, 0.18, 0.85) * pow(ndv, 2.0) * 0.35 * uAlpha, 1.0);`, glowing());
/** An egg: warm at its heart, plum at its skin, veined, something dark curled in it. `uHot` turns it acid. */
const eggMat = () => shader(uni(), `
  vec3 p = vP * 0.34 + vSeed;
  vec3 col = mix(vec3(0.028, 0.006, 0.026), vec3(0.2, 0.035, 0.055), pow(ndv, 1.4)) + vec3(0.85, 0.34, 0.07) * pow(ndv, 5.0);
  col = mix(col, mix(vec3(0.03, 0.09, 0.005), vec3(0.2, 0.46, 0.03), pow(ndv, 2.6)), uHot);
  col *= 1.0 - 0.45 * smoothstep(0.05, 0.0, abs(n3(p * 1.5) - 0.5));
  col *= 1.0 - 0.6 * smoothstep(0.45, 0.75, n3(p * 0.6 + 4.0)) * smoothstep(0.55, 0.95, ndv);
  col += vec3(0.5, 0.3, 0.35) * pow(1.0 - ndv, 3.0) * 0.25 + vec3(0.9, 0.7, 0.55) * pow(ndv, 40.0) * 0.3;
  gl_FragColor = vec4(col * (0.85 + 0.15 * sin(uTime * 2.0 + vSeed * 9.0) + 0.35 * uHot), 1.0);`);
const glandMat = () => shader(uni(), `
  vec3 col = mix(vec3(0.015, 0.06, 0.004), vec3(0.34, 0.72, 0.06), pow(ndv, 3.4));
  col *= 1.0 - 0.7 * smoothstep(0.09, 0.0, abs(n3(vP * 0.45 + vSeed) - 0.5));
  gl_FragColor = vec4(col * 1.1 + vec3(0.7, 1.0, 0.4) * pow(ndv, 30.0) * 0.5, 1.0);`);
const membraneMat = () => shader(uni(), `
  float veins = smoothstep(0.06, 0.0, abs(n3(vP * 0.11) - 0.5));
  gl_FragColor = vec4(vec3(0.24, 0.72, 0.03) * (0.14 + 0.85 * pow(1.0 - ndv, 1.6) + 0.55 * veins) * uAlpha, 1.0);`, glowing({ side: THREE.DoubleSide }));

const ORB = new THREE.SphereGeometry(1, 20, 14);
const ROUND = new THREE.SphereGeometry(1, 48, 32);
// A brood pod: long, narrow above where it hangs, ribbed round.
const POD = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI, y = -Math.cos(a); return new THREE.Vector2(Math.max(0.001, Math.sin(a) * (1 - 0.3 * y) * (1 - 0.09 * (i % 3 === 0))), y); }), 14);
const POD_Z = POD.clone().rotateX(Math.PI / 2);
const orb = (r, mat, at, scale = [1, 1, 1], from = ORB) => { const g = from.clone().scale(r * scale[0], r * scale[1], r * scale[2]); const m = new THREE.Mesh(g, mat); m.position.set(...at); m.frustumCulled = false; return m; };
const rod = (from, to, r, mat) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 14, 1, true), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.frustumCulled = false;
  return m;
};

// ---------- the Maelstrom ---------------------------------------------------------------------------------------------

let lows = null;
function maelstrom() {
  const group = new THREE.Group(), material = paintFor(), B = M.BALL.z * UNIT, R = M.BALL.r * UNIT;
  group.add(hullMesh('maelstrom', 'hull', M.hull, material));
  const flame = flameMesh(flamesOf(piece('maelstrom', 'hull', M.hull).engines), 0xffb46a, 150 / UNIT, 30 / UNIT, still);
  flame.scale.setScalar(UNIT);
  flame.userData.set(0.45);
  group.add(flame);
  const arms = M.ARMS.map((a) => {
    const turn = new THREE.Group(), hinge = new THREE.Group(), swing = new THREE.Group();
    turn.rotation.z = -a;
    hinge.position.set(0, M.HINGE.out * UNIT, M.HINGE.z * UNIT);
    swing.position.copy(hinge.position).negate();
    const whole = hullMesh('maelstrom', 'arm', M.arm, material), dead = hullMesh('maelstrom', 'armdead', (k) => M.arm(k, { dead: true }), material);
    swing.add(whole, dead);
    hinge.add(swing);
    turn.add(hinge);
    group.add(turn);
    return { hinge, whole, dead };
  });
  const ball = ballMat(), halo = haloMat();
  group.add(orb(R, ball, [0, 0, B], [1, 1, 1], ROUND), orb(R * 1.28, halo, [0, 0, B], [1, 1, 1], ROUND));
  // The crackle that leaps from each whole clamp's pad to the ball's skin.
  const arcMat = new THREE.MeshBasicMaterial({ color: 0xb9a2ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const arcs = new THREE.Group(), light = new THREE.PointLight(0x8a6cff, 110, 110, 1.2);
  light.position.set(0, 0, B);
  group.add(arcs, light);
  // The gun houses on their barbettes: each turns, and its barrels raise in it.
  const floors = (lows ??= turretArcs(M.OPEN, M.LOOSE).map((a) => a.floor)); // worked out once: it is slow
  const guns = TURRETS.map((t) => {
    const [R, U, F] = basis(t).map((v) => new THREE.Vector3(...v)), stand = new THREE.Group(), yaw = new THREE.Group(), lift = new THREE.Group();
    stand.position.set(...t.p).multiplyScalar(UNIT);
    stand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, F));
    lift.position.set(0, GUN.y * UNIT, GUN.z * UNIT);
    lift.add(hullMesh('maelstrom', 'barrels', barrels, material));
    yaw.add(hullMesh('maelstrom', 'house', house, material), lift);
    stand.add(yaw);
    group.add(stand);
    return { yaw, lift };
  });
  const orbs = Array.from({ length: 6 }, () => {
    const o = new THREE.Group();
    o.add(orb(1, ball, [0, 0, 0]), orb(1.55, halo, [0, 0, 0]), orb(1.3, halo, [0, 0, 0]));
    group.add(o);
    return o;
  });
  const wake = new THREE.Group();
  group.add(wake);
  // An orb's wake, segment `n` of `of`: drawn out to a point and fading.
  const wisp = (from, to, size, n, of) => {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), r = (k) => size * 0.42 * (1 - k / of);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.05, r(n + 1)), r(n), d.length(), 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x8a6cf0, transparent: true, opacity: 0.26 * (1 - n / of), blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.frustumCulled = false;
    return m;
  };
  const fire = new THREE.Group(), tracer = new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  group.add(fire);
  const you = hullMesh('maelstrom', 'you', fighter, material);
  group.add(you);
  const beams = new THREE.Group();
  group.add(beams);
  let tick = -1;
  const crackle = (live, t) => {
    const n = Math.floor(t * 9);
    if (n === tick) return;
    tick = n;
    arcs.clear();
    const rnd = (i) => { const x = Math.sin(n * 37.1 + i * 91.7) * 43758.5453; return x - Math.floor(x) - 0.5; };
    for (let j = 0; j < 7; j++) {
      const v = (i) => new THREE.Vector3(rnd(j * 11 + i), rnd(j * 11 + i + 1), rnd(j * 11 + i + 2)).normalize();
      let at = v(100).multiplyScalar(R * 1.01);
      const step = v(130).multiplyScalar(R * 0.24);
      for (let i = 0; i < 5; i++) {
        const next = at.clone().add(step).add(v(160 + i * 3).multiplyScalar(R * 0.12)).setLength(R * (1.02 + Math.abs(rnd(j + i * 5)) * 0.22));
        arcs.add(rod([at.x, at.y, at.z + B], [next.x, next.y, next.z + B], 0.16, arcMat));
        at = next;
      }
    }
    M.ARMS.forEach((a, k) => {
      if (!live[k]) return;
      const up = [Math.sin(a), Math.cos(a)];
      for (const side of [-1, 1]) {
        let from = [up[0] * (R + 1) + up[1] * side * 7, up[1] * (R + 1) - up[0] * side * 7, B + side * 3];
        for (let i = 1; i <= 4; i++) {
          const t2 = i / 4, r = R * (1 + 0.1 * Math.sin(t2 * Math.PI)), turn = a + side * (0.18 + 0.25 * t2);
          const to = [Math.sin(turn) * r + rnd(k * 20 + i * 2 + side) * 5, Math.cos(turn) * r + rnd(k * 20 + i * 2 + 1 + side) * 5, B + side * 3 + rnd(k * 9 + i + side) * 14];
          arcs.add(rod(from, to, 0.22, arcMat));
          from = to;
        }
      }
    });
  };
  /** `open`: how far each arm is swung out; `dead`: whose clamp is broken; `beams`: the ways they go; `power` theirs (under 0.3: the dotted warning). */
  const set = ({ open = [0, 0, 0], dead = [false, false, false], beams: ways = [], power = 1, time = 0, turrets = [], balls, wakes, shots = [], flyer }) => {
    guns.forEach(({ yaw, lift }, k) => {
      const { az = 0, el = 0, kick = 0 } = turrets[k] ?? {};
      yaw.rotation.y = -az;
      lift.rotation.x = Math.max(floorAt(floors[k], az), Math.min(PITCH[1], el));
      lift.children[0].position.z = kick * 0.45 * UNIT;
    });
    // The black orbs: where `balls` puts them ([x, y, z, radius], the ship's frame, in its own units), else circling.
    // Each with the way it has just come drawn behind it (`wakes`: its earlier places, newest first).
    const at = balls ?? (ways.length ? [] : circling(time));
    const ran = wakes ?? (balls || ways.length ? [] : [1, 2, 3, 4, 5].map((n) => circling(time - n * 0.09)));
    orbs.forEach((o, i) => { o.visible = !!at[i] && at[i][3] > 0.05; if (!o.visible) return; o.position.set(at[i][0], at[i][1], at[i][2]).multiplyScalar(UNIT); o.scale.setScalar(at[i][3] * UNIT); });
    wake.clear();
    at.forEach((ball, i) => {
      let from = ball;
      ran.forEach((past, n) => {
        const to = past[i];
        if (from && to && Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) > 0.05) wake.add(wisp(from.slice(0, 3).map((v) => v * UNIT), to.slice(0, 3).map((v) => v * UNIT), from[3] * UNIT, n, ran.length));
        from = to;
      });
    });
    you.visible = !!flyer;
    if (flyer) { you.position.set(...flyer.at).multiplyScalar(UNIT); you.lookAt(group.localToWorld(new THREE.Vector3(...flyer.to).multiplyScalar(UNIT))); you.rotateY(Math.PI); }
    fire.clear();
    for (const [from, to, flash] of shots) {
      fire.add(rod(from.map((v) => v * UNIT), to.map((v) => v * UNIT), 0.5, tracer));
      fire.add(orb(1.1, tracer, to.map((v) => v * UNIT)));
      if (flash) fire.add(orb(3.2, tracer, flash.map((v) => v * UNIT), [1, 1, 1]));
    }
    arms.forEach((arm, k) => {
      arm.hinge.rotation.x = open[k];
      arm.hinge.rotation.z = dead[k] ? 0.34 : 0; // it hangs askew
      arm.whole.visible = !dead[k];
      arm.dead.visible = dead[k];
    });
    ball.uniforms.uTime.value = halo.uniforms.uTime.value = time;
    ball.uniforms.uHot.value = halo.uniforms.uHot.value = ways.length ? power : 0;
    crackle(dead.map((d, k) => !d && open[k] < 0.2), time);
    beams.clear();
    for (const way of ways) {
      const d = new THREE.Vector3(...way).normalize(), from = d.clone().multiplyScalar(R).add(new THREE.Vector3(0, 0, B)).toArray(), to = d.multiplyScalar(2400).add(new THREE.Vector3(0, 0, B)).toArray();
      const core = beamMat(true), glow = beamMat(false);
      core.uniforms.uAlpha.value = glow.uniforms.uAlpha.value = power;
      const off = d.clone().normalize().multiplyScalar(R * 0.7).add(new THREE.Vector3(...from)).toArray();
      const wide = ways.length > 3 ? 1 : 1.8; // three are heavy; nine leave room between them
      const flare = beamMat(false);
      flare.uniforms.uAlpha.value = power * 1.6;
      beams.add(orb(5 + 4 * power, flare, from), rod(from, to, wide * (0.8 * power + 0.12), core), rod(off, to, wide * 2.2 * power, glow));
    }
  };
  const triangles = piece('maelstrom', 'hull', M.hull).triangles + 3 * piece('maelstrom', 'arm', M.arm).triangles + 6 * (piece('maelstrom', 'house', house).triangles + piece('maelstrom', 'barrels', barrels).triangles) + 2 * (ROUND.index.count / 3) + 12 * (ORB.index.count / 3);
  return { group, set, triangles, floors };
}

/** A small fighter for the turrets to follow, nose to -z. */
function fighter(k) {
  k.hull([[-1.3, 0.06, 0.05, 0.05], [-0.3, 0.3, 0.24, 0.18], [0.8, 0.34, 0.2, 0.2]], { section: 'fold', paint: 'patch' });
  k.sheet([[0, -0.2], [1.15, 0.75], [1.1, 0.95], [-1.1, 0.95], [-1.15, 0.75]], -0.05, 0.08, { paint: 'dark' });
  for (const x of [-0.18, 0.18]) k.box([0.2, 0.2, 0.14], [x, 0, 0.88], { paint: 'fire', both: false, cut: 0.02 });
}

/** The six orbs on their round of the arms: two rings' worth of a tilted circle, wider than the arms stand open. */
function circling(time) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + time * 0.55;
    return [Math.sin(a) * 10.2, Math.cos(a) * 10.2, -6.4 + 3.4 * Math.sin(a * 2 + i), 0.72];
  });
}

// ---------- the Ovarch ------------------------------------------------------------------------------------------------

function ovarch() {
  const group = new THREE.Group(), material = paintFor();
  const hull = piece('ovarch', 'hull', O.hull);
  group.add(hullMesh('ovarch', 'hull', O.hull, material));
  const flame = flameMesh(flamesOf(hull.engines), 0x8fe060, 120 / UNIT, 26 / UNIT, still);
  flame.scale.setScalar(UNIT);
  flame.userData.set(0.4);
  group.add(flame);
  const doors = [1, -1].map((s) => {
    const hinge = new THREE.Group(), mesh = hullMesh('ovarch', `door${s}`, (k) => O.door(k, s), material);
    hinge.position.set(s * O.DOOR.x * UNIT, O.DOOR.y * UNIT, 0);
    mesh.position.copy(hinge.position).negate();
    hinge.add(mesh);
    group.add(hinge);
    return { hinge, s };
  });
  // The brood: a great egg in each bay, smaller ones crowded round it.
  const eggs = eggMat(), clutch = [];
  O.BAYS.forEach(([z, size], i) => {
    for (const s of [1, -1]) {
      const put = (x, y, dz, r, stretch) => { const m = orb(r * size * UNIT, eggs, [s * x * UNIT, y * UNIT, (z + dz) * UNIT], stretch, POD); group.add(m); clutch.push({ m, i }); };
      put(1.16, -0.7, -0.22, 0.6, [0.8, 1.45, 0.6]);
      put(1.34, -0.95, 0.34, 0.44, [0.7, 1.6, 0.58]);
      put(1.06, -1.35, 0.1, 0.3, [0.8, 1.5, 0.8]);
    }
  });
  const organ = glandMat();
  const plates = O.PLATES.map(({ at, n }) => {
    const up = new THREE.Vector3(...n), fwd = new THREE.Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize(), side = up.clone().cross(fwd);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, fwd)), base = new THREE.Vector3(...at).multiplyScalar(UNIT);
    const gland = new THREE.Group();
    gland.position.copy(base);
    gland.quaternion.copy(q);
    gland.add(orb(1, organ, [0, -0.2, 0], [5.6, 2.6, 8.6]));
    const lid = new THREE.Group(), mesh = hullMesh('ovarch', 'plate', O.plate, material);
    lid.position.copy(base);
    lid.quaternion.copy(q);
    lid.add(mesh);
    group.add(gland, lid);
    return { lid, gland };
  });
  const sac = membraneMat(), bag = orb(1, sac, [0, -9, 4], [19, 15, 40]);
  group.add(bag);
  const lights = [1, -1].map((s) => { const l = new THREE.PointLight(0xff8a5a, 90, 60, 1.2); l.position.set(s * 25, -12, 4); group.add(l); return l; });
  const ringMat = membraneMat();
  const ring = new THREE.Group();
  ring.position.set(0, -9, 4);
  group.add(ring);
  const shoal = new THREE.Group();
  const fins = Array.from({ length: 12 }, () => { const g = hullMesh('ovarch', 'broodling', O.broodling, material); shoal.add(g); return g; });
  group.add(shoal);
  /** `doors` 0 shut to 1; `swell` the bays' slow breath; `acid` 0 to 1 the belly gone green; `gone` plates broken off; `out` 0 to 1 the shoal's way out; `burst` 0 to 1 the ring's. */
  const set = ({ doors: open = 0, swell = 0, acid = 0, gone = [], out = 0, burst = 0, time = 0 }) => {
    for (const { hinge, s } of doors) hinge.rotation.z = s * 1.15 * open;
    for (const { m, i } of clutch) m.scale.setScalar(1 + swell * 0.07 * Math.sin(i * 1.3 + time * 2.2) + acid * 0.2);
    eggs.uniforms.uTime.value = time;
    eggs.uniforms.uHot.value = acid;
    plates.forEach(({ lid }, k) => { lid.visible = !gone[k]; });
    sac.uniforms.uAlpha.value = acid * 0.22;
    bag.visible = acid > 0.01;
    bag.scale.setScalar(0.85 + 0.3 * acid);
    for (const l of lights) { l.color.set(0xff8a5a).lerp(new THREE.Color(0x86e82a), acid); l.intensity = 85 + 30 * acid; }
    ring.clear();
    if (burst > 0 && burst < 1) {
      ringMat.uniforms.uAlpha.value = (1 - burst) * 0.5;
      const r = 40 + burst * 200;
      ring.add(new THREE.Mesh(new THREE.TorusGeometry(r, 2 + 7 * burst, 14, 120).rotateX(Math.PI / 2), ringMat));
    }
    fins.forEach((g, i) => {
      const t = Math.max(0, Math.min(1, out * 1.6 - (i / 12) * 0.6)), s = i % 2 ? 1 : -1, row = (i % 7) / 7;
      g.visible = t > 0;
      const at = (u) => new THREE.Vector3(s * (3 + u * u * (24 + 30 * ((i * 7) % 5) / 5)), -16 - 36 * u + 14 * u * u * ((i * 3) % 4) / 4, -18 + row * 52 - 46 * u * u);
      g.position.copy(at(t));
      g.lookAt(group.localToWorld(at(t + 0.05)));
      g.rotateY(Math.PI); // its nose is -z
    });
  };
  const triangles = hull.triangles + piece('ovarch', 'door1', (k) => O.door(k, 1)).triangles * 2 + piece('ovarch', 'plate', O.plate).triangles * 4 + clutch.length * (POD.index.count / 3) + 20 * (ORB.index.count / 3);
  return { group, set, triangles };
}

// ---------- the stage ---------------------------------------------------------------------------------------------------

const BUILD = { maelstrom, ovarch };
const S = { ships: {}, origin: new THREE.Vector3(), turn: new THREE.Quaternion(), cast: [] };
const scene = () => starwake.gfx.scene;
const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn).add(S.origin);
const faced = (yaw = 0) => S.turn.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)));

/** The redrawn `name` at `pos`, turned `yaw`, doing `state`. Returns its triangles. */
function put(name, state = {}, pos = [0, 0, 0], yaw = 0) {
  if (!S.ships[name]) { S.ships[name] = BUILD[name](); scene().add(S.ships[name].group); }
  const ship = S.ships[name];
  ship.group.position.copy(at(pos));
  ship.group.quaternion.copy(faced(yaw));
  ship.group.scale.setScalar(SIZE[name]);
  ship.group.updateMatrixWorld(true);
  ship.set(state);
  return Math.round(ship.triangles);
}
const clear = () => { for (const s of Object.values(S.ships)) s.group.removeFromParent(); S.ships = {}; S.cast = []; };
/** The sector's rocks and hulks out of the picture, and a cool fill from the far side of the star. */
function stand({ bearing }) {
  const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false;
  S.origin.set(0, 0, 0);
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos), is = Math.atan2(sun.x, -sun.z);
  S.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - is);
  S.fill?.removeFromParent();
  S.fill = new THREE.Group();
  for (const [from, colour, power] of [[bearing - 1.9, 0x9fb4d8, 1.05], [bearing + 0.5, 0xfff0dd, 0.8]]) {
    const light = new THREE.DirectionalLight(colour, power);
    light.position.copy(at([Math.sin(from) * 1000, 450, -Math.cos(from) * 1000]));
    S.fill.add(light, light.target);
  }
  const under = new THREE.DirectionalLight(0x6f7f9c, 0.45);
  under.position.copy(at([200, -900, -300]));
  S.fill.add(under, under.target);
  scene().add(S.fill);
}
/** Today's ship `role` as the game flies it, held at `pos`, turned `yaw`. */
function today(role, pos, yaw = 0) { starwake.sim.boss = null; S.cast.push({ ship: starwake.sim.spawnBoss(at(pos), role), pos, yaw }); }
/** The Hive-ark as the game flies it, at `pos`, turned `yaw`. */
function hiveark(pos, yaw = 0) { S.ark = { pos, yaw }; return starwake.sim.warpCapital(at(pos), faced(yaw), 'hiveark', { side: 'bloom' }); }
/** Your ship at `pos` looking at `look`; then `n` frames flown, nobody but the cast in the sector, all held where they stand. */
function you(pos, look, n = 3) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(pos), held = new Set(S.cast.map((s) => s.ship));
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) if (!held.has(e) && !held.has(e.mount?.host) && !e.mount?.host?.design) e.alive = false;
    for (const s of S.cast) { s.ship.flight.position.copy(at(s.pos)); s.ship.flight.quaternion.copy(faced(s.yaw)); s.ship.flight.velocity.set(0, 0, 0); s.ship.stun = 999; }
    f.position.copy(p);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0)));
    aim.reset(f.quaternion);
    starwake.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}
/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high, `w` by `h`. */
function snap({ eye, look, fov = 45, w = 1200, h = 800, up = [0, 1, 0] }) {
  const { gfx, view } = starwake, { camera, renderer } = gfx, was = [camera.fov, camera.aspect, camera.far], size = renderer.getSize(new THREE.Vector2());
  renderer.setSize(w, h, false);
  camera.position.copy(at(eye));
  camera.up.set(...up).applyQuaternion(S.turn);
  camera.lookAt(at(look));
  camera.fov = fov;
  camera.aspect = w / h;
  camera.far = Math.max(was[2], 12000);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  view.redraw();
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);
  camera.up.set(0, 1, 0);
  [camera.fov, camera.aspect, camera.far] = was;
  camera.updateProjectionMatrix();
  renderer.setSize(size.x, size.y, false);
  return url;
}
/** The redrawn ship alone as a black shape on white, from `dir`, `span` world units high. */
function shape(name, state, dir, span, w, h) {
  put(name, state);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), alone = new THREE.Scene(), black = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide });
  alone.background = new THREE.Color(0xffffff);
  const copy = S.ships[name].group.clone(true);
  copy.position.set(0, 0, 0);
  copy.quaternion.identity();
  const drop = [];
  copy.traverse((o) => { if (o.isLight || (o.material && o.material.blending === THREE.AdditiveBlending) || o.material?.type === 'ShaderMaterial' && o.material.transparent) drop.push(o); else if (o.isMesh) o.material = black; });
  for (const o of drop) o.removeFromParent();
  alone.add(copy);
  renderer.setSize(w, h);
  const cam = new THREE.OrthographicCamera((-span * w) / h / 2, (span * w) / h / 2, span / 2, -span / 2, 1, 9000);
  cam.position.set(...dir).normalize().multiplyScalar(3000);
  cam.lookAt(0, 0, 0);
  renderer.render(alone, cam);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  renderer.forceContextLoss();
  return url;
}

/** Where turret `k` must lay to bear on `target` (the ship's own units), and whether it can: bearing, elevation. */
function lay(k, target) {
  const t = TURRETS[k], [, U] = basis(t), from = t.p.map((v, i) => v + U[i] * GUN.y), d = target.map((v, i) => v - from[i]), l = Math.hypot(...d), w = aim(t, d.map((v) => v / l));
  const bears = w.el >= floorAt(S.ships.maelstrom.floors[k], w.az) - 1e-3 && w.el <= PITCH[1];
  const fwd = d.map((v) => v / l), muzzles = [-GUN.x, GUN.x].map((x) => {
    const [R, , F] = basis(t), right = [0, 1, 2].map((i) => R[i] * Math.cos(w.az) + F[i] * Math.sin(w.az));
    return from.map((v, i) => v + right[i] * x + fwd[i] * GUN.long);
  });
  return { ...w, bears, muzzles };
}
const sight = () => ({ turrets: TURRETS.map((t) => ({ name: t.name, p: t.p, frame: basis(t) })), floors: S.ships.maelstrom.floors });

window.bosslooks = { put, clear, stand, today, hiveark, you, snap, shape, lay, sight };
