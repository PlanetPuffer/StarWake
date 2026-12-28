// What the Starwake you fight hangs in the sky at the end of the road (sim/starwakebreath.js, sim/starwakestars.js): the red
// darts of its breath, still, their points turning in; and its constellation, whose stars say by their shape and movement
// what they will do: crosses that stand still, round ones that swell and sink in a ring as wide as their burst, three-pointed
// ones that spin. Their lines are drawn white and broken, then fire runs along them. All pale until they do their work.
// And you, again (sim/starwakeagain.js): a ship of violet light on your way behind you, that way violet as far as it has come. Its frost is starwakefrost.js's.
// Each is a draw only while there is something of it; nothing is filled in, and what is near your eye is thin.
import * as THREE from 'three';
import { AGAIN } from '../sim/starwakeagain.js';
import { BREATH } from '../sim/starwakebreath.js';
import { BURSTS, PLAIN, STARS } from '../sim/starwakestars.js';

import { createFrost } from './starwakefrost.js';
import { get, kitScale, specOf, use } from './kitbuild.js';
import { shipLight } from './starwakelights.js';

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide };
const DARTS = BREATH.shells.reduce((n, s) => n + s.count, 0);
const EMBER = new THREE.Color(1.25, 0.13, 0.04), CORE = new THREE.Color(1.5, 0.32, 0.11), FLIES = new THREE.Color(1.9, 0.34, 0.11);
/** A dart that hangs: red at its edges, hot along its heart; thin as it passes your eye. */
const dartMaterial = () => new THREE.ShaderMaterial({
  ...additive,
  vertexShader: `varying vec3 vN, vE, vC; varying float vNear;
void main() { vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vE = normalize(-p.xyz); vC = instanceColor; vNear = smoothstep(8.0, 48.0, -p.z); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 vN, vE, vC; varying float vNear;
void main() { float f = abs(dot(normalize(vN), normalize(vE))), g = f * f; gl_FragColor = vec4((vC * (0.14 + 0.8 * g) + vec3(1.0, 0.4, 0.2) * g * g * g * 0.28) * vNear, 1.0); }`,
});
const [CROSS, ROUND, POINTED, BURNT, POOL, HALO] = [1, 2, 3, 4, 5, 6];
const VIOLET = new THREE.Color(3.2, 1.5, 6.5), WAY = 40; // (WAY: how many stretches of your way are drawn violet)
const LOOKS = Object.freeze({ plain: CROSS, bursts: ROUND, charges: POINTED });
const CROSS_WIDE = 30, POINTED_WIDE = 16, FIRE = 0.55; // half as wide as each is drawn; how long a burst is seen (s)

