// The paint of the mockup, over the game's own renderer. Every lamp, fire and torch of a place is worked out once into a
// grid of light (createField): any number of them then costs a surface one more texture read. The air is in air.js.
import * as THREE from 'three';
import { panelMap } from '../../../src/render/kitship.js';
import { AIR, U } from './air.js';
import { shapes } from './shapes.js';

const RANGE = 10; // the brightest light the grid holds (air.js reads it so)
/** Three's own fill light left out: the sky's is worked out here. */
const SUNLIT = 'reflectedLight.indirectDiffuse = vec3(0.0);';
/** Old paints, washed walls and cloth, as the shaders pick among them. */
const PICKS = /* glsl */ `
vec3 wall(float h) { return h < 0.2 ? vec3(0.72, 0.72, 0.7) : h < 0.36 ? vec3(0.1, 0.42, 0.66) : h < 0.48 ? vec3(0.72, 0.17, 0.12) : h < 0.64 ? vec3(0.12, 0.55, 0.42) : h < 0.75 ? vec3(0.72, 0.3, 0.36) : h < 0.87 ? vec3(0.05, 0.16, 0.45) : vec3(0.55, 0.64, 0.7); }
vec3 cloth(float h) { return h < 0.2 ? vec3(0.72, 0.06, 0.05) : h < 0.38 ? vec3(0.03, 0.24, 0.62) : h < 0.54 ? vec3(0.02, 0.45, 0.38) : h < 0.68 ? vec3(0.8, 0.8, 0.78) : h < 0.82 ? vec3(0.75, 0.16, 0.34) : h < 0.92 ? vec3(0.86, 0.42, 0.05) : vec3(0.28, 0.12, 0.48); }
vec3 below(float h) { return h < 0.6 ? vec3(0.42, 0.075, 0.06) : h < 0.8 ? vec3(0.04, 0.27, 0.23) : vec3(0.05, 0.09, 0.2); }`;

