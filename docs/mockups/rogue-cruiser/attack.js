// G's attack as a film (sheet-3.js), and what its pictures share with it. Told as you fly it: your ship stays by the middle, nose to -z, and all
// else comes and goes past it. Each scene is a function of its own second, in the world's units.
import * as THREE from 'three';
import { FX, burst, put } from '../starwake-boss/fx.js';
import { UNIT } from './parts.js';
import { MUZZLE } from './hot.js';
import { FIN, FINS, GUNS, PORT, PORTS, finAt, finModel, gunAt, stepOf } from './cleaver.js';
import { CLEAVER, DARK } from './models.js';

const raider = (role, side) => ({ name: `${side} ${role}`, show: { kind: 'raider', role, side } });
export const MODELS = [...CLEAVER, ...DARK, FX, ...['dart', 'strafer', 'gunboat', 'reaver'].map((r) => raider(r, 'rogue')), ...['dart', 'strafer', 'frigate'].map((r) => raider(r, 'compact')), ...['dart', 'gunboat', 'frigate'].map((r) => raider(r, 'hegemony'))];

export const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
export const ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export const V = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
/** Through `keys` ([[second, value or place], ...]), smoothly. */
export const go = (keys, t) => { const i = Math.max(0, keys.findLastIndex(([at]) => at <= t)), [t0, a] = keys[i], [t1, b] = keys[i + 1] ?? keys[i], u = t1 > t0 ? ease(t0, t1, t) : 0; return Array.isArray(a) ? a.map((v, k) => v + (b[k] - v) * u) : a + (b - a) * u; };
/** The cruiser at `at`, turned, with `state` as cleaver.js `riders` has it. */
export const big = (at, turn, state) => ({ model: `cleaver ${stepOf('hull', state.heat ?? 0)}`, at, yaw: 0, ...turn, state });
export const you = (at, turn = {}, burn = 4) => ({ model: 'your ship', at, yaw: 0, ...turn, state: { burn, boost: burn > 6 ? 1 : 0.3 } });
/** Places and ways in the drawing of the thing `t`, in the world. */
function inside({ at, yaw = 0, pitch = 0, roll = 0 }) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
  return { q, at: (p) => V(at, new THREE.Vector3(...p).multiplyScalar(UNIT).applyQuaternion(q).toArray()), way: (d) => new THREE.Vector3(...d).applyQuaternion(q).toArray() };
}
/** The end of fin `i` of cruiser `c` and its ports: where each is and which way it looks, a little spread. */
function ports(c, i) {
  const { act = 1, fins = [] } = c.state, f = finAt(i, act, fins[i]?.p ?? act), s = inside(c), out = new THREE.Vector3(0, 0, -1).applyQuaternion(f.q), wide = new THREE.Vector3(1, 0, 0).applyQuaternion(f.q);
  const tip = V(f.at, out.toArray(), FIN.long * f.scale[2] + 0.6);
  return PORTS.map((x) => ({ at: s.at(V(tip, wide.toArray(), x)), way: s.way(out.clone().addScaledVector(wide, x * 0.045).normalize().toArray()) }));
}
const PACE = 300;
/** What fin `i` of `c` threw `age` seconds ago, from where it stood then: four ports, three slugs each, none wider than its port. */
export function throws(fx, c, i, age, reach = 520) {
  if (age < 0 || age > 2.2) return;
  const state = { ...c.state, fins: c.state.fins?.map((f, k) => (k === i ? { ...f, p: 1.72 } : f)) ?? [] }; state.fins[i] ??= { p: 1.72 };
  ports({ ...c, state }, i).forEach(({ at, way }, n) => {
    if (age < 0.16) put(fx, 'glow', [at, 9 * (1 - age / 0.2), 0xffb050, 1.5]);
    for (let k = 0; k < 3; k++) {
      const far = (age - k * 0.13 - n * 0.012) * PACE; if (far < 0 || far > reach) continue;
      const left = 1 - (far / reach) ** 3, p = V(at, way, far + 8);
      put(fx, 'bolt', [p, way, PORT * UNIT * 0.95, 20, 0xff8a30, 1.1 * left]); put(fx, 'glow', [p, 5, 0xff6a18, 0.3 * left]);
    }
  });
}
/** Its stolen guns, out and looking ahead: each kind's own shot, `t` its clock. */
export function gunfire(fx, c, t, reach = 700, beam = reach) {
  const s = inside(c);
  GUNS.forEach((g, n) => {
    const gap = { hegemony: 0.9, compact: 1.4, bloom: 0.7 }[g.kind], m = MUZZLE[g.kind], bore = m.r * g.s * UNIT, way = s.way([-g.side * 0.045, 0, -1]), since = ((t + n * 0.31) % gap + gap) % gap, f = gunAt(g);
    m.at.forEach(([x, y, z], j) => {
      const p = s.at(V(f, [x, y, z], g.s));
      if (since < 0.1) put(fx, 'glow', [p, bore * 3, { hegemony: 0xff8a2a, compact: 0x4fa8ff, bloom: 0x8dff4a }[g.kind], 1.4 * (1 - since * 8)]);
      if (g.kind === 'compact') { if (since < 0.22) put(fx, 'beam', [p, V(p, way, beam), bore * 0.42, 0x4fa8ff, 1 - since * 3]); return; }
      for (let far = since * 520 + j * 9; far < reach; far += gap * 520) if (far > 4) put(fx, 'bolt', [V(p, way, far), way, bore * 0.75, g.kind === 'bloom' ? bore * 3 : bore * 6, g.kind === 'bloom' ? 0x8dff4a : 0xff8a2a, g.kind === 'bloom' ? 0.7 : 1.2]);
    });
  });
}
/** Small guns: `n` shots a second from `from` to `to`, on the clock `t`. */
export function pepper(fx, from, to, t, { every = 0.16, speed = 620, wide = 0.5, long = 11, hex = 0x6fc4ff, spread = 5, salt = 0, on = 1 } = {}) {
  const d = V(to, from, -1), far = Math.hypot(...d), way = d.map((v) => v / far);
  for (let k = Math.floor((t - far / speed) / every); k <= t / every; k++) { const age = t - k * every; if (age < 0 || age * speed > far || hash(k, salt + 40) > on) continue; put(fx, 'bolt', [V(V(from, way, age * speed), [hash(k, salt) - 0.5, hash(k, salt + 1) - 0.5, 0], spread * age * speed / far), way, wide, long, hex, 1.8]); }
}
/** Dust going by, so that all this is seen to be moving, `speed` along +z. */
function dust(fx, t, speed, about = [0, 0, 0], n = 46) {
  for (let i = 0; i < n; i++) { const a = hash(i, 2) * 6.28, r = 26 + 150 * hash(i, 3), z = ((hash(i, 4) * 700 + t * speed) % 700) - 560; put(fx, 'line', [V(about, [Math.cos(a) * r, Math.sin(a) * r, z]), V(about, [Math.cos(a) * r, Math.sin(a) * r, z - speed * 0.02]), 0.11, 0x9fb4d8, 0.5]); }
}
const scene = (things, fx, view, t) => ({ things: [...things, { model: 'fx', at: [0, 0, 0], state: { fx: { ...fx, time: t } } }], ...view });
/** All of `shot` turned `yaw` round, so that the planet stands where it is wanted. */
function turned({ things, eye, look, ...rest }, yaw) { const c = Math.cos(yaw), n = Math.sin(yaw), r = ([x, y, z]) => [x * c + z * n, y, z * c - x * n]; return { ...rest, things: things.map((o) => ({ ...o, at: r(o.at), yaw: (o.yaw ?? 0) + yaw })), eye: r(eye), look: r(look) }; }
/** Smoke and fire out of something hurt, trailing aft. */
function trail(fx, p, t, size, n = 12, back = [0, 0.1, 1], salt = 0) { for (let i = 0; i < n; i++) { const age = (t * 1.6 + i / n * 1.6 + salt) % 1.6; put(fx, 'smoke', [V(V(p, back, age * size * 5), [hash(i, 8) - 0.5, hash(i, 9) - 0.5, 0], size * age), size * (0.5 + age), age < 0.25 ? 0xb06a30 : 0x2b2a2c, 0.6 * (1 - age / 1.6), i]); } put(fx, 'glow', [p, size * (1.3 + 0.3 * Math.sin(t * 31)), 0xff7a28, 1]); }

