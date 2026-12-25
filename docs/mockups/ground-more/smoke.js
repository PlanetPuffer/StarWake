// The smoke gun's bomb and its cloud, and the film of both from the player's seat. What it does to you, and what it never does:
//   The bomb is slow (75 a second), big and blinking, and one hit kills it: shot down it is a harmless puff, gone in half a second.
//   It bursts a second and a half of flight ahead and off to one side, where you were heading as it left the gun: turn, and
//   you never meet it. It never bursts on your nose. The blast is small, and only within 30.
//   Its place is marked first: the small barrel sends a spark straight there, which blinks where the cloud will open until it does.
//   The cloud takes 0.8 s to open and is 88 across, a second and a half at cruise and half that on boost: straight on is always the way out.
//   It opens only where the next four seconds of your heading are clear of the ground and of cliffs, 50 or more up.
//   Inside: your ship, what is within 45 of you, the ground under you and every mark stay; the far view goes.
//   It is blind both ways: guns and missiles lose whoever is inside, for as long as they are.
//   One cloud a pilot, and 12 s of rest from when it is gone, however many smoke guns stand (they share the clock). It goes for
//   squadmates as often as for you.
//   It hangs for 7 s in still air. In wind, or within 250 of a tornado, it is carried, drawn out, torn and gone in 3 s.
//   It is one box, marched as the desert's own dust is (render/storm.js): one layer, inside or out, never a stack of them.
import * as THREE from 'three';
import { drawFrame, flyTo, gfx } from '../planet-fights/stage.js';
import { flare, puffs, shade } from '../planet-fights/fx.js';
import { flash, tracer } from '../planet-fights/acts.js';
import { model, today } from '../ground-look/model.js';
import { stormNoise } from '../../../src/render/storm.js';
import { sunDirection } from '../../../src/render/surface.js';
import { MOUTHS, smokebomb, smokegun } from './smokegun.js';
import { clamp, ease } from './defences.js';
import { from } from './work.js';
import { rig } from './rig.js';

export const SMOKE_SECONDS = 22.4;
const R = 44, STILL = 7, WINDY = 3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- the cloud ----------

