// The shield domes and the power lines that feed them (the ground sites design, §2 and §4): a city's districts' and a
// shield network's. Each dome is a translucent shell, brightest at its rim, with a bright socket where each of its
// sources' lines meets it; a line is a glowing conduit along the ground from its source (a generator, a relay) to the
// socket, over the roof and down for a relay on a roof, energy pulses running down it toward the dome, and the source
// wears the dome's colour, its core pulsing as each pulse leaves it. A dome with several sources dims a step for each
// one lost, its line going dark, and falls with the last. The player's fire stopping at a dome sends a ripple
// across it from where it hit and a pulse back along each live line to its source, pointing the way; a shot on a
// source makes its line flicker and its dome shimmer. Heavy fire brightens a dome as its strain builds, then breaks
// it: it flares and is gone, its line running fast and its energy gathering at the socket while it is down, until it
// flickers back over its charge and stands again. When its generator dies the line goes dark from the generator out to
// the dome, then the dome flares and shrinks away.
//
// Every line is one merged ribbon (one draw call), built once; its pulses, flicker, back pulse and dark front are
// drawn in its shader from per-line uniforms written in place each frame, so a frame allocates nothing.
import * as THREE from 'three';
import { LINE_DRAIN, chargeOf } from '../sim/domes.js';
import { radialFog } from './fog.js';

export const DOME_COLOR = 0x5fd0ff;     // a dome, its line and its generator's core
const COLOR = new THREE.Color(DOME_COLOR);
const TRENCH = new THREE.Color(0x141c24); // the conduit's casing, dark
const ACCENT = 0x2f86ad;                 // a domed generator's coils, in a deeper shade of the dome's colour
export const MAX_RIPPLES = 8;   // live ripples per dome; a new one takes the oldest's place
export const RIPPLE_LIFE = 0.9; // seconds a ripple runs…
const RIPPLE_SPEED = 70;        // …spreading this fast…
const RIPPLE_WIDTH = 6;         // …this wide
export const COLLAPSE = 1.5;    // seconds a falling dome takes to go
export const SHATTER = 0.5;     // seconds a broken dome takes to go
export const MAX_LINES = 16;    // lines drawn: a city's five domes' generators and a network's relays
export const MAX_SOCKETS = 3;   // sockets drawn on a dome (sim/domes.js: a dome has at most MAX_RELAYS sources)
const LOST_DIM = 0.55;          // a dome with sources lost glows down to 1 − this of itself, a step each
export const FLOW_SPEED = 60;   // a line's pulses run this fast toward the dome…
export const FLOW_SPACING = 24; // …this far apart
const BROKEN_FLOW = 2.2;        // …this many times as fast while its dome is down, recharging it
export const BACK_SPEED = 170;  // a pulse sent back along the line by a hit on the dome runs this fast
const LINE_WIDTH = 2.8;         // the conduit's half-width
const LINE_STEP = 3;            // its samples of the ground, this far apart
const LINE_LIFT = 0.5;          // over the ground
const SOCKET_SIZE = 10;         // the socket's glow on the dome, this wide
const SOCKET_RISE = 4;          // its centre this far over the ground where the line meets the dome
const FLICKER_FADE = 3;         // a shot generator's flicker dies away this fast (per second, from 1)
const SHIMMER_FADE = 2.5;       // …and its dome's shimmer
const FLASH_FADE = 2;           // a dome standing again flashes, fading this fast
const STRAIN_GLOW = 1.2;        // a dome brightens by this share of its strain toward breaking

/** A falling dome at `t` seconds since its line went dark: its brightness and its scale; null once it is gone. */
export function collapse(t) {
  if (t >= COLLAPSE) return null;
  const k = t / COLLAPSE;
  return { glow: 1 + 3 * Math.exp(-k * 6), scale: 1 - k * k };
}

/** A dome breaking at `t` seconds since heavy fire broke it: a flare fading out as it swells a little; null once gone. */
export function shatter(t) {
  if (t >= SHATTER) return null;
  const k = t / SHATTER;
  return { glow: (1 + 3 * Math.exp(-k * 5)) * (1 - k) * (1 - k), scale: 1 + 0.06 * k };
}

