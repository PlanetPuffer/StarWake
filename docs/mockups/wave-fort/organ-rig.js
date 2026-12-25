// The Organ stood together from its parts and moved: horns shudder, berths shut, satellites fly to their stations, the
// guns follow a mark, the keel opens and its guards ride the rails out.
import * as THREE from 'three';
import { SHAPES, HORNS, BERTHS, MOUNTS, JETS, NOZZLE, SEAT, LEAF, SAT, SATGUN, BAY, STATIONS, UNIT, GUARD, hornAt, berthAt, mountAt, mouths, rack, kindAt } from './organ-layout.js';
import { leafTurn, SAT_JETS } from './organ-parts.js';
import { createThrusters } from '../../../src/render/thrusters.js';
import { PIVOT } from './parts.js';
import { RING, ANVIL_JETS } from './guards.js';

/** A stream is this much of a thruster flame's width, and this much of its brightness: hard, thin and pale. */
const SLIM = 0.34, PALE = 0.75;
/**
 * The game's manoeuvring thrusters drawn as streams, under \`parent\`, at most \`max\` in one draw: the same mesh, each
 * flame drawn narrower and paler (the game's own would take a slenderness for this).
 */
function streams(parent, max) {
  const thrusters = createThrusters(parent, max), { mesh } = thrusters;
  const slim = new THREE.Matrix4().makeScale(SLIM, SLIM, 1), m = new THREE.Matrix4(), c = new THREE.Color();
  return {
    begin: thrusters.begin,
    add: thrusters.add,
    end() {
      thrusters.end();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        mesh.setMatrixAt(i, m.multiply(slim));
        mesh.getColorAt(i, c);
        mesh.setColorAt(i, c.multiplyScalar(PALE));
      }
    },
  };
}
const levels = (list, level) => list.map(() => level);
/** Every bank's jets, one stream a nozzle: a nozzle's is about eighteen of the fort's units long. */
const BANK_JETS = JETS.map((j) => mouths(j).map((at) => ({ at, dir: j.n, size: NOZZLE.half * 6.2 })));
const scaled = (list, by) => list.map((j) => ({ ...j, at: j.at.map((x) => x * by), size: j.size * by }));
const SAT_STREAMS = SAT_JETS.map((j) => ({ ...j, size: j.size * 2.4 })), ANVIL_STREAMS = ANVIL_JETS.map((j) => ({ ...j, size: j.size * 2 }));
const STILL = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
/** The three great bells astern, as they burn under way: the game's thruster flame at their size. */
const DRIVE = [[1.5, 3.2, 46, 4.2], [8.2, 2.4, 43.5, 2.4], [-5.2, 2.4, 43.5, 2.4]].map(([x, y, z, r]) => ({ at: [x, y, z], dir: [0, 0, 1], size: r * 1.7 }));
// A mouth filling with sound: a pale skin across it that swells out, shudders and draws rings in to its middle.
const FILL_VERT = `uniform float charge; uniform float time; uniform float swell; varying float vIn;
void main() {
  vIn = uv.x;
  float shake = charge * sin(time * 90.0 + uv.y * 31.0 + uv.x * 9.0);
  vec3 p = position;
  p.xy *= 1.0 + 0.025 * shake;
  p.z -= swell * charge * (1.0 - uv.x * uv.x) + 0.3 * shake * (1.0 - uv.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FILL_FRAG = `uniform float charge; uniform float time; varying float vIn;
