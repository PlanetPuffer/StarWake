// The dead ship's own guns and the crates adrift in it, drawn (see src/sim/wreckinside.js): the guns grey and worn as the
// wreck is, each with one dull red eye, dark while it sleeps; the crates with a small amber lamp, by which they are found in
// the dark. Their shade is painted on, as no light of the scene's knows what the wreck's walls hide.
import * as THREE from 'three';
import { GUN, CRATE } from '../sim/wreckinside.js';
import { createKit } from './meshkit.js';

const PLATE = 0x6d747d, DARK = 0x363b43, RUST = 0x5f4436, CASE = 0x82745a;
const EYE = new THREE.Color(1, 0.16, 0.08), LAMP = new THREE.Color(1, 0.62, 0.22), WHOLE = new THREE.Color(1, 1, 1), BROKEN = new THREE.Color(0.34, 0.32, 0.31);
/** How wide a light's glow is, and how bright an eye that follows someone is beside one about to fire. */
const EYE_SIZE = 7, LAMP_SIZE = 8, WATCHING = 0.55;
/** What of its paint shows on a face: this much, and more the more it faces its own way up. */
const SHADE = [0.62, 0.3], UP = new THREE.Vector3(0.3, 0.9, 0.3).normalize();
const Y = new THREE.Vector3(0, 1, 0), FORWARD = new THREE.Vector3(0, 0, -1);

/** Past this far from the wreck's middle (it is some 800 long) nothing in it is drawn. */
const SEEN = 1100;

const v = (x, y, z) => new THREE.Vector3(x, y, z);

/** What `kit` built, its shade painted on. */
function shaded(kit) {
  const g = kit.geometry(), n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < c.count; i++) {
    const k = SHADE[0] + SHADE[1] * (n.getX(i) * UP.x + n.getY(i) * UP.y + n.getZ(i) * UP.z);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  g.deleteAttribute('aGlow');
  g.deleteAttribute('normal');
  return g;
}

/** A gun's foot, its wall under it (−y); the middle of the gun at the origin. All of it is within its radius, or in the wall. */
function footGeometry() {
  const kit = createKit(4), low = -GUN.radius * 0.8;
  kit.loft([{ p: v(0, low - 0.4, 0), w: 6.4, h: 6.4 }, { p: v(0, low + 0.7, 0), w: 5.6, h: 5.6 }], PLATE, { up: FORWARD });
  kit.loft([{ p: v(0, low + 0.7, 0), w: 3.4, h: 3.4 }, { p: v(0, -0.6, 0), w: 2.4, h: 2.4 }], DARK, { up: FORWARD });
  for (const s of [-1, 1]) kit.box(v(s * 1.75, -0.7, 0), [0.35, 1.5, 0.9], RUST);
  return shaded(kit);
}

/** Its head, which turns: two short barrels along −z, a slot for its eye between them. */
function headGeometry() {
  const kit = createKit(5);
  kit.loft([{ p: v(0, 0.1, 2), w: 2.2, h: 1.7 }, { p: v(0, 0.1, 0.8), w: 3, h: 2.5 }, { p: v(0, 0.1, -1.3), w: 2.7, h: 2.2 }], PLATE);
  kit.box(v(0, 1.45, 0.5), [0.8, 0.2, 1], RUST);
  for (const s of [-1, 1]) {
    kit.loft([{ p: v(s * 0.85, -0.2, -1.2), w: 0.75, h: 0.75 }, { p: v(s * 0.85, -0.2, -3.7), w: 0.55, h: 0.55 }], DARK);
    kit.box(v(s * 0.85, -0.2, -3.5), [0.42, 0.42, 0.25], PLATE);
  }
  kit.box(v(0, 0.55, -1.35), [0.5, 0.35, 0.12], DARK);
  return shaded(kit);
}
/** Where its eye is, on its head, and a crate's lamp on the crate. */
const EYE_AT = v(0, 0.55, -1.7), LAMP_AT = v(0, 2.2, 0);

function crateGeometry() {
  const kit = createKit(6), h = CRATE.radius * 0.54;
  kit.box(v(0, 0, 0), [h, h * 0.9, h * 1.1], CASE, null, { lo: 0.8, hi: 1 });
  for (const s of [-1, 1]) {
    kit.box(v(0, 0, s * h * 0.62), [h * 1.08, h * 0.98, h * 0.12], DARK);
    kit.box(v(s * h * 0.55, 0, 0), [h * 0.12, h * 0.99, h * 1.17], RUST);
  }
  kit.box(v(0, h * 1.05, 0), [0.42, 0.22, 0.42], DARK);
  return shaded(kit);
}

