// The Swarm's page: the prototype (swarm.js) played in the game's own sim and view, with its light, sky, camera, bolts and
// blasts. `swarmLooks.stage(options)` sets a scene up, `run(seconds)` plays it on, `shot()` gives the picture as it stands.
// pictures.mjs drives it.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { createRenderer } from '../../../src/render/renderer.js';
import { createView } from '../../../src/render/view.js';
import { forwardOf, upOf } from '../../../src/sim/flight.js';
import { mergeLoadout } from '../../../src/sim/loadout.js';
import { shipStats } from '../../../src/sim/progress.js';
import { difficulty } from '../../../src/sim/run.js';
import { createSim } from '../../../src/sim/world.js';
import { cellAt, CELLS, commandGeometry, droneGeometry } from './models.js';
import { SWARM, createSwarm, droneCount } from './swarm.js';
import { createSwarmView } from './view.js';

const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let gfx = null;

/**
 * A scene: `order` the shapes to fly, `sector`, `shape` 'A' or 'B', `hands` one of HANDS, `cam` one of CAMS (else the
 * game's own chase camera), `launch` the launch ship and the drones coming out of it, `rocks` false for clear space.
 */
function stage({ order = ['wall'], sector = 5, shape = 'B', hands = 'hold', cam = null, launch = false, seed = 3, bracket = true, guard = false, weak = 0, last = false, quality = 'high', swarmed = true, gun = 'pulse', missiles = ['flak', 'seeker', 'lance'] } = {}) {
  const random = createRng(3);
  Math.random = () => random.next(); // the same picture each time
  const canvas = document.querySelector('canvas');
  gfx ??= createRenderer(canvas);
  if (gfx.quality !== quality) gfx.setQuality(quality);
  else gfx.resize();
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, 5]));
  const ship = shipStats({ ship: 'wayfarer', shipSeed: 1, fleet: { wayfarer: { tracks, secondarySlots: 3, moduleSlots: 1 } }, mastery: {}, side: 'compact', standing: {} }); // fully upgraded, as the boss tests fly it
  const sim = createSim({ seed, environment: 'belt', bare: {}, ship, loadout: mergeLoadout({ primary: { id: gun, level: 5 }, secondarySlots: 3, secondaries: missiles.map((id) => ({ id, level: 5 })), shield: { id: 'standard', level: 5 } }), raiders: 'rogue' });
  sim.difficulty = difficulty(sector);
  sim.curve = sector;
  const me = sim.player, f = me.flight;
  me.dmg.hull = me.dmg.hullMax = 1e7;
  const launcher = launch ? { position: V(-20, 40, -330), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -1.02, 0.05)) } : null;
  const mouths = [];
  if (launch) for (let c = 0; c < CELLS.cols; c++) for (let r = 0; r < CELLS.rows; r++) { const at = cellAt(c, r, 1); if (Math.abs(at[2]) < 136) mouths.push(V(...at).applyQuaternion(launcher.quaternion).add(launcher.position)); }
  const views = [], swarm = !swarmed ? null : createSwarm(sim, {
    seed, sector, order, onEvent: (e) => views.forEach((v) => v.hear(e)), count: droneCount(sector),
    from: launch ? (i, n) => { const p = mouths[Math.floor((i / n) * mouths.length)]; return [p.x, p.y, p.z]; } : null,
  });
  const view = createView(sim, gfx), mine = swarm && createSwarmView(view.scene, swarm, me, view.effects, { shape, launcher });
  if (mine) views.push(mine);
  const state = { sim, swarm, view, mine, t: 0, launcher, mind: {}, aim: new THREE.Quaternion() };
  if (guard) for (const c of swarm.commands) c.defended = true;
  if (weak) for (const c of swarm.commands) { c.ship.dmg.hull *= weak; c.defended = weak < 0.5; }
  if (last) swarm.commands.forEach((c, i) => { if (i === 1) c.ship.dmg.hull *= 0.05; else c.ship.alive = false; }); // two down already, the third nearly
  if (launch) { // out of their cells in ripples, straight out, then up and over into a cloud
    const out = V(1, 0, 0).applyQuaternion(launcher.quaternion);
    for (let i = 0; i < swarm.N; i++) { swarm.thrown[i] = 0; swarm.wait[i] = 0; const s = 30 + 90 * ((i * 7919) % 100) / 100; swarm.vx[i] = out.x * s; swarm.vy[i] = out.y * s; swarm.vz[i] = out.z * s; }
    swarm.commands.forEach((c, i) => { c.pos.copy(launcher.position).addScaledVector(out, 90 + 20 * i).add(V(0, 40 - 34 * i, (i - 1) * 60)); c.vel.copy(out).multiplyScalar(12); c.lit = 9; });
    swarm.over = 2.2;
  }
  const render = gfx.render;
  state.render = render;
  gfx.render = () => { if (mine) mine.update(state.dt ?? DT); if (cam) CAMS[cam](state, gfx.camera); render(); };
  state.close = () => { gfx.render = render; view.dispose(); };

  /** The rest come back to the command drone nearest you, now. */
  state.defend = () => { const c = [...swarm.living()].sort((a, b) => a.pos.distanceTo(f.position) - b.pos.distanceTo(f.position))[0]; swarm.begin('defend', c); c.lit = 1.4; };

  /** `seconds` on, a frame each 1/60. */
  state.run = (seconds, each = null) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      const c = HANDS[hands](state) ?? {}, aim = c.aim ?? forwardOf(f.quaternion, V());
      state.aim.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), aim, c.up ?? V(0, 1, 0)));
      state.eye = state.eye ? state.eye.slerp(state.aim, 1 - Math.exp(-7 * DT)) : state.aim.clone();
      view.beforeStep();
      sim.step(DT, { aimDir: aim, aimUp: c.up ?? upOf(f.quaternion, V()), throttle: c.throttle ?? 0, boost: !!c.boost, fire: !!c.fire, secondary: !!c.secondary, select: c.select ?? 0, modules: [] });
      const events = view.frame(DT, 1, state.eye);
      if (swarm) { swarm.hear(events); swarm.step(DT); }
      state.t += DT;
      if (each?.(state)) return true;
    }
    return false;
  };
  state.shot = (label = null) => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = gfx.renderer.domElement.width; c.height = gfx.renderer.domElement.height;
    gfx.render();
    g.drawImage(gfx.renderer.domElement, 0, 0);
    if (bracket && swarm) for (const k of swarm.commands) if (k.ship.alive && k.lit > 0) box(g, k.pos, gfx.camera, c.width, c.height);
    if (label) say(g, label, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.92);
  };
  return state;
}