/** The one paint of every shape: its colour, plates, rust and grime, the sky's light, and the grid's. */
export function scrapMaterial(side = THREE.FrontSide) {
  const m = new THREE.MeshLambertMaterial({ side });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uPanels: { value: panelMap() } });
    // A hull's patches (0.25) are nearer its own paint than white: plates changed, not a chequered board.
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 color; attribute vec4 aFin, aTint; varying vec3 vPaint, vOwn, vWay, vAt; varying vec4 vFin; varying float vSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vPaint = aFin.x > 0.5 && aFin.x < 1.5 ? aTint.rgb : aFin.x > 0.2 && aFin.x < 0.3 ? mix(color, aTint.rgb, 0.62) : color; vFin = aFin; vSeed = aTint.w; vOwn = position; vWay = normal;
vAt = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPaint, vOwn, vWay, vAt; varying vec4 vFin; varying float vSeed; uniform sampler2D uPanels;\n${AIR}\n${PICKS}`)
      .replace('#include <map_fragment>', `
        vec3 own = vOwn + vSeed * 37.0, face = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz) * (gl_FrontFacing ? 1.0 : -1.0), w = abs(vWay), g = own / vFin.w;
        vec2 gx = w.x > w.y && w.x > w.z ? g.zy : w.y > w.z ? g.zx : g.xy;
        vec3 dx = dFdx(g), dy = dFdy(g); vec2 ax = w.x > w.y && w.x > w.z ? dx.zy : w.y > w.z ? dx.zx : dx.xy, ay = w.x > w.y && w.x > w.z ? dy.zy : w.y > w.z ? dy.zx : dy.xy;
        float kind = vFin.x, panel = textureGrad(uPanels, gx, ax, ay).g, big = fbm(g * 2.2), away = distance(vAt, cameraPosition), close = smoothstep(1000.0, 650.0, away), fine = 0.47, run = 0.5;
        if (close > 0.0) { fine = mix(fine, fbmAt(own * 0.9, max(0.0, log2(away / 90.0))), close); run = mix(run, n3(vec3(own.x * 0.5, vAt.y * 0.035, own.z * 0.5)), close); } // too fine to see from far off
        vec3 paint = vPaint; run *= 1.0 - 0.7 * abs(face.y);
        if (kind > 3.5 && kind < 4.5) { float h = h3(vec3(vFin.z, vSeed * 53.0, 7.0)); paint = cloth(h); if (fract(h * 17.0) < 0.5) paint = mix(paint, vec3(0.78), step(0.5, fract((vOwn.x + vOwn.z * 0.2) / 5.0))); paint *= 0.86 + 0.28 * fine; }
        else {
          if (abs(fract(kind) - 0.25) < 0.05) { vec2 line = vFin.w > 80.0 ? vec2(62.0, 78.0) : vec2(-38.0, -26.0); float y = vOwn.y; paint = y < line.x ? below(h3(vec3(vSeed * 71.0, 3.0, 1.0))) : y < line.y ? vec3(0.76) : paint; } // a hull's waterline
          else if (kind > 4.5) paint = wall(h3(vec3(vSeed * 91.0, floor(kind * 8.0 + 0.5), vFin.z)));
          float old = kind > 0.5 ? 1.0 : 0.4; paint = mix(paint, vec3(dot(paint, vec3(0.34)) + 0.12), old * (0.1 + 0.32 * smoothstep(0.35, 0.65, big))); // faded by the sun
          paint *= mix(1.0, panel, 0.7) * (0.86 + 0.26 * big);
          float rust = (vFin.w < 20.0 ? 0.4 : 1.0) * smoothstep(0.58, 0.76, big * 0.66 + run * 0.24 + fine * 0.2 + (1.0 - panel) * 0.3);
          paint = mix(paint, mix(vec3(0.16, 0.075, 0.05), vec3(0.36, 0.17, 0.11), fine * 1.2), rust * 0.68);
          paint *= mix(1.0, 0.72, smoothstep(0.6, 0.85, run) * (1.0 - abs(face.y)));
        }
        float open = clamp(vFin.y, 0.0, 1.0);
        diffuseColor.rgb = kind > 1.5 && kind < 3.5 ? vec3(0.03) : paint;`)
      .replace('#include <aomap_fragment>', SUNLIT)
      .replace('#include <emissivemap_fragment>', `
        vec4 near = gridAt(vAt + face * 7.0); float sky = mix(1.0, near.a, uShare) * open;
        totalEmissiveRadiance += paint * (mix(uUnder, uUpper, 0.5 + 0.5 * face.y) * sky + near.rgb * (0.35 + 0.65 * open));
        if (kind > 1.5 && kind < 2.5) { float on = h3(vec3(vFin.z, vSeed * 91.7, 3.0)), lit = step(0.3, on) * (0.35 + 0.65 * fract(on * 13.0)), dusk = smoothstep(0.3, 0.6, uLamps); totalEmissiveRadiance = mix(vec3(0.03, 0.06, 0.09) + uUpper * 0.12, mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.78, 0.5), fract(on * 29.0)) * (0.03 + 2.6 * lit), max(dusk, 0.16 * lit)); }
        if (kind > 2.5 && kind < 3.5) totalEmissiveRadiance = vec3(1.0, 0.3, 0.06) * (2.2 + 1.2 * n3(own * 0.6 + uTime * 0.7));`)
      .replace('#include <opaque_fragment>', `outgoingLight = hazed(outgoingLight, vAt);\n#include <opaque_fragment>`);
  };
  return m;
}