// ---------- 1. cold, at the edge ----------
const FAR = [104, 60, -720], SMALL = 0.26; // by the planet's dark rim: drawn small and nearer, for the planet of a picture stands close
export function edge(t, { lit = 2.6 } = {}) {
  const fx = {}, on = Math.max(0, t - lit), yaw = 1.75 + 0.75 * ease(0.3, 2, on), hurt = [-22 + t, 15, -150 + t * 2], foe = [[-64, 24, -190], [40, 4, -210], [-34, -12, -240]].map((p, i) => V(p, [Math.sin(t * 0.9 + i * 2) * 9, Math.cos(t * 0.7 + i) * 5, 0])), ally = [38, -12, -110 - t * 6];
  const wake = Math.min(DARK.length - 1, Math.ceil(on / 0.14)), act = ease(0.8, 1.9, on), cold = { model: DARK[wake].name, at: FAR, yaw, scale: SMALL, state: { act, burn: on > 0 ? 3 : 0 } };
  const s = inside(cold), far = (p) => V(FAR, V(s.at(p), FAR, -1), SMALL), k = ease(0, 0.4, on);
  put(fx, 'glow', [far([3.4, 8, -27]), 1.3 + 3 * k, 0xffd9a0, 0.6 + 0.8 * k]); // the slit of its bridge, all there is of it
  if (on > 0) { put(fx, 'glow', [far([0, 0, 40]), 22 * k, 0xff6a20, 1.1]); for (const [i, f] of FINS.entries()) put(fx, 'glow', [far(V(finAt(i, act, act).at, [f.s * 6, 0, 8])), 9 * act, 0xff7a28, 0.7]); }
  trail(fx, hurt, t, 3, 10, [0.3, 0.2, 1]);
  pepper(fx, foe[0], hurt, t, { hex: 0xffa040, salt: 1, on: 0.6 }); pepper(fx, foe[1], ally, t, { hex: 0xffa040, salt: 2, on: 0.5 }); pepper(fx, hurt, foe[2], t, { salt: 3, on: 0.5 }); pepper(fx, [0, 0, -8], foe[0], t, { salt: 4, on: 0.75 }); pepper(fx, ally, foe[1], t, { salt: 5, on: 0.6 });
  return turned(scene([cold, you([0, 0, 0], { yaw: 0.14, roll: 0.12 * Math.sin(t) }), { model: 'compact frigate', at: hurt, yaw: 0.9, roll: 0.25, state: { burn: 2 } }, { model: 'compact strafer', at: ally, yaw: -0.4, state: { burn: 4 } }, { model: 'hegemony gunboat', at: foe[0], yaw: 3.6, state: { burn: 3 } }, { model: 'hegemony frigate', at: foe[1], yaw: 2.7, state: { burn: 3 } }, { model: 'hegemony dart', at: foe[2], yaw: 3.2, state: { burn: 3 } }], fx, { eye: [5, 6, 32], look: [4, 6, -100], fov: 48 }, t), EDGE_TURN);
}
const EDGE_TURN = 1.32;

