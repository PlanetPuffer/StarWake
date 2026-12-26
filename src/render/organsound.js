// The Organ's sound, drawn (docs/superpowers/specs/2026-12-25-organ-design.md; the approved look: docs/mockups/wave-fort/organ-waves.js): a blast is a
// thin, pale, see-through front, bulging the way it flies, that bends what is behind it; behind it a few fading ripples and
// a faint shaken column back to the mouth that drove it. It leaves as wide as that mouth and is squeezed into the front.
// Only the front hurts (sim/organfront.js). Every front there is, is three draws, each shape made once and flown in the shader;
// and the mouths fill with sound before it leaves, one draw more. On High what is seen through a front is
// bent (highframe.js); on Low nothing is.
import * as THREE from 'three';
import { BERTHS, HORNS, SAT, SHAPES, UNIT, hornAt } from '../gen/warships/organlayout.js';
import { BEND, MARKS } from './highframe.js';
import { calm as askedCalm } from './playership.js';
import { LONE, SOUND } from '../sim/organfight.js';
import { BULGE, GREAT, SMALL, SPEED, SQUEEZE } from '../sim/organfront.js';

const MOST = 64;              // fronts drawn at once: with a wing of four up to 56 are in the air
const RIPPLES = 5, GAP = 24, SMALL_GAP = GAP * Math.max(0.55, SMALL.grows / GREAT.grows); // so many ripples behind a front, so far apart; a satellite's closer
const TRAILS = 420;           // its column reaches so far back, and never lies thick about you as you fly through it
const FADES = 0.35 * SPEED;   // it fades over the last of its way
const LEFT = 0.4;             // and, its fort gone, over this long

