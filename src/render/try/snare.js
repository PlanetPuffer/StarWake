// Scratch: the Snare drawn from its plan's joints.
import * as THREE from 'three';
import { createKit, glowMaterial } from './kit.js';
import { CLAW, CLAW_ANGLES, TEAR_Z, clawPoint } from '../../gen/snareplan.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createSnare({ hull, trim, dark, stripe, window: win }, { broken = [], tear = true, lineTo = 1 } = {}) {
  const k = createKit(77), object = new THREE.Group();
  const lines = [];
  // the spine: an open truss with a core running through it, its tanks and its pipes
  k.truss(V(0, 0, 12), V(0, 0, 226), 26, 26, 3.4, trim, { step: 22 });
  k.loft([{ p: V(0, 0, 14), w: 12, h: 12 }, { p: V(0, 0, 226), w: 12, h: 12 }], dark, { split: 14 });
  for (const [z, x, y, l] of [[120, 19, -6, 34], [120, -19, -6, 34], [164, 0, -21, 26], [196, 18, 6, 20]]) {
    k.loft([{ p: V(x, y, z - l), w: 8, h: 8, c: 3 }, { p: V(x, y, z - l + 6), w: 13, h: 13, c: 4 }, { p: V(x, y, z + l - 6), w: 13, h: 13, c: 4 }, { p: V(x, y, z + l), w: 8, h: 8, c: 3 }], hull, { split: 2 });
    for (const q of [-0.5, 0.5]) k.loft([{ p: V(x, y, z + q * l - 1.5), w: 15, h: 15, c: 4.5 }, { p: V(x, y, z + q * l + 1.5), w: 15, h: 15, c: 4.5 }], dark);
  }
  for (const s of [1, -1]) k.pipe([V(s * 9, 15, 20), V(s * 12, 17, 80), V(s * 9, 16, 150), V(s * 14, 20, 226)], 1.5, dark);
  // the reactor block: three stepped hulls, its bells, four long radiators
  k.loft([{ p: V(0, 0, 222), w: 40, h: 34 }, { p: V(0, 0, 230), w: 62, h: 50 }, { p: V(0, 0, 268), w: 66, h: 54 }, { p: V(0, 0, 276), w: 50, h: 42 }, { p: V(0, 0, 300), w: 44, h: 36 }], hull, { split: 2 });
  for (const s of [1, -1]) k.plates(V(s * 33.2, s > 0 ? -18 : 18, 232), V(0, 0, 1), V(0, s, 0), 34, 36, { hex: hull, du: 12, dv: 9 });
  for (const s of [1, -1]) k.plates(V(s > 0 ? 22 : -22, s * 27.2, 232), V(0, 0, 1), V(-s, 0, 0), 34, 44, { hex: hull, du: 12, dv: 9 });
  for (const [x, y] of [[-12, -8], [12, -8], [0, 10]]) k.loft([{ p: V(x, y, 298), w: 9, h: 9, c: 3 }, { p: V(x, y, 304), w: 12, h: 12, c: 3.5 }, { p: V(x, y, 316), w: 20, h: 20, c: 6 }], dark, { cap: false });
  for (const a of [0.42, Math.PI - 0.42, Math.PI + 0.42, -0.42]) {
    const d = V(Math.cos(a), Math.sin(a), 0), z = V(0, 0, 1), o = d.clone().multiplyScalar(34).add(V(0, 0, 232));
    k.bar(o.clone().add(V(0, 0, 18)), o.clone().addScaledVector(d, 84).add(V(0, 0, 26)), 3.5, 3.5, trim, { up: z });
    for (let i = 0; i < 6; i++) {
      const p = o.clone().addScaledVector(d, 8 + i * 13).add(V(0, 0, 18 + i * 1.3));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, new THREE.Vector3().crossVectors(z, d), z));
      k.box(p, [5.4, 0.7, 22 - i * 1.4], i === 5 ? stripe : dark, q, { lo: 0.9, hi: 1.5 });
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
  // its three claws
  CLAW_ANGLES.forEach((a, ci) => {
    const at = (p, side = 0) => clawPoint(a, p, side), outV = V(Math.cos(a), Math.sin(a), 0), sideV = V(-Math.sin(a), Math.cos(a), 0);
    const down = broken[ci];
    k.loft([{ p: at([24, 14]), w: 30, h: 26 }, { p: at([44, 4]), w: 36, h: 30 }, { p: at([58, -4]), w: 30, h: 24 }], hull, { up: outV, split: 1 });
    // the upper arm: two side beams with the ram between them
    for (const s of [10.5, -10.5]) {
      k.loft([{ p: at([46, 0], s), w: 6.5, h: 22 }, { p: at(CLAW.shoulder, s), w: 7.5, h: 27 }, { p: at([112, -48], s), w: 6.5, h: 21 }, { p: at(CLAW.elbow, s), w: 7.5, h: 26 }], hull, { up: outV, split: 3 });
      k.loft([{ p: at([64, -6], s * 1.42), w: 2, h: 11 }, { p: at([122, -62], s * 1.42), w: 2, h: 9 }], stripe, { up: outV, split: 1 });
    }
    for (const t of [0.12, 0.38, 0.64, 0.88]) { const r = 60 + 72 * t, z = -8 - 66 * t; k.bar(at([r, z], -10), at([r, z], 10), 5, 7, dark, { up: outV }); }
    k.bar(at([60, 14]), at([112, -30]), 8, 8, dark, { up: sideV });
    k.bar(at([104, -24]), at([148, -72]), 4.6, 4.6, 0xb8c0c8, { up: sideV });
    if (down) {
      for (let i = 0; i < 7; i++) k.bar(at([132 + i * 2, -78 - i], (i - 3) * 3), at([140 + k.rng.range(-4, 12), -92 - k.rng.range(4, 16)], (i - 3) * 4), 2.2, 2.2, dark);
      return;
    }
    // the elbow: a drum on its side in a yoke, its glowing joint outward
    k.loft([{ p: at([142, -90], -17), w: 26, h: 26, c: 8 }, { p: at([142, -90], -12), w: 33, h: 33, c: 10 }, { p: at([142, -90], 12), w: 33, h: 33, c: 10 }, { p: at([142, -90], 17), w: 26, h: 26, c: 8 }], trim, { up: outV, lo: 0.7 });
    for (const s of [18, -18]) for (let j = 0; j < 8; j++) { const b = (j / 8) * Math.PI * 2; k.lamp(at([142 + Math.cos(b) * 8.6, -90 + Math.sin(b) * 8.6], s * 0.965), sideV.clone().cross(outV).multiplyScalar(1.6).applyAxisAngle(sideV, -b), outV.clone().multiplyScalar(1.6).applyAxisAngle(sideV, -b), 0xff8a3a, 3.4); }
    // the talon: a heavy tapering hook, its back armoured in overlapping plates
    const spine = [[144, -94], [150, -122], [143, -152], [126, -182], [102, -208], [78, -226], [58, -236]], wide = [25, 27, 25, 21, 16, 11, 5], deep = [24, 27, 25, 21, 16, 10, 4];
    k.loft(spine.map((p, i) => ({ p: at(p), w: wide[i], h: deep[i], c: wide[i] * 0.24 })), hull, { up: outV, split: 2 });
    for (let i = 0; i < 5; i++) {
      const [r0, z0] = spine[i], [r1, z1] = spine[i + 1], d = V(r1 - r0, z1 - z0, 0).normalize(), n = [-d.y, d.x], sgn = n[0] > 0 ? 1 : -1;
      const off = (q, e) => [q[0] + n[0] * sgn * e, q[1] + n[1] * sgn * e];
      k.loft([{ p: at(off([r0 - d.x * 3, z0 - d.y * 3], deep[i] * 0.5 + 3.5)), w: wide[i] * 0.98, h: 4.5, c: 1.4 }, { p: at(off([r1 - d.x * 5, z1 - d.y * 5], deep[i + 1] * 0.5 + 1)), w: wide[i + 1] * 0.94, h: 3, c: 1 }], i === 1 ? stripe : hull, { up: outV, lo: 0.95, hi: 1.25, split: 1 });
    }
    // the light it holds the tear by: a lit channel down its inner side, and the line from its tip
    for (let i = 1; i < 6; i++) {
      const [r0, z0] = spine[i], [r1, z1] = spine[i + 1], d = V(r1 - r0, z1 - z0, 0).normalize(), n = [-d.y, d.x], sgn = n[0] > 0 ? -1 : 1, e = deep[i] * 0.5 + 0.4, e2 = deep[i + 1] * 0.5 + 0.4;
      const p0 = at([r0 + n[0] * sgn * e, z0 + n[1] * sgn * e]), p1 = at([r1 + n[0] * sgn * e2, z1 + n[1] * sgn * e2]);
      k.lamp(p0.clone().lerp(p1, 0.5), p1.clone().sub(p0).multiplyScalar(0.42), sideV.clone().multiplyScalar(1.5 + wide[i] * 0.05), 0x9fe4ff, 2.6);
    }
    lines.push([at(CLAW.tip), at([26 * lineTo, TEAR_Z - 4])]);
  });
  const g = k.geometry(), p = g.attributes.position, n = g.attributes.normal, gl = g.attributes.aGlow, d = V(0, 0, 0), centre = V(0, 0, TEAR_Z);
  if (tear) for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).sub(centre);
    const l = d.length(), f = -(d.x * n.getX(i) + d.y * n.getY(i) + d.z * n.getZ(i)) / l;
    gl.setX(i, Math.max(0, f * 0.85 + 0.15) * Math.min(1.6, (95 / l) ** 2));
  }
  const mesh = new THREE.Mesh(g, glowMaterial([1.0, 2.2, 3.4], { fill: 0.1 }));
  object.add(mesh, k.lamps());
  for (const [a, b] of lines) object.add(lightLine(a, b, 1.5));
  object.userData.triangles = k.triangles();
  return object;
}