// ---------- 2. it lights and parts, from beside it ----------
const START = [0, 1, 4, 5, 2, 3, 6]; // the order its fins are thrown out in
export function lights(t) {
  const fx = {}, act = ease(0.9, 2.2, t), heat = ease(0.2, 3.4, t) * 0.75, off = ease(2.7, 3.9, t), at = [0, 0, -520 * off * off];
  const fins = FINS.map((_, i) => { const k = START.indexOf(i) * 0.13; return { p: ease(1.5 + k, 2.1 + k, t) * (1 + 0.2 * Math.sin(Math.min(1, Math.max(0, (t - 2.1 - k) / 0.4)) * Math.PI)), h: heat * ease(1.6 + k, 3.4 + k, t) }; });
  const c = big(at, { roll: -0.12 * act }, { act, heat, fins, burn: 1 + 3 * ease(0.2, 1, t) + 5 * off });
  return turned(scene([c], fx, { eye: V([250, 96, -260], [-40 * ease(0, 3.9, t), -30 * ease(0, 3.9, t), 0]), look: [0, 0, -30 - 160 * off * off], fov: 48 }, t), 0);
}

// ---------- 3. the chase, looked back on ----------
export function chase(t) {
  const fx = {}, z = go([[0, 620], [2.6, 285], [4.2, 255]], t), way = Math.sin(t * 1.7) * 13, me = [way + 4, -2 + 4 * Math.sin(t * 2.3), 0];
  const heat = 0.55 + 0.4 * ease(0, 4, t), c = big([go([[0, -50], [2, 0], [4.2, way * 0.6]], t), 14, z], { roll: 0.06 * Math.sin(t * 1.3) }, { act: 1, heat, burn: 7, fins: FINS.map((_, i) => ({ h: Math.min(1, heat - 0.25 + 0.3 * hash(i, 5) + 0.05 * t) })) });
  gunfire(fx, c, t, 620, z - 70); dust(fx, -t, 420, [0, 0, 250]);
  return scene([c, you(me, { roll: -Math.cos(t * 1.7) * 0.5 }, 8)], fx, { eye: [21, 12, -45], look: [-2, 7, 120], fov: 50 }, t);
}

