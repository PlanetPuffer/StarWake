// Explosions, sparks and laser bolts (pulse bolts, scatter pellets, rail slugs). Particles live in one pooled Points
// buffer; bolts are one InstancedMesh synced from the sim's projectile pool.
import * as THREE from 'three';

const MAX_PARTICLES = 3000;
const PLAYER_BOLT = new THREE.Color(0x7fe6ff).multiplyScalar(3);
const ENEMY_BOLT = new THREE.Color(0xff6a3a).multiplyScalar(3);
const SLUG = new THREE.Color(0xd8c8ff).multiplyScalar(3);
const SHAPES = {
  bolt: [1, 1, 7],
  pellet: [0.8, 0.8, 4], // the scatter gun's: short, so a spray reads as many small shots
  slug: [1.6, 1.6, 22],  // the rail driver's: a long streak, as fast as it is
};

const look = (scale, color) => Object.freeze({ scale, color });
const LOOKS = {
  bolt: { player: look(SHAPES.bolt, PLAYER_BOLT), enemy: look(SHAPES.bolt, ENEMY_BOLT) },
  pellet: { player: look(SHAPES.pellet, PLAYER_BOLT), enemy: look(SHAPES.pellet, ENEMY_BOLT) },
  slug: { player: look(SHAPES.slug, SLUG), enemy: look(SHAPES.slug, SLUG) },
};

/** How a projectile of `kind` (bolt, pellet or slug) fired by `owner` is drawn: its scale and colour, shared, never built per bolt. */
export function boltShape(kind, owner) {
  return (LOOKS[kind] ?? LOOKS.bolt)[owner === 'player' ? 'player' : 'enemy'];
}
const FIRE = [new THREE.Color(1.0, 0.95, 0.8), new THREE.Color(1.0, 0.6, 0.2), new THREE.Color(0.9, 0.25, 0.08)];
const PULSE = new THREE.Color(0.4, 0.85, 1.8);

const particleVertex = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
uniform float uScale;
void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
}`;

const particleFragment = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0) discard;
  float a = (1.0 - r);
  gl_FragColor = vec4(vColor * a * a * vAlpha, 1.0);
}`;

export function createEffects(scene) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX_PARTICLES * 3);
  const color = new Float32Array(MAX_PARTICLES * 3);
  const size = new Float32Array(MAX_PARTICLES);
  const alpha = new Float32Array(MAX_PARTICLES);
  const vel = new Float32Array(MAX_PARTICLES * 3);
  const life = new Float32Array(MAX_PARTICLES);
  const maxLife = new Float32Array(MAX_PARTICLES);
  const baseSize = new Float32Array(MAX_PARTICLES);
  const drag = new Float32Array(MAX_PARTICLES);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    vertexShader: particleVertex, fragmentShader: particleFragment,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    uniforms: { uScale: { value: 600 } },
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  scene.add(points);

  const free = Array.from({ length: MAX_PARTICLES }, (_, i) => MAX_PARTICLES - 1 - i);
  let live = 0;
  const tmp = new THREE.Color();

  function spawn(p, vx, vy, vz, c, s, l, d = 1.5) {
    const i = free.pop();
    if (i === undefined) return;
    live++;
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    color[i * 3] = c.r; color[i * 3 + 1] = c.g; color[i * 3 + 2] = c.b;
    baseSize[i] = s; size[i] = s; alpha[i] = 1;
    life[i] = l; maxLife[i] = l; drag[i] = d;
  }

  function burst(p, count, speed, colors, sz, l, d) {
    for (let k = 0; k < count; k++) {
      const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
      const sp = speed * (0.3 + Math.random() * 0.7);
      tmp.copy(colors[Math.floor(Math.random() * colors.length)]);
      spawn(p, r * Math.cos(a) * sp, r * Math.sin(a) * sp, z * sp, tmp, sz * (0.6 + Math.random() * 0.8), l * (0.6 + Math.random() * 0.6), d);
    }
  }

  // Bolts
  const boltGeo = new THREE.CylinderGeometry(0.22, 0.22, 1, 6).rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const bolts = new THREE.InstancedMesh(boltGeo, boltMat, 400);
  bolts.frustumCulled = false;
  bolts.count = 0;
  scene.add(bolts);
  const bm = new THREE.Matrix4();
  const bq = new THREE.Quaternion();
  const bs = new THREE.Vector3();
  const bd = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);

  return {
    get liveParticles() { return live; },
    explosion(p, sizeScale) {
      const n = Math.round(50 + sizeScale * 25);
      burst(p, n, 16 * sizeScale, FIRE, 2.2 * sizeScale, 1.1, 1.2);
      burst(p, Math.round(n * 0.5), 45 * sizeScale, [FIRE[0]], 0.7, 0.6, 0.6);
      spawn(p, 0, 0, 0, FIRE[0], 14 * sizeScale, 0.25, 0);
    },
    debris(p, radius) {
      burst(p, Math.round(20 + radius * 4), radius * 3, [new THREE.Color(0.6, 0.55, 0.5), FIRE[1]], 1.4 + radius * 0.15, 1.4, 0.8);
    },
    sparks(p, shield) {
      const c = shield ? [new THREE.Color(0.5, 0.8, 1.6)] : [FIRE[0], FIRE[1]];
      burst(p, 10, 30, c, 0.8, 0.35, 2.5);
    },
    /** One short-lived puff where a missile or shell is now. */
    trail(p, c, sz) {
      spawn(p, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, c, sz, 0.35, 2);
    },
    /**
     * An EMP: a shell of sparks racing out to `radius`. It always starts at the player's ship, a few units in
     * front of the chase camera, so the sparks stay small: big ones blow up past the lens and white out the view.
     */
    pulse(p, radius) {
      const speed = radius / 0.55;
      for (let k = 0; k < 160; k++) {
        const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
        spawn(p, r * Math.cos(a) * speed, r * Math.sin(a) * speed, z * speed, PULSE, 0.6, 0.55, 0);
      }
    },
    syncBolts(projectiles) {
      let n = 0;
      projectiles.forEachActive((b) => {
        bd.copy(b.vel).normalize();
        bq.setFromUnitVectors(zAxis, bd);
        const shape = boltShape(b.kind, b.owner);
        bs.fromArray(shape.scale);
        bm.compose(b.pos, bq, bs);
        bolts.setMatrixAt(n, bm);
        bolts.setColorAt(n, shape.color);
        n++;
      });
      bolts.count = n;
      bolts.instanceMatrix.needsUpdate = true;
      if (bolts.instanceColor) bolts.instanceColor.needsUpdate = true;
    },
    update(dt, pixelHeight) {
      material.uniforms.uScale.value = pixelHeight * 0.9;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) {
          size[i] = 0;
          alpha[i] = 0;
          free.push(i);
          live--;
          continue;
        }
        const k = Math.exp(-drag[i] * dt);
        vel[i * 3] *= k; vel[i * 3 + 1] *= k; vel[i * 3 + 2] *= k;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const t = life[i] / maxLife[i];
        alpha[i] = t;
        size[i] = baseSize[i] * (0.4 + 0.6 * t);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
      geo.attributes.aColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(points, bolts);
      geo.dispose(); material.dispose(); boltGeo.dispose(); boltMat.dispose();
      bolts.dispose(); // frees the instance buffers on the GPU
    },
  };
}