/** From the middle of the ground to its edge, fine near by and wide far off. */
const spread = (u, half, far) => { const a = Math.abs(u), v = Math.max(0, a - 0.62), k = half / 0.62; return Math.sign(u) * (Math.min(a, 0.62) * k + v * k + ((far - half - 0.38 * k) / 0.1444) * v * v); };
const SEEN = [-900, -5200, 3300, 5200]; // the part of the sea whose depth is known: x, z from, x, z to
/** The Breaking Shore's ground, `height(x, z)` round [cx, cz], and the sea it runs down into at y = 0: pale sand, wet by the water, drag marks, pools, green in the hollows inland, slag still hot (`slag`: [x, z, radius, heat]). */
export function ground(height, [cx, cz], half, slag, cells = 340) {
  const g = new THREE.PlaneGeometry(2, 2, cells, cells).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = cx + spread(p.getX(i), half, 10500), z = cz + spread(p.getZ(i), half, 10500); p.setXYZ(i, x, height(x, z), z); }
  g.computeVertexNormals();
  const burnt = new Float32Array(p.count * 2); // how near the nearest slag heap is, in its own radii, and how hot that one is
  for (let i = 0; i < p.count; i++) { let d = 9, heat = 0; for (const [x, z, r, k] of slag) { const e = Math.hypot(p.getX(i) - x, p.getZ(i) - z) / r; if (e < d) { d = e; heat = k; } } burnt.set([Math.min(d, 3), heat], i * 2); }
  g.setAttribute('aBurnt', new THREE.BufferAttribute(burnt, 2));
  const lit = (m, extra, map, glow, more = {}, point = '') => { m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, more);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vFace; ${point ? 'attribute vec2 aBurnt; varying vec2 vBurnt;' : ''}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal;' + point);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vFace; uniform vec3 uSand, uShallow, uDeep; uniform float uMirror; ${extra}\n${AIR}`).replace('#include <map_fragment>', map).replace('#include <aomap_fragment>', SUNLIT).replace('#include <emissivemap_fragment>', glow)
      .replace('#include <opaque_fragment>', 'outgoingLight = hazed(outgoingLight, vAt);\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => extra; return m; };
  const land = new THREE.Mesh(g, lit(new THREE.MeshLambertMaterial(), 'varying vec2 vBurnt;', `
        vec3 face = normalize(vFace), q = vec3(vAt.xz * 0.01, 0.0); float big = fbm(q * 0.8), mid = fbm(q * 5.0), fine = fbm(vec3(vAt.xz * 0.45, 0.0));
        float tr = n3(vec3(vAt.z * 0.11 + 1.5 * n3(vec3(vAt.xz * 0.006, 2.0)), vAt.x * 0.0035, 8.0)), near_ = smoothstep(-160.0, 60.0, vAt.x + 260.0) * smoothstep(2900.0, 2500.0, abs(vAt.z + 200.0)), track = smoothstep(0.62, 0.76, tr) * near_;
        vec3 paint = uSand * (0.58 + 0.36 * mid + 0.22 * fine); paint *= 1.0 - 0.3 * track;
        float in_ = -vAt.x - 420.0 + max(0.0, abs(vAt.z + 200.0) - 2500.0) * 0.6, grown = smoothstep(150.0, 900.0, in_) * smoothstep(0.36, 0.44, (in_ > 100.0 ? fbmAt(q * 0.6 + 3.0, 0.0) : 0.4) + 0.1 * mid) + smoothstep(900.0, 2000.0, in_);
        paint = mix(paint, mix(vec3(0.05, 0.13, 0.045), vec3(0.17, 0.27, 0.09), fine) * (0.7 + 0.7 * mid), clamp(grown, 0.0, 1.0) * smoothstep(0.4, 0.75, face.y)); paint = mix(paint, vec3(0.3, 0.31, 0.35) * (0.6 + 0.6 * mid), smoothstep(0.8, 0.6, face.y + 0.12 * (mid - 0.5)) * smoothstep(900.0, 2000.0, in_));
        float wet = smoothstep(9.0, 1.0, vAt.y + 5.0 * (mid - 0.45)), pool = smoothstep(0.535, 0.57, big * 0.62 + mid * 0.2 + (0.09 + 0.06 * uMirror) * smoothstep(12.0, 1.0, vAt.y)) * smoothstep(0.95, 0.99, face.y) * smoothstep(15.0, 8.0, vAt.y);
        float soot = vBurnt.y * smoothstep(1.15, 0.6, vBurnt.x + 0.6 * (mid - 0.5)), hot = vBurnt.y * smoothstep(0.42, 0.05, vBurnt.x + 0.5 * (mid - 0.5));
        paint = mix(paint * mix(1.0, 0.55, wet), vec3(0.17, 0.165, 0.18) * (0.6 + 0.9 * fine), soot * 0.85); diffuseColor.rgb = mix(paint, mix(uSand * 0.3, uShallow * 0.5, 0.6), pool * 0.85);`, `
        vec4 near = gridAt(vAt + face * 8.0); float shut = mix(1.0, near.a, 0.85);
        totalEmissiveRadiance += diffuseColor.rgb * (uUpper * shut + near.rgb * 1.1);
        vec3 eye = normalize(vAt - cameraPosition), back = reflect(eye, normalize(face + vec3(0.02 * (fine - 0.45), 0.0, 0.02 * (mid - 0.45)))); back.y = abs(back.y);
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(-eye, face), 0.0), 4.0);
        totalEmissiveRadiance += max(pool, wet * (0.22 + 0.5 * uMirror)) * fres * textureLod(uSky, back, 3.0 * (1.0 - pool)).rgb * shut;
        if (hot > 0.0) { float crack = pow(1.0 - abs(2.0 * fbmAt(vec3(vAt.xz * 0.075, uTime * 0.02), 0.0) - 1.0), 5.0); totalEmissiveRadiance += hot * vec3(1.0, 0.2, 0.03) * (0.12 + 2.6 * crack); }`, {}, ' vBurnt = aBurnt;'));
  land.receiveShadow = true;
  // The sea: how deep it is, from a small chart of the ground under it, gives its colour; foam where it runs up the sand.
  const [x0, z0, x1, z1] = SEEN, nx = 256, nz = 512, chart = new Uint8Array(nx * nz * 4);
  for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i += 4) { chart[i] = Math.sqrt(Math.min(1, Math.max(0, -height(x0 + ((k + 0.5) / nx) * (x1 - x0), z0 + ((j + 0.5) / nz) * (z1 - z0))) / 90)) * 255; chart[i + 3] = 255; }
  const uChart = { value: new THREE.DataTexture(chart, nx, nz) }; uChart.value.minFilter = uChart.value.magFilter = THREE.LinearFilter; uChart.value.needsUpdate = true;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(38000, 38000).rotateX(-Math.PI / 2), lit(new THREE.MeshLambertMaterial(), 'uniform sampler2D uChart;', `
        vec2 at_ = (vAt.xz - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / vec2(${(x1 - x0).toFixed(1)}, ${(z1 - z0).toFixed(1)}); float r_ = texture2D(uChart, at_).r, depth = r_ * r_ * 90.0 + max(0.0, max(at_.x - 1.0, abs(at_.y - 0.5) - 0.5)) * 300.0, far = length(vAt - cameraPosition), calm = 1.0 / (1.0 + far * 0.0022); vec2 w_ = vAt.xz * 0.03;
        float a1 = n3(vec3(w_ * vec2(1.0, 0.45), uTime * 0.35)), a2 = n3(vec3(w_ * 4.1 + a1, uTime * 0.7)), a3 = n3(vec3(w_.yx * vec2(1.4, 0.8) + 9.0, uTime * 0.3)), a4 = n3(vec3(w_.yx * 3.3, uTime * 0.6)), patch_ = fbm(vec3(vAt.xz * 0.0011, 5.0));
        vec3 bed = uSand * 0.62 * exp(-depth * vec3(0.32, 0.055, 0.07)), body = mix(uShallow, uDeep, 1.0 - exp(-depth * 0.034 * (0.7 + 0.7 * patch_)));
        diffuseColor.rgb = bed * exp(-depth * 0.09) + body * (1.0 - exp(-depth * 0.22)) * (0.86 + 0.3 * a1);
        float shore = exp(-depth * 0.75), roll = sin(depth * 1.5 + uTime * 1.1 + a3 * 5.0 + n3(vec3(vAt.xz * 0.008, 1.0)) * 9.0), lace = n3(vec3(vAt.xz * 0.22, uTime * 0.5)), foam = max(shore * smoothstep(0.35, 0.7, lace + shore * 0.45), smoothstep(0.8, 1.0, roll) * exp(-depth * 0.22) * smoothstep(0.35, 0.6, lace));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.92), clamp(foam, 0.0, 1.0) * 0.8);`, `
        totalEmissiveRadiance += diffuseColor.rgb * uUpper;
        vec3 eye = normalize(vAt - cameraPosition), n_ = normalize(vec3((a1 - 0.5 + 0.7 * (a2 - 0.5)) * 0.3 * calm, 1.0, (a3 - 0.5 + 0.7 * (a4 - 0.5)) * 0.3 * calm)), back = reflect(eye, n_); back.y = abs(back.y) + 0.02;
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-eye, n_), 0.0), 5.0); vec3 up_ = normalize(back);
        totalEmissiveRadiance += fres * 0.75 * textureLod(uSky, up_, 1.5).rgb + gridAt(vAt + up_ * 60.0).rgb * fres * 0.5 + uSunTone * 2.2 * pow(max(dot(up_, uSunWay), 0.0), 420.0);`, { uChart }));
  sea.position.set(cx, 0, cz); sea.receiveShadow = true; sea.renderOrder = -1; // over the sand it covers, so before it
  return { land, sea };
}