/** Add a ripple at `pos` to `ripples` (`[{ pos, age }]`), replacing the oldest at MAX_RIPPLES. */
export function addRipple(ripples, pos) {
  if (ripples.length < MAX_RIPPLES) ripples.push({ pos: pos.clone(), age: 0 });
  else {
    const oldest = ripples.reduce((a, b) => (b.age > a.age ? b : a));
    oldest.pos.copy(pos);
    oldest.age = 0;
  }
}

const fract = (x) => x - Math.floor(x);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/**
 * A line's pulse at `along` (its distance from the generator) on its `clock` (seconds of flow): 0 between pulses, up
 * to 1 on one. The shader draws the same, so the generator (at 0) and the socket (at the line's length) beat with it.
 */
export function flowPulse(along, clock) {
  const phase = fract((along - clock * FLOW_SPEED) / FLOW_SPACING);
  return smooth(0.7, 0.92, phase) * (1 - smooth(0.92, 1, phase));
}

/**
 * How far out from its source a line of `length` is dark (`source` one of a dome's sources): none (NOT_DARK, clear of
 * the shader's soft edge) while it stands, then out to the dome over LINE_DRAIN.
 */
const NOT_DARK = -10;
export const darkTo = (source, length) => (source.lost ? length * (1 - source.fall / LINE_DRAIN) + (source.fall > 0 ? 0 : 4) : NOT_DARK);

/** Where a pulse sent back from the socket of a line of `length` is, `age` seconds on: its distance along, −1 once home. */
export const backAt = (age, length) => {
  const at = length - age * BACK_SPEED;
  return at < 0 ? -1 : at;
};

/** Whether a broken dome `charge` through its charge (see sim/domes.js chargeOf) shows at `time`: it flickers on more as it fills. */
export const chargeShows = (charge, time) => charge > 0 && fract(time * (5 + 9 * charge)) < 0.12 + 0.78 * charge;

/**
 * The lines of `sim`'s domes, one for each source (up to MAX_LINES) from where it stands (`source.from`) to its socket,
 * where the line meets the dome's edge toward it: along the ground, or for a source on a roof (`source.roof`, `{ top,
 * edge }`) over the roof to its edge, down its side and on along the ground. `[{ dome, source, slot, socket, length,
 * positions, lines }]`, `slot` its socket's on its dome, `positions` its ribbon's vertices (two per sample, either side
 * of its middle) and `lines` its per-vertex (along, side, index).
 */
export function planLines(sim) {
  const out = [];
  for (const dome of sim.domes) {
    dome.sources.slice(0, MAX_SOCKETS).forEach((source, slot) => {
      if (source.from && out.length < MAX_LINES) out.push(planLine(sim, dome, source, slot, out.length));
    });
  }
  return out;
}

function planLine(sim, dome, source, slot, index) {
  const c = dome.center, from = source.from, roof = source.roof;
  const ground = roof ? roof.edge : from; // where the line comes down to the ground
  const dir = new THREE.Vector3(c.x - ground.x, 0, c.z - ground.z);
  const run = Math.max(0, dir.length() - dome.radius);
  dir.normalize();
  const socket = new THREE.Vector3(c.x - dir.x * dome.radius, 0, c.z - dir.z * dome.radius);
  socket.y = sim.terrain.surfaceAt(socket.x, socket.z) + SOCKET_RISE;
  const positions = [], lines = [];
  let along = 0, last = null;
  const put = (x, y, z) => {
    if (last) along += Math.hypot(x - last[0], z - last[2]) || Math.abs(y - last[1]); // across the ground, or down the roof's side
    last = [x, y, z];
    for (const side of [-1, 1]) {
      positions.push(x - dir.z * LINE_WIDTH * side, y, z + dir.x * LINE_WIDTH * side);
      lines.push(along, side, index);
    }
  };
  if (roof) { // over the roof to its edge, then down its side
    const top = roof.top + LINE_LIFT, over = Math.hypot(roof.edge.x - from.x, roof.edge.z - from.z);
    const n = Math.max(1, Math.ceil(over / LINE_STEP));
    for (let i = 0; i <= n; i++) put(from.x + ((roof.edge.x - from.x) * i) / n, top, from.z + ((roof.edge.z - from.z) * i) / n);
  }
  const n = Math.max(1, Math.ceil(run / LINE_STEP));
  for (let i = 0; i <= n; i++) {
    const x = ground.x + dir.x * ((run * i) / n), z = ground.z + dir.z * ((run * i) / n);
    put(x, sim.terrain.surfaceAt(x, z) + LINE_LIFT, z);
  }
  return { dome, source, slot, socket, length: along, positions, lines };
}

