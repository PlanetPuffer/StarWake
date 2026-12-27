// The page side of draw.mjs: the ground war's scenes, stood on the game's own planet (scripts/studio/yard.js takes the picture). A scene is laid out in a
// field's own terms: `u` along it, away from you, `v` across it, `up` over the ground there. What burns, smokes and is fired is drawn for the picture.
import '../../../scripts/studio/yard.js';
import * as THREE from 'three';
import { createDome } from '../../../src/render/base/smoke.js';

const BLUE = [0.45, 0.95, 2.6], ORANGE = [2.9, 1.05, 0.25], SMOKE = [0.09, 0.085, 0.08], GREY = [0.42, 0.4, 0.38];
let O = null, dir = null, extras = null, rnd = null;
const seeded = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const terrain = () => starwake.sim.terrain;
const spot = (u, v) => [O[0] + u * dir[0] - v * dir[1], O[1] + u * dir[1] + v * dir[0]];
const high = (u, v) => terrain().surfaceAt(...spot(u, v));
const place = (u, v, up = 0) => { const [x, z] = spot(u, v); return new THREE.Vector3(x, terrain().surfaceAt(x, z) + up, z); };
/** The field for a scene: the strip `long` by `wide` with the gentlest ground, looking the way the light flatters. */
function lay(long, wide, seed = 7) {
  const r = seeded(seed), t = terrain(), sun = t.plan.sunAzimuth;
  const kept = starwake.sim.clearings, domes = starwake.sim.domes;
  let best = null;
  for (let k = 0; k < 900; k++) {
    const a = r() * Math.PI * 2, d = [Math.cos(a), Math.sin(a)], o = [(r() - 0.5) * 2200, (r() - 0.5) * 2200];
    if (Math.max(Math.abs(o[0] + d[0] * long), Math.abs(o[1] + d[1] * long)) > 1700) continue;
    const within = (c, r) => { const x = c.x - o[0], z = c.z - o[1], u = x * d[0] + z * d[1], v = z * d[0] - x * d[1]; return u > -r - 60 && u < long + 200 + r && Math.abs(v) < wide / 2 + r + 60; };
    let bad = kept.filter((c) => within(c, c.r)).length * 6 + domes.filter((m) => { const x = m.center.x - o[0], z = m.center.z - o[1], u = x * d[0] + z * d[1]; return u > -200 && u < 1700 && Math.abs(z * d[0] - x * d[1]) < 400 + u * 0.6; }).length * 60, lo = 1e9, hi = -1e9;
    for (let u = 0; u <= long; u += 45) for (let v = -wide / 2; v <= wide / 2; v += 45) {
      const x = o[0] + u * d[0] - v * d[1], z = o[1] + u * d[1] + v * d[0], h = t.surfaceAt(x, z);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      bad += Math.max(0, Math.hypot(t.surfaceAt(x + 12, z) - h, t.surfaceAt(x, z + 12) - h) / 12 - 0.16) + (t.liquidAt(x, z) ? 1 : 0);
    }
    const lit = Math.abs(Math.cos(Math.atan2(d[1], d[0]) - sun)); // the sun from the side
    const cost = bad + (hi - lo) * 0.06 + lit * 5;
    if (!best || cost < best.cost) best = { cost, o, d, hi: hi - lo };
  }
  O = best.o; dir = best.d;
}

