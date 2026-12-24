// The film: the siege gun fights. It shells you from far off, fires a cone of small rounds as you close, answers each
// broken leg with more, goes on firing from its knees, and dies when its core is hit. Every shot flies as the design
// says it does, at where you will be; you live by turning late. Fourteen seconds.
import { THREE, drawFrame, flyTo, gfx, surface } from './stage.js';
import { newSky, oldClouds } from './air.js';
import { bolt, flare, plume, shade, streak } from './fx.js';
import { aimPart, flak, flash, missile, mouth, shell, tracer } from './acts.js';
import { UNIT, walker } from './walkers.js';

export const SECONDS = 14;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const SPOT = [220, 700], ease = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const HITS = [[4.3, 0], [7.4, 3], [9.4, 5]], DOWN = 9.6, CORE = 12.7;
/** The great gun's shots: when each leaves; the thin line shows for 1.6 s and stops following you 0.6 s before. */
const SHELLS = [2.3, 5.0, 8.2, 11.4], LINE = 1.6, LOCK = 0.6, SHELL = 600, CANISTER = 6.6;
/** Your turns off its line: [when, how far across, how far up]. */
const JINKS = [[1.75, 46, 16], [4.45, -58, 26], [7.7, 60, -12], [10.9, -48, 30]];
let film = null;
function start() {
  const s = surface({ biome: 'desert', seed: 8 });
  s.extra.clear(); oldClouds(s, false);
  const w = walker('siege', s.terrain), live = new THREE.Group();
  s.extra.add(w.group, newSky(s), live);
  film = { s, w, live, smokes: [], burnt: new Set(), t: 0, shots: [], locks: {}, next: [0.8, 1.5], shake: 0 };
}
/** Where you are at `t`: in from far off and round it, closer all the while, thrown across at each jink. */
function youAt(t, T) {
  const phi = 2.0 + 0.055 * t + 0.42 * ease(8.5, 13.5, t), R = 430 - 185 * ease(0, 8.5, t) - 65 * ease(9.6, 12.4, t);
  let across = 0, up = 74 + 8 * Math.sin(t * 0.9) + 44 * ease(9.6, 11.8, t);
  for (const [at, x, y] of JINKS) { const k = ease(at, at + 1.0, t) * (1 - ease(at + 1.3, at + 3.2, t)); across += x * k; up += y * k; }
  const p = V(SPOT[0] + Math.sin(phi) * R + Math.cos(phi) * across, 0, SPOT[1] + Math.cos(phi) * R - Math.sin(phi) * across);
  let g = 0; for (let i = -3; i <= 3; i++) g += T.surfaceAt(p.x + i * 14, p.z) + T.surfaceAt(p.x, p.z + i * 14);
  return p.setY(g / 14 + up);
}
/** One frame further on; its picture. */
export function next(rate) {
  if (!film) start();
  const { s, w, live } = film, t = film.t, dt = 1 / rate, T = s.terrain, fx = s.view.effects;
  film.t += dt;
  live.clear();
  const you = youAt(t, T), velOf = (u) => youAt(u + 0.05, T).sub(youAt(u - 0.05, T)).multiplyScalar(10), at = SPOT;
  live.add(shade(T, at, 120, 0.6));
  const down = ease(DOWN, DOWN + 1, t) ** 1.5, kneel = 0.1 + 0.08 * ease(4.3, 4.8, t) + 0.12 * ease(7.4, 7.9, t) + 0.7 * down;
  const broken = Object.fromEntries(HITS.map(([h, i]) => [i, ease(h, h + 0.8, t)])), fired = SHELLS.filter((f) => t >= f).at(-1) ?? -9, due = SHELLS.find((f) => f > t) ?? 99, charge = ease(due - LINE, due, t);
  const face = Math.atan2(-(you.x - at[0]), -(you.z - at[1]));
  w.pose({ at, yaw: face - 0.45 + 0.1 * Math.sin(t * 0.5), still: true, kneel, broken, open: ease(DOWN + 0.9, DOWN + 1.6, t), pitch: 0, recoil: Math.exp(-(t - fired) * 2.4) * Math.min(1, (t - fired) * 20), glow: 0.35 + 2.0 * charge + (t > DOWN + 1 ? 0.9 + 0.3 * Math.sin(t * 14) : 0) });
  // The great gun: on you, then still.
  const lead = (from, speed, u, wait = 0) => { let q = you; const v = velOf(u); for (let i = 0; i < 4; i++) q = youAt(u, T).addScaledVector(v, wait + q.distanceTo(from) / speed); return q; };
  const where = V(at[0], T.surfaceAt(...at) + 90 - 55 * down, at[1]);
  let aim = lead(where, SHELL, t, LOCK);
  if (t > due - LOCK) { film.locks[due] ??= lead(where, SHELL, due - LOCK, LOCK); aim = film.locks[due]; } else if (t < fired + 0.5) aim = film.locks[fired].clone().lerp(aim, ease(0.1, 0.5, t - fired));
  const back = w.parts.gun.position.clone(); aimPart(w.parts.gun, aim); w.parts.gun.position.copy(back);
  const q = mouth(w.parts.gun, 0, 0, -15.4), heart = w.parts.heart.getWorldPosition(V()).add(V(0, 12, 0));
  if (charge > 0) { live.add(flare(q.p, 8 + 40 * charge ** 2, 0xff7a30, 0.4 + 0.6 * charge)); live.add(streak(q.p, aim.clone().addScaledVector(q.d, 60), t > due - LOCK ? 0.16 : 0.1, 0xff3020, 0.35 + 0.4 * charge)); }
  for (const f of SHELLS) if (t >= f && t < f + dt - 1e-6) {
    const to = film.locks[f] ?? aim, d = to.clone().sub(q.p), l = d.length();
    film.shots.push({ kind: 'shell', p: q.p.clone(), d: d.divideScalar(l), v: SHELL, left: l - 26 });
    if (f === SHELLS[2]) film.shots.push({ kind: 'shell', p: q.p.clone(), d: lead(q.p, SHELL, t, 0.8).sub(q.p).normalize(), v: SHELL, left: l - 26, wait: 0.8 });
    fx.explosion(q.p, 2.4); film.smokes.push([plume(q.p, { high: 34, wide: 20, n: 12, color: 0x9a8f84, seed: f, opacity: 0.45 }), t, 2.4]);
    for (const x of w.legs) film.smokes.push([plume(x.foot.position.clone().multiplyScalar(UNIT).add(V(0, -8, 0)), { high: 20, wide: 24, n: 8, color: 0xc09468, opacity: 0.55, seed: 7 }), t, 1.8]);
  }
  if (t - fired < 0.14) live.add(flash(q, 110));
  // Close in, the same barrel throws a cone of small rounds.
  if (t >= CANISTER && !film.burnt.has('can')) { film.burnt.add('can'); fx.explosion(q.p, 1.6); film.cone = t; const to = lead(q.p, 300, t); for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 5 + 40 * Math.sqrt(i / 30), side = V(q.d.z, 0, -q.d.x).normalize(), d = to.clone().addScaledVector(side, Math.cos(a) * r).add(V(0, Math.sin(a) * r * 0.7, 0)).sub(q.p).normalize(); film.shots.push({ kind: 'round', p: q.p.clone().addScaledVector(d, (i * 0.618 % 1) * 40), d, v: 300, left: 520, color: 0xff8a30, r: 0.42 }); } }
  if (t - (film.cone ?? -9) < 0.14) live.add(flash(q, 90));
  // Its turrets: bursts of five where you will be, faster with every leg it loses.
  w.parts.turrets.map((g) => [g, g.getWorldPosition(V()).distanceTo(you)]).sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(([g], i) => { // the two nearest you
    aimPart(g, lead(g.getWorldPosition(V()), 260, t), 0.9);
    if (t < film.next[i] || t > CORE) return;
    const k = film.burst ??= [0, 0], m = [-0.144, 0.144].map((x) => mouth(g, x, 0.224, -1.85));
    for (const { p } of m) { const to = lead(p, 260, t), n = film.shots.length; film.shots.push({ kind: 'round', p, d: to.sub(p).normalize().add(V(Math.sin(n * 7.7), Math.sin(n * 5.3), Math.cos(n * 6.1)).multiplyScalar(0.035)).normalize(), v: 260, left: 520, color: 0xff3a20, r: 0.4 }); film.shots.push({ kind: 'flash', p, d: V(0, 0, 0), v: 0, left: 1, for: 0.05 }); }
    k[i] = (k[i] + 1) % 5; film.next[i] = t + (k[i] ? 0.11 : 1.05 - 0.2 * HITS.filter(([h]) => t > h).length);
  });
  // From its knees, missiles off the back of the yoke.
  if (t > 10.5 && !film.burnt.has('mis')) { film.burnt.add('mis'); film.missiles = [[-60, 30], [55, 46], [100, 16]].map(([x, y], i) => ({ a: heart.clone().add(V(i * 6 - 6, 6, 0)), x, y, t0: t + i * 0.18 })); }
  for (const m of film.missiles ?? []) { const u = (t - m.t0) / 1.9; if (u <= 0 || u >= 1) continue; const e = youAt(m.t0 + 1.9, T), side = V(e.z - at[1], 0, -(e.x - at[0])).normalize(); live.add(missile(m.a, m.a.clone().addScaledVector(side, m.x * 1.6).add(V(0, 90 + m.y, 0)), e.clone().addScaledVector(side, m.x * 0.35).add(V(0, 14, 0)), u)); }
  // Everything in the air, a frame on.
  film.shots = film.shots.filter((o) => {
    if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) { o.p.copy(q.p); film.again = t; fx.explosion(q.p, 2.4); } return true; }
    if (o.kind === 'flash') { live.add(flare(o.p, 15, 0xff7a34, 0.7)); return (o.for -= dt) > 0; }
    const go = Math.min(o.left, o.v * dt); o.p.addScaledVector(o.d, go); o.left -= go;
    if (o.kind === 'shell') {
      if (o.left > 0) { live.add(shell(o.p, o.d, { size: 1.5, trail: 130 })); return true; }
      fx.explosion(o.p, 1.7); film.smokes.push([flak(o.p, 60, o.p.x, 0.3), t, 1.3]); film.shake = Math.max(film.shake, 1.1 * Math.min(1, 45 / o.p.distanceTo(you))); return false;
    }
    if (o.p.y < T.surfaceAt(o.p.x, o.p.z)) { fx.hullHit(o.p); film.smokes.push([plume(o.p, { high: 12, wide: 5, n: 5, color: 0xb08050, opacity: 0.6, seed: o.p.x }), t, 0.8]); return false; }
    if (o.p.distanceTo(you) < 9 && !o.hit) { o.hit = true; fx.hullHit(o.p); live.add(flare(o.p, 26, 0x9ad8ff, 0.8)); film.shake = Math.max(film.shake, 0.5); return false; }
    live.add(tracer(o.p, o.p.clone().addScaledVector(o.d, 13), o.r, o.color));
    return o.left > 0;
  });
  if (t - (film.again ?? -9) < 0.14) live.add(flash(q, 110));
  // Your guns, on one knee after another, then on its core.
  const knee = HITS.find(([h]) => t < h + 0.05), mark = t > DOWN + 1.2 ? heart : knee && t > knee[0] - 1.1 ? w.knees[knee[1]].clone().multiplyScalar(UNIT) : null;
  if (mark && t < CORE + 0.1) {
    for (let i = 0; i < 4; i++) for (const x of [-2.2, 2.2]) { const u = (t * 2.2 + i / 4) % 1, a = you.clone().add(V(x, 0, 0).applyQuaternion(s.yours.quaternion)), v = mark.clone().sub(a), l = v.length(); live.add(bolt(a.addScaledVector(v.normalize(), 8 + u * (l - 14)), v, { long: 7, r: 0.22, color: 0x50c8ff })); }
    if (Math.floor(t * 12) !== Math.floor((t - dt) * 12)) fx.hullHit(mark.clone().addScaledVector(you.clone().sub(mark).normalize(), 7));
  }
  for (const [h, i] of HITS) if (t >= h && !film.burnt.has(i)) { film.burnt.add(i); fx.explosion(w.knees[i].clone().multiplyScalar(UNIT), 4); }
  for (const [h, i] of HITS) if (film.burnt.has(i)) { const p = plume(w.knees[i].clone().multiplyScalar(UNIT), { high: 110, wide: 12, n: 20, color: 0x1c1a18, fire: 0xff7a30, seed: i + 1, opacity: 0.8 }); p.userData.at(t * 0.16, Math.min(1, (t - h) * 1.2)); live.add(p); }
  if (t > DOWN + 0.85 && !film.burnt.has('fall')) { film.burnt.add('fall'); film.shake = 1; for (let i = 0; i < 9; i++) { const a = i * 0.7, x = at[0] + Math.cos(a) * 66, z = at[1] + Math.sin(a) * 66; film.smokes.push([plume(V(x, T.surfaceAt(x, z), z), { high: 30, wide: 38, n: 12, color: 0xc09468, seed: i + 20, opacity: 0.7 }), t, 2.6]); } }
  if (t > CORE && !film.burnt.has('core')) { film.burnt.add('core'); fx.explosion(heart, 11); film.shake = 1.4; for (let i = 0; i < 5; i++) fx.explosion(heart.clone().add(V(Math.cos(i * 1.3) * 34, -8, Math.sin(i * 1.3) * 34)), 4); film.smokes.push([plume(heart, { high: 230, wide: 34, n: 26, color: 0x1c1a18, fire: 0xff7a30, seed: 5, opacity: 0.85 }), t]); }
  if (t > CORE) live.add(flare(heart, 260, 0xffb060, 1.5 * Math.exp(-(t - CORE) * 3)));
  else if (t > DOWN + 1) live.add(flare(heart, 80, 0xff8a3c, 0.8 + 0.2 * Math.sin(t * 14)));
  for (const [m, from, life = 99] of film.smokes) { const age = t - from; if (age > life) continue; m.userData.at?.(age * 0.13, Math.min(1, 1.2 * (1 - age / life) + (life > 50 ? 1 : 0))); if (!m.userData.at) m.traverse((o) => { if (o.material) { o.userData.k ??= o.material.opacity; o.material.opacity = o.userData.k * (1 - age / life); } }); live.add(m); }
  // You roll into each turn; a hit or a near burst shakes you.
  film.shake *= Math.exp(-dt * 5);
  const side = V(Math.cos(face), 0, -Math.sin(face)), a = velOf(t + 0.12).sub(velOf(t - 0.12)).dot(side), k = film.shake;
  film.roll = (film.roll ?? 0) + (Math.max(-0.95, Math.min(0.95, a * 0.02)) - (film.roll ?? 0)) * 0.14;
  const look = V(at[0], T.surfaceAt(...at) + 78 - 36 * down, at[1]).lerp(youAt(t + 1, T).add(V(at[0], T.surfaceAt(...at) + 78 - 36 * down, at[1]).sub(you)), 0.35).add(V(Math.sin(t * 71), Math.sin(t * 83), Math.sin(t * 67)).multiplyScalar(6 * k)), dodging = JINKS.some(([j]) => t > j && t < j + 0.9);
  const dir = flyTo(s, you.clone().addScaledVector(UP, Math.sin(t * 90) * k * 0.6), look, { roll: film.roll + 0.12 * k * Math.sin(t * 60), speed: 0.8, boost: dodging });
  drawFrame(s, dir, { dt, settle: t === 0 ? 90 : 0 });
  gfx.render();
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