const lineVertex = /* glsl */ `
  attribute vec3 aLine;
  varying vec3 vLine;
  #include <fog_pars_vertex>
  void main() {
    vLine = aLine;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const lineFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uTrench;
  uniform vec4 uFlow[${MAX_LINES}]; // x: its clock (s of flow); y: dark out to (along); z: a back pulse at (along, < 0 none); w: flicker
  uniform vec4 uLook[${MAX_LINES}]; // x: brightness; y: charge gathering at the socket; z: its length
  varying vec3 vLine;
  #include <fog_pars_fragment>
  void main() {
    int k = int(vLine.z + 0.5);
    vec4 f = uFlow[k];
    vec4 l = uLook[k];
    float along = vLine.x;
    float core = exp(-vLine.y * vLine.y * 3.0);
    float phase = fract((along - f.x * ${FLOW_SPEED.toFixed(1)}) / ${FLOW_SPACING.toFixed(1)});
    float pulse = smoothstep(0.7, 0.92, phase) * (1.0 - smoothstep(0.92, 1.0, phase));
    float glow = (0.35 + 1.8 * pulse) * l.x;
    if (f.z >= 0.0) { float b = (along - f.z) / 5.0; glow += 3.0 * exp(-b * b); }
    glow += l.y * 2.5 * exp(-max(0.0, l.z - along) / 6.0);
    glow *= 1.0 - f.w * 0.85 * step(0.5, fract(f.x * 23.0 + along * 0.05));
    glow *= smoothstep(f.y, f.y + 3.0, along);
    gl_FragColor = vec4(uTrench * (0.6 + 0.4 * core) + uColor * glow * core, 1.0);
    #include <fog_fragment>
  }
`;

const domeVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const domeFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uGlow;
  uniform float uTime;
  uniform float uStrain;  // 0–1 toward breaking
  uniform float uShimmer; // a shot on its generator, fading
  uniform vec4 uSockets[${MAX_SOCKETS}]; // xyz: where each source's line meets it; w: its brightness (0: none)
  uniform vec4 uRipples[${MAX_RIPPLES}]; // xyz: where it hit; w: its age (over ${RIPPLE_LIFE.toFixed(2)} is none)
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec3 view = normalize(cameraPosition - vWorld);
    float edge = 1.0 - clamp(abs(dot(normalize(vNormal), view)), 0.0, 1.0); // clamped: see tests/shadernan.test.js
    float rim = edge * edge * edge;
    float bands = 0.5 + 0.5 * sin(vWorld.y * 0.35 - uTime * (1.6 + 6.0 * uStrain)); // a slow shimmer climbing the shell, quickening under strain
    float a = 0.04 + 0.5 * rim + (0.03 + 0.12 * uStrain) * bands;
    a += uShimmer * 0.22 * (0.5 + 0.5 * sin(vWorld.y * 1.3 + vWorld.x * 0.4 + uTime * 25.0));
    for (int i = 0; i < ${MAX_SOCKETS}; i++) {
      float s = distance(vWorld, uSockets[i].xyz) / ${SOCKET_SIZE.toFixed(1)};
      a += uSockets[i].w * exp(-s * s);
    }
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 r = uRipples[i];
      if (r.w >= ${RIPPLE_LIFE.toFixed(2)}) continue;
      float ring = (distance(vWorld, r.xyz) - r.w * ${RIPPLE_SPEED.toFixed(1)}) / ${RIPPLE_WIDTH.toFixed(1)};
      a += 0.9 * exp(-ring * ring) * (1.0 - r.w / ${RIPPLE_LIFE.toFixed(2)});
    }
    gl_FragColor = vec4(uColor * a * uGlow, 1.0);
  }