// ---------- smoke, dust, fire and shot ----------
let soft = null;
const softly = () => (soft ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = seeded(5); for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = r() * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = 12 + r() * 18, f = g.createRadialGradient(x, y, 0, x, y, s), k = 205 + Math.round(r() * 50); f.addColorStop(0, `rgba(${k},${k},${k},.2)`); f.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = f; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })());
function puff(at, size, colour, alpha, add = false) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softly(), color: new THREE.Color(...colour), opacity: alpha, transparent: true, depthWrite: false, rotation: rnd() * 6.28, fog: !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.position.copy(at); m.scale.setScalar(size); m.renderOrder = add ? 7 : 6; extras.add(m);
}
const wind = () => { const w = terrain().plan.wind; return [Math.cos(w), Math.sin(w)]; };
function column(u, v, tall, wide, colour = SMOKE, alpha = 0.6) {
  const [wx, wz] = wind(), foot = place(u, v, 2), n = Math.round(14 + tall / 9);
  for (let i = 0; i < n; i++) { const t = i / n, lean = tall * 0.6 * t ** 1.4; puff(new THREE.Vector3(foot.x + wx * lean + (rnd() - 0.5) * wide * t, foot.y + tall * t, foot.z + wz * lean + (rnd() - 0.5) * wide * t), wide * (0.45 + 1.5 * t) * (0.8 + rnd() * 0.5), colour.map((c) => c * (1 + 1.3 * t)), alpha * (1 - 0.75 * t)); }
}
function fire(u, v, size, up = 0) { const p = place(u, v, up); for (let i = 0; i < 9; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * size * 0.8, rnd() * size * 0.9, (rnd() - 0.5) * size * 0.8)), size * (0.5 + rnd() * 0.6), i < 4 ? [2.6, 1.5, 0.6] : [1.9, 0.55, 0.1], 0.75, true); }
function burst(u, v, up, size = 14) { const p = place(u, v, up); for (let i = 0; i < 9; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * size, (rnd() - 0.5) * size, (rnd() - 0.5) * size)), size * (0.8 + rnd() * 0.6), [0.1, 0.095, 0.09], 0.7); puff(p, size * 0.8, [2.4, 1.2, 0.4], 0.8, true); }
/** The dust behind a vehicle at (u, v) that drives the way `way` (1 ahead). */
function dust(u, v, way, long = 60, size = 9) { const c = terrain().plan.biome === 'ice' ? [0.86, 0.9, 0.95] : [0.8, 0.63, 0.42]; for (let i = 0; i < 12; i++) { const t = i / 12; puff(place(u - way * (9 + long * t), v + (rnd() - 0.5) * 6 * (1 + t), 2 + 5 * t), size * (0.9 + 2.2 * t), c, 0.62 * (1 - t)); } }
const boxes = new THREE.BoxGeometry(1, 1, 1);
/** `n` rounds in the air on the way from `a` to `b` (places), `arc` high in the middle. */
function rounds(a, b, colour, n = 4, long = 9, thick = 0.8, arc = 0, [from, to] = [0.1, 0.95]) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...colour), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), at = (t) => a.clone().lerp(b, t).add(new THREE.Vector3(0, arc * 4 * t * (1 - t), 0));
  for (let i = 0; i < n; i++) { const t = from + ((to - from) * (i + rnd() * 0.5)) / n, m = new THREE.Mesh(boxes, mat), p = at(t); m.position.copy(p); m.lookAt(at(t + 0.01)); m.scale.set(thick, thick, long); m.renderOrder = 8; extras.add(m); puff(p, thick * 6, colour.map((c) => c * 0.5), 0.5, true); }
}
const flash = (at, colour, size) => puff(at, size, colour, 1, true);
/** Black ground where something burst. */
function burnt(u, v, r) {
  const [x, z] = spot(u, v), g = new THREE.PlaneGeometry(r * 2, r * 2, 8, 8).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, terrain().surfaceAt(x + p.getX(i), z + p.getZ(i)) + 0.5);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: softly(), color: 0x0c0a08, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, 0, z); m.renderOrder = 1; extras.add(m);
}
function dome(u, v, r) { const p = place(u, v), m = createDome([p.x, p.y - 2, p.z], r); extras.add(m); }

// ---------- what stands ----------
let things = [];
const facing = (way) => { const [dx, dz] = [dir[0] * Math.cos(way) - dir[1] * Math.sin(way), dir[1] * Math.cos(way) + dir[0] * Math.sin(way)]; return [Math.atan2(-dx, -dz), dx, dz]; };
/** Model `name` at (u, v), turned `way` radians from looking down the field; it lies along the ground when `tilts`. */
function put(name, u, v, { way = 0, up = 0, state, scale, tilts = false } = {}) {
  const [yaw, dx, dz] = facing(way), p = place(u, v, up), t = terrain();
  const pitch = tilts ? Math.atan2(t.surfaceAt(p.x + dx * 8, p.z + dz * 8) - t.surfaceAt(p.x - dx * 8, p.z - dz * 8), 16) : 0;
  things.push({ name, at: p.toArray(), yaw, pitch, state: { burn: 0, ...state }, scale });
}
const PI = Math.PI;
const guns = (yaw = 0, pitch = 0.05) => ({ turretYaw: yaw, turretPitch: pitch });
/** A vehicle of an army on its way (`way` 1: yours). */
function drive(side, kind, u, v, way, { moving = true, aim = 0, fires = null, state } = {}) {
  put(`attacker ${side} ${kind}`, u, v, { way: way > 0 ? 0 : PI, tilts: true, state: { ...guns(aim), ...state } });
  if (moving) dust(u, v, way);
  if (fires) { const a = place(u + way * 12, v, 6), c = side === 'compact' ? BLUE : ORANGE; flash(a, c.map((x) => x * 0.7), 8); rounds(a, place(...fires), c, 3, 10, 1); }
}
function post(side, u, v, way, { broken = false } = {}) {
  const w = way > 0 ? 0 : PI;
  put(`${side} mast`, u, v + 40, { way: w });
  put(`${side} bunker`, u + way * 26, v - 120, { way: w }); put(`${side} flak`, u, v + 120, { way: w, scale: 3.2, state: guns(0.4, 0.7) });
  if (broken) { fire(u + way * 26, v - 120, 16); column(u + way * 26, v - 120, 150, 30); }
}