// `aFrom`: the mouth, and how far it has flown; `aDir`: its way, and how strong it is; `aKind`: its mouth's width, its size and how that grows, and its ripples' gap.
const FLOWN = `attribute vec4 aFrom; attribute vec4 aDir; attribute vec4 aKind; varying vec2 vAt; varying float vSee; varying float vFade;
float wide(float d) { return mix(aKind.x, aKind.y + aKind.z * max(d, ${SQUEEZE}.0), smoothstep(0.0, ${SQUEEZE}.0, d)); }
void across(out vec3 u, out vec3 v) {
  u = normalize(cross(abs(aDir.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), aDir.xyz));
  v = cross(aDir.xyz, u);
}
void place(vec3 at, vec3 normal) {
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  vSee = min(1.0, abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz + vec3(0.0, 0.0, 1e-5)))));
  gl_Position = projectionMatrix * mv;
}`;
// position: x from the middle (0) to the rim (1), y round it (0 to 1), z which ripple (0: the front itself).
const CAP = (deep) => `${FLOWN}
void main() {
  vec3 u, v;
  across(u, v);
  float k = position.x, a = position.y * 6.28318, n = position.z, d = aFrom.w - n * aKind.w;
  float r = wide(max(0.0, d)) * (n > 0.5 ? 0.96 - 0.07 * n : 1.0) * step(4.0, d + step(n, 0.5) * 4.0);
  vec3 out1 = cos(a) * u + sin(a) * v;
  vAt = vec2(k, position.y);
  vFade = aDir.w * (n > 0.5 ? 0.42 * (1.0 - (n - 1.0) / 6.0) : 1.0);
  vec3 at = aFrom.xyz + aDir.xyz * (d - r * ${deep} * k * k) + out1 * r * k;
  vFade *= 0.35 + 0.65 * smoothstep(10.0, 90.0, distance(at, cameraPosition)); // going by, it does not white the screen out
  place(at, aDir.xyz + out1 * ${(2).toFixed(1)} * ${deep} * k);
}`;
// position: x along it from the mouth (0) to the front (1), y round it.
const COLUMN_VERT = `${FLOWN}
uniform float uTime; uniform float uCalm;
void main() {
  vec3 u, v;
  across(u, v);
  float x = aFrom.w * position.x, a = position.y * 6.28318;
  float r = wide(x) * 0.8 * (1.0 + 0.14 * uCalm * sin(x * 0.21 - uTime * 40.0 + a * 3.0));
  vec3 out1 = cos(a) * u + sin(a) * v;
  vAt = vec2(x, position.y);
  vec3 at = aFrom.xyz + aDir.xyz * x + out1 * r;
  vFade = aDir.w * (0.14 + 0.24 * exp((x - aFrom.w) / 170.0)) * smoothstep(-${TRAILS}.0, -${TRAILS / 2}.0, x - aFrom.w) * smoothstep(20.0, 240.0, distance(at, cameraPosition));
  place(at, out1);
}`;
/** A see-through light, as much of it as `a`: a pale 0.74, 0.86, 0.90 on the screen, in the light that comes to that share of it once tone mapped. */
const LAID = `vec4 laid(float a) { return vec4(mix(vec3(0.18, 0.21, 0.22), vec3(0.33, 0.81, 1.15), a * a * a * a), a); }`;
const VARYINGS = 'varying vec2 vAt; varying float vSee; varying float vFade;';
// A ripple: a soft lens with no edge of its own, showing most where it is seen slantwise (so from the side).
const RIPPLE = `${VARYINGS} ${LAID}
void main() {
  float soft = 1.0 - smoothstep(0.45, 1.0, vAt.x);
  gl_FragColor = laid(clamp(vFade * soft * (0.55 + 1.1 * (1.0 - vSee)), 0.0, 1.0));
}`;
// The column: thickest seen through its middle, nothing at its sides, pulses running out along it.
const COLUMN = `${VARYINGS} ${LAID} uniform float uTime;
void main() {
  float run = 0.9 + 0.1 * sin(vAt.x * 0.22 - uTime * 34.0);
  gl_FragColor = laid(clamp(vFade * pow(clamp(vSee, 0.0, 1.0), 1.6) * run, 0.0, 1.0));
}`;
// The front, not a hoop: densest and bending most in the middle, faint bands running outward, one firm edge where it ends;
// thicker where it is seen slantwise, so it is the brightest thing in its train from the side as well. What it hides of the frame's
// alpha is how much highframe.js bends what is seen through it there.
const FRONT = `${VARYINGS} ${LAID} uniform float uTime;
void main() {
  float r = vAt.x, phase = uTime * 3.0;
  float fill = 0.42 - 0.17 * r * r;
  float bands = pow(clamp(0.5 + 0.5 * cos((r * 4.0 - phase) * 6.28318), 0.0, 1.0), 5.0) * 0.13;
  float edge = smoothstep(0.945, 0.965, r) * (1.0 - smoothstep(0.992, 1.0, r));
  gl_FragColor = laid(clamp((mix(fill + bands, 0.82, edge) + 0.5 * (1.0 - vSee)) * vFade, 0.0, 0.92));
}`;
const DRAWN_IN = 0.45; // how full a loose satellite's mouth is as it takes its spot: at once all of it, then
const RING = { from: 3.4, to: 1.25 }; // the ring that closes on it, by the width of its board
// A mouth filling with sound: a pale skin across it that swells out, shudders and draws rings in to its middle.
// position: across it, in the fort's frame, or its satellite's; aSkin: from its middle (0) to its rim (1), which mouth, and how far it swells.
// uAt, uTurn: where each satellite stands in the fort's frame, the first of them the fort's own.
// Loose ones, uLoose, must be told from one another across the whole fight: theirs fills far thicker, and a ring as wide as three
// of them closes on it (aSkin.x from 2, its inner edge, to 3) till it has its spot.
const FILL_VERT = `attribute vec3 aSkin; attribute vec3 aOut; uniform vec3 uAt[${1 + BERTHS.length}]; uniform vec4 uTurn[${1 + BERTHS.length}]; uniform float uCharge[${HORNS.length + BERTHS.length}]; uniform float uTime; uniform float uCalm; uniform float uLoose; varying float vIn; varying float vCharge; varying float vLone;
void main() {
  vIn = aSkin.x;
  vLone = uLoose * step(${HORNS.length - 0.5}, aSkin.y);
  vCharge = uCharge[int(aSkin.y + 0.5)];
  float shake = uCalm * vCharge * sin(uTime * 90.0 + position.x + position.y);
  vec3 p = position + aOut * (aSkin.z * vCharge * (1.0 - vIn * vIn) + 1.7 * shake * (1.0 - vIn));
  if (vIn > 1.5) p = vec3(position.xy * mix(${RING.from.toFixed(1)}, ${RING.to.toFixed(1)}, smoothstep(0.0, ${DRAWN_IN}, vCharge)) * (vIn > 2.5 ? 1.0 : 1.0 - 0.1 * vLone), position.z) * step(0.01, vCharge * vLone);
  int on = int(max(0.0, aSkin.y - ${HORNS.length - 1}.0) + 0.5);
  p += 2.0 * cross(uTurn[on].xyz, cross(uTurn[on].xyz, p) + uTurn[on].w * p) + uAt[on];
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FILL = `varying float vIn; varying float vCharge; varying float vLone; uniform float uTime; ${LAID}
void main() {
  float rings = pow(clamp(0.5 + 0.5 * cos((vIn * 3.0 + uTime * 5.0) * 6.28318), 0.0, 1.0), 4.0);
  float thin = vCharge * (0.2 + 0.3 * rings), aimed = smoothstep(${DRAWN_IN}, 1.0, vCharge);
  if (vIn > 1.5) gl_FragColor = laid(0.35 + 0.6 * aimed);
  else gl_FragColor = laid(clamp(mix(thin, mix(1.5 * thin, 0.8 + 0.15 * rings, aimed), vLone), 0.0, 1.0));
}`;
const TONED = (fragment) => `${fragment.slice(0, fragment.lastIndexOf('}'))}  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n}`;

/** A grid of `rows` by `round` quads for each of `layers`, instanced: its corners (k, share round, layer). */
function grid(rows, round, layers, shared) {
  const pos = [], index = [];
  for (const layer of layers) {
    const first = pos.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= round; j++) pos.push(i / rows, j / round, layer);
    for (let i = 0; i < rows; i++) for (let j = 0; j < round; j++) { const a = first + i * (round + 1) + j, b = a + round + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const [name, attribute] of Object.entries(shared)) geometry.setAttribute(name, attribute);
  geometry.setIndex(index);
  geometry.instanceCount = 0;
  return geometry;
}

/** The skins across its nine horns' mouths, in the world's units about its middle, and then its six satellites' boards, each about that satellite's. */
function skins() {
  const pos = [], skin = [], outs = [], index = [], p = new THREE.Vector3(), RINGS = 6, EACH = 3;
  const add = (n, matrix, ring, z, swell) => {
    const first = pos.length / 3, round = ring.length * EACH, out = new THREE.Vector3(0, 0, -1).transformDirection(matrix);
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= round; j++) {
      const s = Math.floor(j / EACH) % ring.length, f = (j % EACH) / EACH, a = ring[s], b = ring[(s + 1) % ring.length], k = i / RINGS;
      p.set((a[0] + (b[0] - a[0]) * f) * k, (a[1] + (b[1] - a[1]) * f) * k, z).applyMatrix4(matrix).multiplyScalar(UNIT);
      pos.push(p.x, p.y, p.z);
      skin.push(k, n, swell * UNIT);
      outs.push(out.x, out.y, out.z);
    }
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < round; j++) { const a = first + i * (round + 1) + j, b = a + round + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  };
  HORNS.forEach((h, n) => add(n, hornAt(h), SHAPES[h.shape].map(([x, y]) => [x * 0.475 * h.w, y * 0.475 * h.h]), 0.2, 0.22 * Math.min(h.w, h.h)));
  const board = [[0, 3.1], [2.75, 0.2], [0, -2.5], [-2.75, 0.2]].map(([x, y]) => [x * SAT, y * SAT]);
  BERTHS.forEach((_, n) => add(HORNS.length + n, new THREE.Matrix4(), board, -1.1 * SAT, 1.6 * SAT));
  BERTHS.forEach((_, n) => { // and the ring round each
    const first = pos.length / 3, ROUND = 32;
    for (let j = 0; j <= ROUND; j++) for (const edge of [2, 3]) {
      const a = (j / ROUND) * Math.PI * 2;
      pos.push(Math.cos(a) * 3 * SAT * UNIT, Math.sin(a) * 3 * SAT * UNIT, -1.1 * SAT * UNIT);
      skin.push(edge, HORNS.length + n, 0);
      outs.push(0, 0, -1);
    }
    for (let j = 0; j < ROUND; j++) { const a = first + 2 * j; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aSkin', new THREE.Float32BufferAttribute(skin, 3));
  geometry.setAttribute('aOut', new THREE.Float32BufferAttribute(outs, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Laid over what is there, whose alpha is left as it is, for the fronts alone to take from. */
const LEAVES_ALPHA = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** How full an Organ's mouths are of sound at `time`, 0 to 1: filling as they shudder, empty soon after they sound. */
export function swelling({ song, sounded }, time) {
  return song ? clamp(1 + song.t / SOUND.tell) ** 0.7 : clamp(1 - (time - sounded) / 0.3);
}
/** How full loose satellite `sat`'s own mouth is: filling as it looks for its spot, full from the moment it has it, empty soon after it has sung. */
function lone({ solo }, sat, time) {
  if (solo?.sat !== sat) return clamp(1 - (time - sat.ai.sounded) / 0.3);
  return solo.spot ? 1 : DRAWN_IN * clamp((SOUND.tell + solo.t) / LONE.aims) ** 0.7;
}
/** Each mouth's own, its horns' and then its satellites', into `out`: the great horn all of it as it sounds, the horns round it a third. */
export function charges(ship, time, out) {
  const { song, loud } = ship.ai, full = swelling(ship.ai, time), great = song ? song.great : loud;
  for (let i = 0; i < HORNS.length; i++) out[i] = great ? full * (i ? 0.35 : 1) : 0;
  let n = HORNS.length;
  for (let i = 0; i < ship.parts.length; i++) { // no `of`, here and in sync: its iterator is made anew each frame
    const p = ship.parts[i];
    if (p.role === 'organsat') out[n++] = !p.alive || p.stun > 0 ? 0 : p.ai.out > 0 ? lone(ship.ai, p, time) : full;
  }
  return out;
}

/** An Organ's sound under `scene`: `sync(sim, time, late, poseOf, eye)` each frame, `eye` the camera, `late` the seconds it is drawn behind the sim. */
export function createOrganSound(scene, { calm = askedCalm } = {}) {
  const attribute = () => new THREE.InstancedBufferAttribute(new Float32Array(4 * MOST), 4).setUsage(THREE.DynamicDrawUsage);
  const shared = { aFrom: attribute(), aDir: attribute(), aKind: attribute() };
  const uniforms = { uTime: { value: 0 }, uCalm: { value: 1 }, uLoose: { value: 0 }, uCharge: { value: new Float32Array(HORNS.length + BERTHS.length) }, uAt: { value: Array.from({ length: 1 + BERTHS.length }, () => new THREE.Vector3()) }, uTurn: { value: Array.from({ length: 1 + BERTHS.length }, () => new THREE.Quaternion()) } };
  const mesh = (name, geometry, vertexShader, fragmentShader, side, renderOrder, more) => {
    const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: TONED(fragmentShader), side, transparent: true, depthWrite: false, ...LEAVES_ALPHA, ...more }));
    Object.assign(m, { name, frustumCulled: false, visible: false, renderOrder });
    scene.add(m);
    return m;
  };
  const drawn = [ // in the order they are laid, over everything else there is
    mesh('organ column', grid(40, 16, [0], shared), COLUMN_VERT, COLUMN, THREE.FrontSide, 50),
    mesh('organ ripples', grid(5, 24, Array.from({ length: RIPPLES }, (_, i) => RIPPLES - i), shared), CAP('0.95'), RIPPLE, THREE.DoubleSide, 51),
    mesh('organ fronts', grid(10, 40, [0], shared), CAP(BULGE.toFixed(2)), FRONT, THREE.DoubleSide, 52, { blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),
  ];
  const fill = mesh('organ mouths', skins(), FILL_VERT, FILL, THREE.DoubleSide, 49);

  const back = new THREE.Quaternion(), filling = (levels) => { for (let i = 0; i < levels.length; i++) if (levels[i] > 0.01) return true; return false; };
  let fronts = [], fort = null, gone = 0; // those last seen, and when their fort fell: they fly on a moment as they fade
  const order = Array(MOST).fill(null), offs = new Float64Array(MOST);
  return {
    drawn, fill,
    sync(sim, time, late, poseOf, eye) {
      const boss = sim.boss?.role === 'organ' ? sim.boss : null, now = sim.time - late;
      if (boss) { fronts = boss.ai.fronts; gone = 0; }
      else if (fort) gone = now;
      fort = boss;
      const left = boss ? 1 : clamp(1 - (now - gone) / LEFT), on = boss ? 0 : now - gone;
      if (left === 0 && fronts.length > 0) fronts = [];
      uniforms.uTime.value = now % 1000;
      uniforms.uCalm.value = calm() ? 0 : 1;
      // The farthest first, so that where two overlap the nearer lies over it.
      const n = Math.min(MOST, fronts.length), first = fronts.length - n; // were there more, those that have flown farthest go
      for (let i = 0; i < n; i++) {
        const f = fronts[first + i], { from, dir, flown } = f, x = from.x + dir.x * flown - eye.x, y = from.y + dir.y * flown - eye.y, z = from.z + dir.z * flown - eye.z, off = x * x + y * y + z * z;
        let j = i;
        for (; j > 0 && offs[j - 1] < off; j--) { offs[j] = offs[j - 1]; order[j] = order[j - 1]; }
        offs[j] = off;
        order[j] = f;
      }
      const { aFrom, aDir, aKind } = shared, at = aFrom.array, way = aDir.array, size = aKind.array;
      for (let i = 0, k = 0; i < n; i++, k += 4) { // straight into the arrays: setXYZW would be handed numbers made anew each frame
        const { from, dir, flown, speed, kind } = order[i], ahead = flown + speed * (on - late), d = ahead < 0 ? 0 : ahead;
        at[k] = from.x; at[k + 1] = from.y; at[k + 2] = from.z; at[k + 3] = d;
        way[k] = dir.x; way[k + 1] = dir.y; way[k + 2] = dir.z; way[k + 3] = left * clamp((order[i].reach - d) / FADES);
        size[k] = kind.mouth; size[k + 1] = kind.size; size[k + 2] = kind.grows; size[k + 3] = kind === GREAT ? GAP : SMALL_GAP;
      }
      MARKS.kept = boss !== null || n > 0;
      BEND.uBend.value = n > 0 ? uniforms.uCalm.value : 0;
      BEND.uBendTime.value = uniforms.uTime.value;
      for (let i = 0; i < drawn.length; i++) {
        drawn[i].visible = n > 0;
        drawn[i].geometry.instanceCount = n;
      }
      if (n > 0) aFrom.needsUpdate = aDir.needsUpdate = aKind.needsUpdate = true;
      const pose = boss?.alive ? poseOf(boss) : null;
      if (pose) {
        charges(boss, now, uniforms.uCharge.value);
        uniforms.uLoose.value = boss.ai.left ? 1 : 0;
      }
      fill.visible = pose !== null && filling(uniforms.uCharge.value);
      if (fill.visible) {
        fill.position.copy(pose.position);
        fill.quaternion.copy(pose.quaternion);
        back.copy(pose.quaternion).invert();
        for (let i = 0, k = 1; i < boss.parts.length; i++) {
          if (boss.parts[i].role !== 'organsat') continue;
          const at = poseOf(boss.parts[i]);
          uniforms.uAt.value[k].copy(at.position).sub(pose.position).applyQuaternion(back);
          uniforms.uTurn.value[k++].copy(back).multiply(at.quaternion);
        }
      }
    },
    dispose() {
      MARKS.kept = false;
      BEND.uBend.value = 0;
      for (const m of [...drawn, fill]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
