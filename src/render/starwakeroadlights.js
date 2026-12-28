// What the Starwake does with the road inside the jump (sim/starwakejumpgreat.js), drawn: the threads and shots of the long way round; the winding
// stair, a sheet of gold fire that stands from the wall to the middle, brightest where you will meet it; and the road that remembers: a rent in the
// wall, a boss you have beaten outside it in light, its line across the road and its shaft. All in the road's own frame, bent far off as the wall
// is (starwaketunnel.js). Six draws at the most, each only while there is one; the bosses are the two of the window (starwakewindow.js), built ahead with them.
import * as THREE from 'three';
import { JUMP } from '../sim/starwakejump.js';
import { REMEMBERS, ROUND, STAIR } from '../sim/starwakejumpgreat.js';
import { get, use } from './kitbuild.js';
import { BENT } from './starwaketunnel.js';
import { bossDesign, bossTurn } from './starwakewindow.js';

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide };
const LANES = ROUND.lanes * ROUND.volleys, REACH = 2300; // how far ahead a thread runs
/** Of the two bosses, the light each fires: never blue. */
const LIGHTS = Object.freeze({ organ: [1.0, 0.42, 0.12], maelstrom: [0.72, 0.3, 1.0], dreadnought: [1.0, 0.3, 0.16] });
const OFF = 230, FITS = 0.95, RENT = Object.freeze({ round: 0.8, long: 150 }); // how far beyond its rent a boss stands, from your eye through the middle of it, and its size there; half a rent: round the wall (radians) and along it

