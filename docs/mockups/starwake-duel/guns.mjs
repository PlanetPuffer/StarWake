// The Starwake's guns and abilities in the duel, for the third film: the game's own ship, guns and fire, flown for it and seen
// from outside, each change of guns shown first (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its weapons").
//
//   npm run film -- docs/mockups/starwake-duel/guns.mjs <out folder> [--stills] [--only rail,scatter]
import { createRng } from '../../../src/core/rng.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { createAbility } from '../../../src/sim/abilities.js';
import { cam, f, inShip, key, point, run, sector, sim, slow, sw, tough, v } from '../../../scripts/film/kit.js';

const SKY = 5, BARE = [0.25, 0.8], PACE = 70; // a sector with a dark, cool sky; when its mounts stand empty; how fast it flies on
let foe = null, course = null, clock = 0, you = null, board = null, hidden = [], start, went = false, facing = 0, bends = 0;
/** `x, y, z` off ship `s`, in its own frame. */
const by = (s, x, y, z) => v(x, y, z).applyQuaternion(s.quaternion).add(s.position);
/** Where its ship is drawn: a step behind where the sim has it. */
const drawn = () => { const m = sw.view.poseOf(sim.player); return { quaternion: m.quaternion, position: m.position }; };
const hull = () => { let found = null; sw.view.poseOf(sim.player).traverse((o) => { if (!found && o.isMesh && o.material?.userData?.u?.uPaint) found = o; }); return found; };
/** The guns off their mounts, or on again. */
function guns(on) {
  const u = hull().material.userData.u, all = Object.values(u).flatMap(({ value }) => (Array.isArray(value) && value[0]?.isVector4 ? value : []));
  if (on) { for (const [q, w] of hidden) q.w = w; hidden = []; return; }
  const was = all.map((q) => q.w); let o = sw.view.poseOf(sim.player); while (o && !o.userData.lose) o = o.children.find((c) => c.userData.lose) ?? null;
  o?.userData.lose(Array.from({ length: 12 }, (_, i) => `turret${i}`)); hidden = all.flatMap((q, i) => (q.w === was[i] ? [] : [[q, was[i]]]));
}
/** The name and the line of the scene, and over the picture a white flash at each mount `k` strong, and the clamp's hold on you, `grip` strong. */
function show(name, line, k = 0, grip = 0) {
  board ??= document.body.appendChild(Object.assign(document.createElement('canvas'), { width: 1280, height: 720, style: 'position:fixed;inset:0;width:1280px;height:720px;z-index:100;pointer-events:none' }));
  const g = board.getContext('2d'); g.clearRect(0, 0, 1280, 720); g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 8; g.font = '700 38px system-ui, sans-serif'; g.fillText(name, 40, 636); g.font = '500 28px system-ui, sans-serif'; g.fillText(line, 40, 678); g.shadowBlur = 0;
  if (grip > 0) { const at = (p) => { const q = p.clone().project(cam); return [(q.x + 1) * 640, (1 - q.y) * 360]; }, [ax, ay] = at(by(drawn(), 0, 0.5, -9)), [bx, by_] = at(you.position); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; for (const [w, c] of [[26, 0.12], [12, 0.25], [4, 0.9]]) { g.strokeStyle = `rgba(255,205,130,${c * grip})`; g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by_); g.stroke(); } g.strokeStyle = `rgba(255,225,170,${0.8 * grip})`; g.lineWidth = 3; g.beginPath(); g.ellipse(bx, by_, 46, 34, 0, 0, 7); g.stroke(); g.globalCompositeOperation = 'source-over'; }
  if (k > 0) { g.globalCompositeOperation = 'lighter'; for (const p of [[4.35, 0.9, -1], [-4.35, 0.9, -1], [5.9, 0.9, 1], [-5.9, 0.9, 1]]) { const q = by(drawn(), ...p).project(cam), x = (q.x + 1) * 640, y = (1 - q.y) * 360, r = 30 + 120 * k, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(255,255,255,${k})`); c.addColorStop(0.25, `rgba(255,240,210,${0.6 * k})`); c.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.globalCompositeOperation = 'source-over'; }
}
/** The Starwake in open space with `primary` and `second` on, and you (a stock ship) `far` before it, flying the same way. */
function armed(primary, second, { ability = null, modules = [], far, side = null }) {
  inShip('starwake', { primary, secondaries: [second], modules, side });
  sector(6, { sectorSeed: SKY, mix: { kind: 'solo', wing: 0 } });
  slow(1); sw.input.fire = sw.input.secondary = false;
  foe = sim.enemies.find((e) => !e.mount); tough(foe, 60); foe.dmg.shield = foe.dmg.shieldMax = 0; sim.player.target = foe; if (ability) sim.player.ability = createAbility(ability, 5); sim.asteroids.forEach((a) => { if (a.pos.distanceTo(f.position) < 1500) a.pos.multiplyScalar(5); });
  you ??= buildShipMesh(planShip(createRng(3), 'wayfarer', null, null), wornPalette(createRng(3), 'compact')); sw.gfx.scene.add(you); you.scale.setScalar(1.5);
  const sun = v(...sim.plan.star.pos).sub(f.position).setY(0).normalize().applyAxisAngle(v(0, 1, 0), -0.7); point(f.position.clone().sub(sun)); // (the star behind it and aside, so that what the eye sees is lit)
  start = f.quaternion.clone(); course = start.clone(); clock = 0; went = false; bends = 0; level(); hold(far, 0, 0); run(0.2);
}
const level = () => { if (bends) course = turned(bends); f.quaternion.copy(course); sw.aim.reset(course); f.velocity.copy(v(0, 0, -PACE).applyQuaternion(bends ? course : start)); f.throttle = 0.5; };
/** You `far` before it: the game's enemy there, unseen, in your shape. */
function hold(far, x, y, held = true) {
  for (const e of sim.enemies) if (e !== foe) e.alive = false;
  Object.assign(foe, { alive: true, arrive: null, stun: 99 }); foe.dmg.shield = 0; foe.flight.velocity.copy(f.velocity); if (held) { foe.flight.position.copy(by(f, x, y, -far)); foe.flight.quaternion.copy(start); }
  const seen = sw.view.poseOf(foe); seen.scale?.setScalar(0.001); you.position.copy(foe.flight.position); you.quaternion.copy(start).multiply(start.clone().setFromAxisAngle(v(0, 1, 0), facing)).multiply(start.clone().setFromAxisAngle(v(0, 0, 1), 0.5 * Math.sin(clock * 1.7)));
}
/** A change of guns, and then what the new ones do. `slot`: 'fire' or 'secondary'. */
const gun = (name, line, primary, second, { slot = 'fire', far = 90, seconds = 3.3, side = null, eye = [-15, 10.5, 16], look = [0, 0.5, -15], fov = 42, on = [1.15, 9] } = {}) => ({
  seconds, rigid: true, fov, set: () => { facing = 0; armed(primary, second, { far, side }); },
  fly: () => {
    clock += 1 / 60; level(); hold(far, 5 * Math.sin(clock * 1.3), 3 * Math.sin(clock)); if (clock >= BARE[0] && clock < BARE[1] && !hidden.length) guns(false); if (clock >= BARE[1] && hidden.length) guns(true);
    sim.player.target = foe; sw.input[slot] = clock > on[0] && clock < on[1];
  },
  eye: () => by(f, ...eye), at: () => by(f, ...look), up: () => { const k = clock - BARE[1]; cam.up.copy(v(0, 1, 0).applyQuaternion(start)); cam.lookAt(by(f, ...look)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); show(name, line, k > 0 && k < 0.4 ? 1 - k / 0.4 : 0); return v(0, 1, 0).applyQuaternion(start); },
});
const turned = (yaw) => start.clone().multiply(start.clone().setFromAxisAngle(v(0, 1, 0), yaw));
/** What you fire at it, from where you are: `n` bolts from second `from`, or missiles. */
const volley = (from, n) => { const i = Math.round((clock - from) / 0.1); if (i >= 0 && i < n && Math.abs(clock - from - i * 0.1) < 1 / 120) for (const side of [-1.6, 1.6]) { const pos = by({ quaternion: you.quaternion, position: you.position }, side, 0, -6); sim.projectiles.spawn({ pos, vel: f.position.clone().sub(pos).normalize().multiplyScalar(230).add(f.velocity), damage: 1, owner: 'enemy', life: 1.5, radius: 0.6 }); } };
const missiles = () => { for (const k of [-1.5, -0.5, 0.5, 1.5]) sim.ordnance.spawn({ kind: 'missile', pos: by({ quaternion: you.quaternion, position: you.position }, 5 * k, 2, -8), vel: v(6 * k, 5, -60).applyQuaternion(you.quaternion).add(f.velocity), damage: 1, life: 12, turnRate: 1.6, speed: PACE + 62, target: sim.player, targetId: sim.player.id, owner: 'enemy' }); };
/** What you do, and what it answers with: ability `id`, or the module `id` when `by_` is its key; `act` each frame. */
const answer = (name, line, id, { by_ = 'KeyX', far = 90, seconds = 3.2, at = 0.9, eye, look, fov = 50, facing: faces = 0, held = () => true, stats = {}, act = () => {}, over = () => 0 }) => ({
  seconds, rigid: true, fov, set: () => { facing = faces; const away = typeof far === 'function' ? far(0) : far; armed('pulse', 'seeker', by_ === 'KeyX' ? { ability: id, far: away } : { modules: [id], far: away }); if (by_ === 'KeyX') Object.assign(sim.player.ability.stats, stats); },
  fly: () => { clock += 1 / 60; level(); hold(typeof far === 'function' ? far(clock) : far, 3 * Math.sin(clock * 1.3), 2 * Math.sin(clock), held()); sim.player.target = foe; if (clock > at && !went) { went = true; key(by_); } else if (clock > at + 0.25) key(by_, false); sw.input.fire = false; act(clock); },
  eye: () => eye(), at: () => look(), up: () => { cam.up.copy(v(0, 1, 0).applyQuaternion(start)); cam.lookAt(look()); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); show(name, line, 0, over(clock)); return v(0, 1, 0).applyQuaternion(start); },
});
const its = (x, y, z) => () => by({ quaternion: start, position: f.position }, x, y, z), yours = (x, y, z) => () => by({ quaternion: start, position: you.position }, x, y, z);
export const SCENES = {
  rail: gun('Rail driver', 'Its guns change, both at once, every 15 seconds', 'rail', 'seeker', { far: 50, seconds: 3.4 }),
  arc: gun('Arc caster', 'It leaps to you, close by. Be further off', 'arccaster', 'mines', { far: 34, seconds: 3 }),
  scatter: gun('Scatter gun', 'It comes close first', 'scatter', 'flak', { far: 34, seconds: 3 }),
  beam: gun('Beam carbine', 'It warms as it holds you. Break the line', 'beamcarbine', 'emp', { far: 42, seconds: 3.1, side: 'compact' }),
  swarm: gun('Swarm pod', 'Eight at once. Turn inside them', 'needlegun', 'swarm', { slot: 'secondary', on: [0.95, 1.75], far: 60, seconds: 3.1 }),
  lance: gun('Lance', 'Light gathers, and then a line', 'pulse', 'lance', { slot: 'secondary', on: [0.9, 1.9], far: 55, seconds: 2.9 }),
  cloak: answer('You hurt it badly: it cloaks', 'But its wake goes on. Follow the gold', 'cloak', { by_: 'KeyQ', far: -36, seconds: 4, at: 1.2, eye: its(-30, 26, 58), look: its(-2, 0, 14), act: (t) => { volley(0.2, 10); bends = 0.5 * Math.sin(t * 1.2); const seen = sw.view.poseOf(sim.player); seen.scale?.setScalar(t > 1.6 ? 0.001 : 1); } }),
  blink: answer('You fire at it: it blinks', 'Aside, and it is on your flank, firing', 'phaseblink', { far: 46, seconds: 2.5, at: 1.05, facing: Math.PI, stats: { distance: 50 }, eye: yours(-44, 27, 44), look: yours(0, 0, 17), held: () => !went, act: (t) => { volley(0.55, 6); if (t > 0.95 && t < 1.3) course = turned(-0.75); if (t > 1.45) { const to = you.position.clone().sub(f.position).applyQuaternion(start.clone().invert()); course = turned(Math.atan2(-to.x, -to.z)); sw.input.fire = t > 1.6; } } }),
  flares: answer('You launch missiles: it throws flares', 'Two launches, one after the other, beat it', 'flares', { by_: 'KeyQ', far: -85, seconds: 3, at: 0.95, eye: its(-40, 26, 40), look: its(4, 0, 14), act: (t) => { if (Math.abs(t - 0.3) < 1 / 120) missiles(); } }),
  clamp: answer('You run: it clamps you', 'It draws you back, before its guns', 'tractorclamp', { far: (t) => { const u = Math.min(1, Math.max(0, (t - 1) / 0.8)); return 95 - 67 * u * u * (3 - 2 * u); }, seconds: 3.4, at: 0.8, eye: () => by(f, -17, 11, 18), look: () => by(f, 1, 0, -22), act: (t) => { sw.input.fire = t > 2; }, over: (t) => (t > 0.85 ? Math.min(1, (t - 0.85) * 6) : 0) }),
};
