// The Bloom's sky guard (src/sim/skyguard.js, src/render/skyguards.js): rolling beside its pack, planting, firing at you over it and at your base, and lost, planted and as it climbs
// out of its pod. Staged as digger.mjs is: the camera is placed, what is filmed is made to stand anything or the guns held. For a change to it.
import { attackBase, f, fight, hour, inShip, keep, point, say, sim, sw, until, v } from '../kit.js';

let d, yaw, mark, eyeAt, t, sent, run;
const at = () => d.ship.flight.position, high = (x, z) => sim.terrain.surfaceAt(x, z), guard = () => d.ship.skyguard;
const guards = () => fight.packs.flatMap((p) => p.bells).filter((o) => o.skyguard && o.ship.alive);
const assault = (seed = 4242) => { inShip('wayfarer', { side: 'compact', primary: 'pulse', secondaries: ['dumbfire'] }); attackBase({ size: 'assault', by: 'bloom', n: 8, seed, skyguards: true }); hour(12); keep(); d = null; t = 0; sent = false; };
/** All of theirs on the ground stand anything (all but `spare`), and the soldiers hold their fire (their shots pass the lens as loose green dots); nothing of theirs flies. */
const hold = (spare = null) => {
  for (const e of sim.enemies) if (e.side === 'bloom' && e !== spare) { if (['bell', 'bulwark', 'digger', 'skyguard'].includes(e.role)) e.dmg.hull = e.dmg.hullMax; else if (!e.ofLanding) e.alive = false; }
  for (const p of fight.packs) for (const o of p.bells) if (!o.skyguard) o.wait = 1;
};
/** You, far off and high: out of the picture and of its reach. */
const away = () => { f.position.copy(at()).add(v(0, 900, 0)); f.velocity.set(0, 0, 0); sw.input.fire = false; sw.input.secondary = false; };
const come = (when, most = 300) => { until(() => { hold(); d ??= guards()[0] ?? null; return d && when(); }, most); yaw = d.yaw; mark = at().clone(); };
/** `a` to its side, `u` over it and `h` ahead of it, by the way it headed then, never under the ground. */
const off = (a, u, h) => { const p = at(), s = Math.sin(yaw), c = Math.cos(yaw), x = p.x + a * c - h * s, z = p.z - a * s - h * c; return v(x, Math.max(p.y + u, high(x, z) + 3), z); };
/** What the eye looks at follows it softly: down with it too, once it is lost in the air. */
const watch = () => { const p = at(); mark.lerp(v(p.x, d.ship.alive ? p.y : high(p.x, p.z) + 4, p.z), 0.06); };
/** You go round over it, slowly, `OUT` from it and `UP` above, about the way `yaw`. */
const OUT = 52, UP = 40, ROUND = 0.035, over = () => {
  t += 1 / 60; const a = yaw + ROUND * (t - 8), p = at(), w = ROUND * OUT, goes = v(-w * Math.cos(a), 0, w * Math.sin(a));
  f.position.set(p.x - OUT * Math.sin(a), p.y + UP, p.z - OUT * Math.cos(a)); point(f.position.clone().add(goes)); f.velocity.copy(goes);
};
/** `tenths` of a second go by, what is filmed held; `each` before every one. */
const passes = (tenths, each = () => {}) => { let i = 0; until(() => { hold(); each(i); return i++ >= tenths; }, 300); };
/** The best `seconds` of an assault to see one roll: of its first 50 s, the farthest and straightest way with the most of its pack near it. The one it was, when it began, where it was half way. */
const rolling = (seconds, seed) => {
  const seen = new Map(), n = 10 * seconds; let best = null;
  assault(seed);
  passes(500, (i) => {
    for (const o of guards()) {
      const p = o.ship.flight.position, list = seen.get(o.ship.id) ?? seen.set(o.ship.id, []).get(o.ship.id);
      list.push({ i, rolls: o.phase === 'goes' && o.climbs === 0, x: p.x, z: p.z, yaw: o.yaw, near: o.pack.bells.filter((b) => b !== o && b.ship.alive && b.ship.flight.position.distanceTo(p) < 30).length });
      if (list.length <= n) continue;
      const a = list.at(-1 - n), b = list.at(-1), m = list.at(-1 - n / 2);
      if (!a.rolls || !m.rolls || !b.rolls) continue;
      const far = Math.hypot(b.x - a.x, b.z - a.z), is = far + 1.5 * Math.min(6, a.near + m.near + b.near) - 20 * (Math.abs(b.yaw - m.yaw) + Math.abs(m.yaw - a.yaw));
      if (!best || is > best.is) best = { is, far, id: o.ship.id, from: a.i, x: m.x, z: m.z, yaw: Math.atan2(a.x - b.x, a.z - b.z) };
    }
  });
  return best;
};
const eye = () => eyeAt, look = () => mark, placed = { cut: true, rigid: true, sound: true };