const SHEETS = /^(canopy|washing|bunting|plate|whole|half|ribs|nave|slice|bow|flank|cage|vigil|bombard|tanker|train)$/; // cloth, plates and hulls cut open: seen from both sides
/** A place being put together: `add(shape, position, { turn, size, tint })` stands a shape there, `lamp` a light with no shape; `build()` makes its meshes. */
export function createPlace() {
  const stood = new Map(), lamps = [], all = shapes(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const add = (name, at, { turn = [0, 0, 0], quat = null, size = 1, tint = 0x8a8070, dark = false } = {}) => {
    if (!all[name]) throw new Error(`no shape "${name}"`);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), quat ?? q.setFromEuler(e.set(...turn, 'YXZ')).clone(), Array.isArray(size) ? new THREE.Vector3(...size) : new THREE.Vector3(size, size, size));
    const list = stood.get(name) ?? []; stood.set(name, list); list.push({ m, tint, seed: Math.abs(Math.sin(at[0] * 12.9 + at[1] * 78.2 + at[2] * 37.7)) % 1 });
    if (!dark) for (const [x, y, z, color, power, reach] of all[name].lamps) lamps.push({ at: new THREE.Vector3(x, y, z).applyMatrix4(m), color, power, reach });
    return m;
  };
  const lamp = (at, color, power, reach = 60) => lamps.push({ at: new THREE.Vector3(...at), color, power, reach });
  /** Its meshes: each shape drawn fine near by, plain far off. `see(camera)` picks which stand where, and leaves out what is behind you; `see(null)` has all of them, for the shadows. */
  function build(material, cloth = material) {
    const group = new THREE.Group(), c = new THREE.Color(), sets = [];
    for (const [name, list] of stood) {
      const { geometry, plain } = all[name]; geometry.computeBoundingSphere(); const ball = geometry.boundingSphere;
      const kept = list.map(({ m, tint, seed }) => { c.set(tint); return { m: m.elements, paint: [c.r, c.g, c.b, seed], ball: ball.clone().applyMatrix4(m) }; });
      const [near, far] = [geometry, plain].map((from) => {
        const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(from.attributes)) g.setAttribute(n, a);
        g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4));
        const mesh = new THREE.InstancedMesh(g, SHEETS.test(name) ? cloth : material, list.length); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = -2; group.add(mesh); return mesh;
      });
      sets.push({ kept, near, far });
    }
    const cone = new THREE.Frustum(), eye = new THREE.Matrix4(), ball = new THREE.Sphere(), at = new THREE.Vector3(), built = { group, triangles: 0, draws: 0 };
    built.see = (camera) => {
      group.updateMatrixWorld(); built.triangles = built.draws = 0;
      if (camera) { cone.setFromProjectionMatrix(eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); at.setFromMatrixPosition(camera.matrixWorld); }
      for (const { kept, near, far } of sets) {
        near.count = far.count = 0;
        if (camera) { for (const o of kept) o.far = ball.copy(o.ball).applyMatrix4(group.matrixWorld).center.distanceToSquared(at); kept.sort((a, b) => a.far - b.far); } // the nearest first, what they hide is then not painted
        for (const o of kept) {
          ball.copy(o.ball).applyMatrix4(group.matrixWorld); if (camera && !cone.intersectsSphere(ball)) continue;
          const mesh = camera && ball.center.distanceTo(at) - ball.radius > ball.radius * 3.4 + 90 ? far : near, i = mesh.count++;
          mesh.instanceMatrix.array.set(o.m, i * 16); mesh.geometry.attributes.aTint.array.set(o.paint, i * 4);
        }
        for (const mesh of [near, far]) { mesh.visible = mesh.count > 0; if (!mesh.visible) continue; mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.aTint.needsUpdate = true; built.draws++; built.triangles += (mesh.geometry.attributes.position.count / 3) * mesh.count; }
      }
    };
    return built;
  }
  return { add, lamp, lamps, stood, build };
}

