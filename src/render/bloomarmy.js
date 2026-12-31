// The Bloom's landing on your base (sim/basepods.js, sim/packs.js) as it is seen: the pods with their line of fire, the earth
// they throw up and their jaws falling open; the soldiers that hang over the ground, top and ring apart; and how each is
// lost. All of one body are one draw (gen/shipkit/bloomarmy.js), each with its own light (shellcoat.js `herd`). It all stands in the view from the first.
import * as THREE from 'three';
import { ARMY, ARMY_SHELL, POD_JAWS, POD_LONG, jawAt } from '../gen/shipkit/bloomarmy.js';
import { BULWARK } from '../gen/shipkit/bulwark.js';
import { DIGGER } from '../gen/shipkit/digger.js';
import { createKit } from '../gen/shipkit/kit.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { BLOOM_PAINT } from '../gen/palettes.js';
import { SEATS } from '../gen/warships/crescent.js';
import { POD_FALL, POD_UNDER } from '../sim/basepods.js';
import { POD_TIME } from '../sim/podtime.js';
import { LET_GO, POD_BIG, POD_LIES } from '../sim/spacepods.js';
import { POD_REACH } from '../gen/shipplan.js';
import { OVERHEAD } from '../sim/crescentabove.js';
import { shipGap, shipMeets } from './podclear.js';
import { MOST as BULWARKS, createBulwarkView } from './bulwarks.js';
import { MOST as DIGGERS, createDiggerView } from './diggers.js';
import { LAYS, MOST as GUARDS, createSkyguardView } from './skyguards.js';
import { SKYGUARD, SKYGUARD_FAR } from '../gen/shipkit/skyguard.js';
import { shellShares } from './groundlook.js';
import { shipMaterial } from './kitship.js';
import { createUnderlight } from './underlight.js';
import { shellMaterial, shellPaints } from './shellcoat.js';
import { onGround } from './sites.js';
import { throughAir } from './base/farair.js';
import { LAMPS } from './base/skin.js';

/** s from its seat that a pod is drawn with its ship, seen from the ground (crescentabove.js), growing as small as it is on its way: till the ground's haze takes about as much of it as the air does there. */
export const WITH_SHIP = 9;
const CLEAR = 2, LIGHTS = 0.5; // a pod off a seat: so many of its own lengths clear of the whole ship before its line of fire lights, and s it takes to
/** The nearest `whole` soldiers within `near` of the eye are drawn whole, the rest in a few faces; one that is stays so till it is `keeps` as far. */
export const SEEN = Object.freeze({ whole: 12, near: 160, keeps: 1.15 });
const MOST = 72, PODS = 18;     // bodies drawn at once, the dead among them; pods, their shells among them, as many as any attack has
const LIES = 14, SINKS = 5;     // s a dead soldier lies, and takes to sink
const CLODS = 34, HEAP = 14, EARTH_LIES = 3;    // a pod's earth: lumps thrown up, those heaped about it, and s after which all of it lies
const EARTH_DUST = new THREE.Color(0x8d7d66);
const EARTH = 0x74634d, FALLS = 30, TAIL = 190, SPARK = 5; // units a second a second; how long its line of fire is, and how large the spark at its head from far off
// The air its ship is seen through: the share it takes by day and as the lamps come on; and by deep night, when its bone would show brown under that dull light, a blue-grey a little lighter than the sky round it, and more of it.
const THICK = Object.freeze([0.45, 0.72]), DEEP_AIR = new THREE.Color(0x2e4066), DEEP_THICK = 0.87, DEEP_FROM = 0.75; // (deep from this far into the night, so dusk is left as it is)
const { clamp, smoothstep, lerp } = THREE.MathUtils, { sin, cos, PI, min, max } = Math;
const rand = (i, n) => { const x = sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
const _out = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), FLAT = new THREE.Matrix4().makeScale(0, 0, 0);