const SCENES = {
  /** (a) The front line from the seat, 150 up: your blue army under you, theirs over the line, their walker behind it. */
  front: { field: [900, 520], draw() {
    const me = 'compact', it = 'hegemony';
    drive(me, 'tank', 232, -92, 1, { fires: [420, -70, 5] }); drive(me, 'tank', 262, -8, 1, { fires: [430, 24, 5] }); drive(me, 'tank', 214, 88, 1, { fires: [452, 122, 5] }); drive(me, 'tank', 290, 62, 1, { fires: [425, 60, 5] });
    drive(me, 'flaktank', 186, 24, 1, { state: guns(0.5, 0.8) }); drive(me, 'tank', 292, -150, 1, { fires: [440, -140, 5] }); drive(me, 'siegegun', 176, -56, 1, { moving: false }); drive(me, 'tank', 172, -128, 1);
    drive(it, 'tank', 422, -62, -1, { fires: [262, -14, 4] }); drive(it, 'tank', 436, 30, -1, { fires: [290, 58, 4] }); drive(it, 'tank', 455, 128, -1, { fires: [220, 88, 4] }); drive(it, 'flaktank', 486, -16, -1, { state: guns(0.2, 0.8) });
    drive(it, 'siegegun', 560, 80, -1, { moving: false }); drive(it, 'stalker', 450, -138, -1, { fires: [300, -148, 4] }); drive(it, 'tank', 500, 76, -1); drive(it, 'tank', 520, -90, -1);
    post(it, 545, 0, -1, { broken: true });
    put('walker siege', 720, -96, { way: PI });
    put('lander hegemony', 820, 190, { up: 90, way: PI - 0.4, state: { act: 0.4 } });
    for (const [u, v, r] of [[340, -40, 24], [320, 90, 18], [365, 130, 22], [352, -120, 24], [272, 40, 14], [395, 0, 20], [330, 20, 15], [380, -90, 17]]) burnt(u, v, r);
    for (const [u, v] of [[346, -48], [352, 104]]) { put(`attacker ${u === 346 ? it : me} tank`, u, v, { way: 0.7, tilts: true }); column(u, v, 170, 26); fire(u, v, 11); }
    column(980, -260, 420, 90, SMOKE, 0.5); column(1100, 360, 380, 80, SMOKE, 0.45);
    for (let i = 0; i < 26; i++) puff(place(330 + rnd() * 70, (rnd() - 0.5) * 460, 4 + rnd() * 10), 34 + rnd() * 34, [0.62, 0.5, 0.36], 0.17); // the smoke along the line
    burst(318, 40, 3, 15); burst(282, -66, 4, 12); burst(408, 92, 4, 13); burst(398, -110, 4, 14);
    for (const [u, v, up] of [[330, 84, 116], [372, 40, 128], [300, 132, 122], [430, 120, 112], [350, 160, 104]]) burst(u, v, up, 12);
    rounds(place(486, -16, 8), place(330, 84, 116), ORANGE, 6, 8, 0.8);
    const gun = place(618, -84, 92), hit = place(282, -110, 4); flash(gun, ORANGE, 46); rounds(gun, hit, [3, 1.4, 0.5], 1, 22, 3, 0, [0.45, 0.5]);
    rounds(place(176, -56, 10), place(545, -60, 4), BLUE, 4, 8, 1.4, 80);
    return { you: [116, 30, 129, 0.14], eye: [70, 8, 150], look: [420, -14, 34], fov: 48 };
  } },
  /** (b) The siege from the side: their wall, gate and dome, your iron army before it. */
  siege: { field: [900, 520], draw() {
    const me = 'hegemony', it = 'compact', W = 520;
    put(`${it} gate`, W, 0, { way: PI });
    for (const v of [-83, -179, 83]) put(`${it} wall`, W, v, { way: PI }); put(`${it} tower`, W, -236, { way: PI, state: guns(0.3, 0.6) }); put(`${it} tower`, W, 236, { way: PI, state: guns(-0.3, 0.6) });
    for (const u of [57, 153]) for (const v of [-236, 236]) put(`${it} wall`, W + u, v, { way: v < 0 ? -PI / 2 : PI / 2 });
    burst(W - 4, 186, 10, 26); fire(W, 176, 18); column(W + 6, 176, 230, 44); for (const [u, v] of [[-14, 160], [-20, 186], [-8, 196], [10, 168]]) burnt(W + u, v, 20);
    for (let i = 0; i < 9; i++) put(`${it} fuel`, W - 16 + rnd() * 30, 140 + i * 9, { scale: [0.7 + rnd() * 0.5, 0.25 + rnd() * 0.5, 1], way: rnd() * 6 });
    put(`${it} hall`, W + 170, 10, { way: PI, scale: 1.25 }); put(`${it} barracks`, W + 90, -92, { way: 0, scale: 1.1 }); put(`${it} depot`, W + 92, 92, { way: PI, scale: 1.1 });
    for (const [u, v] of [[205, 98], [222, 116], [200, 126]]) put(`${it} fuel`, W + u, v, { scale: 1.9 }); put(`${it} battery`, W + 66, -14, { way: PI, scale: 3.2, state: guns(0, 0.8) }); put(`${it} generator`, W + 330, 30, { scale: 4.4 });
    dome(W + 150, 0, 150);
    drive(me, 'tank', 392, -24, 1, { fires: [508, -10, 12] }); drive(me, 'tank', 412, 40, 1, { fires: [508, 20, 10] }); drive(me, 'tank', 428, 170, 1, { fires: [512, 200, 8] }); drive(me, 'tank', 350, 150, 1); drive(me, 'flaktank', 330, 60, 1, { state: guns(0.6, 0.9) }); drive(me, 'stalker', 408, 112, 1);
    drive(me, 'siegegun', 262, -30, 1, { moving: false }); drive(me, 'siegegun', 250, 74, 1, { moving: false }); put(`${me} rocketcarrier`, 286, 138, { scale: 2.4, state: { act: 1, ...guns(0, 0.5) } });
    rounds(place(262, -30, 14), place(W + 130, -30, 146), ORANGE, 5, 12, 2.2, 90); rounds(place(250, 74, 14), place(W + 110, 60, 122), ORANGE, 5, 12, 2.2, 90);
    burst(W + 82, -30, 132, 20); burst(W + 60, 50, 108, 16);
    rounds(place(W, -236, 34), place(412, 40, 6), BLUE, 6, 10, 1.2); rounds(place(W, 236, 34), place(430, 170, 6), BLUE, 6, 10, 1.2);
    for (const [u, v, r] of [[450, 60, 20], [366, 100, 17], [330, -40, 20], [462, -60, 16], [470, 130, 18]]) burnt(u, v, r);
    put('attacker hegemony tank', 372, 104, { way: 0.6, tilts: true }); column(372, 104, 140, 24); fire(372, 104, 9);
    column(1500, -300, 420, 110, SMOKE, 0.5);
    return { eye: [300, 452, 150], look: [560, 28, 26], fov: 47 };
  } },
  /** (c) The walker yard from the seat, coming in at 45 up. */
  yard: { field: [900, 640], draw() {
    const it = 'hegemony', C = 420;
    put(`${it} yard hall`, C + 40, -128, { way: PI - 0.16 }); put(`${it} yard hall`, C + 60, 138, { way: PI + 0.16 }); put(`${it} crane`, C + 96, 6, { way: 0.04, scale: 1.12 });
    put('walker siege body', C + 90, -10, { up: 74, way: PI / 2 });
    put('walker siege', C - 20, 8, { way: PI, up: -44, scale: 0.8 });
    for (const [u, v] of [[-44, -196], [-26, -212], [-8, -196], [-44, 204], [-26, 220]]) put(`${it} fuel`, C + u, v, { scale: 2 });
    put(`${it} radar`, C - 120, -176, { scale: 4.4, up: 14, state: { turn: 0.6 } });
    for (const [u, v, a] of [[-215, -84, 0.1], [-190, 130, -0.3], [-90, -250, 0.3]]) put(`${it} flak`, C + u, v, { way: PI, scale: 3.2, state: guns(a, 0.3) });
    put(`${it} battery`, C - 180, 44, { way: PI, scale: 3.2, state: guns(0, 0.6) });
    drive(it, 'flaktank', C - 236, 12, -1, { state: guns(-0.1, 0.25) }); drive(it, 'flaktank', C - 150, 196, -1, { state: guns(0.3, 0.3) });
    rounds(place(C - 215, -84, 12), place(70, 40, 74), ORANGE, 7, 7, 0.7); rounds(place(C - 190, 130, 12), place(100, 64, 78), ORANGE, 6, 7, 0.7);
    burst(120, 44, 64, 9); burst(150, -52, 60, 9); burst(180, 74, 76, 10); burst(140, 8, 82, 8);
    column(C + 60, -140, 230, 44); fire(C - 26, -204, 18); column(C - 26, -204, 210, 36);
    for (const [u, v, up] of [[70, -52, 96], [74, 40, 78]]) { const p = place(C + u, v, up); for (let i = 0; i < 26; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * 9, -rnd() * rnd() * 52, (rnd() - 0.5) * 9)), 1.4 + rnd() * 1.6, [3, 2, 0.9], 1, true); flash(p, [2.2, 2, 1.6], 16); }
    for (const v of [-46, 46, 0]) { const p = place(C - 40, v, 4); for (let i = 0; i < 5; i++) puff(p.clone().add(new THREE.Vector3((rnd() - 0.5) * 30, rnd() * 20, (rnd() - 0.5) * 30)), 22 + rnd() * 20, [0.8, 0.82, 0.86], 0.22); }
    return { you: [44, 13, 43, 0.1], eye: [6, -6, 50], look: [C, 2, 38], fov: 52 };
  } },
  /** (d) The new units in a row beside a tank, their two navies'. */
  units: { field: [560, 330], draw() {
    const row = [['attacker compact tank', -94], ['compact shield truck', -52], ['compact bunker', -10], ['compact crawler', 44], ['compact rocketcarrier', 98]];
    for (const [name, v] of row) put(name, 330, v, { way: PI - 0.62, tilts: !/bunker/.test(name), scale: name === 'compact rocketcarrier' ? 2.2 : 1, state: { ...guns(0.2, 0.15), act: 1 } });
    dome(330, -52, 19);
    return { eye: [90, 2, 62], look: [330, 2, 11], fov: 30, clear: true };
  } },
};