/** The target bracket on a lit command drone, as the HUD's: four corners. */
function box(g, pos, camera, w, h) {
  const p = pos.clone().project(camera), d = pos.distanceTo(camera.position);
  if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return;
  const x = ((p.x + 1) / 2) * w, y = ((1 - p.y) / 2) * h, r = Math.max(0.016 * h, (11 / d) * h * 0.71), l = r * 0.45;
  g.strokeStyle = 'rgba(255,225,170,0.95)';
  g.lineWidth = Math.max(2, h / 420);
  g.beginPath();
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(x + a * r, y + b * (r - l)); g.lineTo(x + a * r, y + b * r); g.lineTo(x + a * (r - l), y + b * r); }
  g.stroke();
}
function say(g, text, w, h) {
  g.font = `600 ${Math.round(h * 0.052)}px -apple-system, Helvetica, Arial, sans-serif`;
  g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(0,0,0,0.9)';
  g.shadowBlur = h * 0.012;
  g.fillStyle = '#f2ede2';
  text.split('\n').forEach((line, i, all) => g.fillText(line, w * 0.035, h * (0.94 - 0.068 * (all.length - 1 - i))));
  g.shadowBlur = 0;
}

/** The hands on the stick, by name: what they aim at, how fast, whether they fire. */
const nearLit = (s) => s.swarm.living().filter((c) => c.lit > 0 && !c.ship.hidden).sort((a, b) => a.pos.distanceTo(s.sim.player.flight.position) - b.pos.distanceTo(s.sim.player.flight.position))[0];
const toward = (s, p) => p.clone().sub(s.sim.player.flight.position).normalize();
const HANDS = {
  still: () => ({ throttle: -1 }),
  hold: (s) => ({ aim: toward(s, s.swarm.shape === 'cage' || s.swarm.shape === 'guns' ? s.sim.player.flight.position.clone().add(V(0, 0.05, -1)) : s.swarm.bound), throttle: -1 }),
  watch: (s) => ({ aim: toward(s, s.launcher ? s.launcher.position : s.swarm.bound), throttle: -1 }),
  shoot: (s) => { const lit = nearLit(s), p = lit ? lit.pos : s.swarm.bound; return { aim: toward(s, p), throttle: -0.4, fire: s.t > 1 }; },
  /** Flying on at a steady pace, looking where it goes. */
  cruise: (s) => ({ aim: s.mind.way ??= V(0.25, 0.05, -1).normalize(), throttle: 0.4 }),
  /** Aside from the spear as it comes. */
  dodge: (s) => (s.swarm.act === 'hold' && s.swarm.t > 1.35 ? { aim: s.mind.out ??= toward(s, s.swarm.at).cross(V(0, 1, 0)).normalize().add(V(0, 0.1, 0)).addScaledVector(toward(s, s.swarm.at), 0.4).normalize(), throttle: 1, boost: true } : { aim: toward(s, s.swarm.at), throttle: -0.6 }),
  /** Out through the side of the cage, guns first. */
  burst: (s) => (s.swarm.act === 'hold' && s.swarm.t > 2.2 ? { aim: s.mind.out ??= V(0.5, 0.15, -1).normalize(), throttle: 1, boost: s.swarm.t > 3.4, fire: true } : { aim: V(0.5, 0.15, -1).normalize(), throttle: -1 }),
  /** On the last command drone, once the wall stands. */
  finish: (s) => { const c = s.swarm.living()[0], f = s.sim.player.flight; return { aim: c ? toward(s, c.pos) : forwardOf(f.quaternion, V()), throttle: -1, fire: !!c && s.swarm.act === 'hold' && s.swarm.t > 0.6 }; },
  /** On one command drone till it is down, then the next. */
  hunt: (s) => { const live = s.swarm.living(), lit = live.filter((c) => c.lit > 0), c = lit.includes(s.mind.on) ? s.mind.on : (s.mind.on = nearLit(s) ?? live[0]), f = s.sim.player.flight; if (!c) return { throttle: 0 }; const d = c.pos.distanceTo(f.position), lead = c.pos.clone().sub(f.position).addScaledVector(c.vel.clone().sub(f.velocity), d / 420); return { aim: lead.normalize(), throttle: d > 170 ? 1 : -0.6, fire: true }; },
  /** The lance let go into the thick of the wall. */
  lance: (s) => ({ ...HANDS.bore(s), fire: false, select: 2, secondary: s.t > 0.5 && (s.swarm.act !== 'hold' || s.swarm.t < 1.4) }),
  flak: (s) => ({ ...HANDS.bore(s), select: 0, secondary: s.swarm.act === 'hold' && s.t % 0.8 < 0.4 }),
  bore: (s) => { // guns held on one spot of the wall
    const w = s.swarm; s.mind.x ??= 8; s.mind.y ??= 6;
    const at = w.at.clone().addScaledVector(w.right, s.mind.x).addScaledVector(w.up, s.mind.y);
    let near = Infinity, who = 0;
    for (let i = 0; i < w.N; i++) if (w.state[i] === 1) { const d = Math.hypot(w.px[i] - at.x, w.py[i] - at.y, w.pz[i] - at.z); if (d < near) { near = d; who = i; } }
    return { aim: toward(s, V(w.px[who], w.py[who], w.pz[who])), throttle: -1, fire: w.act === 'hold' || w.t > 1.6 };
  },
};
const CAMS = {
  /** From behind and beside your ship, looking at the middle of the swarm: both in shot. */
  side: (s, cam) => { const p = s.sim.player.flight.position, to = s.swarm.bound.clone().sub(p).normalize(); cam.position.copy(p).addScaledVector(to, -26).add(V(12, 9, 0)); cam.up.set(0, 1, 0); cam.lookAt(p.clone().addScaledVector(to, 140)); },
  /** Off your ship's shoulder, a charge coming in across the picture: its length seen, not only its point. */
  flank: (s, cam) => { const p = s.sim.player.flight.position, to = s.mind.to ??= s.swarm.at.clone().sub(p).normalize(), side = to.clone().cross(V(0, 1, 0)).normalize(); cam.position.copy(p).addScaledVector(to, -6).addScaledVector(side, 44).add(V(0, 15, 0)); cam.up.set(0, 1, 0); cam.lookAt(p.clone().addScaledVector(to, 44)); },
  /** Your own view, from farther back: the ship small in the middle, more of what is round it. */
  wide: (s, cam) => { const f = s.sim.player.flight, ahead = forwardOf(f.quaternion, V()); cam.position.copy(f.position).addScaledVector(ahead, -46).add(V(0, 17, 0)); cam.up.set(0, 1, 0); cam.lookAt(f.position.clone().addScaledVector(ahead, 60)); },
  /** Outside the whole shape, you in the middle of it. */
  /** Outside a shut cage, all of it in the picture and you in the middle. */
  cage: (s, cam) => { const p = s.sim.player.flight.position; cam.position.copy(p).add(V(45, 62, 112)); cam.up.set(0, 1, 0); cam.lookAt(p); },
  out: (s, cam) => { const p = s.sim.player.flight.position; cam.position.copy(p).add(V(60, 95, 215)); cam.up.set(0, 1, 0); cam.lookAt(p); },
};

