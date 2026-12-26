// Life that stays where it is and moves there: water (or lava) coming down the cliffs, plants that lean in the wind and away from you,
// sand and snow streaming off the crests, and the places people live, with their lamps. Each kind one draw, laid out when the planet loads.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createNoise3D } from '../../core/noise.js';
import { body, each, homes, living, slowNoise } from './living.js';

const clearOf = (terrain, x, z, off) => terrain.pads.every((p) => Math.hypot(x - p.x, z - p.z) > p.radius + off);

/** Water down the highest cliffs: a drop of it followed over the lip, down the face and on along the valley, and a strip laid along its way. */
export function createFalls({ terrain, seed, shared, puffs }) {
  if (terrain.plan.biome !== 'rocky') return null;
  const r = createRng(seed).fork('falls'), found = [], n = new THREE.Vector3();
  for (let i = 0; i < 5200; i++) {
    const x = r.range(-1900, 1900), z = r.range(-1900, 1900), y = terrain.heightAt(x, z);
    if (y < terrain.mean + 60) continue;
    terrain.normalAt(x, z, n);
    const f = Math.hypot(n.x, n.z); if (f < 0.12 || f > 0.75) continue;
    const drop = y - terrain.heightAt(x + (n.x / f) * 60, z + (n.z / f) * 60);
    if (drop > 64 && clearOf(terrain, x, z, 90)) found.push({ x, z, drop: drop + r.range(0, 20), dx: n.x / f, dz: n.z / f });
  }
  found.sort((a, b) => b.drop - a.drop);
  const kept = [];
  for (const f of found) if (kept.length < 20 && kept.every((k) => Math.hypot(k.x - f.x, k.z - f.z) > 230)) kept.push(f);
  const pos = [], col = [], limb = [], index = [], feet = [];
  for (const f of kept) {
    let x = f.x - f.dx * 14, z = f.z - f.dz * 14, y = terrain.heightAt(x, z) + 1, vx = f.dx * 9, vz = f.dz * 9, vy = 0, gone = 0, foot = null; const dt = 0.13, way = [], wide = r.range(15, 24);
    for (let k = 0; k < 230; k++) {
      way.push([x, y, z, vx, vz, gone, foot ? 1 : 0]);
      const h = terrain.heightAt(x, z), airy = y > h + 3;
      if (airy) vy -= 30 * dt; else { terrain.normalAt(x, z, n); vx = vx * 0.82 + n.x * 9; vz = vz * 0.82 + n.z * 9; vy = 0; }
      const nx = x + vx * dt * (airy ? 1 : 2.2), nz = z + vz * dt * (airy ? 1 : 2.2), nh = terrain.heightAt(nx, nz) + 1.3, ny = Math.max(nh, y + vy * dt);
      if (!foot && k > 8 && way[0][1] - ny > 45 && Math.abs(ny - y) < 1.6) foot = [nx, ny, nz];
      const step = Math.hypot(nx - x, ny - y, nz - z); gone += step; if (foot && step < 0.5) break;
      x = nx; y = ny; z = nz;
    }
    if (!foot) foot = [x, y, z];
    feet.push({ at: foot, drop: way[0][1] - foot[1] });
    const base = pos.length / 3;
    way.forEach(([px, py, pz, ax, az, g, run], k) => {
      const l = Math.hypot(ax, az) || 1, w = (wide * (run ? 0.8 : 0.45 + 0.55 * Math.min(1, g / 90))) * (1 - Math.max(0, k / way.length - 0.9) * 9);
      for (const s of [-1, 0, 1]) { const qx = px - (az / l) * s * w * 0.5, qz = pz + (ax / l) * s * w * 0.5; pos.push(qx, Math.max(py, terrain.heightAt(qx, qz) + 1.1) + (s ? 0 : 1.2), qz); col.push(1, 1, 1); limb.push(s, g, run, wide); }
      if (k) for (const s of [0, 1]) { const a = base + (k - 1) * 3 + s; index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geometry.setAttribute('limb', new THREE.Float32BufferAttribute(limb, 4)); geometry.setIndex(index); geometry.computeVertexNormals();
  const material = living(shared, { name: 'falls', uniforms: { uSlow: { value: slowNoise() } }, options: { side: THREE.DoubleSide, transparent: true, depthWrite: false },
    pars: 'varying vec4 vLimb;', place: 'vLimb = limb; vec3 objectNormal = normal; vec3 transformed = position;', glowPars: 'varying vec4 vLimb; uniform sampler2D uSlow;',
    glow: `float fast = mix(46.0, 16.0, vLimb.z), a = texture2D(uSlow, vec2(vLimb.x * 0.09 + vLimb.w, (vLimb.y - uTime * fast) / 170.0)).g, b = texture2D(uSlow, vec2(vLimb.x * 0.24 + vLimb.w * 3.0, (vLimb.y - uTime * fast * 1.3) / 70.0)).g;
      float white = mix(1.0, smoothstep(0.45, 0.75, b), vLimb.z * 0.75); diffuseColor.rgb = mix(vec3(0.16, 0.3, 0.38), vec3(0.95, 0.98, 1.0), white * (0.55 + 0.6 * a)); totalEmissiveRadiance = diffuseColor.rgb * 0.42;
      diffuseColor.a = (1.0 - smoothstep(0.45, 1.0, abs(vLimb.x) + 0.9 * (b - 0.5))) * mix(0.55 + 0.6 * a, 0.85, vLimb.z);` });
  const mesh = new THREE.Mesh(geometry, material); mesh.renderOrder = -3.2; mesh.receiveShadow = true;
  const mist = [0, 1, 2, 3].map(() => puffs.slot());
  return {
    mesh, falls: feet.map((f, i) => ({ ...f, x: kept[i].x, z: kept[i].z, dx: kept[i].dx, dz: kept[i].dz })),
    update(time, dt, ship) {
      feet.sort((a, b) => Math.hypot(a.at[0] - ship.x, a.at[2] - ship.z) - Math.hypot(b.at[0] - ship.x, b.at[2] - ship.z));
      mist.forEach((m, i) => (feet[i] ? m.set({ at: feet[i].at, spread: 20, fan: 6, go: [0, 5, 0], life: 5, solid: 0.3, size: [10, 52], colour: 0xf0f6fa }) : m.off()));
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

/** A palm: a leaning trunk, long drooping leaves folded down their middle. 1 high. */
function palm() {
  const b = body(), high = (p) => [p.y * p.y, 0, 0, 0];
  b.tube([[0, -0.08, 0], [0.03, 0.25, 0], [0.1, 0.55, 0], [0.2, 0.86, 0]], [0.04, 0.028, 0.022, 0.02], { sides: 6, back: 0x9a8060, belly: 0x5c4a36, move: high });
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628 + (i % 2) * 0.2, up = i % 2 ? 0.16 : 0.04, c = Math.cos(a), s = Math.sin(a), rib = [0, 0.17, 0.33, 0.46].map((d, k) => [0.2 + c * d, 0.86 + up * [0, 1.1, 0.9, -0.1][k] - d * d * 0.8, s * d]);
    for (const e of [-1, 1]) { const out = rib.map(([x, y, z], k) => [x - s * e * [0.02, 0.075, 0.07, 0.004][k], y - [0.01, 0.045, 0.05, 0.01][k], z + c * e * [0.02, 0.075, 0.07, 0.004][k]]); b.sheet(e > 0 ? rib : out, e > 0 ? out : rib, { back: 0x7fae3c, under: 0x4c7428, edge: 0x4f8a2c, move: high }); }
  }
  return b.finish();
}
/** A stalk of the alien ground with a lit cup on it that shuts as you pass. Limb: its sway, then how far out a petal's corner is. */
function cup() {
  const b = body(), high = (p) => [p.y * p.y, 0, 0, 0], open = (p) => [p.y * p.y, Math.min(1, Math.hypot(p.x, p.z) / 0.3), 1, 0];
  b.tube([[0, -0.08, 0], [0.02, 0.3, 0.02], [0, 0.6, 0], [0, 0.78, 0]], [0.055, 0.03, 0.024, 0.045], { sides: 6, back: 0x4a7a6c, belly: 0x3a2a50, move: high });
  for (let i = 0; i < 7; i++) { const a = i * 0.8976, c = Math.cos(a), s = Math.sin(a), q = [[0.02, 0.76, 0.05], [0.16, 0.86, 0.11], [0.27, 1.0, 0.08], [0.34, 1.06, 0.004]], side = (e) => q.map(([d, y, w]) => [c * d - s * e * w, y, s * d + c * e * w]); b.sheet(side(-1), side(1), { back: 0x2fb896, under: 0x7a34a8, edge: 0x8af0d0, move: open }); }
  b.tube([[0, 0.76, 0], [0, 0.9, 0], [0, 0.98, 0]], [0.03, 0.05, 0.02], { sides: 6, back: 0xf0ffe0, belly: 0xc0ffe8, move: (p) => [p.y * p.y, 0, 1, 0] });
  return b.finish();
}
const PLANTS = {
  ocean: { draw: palm, tries: 9, reach: 720, size: [15, 27], thick: 0.5, y: [2.5, 34], lean: [0.05, 0.09, 0.5] },
  alien: { draw: cup, tries: 7, reach: 620, size: [9, 24], thick: 0.42, y: [-200, 400], lean: [0.03, 0.05, 0.25], shuts: true },
};
/** Plants in clumps round you, kept in squares that wrap round the camera as the loose rock is (litter.js). */
export function createPlants({ terrain, seed, shared, wind }) {
  const kind = PLANTS[terrain.plan.biome], CELL = 72;
  if (!kind) return null;
  const side = Math.ceil((2 * kind.reach) / CELL) + 1, geometry = kind.draw(), held = new Array(side * side).fill(null), noise = createNoise3D(createRng(seed).fork('plants')), n = new THREE.Vector3(), { liquid } = terrain.plan;
  const count = side * side * kind.tries, at = each(geometry, 'aAt', count, 4, () => [0, 0, 0, 0]), look = each(geometry, 'aLook', count, 2, () => [0, 0]);
  const material = living(shared, { name: `plants ${terrain.plan.biome}`, uniforms: { uAir: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)) }, uLean: { value: new THREE.Vector3(...kind.lean) } }, options: { side: THREE.DoubleSide },
    pars: 'attribute vec4 aAt; attribute vec2 aLook; uniform vec2 uAir; uniform vec3 uLean; varying vec2 vLit;',
    place: `float far = distance(aAt.xz, uShip.xz), size = aAt.w * (1.0 - smoothstep(${(kind.reach * 0.8).toFixed(1)}, ${kind.reach.toFixed(1)}, far)), c = cos(aLook.x), s = sin(aLook.x); mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
      vec2 off = aAt.xz - uShip.xz; float near = (1.0 - smoothstep(20.0, ${kind.shuts ? '230.0' : '110.0'}, far)) * (1.0 - smoothstep(${kind.shuts ? '160.0, 300.0' : '40.0, 120.0'}, uShip.y - aAt.y)), shut = ${kind.shuts ? 'smoothstep(0.1, 0.6, near)' : '0.0'};
      float gust = sin(uTime * 1.1 - dot(aAt.xz, uAir) * 0.018 + aLook.y * 2.0); vec2 lean = uAir * (uLean.x + uLean.y * (0.5 + 0.5 * gust) + 0.02 * sin(uTime * 4.0 + aLook.y * 30.0)) * 2.0 + off / max(far, 1.0) * near * uLean.z;
      vec3 local = position; if (limb.z > 0.5) { local.xz *= 1.0 - 0.86 * shut * limb.y; local.y += 0.1 * shut * limb.y; } vLit = vec2(limb.z * (1.0 - shut), aLook.y);
      vec3 objectNormal = normalize(turn * normal + vec3(0.0, 0.35, 0.0)); vec3 transformed = turn * local; transformed.xz += lean * limb.x; transformed.y -= dot(lean, lean) * limb.x * 0.5; transformed = aAt.xyz + transformed * size;`,
    glowPars: 'varying vec2 vLit;', glow: kind.shuts ? 'totalEmissiveRadiance += vColor.rgb * vLit.x * (0.42 + 0.2 * sin(uTime * 1.4 + vLit.y * 20.0));' : '' });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.receiveShadow = true;
  function strew(i, j, slot) {
    const r = createRng(seed ^ (i * 73856093) ^ (j * 19349663)).fork('plant');
    for (let t = 0; t < kind.tries; t++) {
      const k = slot * kind.tries + t, cx = r.range(0, 1), cz = r.range(0, 1), x = (i + cx) * CELL, z = (j + cz) * CELL, y = terrain.heightAt(x, z), big = r.range(0, 1), luck = r.range(0, 1), over = y - (liquid?.level ?? terrain.mean);
      let s = 0;
      if (over > kind.y[0] && over < kind.y[1] && 0.5 + 0.5 * noise(x / 170, 3.3, z / 170) + 0.2 * noise(x / 40, 9, z / 40) > 1 - kind.thick * (0.7 + 0.6 * luck) && clearOf(terrain, x, z, 8)) { terrain.normalAt(x, z, n); if (n.y > 0.8) s = kind.size[0] + (kind.size[1] - kind.size[0]) * big ** 1.6; }
      at.array.set([x, y, z, s], k * 4); look.array.set([luck * 6.28 * 7, big], k * 2);
    }
  }
  function lay(p, limit) {
    const half = (side - 1) / 2, ci = Math.round(p.x / CELL - 0.5), cj = Math.round(p.z / CELL - 0.5); let done = 0;
    for (let b = -half; b <= half && done < limit; b++) for (let a = -half; a <= half && done < limit; a++) { const i = Math.round(ci + a), j = Math.round(cj + b), slot = (((j % side) + side) % side) * side + (((i % side) + side) % side), key = `${i},${j}`; if (held[slot] === key) continue; held[slot] = key; strew(i, j, slot); done++; }
    if (done) at.needsUpdate = look.needsUpdate = true;
  }
  return { mesh, update(time, dt, ship) { lay(ship, held[0] === null ? Infinity : 14); }, dispose() { geometry.dispose(); material.dispose(); } };
}

const STREAMS = { desert: { colour: 0xf4d8a4, solid: 0.62, over: 60, reach: 1300, drop: 24 }, ice: { colour: 0xffffff, solid: 0.6, over: -30, reach: 1100, drop: 12 }, rocky: { colour: 0xf4f8fc, solid: 0.5, over: 190, reach: 1500, drop: 30 } };
/** Sand or snow blown off the crests: soft ribbons down the wind from where the ground falls away behind it. */
export function createStreams({ terrain, seed, shared, wind }) {
  const kind = STREAMS[terrain.plan.biome];
  if (!kind) return null;
  const r = createRng(seed).fork('streams'), wx = Math.cos(wind), wz = Math.sin(wind), spots = [];
  for (let i = 0; i < 9000 && spots.length < 420; i++) {
    const x = r.range(-2100, 2100), z = r.range(-2100, 2100), y = terrain.heightAt(x, z);
    if (y < terrain.mean + kind.over || y - terrain.heightAt(x + wx * 26, z + wz * 26) < kind.drop || y < terrain.heightAt(x - wx * 14, z - wz * 14) - 3 || !clearOf(terrain, x, z, 40)) continue;
    spots.push([x, y, z, r.range(0, 1)]);
  }
  if (!spots.length) return null;
  const geometry = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1, 8, 1); geometry.index = plane.index; geometry.setAttribute('position', plane.attributes.position); geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(plane.attributes.position.count * 3).fill(1), 3)); geometry.setAttribute('limb', new THREE.Float32BufferAttribute(new Float32Array(plane.attributes.position.count * 4), 4));
  each(geometry, 'aAt', spots.length, 4, (i) => spots[i]);
  const tint = new THREE.Color(kind.colour);
  const material = living(shared, { name: 'streams', uniforms: { uSlow: { value: slowNoise() }, uWay: { value: new THREE.Vector3(wx, 0, wz) }, uTint: { value: new THREE.Vector4(tint.r, tint.g, tint.b, kind.solid) }, uLit: shared.uLit }, options: { side: THREE.DoubleSide, transparent: true, depthWrite: false },
    pars: 'attribute vec4 aAt; uniform vec3 uWay; varying vec3 vRun;', glowPars: 'varying vec3 vRun; uniform sampler2D uSlow; uniform vec4 uTint; uniform vec3 uLit;',
    place: `float along = position.x + 0.5, l = 90.0 + 70.0 * aAt.w; vec3 on = aAt.xyz + uWay * (along * l - 6.0) + vec3(0.0, 2.0 + 7.0 * along - 20.0 * along * along + 3.0 * sin(uTime * 1.7 + along * 5.0 + aAt.w * 40.0) * along, 0.0);
      vec3 side = normalize(cross(uWay, on - cameraPosition)); vec3 objectNormal = vec3(0.0, 1.0, 0.0); vec3 transformed = on + side * position.y * (8.0 + 30.0 * along); vRun = vec3(along, position.y * 2.0, aAt.w);`,
    glow: `float g = texture2D(uSlow, vec2(vRun.x * 0.32 - uTime * 0.42 + vRun.z * 7.0, vRun.y * 0.11 + vRun.z * 3.0)).g, h = 0.55 + 0.45 * sin(uTime * 0.5 + vRun.z * 30.0); diffuseColor = vec4(uTint.rgb, uTint.a * h * smoothstep(0.0, 0.06, vRun.x) * pow(max(1.0 - vRun.x, 0.0), 0.8) * (1.0 - vRun.y * vRun.y) * smoothstep(0.25, 0.65, g)); totalEmissiveRadiance = uTint.rgb * uLit * 0.75; diffuseColor.rgb *= 0.2;` });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = -1.5;
  return { mesh, spots, update() {}, dispose() { geometry.dispose(); material.dispose(); plane.dispose(); } };
}