window.war = (name, size, aside = {}) => {
  const { field, draw } = SCENES[name], { gfx } = starwake;
  if (extras) gfx.scene.remove(extras);
  gfx.scene.traverse((o) => { if (['weather', 'domes', 'domeLines'].includes(o.name)) o.visible = false; });
  for (const s of starwake.sim.hazards?.storms ?? []) { s.x = 1e6; s.z = 1e6; } // no wall of dust over the picture
  extras = new THREE.Group(); things = []; rnd = seeded(11);
  lay(...field, aside.seed); gfx.scene.add(extras);
  const cam = { ...draw(), ...aside }, base = window.studio.at([0, 0, 0]), rel = (p) => p.toArray().map((c, i) => c - base.toArray()[i]);
  for (const t of things) t.at = rel(new THREE.Vector3(...t.at));
  const see = ([u, v, up]) => { const p = place(u, v); const y = high(0, 0); return rel(new THREE.Vector3(p.x, Math.max(y + up, name === 'yard' || name === 'units' ? p.y + 6 : 0), p.z)); };
  if (cam.you) { const [u, v, up, roll] = cam.you; const p = place(u, v), [yaw] = facing(0); things.push({ name: 'your ship', at: rel(new THREE.Vector3(p.x, high(0, 0) + up, p.z)), yaw: yaw + roll, pitch: -0.12, state: { burn: 14 } }); }
  return window.yard.shot({ things, eye: see(cam.eye), look: see(cam.look), fov: cam.fov, clear: cam.clear }, size);
};