/** The machines close up, in the game's light: `list` of { kind: 'drone' | 'command', shape, at, yaw, pitch, lit }, and your ship. */
function portrait({ list, eye = [14, 9, 26], look = [0, 0, 0], fov = 40, ship = null, label = null }) {
  const s = stage({ order: ['wall'], hands: 'still', bracket: false }), { scene } = s.view, me = s.sim.player.flight;
  s.run(0.1);
  s.mine.body.visible = false;
  for (const c of s.mine.commands) { c.mesh.scale.setScalar(0.0001); c.halo.material.opacity = 0; c.halo.scale.setScalar(0.0001); }
  const base = V(0, 0, 0);
  me.position.copy(ship ? base.clone().add(V(...ship.at)) : V(0, 0, 4000));
  me.quaternion.setFromEuler(new THREE.Euler(ship?.pitch ?? 0, ship?.yaw ?? 0, ship?.roll ?? 0));
  me.velocity.set(0, 0, 0);
  const commandSteel = s.mine.commands[0].mesh.material;
  for (const m of list) {
    const mat = commandSteel.clone();
    mat.onBeforeCompile = commandSteel.onBeforeCompile;
    mat.userData = { light: { value: new THREE.Vector4(m.tell ?? 0.4, m.lit ?? 0, 0.55, 1) } };
    const own = mat.userData.light, hook = commandSteel.onBeforeCompile;
    mat.onBeforeCompile = (sh) => { hook(sh); sh.uniforms.uLight = own; };
    mat.customProgramCacheKey = () => `portrait${list.indexOf(m)}`;
    const mesh = new THREE.Mesh(m.kind === 'drone' ? droneGeometry(m.shape, true) : commandGeometry(m.shape), mat);
    mesh.position.copy(base).add(V(...m.at));
    mesh.rotation.set(m.pitch ?? 0, m.yaw ?? 0, m.roll ?? 0, 'YXZ');
    scene.add(mesh);
  }
  const over = (cam) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(base).add(V(...eye)); cam.up.set(0, 1, 0); cam.lookAt(base.clone().add(V(...look))); };
  const inner = s.render;
  gfx.render = () => { over(gfx.camera); inner(); };
  s.sim.player.prev?.position?.copy(me.position);
  s.view.beforeStep();
  s.view.frame(0.0001, 1, me.quaternion.clone());
  const url = s.shot(label);
  s.close();
  return url;
}