const VERTEX = `uniform vec3 uMid, uHalf; varying vec3 vW; void main() { vW = uMid + position * uHalf; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const FRAGMENT = `precision highp sampler3D;
uniform sampler3D uNoise; uniform mat4 projectionMatrix; uniform vec3 uAt, uMid, uHalf, uSun, uPull, uHaze; uniform vec2 uFog; uniform float uOpen, uTear, uGone, uTime, uInside;
varying vec3 vW;
/** How far inside the cloud p (from its middle) is, 1 at its middle to 0 at its edge, before its billows. */
float body(vec3 p, out float down) {
  float along = dot(p, uPull); vec3 side = p - uPull * along;
  float len = 1.0 + 1.5 * uTear; down = clamp((along / ${R.toFixed(1)} + 1.0) / (2.0 * len), 0.0, 1.0);
  along = (along + ${R.toFixed(1)}) / len - ${R.toFixed(1)};
  side /= mix(1.0, mix(0.86, 0.34, down), uTear);
  vec3 q = (uPull * along + side) / (${R.toFixed(1)} * uOpen); q.y *= 1.28;
  return 1.0 - length(q);
}
float thick(vec3 p) {
  float down, b = body(p, down); if (b < -0.45) return 0.0;
  vec3 q = p + uPull * (-uTime * 26.0 * uTear) + vec3(0.0, -uTime * 2.0, 0.0);
  q = mix(q, uPull * dot(q, uPull) * 0.34 + (q - uPull * dot(q, uPull)) * 1.25, uTear); // wind draws its billows out into streaks
  vec2 n = textureLod(uNoise, q / 120.0, 0.0).rg; float fine = textureLod(uNoise, q / 44.0 + 0.4, 0.0).g;
  float billow = 0.62 * n.r + 0.2 * n.g + 0.18 * fine;
  return smoothstep(0.0, 0.17, b * (1.0 - 0.7 * uGone) + 0.95 * (billow - 0.52) - uGone * 0.42 - uTear * down * 0.34 * (0.4 + 1.2 * n.g));
}
void main() {
  vec3 ro = cameraPosition - uAt, rd = normalize(vW - cameraPosition), a = (uMid - uAt - uHalf - ro) / rd, b = (uMid - uAt + uHalf - ro) / rd, lo = min(a, b), hi = max(a, b);
  float t0 = max(max(lo.x, max(lo.y, lo.z)), 9.0), t1 = min(hi.x, min(hi.y, hi.z)); if (t1 <= t0) discard;
  const int N = 64; float step = (t1 - t0) / float(N), clear = 1.0, met = 0.0, lit = 0.0;
  float t = t0 + step * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < N; i++) {
    vec3 p = ro + rd * t; float d = thick(p);
    if (d > 0.01) {
      float c = 1.0 - exp(-d * step * 0.17 * smoothstep(8.0, 46.0, t)), s = 0.55 * thick(p + uSun * 6.0) + 0.45 * thick(p + uSun * 15.0), up = clamp(0.5 + p.y / ${(R * 1.5).toFixed(1)}, 0.0, 1.0);
      lit += clear * c * (0.62 * (1.0 - s) + 0.38 * up); met += clear * c * t; clear *= 1.0 - c; if (clear < 0.02) break;
    }
    t += step;
  }
  float cover = 1.0 - clear; if (cover < 0.004) discard; met /= cover; lit /= cover;
  // From inside, down is thin (the ground under you stays), ahead is not quite shut.
  cover *= mix(1.0, mix(0.95, 0.45, smoothstep(-0.1, -0.55, rd.y)), uInside);
  cover *= 1.0 - smoothstep(0.55, 1.0, uGone);
  vec3 c = mix(vec3(0.011, 0.012, 0.015), vec3(0.098, 0.093, 0.089), smoothstep(0.08, 0.85, lit));
  c = mix(c, vec3(0.036, 0.035, 0.037), uInside * 0.6);
  c = mix(c, uHaze, smoothstep(uFog.x, uFog.y, met) * 0.85);
  float z = max(max(met, 45.0) * dot(rd, -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])), 0.5); // what is within 45 of the eye is never covered: your own ship
  gl_FragDepth = clamp(0.5 + 0.5 * (projectionMatrix[2][2] * -z + projectionMatrix[3][2]) / z, 0.0, 1.0);
  gl_FragColor = vec4(c, cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** A cloud in `s`'s air: `set({ at, age, wind })` stands it `age` seconds after the burst; `wind` ([x, y, z]) null in still air. */
function cloud(s) {
  const fog = s.view.scene.fog, u = {
    uNoise: { value: stormNoise() }, uAt: { value: V() }, uMid: { value: V() }, uHalf: { value: V() }, uSun: { value: sunDirection(s.terrain.plan) }, uPull: { value: V(1, 0, 0) }, uHaze: { value: fog.color },
    uFog: { value: new THREE.Vector2(fog.near, fog.far) }, uOpen: { value: 0 }, uTear: { value: 0 }, uGone: { value: 0 }, uTime: { value: 0 }, uInside: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  return { mesh, set({ at, age, wind = null, eye }) {
    const life = wind ? WINDY : STILL, d = wind ? V(...wind).normalize() : V(1, 0, 0), tear = wind ? 0.12 + 0.88 * ease((age - 0.25) / (life - 0.6)) : 0;
    mesh.visible = age > 0 && age < life + 0.6;
    u.uPull.value.copy(d); u.uOpen.value = 0.3 + 0.7 * (1 - (1 - clamp(age / 0.8)) ** 3); u.uTear.value = tear; u.uGone.value = ease((age - life + 0.7) / 1.3); u.uTime.value = age + 3;
    u.uAt.value.copy(at).addScaledVector(d, wind ? 3 * age + 3 * age * age : 0); // carried
    const long = R * 1.5 * tear; u.uMid.value.copy(u.uAt.value).addScaledVector(d, long); u.uHalf.value.set(R + 14 + Math.abs(d.x) * long, R + 10 + Math.abs(d.y) * long, R + 14 + Math.abs(d.z) * long);
    // Closed in only as deep as the eye is in it.
    const p = eye.clone().sub(u.uAt.value), along = p.dot(d), side = p.addScaledVector(d, -along).length(), q = Math.hypot(((along + R) / (1 + 1.5 * tear) - R) / R, side / R);
    u.uInside.value = mesh.visible ? (1 - THREE.MathUtils.smoothstep(q, 0.75, 1.1)) * (1 - u.uGone.value) : 0;
  } };
}

// ---------- the bomb ----------

let ball = null;
const smokePuff = (color, opacity, turn) => new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity, color, rotation: turn }));
/** The bomb on its way from `a` to `b`, `u` of it flown, a thread of dark smoke behind it. */
export function flying(fx, a, b, u, time, lob = 26) {
  const way = (v) => a.clone().lerp(b, v).add(V(0, lob * 4 * v * (1 - v), 0)), p = way(u), blink = Math.sin(time * 13) > 0.2 ? 1 : 0;
  ball ??= rig(smokebomb, 'hegemony', 2);
  ball.set({ blink }); ball.group.position.copy(p); ball.group.rotation.set(time * 3, 0, time * 2); fx.add(ball.group);
  if (blink) fx.add(flare(p, 13, 0xff7a30, 0.6));
  for (let i = 1; i < 26; i++) { const v = u - i * 0.013; if (v < 0) break; const m = smokePuff(0x35312e, 0.62 * (1 - i / 26), i * 1.9); m.position.copy(way(v)); m.scale.setScalar(2.6 + i * 0.22); fx.add(m); }
}
/** The marker, `age` seconds out of the small barrel at `a`: straight to `b` in 0.6 s, then a spark that blinks there. */
function marker(fx, a, b, age, time) {
  const u = Math.min(1, age / 0.6), p = a.clone().lerp(b, u);
  if (u < 1) return fx.add(tracer(a.clone().lerp(b, Math.max(0, u - 0.08)), p, 0.35, 0xff9a50, 1.2));
  if (Math.sin(time * 13) > 0) fx.add(flare(p, 15, 0xff7a30, 0.9), flare(p, 4, 0xffe0b0, 1.4));
}
/** Where mouth `i` of a gun is, and which way it points. */
export const mouthOf = (gun, i) => from(gun, 'yoke', MOUTHS[i][0], MOUTHS[i][1], MOUTHS[i][2]);
/** The puff at a mouth as it fires: soot, not fire. */
export function cough(fx, o, age) {
  if (age < 0.12) fx.add(flash(o, 14));
  if (age < 1.6) for (let i = 0; i < 12; i++) { const v = age / 1.6, m = smokePuff(i % 2 ? 0x2a2725 : 0x443f3a, 0.9 * (1 - v) ** 1.2, i * 2.4); m.position.copy(o.p).addScaledVector(o.d, 2 + (3 + i * 1.5) * (1 - (1 - v) ** 3)).add(V(2.4 * v * Math.sin(i * 2.1), 2 * v * Math.cos(i * 1.7) + 3 * v, 2 * v * Math.sin(i * 3.3))); m.scale.setScalar(4.5 + 11 * Math.sqrt(v)); fx.add(m); }
}
/** The burst itself: a dull flash and splinters, inside the first of the smoke. */
function burst(fx, p, age) {
  if (age < 0 || age > 0.4) return;
  const k = 1 - age / 0.4; fx.add(flare(p, 34 * k, 0xff8a40, 0.9 * k), flare(p, 13 * k, 0xffe0b0, 1.2 * k));
  for (let i = 0; i < 14; i++) { const d = V(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.sin(i * 4.1 + 1)).normalize(), q = p.clone().addScaledVector(d, 70 * age + 3); fx.add(tracer(q, q.clone().addScaledVector(d, 5), 0.25, 0xff9a50, k)); }
}
/** Shot down: a small pale puff that harms no one. */
function shotDown(fx, p, age) {
  fx.add(flare(p, 12 * Math.max(0, 1 - age * 3), 0xff9a50, 0.8));
  for (let i = 0; i < 9; i++) { const m = smokePuff(0x4a4541, 0.8 * (1 - age / 0.5), i * 2.2); m.position.copy(p).add(V(Math.sin(i * 2.4), Math.cos(i * 1.9), Math.sin(i * 3.1)).multiplyScalar(2 + 7 * age)); m.scale.setScalar(8 + 12 * age); fx.add(m); }
}

