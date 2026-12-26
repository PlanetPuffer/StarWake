// Flocks: wings in the air round a wide slow ring, or down on the ground until you come low, then up all at once and away. A flock is
// one state (how far it is up); each bird's place, bank and wingbeat are the shader's. The alien world's drift instead: bells that pulse.
import * as THREE from 'three';
import { body, each, homes, living, slots } from './living.js';

/** A bird, its beak to +z, `W` from wingtip to wingtip. A corner's limb: how far out on the wing. */
function bird({ W, back, belly, tip, long = 0.42, broad = 0.2, tail = 0.16, neck = 0.1 }) {
  const b = body(), L = W * long, out = (p) => [Math.abs(p.x) / (W / 2), 0, 0, 0];
  b.tube([[0, 0, -L * 0.5], [0, 0, -L * 0.2], [0, 0, L * 0.12], [0, L * 0.03, L * 0.12 + W * neck], [0, 0, L * 0.12 + W * neck * 2.1]], [[W * 0.012, W * 0.01], [W * 0.045, W * 0.04], [W * 0.055, W * 0.05], [W * 0.035, W * 0.035], [W * 0.006, W * 0.006]], { sides: 6, back, belly });
  for (const s of [-1, 1]) { const xs = [0.03, 0.17, 0.33, 0.5], lead = [0.07, 0.12, 0.09, -0.08], wide = [broad, broad * 0.85, broad * 0.6, 0.02]; b.sheet(xs.map((x, i) => [s * x * W, 0, lead[i] * W]), xs.map((x, i) => [s * x * W, 0, (lead[i] - wide[i]) * W]), { back, under: belly, edge: tip, move: out }); }
  b.sheet([[-W * 0.012, 0, -L * 0.4], [W * 0.012, 0, -L * 0.4]], [[-W * tail * 0.5, 0, -L * 0.5 - W * tail], [W * tail * 0.5, 0, -L * 0.5 - W * tail]], { back, under: belly, edge: tip });
  return b.finish();
}
/** A drifting bell with its feelers, 1 wide. Limb: how far down the bell (it closes and opens), how far down a feeler. */
function bell() {
  const b = body(), rim = (p) => [0, Math.max(0, Math.min(1, (0.4 - p.y) / 0.4)), 0, 0], hang = (p) => [0, 0, Math.max(0, -p.y), 0];
  b.tube([[0, 0.44, 0], [0, 0.4, 0], [0, 0.28, 0], [0, 0.1, 0], [0, -0.02, 0], [0, 0.04, 0]], [0.06, 0.2, 0.38, 0.48, 0.5, 0.36], { sides: 16, back: 0xb8f4e4, belly: 0x9a6ac8, move: rim });
  for (let i = 0; i < 9; i++) { const a = i * 0.698, r = i % 3 ? 0.34 : 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r, l = i % 3 ? 0.9 : 1.5; b.tube([[x, 0.05, z], [x * 0.9, -l * 0.35, z * 0.9], [x * 0.7, -l * 0.7, z * 0.7], [x * 0.6, -l, z * 0.6]], [0.035, 0.03, 0.02, 0.004], { sides: 4, back: 0x8ae8d0, belly: 0x8ae8d0, move: hang }); }
  return b.finish();
}
/** Per planet: the shape; flocks near you, of how many; ring's width; how high; speed; `down`: the share of flocks that sit until you come. */
const FLOCKS = {
  rocky: { draw: () => bird({ W: 8, back: 0x2c2a30, belly: 0xf2ede0, tip: 0x14141a }), flocks: 7, of: 44, ring: 85, high: [70, 190], speed: 26, down: 0.6 },
  ocean: { draw: () => bird({ W: 8, back: 0xf4f6f8, belly: 0xffffff, tip: 0x3a4450, long: 0.4, broad: 0.15 }), flocks: 7, of: 52, ring: 80, high: [22, 110], speed: 25, down: 0.5, sea: true },
  desert: { draw: () => bird({ W: 13, back: 0x3a241a, belly: 0xe8d0a8, tip: 0x1a1210, long: 0.36, broad: 0.24 }), flocks: 6, of: 18, ring: 110, high: [120, 260], speed: 22, down: 0.35 },
  ice: { draw: () => bird({ W: 9, back: 0x1c2430, belly: 0xffffff, tip: 0x0c1018, long: 0.5 }), flocks: 7, of: 48, ring: 85, high: [40, 150], speed: 27, down: 0.6 },
  lava: { draw: () => bird({ W: 15, back: 0xb09a8c, belly: 0x2a1e1c, tip: 0xe8d4bc, long: 0.5, broad: 0.27, tail: 0.24 }), flocks: 8, of: 18, ring: 110, high: [55, 150], speed: 24, down: 0.15 },
  city: { draw: () => bird({ W: 9, back: 0xe8ecf0, belly: 0xffffff, tip: 0x5a6470 }), flocks: 8, of: 60, ring: 75, high: [110, 230], speed: 24, down: 0 },
  alien: { draw: bell, flocks: 7, of: 14, ring: 150, high: [60, 200], speed: 3.5, down: 0, bells: true, size: [16, 46] },
};
const PLACE = (N) => /* glsl */ `
attribute vec4 aSeat; attribute vec2 aFoot; // its seat round the flock's middle, its turn, its size; the ground under its seat, which flock
uniform vec4 uFlock[${N}], uLift[${N}]; uniform vec4 uFly;
vec3 birdAt(float dt, out float up) {
  int k = int(aFoot.y + 0.5); vec4 c = uFlock[k], l = uLift[k]; float t = uTime + dt, r = uFly.x * (0.55 + 0.75 * aSeat.z), w = uFly.y / r;
  up = clamp((l.x + l.y * dt) * 1.7 - aSeat.z * 0.7, 0.0, 1.0); up = up * up * (3.0 - 2.0 * up);
  float a = aSeat.z * 3.0 + t * w * 0.75 + l.w; vec2 mid = 45.0 * vec2(sin(t * 0.13 + l.w), cos(t * 0.1 + l.w * 2.0));
  vec3 air = vec3(c.x, 0.0, c.z) + vec3(mid.x + cos(a) * r + aSeat.x * 0.5, c.w + aSeat.y * 0.45 + 9.0 * sin(t * 0.5 + aSeat.z * 9.0), mid.y + sin(a) * r + aSeat.y * 0.5);
  vec3 foot = vec3(c.x + aSeat.x, aFoot.x + 0.6, c.z + aSeat.y), p = mix(foot, air, up);
  p.xz += normalize(aSeat.xy + 0.01) * 46.0 * sin(up * 3.1416) * (1.0 - 0.5 * up); // they burst apart, then gather
  vec3 off = p - uShip.xyz; float d = length(off); p += off / max(d, 1.0) * uFly.z * (1.0 - smoothstep(12.0, 95.0, d)) * up;
  return p;
}`;
export function createFlocks({ terrain, seed, shared }) {
  const kind = FLOCKS[terrain.plan.biome], N = kind.flocks, count = N * kind.of, geometry = kind.draw(), { liquid } = terrain.plan, vec = () => Array.from({ length: N }, () => new THREE.Vector4());
  const uniforms = { uFlock: { value: vec() }, uLift: { value: vec() }, uFly: { value: new THREE.Vector4(kind.ring, kind.speed, kind.bells ? 30 : 34, 0) } };
  const h = (i, k) => { const s = Math.sin(i * 41.313 + k * 17.77) * 43758.5453; return s - Math.floor(s); }, size = kind.size ?? [0.85, 1.35];
  const seat = each(geometry, 'aSeat', count, 4, (i) => { const m = i % kind.of, a = m * 2.39996, d = (kind.bells ? 120 : 30) * Math.sqrt((m + 0.5) / kind.of); return [Math.cos(a) * d, Math.sin(a) * d, h(i, 1), size[0] + (size[1] - size[0]) * h(i, 2) ** 2]; });
  const foot = each(geometry, 'aFoot', count, 2, (i) => [0, Math.floor(i / kind.of)]);
  const wings = `float up, then; vec3 at = birdAt(0.0, up), on = birdAt(0.09, then) - at; float here = uFlock[int(aFoot.y + 0.5)].y; vec3 f = normalize(vec3(on.x, clamp(on.y, -0.7 * length(on.xz) - 0.01, 0.9 * length(on.xz) + 0.01), on.z) + vec3(0.0, 0.0, 0.0001)), s = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, s);
    float bank = 0.55 * up; s = normalize(s - u * bank); u = cross(f, s); float busy = mix(0.55 + 0.45 * sin(uTime * 0.7 + aSeat.z * 30.0), 1.0, smoothstep(0.02, 0.2, on.y)), beat = sin(uTime * (9.0 + 3.0 * aSeat.z) + aSeat.z * 60.0 - limb.x * 0.9);
    vec3 local = position; local.x *= mix(0.3, 1.0, smoothstep(0.0, 0.12, up)); local.y += abs(position.x) * (0.12 + 0.75 * beat * busy) * smoothstep(0.0, 0.1, up); mat3 turn = mat3(s, u, f);
    vec3 objectNormal = turn * normalize(normal + vec3(-sign(position.x) * 0.5 * beat * busy, 0.0, 0.0) * step(0.02, limb.x)); vec3 transformed = at + turn * local * aSeat.w * here;`;
  const bells = `float up; vec3 at = birdAt(0.0, up); float here = uFlock[int(aFoot.y + 0.5)].y, pulse = sin(uTime * (1.1 + 0.5 * aSeat.z) + aSeat.z * 40.0); vec3 local = position; local.xz *= 1.0 - 0.2 * limb.y * pulse; local.y += 0.05 * pulse;
    local.xz += limb.z * 0.16 * vec2(sin(uTime * 0.9 + limb.z * 3.0 + aSeat.z * 20.0), cos(uTime * 0.7 + limb.z * 2.5 + aSeat.z * 9.0)); vec3 objectNormal = normal; vec3 transformed = at + local * aSeat.w * here;`;
  const material = living(shared, { name: `flock ${N}${kind.bells ? ' bells' : ''}`, pars: PLACE(N), uniforms, place: kind.bells ? bells : wings, options: { side: THREE.DoubleSide }, glow: kind.bells ? 'totalEmissiveRadiance += vColor.rgb * 0.26;' : 'totalEmissiveRadiance += diffuseColor.rgb * 0.12;' });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false;
  const places = homes(terrain, seed, 'flock', { cell: 520, off: 130, tries: 8, round: 34, fits: (x, z, y, rough) => (kind.down === 0 || rough < 26) && (kind.sea || !liquid || y > liquid.level + 1) });
  const held = slots(N), flocks = Array.from({ length: N }, () => ({ lift: 0, fear: 0, size: 0, high: 0 }));
  return {
    mesh, flocks, held,
    update(time, dt, ship) {
      held.turn(places.near(ship.x, ship.z, N, 1250), (i, home, first) => {
        const sits = home.luck < kind.down && !(liquid && home.y < liquid.level + 1);
        Object.assign(flocks[i], { sits, lift: sits ? 0 : 1, fear: 0, size: first ? 1 : 0, high: Math.max(home.y, liquid?.level ?? -1e9) + kind.high[0] + (kind.high[1] - kind.high[0]) * ((home.luck * 7.3) % 1) });
        for (let k = i * kind.of; k < (i + 1) * kind.of; k++) foot.array[k * 2] = sits ? terrain.surfaceAt(home.x + seat.array[k * 4], home.z + seat.array[k * 4 + 1]) : home.y;
        foot.needsUpdate = true;
      });
      flocks.forEach((o, i) => {
        const home = held.held[i];
        o.size = Math.min(1, Math.max(0, o.size + (home ? dt : -dt) * 1.5));
        if (home) {
          uniforms.uFlock.value[i].set(home.x, 0, home.z, o.high);
          const near = Math.hypot(home.x - ship.x, home.z - ship.z) < 330 && ship.y - home.y < 260;
          o.fear = near ? 22 : Math.max(0, o.fear - dt);
          const want = !o.sits || o.fear > 0 ? 1 : 0, rate = want > o.lift ? 0.42 : want < o.lift ? -0.1 : 0;
          o.lift = Math.min(1, Math.max(0, o.lift + rate * dt));
          uniforms.uLift.value[i].set(o.lift, rate, 0, home.luck * 6.28);
        }
        uniforms.uFlock.value[i].y = o.size;
      });
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