let shapes = null; // each body of them, once made
/** They are made once a visit to the page: a generator, in steps as buildView. */
export function* armyShapes() {
  if (shapes) return;
  const made = {};
  for (const [name, draw] of [...Object.entries(ARMY), ...Object.entries(BULWARK).map(([name, draw]) => [`bulwark ${name}`, draw]), ...Object.entries(DIGGER).map(([name, draw]) => [`digger ${name}`, draw]), ...Object.entries(SKYGUARD).map(([name, draw]) => [`skyguard ${name}`, draw]), ...Object.entries(SKYGUARD_FAR).map(([name, draw]) => [`skyguard far ${name}`, draw])]) {
    const kit = createKit();
    draw(kit);
    made[name] = kit.finish();
    yield;
  }
  shapes = made;
}

/** A pod's line of fire: a strip that faces the eye, `aEnd` 0 at the pod to 1 at its far end, no wider than the pod; a spark at its head, never smaller on the screen than can be seen. */
const FIRE = {
  vertexShader: `attribute vec4 way; attribute float lit; varying vec2 vAt; varying float vLit;
void main() {
  vec4 head = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0), tail = modelViewMatrix * vec4(instanceMatrix[3].xyz + way.xyz, 1.0);
  vec2 along = tail.xy / max(1.0, -tail.z) - head.xy / max(1.0, -head.z); along = length(along) > 1e-5 ? normalize(along) : vec2(0.0, 1.0);
  float wide = max(way.w, -head.z * 0.0032), t = position.y; vAt = vec2(position.x, t); vLit = lit;
  vec4 at = mix(head, tail, max(0.0, t)); at.xy += vec2(-along.y, along.x) * position.x * wide * (1.0 - 0.75 * max(0.0, t)) - along * wide * max(0.0, -t);
  gl_Position = projectionMatrix * at;
}`,
  fragmentShader: `varying vec2 vAt; varying float vLit; uniform vec3 uColor; uniform float uWhite;
void main() {
  float side = abs(vAt.x), back = max(0.0, vAt.y), front = max(0.0, -vAt.y), core = exp(-side * side * 14.0), glow = exp(-side * side * 4.0) * (1.0 - side);
  float a = (core * 0.9 + glow * 0.55) * pow(max(0.0, 1.0 - back), 1.7) * (1.0 - front * front) * vLit;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), uWhite * core * (1.0 - back)) * a * 1.3, min(1.0, 1.6 * a)); // (it hides more than it lights, or it is lost on a cloud)
}`,
};
/** The ring where one is coming down: it closes on the spot. */
const RING = {
  vertexShader: 'attribute float near; varying vec2 vAt; varying float vNear; void main() { vAt = position.xy; vNear = near; vec3 at = (modelViewMatrix * instanceMatrix * vec4(position.x, 0.0, position.y, 1.0)).xyz; gl_Position = projectionMatrix * vec4(at * max(0.8, 1.0 - 5.0 / length(at)), 1.0); }',
  fragmentShader: `varying vec2 vAt; varying float vNear; uniform vec3 uColor;
void main() {
  float d = length(vAt), a = atan(vAt.y, vAt.x), w = 0.02 + fwidth(d);
  float still = smoothstep(w, 0.0, abs(d - 0.5)) * step(0.3, fract(a * 1.9099)), closes = smoothstep(w, 0.0, abs(d - mix(0.98, 0.5, vNear)));
  float lit = max(still * 0.7, closes) * smoothstep(0.0, 0.12, vNear); gl_FragColor = vec4(uColor * lit * 1.3, lit);
}`,
};