// ---------- the marks, drawn over the picture as the game's own display draws them ----------

const flat = document.createElement('canvas');
/** `marks`: [{ p, name, on }], `on` the one you have picked. */
function display(camera, marks, { aim, says }) {
  gfx.render();
  const c = gfx.renderer.domElement; flat.width = c.width; flat.height = c.height;
  const x = flat.getContext('2d'), W = c.width, H = c.height, k = H / 720, on2 = (p) => { const v = p.clone().project(camera); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.97]; };
  x.drawImage(c, 0, 0); x.lineWidth = 2 * k; x.textAlign = 'center'; x.font = `600 ${13 * k}px Menlo, monospace`; x.shadowColor = '#000'; x.shadowBlur = 4 * k; x.strokeStyle = x.fillStyle = '#ff5a4d';
  for (const { p, name, on } of marks) {
    const [X, Y, seen] = on2(p), h = Math.max(15, Math.min(34, 5200 / camera.position.distanceTo(p))) * k; if (!seen) continue;
    x.beginPath();
    if (on) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.moveTo(X + a * h, Y + b * h * 0.5); x.lineTo(X + a * h, Y + b * h); x.lineTo(X + a * h * 0.5, Y + b * h); }
    else { x.moveTo(X - 7 * k, Y - h - 9 * k); x.lineTo(X + 7 * k, Y - h - 9 * k); x.lineTo(X, Y - h + 2 * k); x.closePath(); }
    x.stroke(); x.fillText(name, X, Y + h + 17 * k);
  }
  const [X, Y] = on2(aim); x.strokeStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(X, Y, 11 * k, 0, 7); x.moveTo(X + 2 * k, Y); x.arc(X, Y, 1.5 * k, 0, 7); x.stroke();
  x.font = `700 ${30 * k}px -apple-system, Helvetica, sans-serif`; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(says, 28 * k, H - 30 * k);
  return flat.toDataURL('image/jpeg', 0.92);
}