/** Each on a square that faces you: `aAt` its middle and half its width, `aLook` its kind, how far its work is on (0 to 1), its age or turn, how bright. */
const starsMaterial = () => new THREE.ShaderMaterial({
  ...additive,
  vertexShader: `attribute vec4 aAt; attribute vec4 aLook; varying vec2 vP; varying vec4 vLook; varying float vNear;
void main() { vP = position.xy; vLook = aLook; vec4 p = viewMatrix * vec4(aAt.xyz, 1.0); vNear = 0.7 * smoothstep(3.0, 70.0, -p.z); p.xy += position.xy * (aLook.x > 2.5 && aLook.x < 3.5 ? min(aAt.w, -0.2 * p.z) : aLook.x > 3.5 && aLook.x < 4.5 ? min(aAt.w, -0.4 * p.z) : aAt.w); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec2 vP; varying vec4 vLook; varying float vNear;
float hump(float x, float w) { return 1.0 - smoothstep(0.0, w, abs(x)); }
void main() {
  float r = length(vP), k = 0.0, hot = vLook.y; vec3 pale = vec3(1.0, 0.93, 0.8), fire = vec3(1.0, 0.42, 0.12), c;
  if (r > 1.0) discard;
  if (vLook.x < 1.5) { // a cross, quite still
    vec2 a = abs(vP); k = 1.5 * exp(-r * 13.0) + (hump(a.x, 0.035) * (1.0 - a.y) + hump(a.y, 0.035) * (1.0 - a.x)) * 1.1 * (1.0 - r);
    c = mix(pale, fire, hot);
  } else if (vLook.x < 2.5) { // round, in the ring its burst will fill
    float beat = 0.5 + 0.5 * sin(vLook.z * 7.0), wide = mix(0.12 + 0.07 * beat, 0.42, hot);
    k = 1.3 * exp(-r * 16.0) + hump(r - wide, 0.035) * 1.2 + (1.0 - smoothstep(0.0, wide, r)) * 0.22 + hump(r - 0.97, 0.014) * (0.45 + 0.9 * hot);
    c = mix(pale, fire, 0.85 * hot);
  } else if (vLook.x < 3.5) { // three points, spinning
    float a = atan(vP.y, vP.x) + vLook.z, m = 6.2831853 / 3.0; a = abs(mod(a, m) - 0.5 * m);  // (three horns)
    k = 1.4 * exp(-r * 9.0) + (1.0 - smoothstep(0.1, 0.13 + 0.05 * (1.0 - r), r * sin(0.5 * m - a) * 1.6 + r * 0.1)) * 1.1 * (1.0 - r);
    c = mix(pale, fire, hot);
  } else if (vLook.x > 5.5) { // about your violet self
    k = 0.2 * exp(-r * r * 8.0); c = vec3(0.6, 0.25, 1.0);
  } else if (vLook.x > 4.5) { // the warmth about the ship: gold, with no edge
    k = 0.26 * exp(-r * r * 4.5) * (1.0 - r); c = vec3(1.0, 0.6, 0.2);
  } else { // burst: a ball of embers that opens and goes out
    float t = vLook.z, edge = 1.0 - exp(-7.0 * t), n = 0.5 + 0.5 * sin(vP.x * 9.0 + vLook.y * 40.0) * sin(vP.y * 11.0 + vLook.y * 23.0) + 0.3 * sin((vP.x + vP.y) * 23.0);
    k = (hump(r - edge * 0.9, 0.16) * 1.1 + 0.5 * (1.0 - smoothstep(0.2, edge, r)) * n) * (1.0 - t) * (1.0 - t); c = mix(vec3(1.0, 0.75, 0.45), fire, t);
  }
  gl_FragColor = vec4(c * k * vLook.w * vNear, 1.0);
}`,
});
/** A strip that faces you between two points: `aFrom` and `aTo` (and half its width), `aHow` how far it is drawn, how far the fire has run, how far it has died, its turn. */
const linesMaterial = (fire = [1, 0.36, 0.07], heart = [1, 0.66, 0.3]) => new THREE.ShaderMaterial({
  ...additive, uniforms: { time: { value: 0 }, fire: { value: fire }, heart: { value: heart } },
  vertexShader: `attribute vec3 aFrom; attribute vec4 aTo; attribute vec4 aHow; varying vec2 vP; varying vec4 vHow; varying float vLong; varying vec3 vEye;
void main() { vP = position.xy; vHow = aHow; vec3 along = aTo.xyz - aFrom; vLong = length(along); vec3 p = mix(aFrom, aTo.xyz, position.x), eye = cameraPosition - p; vEye = eye;
  p += normalize(cross(along, eye) + vec3(1e-5)) * position.y * min(aTo.w, 0.035 * length(eye)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float time; uniform vec3 fire, heart; varying vec2 vP; varying vec4 vHow; varying float vLong; varying vec3 vEye;
void main() {
  float vNear = smoothstep(6.0, 70.0, length(vEye)), x = vP.x * vLong, y = abs(vP.y), k; vec3 c;
  if (vP.x < vHow.y) { // the fire that ran along it
    float w = 0.55 + 0.2 * sin(x * 0.35 - time * 17.0 + vHow.w) + 0.15 * sin(x * 0.9 + time * 29.0), head = exp(-(vHow.y - vP.x) * vLong * 0.05) * step(vHow.y, 0.999);
    k = (exp(-y * y * 26.0) * 0.55 + 0.4 * (1.0 - smoothstep(0.0, w, y))) * (1.0 - vHow.z) + 0.5 * head * (1.0 - y); c = mix(fire, heart, exp(-y * y * 30.0));
  } else { // white and broken
    if (vP.x > vHow.x || fract(x / 9.0) > 0.55) discard;
    k = (1.0 - smoothstep(0.12, 0.4, y)) * 0.6 * (1.0 - vHow.z); c = vec3(1.0, 0.95, 0.86);
  }
  gl_FragColor = vec4(c * k * vNear, 1.0);
}`,
});