`;

export const DOME_ORDER = 2;

/**
 * The domes of `sim` and their lines, drawn in `root`; `meshOf(ship)` is a ship's mesh (or null), for the sources'
 * glow. `hit(ev)` for a `domeHit`, `broke(ev)` a `domeBreak`, `back(ev)` a `domeBack`, `down(ev)` a `domeDown`,
 * `struck(ev)` any `hit` (one on a dome's source flickers its line), `palette(ship)` a source's palette in its dome's
 * colour (its own for any other ship), `update(dt, time)` each frame, `dispose()` to free them.
 */
export function createDomes(sim, root, meshOf = () => null) {
  const geometry = new THREE.SphereGeometry(1, 64, 32); // whole, as the sim's dome is: the ground hides what is under it
  const plans = planLines(sim);
  // Each line's state: its flow's clock, a shot's flicker, a pulse sent home and its arrival's flash.
  const lineState = plans.map((plan, i) => ({ plan, i, ship: sim.enemies.find((e) => e.id === plan.source.id) ?? null, clock: 0, flicker: 0, back: null, home: 0 }));
  const group = new THREE.Group(); // the shells', which a cloud of smoke in front of one puts under itself (see smoke.js)
  group.name = 'domes';
  root.add(group);
  const shells = sim.domes.map((dome) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: domeVertex, fragmentShader: domeFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, toneMapped: false,
      uniforms: {
        uColor: { value: COLOR }, uGlow: { value: 1 }, uTime: { value: 0 }, uStrain: { value: 0 }, uShimmer: { value: 0 },
        uSockets: { value: Array.from({ length: MAX_SOCKETS }, () => new THREE.Vector4(0, -1e4, 0, 0)) },
        uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 0, RIPPLE_LIFE)) },
      },
    });
    const lines = lineState.filter((l) => l.plan.dome === dome);
    for (const l of lines) material.uniforms.uSockets.value[l.plan.slot].set(l.plan.socket.x, l.plan.socket.y, l.plan.socket.z, 0);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(dome.center);
    mesh.scale.setScalar(dome.radius);
    mesh.renderOrder = DOME_ORDER; // over the ground's own transparents
    mesh.visible = dome.up; // a view built after it fell
    group.add(mesh);
    return { dome, mesh, lines, ripples: [], fall: null, shatter: null, flash: 0, shimmer: 0 };
  });
  const shellAt = (center) => shells.find((s) => s.dome.center.distanceTo(center) < 1e-6);
  const bySource = new Map(); // a source's id: its line and its dome's shell
  for (const s of shells) for (const l of s.lines) bySource.set(l.plan.source.id, { shell: s, line: l });

  // Every line in one ribbon, its pulses and states in its shader.
  const lineGeometry = new THREE.BufferGeometry();
  const positions = plans.flatMap((p) => p.positions), lines = plans.flatMap((p) => p.lines), index = [];
  let base = 0;
  for (const p of plans) {
    const n = p.positions.length / 6 - 1;
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    base += p.positions.length / 3;
  }
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  lineGeometry.setAttribute('aLine', new THREE.Float32BufferAttribute(lines, 3));
  lineGeometry.setIndex(index);
  const flow = Array.from({ length: MAX_LINES }, () => new THREE.Vector4(0, -1, -1, 0));
  const look = Array.from({ length: MAX_LINES }, () => new THREE.Vector4(1, 0, 0, 0));
  const lineMaterial = radialFog(new THREE.ShaderMaterial({
    vertexShader: lineVertex, fragmentShader: lineFragment, fog: true, toneMapped: false, side: THREE.DoubleSide, // down a roof's side, seen from either
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, // over the street it lies on
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uColor: { value: COLOR }, uTrench: { value: TRENCH }, uFlow: { value: flow }, uLook: { value: look } },
  }));
  const lineMesh = new THREE.Mesh(lineGeometry, lineMaterial);
  lineMesh.name = 'domeLines';
  lineMesh.frustumCulled = false; // spread over the surface: its bounds would hold nearly everything anyway
  root.add(lineMesh);

  /** One line and its source this frame, its dome `dome`. */
  function drawLine(l, dome, dt) {
    const { plan, i } = l, source = plan.source;
    const broken = !dome.up && !dome.lost, charge = chargeOf(dome);
    l.clock += dt * (broken ? BROKEN_FLOW : 1);
    l.flicker = Math.max(0, l.flicker - dt * FLICKER_FADE);
    l.home = Math.max(0, l.home - dt * 4);
    let back = -1;
    if (l.back !== null) {
      l.back += dt;
      back = backAt(l.back, plan.length);
      if (back < 0) { l.back = null; l.home = 1; } // home: the source flashes
    }
    flow[i].set(l.clock, darkTo(source, plan.length), back, l.flicker);
    look[i].set(source.lost ? 0.6 : broken ? 1.3 : 1, broken && !source.lost ? charge : 0, plan.length, 0);
    const socket = source.lost ? 0 : 0.5 + 1.2 * flowPulse(plan.length, l.clock) + 1.5 * charge;
    l.shellSockets[plan.slot].w = socket;
    const mesh = l.ship?.alive ? meshOf(l.ship) : null;
    if (!mesh) return;
    const beat = flowPulse(0, l.clock), flick = l.flicker > 0 && Math.sin(l.clock * 140) > 0 ? 1 - 0.7 * l.flicker : 1;
    mesh.userData.setGlow(((broken ? 0.4 : 0.12) + 0.6 * beat + 1.2 * l.home) * flick);
  }
  for (const s of shells) for (const l of s.lines) l.shellSockets = s.mesh.material.uniforms.uSockets.value;

  return {
    palette(ship) {
      return bySource.has(ship.id) ? { ...ship.palette, glow: DOME_COLOR, accent: ACCENT } : ship.palette;
    },
    hit(ev) {
      const s = shellAt(ev.center);
      if (!s || s.fall !== null) return;
      addRipple(s.ripples, ev.pos);
      for (const l of s.lines) if (!l.plan.source.lost && l.back === null) l.back = 0; // one pulse home a line at a time: under steady fire, a train of them
    },
    struck(ev) {
      const at = bySource.get(ev.targetId);
      if (!at || at.line.plan.source.lost) return;
      at.line.flicker = 1;
      at.shell.shimmer = 1;
    },
    broke(ev) {
      const s = shellAt(ev.center);
      if (!s || s.fall !== null) return;
      s.shatter = 0;
      s.ripples.length = 0; // gone with it, not left to finish as it comes back
    },
    back(ev) {
      const s = shellAt(ev.center);
      if (s) s.flash = 1;
    },
    down(ev) {
      const s = shellAt(ev.center);
      if (s && s.fall === null && !ev.broken) s.fall = 0; // a broken one is already gone
    },
    update(dt, time) {
      for (const s of shells) {
        const { dome, mesh } = s, u = mesh.material.uniforms;
        for (const l of s.lines) drawLine(l, dome, dt);
        s.shimmer = Math.max(0, s.shimmer - dt * SHIMMER_FADE);
        s.flash = Math.max(0, s.flash - dt * FLASH_FADE);
        let glow = 1, scale = 1, shown = true;
        if (s.fall !== null) {
          s.fall += dt;
          const c = collapse(s.fall);
          if (c) { glow = c.glow; scale = c.scale; } else shown = false;
        } else if (s.shatter !== null) {
          s.shatter += dt;
          const c = shatter(s.shatter);
          if (c) { glow = c.glow; scale = c.scale; } else { s.shatter = null; shown = false; }
        } else if (dome.up) glow = (1 + (dome.lost ? 0 : STRAIN_GLOW * (dome.strain / dome.breakAt)) + 1.5 * s.flash) * dimOf(dome); // a draining one strains no more
        else if (!dome.lost) {
          const charge = chargeOf(dome);
          shown = chargeShows(charge, time);
          glow = (0.5 + 0.7 * charge) * dimOf(dome);
        } else shown = false;
        mesh.visible = shown;
        if (!shown) continue;
        u.uTime.value = time;
        u.uGlow.value = glow;
        u.uStrain.value = dome.up && !dome.lost ? dome.strain / dome.breakAt : 0;
        u.uShimmer.value = s.shimmer;
        mesh.scale.setScalar(dome.radius * scale);
        for (const r of s.ripples) r.age += dt;
        const slots = u.uRipples.value;
        for (let k = 0; k < slots.length; k++) {
          const r = s.ripples[k];
          if (r) slots[k].set(r.pos.x, r.pos.y, r.pos.z, r.age);
          else slots[k].w = RIPPLE_LIFE;
        }
      }
    },
    dispose() {
      for (const s of shells) {
        group.remove(s.mesh);
        s.mesh.material.dispose();
      }
      root.remove(group, lineMesh);
      lineGeometry.dispose();
      lineMaterial.dispose();
      geometry.dispose();
    },
  };
}

/** How bright `dome` glows for its sources lost: a step down for each of several, none for its last (it falls with it). */
function dimOf(dome) {
  let lost = 0;
  for (const s of dome.sources) if (s.lost) lost++;
  return lost === 0 || lost === dome.sources.length ? 1 : 1 - (LOST_DIM * lost) / (dome.sources.length - 1);
}
