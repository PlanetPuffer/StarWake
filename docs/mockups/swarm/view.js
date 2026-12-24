// The Swarm drawn in the game's own view: every drone one instanced mesh (their lamps, engines and turns worked out in
// the shader), what breaks off them a second, three command drones, and the launch ship with its cells. `createSwarmView`
// hangs it in the view's scene; call `update(dt, camera)` before each frame is drawn and `hear(event)` with what the sim's half says.
import * as THREE from 'three';
import { CELLS, cellAt, cellGeometry, commandGeometry, droneGeometry, launchShip, wreckGeometry } from './models.js';
import { SWARM } from './swarm.js';

const RED = new THREE.Color(1, 0.24, 0.1), PALE = new THREE.Color(1, 0.86, 0.62), FIRE = new THREE.Color(0.55, 0.78, 1);
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), SIZE = new THREE.Vector3().setScalar(SWARM.scale);
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _z = new THREE.Vector3(), _u = new THREE.Vector3(), _o = new THREE.Vector3(), _qs = new THREE.Quaternion();
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** One material for every machine of it: painted steel, and the parts marked `glow` lit by the instance's `aLight`: its gun's lamp, the order passing through it, its engine and whether it has power. */
function steel(instanced, root = instanced ? 1.2 : 3.4) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.28 });
  m.userData.light = { value: new THREE.Vector4(0, 0, 0.6, 1) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLight: m.userData.light, uRed: { value: RED }, uPale: { value: PALE }, uFire: { value: FIRE } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow; ${instanced ? 'attribute vec4 aLight;' : 'uniform vec4 uLight;'} varying float vGlow; varying vec4 vLight;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = glow; vLight = ${instanced ? 'aLight' : 'uLight'};\nif (glow > 1.5 && glow < 2.5) transformed.z += (transformed.z - ${root.toFixed(1)}) * (vLight.z * 2.4 - 0.9) * vLight.w;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec4 vLight; uniform vec3 uRed; uniform vec3 uPale; uniform vec3 uFire;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float power = vLight.w;
        if (vGlow > 2.5) totalEmissiveRadiance += uPale * (0.1 + 1.9 * vLight.y) * power;
        else if (vGlow > 1.5) totalEmissiveRadiance += uFire * (0.35 + 0.75 * vLight.z) * power;
        else if (vGlow > 0.5) totalEmissiveRadiance += (uRed * (0.06 + 2.6 * vLight.x) + uPale * 1.7 * vLight.y) * power;
        else totalEmissiveRadiance += diffuseColor.rgb * (uPale * 0.4 * vLight.y + uRed * 0.08 * vLight.x) * power;`);
  };
  m.customProgramCacheKey = () => `swarm ${instanced} ${root}`;
  return m;
}

/** A soft round light. */
function softMap() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  c.width = c.height = 64;
  for (let i = 0; i <= 8; i++) r.addColorStop(i / 8, `rgba(255,255,255,${((1 - i / 8) ** 2.6).toFixed(3)})`);
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createSwarmView(scene, swarm, player, effects, { shape = 'B', most = 260, launcher = null } = {}) {
  const N = swarm.N, body = new THREE.InstancedMesh(droneGeometry(shape), steel(true), N), light = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  body.geometry.setAttribute('aLight', light);
  body.frustumCulled = false;
  const wreck = new THREE.InstancedMesh(wreckGeometry(), steel(true), most), wreckLight = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  wreck.geometry.setAttribute('aLight', wreckLight);
  wreck.frustumCulled = false;
  wreck.count = 0;
  const map = softMap(), commands = swarm.commands.map((c) => {
    const mesh = new THREE.Mesh(commandGeometry(shape), steel(false)), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: PALE, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    mesh.scale.setScalar(SWARM.command.scale);
    scene.add(mesh, halo);
    return { c, mesh, halo, lit: 0, face: new THREE.Vector3(0, 0, 1), twin: null, spin: new THREE.Vector3(), dead: 0 };
  });
  scene.add(body, wreck);
  const faceX = new Float32Array(N), faceY = new Float32Array(N), faceZ = new Float32Array(N).fill(1), spin = new Float32Array(N), pieces = [], due = [];
  let ship = null, time = 0;
  if (launcher) {
    ship = new THREE.Group();
    const hull = new THREE.Mesh(launchShip(), steel(false, 185)), spots = [];
    for (const side of [1, -1]) for (let c = 0; c < CELLS.cols; c++) for (let r = 0; r < CELLS.rows; r++) { const at = cellAt(c, r, side); if (Math.abs(at[2]) < 140 && Math.min(...[-150, -76, 0, 76, 145].map((z) => Math.abs(at[2] - z + 6))) > 7) spots.push([at, side]); }
    const cells = new THREE.InstancedMesh(cellGeometry(), steel(true), spots.length), l = new Float32Array(spots.length * 4).fill(1);
    cells.geometry.setAttribute('aLight', new THREE.InstancedBufferAttribute(l, 4));
    cells.frustumCulled = false;
    spots.forEach(([at, side], i) => cells.setMatrixAt(i, _m.compose(_p.set(side * 23.4, at[1], at[2]), _q.setFromAxisAngle(UP, (side * Math.PI) / 2), ONE)));
    hull.material.userData.light.value.set(0, 0, 0.42, 1);
    ship.add(hull, cells);
    ship.position.copy(launcher.position);
    ship.quaternion.copy(launcher.quaternion);
    scene.add(ship);
  }

  const throwPiece = (x, y, z, vx, vy, vz, size) => {
    if (pieces.length >= most) pieces.shift();
    const a = Math.random() * 6.283, b = Math.random() * 2 - 1, r = Math.sqrt(1 - b * b), s = 8 + 22 * Math.random();
    pieces.push({ x, y, z, vx: vx * 0.5 + Math.cos(a) * r * s, vy: vy * 0.5 + b * s, vz: vz * 0.5 + Math.sin(a) * r * s, ax: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), turn: Math.random() * 6, rate: 3 + 6 * Math.random(), life: 2.2 + 1.6 * Math.random(), age: 0, size });
  };
  /** The sim gives the command drones a plain ship's mesh of its own: not drawn, the one here in its place. */
  function hideTwin(k) {
    if (k.twin?.parent) { k.twin.visible = false; return; }
    k.twin = null;
    scene.traverse((o) => { if (!k.twin && o !== k.mesh && o.userData.setEngines && o.position.distanceToSquared(k.c.ship.flight.position) < 40) k.twin = o; });
    if (k.twin) k.twin.visible = false;
  }

  return {
    body, commands, ship, pieces,
    hear(e) {
      if (e.type === 'down') due.push({ ...e, at: time + e.delay });
      else if (e.type === 'hurt') effects.sparks(_p.set(swarm.px[e.i], swarm.py[e.i], swarm.pz[e.i]), false);
      else if (e.type === 'commandDown') { effects.explosion(e.pos, 1.5); effects.pop(e.pos, 30); for (let i = 0; i < 14; i++) throwPiece(e.pos.x, e.pos.y, e.pos.z, 0, 0, 0, 1.9); }
    },
    /** `alpha`: between the last two steps. */
    update(dt, alpha = 1) {
      time += dt;
      for (let n = due.length - 1; n >= 0; n--) if (due[n].at <= time) { // a drone breaks up: a flash, two or three pieces of it
        const e = due[n];
        due.splice(n, 1);
        _p.set(e.x + e.vx * e.delay, e.y + e.vy * e.delay, e.z + e.vz * e.delay);
        effects.pop(_p, 3.2);
        effects.sparks(_p, true);
        if (e.by === -1 && n % 3 === 0) effects.explosion(_p, 0.16);
        for (let k = 0; k < 3; k++) throwPiece(_p.x, _p.y, _p.z, e.vx, e.vy, e.vz, 1.3);
      }
      let n = 0;
      const eye = player.flight.position, ease = 1 - Math.exp(-5 * dt), aims = swarm.act === 'hold' && swarm.shape !== 'run' && swarm.shape !== 'spear', L = light.array;
      for (let i = 0; i < N; i++) {
        const st = swarm.state[i];
        if (!st) continue;
        const x = swarm.ox[i] + (swarm.px[i] - swarm.ox[i]) * alpha, y = swarm.oy[i] + (swarm.py[i] - swarm.oy[i]) * alpha, z = swarm.oz[i] + (swarm.pz[i] - swarm.oz[i]) * alpha;
        const vx = swarm.vx[i], vy = swarm.vy[i], vz = swarm.vz[i], v = Math.hypot(vx, vy, vz);
        const dark = st === 2;
        if (!dark && swarm.thrown[i] <= 0) { // its nose: along its way while it goes somewhere, on you (the whole wall one way) while it stands
          if (v > 70 || (!aims && v > 24)) _d.set(vx / v, vy / v, vz / v);
          else if (swarm.shape === 'wall' || swarm.shape === 'spear') _d.copy(swarm.way);
          else _d.set(eye.x - x, eye.y - y, eye.z - z).normalize();
          faceX[i] += (_d.x - faceX[i]) * ease; faceY[i] += (_d.y - faceY[i]) * ease; faceZ[i] += (_d.z - faceZ[i]) * ease;
        } else spin[i] += dt * (1.2 + (i % 5) * 0.5) * (i % 2 ? 1 : -1);
        if (!dark && swarm.thrown[i] <= 0) spin[i] *= Math.exp(-3 * dt);
        _z.set(-faceX[i], -faceY[i], -faceZ[i]).normalize();
        _d.crossVectors(Math.abs(_z.y) > 0.96 ? _u.set(1, 0, 0) : UP, _z).normalize();
        _u.crossVectors(_z, _d);
        _q.setFromRotationMatrix(_m.makeBasis(_d, _u, _z));
        if (Math.abs(spin[i]) > 0.01) _q.multiply(_qs.setFromAxisAngle(_o.set(0.6, (i % 3) - 1, 0.7).normalize(), spin[i]));
        body.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q, SIZE));
        const on = dark ? (swarm.wait[i] > 0 ? 1 : 0) : 1;
        L[n * 4] = clamp01(swarm.tell[i]); L[n * 4 + 1] = swarm.orders[i]; L[n * 4 + 2] = dark ? 0 : clamp01(0.25 + v / 180); L[n * 4 + 3] = on;
        n++;
      }
      body.count = n;
      body.instanceMatrix.needsUpdate = light.needsUpdate = true;

      for (const k of commands) {
        const { c, mesh, halo } = k, alive = c.ship.alive;
        hideTwin(k);
        mesh.visible = alive;
        halo.visible = alive;
        if (!alive) continue;
        const to = c.lit > 0 ? 1 : 0;
        k.lit += (to - k.lit) * (1 - Math.exp(-(to ? 14 : 5) * dt));
        _p.lerpVectors(c.prev, c.pos, alpha);
        mesh.position.copy(_p);
        const v = c.vel.length();
        _d.copy(v > 60 ? _o.copy(c.vel).normalize() : _o.copy(eye).sub(_p).normalize());
        k.face.lerp(_d, 1 - Math.exp(-3 * dt)).normalize();
        _z.copy(k.face).negate();
        _d.crossVectors(UP, _z).normalize();
        _u.crossVectors(_z, _d);
        mesh.quaternion.setFromRotationMatrix(_m.makeBasis(_d, _u, _z));
        mesh.material.userData.light.value.set(0, k.lit, clamp01(0.2 + v / 180), 1);
        halo.position.copy(_p).addScaledVector(_o.copy(eye).sub(_p).normalize(), 5);
        if (shape === 'A') halo.position.addScaledVector(_u, 2.3);
        halo.scale.setScalar(34 * k.lit + 0.01);
        halo.material.opacity = 0.45 * k.lit;
      }

      for (let i = pieces.length - 1; i >= 0; i--) if ((pieces[i].age += dt) > pieces[i].life) pieces.splice(i, 1);
      pieces.forEach((q, i) => {
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        const left = 1 - q.age / q.life;
        wreck.setMatrixAt(i, _m.compose(_p.set(q.x, q.y, q.z), _q.setFromAxisAngle(q.ax, q.turn + q.rate * q.age), _o.setScalar(q.size * Math.min(1, left * 4))));
        wreckLight.setXYZW(i, Math.max(0, 1 - q.age * 1.6), 0, 0, 1);
      });
      wreck.count = pieces.length;
      wreck.instanceMatrix.needsUpdate = wreckLight.needsUpdate = true;
    },
  };
}