/** Strips that face you, straight in the road's frame: `aFrom`, `aTo` (its last number half the width), `aTint` (its last how much of it is a hot heart), `aRuns` where along it a shot's head is, and its length (0: lit all along). */
const strokes = (uBend) => new THREE.ShaderMaterial({
  ...additive, uniforms: { uBend, uEye: { value: new THREE.Vector3() } },
  vertexShader: `${BENT} uniform vec3 uEye; attribute vec3 aFrom; attribute vec4 aTo; attribute vec4 aTint; attribute vec2 aRuns; varying vec2 vP; varying vec4 vTint; varying float vLit, vNear;
void main() { vec3 q = mix(aFrom, aTo.xyz, position.x), p = bent(q), eye = uEye - p, along = normalize(bent(q + (aTo.xyz - aFrom) * 0.01) - p); float far = length(eye);
  vP = vec2(position.x, position.y); vTint = aTint; vNear = smoothstep(5.0, 60.0, far) * (1.0 - smoothstep(1300.0, 2200.0, q.z)); vLit = aRuns.y == 0.0 ? 1.0 : smoothstep(aRuns.x - aRuns.y, aRuns.x, q.z) * step(q.z, aRuns.x);
  p += normalize(cross(along, eye) + vec3(1e-5)) * position.y * max(min(aTo.w, 0.05 * far), 0.0014 * far); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `varying vec2 vP; varying vec4 vTint; varying float vLit, vNear;
void main() { float y = abs(vP.y), heart = 1.0 - smoothstep(0.12, 0.42, y); gl_FragColor = vec4(mix(vTint.rgb, vec3(1.0, 0.95, 0.88), heart * vTint.a) * (0.5 * (1.0 - y) * (1.0 - y) + 1.3 * heart) * vLit * vNear, 1.0); }`,
});
const CUTS = 40;
/** The stair: `position.x` along what stands of it (0 where the ship lays it), `position.y` from the middle (0) to the wall (1). */
const stairs = (uBend) => new THREE.ShaderMaterial({
  ...additive, uniforms: { uBend, uZ: { value: new THREE.Vector2() }, uTurn: { value: new THREE.Vector3() }, uYou: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `${BENT} uniform vec2 uZ; uniform vec3 uTurn; varying vec2 vP; varying float vZ, vFar;
void main() { float z = mix(uZ.x, uZ.y, position.x), a = uTurn.x + uTurn.y * (uTurn.z - z); vP = position.xy; vZ = z; float r = position.y * ${(JUMP.radius - 1).toFixed(1)}; vec4 p = modelViewMatrix * vec4(bent(vec3(cos(a) * r, sin(a) * r, z)), 1.0); vFar = smoothstep(20.0, 140.0, length(p.xyz)); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float uYou, uTime; varying vec2 vP; varying float vZ, vFar;
void main() { float edge = exp(-vP.x * 90.0), here = exp(-abs(vZ - uYou) * 0.045), r = vP.y, rib = 0.5 + 0.5 * sin(vZ * 0.16 + sin(r * 21.0 + uTime * 3.0) * 1.3), flow = 0.6 + 0.4 * sin(r * 34.0 - uTime * 21.0);
  float k = 0.09 + 0.08 * rib * flow + 0.9 * edge + 0.16 * here + 0.22 * exp(-r * 22.0) + 0.12 * smoothstep(0.93, 1.0, r) + 0.6 * exp(-abs(vZ - uYou) * 0.25);
  k *= smoothstep(uYou - 130.0, uYou - 20.0, vZ); // what is behind you is done with
  gl_FragColor = vec4(mix(vec3(1.0, 0.5, 0.12), vec3(1.0, 0.88, 0.62), clamp(edge + 0.3 * here, 0.0, 1.0)) * k * mix(0.35, 1.0, vFar), 1.0); }`,
});

// The rent as every pixel of it and of what is seen through it asks for it: where about the wall it is, how far it has opened. Ragged, along the road more than across it.
const TORN = `uniform vec2 uRent; uniform float uOpen, uSeed;
float rag(float n) { float i = floor(n), f = fract(n); vec2 h = fract(sin(vec2(i, i + 1.0) * 91.7 + uSeed) * 4373.1); return mix(h.x, h.y, f); }
float torn(float a, float z) { vec2 p = vec2((a - 6.2831853 * floor(a / 6.2831853 + 0.5)) / ${RENT.round.toFixed(2)}, (z - uRent.y) / ${RENT.long.toFixed(1)}); // how far inside its edge (above 0)
  float side = p.x < 0.0 ? 40.0 : 0.0; return uOpen * (1.0 - 0.35 * p.y * p.y) * (0.52 + 0.3 * rag(p.y * 7.0 + side) + 0.18 * rag(p.y * 19.0 + side)) * step(abs(p.y), 1.0) * sqrt(max(0.0, 1.0 - p.y * p.y)) - abs(p.x); }`;
const rentMaterial = (uBend, u) => new THREE.ShaderMaterial({
  ...additive, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uBend, ...u },
  vertexShader: `${BENT} uniform vec2 uRent; varying vec2 vAt; void main() { float a = position.x * ${(1.5 * RENT.round).toFixed(3)}, z = uRent.y + position.y * ${(1.1 * RENT.long).toFixed(1)}; vAt = vec2(a, z); gl_Position = projectionMatrix * modelViewMatrix * vec4(bent(vec3(cos(uRent.x + a), sin(uRent.x + a), 0.0) * ${(JUMP.radius - 3).toFixed(1)} + vec3(0.0, 0.0, z)), 1.0); }`,
  fragmentShader: `${TORN} uniform vec3 uTint; uniform float uHot; varying vec2 vAt;
void main() { float e = torn(vAt.x, vAt.y), within = smoothstep(0.0, 0.03, e), rim = exp(-abs(e) * 38.0) * step(0.02, uOpen), strand = rag(vAt.y * 0.21 + step(0.0, vAt.x) * 9.0), shreds = exp(-max(-e, 0.0) * 5.0) * strand * strand * strand * (1.0 - within);
  gl_FragColor = vec4((vec3(0.75, 0.9, 1.0) * (1.5 * rim + 0.7 * shreds) + uTint * within * (0.03 + 0.05 * uHot + 0.06 * rag(vAt.y * 0.05) * rag(vAt.x * 6.0 + vAt.y * 0.03))) * uOpen, within * 0.97); }`,
});
/** A boss outside, in light, seen only through its rent, wherever you are: each pixel asks where the eye's line to it goes through the wall. */
const bossMaterial = (uBend, u) => new THREE.ShaderMaterial({
  ...additive, side: THREE.FrontSide, uniforms: { uBend, uEye: { value: new THREE.Vector3() }, uStands: { value: new THREE.Matrix4() }, ...u },
  vertexShader: `${BENT} uniform mat4 uStands; uniform vec2 uRent; varying vec3 vAt, vN;
void main() { vec4 p = uStands * vec4(position, 1.0); vAt = p.xyz; vN = normalize(mat3(uStands) * normal); vec3 by = bent(vec3(0.0, 0.0, uRent.y)) - vec3(0.0, 0.0, uRent.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p.xyz + by, 1.0); vec4 w = projectionMatrix * modelViewMatrix * vec4(by + vec3(cos(uRent.x), sin(uRent.x), 0.0) * ${(JUMP.radius - 4).toFixed(1)} + vec3(0.0, 0.0, uRent.y), 1.0);
  gl_Position.z = w.w > 1.0 ? w.z / w.w * gl_Position.w : 2.0 * gl_Position.w; }`, // (as near as the wall is there: a ship before it hides it)
  fragmentShader: `${TORN} uniform vec3 uEye, uTint; uniform float uHot; varying vec3 vAt, vN;
void main() { vec3 d = vAt - uEye; float a = dot(d.xy, d.xy), b = dot(uEye.xy, d.xy), c = dot(uEye.xy, uEye.xy) - ${(JUMP.radius ** 2).toFixed(1)}, t = (-b + sqrt(max(0.0, b * b - a * c))) / a; vec3 w = uEye + d * t;
  if (torn(atan(w.y, w.x) - uRent.x, w.z) < 0.015) discard;
  float rim = 1.0 - clamp(abs(dot(normalize(vN), normalize(d))), 0.0, 1.0); gl_FragColor = vec4(uTint * (0.07 + 0.75 * rim * rim) * (0.6 + 0.5 * uHot) * uOpen, 1.0); }`,
});

/** Drawn in `group` for the duel in `sim`, `tunnel` its road (starwaketunnel.js): `update(dt, camera, you)` each frame, `you` where your ship is drawn; `dispose()`. */
export function createStarwakeRoadLights(sim, group, tunnel) {
  const { uBend } = tunnel.uniforms, all = new THREE.Group(), local = new THREE.Vector3(), eye = new THREE.Vector3(), inward = new THREE.Vector3(), aside = new THREE.Vector3(), basis = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), stand = new THREE.Vector3();
  const lines = strip(LANES * 2 + REMEMBERS.lots * 2, strokes(uBend)), sheet = new THREE.Mesh(sheetGeometry(), stairs(uBend));
  all.add(lines.mesh, sheet);
  const rents = Array.from({ length: REMEMBERS.lots }, (_, k) => {
    const boss = sim.starwake.road.windows[k % sim.starwake.road.windows.length], built = get({ warship: bossDesign(boss) }, true), [r, g, b] = LIGHTS[boss];
    const u = { uRent: { value: new THREE.Vector2() }, uOpen: { value: 0 }, uSeed: { value: 3.1 + 7.7 * k }, uTint: { value: new THREE.Color(r, g, b) }, uHot: { value: 0 } };
    use(built);
    const hole = new THREE.Mesh(patchGeometry(), rentMaterial(uBend, u)), ship = new THREE.Mesh(built.geometry, bossMaterial(uBend, u));
    hole.renderOrder = -6;
    ship.renderOrder = -5;
    all.add(hole, ship);
    return { boss, built, u, hole, ship, turn: bossTurn(boss) };
  });
  all.traverse((o) => { o.frustumCulled = false; });
  all.visible = false;
  group.add(all);
  let time = 0;
  return {
    all, lines, sheet, rents,
    update(dt, camera, you) {
      const { jump, ways } = sim.starwake;
      all.visible = ways !== null && ways.busy;
      if (!all.visible) return;
      time += dt;
      all.position.copy(tunnel.mesh.position);
      all.quaternion.copy(tunnel.mesh.quaternion);
      all.updateMatrix();
      jump.local(camera.position, eye).x *= -1; // (the wall's own x is to the road's left)
      jump.local(you, local);
      lines.mesh.material.uniforms.uEye.value.copy(eye);
      let n = 0;
      const line = (x0, y0, z0, x1, y1, z1, wide, r, g, b, hot, head = 0, tail = 0) => {
        const { aFrom, aTo, aTint, aRuns } = lines.of;
        aFrom.setXYZ(n, -x0, y0, z0);
        aTo.setXYZW(n, -x1, y1, z1, wide);
        aTint.setXYZW(n, r, g, b, hot);
        aRuns.setXY(n++, head, tail);
      };
      for (const l of ways.lanes) {
        const t = ways.t - l.from;
        if (t < 0) continue;
        const red = t > ROUND.back - ROUND.red, back = -JUMP.back - 150 + (t - ROUND.back) * ROUND.speed, beat = red ? 0.8 + 0.5 * Math.sin(time * 45) : 1, flown = l.z + t * 1500; // (from the ship)
        if (back < REACH) line(l.x, l.y, -JUMP.back - 150, l.x, l.y, Math.min(REACH, flown), red ? 2.4 : 0.9, red ? 1.1 * beat : 0.62, red ? 0.1 : 0.42, red ? 0.07 : 0.16, red ? 0.12 : 0.35);
        if (t < 1.4) line(l.x, l.y, l.z, l.x, l.y, REACH, 3, 1.0, 0.75, 0.35, 0.9, flown, 260); // out, ahead
        if (t > ROUND.back && back < REACH) line(l.x, l.y, -JUMP.back - 200, l.x, l.y, REACH, ROUND.thick, 1.4, 0.3, 0.22, 1, back, 620); // …and back from behind
      }
      for (let k = 0; k < rents.length; k++) {
        const r = ways.rents[k], { u, hole, ship, boss } = rents[k];
        hole.visible = ship.visible = r !== undefined;
        if (!r) continue;
        const open = Math.min(1, (ways.t - r.from) / 0.7);
        u.uOpen.value = open * open * (3 - 2 * open);
        u.uRent.value.set(Math.PI - r.angle, r.z);
        u.uHot.value = r.fired ? 1 : r.lies ? 0.5 : 0;
        inward.set(Math.cos(r.angle), -Math.sin(r.angle), 0); // (toward the middle, x turned about)
        at.copy(inward).multiplyScalar(-JUMP.radius).setZ(r.z);
        aside.copy(eye).sub(at).normalize(); // it looks in at you
        at.addScaledVector(aside, -OFF);
        inward.crossVectors(UP, aside).normalize();
        basis.makeBasis(inward, stand.crossVectors(aside, inward), aside);
        turn.setFromRotationMatrix(basis).multiply(rents[k].turn);
        ship.material.uniforms.uStands.value.compose(at, turn, size.setScalar(FITS * bossDesign(boss).unit));
        ship.material.uniforms.uEye.value.copy(eye);
        if (!r.lies) continue;
        const [cr, cg, cb] = LIGHTS[boss], c = Math.cos(r.angle), s = Math.sin(r.angle), on = r.x * c + r.y * s, mx = r.x - on * c, my = r.y - on * s, half = Math.sqrt(Math.max(0, JUMP.radius ** 2 - mx * mx - my * my));
        if (r.fired) line(mx + (half + 60) * c, my + (half + 60) * s, r.z, mx - half * c, my - half * s, r.z, REMEMBERS.thick / 2, cr * 1.3, cg * 1.3, cb * 1.3, 0.45);
        else line(mx + half * c, my + half * s, r.z, mx - half * c, my - half * s, r.z, 1.3, cr, cg, cb, 0.7);
      }
      lines.show(n);
      const first = ways.mode === 'stair' ? ways.z - (ways.t - STAIR.sets) * JUMP.flows : 0, laid = ways.t - STAIR.sets, last = STAIR.turn * STAIR.turns; // where its first fire is by now
      sheet.visible = ways.mode === 'stair' && laid > 0;
      if (!sheet.visible) return;
      const { uZ, uTurn, uYou, uTime } = sheet.material.uniforms, by = (2 * Math.PI) / STAIR.turn / JUMP.flows;
      uZ.value.set(Math.min(ways.z, ways.z - (laid - last) * JUMP.flows), Math.max(first, -JUMP.back - 150));
      uTurn.value.set(Math.PI - ways.first, ways.sign * by, first); // (x turned about: so are its angles)
      uYou.value = local.z;
      uTime.value = time;
    },
    dispose() {
      group.remove(all);
      for (const m of [lines.mesh, sheet, ...rents.map((r) => r.hole)]) { m.geometry.dispose(); m.material.dispose(); }
      for (const r of rents) { r.ship.material.dispose(); use(r.built, -1); }
    },
  };
}
const at = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** `count` strips of one draw. */
function strip(count, material) {
  const geometry = new THREE.InstancedBufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: CUTS + 1 }, (_, i) => [(i / CUTS) ** 1.6, -1, 0, (i / CUTS) ** 1.6, 1, 0]).flat(), 3)), of = {};
  geometry.setIndex(Array.from({ length: CUTS }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3]).flat());
  for (const [name, size] of Object.entries({ aFrom: 3, aTo: 4, aTint: 4, aRuns: 2 })) geometry.setAttribute(name, of[name] = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geometry, material);
  return { mesh, of, show(n) { mesh.visible = n > 0; geometry.instanceCount = n; if (n > 0) for (const a of Object.values(of)) a.needsUpdate = true; } };
}
/** A sheet of `along` by `across` cells, from (0, 0) to (1, 1); or, for a rent's patch, from (-1, -1). */
function grid(along, across, from) {
  const pos = [], index = [];
  for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) pos.push(from + ((1 - from) * i) / along, from + ((1 - from) * j) / across, 0);
  for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + across + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index);
}
const sheetGeometry = () => grid(120, 6, 0), patchGeometry = () => grid(16, 8, -1);