function strip(count, attributes, material, base) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(base, 3));
  geometry.setIndex(Array.from({ length: base.length / 6 - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3]).flat());
  const of = {};
  for (const [name, size] of Object.entries(attributes)) geometry.setAttribute(name, of[name] = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = mesh.visible = false;
  return { mesh, of, show(n) { mesh.visible = n > 0; geometry.instanceCount = n; if (n > 0) for (const a of Object.values(of)) a.needsUpdate = true; } };
}

/** Drawn in `group` for the duel in `sim`: `burst(pos)` one of its stars goes off there; `update(dt, you)` each frame, `you` where your ship is drawn; `dispose()`. */
export function createStarwakeRoad(sim, group) {
  const { road } = sim.starwake, m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), d = new THREE.Vector3(), one = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), off = new THREE.Vector3();
  const shape = new THREE.LatheGeometry([[0, -3.4], [0.75, -2.5], [1.05, -1.2], [0.8, 1.2], [0, 7.5]].map(([x, y]) => new THREE.Vector2(x, y)), 10).rotateX(Math.PI / 2); // (its point the way it will fly)
  const darts = new THREE.InstancedMesh(shape, dartMaterial(), DARTS), tint = new THREE.Color();
  darts.setColorAt(0, tint);
  darts.frustumCulled = darts.visible = false;
  const cuts = 24, along = Array.from({ length: cuts + 1 }, (_, i) => [i / cuts, -1, 0, i / cuts, 1, 0]).flat(); // (cut, so that it thins as it passes your eye)
  const FIRES = 10, stars = strip(STARS.count + FIRES + 2, { aAt: 4, aLook: 4 }, starsMaterial(), [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]);
  const lines = strip(STARS.count, { aFrom: 3, aTo: 4, aHow: 4 }, linesMaterial(), along);
  const way = strip(WAY, { aFrom: 3, aTo: 4, aHow: 4 }, linesMaterial([0.5, 0.16, 1], [0.85, 0.65, 1]), along.filter((_, i) => i < 6 || i >= along.length - 6));
  const built = get(specOf(road.plan), false), scale = new THREE.Vector3().setScalar(kitScale(road.plan)), light = new THREE.InstancedMesh(built.geometry, shipLight(), 1);
  use(built);
  light.setColorAt(0, tint);
  light.frustumCulled = light.visible = false;
  const frost = createFrost(road.warm, group);
  group.add(darts, stars.mesh, lines.mesh, way.mesh, light);
  const fires = Array.from({ length: FIRES }, () => ({ at: new THREE.Vector3(), wide: 0, age: 1, turn: 0 }));
  let lit = 0, time = 0;

  let flown = 0, hung = 0;
  /** One let go, long and hot, along its way. */
  const flying = (b) => {
    if (b.kind !== 'dart' || hung + flown >= DARTS) return;
    q.setFromUnitVectors(Z, d.copy(b.vel).normalize());
    darts.setMatrixAt(hung + flown, m.compose(b.pos, q, one.set(0.5, 0.5, 1.7)));
    darts.setColorAt(hung + flown++, FLIES);
  };
  function showDarts(you) {
    let n = 0;
    flown = 0;
    if (road.breath.busy) for (const h of road.breath.shells) {
      if (h.over) continue;
      if (h.loose) off.set(0, 0, 0);
      else off.copy(you).sub(sim.player.flight.position); // it hangs about your ship as that is drawn
      for (let k = 0; k < h.laid; k++) {
        if (h.gone[k]) continue;
        p.fromArray(h.at, 3 * k);
        d.copy(p).sub(h.heart).normalize(); // outward as they hang, inward as they turn
        q.setFromUnitVectors(Z, d);
        if (h.turned > 0) { one.set(-d.y, d.x, 0.01).normalize(); q.premultiply(spin.setFromAxisAngle(one, Math.PI * h.turned)); }
        m.compose(p.add(off), q, one.setScalar(1 + 0.35 * h.turned));
        darts.setMatrixAt(n, m);
        darts.setColorAt(n++, tint.copy(EMBER).lerp(CORE, 0.6 * h.turned).multiplyScalar(0.75 + 0.2 * Math.sin(time * 5 + k * 1.7) + 0.3 * h.turned));
      }
    }
    hung = n;
    sim.projectiles.forEachActive(flying);
    n += flown;
    darts.count = n;
    darts.visible = n > 0;
    if (n > 0) darts.instanceMatrix.needsUpdate = darts.instanceColor.needsUpdate = true;
  }
  const spin = new THREE.Quaternion();
  /** You in violet light, on your way behind you, and as much of that way violet as it has come up. */
  function showAgain() {
    const g = road.again;
    light.visible = g.busy && g.on > 0;
    if (light.visible) {
      light.setMatrixAt(0, m.compose(g.position, g.quaternion, scale));
      light.setColorAt(0, tint.copy(VIOLET).multiplyScalar(g.on * (g.mode === 'commits' ? 1.7 : g.mode === 'gathers' ? 0.6 + 1.6 * g.on : 1)));
      light.instanceMatrix.needsUpdate = light.instanceColor.needsUpdate = true;
    }
    if (g.mode !== 'leaves' && g.mode !== 'hunts' && g.mode !== 'commits') { way.show(0); return; }
    const { aFrom, aTo, aHow } = way.of, you = sim.player.flight, far = g.mode === 'leaves' ? 0 : AGAIN.behind[g.chase] * 1.05, near = g.mode === 'leaves' ? 0 : g.gap, to = g.mode === 'leaves' ? g.gap : far;
    if (g.mode === 'commits') { d.copy(g.position).sub(p.copy(g.velocity).multiplyScalar(0.35)); aFrom.setXYZ(0, g.position.x, g.position.y, g.position.z); aTo.setXYZW(0, d.x, d.y, d.z, 3.2); aHow.setXYZW(0, 1, 1, 0.3, 0); way.show(1); return; }
    g.behind(near, you, p);
    for (let k = 0; k < WAY; k++) {
      g.behind(near + ((to - near) * (k + 1)) / WAY, you, d);
      aFrom.setXYZ(k, p.x, p.y, p.z);
      aTo.setXYZW(k, d.x, d.y, d.z, 2.6);
      aHow.setXYZW(k, 1, 1, 0.25 + (0.7 * k) / WAY, 0);
      p.copy(d);
    }
    way.mesh.material.uniforms.time.value = time;
    way.show(WAY);
  }
  function showStars(dt, you, its) {
    const s = road.stars, { aAt, aLook } = stars.of;
    let n = 0;
    if (s.busy) for (let k = 0; k < s.stars.length; k++) {
      const star = s.stars[k];
      if (!star.cast) break;
      const look = LOOKS[s.kind], due = s.t - s.works(k), flying = look === POINTED && star.done && star.shell?.active && star.shell.serial === star.serial;
      if (star.done && !flying && look !== CROSS) continue;
      p.copy(flying ? star.shell.pos : star.at);
      if (star.on < 1) p.lerp(star.from, (1 - star.on) ** 2);
      const flash = 1 + 1.2 * Math.max(0, 1 - Math.abs(s.t - k * STARS.each - STARS.flies) / 0.25); // it is set there with a flash
      let hot = 0, wide = CROSS_WIDE, turn = s.t - k * STARS.each, bright = 1;
      if (look === CROSS) { hot = Math.min(1, Math.max(0, due / 0.2)); bright = Math.max(0, 1 - Math.max(0, due - PLAIN.burns) / 0.6); }
      if (look === ROUND) { hot = Math.min(1, Math.max(0, 1 + due / BURSTS.swells)); wide = BURSTS.wide / 0.97; }
      if (look === POINTED) { // it spins ever faster, and strains at its place
        hot = flying ? 1 : 0;
        const strains = Math.min(1, Math.max(0, 1 + due / 0.7));
        turn = turn * 2 + 3.2 * turn * turn;
        wide = POINTED_WIDE * (1 + 0.3 * strains + (flying ? 0.35 : 0));
        if (!flying) { p.x += 1.4 * strains * Math.sin(time * 60 + k); p.y += 1.4 * strains * Math.cos(time * 53 + k); }
      }
      aAt.setXYZW(n, p.x, p.y, p.z, wide);
      aLook.setXYZW(n++, look, hot, turn, bright * flash);
    }
    if (road.warm.on) { aAt.setXYZW(n, its.x, its.y, its.z, 190); aLook.setXYZW(n++, POOL, 0, 0, road.warm.shows * Math.min(1, Math.max(0.35, (its.distanceTo(you) - 30) / 200))); } // seen from afar; faint once you are in it, for you look through it at the ship
    if (road.again.busy && road.again.on > 0) { const g = road.again; aAt.setXYZW(n, g.position.x, g.position.y, g.position.z, g.mode === 'commits' ? 19 : 14); aLook.setXYZW(n++, HALO, 0, 0, g.on * (g.mode === 'commits' ? 1.5 : 1)); }
    for (const fire of fires) {
      if (fire.age >= 1) continue;
      fire.age += dt / FIRE;
      if (fire.age >= 1) continue;
      aAt.setXYZW(n, fire.at.x, fire.at.y, fire.at.z, fire.wide);
      aLook.setXYZW(n++, BURNT, fire.turn, fire.age, 1.3);
    }
    stars.show(n);
  }
  function showLines() {
    const s = road.stars, { aFrom, aTo, aHow } = lines.of;
    let n = 0;
    if (s.busy) for (let k = 0; k < s.stars.length; k++) {
      const star = s.stars[k], how = s.line(k), next = s.stars[(k + 1) % s.stars.length];
      if (s.kind === 'charges' && star.done && star.shell?.active && star.shell.serial === star.serial) { // the fire it trails as it comes
        p.copy(star.shell.vel).multiplyScalar(-0.22).add(star.shell.pos);
        aFrom.setXYZ(n, star.shell.pos.x, star.shell.pos.y, star.shell.pos.z);
        aTo.setXYZW(n, p.x, p.y, p.z, 5);
        aHow.setXYZW(n++, 1, 1, 0.25, k);
      } else if (how > 0 && how < 3) {
        aFrom.setXYZ(n, star.at.x, star.at.y, star.at.z);
        aTo.setXYZW(n, next.at.x, next.at.y, next.at.z, s.kind === 'plain' && how > 1 ? PLAIN.wide * 1.7 : 1.8);
        aHow.setXYZW(n++, Math.min(1, how), Math.min(1, Math.max(0, how - 1)), Math.max(0, how - 2), k * 2.1);
      }
    }
    lines.mesh.material.uniforms.time.value = time;
    lines.show(n);
  }
  return {
    darts, stars: stars.mesh, lines: lines.mesh, light, frost: frost.points,
    burst(pos, wide) { const fire = fires[lit++ % FIRES]; fire.at.copy(pos); Object.assign(fire, { wide: wide * 1.1, age: 0, turn: (lit * 0.37) % 1 }); },
    /** …`its` where the Starwake is drawn, `high` the picture's height. */
    update(dt, you, its, high) {
      time += dt;
      showDarts(you);
      showStars(dt, you, its);
      showAgain();
      frost.update(its, dt, high);
      showLines();
    },
    dispose() {
      group.remove(darts, stars.mesh, lines.mesh, way.mesh, light);
      light.material.dispose();
      light.dispose();
      use(built, -1);
      frost.dispose();
      shape.dispose();
      darts.material.dispose();
      darts.dispose();
      for (const { mesh } of [stars, lines, way]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    },
  };
}
