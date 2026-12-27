// The sea about a diving warship (diverview.js): all of it that lies flat is one sheet over the water, a shader that knows where
// the ship is (its dark hull seen down through the water, the wake its masts cut, its bow wave, the boil it rises in, the rings where its missiles will
// break out, and what it leaves behind); the water that pours off its flanks is a skin over them; a spout is a patch that boils and then a column
// that turns to face you. Lengths are the world's.
import * as THREE from 'three';
import { DIVER } from '../gen/diverplan.js';
import { FLANKS } from '../gen/divers/hull.js';
import { CUT } from '../gen/divers/index.js';
import { ATTACKS } from '../sim/diverattacks.js';
import { radialFog } from './fog.js';
import { slowNoise } from './planetlife/living.js';

const SHEET = { wide: 150, ahead: 240, astern: 480 }; // how far it lies about the ship
const LIES = 0.5;     // …and how high over the water, clear of its waves
const SPOUTS = 4;     // columns up, or coming down, at once
const FALLS = 1.5;    // seconds a column takes to come down, once it no longer hurts
const PATCH = 2.1;    // the boil under one is drawn so many of its reaches wide, half of that to its bright rim

const NOISE = /* glsl */ `
  uniform sampler2D uSlow; uniform float uTime; uniform vec3 uFoam;
  // Foam's lace: bright where two drifting noises cross, more of it as c goes to 1.
  float lace(vec2 p, float c) {
    float a = texture2D(uSlow, p / 61.0 + vec2(uTime * 0.021, -uTime * 0.013)).g, b = texture2D(uSlow, p.yx / 43.0 - vec2(uTime * 0.017, uTime * 0.024)).g;
    float net = 1.0 - abs(a - b) * 3.4;
    return smoothstep(0.98 - c, 1.42 - 0.75 * c, net * 0.75 + 0.25 * a + 0.12) * 0.86 + 0.3 * c * c;
  }`;
const END = /* glsl */ `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>`;