/** The grid of light of `place` between `low` and `high`, `cell` across: what its lamps throw, held off by what stands between, and how open each place is to the sky (its alpha). */
export function createField(place, low, high, cell) {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((high[i] - low[i]) / cell)), n = nx * ny * nz, solid = new Uint8Array(n), light = new Float32Array(n * 3), all = shapes(), v = new THREE.Vector3(), c = new THREE.Color();
  const cellOf = (p) => { const x = Math.floor((p.x - low[0]) / cell), y = Math.floor((p.y - low[1]) / cell), z = Math.floor((p.z - low[2]) / cell); return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : x + nx * (y + ny * z); };
  for (const [name, list] of place.stood) {
    const p = all[name].geometry.attributes.position, marks = [];
    for (let t = 0; t < p.count; t += 3) { const [a, b, d] = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(p, t + i)), m = Math.max(1, Math.min(12, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(d), d.distanceTo(a)) / cell * 1.4))); for (let i = 0; i < m; i++) for (let j = 0; j < m - i; j++) { const u = (i + 0.33) / m, w = (j + 0.33) / m; marks.push(new THREE.Vector3().addScaledVector(a, u).addScaledVector(b, w).addScaledVector(d, 1 - u - w)); } }
    const seen = new Set(), few = marks.filter((m) => { const k = `${Math.round(m.x / cell * 1.5)},${Math.round(m.y / cell * 1.5)},${Math.round(m.z / cell * 1.5)}`; return seen.has(k) ? false : seen.add(k); });
    for (const { m } of list) for (const mark of few) { const i = cellOf(v.copy(mark).applyMatrix4(m)); if (i >= 0) solid[i] = Math.min(255, solid[i] + 1); }
  }
  for (const { at, color, power, reach } of place.lamps) {
    c.set(color); const R = Math.ceil(reach / cell), [cx, cy, cz] = [(at.x - low[0]) / cell - 0.5, (at.y - low[1]) / cell - 0.5, (at.z - low[2]) / cell - 0.5];
    for (let z = Math.max(0, Math.ceil(cz - R)); z <= Math.min(nz - 1, cz + R); z++) for (let y = Math.max(0, Math.ceil(cy - R)); y <= Math.min(ny - 1, cy + R); y++) for (let x = Math.max(0, Math.ceil(cx - R)); x <= Math.min(nx - 1, cx + R); x++) {
      const [dx, dy, dz] = [x - cx, y - cy, z - cz], d = Math.hypot(dx, dy, dz) * cell; if (d > reach) continue;
      let left = (power * (1 - (d / reach) ** 2) ** 2) / (1 + (d / (reach * 0.2)) ** 2);
      const steps = Math.floor(d / cell); for (let s = 2; s < steps - 1; s++) { const f = s / steps; if (solid[Math.round(cx + dx * f) + nx * (Math.round(cy + dy * f) + ny * Math.round(cz + dz * f))]) left *= 0.45; }
      const i = (x + nx * (y + ny * z)) * 3; light[i] += c.r * left; light[i + 1] += c.g * left; light[i + 2] += c.b * left;
    }
  }
  // How open to the sky: the share of five ways up that get clear, softened over the cells round it.
  const open = new Float32Array(n), WAYS = [[0, 1, 0], [0.8, 0.7, 0], [-0.8, 0.7, 0], [0, 0.7, 0.8], [0, 0.7, -0.8]];
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
    let sum = 0;
    for (const [a, b, d] of WAYS) { let clear = 1; for (let s = 1.6; s < 14; s += 1.3) { const X = Math.round(x + a * s), Y = Math.round(y + b * s), Z = Math.round(z + d * s); if (X < 0 || Z < 0 || Y >= ny || X >= nx || Z >= nz) break; if (solid[X + nx * (Y + ny * Z)]) clear *= 0.5; } sum += clear; }
    open[i] = 0.12 + 0.88 * (sum / WAYS.length);
  }
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.min(255, Math.sqrt(light[i * 3 + k] / RANGE) * 255); data[i * 4 + 3] = open[i] * 255; }
  const map = new THREE.Data3DTexture(data, nx, ny, nz); map.format = THREE.RGBAFormat; map.minFilter = map.magFilter = THREE.LinearFilter; map.wrapS = map.wrapT = map.wrapR = THREE.ClampToEdgeWrapping; map.needsUpdate = true;
  const use = () => { U.uField.value = map; U.uLow.value.set(...low); U.uSize.value.set(nx * cell, ny * cell, nz * cell); };
  return { use, solid: (p) => { const i = cellOf(p); return i >= 0 && solid[i] > 0; }, cells: n };
}

