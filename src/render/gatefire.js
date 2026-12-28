// The Gate's great fires as drawn (their shapes: sim/gateshapes.js): each a sheet or two of a fixed grid, laid anew every frame into the
// same numbers, and burning by a picture of noise that is scrolled over it twice. No place on the screen is under more than two of
// them for one fire, a sheet thins out within NEAR of the eye, and nothing is made once it stands. A fire is lit by naming it in
// the Gate's `ai.fire`. Its sparks, and the light where it comes from, are one more draw for all of them.
import * as THREE from 'three';
import { CUT, FIRE, NOWHERE, RIVERS, SHEETS, WAR_DEEP, barrelMid, barrelReach, cutArm, inGap, petalLine, petalsAt, millAt, pillarAt, ropeAt, slotAt, wholeAt } from '../sim/gateshapes.js';
import { createRng } from '../core/rng.js';
import { clamp, ease } from '../gen/warships/gate/rig.js';
import { glowTexture } from './textures.js';

const NEAR = 60;        // a sheet is seen through this near to the eye
const SIZE = 256;       // the noise's width in pixels
const AT_ONCE = 2;      // fires of one kind burning at once, at most…
const CUTS = 3;         // …but for its cuts, which stand together
const HUES = Object.freeze({ wall: 0xff6a26, arms: 0x62e63c, lid: 0xff6a26, face: 0xff6a26, war: 0xff7a2a, slot: 0xff5a22, hollow: 0x62e63c, filled: 0xff6a26, wheel: 0xff6a26, rope: 0x62e63c, cut: 0xff8a30, ship: 0x58a8ff, mill: 0xff6a26, geysers: 0xff6a26, lane: 0xffc890, whole: 0xffa840 }); // green: you may be inside; orange: you may not

/** A noise that repeats, 0 to 1, in two grains: red the slow one, green the fine. */
function grain() {
  const data = new Uint8Array(SIZE * SIZE * 2), rng = createRng(41);
  for (const [c, first] of [[0, 4], [1, 6]]) {
    const layers = [0, 1, 2, 3].map((o) => { const n = first << o; return { n, amp: 0.5 ** (o + 1), at: Float32Array.from({ length: n * n }, () => rng.range(0, 1)) }; });
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      for (const { n, amp, at } of layers) {
        const u = (x / SIZE) * n, v = (y / SIZE) * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % n, j1 = (j + 1) % n;
        sum += amp * ((at[j * n + i] * (1 - s) + at[j * n + i1] * s) * (1 - t) + (at[j1 * n + i] * (1 - s) + at[j1 * n + i1] * s) * t);
      }
      data[2 * (y * SIZE + x) + c] = Math.round(255 * Math.min(1, sum));
    }
  }
  const map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGFormat);
  Object.assign(map, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true, anisotropy: 4 });
  return map;
}

const VERTEX = `
attribute float heat; attribute vec2 flow; varying float vHeat, vNear; varying vec2 vFlow; varying vec3 vAt, vOut;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vHeat = heat; vFlow = flow; vAt = at.xyz; vOut = normalMatrix * normal; vNear = smoothstep(4.0, ${NEAR.toFixed(1)}, length(at.xyz));
  gl_Position = projectionMatrix * at;
}`;
const FRAGMENT = `
uniform sampler2D map; uniform vec3 hue; uniform float time, core; varying float vHeat, vNear; varying vec2 vFlow; varying vec3 vAt, vOut;
void main() {
  float slow = texture2D(map, vec2(vFlow.x - time * 0.9, vFlow.y)).r, fine = texture2D(map, vec2(vFlow.x * 3.0 - time * 2.7 + slow * 0.3, vFlow.y * 3.0)).g;
  float lit = max(0.0, vHeat * (0.52 + 2.0 * (slow - 0.47) + 1.5 * (fine - 0.47)));
  if (core > 0.0) lit += core * vHeat * pow(clamp(dot(normalize(vOut), -normalize(vAt)), 0.0, 1.0), 3.0) * (0.3 + slow) * (0.35 + 0.65 * exp(-vFlow.x * 0.9)); // white-hot down its middle, the most by its mouth
  vec3 c = hue * pow(clamp(lit, 0.0, 1.6), 1.5) * 0.85 + mix(hue, vec3(1.0, 0.95, 0.8), 0.45) * pow(max(lit - 0.68, 0.0), 2.0) * 1.1;
  gl_FragColor = vec4(c * vNear, 1.0);
}`;