const SHEET_VERTEX = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec2 vAt, vSea;
  varying vec3 vEye;
  void main() {
    vAt = position.xz;
    vEye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vSea = world.xz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const SHEET_FRAGMENT = /* glsl */ `
  #define SINK ${(DIVER.sink - 8).toFixed(1)}
  #define CUT ${CUT.toFixed(1)}
  #define VENTS ${DIVER.core.at[2].toFixed(1)}
  #define REACH ${ATTACKS.steam.reach.toFixed(1)}
  varying vec3 vEye; // the camera, from the ship's middle at the water, in its own frame
  uniform float uDepth, uBroke, uBend, uUp, uMasts, uBoil, uRing, uOil, uBlast;
  varying vec2 vAt, vSea;
  #include <fog_pars_fragment>
  ${NOISE}
  void main() {
    float z = vAt.y, aft = max(z, 0.0), x = vAt.x - 0.5 * uBend * z * z, side = abs(x);
    float wide = texture2D(uSlow, vSea / 210.0 + uTime * 0.006).r, blur = clamp(uDepth, 0.0, 1.0);
    // How far out of its hull this is: a blade, sharp at the bow. Down, it is where you look through the water at it, and its edge swims.
    float t = clamp(abs(z) / 118.0, 0.0, 1.0), hull = side - 15.0 * (1.0 - t * t * t);
    vec2 slant = (vAt - vEye.xz) / max(vEye.y, 1.0) * min(uDepth, 1.0) * SINK;
    float shift = length(slant), far = max(shift - 60.0, 0.0); // past 60 it leans on toward you less and less, or low and far off it would lie off the sheet
    vec2 low = vAt + slant / max(shift, 1e-3) * (min(shift, 60.0) + 40.0 * (1.0 - exp(-far / 40.0)));
    blur = min(blur + 0.02 * far, 2.0);
    float lt = clamp(abs(low.y) / 119.0, 0.0, 1.0), sunk = abs(low.x) + (wide - 0.5) * 9.0 * blur - 17.0 * (1.0 - lt * lt * lt);
    float dark = (1.0 - smoothstep(-1.0 - 3.0 * blur, 3.0 + 5.0 * blur, sunk)) * step(abs(low.y), 119.0) * smoothstep(0.02, 0.45, uDepth);
    dark *= 1.0 - smoothstep(${(SHEET.wide * 0.75).toFixed(1)}, ${SHEET.wide.toFixed(1)}, abs(vAt.x));
    // Its back broken, that comes apart where it broke, and is lost to sight as its halves go down.
    dark *= smoothstep(0.0, 7.0, abs(low.y - CUT + (wide - 0.5) * 26.0) - 41.0 * uBroke + 7.0) * (1.0 - smoothstep(0.3, 0.85, uBroke));
    float c = 0.0, from = z + 112.0, along = max(from, 0.0);
    // Up: foam along its flanks, a bow wave that runs out either side, a broad churned road behind.
    c += uUp * 0.95 * exp(-max(hull, 0.0) / 6.0) * smoothstep(-8.0, 6.0, from) * (1.0 - smoothstep(112.0, 128.0, z));
    float arm = side - 5.0 - along * 0.3;
    c += uUp * 0.95 * exp(-abs(arm) / (2.5 + along * 0.035)) * smoothstep(0.0, 8.0, from) * exp(-along / 170.0);
    c += uUp * 0.8 * (1.0 - smoothstep(9.0, 20.0 + aft * 0.05, side)) * smoothstep(96.0, 126.0, z) * exp(-max(z - 110.0, 0.0) / 190.0);
    // Down: only its masts, and the white line they draw.
    float road = 3.0 + 0.085 * max(z + 26.0, 0.0);
    c += uMasts * (1.0 - smoothstep(road * 0.45, road, side)) * smoothstep(-30.0, -20.0, z) * (0.55 + 0.75 * exp(-aft / 60.0)) * exp(-aft / 230.0);
    // The boil it comes up in, wider as it goes, torn at its edge.
    float r = length(vec2(vAt.x / 82.0, z / 142.0)) + (wide - 0.5) * 0.5;
    float seethe = texture2D(uSlow, vSea / 34.0 + vec2(uTime * 0.13, -uTime * 0.17)).g;
    c += uBoil * (1.0 - smoothstep(0.35 + 0.35 * uBoil, 0.6 + 0.5 * uBoil, r)) * (0.95 + 0.5 * seethe);
    // Where its missiles will come out, ahead and astern: rings that run out, one on another.
    float ring = 0.0;
    if (uRing > 0.0) for (int i = 0; i < 2; i++) {
      float d = length(vAt - (i == 0 ? vec2(0.0, -93.0) : vec2(0.0, 96.0)));
      for (int j = 0; j < 3; j++) { float at = fract(uRing * 1.6 + float(j) / 3.0); ring = max(ring, (1.0 - smoothstep(0.0, 2.2 + 0.009 * length(vEye), abs(d - 4.0 - 34.0 * at))) * (1.0 - at * at)); }
      ring = max(ring, (1.0 - smoothstep(3.0, 9.0, d)) * uRing);
    }
    // Its steam: the water torn up as far as it reaches, a white rim that runs out there and goes.
    if (uBlast > 0.0) {
      float d = length(vAt - vec2(0.0, VENTS)) + (wide - 0.5) * 14.0, out_ = REACH * min(uBlast, 1.0), left = 1.0 - smoothstep(1.1, 2.4, uBlast);
      c += left * ((1.0 - smoothstep(2.0, 11.0, abs(d - out_))) + 0.35 * (1.0 - smoothstep(out_ - 6.0, out_, d)));
    }
    // Sunk: oil, and the foam that goes round and round on it.
    float slick = 0.0;
    if (uOil > 0.0) {
      float o = length(vec2(vAt.x / 62.0, z / 118.0)) + (wide - 0.5) * 0.9;
      slick = uOil * (1.0 - smoothstep(0.55, 0.95, o / (0.45 + 0.55 * uOil)));
      c += uOil * 0.62 * smoothstep(0.35, 0.8, o) * (1.0 - smoothstep(0.85, 1.3, o));
    }
    float edge = (1.0 - smoothstep(${(SHEET.wide * 0.8).toFixed(1)}, ${SHEET.wide.toFixed(1)}, abs(vAt.x))) * (1.0 - smoothstep(${(SHEET.astern * 0.7).toFixed(1)}, ${SHEET.astern.toFixed(1)}, z));
    float foam = max(lace(vSea, clamp(c, 0.0, 1.0)) * smoothstep(0.02, 0.2, c), ring) * edge, under = max(dark * 0.66, slick * 0.8);
    vec3 deep = mix(vec3(0.003, 0.018, 0.04), vec3(0.012, 0.010, 0.012) + vec3(0.05, 0.03, 0.06) * smoothstep(0.5, 0.8, seethe), step(dark * 0.66, slick * 0.8));
    float alpha = max(foam, under);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(deep, uFoam * (0.68 + 0.34 * seethe), foam), alpha);
    ${END}
  }`;

const POUR_VERTEX = /* glsl */ `
  attribute vec2 run; varying vec2 vRun;
  #include <fog_pars_vertex>
  void main() {
    vRun = run;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const POUR_FRAGMENT = /* glsl */ `
  uniform float uPour; varying vec2 vRun;
  #include <fog_pars_fragment>
  ${NOISE}
  void main() {
    float a = texture2D(uSlow, vec2(vRun.x / 41.0, vRun.y * 0.11 - uTime * 0.42)).g, b = texture2D(uSlow, vec2(vRun.x / 13.0 + 0.4, vRun.y * 0.2 - uTime * 0.7)).g;
    float s = smoothstep(1.0 - uPour, 1.35 - 0.55 * uPour, 0.62 * a + 0.38 * b + 0.22 * vRun.y);
    gl_FragColor = vec4(uFoam, s * min(1.0, uPour * 2.0) * (0.3 + 0.4 * vRun.y));
    ${END}
  }`;

const SPOUT_VERTEX = /* glsl */ `
  attribute float stands; uniform vec2 uSize; uniform float uTall;
  varying vec2 vAt; varying float vStands, vNear;
  #include <fog_pars_vertex>
  void main() {
    vAt = position.xy; vStands = stands;
    vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, to = cameraPosition - foot;
    vec2 way = normalize(to.xz + vec2(1e-4, 0.0));
    vec3 at = foot + (stands > 0.5 ? vec3(way.y * position.x * uSize.x, position.y * uTall, -way.x * position.x * uSize.x) : vec3(position.x * uSize.y, 0.0, position.y * uSize.y));
    vNear = smoothstep(14.0, 60.0, length(to.xz));
    vec4 mvPosition = viewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const SPOUT_FRAGMENT = /* glsl */ `
  uniform float uSwell, uFall, uSeed; // how far its boil has come (0 to 1; over 1 once it is up), how far it has come down
  varying vec2 vAt; varying float vStands, vNear;
  #include <fog_pars_fragment>
  ${NOISE}
  void main() {
    float alpha, tone;
    if (vStands > 0.5) {
      float up = vAt.y, fast = uTime * 1.5 + uSeed;
      float a = texture2D(uSlow, vec2(vAt.x * 0.16 + uSeed, up * 0.36 - fast * 0.55)).g, b = texture2D(uSlow, vec2(vAt.x * 0.5 + uSeed, up * 0.9 - fast)).g;
      float streak = 0.6 * a + 0.4 * b, wide = mix(mix(0.92, 0.44, smoothstep(0.0, 0.16, up)), 0.74, smoothstep(0.35, 1.0, up));
      float side = abs(vAt.x) / wide + (streak - 0.5) * 0.9, body = 1.0 - smoothstep(0.55, 1.0, side);
      float worn = 0.5 * smoothstep(0.55, 1.0, up) + 1.1 * uFall;
      alpha = body * smoothstep(worn - 0.25, worn + 0.25, streak + 0.12) * (1.0 - smoothstep(0.93, 1.0, up)) * vNear;
      tone = 0.55 + 0.85 * streak - 0.4 * smoothstep(0.35, 0.95, vAt.x * 0.5 + 0.5) + 0.25 * (1.0 - smoothstep(0.0, 0.2, up));
    } else {
      float d = length(vAt) * ${PATCH.toFixed(1)}, s = texture2D(uSlow, vAt * 0.6 + vec2(uTime * 0.11, -uTime * 0.15) + uSeed).g, on = min(uSwell, 1.0);
      float in_ = 1.0 - smoothstep(0.82, 1.06, d), rim = 1.0 - smoothstep(0.0, 0.11, abs(d - 1.0 - 0.05 * (s - 0.5)));
      float skirt = smoothstep(1.0, 1.1, d) * (1.0 - smoothstep(1.1, 1.95, d));
      float white = max(in_ * smoothstep(0.95 - 0.8 * on, 1.1 - 0.55 * on, s + 0.25), rim * smoothstep(0.0, 0.25, on)) + step(1.0, uSwell) * skirt * smoothstep(0.35, 0.7, s);
      white *= 1.0 - uFall;
      float dark = skirt * 0.55 * on * (1.0 - uFall); // a dark skirt, for the white to stand out from a bright sea
      alpha = max(white, dark);
      tone = mix(0.03, 0.8 + 0.4 * s, clamp(white / max(alpha, 1e-3), 0.0, 1.0));
    }
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uFoam * tone, clamp(alpha, 0.0, 1.0));
    ${END}
  }`;

/** A strip's geometry: `rows` of points down it, each run out along `z` with `run` (z in the world's lengths, 0 at its top to 1 at its foot). */
function skinOf(strips) {
  const pos = [], run = [], index = [];
  for (const rows of strips) {
    const base = pos.length / 3, n = rows[0].length;
    rows.forEach((row, v) => row.forEach((p) => { pos.push(...p); run.push(p[2] * DIVER.long / 23.5, v / (rows.length - 1)); }));
    for (let v = 0; v + 1 < rows.length; v++) for (let i = 0; i + 1 < n; i++) { const a = base + v * n + i; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('run', new THREE.Float32BufferAttribute(run, 2));
  g.setIndex(index);
  return g;
}

/**
 * The water about the warship drawn as `object`, under `group`, its level at `level`, `light` what foam is lit with. `sea` is its dials, 0 to 1 but where said:
 * `depth` how far down the ship is (over 1, sinking), `broke` how far its back is broken, `bend` how its way curves (1 / radius), `up` and `masts` how white its two wakes are, `boil`, `ring` how near its missiles
 * are (0: none coming), `blast` how far out its steam is (over 1, going), `pour` how much water runs off it, `oil`. `lay(position, yaw)` puts the sheet under it. `spouts(list, table, dt)`: the attack's own (sim/diverattacks.js), drawn, and after they are gone from it as they come down. `time(t)`.
 */
export function createDiverWater(group, object, level, light) {
  const shared = { uSlow: { value: slowNoise() }, uTime: { value: 0 }, uFoam: { value: light } };
  const make = (vertexShader, fragmentShader, uniforms, more) => radialFog(new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms, ...shared }, vertexShader, fragmentShader, fog: true, transparent: true, depthWrite: false, ...more }));
  const dials = { depth: 'uDepth', broke: 'uBroke', bend: 'uBend', up: 'uUp', masts: 'uMasts', boil: 'uBoil', ring: 'uRing', oil: 'uOil', blast: 'uBlast' }, own = { ...Object.fromEntries(Object.values(dials).map((u) => [u, { value: 0 }])) };
  const flat = new THREE.PlaneGeometry(2 * SHEET.wide, SHEET.ahead + SHEET.astern).rotateX(-Math.PI / 2).translate(0, 0, (SHEET.astern - SHEET.ahead) / 2);
  const sheet = new THREE.Mesh(flat, make(SHEET_VERTEX, SHEET_FRAGMENT, own, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  sheet.name = 'diver water';
  sheet.renderOrder = -3.6; // on the sea (-4), under the war, the clouds and the smoke
  sheet.frustumCulled = false;
  const poured = { uPour: { value: 0 } }, pour = new THREE.Mesh(skinOf(FLANKS), make(POUR_VERTEX, POUR_FRAGMENT, poured, { side: THREE.DoubleSide }));
  pour.visible = false;
  object.add(pour);
  group.add(sheet);

  const shape = new THREE.BufferGeometry(); // the patch and the column in one
  const quad = (y0) => [-1, y0, 0, 1, y0, 0, 1, 1, 0, -1, 1, 0];
  shape.setAttribute('position', new THREE.Float32BufferAttribute([...quad(-1), ...quad(0)], 3));
  shape.setAttribute('stands', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1));
  shape.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const columns = Array.from({ length: SPOUTS }, (_, i) => {
    const u = { uSize: { value: new THREE.Vector2() }, uTall: { value: 0 }, uSwell: { value: 0 }, uFall: { value: 0 }, uSeed: { value: i * 0.37 } };
    const mesh = new THREE.Mesh(shape, make(SPOUT_VERTEX, SPOUT_FRAGMENT, u, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = -1.5;
    group.add(mesh);
    return { mesh, u, of: null, t: 0 };
  });
  const sea = { depth: 0, broke: 0, bend: 0, up: 0, masts: 0, boil: 0, ring: 0, oil: 0, blast: 0, pour: 0 };
  return {
    sea, sheet, columns,
    time(t) { shared.uTime.value = t % 1000; },
    lay(at, yaw) {
      for (const name in dials) own[dials[name]].value = sea[name];
      poured.uPour.value = sea.pour;
      pour.visible = sea.pour > 0.01;
      sheet.position.set(at.x, level + LIES, at.z);
      sheet.rotation.y = yaw;
    },
    spouts(list, { reach, tall, warn, lasts }, dt) {
      for (let i = 0; i < list.length; i++) {
        let mine = null;
        for (const c of columns) if (c.of === list[i]) mine = c;
        if (!mine) for (const c of columns) if (!mine && !c.mesh.visible) mine = c;
        if (!mine) continue;
        mine.of = list[i];
        mine.mesh.visible = true;
        mine.mesh.position.set(list[i].x, level + LIES + 0.2, list[i].z);
      }
      for (const c of columns) {
        if (!c.mesh.visible) continue;
        c.t = c.of && list.includes(c.of) ? c.of.t : (c.of = null, c.t - dt);
        if (!c.of && (c.t > 0 || c.t < -lasts - FALLS)) { c.mesh.visible = false; continue; } // called off before it was up, or down again
        const since = -c.t, fall = Math.min(1, Math.max(0, since - lasts) / FALLS);
        c.u.uSize.value.set(reach * 1.75, reach * PATCH);
        c.u.uTall.value = since > 0 ? tall * 1.12 * Math.min(1, since / 0.18) * (1 + 0.05 * Math.min(1, since)) * (1 - 0.45 * fall * fall) : 0;
        c.u.uSwell.value = since > 0 ? 1.01 : 1 - c.t / warn;
        c.u.uFall.value = fall;
      }
    },
    dispose() {
      for (const m of [sheet, pour, ...columns.map((c) => c.mesh)]) { m.removeFromParent(); m.material.dispose(); m.geometry.dispose(); }
    },
  };
}