void main() {
  float rings = pow(0.5 + 0.5 * cos((vIn * 3.0 + time * 5.0) * 6.28318), 4.0);
  gl_FragColor = vec4(0.74, 0.86, 0.90, charge * (0.2 + 0.3 * rings));
}`;
/** A skin across a mouth of outline \`ring\` ([x, y]) at its frame's z, swelling \`swell\` out toward -z: \`set(charge, time)\`. */
function filling(parent, ring, z, swell) {
  const RINGS = 6, EACH = 3, round = ring.length * EACH, pos = [], uv = [], index = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= round; j++) {
    const s = Math.floor(j / EACH) % ring.length, f = (j % EACH) / EACH, [a, b] = [ring[s], ring[(s + 1) % ring.length]], k = i / RINGS;
    pos.push((a[0] + (b[0] - a[0]) * f) * k, (a[1] + (b[1] - a[1]) * f) * k, z);
    uv.push(k, j / round);
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < round; j++) { const a = i * (round + 1) + j, b = a + round + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const uniforms = { charge: { value: 0 }, time: { value: 0 }, swell: { value: swell } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: FILL_VERT, fragmentShader: FILL_FRAG, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  parent.add(mesh);
  return { set(charge, time) { uniforms.charge.value = charge; uniforms.time.value = time; mesh.visible = charge > 0.01; } };
}
/** A satellite's sounding board, its tips, in the fort's units (see board.js). */
const BOARD = [[0, 3.1], [2.75, 0.2], [0, -2.5], [-2.75, 0.2]].map(([x, y]) => [x * SAT, y * SAT]);

/** How hard a burst lit \`since\` seconds ago still fires: at once, held a moment, gone inside a second. */
export const burst = (since) => (since < 0 ? 0 : since < 0.22 ? 1 : Math.max(0, 1 - (since - 0.22) / 0.55));

const Y = new THREE.Vector3(0, 1, 0), v = (p) => new THREE.Vector3(...p), ease = (a) => THREE.MathUtils.smootherstep(a, 0, 1), lerp = THREE.MathUtils.lerp;

/** A copy of model `name`'s drawing in a group of its own, its origin the drawing's, in the drawing's units. */
function part(name, parent, pos = [0, 0, 0]) {
  const m = studio.put(name, { keep: true }), copy = m.holder.children[0].clone(true), group = new THREE.Group();
  m.holder.removeFromParent();
  copy.position.set(0, 0, 0);
  copy.scale.setScalar(1);
  group.add(copy);
  group.position.set(...pos);
  parent.add(group);
  return group;
}
const framed = (parent, matrix) => { const g = new THREE.Group(); matrix.decompose(g.position, g.quaternion, g.scale); parent.add(g); return g; };
const toward = (now, want, step) => now + Math.max(-step, Math.min(step, Math.atan2(Math.sin(want - now), Math.cos(want - now))));

/** A gun in `parent` by `matrix`: `point(target, step)` turns and lifts it toward a target in `root`'s units, no faster than `step`. */
function turret(parent, matrix, root, { yaw: y0 = 0, lift = 0.25 } = {}) {
  const stood = framed(parent, matrix);
  part('turret ring', stood);
  const yaw = part('turret yoke', stood), head = part('turret head', yaw, [0, PIVOT, 0]);
  yaw.rotation.y = y0;
  head.rotation.x = lift;
  return {
    point(target, step = 10) {
      root.updateMatrixWorld(true);
      const d = stood.worldToLocal(root.localToWorld(v(target))).sub(new THREE.Vector3(0, PIVOT, 0));
      yaw.rotation.y = toward(yaw.rotation.y, Math.atan2(-d.x, -d.z), step);
      head.rotation.x = toward(head.rotation.x, Math.max(0, Math.min(1.5, Math.atan2(d.y, Math.hypot(d.x, d.z)))), step);
    },
    set(turn, up) { yaw.rotation.y = turn; head.rotation.x = up; },
  };
}

/** A guard of `kind` in `parent`: `ringing(t, strength)` shimmers its edges; `aim(yaw)` turns the Anvil's belly gun. */
export function guard(kind, parent, side = '') {
  const body = new THREE.Group(), worn = side ? ` ${side}` : '';
  parent.add(body);
  part(kind + worn, body);
  const gun = kind === 'anvil' ? part('anvil gun' + worn, body, [0, -1.45, -0.5]) : null;
  const lines = new THREE.Group();
  body.add(lines);
  for (const [a, b] of RING[kind].flat()) for (let n = 0; n < 3; n++) {
    const d = v(b).sub(v(a)), bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, d.length(), 0.08), new THREE.MeshBasicMaterial({ color: 0xd8efff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    bar.quaternion.setFromUnitVectors(Y, d.clone().normalize());
    const at = v(a).add(v(b)).multiplyScalar(0.5);
    bar.userData = { at, n, side: new THREE.Vector3(at.x, at.y * 0.15, at.z * 0.4).normalize() };
    lines.add(bar);
  }
  const ringing = (t, strength) => {
    lines.visible = strength > 0.01;
    for (const bar of lines.children) {
      const { at, n, side } = bar.userData, wave = (t * 2.6 + n / 3) % 1;
      bar.position.copy(at).addScaledVector(side, 0.2 + wave * 1.5);
      bar.material.opacity = strength * (1 - wave) * 0.5;
    }
  };
  ringing(0, 0);
  return { kind, body, ringing, jets: 0, aim: (yaw) => { if (gun) gun.rotation.y = yaw; } };
}

/** One of the fort's turrets alone on a short stalk, turned and lifted. */
export function lone(yaw, lift) {
  const root = new THREE.Group();
  starwake.gfx.scene.add(root);
  turret(root, new THREE.Matrix4(), root, { yaw, lift });
  return root;
}

/** The Anvil's jets for a guard stood alone on the stage, at \`level\`. */
export function anvilJets(g, level = 1) {
  const thrusters = streams(g.body, 8);
  thrusters.begin();
  thrusters.add(STILL, ANVIL_STREAMS, levels(ANVIL_STREAMS, level), 1, 0);
  thrusters.end();
}

/**
 * The fort stood on the stage, turned `yaw`. `.pose(state)`: `out[i]` 0 berthed to 1 at its station; `shut[i]` a berth's
 * doors; `bay` its doors; `rails` run down; `drop` how far the front five have ridden; `fly` how far they have gone on
 * from the rails; \`glow[i]\` how full a horn's mouth is of sound, \`shake[i]\` its shudder, \`jets[i]\` a bank's level,
 * \`satJets[i]\` a satellite's, \`satGlow[i]\` how full its board is, \`drive\` the main engines', all at time \`t\`.
 */
export function organFort({ yaw = 0 } = {}) {
  const world = studio.put('turret ring', { keep: true }).holder, turn = world.quaternion.clone();
  world.removeFromParent();
  const root = new THREE.Group();
  root.userData.stood = true;
  root.scale.setScalar(UNIT);
  root.quaternion.copy(turn).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw));
  starwake.gfx.scene.add(root);
  part('organ body', root);
  const thrusters = streams(root, 128), drives = createThrusters(root, DRIVE.length);

  const horns = HORNS.map((h, i) => {
    const g = framed(root, hornAt(h));
    part(`organ horn ${i}`, g);
    // Sound fills its whole mouth before it throws.
    const fill = filling(g, SHAPES[h.shape].map(([x, y]) => [(x * 0.95 * h.w) / 2, (y * 0.95 * h.h) / 2]), 0.2, 0.22 * Math.min(h.w, h.h));
    const t = Math.min(h.w, h.h), cone = part('organ driver', g, [0, 0, h.deep - 1.2]);
    cone.scale.setScalar(t / 10);
    return { g, at: v(h.at), fill, cone, rest: h.deep - 1.2, throw: t * 0.13 };
  });

  const berths = BERTHS.map((b, i) => {
    const g = framed(root, berthAt(b));
    part('berth', g);
    const leaves = [-1, 1].map((s) => ({ s, g: part(s < 0 ? 'leaf left' : 'leaf right', g, [s * LEAF.x, 0, LEAF.z]) }));
    g.updateMatrix();
    const seat = v(SEAT).applyMatrix4(g.matrix), station = v(STATIONS[i]);
    const sat = new THREE.Group();
    root.add(sat);
    const docked = part('sat docked', sat), flying = part('sat flying', sat), fill = filling(sat, BOARD, -1.1 * SAT, 1.6 * SAT);
    const gun = turret(sat, new THREE.Matrix4().compose(v(SATGUN.p).multiplyScalar(SAT).addScaledVector(Y, -1.9 * SATGUN.s * SAT + 1.9 * SATGUN.s * SAT), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(SATGUN.s * SAT)), root, { lift: 0.3 });
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(g.quaternion);
    return { g, leaves, sat, docked, flying, fill, seat, station, ahead, gun, turn: g.quaternion.clone() };
  });
  const guns = MOUNTS.map((m, i) => turret(root, mountAt(m), root, { yaw: ((i % 3) - 1) * 0.5, lift: 0.2 + (i % 4) * 0.12 }));

  const doors = [-1, 1].map((s) => ({ s, g: part(s < 0 ? 'bay door left' : 'bay door right', root, [s * (BAY.half + 0.1), BAY.sill, (BAY.fore + BAY.aft) / 2]) }));
  const rails = [0, 1, 2, 3, 4].map((c) => part('launch rail', root, [rack(c, 0)[0], BAY.roof - 1, rack(c, 0)[2] + 0.6]));
  const racked = [];
  for (let c = 0; c < 5; c++) for (let r = 0; r < 5; r++) {
    const g = guard(kindAt(c), root);
    g.body.scale.setScalar(GUARD[g.kind] / UNIT);
    g.body.position.set(...rack(c, r));
    racked.push({ g, c, r });
  }
  const leaving = racked.filter((q) => q.r === 0);

  const self = {
    root, guns, berths, horns, leaving: leaving.map((q) => q.g),
    pose({ out = [], shut = [], bay = 0, rails: run = 0, drop = 0, fly = 0, glow = [], shake = [], jets = [], satJets = [], satGlow = [], drive = 0, t = 0 } = {}) {
      horns.forEach((h, i) => {
        const s = shake[i] ?? 0;
        h.g.position.copy(h.at).add(new THREE.Vector3(Math.sin(t * 71 + i), Math.cos(t * 87 + i * 2), Math.sin(t * 53 + i)).multiplyScalar(0.22 * s));
        // The driver pumps as the horn sounds.
        h.cone.position.z = h.rest - s * h.throw * Math.abs(Math.sin(t * 19 + i));
        h.fill.set(glow[i] ?? 0, t);
      });
      berths.forEach((b, i) => {
        const a = out[i] ?? 0, k = ease(a);
        // Straight out of its berth first, then away to its station.
        const clear = b.seat.clone().addScaledVector(b.ahead, 14), p = k < 0.3 ? b.seat.clone().lerp(clear, ease(k / 0.3)) : clear.clone().lerp(b.station, ease((k - 0.3) / 0.7));
        b.sat.position.copy(p);
        b.sat.quaternion.copy(b.turn).slerp(new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(b.station.x, -b.station.z) * 0.25), ease((a - 0.3) / 0.7));
        b.docked.visible = a < 0.25;
        b.flying.visible = a >= 0.25;
        for (const l of b.leaves) l.g.rotation.y = leafTurn(l.s, ease(shut[i] ?? 0));
        b.fill.set(satGlow[i] ?? 0, t);
      });
      for (const d of doors) d.g.rotation.z = d.s * ease(bay) * 2.45;
      rails.forEach((r) => { r.position.y = lerp(BAY.roof - 0.8, BAY.sill + 0.5, ease(run)); r.scale.y = lerp(0.04, 1, ease(run)); });
      for (const { g, c } of leaving) {
        // Down the rails together; then away, the Forks quick and wide, the Anvils slow and straight ahead.
        const [x, y, z] = rack(c, 0), quick = g.kind === 'fork', away = ease(quick ? Math.min(1, fly * 1.4) : fly);
        g.body.position.set(x * (1 + away * (quick ? 2.8 : 1.4)), y - ease(drop) * 6.5 - away * (quick ? 1 : 6), z - away * (quick ? 20 : 13));
      }
      // The jets: each bank at its level, each flying satellite's two, and any Anvil's that is braking.
      thrusters.begin();
      BANK_JETS.forEach((list, i) => thrusters.add(STILL, list, levels(list, jets[i] ?? 0), i, t));
      berths.forEach((b, i) => { if (satJets[i]) thrusters.add(b.sat, SAT_STREAMS, levels(SAT_STREAMS, satJets[i]), 20 + i, t); });
      for (const { g } of leaving) if (g.jets) thrusters.add(g.body, scaled(ANVIL_STREAMS, GUARD.anvil / UNIT), levels(ANVIL_STREAMS, g.jets), 30, t);
      thrusters.end();
      drives.begin();
      drives.add(STILL, DRIVE, levels(DRIVE, drive), 3, t);
      drives.end();
    },
  };
  self.pose();
  return self;
}