/** How bright gun `gun`'s eye is, 0 to 1: it flickers on as the gun wakes, and is full while its barrel holds still for a burst. */
export function eyeOf(gun) {
  if (!gun.alive || gun.mode === 'asleep') return 0;
  if (gun.mode === 'steady' || gun.mode === 'burst') return 1;
  if (gun.mode !== 'waking') return WATCHING;
  const t = Math.min(1, gun.t / GUN.wake);
  return WATCHING * (Math.sin(t * t * 40) > -0.2 ? 0.35 + 0.65 * t : 0.1);
}

/** The view of the guns and crates of dead ship `wreck` under `root`: `sync(time, camera)` each frame. */
export function createWreckInsideView(wreck, root) {
  const { guns, crates } = wreck, group = new THREE.Group(), paint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = (geometry, material, count) => {
    const m = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    m.count = count;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * Math.max(1, count)).fill(1), 3); // there from the first, as its program is made for it
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  const feet = mesh(footGeometry(), paint, guns.length), heads = mesh(headGeometry(), paint, guns.length), boxes = mesh(crateGeometry(), paint, crates.length);
  const glow = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vAt; varying vec3 vShade; void main() { vAt = position.xy * 2.0; vShade = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vAt; varying vec3 vShade;
      void main() {
        float r = length(vAt), halo = pow(max(0.0, 1.0 - r), 2.5), point = smoothstep(0.17, 0.09, r);
        gl_FragColor = vec4(vShade * halo * 0.8 + mix(vShade, vec3(max(vShade.r, max(vShade.g, vShade.b))), 0.35) * point * 1.8, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  const lights = mesh(new THREE.PlaneGeometry(1, 1), glow, guns.length + crates.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), at = new THREE.Vector3(), aim = new THREE.Vector3(), axis = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), shade = new THREE.Color();
  group.name = 'dead ship inside';
  root.add(group);
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  guns.forEach((g, i) => feet.setMatrixAt(i, m.compose(g.pos, q.setFromUnitVectors(Y, g.up), one)));

  /** The light at `at`, `size` across, `on` bright, facing `camera`. */
  function light(i, color, size, on, camera) {
    lights.setMatrixAt(i, on > 0 ? m.compose(at, camera.quaternion, s.setScalar(size)) : hidden);
    lights.setColorAt(i, shade.copy(color).multiplyScalar(on));
  }
  return {
    sync(time, camera) {
      group.visible = camera.position.distanceTo(wreck.flight.position) < SEEN;
      if (!group.visible) return;
      guns.forEach((g, i) => {
        aim.copy(g.aim);
        if (!g.alive) aim.addScaledVector(g.up, -aim.dot(g.up) - 0.45).normalize(); // its barrels hang
        side.crossVectors(aim, g.up);
        if (side.lengthSq() < 1e-4) side.set(1, 0, 0).cross(aim);
        side.normalize();
        m.makeBasis(side, up.crossVectors(side, aim), axis.copy(aim).negate()).setPosition(g.pos);
        heads.setMatrixAt(i, m);
        heads.setColorAt(i, g.alive ? WHOLE : BROKEN);
        at.copy(EYE_AT).applyMatrix4(m);
        const on = eyeOf(g);
        light(i, EYE, EYE_SIZE * (0.7 + 0.3 * on), on, camera);
      });
      crates.forEach((c, i) => {
        if (c.alive) {
          m.compose(c.pos, q.setFromAxisAngle(axis.set(Math.sin(i * 2.4), 0.8, Math.cos(i * 2.4)).normalize(), time * 0.16 + i * 1.9), one);
          at.copy(LAMP_AT).applyMatrix4(m);
        } else m.copy(hidden);
        boxes.setMatrixAt(i, m);
        light(guns.length + i, LAMP, LAMP_SIZE, c.alive ? 0.75 + 0.25 * Math.sin(time * 2.2 + i) : 0, camera);
      });
      for (const mesh of [heads, boxes, lights]) mesh.instanceMatrix.needsUpdate = true;
      heads.instanceColor.needsUpdate = lights.instanceColor.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [feet, heads, boxes, lights]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      paint.dispose();
      glow.dispose();
    },
  };
}