export const SCENES = {
  rolls: { // past you, from the side
    ...placed, seconds: 7, fov: 56,
    set: () => {
      run ??= rolling(7.5, 20); assault(20); // (of seeds 1 to 24 the one where it rolls straight the longest: 35 units)
      passes(run.from);
      d = guards().find((o) => o.ship.id === run.id); yaw = run.yaw; mark = ahead();
      const s = Math.sin(yaw), c = Math.cos(yaw), x = run.x + 26 * c - 9 * s, z = run.z - 26 * s - 9 * c; eyeAt = v(x, Math.max(at().y + 3, high(x, z) + 5), z);
      say('The sky guard rolls in beside its pack');
    },
    fly: () => { hold(); away(); mark.lerp(ahead(), 0.2); }, eye, at: look,
  },
  plants: {
    ...placed, seconds: 5, fov: 46,
    set: () => { assault(); come(() => d.phase === 'plants'); eyeAt = off(22, 9, 20); say('It stops, and opens its drum into the ground'); },
    fly: () => { hold(); away(); watch(); }, eye, at: look,
  },
  above: {
    ...placed, seconds: 9, fov: 66,
    set: () => { assault(); come(() => d.phase === 'stands'); yaw -= 1.5; eyeAt = off(-34, 2, 17); // (from the side of its line to you, a little ahead of it)
      for (let i = 0; i < 240; i++) { hold(); over(); sw.advance(1 / 60); } mark = aims(); say('A light gathers in its gun, then it fires at you above'); },
    fly: () => { hold(); over(); mark.lerp(aims(), 0.06); },
    eye, at: look,
  },
  base: {
    ...placed, seconds: 8, fov: 50,
    set: () => { assault(); come(() => d.phase === 'stands' && guard().heavy && guard().fires !== null); yaw = guard().aim.yaw; eyeAt = off(30, 9, -9); mark = off(0, 0, 13); say('With nobody over it, it fires heavier shots at your base'); },
    fly: () => { hold(); away(); }, eye, at: look,
  },
  dies: {
    ...placed, seconds: 5, fov: 46,
    set: () => { assault(); come(() => d.phase === 'stands' && d.t > 3); eyeAt = off(20, 9, 18); say('Lost, it comes apart where it stood'); },
    fly: (u) => { hold(d.ship); away(); watch(); lose(u > 0.2); }, eye, at: look,
  },
  drops: {
    ...placed, seconds: 5, fov: 50,
    set: () => { assault(); come(() => d.climbs > 0 && d.climbs < 1.9); eyeAt = off(26, 6, 22); say('Lost as it climbs out of its pod, it drops, and breaks on the ground'); },
    fly: (u) => { hold(d.ship); away(); watch(); lose(u > 0.06); }, eye, at: look,
  },
};
/** A little before it on its way, where its pack goes. */
function ahead() { return at().clone().add(v(-6 * Math.sin(yaw), 0, -6 * Math.cos(yaw))); }
/** Between it and you. */
function aims() { return at().clone().add(v(0, 1, 0)).lerp(f.position, 0.4); }
/** Once `now`, a last missile of yours strikes it. */
function lose(now) {
  if (!now || sent) return;
  sent = true; d.ship.dmg.hull = 1;
  const to = at().clone(), start = to.clone().add(v(6, 24, 6));
  sim.ordnance.spawn({ kind: 'missile', pos: start, vel: to.sub(start).normalize().multiplyScalar(110), speed: 110, accel: 40, turnRate: 3, life: 6, damage: 40, owner: 'player', source: sim.player.id, target: d.ship, targetId: d.ship.id });
}