// ---------- 4. beside it: the fins throw, one after another ----------
const ORDER = [[0, 3.7], [1, 2.7], [2, 1.3], [3, 4.8]]; // which fin of its right flank, and when
/** A fin's heat and stand `t` seconds in, that throws at `at`. */
const finOf = (t, at, from = 0.35) => { const age = t - at; return age < 0 ? { h: from + (1 - from) * ease(-2, -0.25, age), p: 1 - 0.22 * ease(-0.4, -0.06, age) + 0.72 * ease(-0.06, 0, age) } : { h: 0.1 + 0.9 * (1 - ease(0, 0.6, age)), p: 1 + 0.72 * (1 - ease(0.25, 1, age)) }; };
export function beside(t) {
  const fx = {}, at = [-212, -34, -34 + 26 * ease(0, 1.6, t)], fins = [0, 1, 2, 3].map((i) => finOf(t, ORDER[i][1], [0.12, 0.3, 0.7, 0.05][i]));
  const c = big(at, { roll: 0.05 }, { act: 1, heat: 0.8, burn: 6, fins });
  for (const [i, when] of ORDER) throws(fx, c, i, t - when, 460);
  const me = go([[0, [-14, -22, 72]], [1.7, [-16, -26, 62]], [2.5, [-36, 4, 34]], [4.6, [-40, 2, 30]], [6.2, [-36, 5, 24]]], t), drop = ease(1.5, 1.9, t) * (1 - ease(1.9, 2.5, t));
  pepper(fx, V(me, [0, 0, -6]), inside(c).at([20, 8, -34]), t, { every: 0.2, speed: 420, on: t > 2.7 && t < 5.4 ? 0.8 : 0 }); dust(fx, t, 380);
  return scene([c, you(me, { roll: 0.1 + drop * 0.9, pitch: drop * 0.4 }, 6)], fx, { eye: V(me, [4, 8, 32]), look: V(me, [-21, 0, -9]), fov: 64 }, t);
}