// ---------- the film: still air, then a desert wind ----------

const CUT = 11.9, FIRE = 1.5, BURST = 3.9, OUT = [7.2, 5.95], SPEED = 60;
const PLACES = [{ biome: 'ice', seed: 11, spot: [-840, 720], side: 'hegemony' }, { biome: 'desert', seed: 9, spot: [60, 780], side: 'compact' }];
let S = null;
function open(bare, which) {
  const place = PLACES[which], s = bare(place, true), fx = new THREE.Group(), [X, Z] = place.spot, T = s.terrain, high = 58 + Math.max(...Array.from({ length: 40 }, (_, i) => T.surfaceAt(X, Z + 330 - i * 13)));
  const at = (x, z) => V(X + x, T.surfaceAt(X + x, Z + z), Z + z), fly = (x, y, z) => V(X + x, high + y, Z + z), smoke = cloud(s);
  const gun = rig(smokegun, place.side, 2), flak = model('flak', 'hegemony', today('flak').s), tower = model('beamtower', 'hegemony', today('beamtower').s);
  gun.group.position.copy(at(62, -120)); flak.group.position.copy(at(-34, -260)); tower.group.position.copy(at(44, -330));
  s.extra.add(fx, smoke.mesh);
  for (const g of [gun, flak, tower]) s.extra.add(g.group, shade(T, [g.group.position.x, g.group.position.z], 15, 0.35));
  let wind = null;
  if (which) { const [twist, other] = s.sim.hazards.spouts, [x, z] = [X + 190, Z - 60]; Object.assign(twist, { x, z, y: T.surfaceAt(x, z) }); if (other) other.x = X - 1500; for (const w of s.sim.hazards.storms) { w.x = X + 1650; w.z = Z - 1500; } wind = [0.9, 0.25, -0.36]; }
  return { which, s, fx, fly, gun, flak, tower, smoke, wind };
}
/** Where you are `u` seconds into a part, and your heading: straight down the way, then round to the right to look back. */
function path(u, round, out) {
  if (u < out) return [0, 330 - SPEED * u, 0];
  const w = 1.6, a = Math.min((u - out) * w, round), r = SPEED / w, past = Math.max(0, u - out - round / w) * SPEED;
  return [r - r * Math.cos(a) + Math.sin(a) * past, 330 - SPEED * out - r * Math.sin(a) - Math.cos(a) * past, a];
}
const AIM = [4, 3, 330 - SPEED * BURST - 88]; // where it bursts: a second and a half ahead; you hold your course, through the thick of it
export function smokeFilm(t, dt, bare, says = t < CUT ? 'Still air' : 'Desert wind') {
  const which = t < CUT ? 0 : 1, u = which ? t - CUT : t;
  if (!S || S.which !== which || t === 0) S = open(bare, which);
  const { s, fx, fly, gun, flak, tower, smoke, wind } = S, round = which ? 1.7 : 3.7, out = OUT[which], [x, z, a] = path(u, round, out), p = fly(x, 1.5 * Math.sin(u * 1.3), z), d = V(Math.sin(a), 0, -Math.cos(a)), turning = clamp((u - out + 0.25) / 0.5) * clamp((out + round / 1.6 + 0.2 - u) / 0.5), shaken = Math.max(0, 1 - Math.abs(u - BURST - 0.12) / 0.35);
  const aim = flyTo(s, p, p.clone().addScaledVector(d, 100), { roll: -0.95 * turning + 0.05 * Math.sin(u * 1.7) + 0.12 * shaken * Math.sin(u * 50) });
  fx.traverse((o) => { if (o.isSprite) o.material.dispose(); }); fx.clear();
  const fired = u - FIRE, age = u - BURST, B = fly(...AIM), lead = B.clone().sub(gun.group.position);
  gun.set({ yaw: Math.atan2(-lead.x, -lead.z), pitch: 0.82, load: fired < 0 ? 1 : ease((fired - 1.6) / 1.4), charge: fired < 0 ? ease((fired + 0.9) / 0.8) : Math.max(0, 1 - fired * 4), kick: fired > 0 ? Math.max(0, 1 - fired / 0.7) : 0, time: u });
  if (fired > -0.4 && age < 0) marker(fx, mouthOf(gun, 1).p, B, fired + 0.4, u);
  if (fired > 0) { S.mouth ??= mouthOf(gun, 0); cough(fx, S.mouth, fired); if (age < 0) flying(fx, S.mouth.p, B, fired / (BURST - FIRE), u); burst(fx, B, age); }
  // The chase camera: behind and over, coming round a little after the ship.
  const late = path(Math.max(0, u - 0.22), round, out)[2], eye = p.clone().addScaledVector(V(Math.sin(late), 0, -Math.cos(late)), -27).add(V(0, 7.5, 0)), look = p.clone().addScaledVector(d, 70).add(V(0, 1.5, 0));
  eye.add(V(Math.sin(u * 71), Math.cos(u * 83), 0).multiplyScalar(0.5 * shaken));
  smoke.set({ at: B, age, wind, eye });
  for (const m of [flak, tower]) { const v = p.clone().sub(m.group.position), lost = m === flak && age > 0.8 && age < 2.3; m.set({ yaw: lost ? 0.6 : Math.atan2(-v.x, -v.z), pitch: 0.35 }); } // the flak gun loses you while you are in it
  drawFrame(s, aim, { dt, camera: { eye, aim: look, fov: 66 } });
  const up = (m, h) => m.group.position.clone().add(V(0, h, 0));
  return display(gfx.camera, [{ p: up(gun, 7), name: 'SMOKE', on: true }, { p: up(flak, 7), name: 'FLAK' }, { p: up(tower, 14), name: 'BEAM' }], { aim: p.clone().addScaledVector(d, 260), says });
}
/** The cloud `age` seconds old in the film's own places, from outside: `eye` and `aim` from its middle; `shot`: the bomb shot down there instead. */
export function smokeStill(bare, { which = 0, age = 1.6, eye, aim = [0, 0, 0], fov = 50, ship = [0, 400, 0], shot = false }) {
  const { s, fx, fly, smoke, wind } = open(bare, which), B = fly(...AIM), e = B.clone().add(V(...eye)), at = B.clone().add(V(...ship)), way = flyTo(s, at, shot ? B : at.clone().add(V(0, 0, -100)), { roll: 0.1 });
  smoke.set({ at: B, age: shot ? -1 : age, wind, eye: e });
  if (shot) { shotDown(fx, B, 0.16); for (const k of [-2, 2]) for (const w of [0.12, 0.5]) { const o = at.clone().add(V(k, 0, 0)); fx.add(tracer(o.clone().lerp(B, w), o.clone().lerp(B, w + 0.17), 0.3, 0x7fd0ff, 1.2)); } }
  drawFrame(s, way, { settle: 40, camera: { eye: e, aim: B.clone().add(V(...aim)), fov } });
  gfx.render(); S = null;
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