/** (e) A plain plan of a battle from above, `size` in pixels: yours on the left, blue; theirs on the right, orange. */
window.warPlan = (siege, [w, h]) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), B = '#69b4ff', R = '#ff9447', x = (n) => w * (0.1 + 0.2 * n), mid = h * 0.47;
  const text = (t, a, b, colour = '#e8ecf2', size = 23, align = 'center') => { g.font = `600 ${size}px system-ui`; g.textAlign = align; g.fillStyle = colour; g.fillText(t, a, b); };
  g.fillStyle = '#241d18'; g.fillRect(0, 0, w, h); g.fillStyle = '#4b3b2b'; g.fillRect(0, h * 0.17, w, h * 0.6);
  g.strokeStyle = 'rgba(255,235,200,.16)'; g.lineWidth = 2; for (const k of [-2, -1, 0, 1, 2]) { g.beginPath(); g.moveTo(10, mid + k * h * 0.095); g.lineTo(siege && Math.abs(k) ? x(3) : w - 10, mid + k * h * 0.095); g.stroke(); }
  const line = x(1.5);
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.setLineDash([12, 9]); g.beginPath(); g.moveTo(line, h * 0.13); g.lineTo(line, h * 0.81); g.stroke(); g.setLineDash([]);
  for (let n = 0; n < 5; n++) {
    const col = n < 2 ? B : R; g.fillStyle = g.strokeStyle = col;
    if (siege && n === 3) { g.lineWidth = 9; g.beginPath(); g.moveTo(w * 0.93, h * 0.2); g.lineTo(x(3), h * 0.2); g.lineTo(x(3), mid - 13); g.moveTo(x(3), mid + 13); g.lineTo(x(3), h * 0.74); g.lineTo(w * 0.93, h * 0.74); g.stroke(); continue; }
    if (siege && n === 4) { for (const [a, b, s] of [[0, 0, 32], [-42, -46, 23], [-42, 46, 23], [34, 50, 19]]) g.fillRect(x(4) - 22 + a - s / 2, mid + b - s / 2, s, s); g.fillStyle = 'rgba(105,180,255,.16)'; g.strokeStyle = 'rgba(140,205,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(x(4) - 22, mid, h * 0.25, 0, 7); g.fill(); g.stroke(); continue; }
    g.beginPath(); g.arc(x(n), mid, 15, 0, 7); g.fill(); g.fillRect(x(n) - 8, mid - h * 0.21, 16, 16); g.fillRect(x(n) - 8, mid + h * 0.18, 16, 16);
  }
  const tank = (a, b, col, way) => { g.fillStyle = col; g.beginPath(); g.moveTo(a + way * 14, b); g.lineTo(a - way * 9, b - 9); g.lineTo(a - way * 9, b + 9); g.fill(); };
  for (const [a, k] of [[-0.18, 0], [-0.26, 1], [-0.2, -1], [-0.34, 2], [-0.32, -2]]) tank(line + a * w * 0.2, mid + k * h * 0.095, B, 1);
  for (const [a, k] of [[0.2, 0.0], [0.28, 1], [0.2, -1], [0.36, 2]]) tank(line + a * w * 0.2, mid + k * h * 0.095, R, -1);
  const wx = siege ? x(2.62) : x(2.6); g.strokeStyle = R; g.lineWidth = 4; for (const [a, b] of [[-15, -13], [15, -13], [-15, 13], [15, 13]]) { g.beginPath(); g.moveTo(wx, h * 0.25); g.lineTo(wx + a, h * 0.25 + b); g.stroke(); } g.fillStyle = R; g.beginPath(); g.arc(wx, h * 0.25, 9, 0, 7); g.fill();
  text('walker', wx, h * 0.12, R); text('the line', line, h * 0.09, '#fff'); text(siege ? 'your posts' : 'your posts', x(0.5), h * 0.89, B); text(siege ? 'post' : 'their posts', siege ? x(2) : x(3), h * 0.89, R);
  if (siege) { text('wall', x(3), h * 0.89, R); text('town, dome', x(4) - 20, h * 0.89, R); }
  return c.toDataURL('image/jpeg', 0.95);
};