/** Thin smoke: soft puffs that face the eye, lit by the sky and the grid. `list`: { at, size, thin, pale, spin, seed, move(it, t) }. */
export function smoke(list) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); g.instanceCount = list.length;
  const at = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4), way = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); g.setAttribute('aAt', at); g.setAttribute('aWay', way);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt, aWay; varying vec2 vUv; varying vec4 vLit; varying vec3 vAt; varying float vSeed, vThin; ${AIR}
      void main() { vUv = uv * 2.0 - 1.0; float c = cos(aWay.x), s = sin(aWay.x); vec2 q = mat2(c, s, -s, c) * position.xy * aAt.w; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); mv.xy += q; vAt = aAt.xyz; vSeed = aWay.w; vThin = aWay.y;
        vLit = vec4(gridAt(aAt.xyz).rgb, aWay.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vLit; varying vec3 vAt; varying float vSeed, vThin; ${AIR}
      void main() { float r = length(vUv), f = fbm(vec3(vUv * 1.6 + vSeed * 17.0, vSeed * 9.0 + uTime * 0.05)), a = smoothstep(1.0, 0.2, r + (0.45 - f) * 1.4) * vThin; if (a < 0.004) discard;
        vec3 c = mix(vec3(0.2, 0.2, 0.22), vec3(0.62, 0.63, 0.66), vLit.a) * (0.7 + 0.6 * f) * (uUpper + uSunTone * 0.55 + vLit.rgb * 1.5); gl_FragColor = vec4(hazed(c, vAt), a); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 60;
  const spots = list.map((o) => ({ ...o }));
  /** Moved to time `t` and set far to near for `eye`. */
  mesh.userData.set = (t, eye) => {
    for (const s of spots) { s.move?.(s, t); s.far = (s.at[0] - eye.x) ** 2 + (s.at[1] - eye.y) ** 2 + (s.at[2] - eye.z) ** 2; }
    spots.sort((a, b) => b.far - a.far);
    spots.forEach((s, i) => { at.setXYZW(i, ...s.at, s.size); way.setXYZW(i, s.spin, s.thin, s.pale, s.seed); }); at.needsUpdate = way.needsUpdate = true;
  };
  return mesh;
}
