// The great walkers (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1) as finished models, before any
// sim of theirs: each on its own gait over a planet's real ground, its attacks worked by hand and drawn with the mockups'
// shots (docs/mockups/planet-fights/acts.js).
//
//   npm run film -- walkers <out> [--stills]
import * as THREE from 'three';
import { curtain, flak, flash, lance, missile, shell, stream, tracer } from '../../../docs/mockups/planet-fights/acts.js';
import { flare } from '../../../docs/mockups/planet-fights/fx.js';
import { aimAt, breakKnee, createGait, fell, mouthOf, onBody, placeGait, stepGait } from '../../../src/gen/walkergait.js';
import { WALKERS } from '../../../src/gen/walkerplan.js';
import { createWalker } from '../../../src/render/walker.js';
import { createWreckFire } from '../../../src/render/wreckfire.js';
import { f, planet, sim, sw, v } from '../kit.js';

const V = (p) => new THREE.Vector3(...(Array.isArray(p) ? p : [p.x, p.y, p.z])), DT = 1 / 60;
const ground = (x, z) => sim.terrain.surfaceAt(x, z), smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
let w, g, shots, blaze, t, speed, turn, act, home, you;

/** The way over the gentlest ground clear of all that stands, `long` far: { x, z, yaw }. */
function way(long, wide) {
  let best = null;
  const near = [];
  for (let x = -1300; x <= 1300; x += 130) for (let z = -1300; z <= 1300; z += 130) for (let a = 0; a < 8; a++) {
    const yaw = (a / 8) * Math.PI * 2;
    let lo = Infinity, hi = -Infinity, worst = 0;
    for (let d = -wide; d <= long + wide; d += 45) for (const s of [-wide, 0, wide]) { const y = ground(x - Math.sin(yaw) * d + Math.cos(yaw) * s, z - Math.cos(yaw) * d - Math.sin(yaw) * s); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    worst = hi - lo;
    if (best && worst >= best.worst) continue; // (what stands there only makes it worse)
    near.length = 0;
    sim.obstacleGrid.query(new THREE.Vector3(x - Math.sin(yaw) * long * 0.5, ground(x, z), z - Math.cos(yaw) * long * 0.5), long * 0.5 + 260, near);
    worst += 40 * near.filter((o) => o.alive && o.radius > 4 && o.pos.y + o.radius > ground(o.pos.x, o.pos.z) + 8).length;
    if (best && worst >= best.worst) continue;
    best = { x, z, yaw, worst };
  }
  return best;
}
/** Walker `id` on `biome`, `lead` seconds into its walk; `act(t)` works it each frame, at `t` seconds. */
function stage(id, biome, { pace = 9, lead = 9, spin = 0, seed = 4242, works }) {
  planet(biome, { sectorSeed: seed });
  for (const e of sim.enemies) e.alive = false;
  for (const old of sw.gfx.scene.children.filter((o) => o.name === 'walker film')) old.removeFromParent();
  const all = new THREE.Group();
  all.name = 'walker film';
  sw.gfx.scene.add(all);
  home = way(200, 130);
  w = createWalker(id); g = placeGait(createGait(WALKERS[id]), ground, home.x, home.z, home.yaw);
  w.object.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  all.add(w.object);
  shots = new THREE.Group(); all.add(shots);
  blaze = createWreckFire(all, 200, new THREE.Vector3(...(sim.plan?.star?.pos ?? [0, 1, 0])));
  for (let s = 0; s < lead; s += 1 / 30) stepGait(g, 1 / 30, ground, pace, 0);
  t = 0; speed = pace; turn = spin; act = works; you = null;
  step(0);
}
function step(dt) {
  for (const e of sim.enemies) if (e.alive) e.alive = false;
  stepGait(g, dt, ground, speed, turn);
  shots.clear();
  act?.(t);
  w.body.pose(); w.follow(g); w.update(dt);
  w.object.updateMatrixWorld(true);
  blaze.sync(w.fires, t, 'high');
  // Your ship: where `you` says, or out of the picture over the walker, where the ground is drawn for it (under the ceiling: past it you have left).
  const p = you ?? { x: g.pos[0], y: sim.terrain.ceiling - 60, z: g.pos[2] };
  f.position.set(p.x, p.y, p.z);
  if (you?.to) { const m = new f.quaternion.constructor(); const d = V(you.to).sub(V(p)).normalize(); m.setFromUnitVectors(v(0, 0, -1), v(d.x, d.y, d.z)); f.quaternion.copy(m); sw.aim.reset(m); f.velocity.set(d.x * 30, d.y * 30, d.z * 30); } else f.velocity.set(0, 0, 0);
  t += dt;
}
const fly = () => step(DT);
/** A place in the body's frame, turned level: `ahead`, `right`, `up` from its middle. */
const by = (ahead, right, up) => { const c = Math.cos(g.yaw), s = Math.sin(g.yaw); const x = g.pos[0] - s * ahead + c * right, z = g.pos[2] - c * ahead - s * right; return v(x, Math.max(g.pos[1] + up, ground(x, z) + 9), z); };
const middle = (up = 0) => v(g.pos[0], g.pos[1] + up, g.pos[2]);

const at = [0, 0, 0], dir = [0, 0, 0];
const gunOf = (name) => WALKERS[w.plan.id].guns.find((o) => o.name === name), dial = (name) => w.body.fittings[name];
/** Gun `name` turned toward `p`, all the way or `share` of it from its rest. */
function lay(name, p, share = 1) { const gun = gunOf(name), d = dial(name); aimAt(g, gun, [p.x, p.y, p.z], d); d.yaw = gun.rest + (d.yaw - gun.rest) * share; d.pitch *= share; }
const mouth = (name, i = 0) => { mouthOf(g, gunOf(name), dial(name), i, at, dir); return { p: V(at), d: V(dir) }; };
/** Every turret firing bursts, each at the first of `at` it bears on. */
function turrets(at, time, { size = 0.9, every = 1.3 } = {}) {
  for (const gun of w.plan.guns) if (gun.kind === 'turret') {
    const n = Number(gun.name.at(-1)), d = dial(gun.name), bears = [at].flat().some((p) => aimAt(g, gun, [p.x, p.y, p.z], d)), u = ((time + n * 0.41) % every) / every;
    d.heat = bears && u > 0.55 ? 1 : 0;
    if (!bears || u > 0.5) continue;
    for (let i = 0; i < 2; i++) { const m = mouth(gun.name, i); if (u < 0.3 && (Math.floor(u * 40) + i) % 2) { shots.add(flash(m, 11 * size)); d.kick = 0.6; } shots.add(stream(m.p, m.p.clone().addScaledVector(m.d, 340), { n: 4, from: u * 1.6, till: Math.min(1, u * 1.6 + 0.35), r: 0.4 * size, long: 15, wander: 2, seed: i + n })); }
  }
}

const target = (ahead, right, up) => V(by(ahead, right, up));
/** The siege gun's great shell: the lamps run out along the barrel, a thin line follows, the shot. */
function shellShot(time, p, hit = 2.9) {
  const d = dial('gun');
  lay('gun', p, smooth(ramp(time, 0, 1.6)));
  d.heat = time < hit ? ramp(time, 0.3, hit - 0.3) : 0; d.kick = time > hit ? Math.exp(-(time - hit) * 2.2) * ramp(time, hit, hit + 0.05) : 0;
  const m = mouth('gun');
  if (time > 1.2 && time < hit) shots.add(tracer(m.p, m.p.clone().addScaledVector(m.d, 700), 0.25, 0xff2a18, 0.7));
  const past = time - hit;
  if (past > 0 && past < 0.3) shots.add(flash(m, 110 * (1 - past)));
  if (past > 0 && past < 1.6) { const q = m.p.clone().addScaledVector(m.d, 30 + 520 * past); shots.add(shell(q, m.d, { size: 1.4, trail: Math.min(230, 500 * past) })); }
}

const SCENE = (words, seconds, set, eye, look, more) => ({ words, seconds, set, fly, eye, at: look, cut: true, rigid: true, fov: 48, ...more });
export const SCENES = {
  siege: SCENE('The siege gun: six legs, one great gun', 4.2, () => stage('siege', 'desert', {}), (u) => by(250 - 60 * u, 150 - 30 * u, -62), () => middle(4)),
  shell: SCENE('It kills from far off', 4.6, () => stage('siege', 'desert', { pace: 0, lead: 20, works: (time) => { shellShot(time, target(700, 130, 90)); turrets(target(400, 260, 120), time); } }), (u) => by(95 + 20 * u, 215, 34), () => by(60, 0, 6)),
  cone: SCENE('Close in, a cone of small rounds', 2.8, () => stage('siege', 'desert', { pace: 0, lead: 20, works: (time) => {
    lay('gun', target(300, -30, 60)); dial('shutter').open = ramp(time, 0.1, 0.7); dial('shutter').heat = ramp(time, 0.2, 0.9); dial('gun').heat = ramp(time, 0.2, 1.1);
    const past = time - 1.2, m = mouth('gun');
    if (past > 0) { if (past < 0.35) shots.add(flash(m, 80)); for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 0.34 * Math.sqrt((i + 0.5) / 18), side = new THREE.Vector3(0, 1, 0).cross(m.d).normalize(), up = m.d.clone().cross(side), way = m.d.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize(), q = m.p.clone().addScaledVector(way, 300 * past); shots.add(tracer(q, q.clone().addScaledVector(way, 20), 0.5, 0xff7a30, 0.5)); } }
  } }), () => by(210, 235, 18), () => by(150, 0, 14)),
  gantry: SCENE('The gantry: a bridge on four legs', 4.2, () => stage('gantry', 'desert', { works: (time) => { const p = by(-330 + 108 * time, 12, -48); you = p; you.to = by(400, 0, -30); dial('beam').run = Math.sin(time * 0.6) * 0.7; } }), (u) => by(260 - 30 * u, 170, -78), () => middle(-22)),
  sweep: SCENE('It sweeps its beam across your path', 4.2, () => stage('gantry', 'desert', { pace: 0, lead: 20, works: (time) => {
    const from = target(420, -260, 40), to = target(420, 330, 40), cut = smooth(ramp(time, 1.8, 3.2)), p = from.clone().lerp(to, cut), d = dial('beam');
    d.run = -0.6 + 1.2 * cut; lay('beam', p); d.heat = ramp(time, 0, 1.4) * (time < 3.4 ? 1 : 0); dial('sweep-right').heat = time < 3.4 ? ramp(time, 0.2, 1.6) : 0;
    const m = mouth('beam'), end = m.p.clone().addScaledVector(m.d, 620);
    if (time > 0.4 && time < 1.8) shots.add(tracer(m.p, end, 0.25, 0xff2a18, 0.8));
    if (time >= 1.8 && time < 3.3) { shots.add(lance(m.p, end, { r: 2.2, burn: false }), flare(m.p, 60, 0xff7a40, 1)); d.kick = 0.4; }
    turrets(target(300, 260, 120), time);
  } }), () => by(235, 250, 26), () => by(70, 10, -14)),
  curtain: SCENE('Under it, fire comes down', 3, () => stage('gantry', 'desert', { pace: 0, lead: 20, works: (time) => {
    dial('curtain').heat = time < 2.6 ? ramp(time, 0, 1.3) : 0;
    if (time > 1.4 && time < 2.7) shots.add(curtain(V(onBody(g, [w.plan.curtain.from, w.plan.curtain.y, 0], at)), V(onBody(g, [w.plan.curtain.to, w.plan.curtain.y, 0], at)), ground, { t: ramp(time, 1.4, 2.4) }));
  } }), () => by(180, 60, -72), () => middle(-45)),
  keep: SCENE('The keep: five legs, no front', 4, () => stage('keep', 'ice', {}), (u) => by(210 - 40 * u, 140, -40), () => middle(30)),
  salvo: SCENE('Guns and missiles all round', 4.4, () => stage('keep', 'ice', { pace: 0, lead: 20, works: (time) => {
    const p = target(120, 420, 190), open = ramp(time, 0.2, 1.3) * (1 - ramp(time, 3.4, 4.4)), gone = [0, 0, 0, 0, 0].map((_, i) => time - 1.6 - i * 0.24);
    Object.assign(dial('missiles'), { open, heat: ramp(time, 0.3, 1.2) * (1 - ramp(time, 3.2, 3.8)), spent: gone.filter((s) => s > 0).length / 5 }); dial('house').open = 0.18 * open; lay('flak', p); dial('flak').heat = 1;
    gone.forEach((s, i) => { if (s <= 0 || s > 2.6) return; const a = V(onBody(g, w.plan.missiles[i], at)), up = a.clone().add(new THREE.Vector3((a.x - g.pos[0]) * 5, 170, (a.z - g.pos[2]) * 5)); shots.add(missile(a, up, p.clone().add(new THREE.Vector3(i * 14, 20, 0)), Math.min(0.98, s / 2.6))); });
    for (let i = 0; i < 4; i++) { const s = ((time + i * 0.45) % 1.8) - 0.6; if (s < 0) { if (s > -0.12) { shots.add(flash(mouth('flak', i), 18)); dial('flak').kick = 0.8; } } else shots.add(flak(p.clone().add(new THREE.Vector3(Math.sin(i * 4) * 60, Math.cos(i * 7) * 34, Math.cos(i * 3) * 60)), 30, i, s / 1.2)); }
    turrets([target(330, -170, 50), target(-170, 330, 50), target(-300, -200, 60)], time);
  } }), (u) => by(170, 175 - 40 * u, -4), () => middle(44)),
  knees: SCENE('Three knees gone, and its core lies bare', 4.8, () => stage('siege', 'desert', { pace: 0, lead: 20, works: (time) => {
    [[0.3, 1], [1.1, 3], [1.9, 5]].forEach(([when, leg]) => { if (time > when && !g.legs[leg].broken) { breakKnee(g, leg); w.loseKnee(leg); } if (time > when && time < when + 0.4) shots.add(flare(V(g.legs[leg].knee), 90 * (1 - (time - when) / 0.4), 0xffa050, 1.2)); });
    dial('house').open = ramp(time, 2.6, 4); dial('core').heat = 0.25 + 0.35 * ramp(time, 2.6, 4) + 0.05 * Math.sin(time * 5);
  } }), (u) => by(-170 + 40 * u, -120 + 40 * u, 80 + 25 * u), () => by(-14, 0, 8), { fov: 52 }),
  fall: SCENE('It groans, and falls', 3.8, () => stage('siege', 'desert', { pace: 0, lead: 20, works: (time) => {
    if (time === 0) { for (const leg of [1, 3, 5]) { breakKnee(g, leg); w.loseKnee(leg); } for (let s = 0; s < 8; s += 1 / 30) stepGait(g, 1 / 30, ground); }
    dial('house').open = 1; if (!g.dead) dial('core').heat = 0.6 + ramp(time, 0, 0.4) * 0.4;
    if (!g.dead) dial('core').spent = ramp(time, 0, 0.4);
    if (time > 0.4 && !g.dead) { fell(g); w.wreck(); }
    const core = V(onBody(g, w.plan.core.at, at));
    if (time > 0.4 && time < 1.1) shots.add(flare(core, 190 * (1 - (time - 0.4) / 0.7), 0xffb060, 1.4));
  } }), () => by(-150, -105, 95), () => by(-6, 0, 4), { fov: 52 }),
};