/** The sheet `spec` of gateshapes.js, to be laid. */
function sheetOf(spec, map, hue) {
  const { cols, rows, core, strip, front = false, lay } = spec, n = cols * rows, place = new Float32Array(n * 3), out = new Float32Array(n * 3), heat = new Float32Array(n), flow = new Float32Array(n * 2), index = [];
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) { if (strip && c % strip === strip - 1) continue; const a = r * cols + c; index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
  const geometry = new THREE.BufferGeometry(), live = (a, w) => new THREE.BufferAttribute(a, w).setUsage(THREE.DynamicDrawUsage), at = { position: live(place, 3), normal: live(out, 3), heat: live(heat, 1), flow: live(flow, 2) };
  for (const k in at) geometry.setAttribute(k, at[k]);
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, hue: { value: new THREE.Color(hue) }, time: { value: 0 }, core: { value: core } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: core || front ? THREE.FrontSide : THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material), p = [0, 0, 0, 0, 0, 0];
  Object.assign(mesh, { frustumCulled: false, visible: false, matrixAutoUpdate: true, renderOrder: 3 });
  return {
    mesh,
    lay(t, fire) {
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        lay(c / (cols - 1), r / (rows - 1), t, p, fire);
        place[3 * i] = p[0]; place[3 * i + 1] = p[1]; place[3 * i + 2] = p[2]; heat[i] = p[3]; flow[2 * i] = p[4]; flow[2 * i + 1] = p[5];
      }
      if (core) for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { // out from the middle of its row: its first corner and the one across it
        const a = 3 * r * cols, b = a + 3 * ((cols - 1) / 2);
        for (let k = 0; k < 3; k++) out[3 * i + k] = place[3 * i + k] - (place[a + k] + place[b + k]) / 2;
      }
      for (const k in at) if (k !== 'normal' || core) at[k].needsUpdate = true;
      material.uniforms.time.value = t;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

// ---------- its sparks ----------

const MOTES = 900;      // sparks and glows of every fire at once, at most
const GOLD = new THREE.Color(0xffa840), LIME = new THREE.Color(0xb6f258), ICE = new THREE.Color(0x8cc4ff), WHITE = new THREE.Color(0xfff0d0), ORANGE = new THREE.Color(HUES.filled);
/** Chance's own table: number `k` of spark `i`, the same every time. */
const CHANCE = (() => { const rng = createRng(43); return Float32Array.from({ length: 4096 }, () => rng.range(0, 1)); })();
const chance = (i, k) => CHANCE[(i * 13 + k * 977) & 4095];

const _c = new THREE.Vector3(), _w = [0, 0, 0], _o = [0, 0, 0, 0, 0, 0], _m = [0, 0], _r = [0, 0], _s = {};
/** `n` sparks thrown off sheet `sheet` as it streams, `rate` of its length a second, as far as `out` off it. */
function strewn(put, sheet, t, n, rate, out, hue, k, fire) {
  for (let i = 0; i < n; i++) {
    sheet.lay(chance(i, 1), (chance(i, 2) + t * rate * (0.6 + 0.8 * chance(i, 3))) % 1, t, _o, fire);
    if (_o[3] > 0) put(_o[0] + (chance(i, 4) - 0.5) * out, _o[1] + (chance(i, 5) - 0.5) * out, _o[2] + (chance(i, 6) - 0.2) * out, 3 + 3 * chance(i, 7), hue, k * (0.5 + 0.5 * Math.sin(t * 9 + i) ** 2));
  }
}
/** What flies off each fire at second `t` of it, and burns where it comes from: `put(x, y, z, half its width, colour, how bright)`, in the fire's own frame. */
const SPARKS = {
  wall(put, t) { strewn(put, SHEETS.wall[0], t, 240, 0.25, 110, GOLD, 3); },
  arms(put, t) { for (const s of SHEETS.arms) strewn(put, s, t, 110, 0.5, 60, LIME, 2.4); },
  lid(put, t, fire) {
    const f = FIRE.lid, g = clamp(t / 0.3) * (1 - ease((t - f.warns) / 0.4)), fell = ease(t / f.warns); // rings of light fall from its rim, all round you, as far as its hem will
    if (g > 0) for (let q = 0; q < 6; q++) { const down = fell * (q / 5); for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * Math.PI; put(Math.cos(a) * f.r, Math.sin(a) * f.r, -f.from - ((fire?.deep ?? f.deep) - f.from) * down, 8, GOLD, 2.2 * g); } }
    if (t >= f.warns) strewn(put, SHEETS.lid[0], t, 240, 0.4, 70, GOLD, 2.6, fire);
  },
  face(put, t, fire) { strewn(put, SHEETS.face[0], t, 150, 0.6, 90, GOLD, 3, fire); },
  war(put, t, fire) { // the two banks of each river, from ship to ship, their lights running the way it will; and then what they fire
    const f = FIRE.war, k = clamp(t / 0.4) * (1 - ease((t - f.warns) / 0.3));
    RIVERS.forEach((w, n) => {
      if (fire.rivers && !fire.rivers[n]) return;
      if (k > 0) for (let i = 0; i < 90; i++) { const d = w.long * (((i >> 1) / 45 + t * 0.25) % 1), off = (i % 2 ? 1 : -1) * f.half; put(w.ax + w.x * d + w.nx * off, w.ay + w.y * d + w.ny * off, -WAR_DEEP, 11, n === 1 ? ICE : GOLD, 2.6 * k); }
      else strewn(put, SHEETS.war[n], t, 60, 0.9, 40, n === 1 ? ICE : GOLD, 3, fire);
    });
  },
  hollow(put, t) {
    const h = FIRE.hollow, g = clamp(t / h.warns) * (1 - ease((t - h.warns) / 0.3)); // rings of light where it will be
    if (g > 0) for (let q = 0; q < 9; q++) { barrelMid(150 + 270 * q, t + h.sways, _m); for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * Math.PI; put(_m[0] + Math.cos(a) * h.r, _m[1] + Math.sin(a) * h.r, -150 - 270 * q, 5, LIME, 1.5 * g); } }
    if (t < h.warns) return;
    strewn(put, SHEETS.hollow[0], t, 170, 0.7, 60, LIME, 2.4); },
  filled(put, t) {
    const f = FIRE.filled, full = ease(t / (f.warns - 0.25)) * (1 - ease((t - f.warns - f.comes - f.stands) / 0.4)), flicker = 0.88 + 0.12 * Math.sin(t * 31) * Math.sin(t * 17);
    put(0, 0, -240, 460 * full, ORANGE, 1.5 * full * flicker); // the hole fills with light before it burns, and spills over
    put(0, 0, -240, 190 * full, WHITE, 0.9 * full);
    if (full > 0) for (let i = 0; i < 90; i++) {
      const v = (chance(i, 2) + t * (0.5 + 0.4 * chance(i, 3))) % 1, a = chance(i, 5) * 2 * Math.PI, r = 150 * chance(i, 4);
      barrelMid(1500 * v, t + f.sways, _m);
      put(_m[0] + Math.cos(a) * r, _m[1] + Math.sin(a) * r, -1500 * v, 2.4 + 2.4 * chance(i, 6), GOLD, 3.6 * full * (1 - v));
    }
    strewn(put, SHEETS.filled[0], t, 170, 0.8, 90, GOLD, 3.4);
    barrelReach('filled', t, _r);
    if (_r[1] > 0 && _r[1] < f.long) { barrelMid(_r[1], t + f.sways, _m); put(_m[0], _m[1], -_r[1], 420, ORANGE, 0.8); } // its head
  },
  wheel(put, t, fire) { strewn(put, SHEETS.wheel[0], t, 260, 0.4, 80, GOLD, 2.8 * clamp(t / FIRE.wheel.warns), fire); },
  rope(put, t, fire) { // six thin lines where its beams will be, and their waist to be, before them
    const f = FIRE.rope, deep = fire.deep ?? 1000, k = clamp(t / 0.4) * (1 - ease((t - f.warns) / 0.3));
    for (let i = 0; i < 6; i++) {
      if (!(fire.spokes?.[i] ?? true)) continue;
      const hue = i === 0 ? GOLD : i % 2 ? LIME : ICE;
      if (k > 0) for (let n = 0; n < 40; n++) { ropeAt(i, ((n + t * 9) % 40) / 40, t, deep, _w); put(_w[0], _w[1], _w[2], 8, hue, 2.4 * k); }
      else for (let n = 0; n < 24; n++) { ropeAt(i, (chance(n, i) + t * 1.3) % 1, t, deep, _w); put(_w[0] + (chance(n, 4) - 0.5) * 50, _w[1] + (chance(n, 5) - 0.5) * 50, _w[2], 5, hue, 2.6); }
    }
    if (k > 0) for (let n = 0; n < 48; n++) { const a = (n / 48) * 2 * Math.PI; put(Math.cos(a) * f.waist, Math.sin(a) * f.waist, -deep, 6, LIME, 1.6 * k); }
  },
  cut(put, t) { // a thin line where the horn will pass, out from whom it is at; and then what flies off the cut
    const f = FIRE.cut, g = clamp(t / 0.5) * (1 - ease((t - f.warns - 0.1) / 0.3));
    if (g > 0) for (let n = 0; n < 120; n++) {
      const far = n < 60, v = (n % 60) / 59, a = CUT.back + (CUT.through - CUT.back) * v;
      cutArm(a, _c).multiplyScalar(far ? f.reach - 40 : f.from + 230);
      put(_c.x, _c.y, _c.z, far ? 9 : 6, ORANGE, 3 * clamp(g * 2.2 - Math.abs(v - 0.53) * 2.2));
    }
    if (t > f.warns) strewn(put, SHEETS.cut[0], t, 120, 0.05, 40, GOLD, 2.6);
  },
  ship(put, t, { long, ends }) { // two lines of light where she will come, running the way she will
    const g = clamp(t / 0.4) * (ends === undefined ? 1 - ease((t - FIRE.ship.warns - 0.6) / 0.5) : 0);
    if (g > 0) for (let i = 0; i < 96; i++) { const v = ((i >> 1) / 48 + t * 0.6) % 1; put(i % 2 ? 135 : -135, 0, -v * (long + 500), 8, ICE, 2.4 * g * (1 - 0.5 * v)); }
  },
  mill(put, t, fire) { // sparks off both its faces; as they clap, a flash all round, and what is thrown out from it
    const f = FIRE.mill, m = millAt(t, fire.wide ?? 1400, _s), hit = t - f.warns - f.shuts;
    if (!m.shut) { for (const s of SHEETS.mill) strewn(put, s, t, 110, 0.4, 70, GOLD, 2.6 * m.lit, fire); return; }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * Math.PI + chance(i, 1), age = hit - 0.02 * i; if (age > 0) put(Math.cos(a) * (430 + 180 * chance(i, 2)), Math.sin(a) * (430 + 180 * chance(i, 2)), -f.meet / 2, 90 + 520 * Math.min(0.5, age), i % 3 ? ORANGE : WHITE, 1.1 * Math.exp(-age * 5)); }
    strewn(put, SHEETS.mill[0], t, 200, 0.5, 120, GOLD, 3, fire);
  },
  geysers(put, t, { pillars, laid }) { // each plate glows before it goes, a thread of sparks up from it as high as the fire will stand; and then what the fire throws up
    const f = FIRE.geysers;
    for (let k = 0; k < laid; k++) {
      const s = pillarAt(k, t, _s), x = pillars[2 * k], y = pillars[2 * k + 1], g = clamp((s.age + f.shows) / 0.35) * (s.age < 0 ? 1 : s.lit);
      if (x >= NOWHERE || g <= 0) continue;
      put(x, y, -f.from - 12, 60 + 70 * clamp(1 + s.age), ORANGE, 1.3 * g);
      put(x, y, -f.from - 14, 34, WHITE, 0.8 * g * clamp(1.4 + s.age));
      if (s.age < 0) { for (let i = 0; i < 16; i++) { const v = (i / 16 + t * 0.8) % 1; put(x, y, -f.from - f.high * v, 7, GOLD, 2.6 * g * (1 - 0.6 * v)); } continue; }
      for (let i = 0; i < 20; i++) { const v = (chance(i, k) + t * 1.3) % 1, w = 150 * v; put(x + (chance(i, k + 20) - 0.5) * w, y + (chance(i, k + 40) - 0.5) * w, -f.from - f.high * s.tall * 1.12 * v, 5 * (1 - v) + 1.5, GOLD, 2.6 * s.lit); }
    }
  },
  lane(put, t, { long, far, ends, was }) { // what streams off its coat as it goes
    if (t < FIRE.lane.warns) return;
    const k = 1 - ease((t - (ends ?? Infinity)) / 0.35), quick = clamp((far - was) / 20);
    for (let i = 0; i < 150; i++) { const a = chance(i, 1) * 2 * Math.PI, v = (chance(i, 2) + t * 2) % 1, r = FIRE.lane.half * (0.85 + 0.25 * chance(i, 3)); put(Math.cos(a) * r, Math.sin(a) * r, -Math.min(long, far) + 700 * v, 7 * (1 - v) + 2, i % 3 ? GOLD : ORANGE, 3 * k * (0.3 + 0.7 * quick) * (1 - v)); }
  },
  petals(put, t) { // six roots of light; then what falls from each as it comes down
    const f = FIRE.petals, s = petalsAt(t, _s), g = clamp(t / f.warns) * (1 - ease((t - f.warns) / 0.8));
    if (g > 0) for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3 + f.turns * t; for (let i = 0; i < 12; i++) { const v = i / 12 * 0.42; petalLine(v, _m); put(Math.cos(a) * _m[0], Math.sin(a) * _m[0], -_m[1], (i ? 9 : 130), i ? GOLD : ORANGE, (i ? 2.4 * clamp(g * 1.6 - v) : 1.2 * g)); } }
    if (s.lit > 0) for (const sheet of SHEETS.petals) strewn(put, sheet, t, 115, 0.3, 70, GOLD, 2.8);
  },
  whole(put, t, fire) { // two rings of light, where its ring will shut; and then what the burst throws out
    const f = FIRE.whole, w = wholeAt(t, _s), g = clamp((t - 0.1) / 0.5) * (1 - ease((t - f.shut) / 0.4));
    if (g > 0) for (const r of [f.ring - 120, f.ring + 210]) for (let i = 0; i < 150; i++) { const a = (i / 150 + t * 0.02) * 2 * Math.PI; if (!inGap(a, fire.gone, 0, 0)) put(Math.cos(a) * r, Math.sin(a) * r, 0, 11, ORANGE, 3 * g * (0.75 + 0.25 * Math.sin(t * 14))); }
    if (t > f.shut && !w.burst) put(0, 0, -160, 300 + 700 * w.lit, GOLD, 1.3 * w.lit);
    if (w.burst) { const age = t - f.bursts; put(0, 0, 0, 1900, WHITE, 1.3 * Math.exp(-age * 5)); put(0, 0, 0, 800, GOLD, 0.9 * Math.exp(-age * 1.3)); }
    if (t > f.shut) strewn(put, SHEETS.whole[0], t, 260, 0.3, 110, GOLD, 3, fire);
  },
  slot(put, t) { // the bursts its floor and its ceiling are made of, each a place of its own, over and over
    const f = FIRE.slot, s = slotAt(t, _s), long = 0.62, k = 1 - ease((t - f.ends + 0.4) / 0.4), c = Math.cos(s.roll), q = Math.sin(s.roll), g = clamp(t / 0.4) * (1 - ease((t - f.warns - 0.2) / 0.3));
    if (g > 0) for (const side of [1, -1]) for (let i = -4; i <= 4; i++) for (let n = 0; n < 24; n++) { const x = i * 170, y = side * s.high; put(x * c - y * q, x * q + y * c, -f.from - 72 * n, 8, ORANGE, 2.6 * g); } // two flat grids, where it will be
    for (let i = 0; i < 90; i++) {
      const start = f.warns + 0.55 * chance(i, 1), n = Math.floor((t - start) / long);
      if (n < 0) continue;
      const v = (t - start) / long - n, size = 62 + 46 * chance(i, n + 2), side = i % 2 ? 1 : -1, x = (chance(i, n + 20) * 2 - 1) * 900, y = side * (s.high + size * 0.55 + 20 * chance(i, n + 8)), z = -(f.from + f.long * chance(i, n + 50) * s.laid);
      const X = x * c - y * q, Y = x * q + y * c;
      put(X, Y, z, size * (0.5 + 0.8 * v), i % 5 ? ORANGE : GOLD, 0.9 * k * (1 - v) ** 1.3);
      put(X, Y, z, size * 0.26, WHITE, 1.8 * k * clamp(1 - v * 2.6));
      for (let e = 0; e < 4; e++) { const far = size * 1.3 * Math.sqrt(v), a = chance(i, n + e) * 2 * Math.PI, u = chance(e, i) * 2 - 1, w = Math.sqrt(1 - u * u); put(X + Math.cos(a) * w * far, Y + Math.sin(a) * w * far, z + u * far, 2.7, GOLD, 3.8 * k * (1 - v)); }
    }
  },
};
const MOTE_VERTEX = `
attribute vec4 at; attribute vec3 hue; varying vec2 vAt; varying vec3 vHue;
void main() { // at: its middle, and half its width; never drawn under a pixel or two, but dimmer
  vec4 mid = modelViewMatrix * vec4(at.xyz, 1.0);
  float least = 0.0009 * -mid.z, wide = max(at.w, least);
  vAt = position.xy; vHue = hue * min(1.0, at.w / least + 0.2) * smoothstep(4.0, ${NEAR.toFixed(1)}, length(mid.xyz));
  mid.xy += position.xy * wide;
  gl_Position = projectionMatrix * mid;
}`;
const MOTE_FRAGMENT = 'uniform sampler2D map; varying vec2 vAt; varying vec3 vHue; void main() { gl_FragColor = vec4(vHue * texture2D(map, vAt * 0.5 + 0.5).a, 1.0); }';
function createMotes() {
  const geometry = new THREE.InstancedBufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 1, 2, 0, 2, 3]);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MOTES * 4), 4).setUsage(THREE.DynamicDrawUsage), hue = new THREE.InstancedBufferAttribute(new Float32Array(MOTES * 3), 3).setUsage(THREE.DynamicDrawUsage), _v = new THREE.Vector3();
  geometry.setAttribute('at', at).setAttribute('hue', hue);
  const material = new THREE.ShaderMaterial({ uniforms: { map: { value: glowTexture() } }, vertexShader: MOTE_VERTEX, fragmentShader: MOTE_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false, renderOrder: 4, visible: false });
  let n = 0, fire = null;
  const put = (x, y, z, wide, colour, k) => {
    if (n === MOTES || k <= 0.01 || wide <= 0) return;
    _v.set(x, y, z).applyQuaternion(fire.turn).add(fire.at);
    at.setXYZW(n, _v.x, _v.y, _v.z, wide);
    hue.setXYZ(n++, colour.r * k, colour.g * k, colour.b * k);
  };
  return {
    mesh,
    begin() { n = 0; },
    of(f, t) { fire = f; SPARKS[f.kind](put, t, f); },
    end() { geometry.instanceCount = n; mesh.visible = n > 0; if (n) at.needsUpdate = hue.needsUpdate = true; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

/** The Gate's fires, in `group`'s frame, which is the world's. */
export function createGateFire(group) {
  const map = grain(), pools = Object.fromEntries(Object.entries(SHEETS).map(([kind, specs]) => [kind, Array.from({ length: kind === 'cut' ? CUTS : AT_ONCE }, () => specs.map((s) => sheetOf(s, map, s.hue ?? HUES[kind])))])), used = {};
  const all = Object.values(pools).flat(2);
  const motes = createMotes();
  for (const s of [...all, motes]) group.add(s.mesh);
  return {
    /** This frame's: `fires`, each `{ kind, t, at, turn }`, drawn `late` seconds before the sim's own time. */
    draw(fires, late) {
      for (const k in pools) used[k] = 0;
      for (const s of all) s.mesh.visible = false;
      motes.begin();
      for (const f of fires) {
        const { kind, t, at, turn } = f, set = pools[kind][used[kind]++];
        if (!set || t - late <= 0) continue;
        motes.of(f, t - late);
        for (const s of set) {
          s.lay(t - late, f);
          s.mesh.position.copy(at);
          s.mesh.quaternion.copy(turn);
          s.mesh.visible = true;
        }
      }
      motes.end();
    },
    dispose() { for (const s of [...all, motes]) { group.remove(s.mesh); s.dispose(); } map.dispose(); },
  };
}