// ---------- 5. you brake, and it brakes with you ----------
const BRAKE = 1.5;
export function brakes(t) {
  const fx = {}, z = go([[0, 60], [BRAKE, -330], [2.5, -345], [4.6, -300]], t), slam = ease(BRAKE - 0.1, BRAKE + 0.16, t), x = go([[0, -210], [0.8, -195], [BRAKE, -110], [3, -62], [4.6, -56]], t);
  const fins = FINS.map((_, i) => ({ p: 1 + slam * (1 + 0.1 * Math.sin((t - BRAKE) * 26) * Math.exp(-Math.max(0, t - BRAKE) * 5)), h: 0.12 + (0.55 + 0.3 * hash(i, 3)) * (1 - ease(BRAKE, BRAKE + 0.7, t)) }));
  const c = big([x, 2, z], { pitch: 0.03 * slam, yaw: -0.2 * ease(BRAKE, 3, t) }, { act: 1, heat: 0.95, burn: 7 * (1 - slam), fins }), age = t - BRAKE;
  if (age > 0 && age < 1) FINS.forEach((_, i) => ports(c, i).forEach(({ at, way }, n) => { for (let k = 0; k < 2; k++) { const f = age * (90 + 40 * hash(n, i)) + k * 6; put(fx, 'glow', [V(at, V(way, [0, 0, -1.2 * age]), f), 5 + 12 * age, 0xff7424, 0.8 * (1 - age)]); } }));
  const s = inside(c), hot = ease(BRAKE, BRAKE + 0.5, t); for (const p of [[0, -2.8, 32], [0, 7.6, 33]]) put(fx, 'glow', [s.at(p), p[1] < 0 ? 46 : 26, 0xff8a30, 0.75 * hot * (1 + 0.1 * Math.sin(t * 40))]);
  dust(fx, t < BRAKE - 0.8 ? t : BRAKE - 0.8 + ease(BRAKE - 0.8, BRAKE + 0.6, t) * 0.7, 380);
  return scene([c, you([0, -2, 0], { pitch: 0.16 * (ease(0.4, 0.8, t) - ease(1.4, 2, t)) }, 8 * (1 - ease(0.4, 0.7, t)))], fx, { eye: [11, 12, 46], look: [go([[0, -30], [BRAKE, -20], [3, -12]], t), 3, -90], fov: 52 }, t);
}

// ---------- 6. a fin shot off, and what it hits ----------
const OFF = 1.5, HIT = 2.9, LOST = 2;
export function shotOff(t) {
  const fx = {}, c0 = { act: 1, heat: 0.9 - 0.1 * ease(0, 3, t), burn: 1.5 }, at = [-26, 2, -330 + 10 * t], base = finAt(LOST, 1, 2);
  const fins = FINS.map((_, i) => ({ p: 2 - 0.12 * ease(OFF, OFF + 0.1, t) * (1 - ease(OFF + 0.1, OFF + 0.6, t)), h: i === LOST ? 0.3 + 0.55 * ease(0.2, OFF, t) : 0.12 + 0.12 * ease(0, 4, t), gone: i === LOST && t >= OFF }));
  const c = big(at, { roll: -0.09 * ease(OFF, OFF + 0.3, t), yaw: -0.1 * ease(OFF, OFF + 1, t) }, { ...c0, fins }), s = inside(c), hinge = s.at(base.at), aim = V(hinge, [16, 3, 8]), age = t - OFF, me = go([[0, [0, -2, 0]], [4.2, [16, -3, -10]]], t);
  pepper(fx, V(me, [2.4, 0, -6]), aim, t, { every: 0.075, spread: 7, on: t < OFF ? 1 : 0, wide: 0.6 }); pepper(fx, V(me, [-2.4, 0, -6]), aim, t, { every: 0.075, spread: 7, salt: 9, on: t < OFF ? 1 : 0, wide: 0.6 });
  if (t > 0.6 && t < OFF) put(fx, 'glow', [aim, 9 + 5 * hash(Math.floor(t * 30)), 0xffc890, 1.3]);
  const things = [c, you(me, { roll: -0.16 * ease(0, 1, t) }, 4)], dart = go([[0, [176, 52, -290]], [HIT, [130, 36, -166]], [4.2, [176, 58, -160]]], t), when = t - HIT;
  if (age >= 0) {
    const from = V(hinge, [40, 6, 0]), p = age < HIT - OFF ? V(from, V([104, 24, -170], from, -1), age / (HIT - OFF)) : V([104, 24, -170], [16, -26, 10], when), h = 0.85 - 0.3 * ease(0, 3, age);
    things.push({ model: finModel(LOST, h), at: p, yaw: 1.2 + age * 1.9, pitch: age * 3.1, roll: age * 1.1, state: {} });
    burst(fx, hinge, age, 34, 3); put(fx, 'glow', [p, 34, 0xff7a28, 0.5]);
    for (let i = 0; i < 16; i++) { const back = age - i * 0.035; if (back > 0 && back < HIT - OFF) put(fx, 'ember', [V(V(from, V([104, 24, -170], from, -1), back / (HIT - OFF)), [hash(i, 1) * 8 - 4, hash(i, 2) * 8 - 4, 0]), 1.1, 0xff8a30, 2 * (1 - i / 16)]); }
    trail(fx, hinge, t, 7, 10, [0.2, 0.2, 1]);
  }
  things.push({ model: 'rogue reaver', at: dart, yaw: Math.PI - 0.5 + 2 * Math.max(0, when), roll: 0.3 + 3 * Math.max(0, when), state: { burn: when < 0 ? 6 : 0 } });
  if (when < 0) pepper(fx, dart, me, t, { every: 0.3, hex: 0xffd23a, salt: 14, on: 0.7, wide: 0.3, long: 7 }); else { burst(fx, [122, 34, -160], when, 30, 8); trail(fx, dart, t, 4, 10, [0.2, 0.3, 0.6]); }
  return scene(things, fx, { eye: V(me, [12, 13, 47]), look: [go([[0, -10], [OFF, 12], [4.2, 26]], t), 5, -110], fov: 56 }, t);
}