/** `count` lines of fire over `geometry` (a strip's): each at its head, `long` the way `back`, `wide` about it, `lit` so far, `white` at its heart. */
function strips(geometry, count, white) {
  const mesh = new THREE.InstancedMesh(geometry, lightOf(FIRE, white), count), { way, lit } = geometry.attributes, _at = new THREE.Matrix4();
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    put(at, back, long, wide, bright) { if (n >= count) return; mesh.setMatrixAt(n, _at.makeTranslation(at.x, at.y, at.z)); way.setXYZW(n, back.x * long, back.y * long, back.z * long, wide); lit.setX(n++, bright); },
    end() {
      if (n === 0) { mesh.setMatrixAt(0, FLAT); lit.setX(0, 0); }
      mesh.count = max(1, n);
      mesh.instanceMatrix.needsUpdate = way.needsUpdate = lit.needsUpdate = true;
    },
    dispose() { geometry.dispose(); mesh.material.dispose(); mesh.dispose(); },
  };
}
/** `count` of `name`, each with its light of its own. */
function herdOf(name, material, count) {
  const geometry = shapes[name].clone(), own = new THREE.InstancedBufferAttribute(new Float32Array(3 * count), 3).setUsage(THREE.DynamicDrawUsage);
  const air = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('own', own);
  geometry.setAttribute('air', air);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = `bloom ${name}`;
  mesh.frustumCulled = false;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    /** One more of them, at `matrix`, its light run up it by `run`, dead by `dead`, `bright`, still in `aloft` of the far air (farair.js). */
    put(matrix, run, dead, bright, aloft = 0) { if (n < count) { mesh.setMatrixAt(n, matrix); air.setX(n, aloft); own.setXYZ(n++, run, dead, bright); } },
    end() {
      if (n === 0) mesh.setMatrixAt(0, FLAT); // (one of no size is drawn, so nothing is made ready in the middle of a fight)
      mesh.count = max(1, n);
      mesh.instanceMatrix.needsUpdate = own.needsUpdate = air.needsUpdate = true;
    },
  };
}
/** What a pod's shell and a soldier's are made of, `size` its drawing's; `worn`: what its bone's paints are dulled by. */
function coat(size, worn = null) {
  const paints = shellPaints(new THREE.Color(BLOOM_PAINT[ARMY_SHELL.inner]));
  if (worn) for (const slot of ['body', 'patch', 'metal']) paints[slot].multiply(worn);
  const { u } = shipMaterial(paints, { moves: createMoves([]) }).userData;
  u.uShare.value = shellShares(paints);
  return shellMaterial(u, { inner: BLOOM_PAINT[ARMY_SHELL.inner], size, herd: true });
}
/** `count` pods drawn far off, their shapes made (armyShapes): `foot` and `jaws`, herds of one `material`. */
export function podHerds(count) {
  const material = coat(ARMY_SHELL.pod), foot = herdOf('pod foot', material, count), jaws = herdOf('pod jaw', material, count * POD_JAWS);
  return { material, foot, jaws, dispose() { for (const { mesh } of [foot, jaws]) { mesh.geometry.dispose(); mesh.dispose(); } material.dispose(); } };
}
/** How far `n`, from day (0) to night (1), is into deep night. */
export const deepNight = (n) => THREE.MathUtils.smoothstep(n, DEEP_FROM, 1);
/** The paint of the Bloom's great ship, and of its pods till they are down, through the air over your base (farair.js; `fades` as there): `hour(n)` sets it for the hour. */
export function crescentAir(material, fades) {
  const air = throughAir(material, undefined, THICK, fades), { uAir, uThick } = material.userData.u;
  return { hour(n) { air.hour(n); uAir.value.lerp(DEEP_AIR, deepNight(n)); uThick.value = THREE.MathUtils.lerp(uThick.value, DEEP_THICK, deepNight(n)); } };
}
const lightOf = ({ vertexShader, fragmentShader }, white = 0.75) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uWhite: { value: white }, uColor: { value: new THREE.Color(BLOOM_PAINT[ARMY_SHELL.inner]) } }, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide });

/** What of the Bloom's is on the ground of `sim`'s fight, in `root`; `meshOf(ship)`: where a ship is drawn this frame; `crescentAt()`: where its great ship is, or null (in space, with pods in its seats); `baseAt()`: the base as it is drawn, or null. */
export function createBloomArmyView(sim, root, effects, meshOf, crescentAt = () => null, baseAt = () => null) {
  const group = new THREE.Group(), fight = sim.baseFight, space = Boolean(fight.inSpace), high = space ? () => -Infinity : (x, z) => sim.terrain.surfaceAt(x, z); // (in space its pods alone, on their way: sim/spacepods.js)
  group.name = 'bloom army';
  root.add(group);
  const lies = (material) => (space ? material : onGround(material)), soldier = lies(coat(ARMY_SHELL.soldier)), shell = lies(coat(ARMY_SHELL.pod));
  const top = herdOf('bell top', soldier, SEEN.whole), low = herdOf('bell low', soldier, SEEN.whole), far = herdOf('bell far', soldier, MOST), foot = herdOf('pod foot', shell, PODS), jaws = herdOf('pod jaw', shell, PODS * POD_JAWS);
  const herds = [top, low, far, foot, jaws];
  const plane = (y0, y1, extra, count) => {
    const g = new THREE.InstancedBufferGeometry(), at = [];
    const rows = [y0, 0, y1];
    for (let i = 0; i < 2; i++) for (const [x, y] of [[-1, rows[i]], [1, rows[i]], [1, rows[i + 1]], [-1, rows[i]], [1, rows[i + 1]], [-1, rows[i + 1]]]) at.push(x, y, 0);
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    for (const [name, size] of Object.entries(extra)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
    return g;
  };
  const fires = new THREE.InstancedMesh(plane(-1, 1, { way: 4, lit: 1 }, PODS), lightOf(FIRE), PODS), rings = new THREE.InstancedMesh(plane(-1, 1, { near: 1 }, PODS), lightOf(RING), PODS);
  const earth = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), onGround(new THREE.MeshStandardMaterial({ color: EARTH, roughness: 1, flatShading: true })), PODS * CLODS);
  for (const mesh of [fires, rings, earth]) { mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, FLAT); }
  fires.name = 'bloom pod fire';
  group.add(...herds.map((h) => h.mesh), fires, rings, earth);
  const under = space ? null : createUnderlight(MOST + 5 * BULWARKS + DIGGERS + LAYS * GUARDS, BLOOM_PAINT[ARMY_SHELL.inner], high);
  if (under) group.add(under.mesh);
  const tools = { herd: herdOf, coat, strips: (count, white) => strips(plane(-1, 1, { way: 4, lit: 1 }, count), count, white), lies, under, effects, meshOf, high, baseAt }, comes = (kind) => fight.brings?.some(({ role }) => role === kind);
  const shields = comes('bulwark') ? createBulwarkView(sim, group, tools) : null, diggers = comes('digger') ? createDiggerView(sim, group, tools) : null, guards = comes('skyguard') ? createSkyguardView(sim, group, tools) : null;
  const air = space ? null : crescentAir(shell, true); // (its pods come to the army out of the air their ship is seen through)
  if (space) for (const mesh of [top.mesh, low.mesh, far.mesh, rings, earth]) mesh.visible = false;

  const pods = new Map(), bells = new Map(); // by a pod's number, by a soldier's ship's id: what the eye has seen of it
  const m = new THREE.Matrix4(), own = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s3 = new THREE.Vector3();

  // ---------- a pod ----------

  /** Its earth, once it has struck: where each lump lands, thrown from the middle, and lies. */
  function digs(k) {
    return Array.from({ length: CLODS }, (_, i) => {
      const heap = i < HEAP, a = heap ? (i / HEAP) * 2 * PI + 0.3 * rand(i, k.n) : 2 * PI * rand(i, k.n), r = heap ? 6.6 + 1.6 * rand(i, k.n + 9) : 9 + 13 * rand(i, k.n + 9) ** 1.5, size = heap ? 1.7 + 1.3 * rand(i, 5) : 0.35 + 0.95 * rand(i, 5) ** 2;
      const x = k.spot.x + r * cos(a), z = k.spot.z + r * sin(a);
      return { x, z, y: high(x, z) + size * (heap ? -0.1 : 0.12), size, long: heap ? 0.35 + 0.2 * rand(i, 7) : 0.8 + 0.9 * rand(i, 7), spin: 3 + 6 * rand(i, 8) };
    });
  }
  function drawEarth(st, k, slot) {
    for (let i = 0; i < CLODS; i++) {
      const c = st.earth[i], t = clamp(st.down / c.long, 0, 1), rise = 0.5 * FALLS * c.long * c.long * 4 * t * (1 - t) * 0.6;
      e.set(i * 2.1 + c.spin * (1 - t), i * 1.3, i * 0.7 + c.spin * (1 - t));
      m.compose(v.set(lerp(k.spot.x, c.x, t), lerp(k.at.y - 6, c.y, t) + rise, lerp(k.spot.z, c.z, t)), q.setFromEuler(e), s3.set(c.size, c.size * 0.7, c.size * 0.85));
      earth.setMatrixAt(slot * CLODS + i, m);
    }
    earth.instanceMatrix.needsUpdate = true;
  }
  /** Its pieces as it is shot apart: each jaw its own way out, down to the ground, and there it lies. */
  function bursts(st, k) {
    const at = st.at, on = k.broke === 'falls' ? 0.45 * POD_FALL.speed : k.broke === 'crosses' ? 24 : 0;
    st.bits = Array.from({ length: POD_JAWS + 1 }, (_, i) => {
      const a = (i / POD_JAWS) * 2 * PI + 0.6 * rand(i, k.n), out = i === POD_JAWS ? 2 : 13 + 12 * rand(i, 3), up = 9 + 12 * rand(i, 4);
      return { p: at.clone(), v: new THREE.Vector3(sin(a) * out, up, -cos(a) * out).add(k.broke === 'seat' ? _out.set(0, 18, 0).applyQuaternion(st.q) : _out.copy(k.from).multiplyScalar(-on)), q: st.q.clone(), spin: new THREE.Vector3(rand(i, 6) - 0.5, rand(i, 7) - 0.5, rand(i, 8) - 0.5).multiplyScalar(5), lies: false };
    });
    effects.podBurst(at, POD_LONG * (k.ship.radius / POD_REACH));
  }
  const Q = new THREE.Quaternion();
  /** Pod `k` in its seat stands by the great ship as that is drawn, asleep, its seams dim; lit as it is about to go. */
  function drawSeated(k, st, big, time) {
    const ship = crescentAt(), lies = POD_LIES[k.seat], lit = k.phase === 'lights' ? smoothstep(k.t, 0, 0.7 * LET_GO.lit) : 0;
    if (!ship) return;
    st.at.copy(lies.at).applyQuaternion(ship.quaternion).add(ship.position);
    st.q.copy(ship.quaternion).multiply(lies.turn);
    own.compose(st.at, st.q, s3.setScalar(big));
    const hot = 0.45 + (1.6 + 0.2 * sin(time * 11)) * lit;
    foot.put(own, 0, 0, hot);
    for (let i = 0; i < POD_JAWS; i++) jaws.put(m.multiplyMatrices(own, jawAt(i, 0, part)), 0, 0, hot);
  }
  function stepBits(st, dt) {
    for (const b of st.bits) {
      if (b.lies) continue;
      if (!space) b.v.y -= FALLS * dt;
      b.p.addScaledVector(b.v, dt);
      b.q.premultiply(Q.setFromEuler(e.set(b.spin.x * dt, b.spin.y * dt, b.spin.z * dt)));
      const y = high(b.p.x, b.p.z) + 2.4;
      if (b.p.y > y) continue;
      b.p.y = y;
      b.lies = true;
    }
  }

  /** A pod's line of fire: its spark at `at`, `tail` long the way it came, `back`, lit so far. */
  function fire(slot, at, back, tail, big, lit) {
    fires.setMatrixAt(slot, m.makeTranslation(at.x, at.y, at.z));
    fires.geometry.attributes.way.setXYZW(slot, back.x * tail, back.y * tail, back.z * tail, SPARK * min(big, 1.5));
    fires.geometry.attributes.lit.setX(slot, lit);
  }

  /** The great ship as it is drawn, for how clear of it a pod is (podclear.js), or null with none. */
  const pose = { position: null, quaternion: null };
  function greatShip() {
    const o = fight.overhead, ship = space ? crescentAt() : o?.size > 0.01 ? o : null;
    if (!ship) return null;
    pose.position = space ? ship.position : ship.place;
    pose.quaternion = ship.quaternion;
    return pose;
  }
  /** One off a seat comes off it dark: its line of fire lights once it is `CLEAR` of its lengths from all of the ship, grows to full in `LIGHTS` s, and never reaches back into it. */
  function trail(slot, st, back, tail, big) {
    const ship = greatShip(), scale = space ? 1 : OVERHEAD.times * (fight.overhead?.size ?? 1), long = POD_LONG * POD_BIG * scale;
    if (st.lit === null && (!ship || shipGap(ship, scale, st.at) - long / 2 >= CLEAR * long)) st.lit = sim.time;
    if (st.lit === null) return;
    const grown = smoothstep(sim.time - st.lit, 0, LIGHTS);
    fire(slot, st.at, back, min(tail * grown, ship ? shipMeets(ship, scale, st.at, back, long / 2) : Infinity), big, grown);
  }

  function drawPod(k, slot, dt, time) {
    if (!k.ship) return; // (in its seat far over the ground: the ship's to draw, crescentabove.js)
    let st = pods.get(k.n);
    if (!st) pods.set(k.n, (st = { q: k.turn.clone(), at: k.ship.flight.position.clone(), spun: 0, begun: k.seat === undefined && (k.gone > 0 || k.begun), landed: null, lit: null, down: null, earth: null, bits: null, pace: 2.6, born: sim.time }));
    if (k.phase === 'gone' || k.phase === 'past') return; // (its earth stays; through to the planet, cairnbelow.js draws its fall)
    const big = k.ship.radius / POD_REACH; // as many times as wide as over the ground
    if (k.phase === 'seated' || k.phase === 'lights') return void drawSeated(k, st, big, time);
    const aloft = k.phase === 'far' || k.phase === 'falls' || k.phase === 'crosses', seen = k.ship.alive ? meshOf(k.ship) : null;
    if (seen) st.at.copy(seen.position);
    if (!aloft && !space && k.broke !== 'falls' && k.broke !== 'far') {
      if (st.landed === null) {
        st.landed = sim.time;
        st.earth = digs(k);
        for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; effects.dustUp(v.set(k.spot.x + 6 * cos(a), k.at.y - 5, k.spot.z + 6 * sin(a)), cos(a), sin(a), 13, 4.5, EARTH_DUST); }
      }
      const was = st.down;
      st.down = sim.time - st.landed;
      if (!(was > EARTH_LIES)) drawEarth(st, k, slot);
    }
    const flown = k.seat === undefined || space ? k.t : k.phase === 'far' ? k.t : POD_TIME.falls + k.far; // s since its seat let it go
    // Its stand: spinning as it falls, drilling itself upright, and then still.
    st.pace = aloft ? 2.6 : max(0, st.pace - (2.6 / POD_TIME.drills) * dt);
    // How much of its ship's air it still wears: all as it takes it over, none as it strikes; lost in the air, what it had.
    if (k.seat !== undefined && !space && aloft) st.air = 1 - smoothstep(k.phase === 'far' ? k.t : k.far + k.t, WITH_SHIP, k.far + POD_TIME.falls);
    else if (k.phase !== 'broken') st.air = 0;
    st.spun += st.pace * dt * (k.seat === undefined ? 1 : smoothstep(flown - (space ? 0 : WITH_SHIP), 0, LET_GO.turns)); // (one let go of its seat takes up its spin as it turns over)
    if (k.seat !== undefined && aloft && !st.bits) st.q.copy((seen ?? k.ship.flight).quaternion).multiply(turn.setFromAxisAngle(UP, st.spun));
    else if (!st.bits) {
      const upright = st.down === null ? 0 : 0.8 * smoothstep(st.down, 0, POD_TIME.drills);
      st.q.copy(k.turn).slerp(turn.identity(), upright).multiply(turn.setFromAxisAngle(UP, st.spun));
    }
    const ends = k.phase === 'shell' || k.phase === 'broken' ? k.t : 0, sinks = space ? 0 : smoothstep(ends, POD_TIME.shell - 7, POD_TIME.shell) * 17, dead = k.phase === 'broken' ? min(1, k.t * 3) : smoothstep(ends, 0.5, 6);
    const age = sim.time - st.born, hot = aloft ? 1.5 + (k.seat === undefined ? 0 : (0.55 + 0.2 * sin(time * 11)) * (1 - smoothstep(flown, 0, 1.5))) : 1 + 0.15 * sin(time * 2 + k.n) + (k.phase === 'stands' ? 0.8 * min(1, k.t / POD_TIME.stands) : 0);
    if (k.phase === 'broken') {
      if (!st.bits) bursts(st, k);
      stepBits(st, dt);
      st.bits.forEach((b, i) => {
        own.compose(v.copy(b.p).setY(b.p.y - sinks), b.q, s3.setScalar(big));
        if (i === POD_JAWS) foot.put(own, 0, dead, 1, st.air);
        else jaws.put(own.multiply(jawAt(i, 0, part)), 0, dead, 1, st.air);
      });
      return;
    }
    if (k.phase === 'opens' && k.pack?.bears && k.pack.bells.length === 0) shields?.waits(st.at, Math.atan2(k.spot.x - k.pack.leads.x, k.spot.z - k.pack.leads.z));
    if (k.phase === 'opens' && k.pack?.digs && k.pack.bells.length === 0) diggers?.waits(st.at, Math.atan2(k.at.x, k.at.z));
    const t = k.phase === 'opens' ? k.t : 9, open = k.phase === 'opens' || k.phase === 'shell';
    own.compose(v.copy(st.at).setY(st.at.y - sinks - (st.down === null ? 0 : 1.1 * smoothstep(st.down, 0, POD_TIME.drills))), st.q, s3.setScalar(big));
    const whole = space || k.seat === undefined || k.phase !== 'far' || k.t >= WITH_SHIP; // (else its ship draws it)
    if (whole) foot.put(own, 0, dead, hot, st.air);
    for (let i = 0; i < POD_JAWS && whole; i++) {
      const w = clamp((t - 0.09 * ((i * 2) % POD_JAWS)) / 0.75, 0, 1), fell = open ? w * w - 0.06 * sin(clamp((t - 0.75 - 0.09 * ((i * 2) % POD_JAWS)) / 0.3, 0, 1) * PI) : 0;
      jaws.put(m.multiplyMatrices(own, jawAt(i, fell, part)), 0, dead, hot, st.air);
    }
    if (!aloft) return;
    // Its fire, and where it comes down.
    const curves = !space && k.seat !== undefined && k.phase === 'far', back = curves ? _out.copy(k.ship.flight.velocity).negate().normalize() : k.from;
    const tail = space ? TAIL : min(max(TAIL, 0.4 * st.at.distanceTo(k.at)), curves ? st.at.distanceTo(k.start) : Infinity); // (the longer the farther up it is: a line of it from the ground; and none past the seat it comes from)
    if (k.seat === undefined) fire(slot, st.at, back, tail, big, st.begun ? 1 : smoothstep(age, 0, 2.5));
    else trail(slot, st, back, tail, big);
    if (k.phase !== 'falls') return;
    m.makeScale(2 * POD_UNDER.reach, 1, 2 * POD_UNDER.reach).setPosition(k.spot.x, high(k.spot.x, k.spot.z) + 0.8, k.spot.z);
    rings.setMatrixAt(slot, m);
    rings.geometry.attributes.near.setX(slot, clamp(k.t / POD_TIME.falls, 0, 1));
  }

  // ---------- a soldier ----------

  const near = [];
  function drawBell(b, dt, time, eye) {
    let st = bells.get(b.ship.id);
    if (!st) bells.set(b.ship.id, (st = { at: b.ship.flight.position.clone(), way: b.way, died: null, dead: 0, whole: false, lies: 0, hurt: 0, hull: b.ship.dmg.hull, sort: 0 }));
    if (st.dead > LIES + SINKS) return;
    const { ship } = b, seen = ship.alive ? meshOf(ship) : null;
    if (seen) st.at.copy(seen.position);
    else if (!ship.alive) {
      if (st.died === null) { st.died = sim.time; effects.sapBurst(st.at, 0.7); }
      st.dead = sim.time - st.died + 1e-3;
    }
    st.hurt = ship.dmg.hull < st.hull ? 1 : max(0, st.hurt - 4 * dt);
    st.hull = ship.dmg.hull;
    st.way += Math.atan2(sin(b.way - st.way), cos(b.way - st.way)) * min(1, 2.2 * dt);
    st.b = b;
    st.sort = st.at.distanceToSquared(eye) / (st.whole ? SEEN.keeps * SEEN.keeps : 1);
    near.push(st);
  }
  function stand(st, time) {
    const { b } = st, n = b.ship.id, dead = min(1, st.dead * 4), t = st.dead, ground = high(st.at.x, st.at.z), sinks = 6 * smoothstep(t, LIES, LIES + SINKS);
    // Alive it bobs over the ground, no two alike; dead its light is out, its ring falls flat where it hung and its bell comes down on that and rolls over.
    const bob = 0.28 * sin(time * 1.7 + n * 2.4) * (1 - dead), fall = 0.5 * 22 * t * t, side = n % 2 ? 1 : -1, over = smoothstep(t, 0.3, 0.95);
    const topAt = max(ground + 2.1, st.at.y + bob - fall) - sinks, lowAt = max(ground + 1.75, st.at.y + 0.6 * bob - fall * 1.3) - sinks, run = b.charge, bright = 1 + 0.14 * sin(time * 2.1 + n) + 0.25 * run + 0.6 * st.hurt;
    e.set(b.nod * 0.25 + 0.05 * sin(time * 1.1 + n) * (1 - dead) + 0.09 * b.kick, b.yaw, side * (1.25 * over - 0.12 * sin(clamp((t - 0.95) / 0.35, 0, 1) * PI)) + 0.04 * sin(time * 0.9 + n * 3) * (1 - dead));
    own.compose(v.set(st.at.x + sin(b.yaw) * 0.35 * b.kick, topAt, st.at.z + cos(b.yaw) * 0.35 * b.kick), q.setFromEuler(e), ONE);
    const level = 1 - smoothstep(t, 0, 0.35);
    e.set(0.07 * sin(time * 1.3 + n * 1.7) * level + 0.1 * (1 - level) * side, st.way + 0.25 * sin(time * 0.35 + n), 0.07 * cos(time * 1.15 + n) * level);
    m.compose(v.set(st.at.x, lowAt, st.at.z), q.setFromEuler(e), ONE);
    if (st.whole) { top.put(own, run, dead, bright); low.put(m, 0, dead, bright); } else far.put(own, run, dead, bright);
    const lit = 1 - smoothstep(Math.sqrt(st.sort), 0.7 * SEEN.near, SEEN.near); // (nothing under those far off)
    if (lit > 0 && dead < 1) under?.put(st.at.x, st.at.z, st.way, 4.6, 4.6, 1.3 * bright * lit * (1 - dead), 0.75 * lit * (1 - dead), 0.8 * lit * (1 - dead), n);
  }

  return {
    trodden: shields?.trodden ?? [],
    /** Everything where the fight has it, `dt` s on, seen from `eye`. */
    sync(dt, time, eye) {
      air?.hour(LAMPS.value);
      for (const h of herds) h.begin();
      under?.begin();
      shields?.begin();
      diggers?.begin(eye);
      guards?.begin();
      for (const mesh of [fires, rings]) for (let i = 0; i < PODS; i++) mesh.setMatrixAt(i, FLAT);
      for (const k of fight.landings) drawPod(k, k.n % PODS, dt, time);
      near.length = 0;
      for (const { bells: list } of fight.packs) for (const b of list) if (b.bulwark) shields.draw(b, dt, time, eye); else if (b.digger) diggers.draw(b, dt, time); else if (b.ship.skyguard) guards.draw(b, dt, time, eye); else drawBell(b, dt, time, eye);
      near.sort((a, b) => a.sort - b.sort);
      near.forEach((st, i) => { st.whole = i < SEEN.whole && st.sort < SEEN.near * SEEN.near; stand(st, time); });
      for (const h of herds) h.end();
      shields?.end(dt);
      diggers?.end(dt);
      guards?.end();
      under?.end();
      for (const mesh of [fires, rings]) { mesh.instanceMatrix.needsUpdate = true; for (const a of ['way', 'lit', 'near']) if (mesh.geometry.attributes[a]) mesh.geometry.attributes[a].needsUpdate = true; }
    },
    dispose() {
      for (const { mesh } of herds) { mesh.geometry.dispose(); mesh.dispose(); }
      for (const mesh of [fires, rings, earth]) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
      shields?.dispose();
      diggers?.dispose();
      guards?.dispose();
      under?.dispose();
      soldier.dispose();
      shell.dispose();
      group.removeFromParent();
    },
  };
}