/** A taut line of light from a to b. */
export function lightLine(a, b, w, color = [1.6, 3.2, 4.2]) {
  const len = a.distanceTo(b), g = new THREE.Group();
  for (const [r, o] of [[w * 0.45, 1], [w * 1.6, 0.22]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    g.add(m);
  }
  g.position.copy(a).add(b).multiplyScalar(0.5);
  g.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return g;
}

/** The tear itself: a ragged rent in space, the tunnel seen through it; `open` 0 (pinned to a slit) to 1. */
export function createTear(size = 150, open = 0.45) {
  const uniforms = { uTime: { value: 3.1 }, uOpen: { value: open } };
  const m = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vAt; uniform float uTime, uOpen;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ return n(p)*0.5 + n(p*2.1+7.0)*0.27 + n(p*4.3+3.0)*0.15 + n(p*9.1)*0.08; }
      void main(){
        vec2 p = vAt / ${size.toFixed(1)};
        float r = length(p), a = atan(p.y, p.x);
        // three corners, pulled out toward the claws, and ragged between them
        float lobe = 0.0;
        ${CLAW_ANGLES.map((q) => `{ float d = abs(atan(sin(a - ${q.toFixed(3)}), cos(a - ${q.toFixed(3)}))); lobe = max(lobe, exp(-d * 4.2)); }`).join('\n        ')}
        float jag = (fbm(vec2(a * 2.2 + 40.0, uTime * 0.2)) - 0.5) * 0.5 + (abs(fract(a * 3.4 + fbm(vec2(a * 5.0, 2.0))) - 0.5) - 0.25) * 0.28;
        float edge = (0.13 + 0.40 * lobe) * (0.65 + uOpen) * (1.0 + jag * (1.0 - 0.5 * lobe));
        float s = (edge - r) / edge; // >0 inside
        float px = fwidth(r) / edge;
        float inside = smoothstep(-px, px, s);
        // through it: the tunnel's streaks, running in to a dark middle
        float lane = floor(a * 14.0), ls = h(vec2(lane, 1.0));
        float run = fract(log(r + 0.02) * (1.2 + ls) - uTime * 0.4 + ls * 9.0);
        float across = pow(1.0 - abs(fract(a * 14.0) - 0.5) * 2.0, 1.5);
        vec3 streak = mix(vec3(0.5, 0.8, 1.0), vec3(0.5, 0.25, 1.0), h(vec2(lane, 5.0))) * smoothstep(0.0, 0.08, run) * pow(1.0 - run, 4.0) * across;
        vec3 deep = vec3(0.02, 0.05, 0.12) + streak * 1.1 * smoothstep(0.02, 0.2, r);
        float rim = exp(-max(0.0, s) * 13.0), fray = exp(-max(0.0, -s) * 7.0) * (0.35 + 0.65 * fbm(vec2(a * 6.0, r * 14.0 - uTime)));
        vec3 hot = vec3(0.9, 1.5, 1.9);
        vec3 c = inside * (deep + hot * rim * 1.5) + (1.0 - inside) * vec3(0.35, 0.75, 1.25) * fray * 0.55;
        float fade = 1.0 - smoothstep(0.7, 1.0, r);
        gl_FragColor = vec4(c * fade, inside * 0.92);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), m);
  mesh.position.z = TEAR_Z - 4;
  mesh.userData.uniforms = uniforms;
  return mesh;
}
