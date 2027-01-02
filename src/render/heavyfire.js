// What the two great weapons of a battle on the ground look like (sim/vehicles.js `greatrockets`, `arcgun`; the ground war's design, section 7b), each like nothing else over it.
// Great rockets: steam while their rails rise, a cloud over the ground as one leaves, the rocket itself and the column of smoke that stands after it. The arc: no jagged spark but a
// ladder of light, two broad strands that wind round each other from the horns to whoever is struck, with rungs between, that opens and thins and is gone. One draw for the rockets, one for the arcs; nothing is made a frame.
import * as THREE from 'three';
import { RAILS } from '../gen/shipkit/rails.js';
import { ATTACKERS, onField } from '../gen/shipkit/vehicles.js';
import { pairAt } from '../sim/greatrockets.js';
import { gunPoint } from '../sim/pivots.js';
import { calm } from './playership.js';
import { NAVY } from './warshots.js';

const ROCKETS = 8, FULL = 1.25;             // drawn at once, and the size, as built, of the vehicle that fire and smoke below are for: a smaller one's are as much smaller
const LONG = Object.freeze(Object.fromEntries(Object.keys(NAVY).map((side) => [side, ATTACKERS[`${side} ${onField(side, 'greatrockets')}`].rails]))); // so many times as long, as they lie on their rails, by navy
const COLUMN = Object.freeze({ apart: 4, wide: 8.5, stands: 6.5 }); // a puff every so many units behind one, how large, and for how long (s)
const STEAMS = 0.05;                        // s between two puffs of steam as the rails rise
const CLOUD = 16;                           // puffs thrown out over the ground as one leaves
const LINKS = 9, LASTS = 0.55;              // arcs at once, and how long one is seen (s)
const STEPS = 56, RUNGS = 13;               // pieces of a strand, rungs between the two
const FIRE = new THREE.Color(3, 1.7, 0.7), WHITE = new THREE.Color(2.4, 2.4, 2.4), PALE = 0.55; // what burns under a rocket; an arc's middle is so far on to white
const Z = new THREE.Vector3(0, 0, -1), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color();