/** The GPU's milliseconds a frame as the scene stands: `frames` drawn back to back, the GPU waited for; the best of `rounds`. */
function gpu(state, { frames = 6, rounds = 5 } = {}) {
  const gl = gfx.renderer.getContext(), pixel = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel), best = [];
  for (let r = 0; r < rounds; r++) { gfx.render(); wait(); const t = performance.now(); for (let i = 0; i < frames; i++) gfx.render(); wait(); best.push((performance.now() - t) / frames); }
  gfx.renderer.info.autoReset = false; gfx.renderer.info.reset(); gfx.render();
  const { calls, triangles } = gfx.renderer.info.render;
  gfx.renderer.info.autoReset = true;
  return { best: Math.min(...best), median: best.sort((a, b) => a - b)[rounds >> 1], calls, triangles };
}
/** Pictures one over another, as one. */
async function stack(urls) {
  const images = await Promise.all(urls.map((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; }))), gap = 14, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = images[0].width;
  c.height = images.reduce((h, i) => h + i.height + gap, -gap);
  g.fillStyle = '#1a1c20';
  g.fillRect(0, 0, c.width, c.height);
  let y = 0;
  for (const i of images) { g.drawImage(i, 0, y); y += i.height + gap; }
  return c.toDataURL('image/jpeg', 0.88);
}
window.swarmLooks = { stack, stage, portrait, gpu, SWARM, HANDS, CAMS, THREE };