// ---------- 7. it runs ----------
export function runs(t) {
  const fx = {}, off = ease(0.2, 3.4, t), act = 1 - ease(0.4, 1.5, t), c = big([20 + 420 * off, 10 + 150 * off, -330 - 2300 * off * off], { yaw: -0.24 - 0.1 * off, roll: -0.35 * ease(0, 1, t) }, { act, heat: 0.95 - 0.4 * off, burn: 3 + 7 * ease(0, 0.5, t), fins: FINS.map((_, i) => ({ h: 0.4 - 0.2 * off, p: act * (2 - ease(0, 0.4, t)), gone: i === LOST })) }), s = inside(c);
  trail(fx, s.at(finAt(LOST, act, act).at), t, 11, 18, [-0.15, -0.05, 1.3]); put(fx, 'glow', [s.at([0, -2, 62]), 40, 0xff5a20, 0.9]);
  const me = [16, -3, -10]; pepper(fx, V(me, [0, 0, -6]), s.at([0, 0, 40]), t, { on: t < 1.6 ? 0.8 : 0 }); dust(fx, t, 160 + 200 * off);
  return scene([c, you(me, { yaw: -0.1 * off, roll: -0.2 * off }, 6)], fx, { eye: V(me, [12, 13, 47]), look: [26 + 14 * off, 6 + 5 * off, -110], fov: 56 }, t);
}

// ---------- with the gang (a picture) ----------
export function gang() {
  const fx = {}, c = big([64, 44, -330], { yaw: Math.PI - 0.2, roll: 0.06, pitch: -0.1 }, { act: 0.75, heat: 0.6, burn: 6, fins: FINS.map((_, i) => ({ p: 0.85, h: 0.4 + 0.4 * hash(i, 6) })) });
  const crew = [['rogue dart', [-8, 20, -24], 0.5], ['rogue dart', [-27, 17, -16], -0.6], ['rogue strafer', [-17, 6, -6], 0.2], ['rogue gunboat', [30, 0, -18], -0.2], ['rogue reaver', [-30, 27, -46], 0.1], ['rogue dart', [60, 21, -60], 0.4]];
  crew.forEach(([, p], i) => { if (i !== 4) pepper(fx, V(p, [0, 0, 5]), [3, -1, 12], 5 + i * 0.7, { every: 0.22, hex: 0xffd23a, salt: i, on: 0.5, spread: 9, wide: 0.22, long: 5 }); });
  return scene([c, you([4, 1, 4], { roll: 0.2 }, 6), ...crew.map(([model, at, roll]) => ({ model, at, roll, yaw: Math.PI + at[0] * 0.003, state: { burn: 6 } }))], fx, { eye: [7, 6, 36], look: [2, 14, -100], fov: 54 }, 0);
}
export const FILM = [
  ['Cold, at the edge', edge, 3.8], ['It parts, and heats', lights, 3.7], ['Its guns look ahead', chase, 4], ['Beside a dark fin: safe', beside, 6.2], ['You brake. So does it', brakes, 4.3], ['A fin shot off', shotOff, 4], ['Hurt, it runs', runs, 3],
];