const VERTEX = /* glsl */ `
  attribute vec3 aAt; // along it (0 to 1), across the strand (-1 to 1), which: 0 and 1 the strands, 2 and over a rung, whose place between them is the fraction over 2
  attribute vec3 iFrom, iTo, iColor;
  attribute vec3 iLook; // its age (s), how large it is, whether it comes from the horns, which hold its strands apart
  uniform float uTime;
  varying float vAcross, vAt;
  varying vec3 vColor;
  vec3 strand(float t, float k, vec3 way, float l, vec3 u, vec3 w, float r) {
    float a = t * l / 27.0 * 6.2832 + k * 3.14159 - uTime * 11.0, wide = r * (1.0 - smoothstep(0.78, 1.0, t)) * mix(smoothstep(0.0, 0.2, t), 1.0, iLook.z);
    return iFrom + way * t + (u * cos(a) + w * sin(a)) * wide;
  }
  void main() {
    vec3 way = iTo - iFrom;
    float l = max(length(way), 0.01), old = iLook.x / ${LASTS.toFixed(2)}, r = 2.9 * iLook.y * (1.0 + 0.9 * old * old), t = aAt.x;
    vec3 d = way / l, u = normalize(cross(d, vec3(0.13, 1.0, 0.07))), w = cross(d, u), at, on;
    if (aAt.z < 1.5) { at = strand(t, aAt.z, way, l, u, w, r); on = strand(t + 0.004, aAt.z, way, l, u, w, r) - at; }
    else { vec3 a = strand(t, 0.0, way, l, u, w, r), b = strand(t, 1.0, way, l, u, w, r); at = mix(a, b, fract(aAt.z)); on = b - a + d * 0.001; }
    vec3 look = at - cameraPosition;
    float far = length(look), thick = (aAt.z < 1.5 ? 1.05 : 0.55) * iLook.y * (1.0 - 0.75 * old);
    at += normalize(cross(on, look)) * aAt.y * max(thick, far * 0.0016 * (1.0 - old));
    vAcross = aAt.y;
    vAt = t;
    vColor = iColor * (1.0 - old) * (1.0 - old) * exp(-far * far * 5.0e-7) * step(0.001, 1.0 - old) * (aAt.z < 1.5 ? 1.0 : 0.7);
    gl_Position = old >= 1.0 || t > iLook.x / 0.07 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  varying float vAcross, vAt;
  varying vec3 vColor;
  void main() {
    float in_ = 1.0 - abs(vAcross), core = smoothstep(0.35, 0.8, in_);
    vec3 light = vColor * (1.1 * smoothstep(0.0, 0.4, in_)) + vec3(dot(vColor, vec3(0.4))) * ${PALE.toFixed(2)} * core;
    gl_FragColor = vec4(light, min(0.7, 0.6 * max(max(light.r, light.g), light.b)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Both strands and the rungs of one arc, as strips of quads. */
function ladder() {
  const at = [], index = [], quad = (a, b) => { const n = at.length / 3; for (const [t, k] of [a, b]) at.push(t, -1, k, t, 1, k); index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); };
  for (const k of [0, 1]) for (let i = 0; i < STEPS; i++) quad([i / STEPS, k], [(i + 1) / STEPS, k]);
  for (let i = 0; i < RUNGS; i++) { const t = (i + 0.6) / RUNGS; quad([t, 2.001], [t, 2.999]); }
  return { at, index };
}
/** A great rocket at Cairn's size, its middle at 0, its nose toward -z: pale, its warhead and bands in its navy's colour (the instance's, by `rocketMaterial`). */
export function rocketGeometry() {
  const half = (RAILS.nose + RAILS.tail) / 2, rows = [[0, 0.01], [0, 0.5], [0.9, 1.0], [2.6, 1.44], [3.7, 1.44], [3.7, 1.36], [9.6, 1.36], [9.8, 1.44], [10.9, 1.44], [10.9, 1.36], [15.2, 1.36], [16.4, 1.05], [17.6, 1.2], [17.6, 0.01]];
  const g = new THREE.LatheGeometry(rows.map(([z, r]) => new THREE.Vector2(r, z - half)), 14).rotateX(Math.PI / 2).toNonIndexed(), p = g.attributes.position, paint = new Float32Array(p.count);
  for (let i = 0; i < p.count; i += 3) { const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 + half; for (let k = 0; k < 3; k++) paint[i + k] = z < 3.7 || (z > 9.7 && z < 11) ? 1 : 0; }
  g.setAttribute('aPaint', new THREE.BufferAttribute(paint, 1));
  g.computeVertexNormals();
  return g;
}

/** What they are painted with: their navy's colour on their bands alone. */
export function rocketMaterial() {
  const material = new THREE.MeshLambertMaterial({ color: 0xc8ccd0, flatShading: true });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPaint;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor = mix(vec3(1.0), vColor, aPaint);');
  };
  return material;
}
/** The two weapons' looks in `sim`'s battle, or in an attack on your base whose Garage has them (sim/garagefight.js), under `scene`, through its `effects` (effects.js): `handle(ev)` for their events, `update(dt, time)` each frame. */
export function createHeavyFire(scene, sim, effects) {
  const { at, index } = ladder(), arcs = new THREE.InstancedBufferGeometry(), per = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(LINKS * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  arcs.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); // (three wants one so named; it is aAt)
  arcs.setAttribute('aAt', arcs.attributes.position);
  arcs.setIndex(index);
  const from = per(3), to = per(3), color = per(3), look = per(3), uniforms = { uTime: { value: 0 } };
  for (const [name, a] of Object.entries({ iFrom: from, iTo: to, iColor: color, iLook: look })) arcs.setAttribute(name, a);
  arcs.instanceCount = LINKS;
  const ladders = new THREE.Mesh(arcs, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  ladders.name = 'arc guns';
  ladders.frustumCulled = ladders.visible = false;
  ladders.renderOrder = 4;
  for (let i = 0; i < LINKS; i++) look.setX(i, LASTS);
  const rockets = new THREE.InstancedMesh(rocketGeometry(), rocketMaterial(), ROCKETS), last = Array.from({ length: ROCKETS }, () => ({ serial: -1, slot: null, at: new THREE.Vector3(), left: 0 }));
  rockets.name = 'great rockets';
  rockets.frustumCulled = false;
  rockets.count = 0;
  for (let i = 0; i < ROCKETS; i++) rockets.setColorAt(i, NAVY.compact);
  scene.add(ladders, rockets);
  let next = 0, seen = 0, steam = 0;
  /** Whose vehicles there are: two armies', or your Garage's by the navy that made them. */
  const cars = sim.baseFight?.garage?.cars ?? [], ofGarage = Object.keys(NAVY).map((side) => ({ side, driven: { list: cars.filter((c) => c.make === side).map((c) => c.v) } }));
  /** The navy in whose light the shot of ship `id`, on `side`, is seen: a Garage's is its maker's, whoever you fly for. */
  const navyOf = (id, side) => { const by = sim.baseFight?.garage?.makeOf(id) ?? side; return by in NAVY ? by : 'hegemony'; };

  function link(a, b, side, size, horns) {
    const i = next++ % LINKS, c = NAVY[side];
    from.setXYZ(i, a.x, a.y, a.z);
    to.setXYZ(i, b.x, b.y, b.z);
    color.setXYZ(i, c.r * 1.7, c.g * 1.7, c.b * 1.7);
    look.setXYZ(i, 0, size, horns);
    from.needsUpdate = to.needsUpdate = color.needsUpdate = true;
  }
  /** Smoke and dust thrown out all round over the ground at `p`, as a rocket leaves. */
  function cloud(p, k) {
    const y = sim.terrain.surfaceAt(p.x, p.z) + 2;
    for (let i = 0; i < CLOUD; i++) { const a = (i / CLOUD) * 2 * Math.PI, v = k * (17 + 9 * ((i * 0.618) % 1)); effects.billow(_p.set(p.x, y, p.z), Math.cos(a) * v, 2.5, Math.sin(a) * v, 7 * k, 2.6); }
  }
  function flying(o) {
    if (o.kind !== 'missile' || !(o.skin > 0) || o.clearOf?.rogue || o.big || o.pierce || seen >= ROCKETS) return; // (the rogues' cruiser's: roguerockets.js; a destroyer's: greatmissile.js)
    const n = seen++, by = navyOf(o.source, o.side), size = o.drawn, k = size / FULL;
    _d.copy(o.vel).normalize();
    rockets.setMatrixAt(n, _m.compose(o.pos, _q.setFromUnitVectors(Z, _d), _s.set(size, size, size * LONG[by])));
    rockets.setColorAt(n, _c.copy(NAVY[by]));
    let was = null;
    for (const l of last) if (l.slot === o && l.serial === o.serial) was = l;
    if (!was) { was = last[0]; for (const l of last) if (!l.slot?.active || l.slot.serial !== l.serial) { was = l; break; } was.slot = o; was.serial = o.serial; was.left = 0; was.at.copy(o.pos); }
    const tail = (RAILS.nose + RAILS.tail) * 0.5 * size * LONG[by];
    effects.flame(_p.copy(o.pos).addScaledVector(_d, -tail - 1.5 * k), FIRE, 9 * k, 0.05);
    const gone = was.at.distanceTo(o.pos);
    for (was.left += gone; was.left >= COLUMN.apart; was.left -= COLUMN.apart) effects.billow(_p.copy(o.pos).addScaledVector(_d, -tail - 4 * k - was.left), 0, 1.4, 0, COLUMN.wide * k, COLUMN.stands);
    was.at.copy(o.pos);
  }

  return {
    ladders, rockets,
    handle(ev) {
      if (ev.type === 'greatRocket') { cloud(ev.pos, ev.drawn / FULL); effects.greatMuzzle(ev.pos, _d.copy(ev.dir).negate(), 8 * (ev.drawn / FULL)); }
      else if (ev.type === 'warArc' && ev.what === 'strikes') ev.links.forEach((l, i) => {
        link(l.from, l.to, navyOf(ev.id, ev.side), (i ? 0.62 : 1) * (ev.drawn / FULL), i ? 0 : 1);
        for (let k = 0; k < 6; k++) effects.arcSpark(l.to, NAVY[navyOf(ev.id, ev.side)]);
      });
    },
    update(dt, time) {
      uniforms.uTime.value = calm() ? 0 : time;
      let any = false;
      for (let i = 0; i < LINKS; i++) { const age = look.getX(i); if (age < LASTS) { look.setX(i, age + dt); any = true; } }
      if (any || ladders.visible) look.needsUpdate = true;
      ladders.visible = any;
      steam += dt;
      const puffs = steam >= STEAMS;
      if (puffs) steam %= STEAMS;
      for (const { side, driven: { list } } of sim.groundFight?.armies ?? ofGarage) for (const { ship, kind, salvo, lit } of list) {
        if (!ship.alive) continue;
        const k = ship.sized / FULL;
        if (kind === 'greatrockets' && puffs && salvo.mode === 'set') { // steam from under both tails as they fill
          pairAt(ship, ship.sized, salvo.up, _a, _b);
          for (const s of [-1, 1]) { _d.set(s, 0, 0).applyQuaternion(ship.flight.quaternion); effects.billow(_p.copy(_a).addScaledVector(_d, 5 * k), _d.x * 15 * k, 1, _d.z * 15 * k, (3 + 1.6 * salvo.up) * k, 1.5); }
        } else if (kind === 'arcgun' && lit > 0) { // the light between its horns grows, white in its middle
          effects.flame(gunPoint(ship, 0, _p), NAVY[side], (8 + 24 * ship.ai.charge) * k, 0.05);
          effects.flame(_p, WHITE, (2 + 7 * ship.ai.charge) * k, 0.05);
        }
      }
      seen = 0;
      sim.ordnance.forEachActive(flying);
      rockets.count = seen;
      if (seen) { rockets.instanceMatrix.needsUpdate = true; rockets.instanceColor.needsUpdate = true; }
    },
    dispose() {
      for (const mesh of [ladders, rockets]) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
      rockets.dispose();
    },
  };
}
