// The Bloom's digger (src/sim/digger.js, src/render/diggers.js): out of its pod and rolling among its soldiers, tipping and cutting itself under, the ground it breaks seen from your
// cockpit, up inside the wall, drilling a building, thrown out by your missile and lost to your guns. Staged as bulwark.mjs is: the camera is placed, what is filmed is made stouter or
// the guns held. For a change to it.
import { attackBase, f, fight, hour, inShip, keep, point, say, sim, sw, until, v } from '../kit.js';

let d, yaw, mark, eyeAt, t, sent, thing;
const at = () => d.ship.flight.position, high = (x, z) => sim.terrain.surfaceAt(x, z);
/** Where it is seen: itself, or the ground over it. */
const seen = () => { const p = at(); return v(p.x, Math.max(p.y, high(p.x, p.z) + 2), p.z); };
const diggers = () => fight.packs.flatMap((p) => p.bells).filter((o) => o.digger && o.ship.alive);
const assault = () => { inShip('wayfarer', { side: 'compact', primary: 'pulse', secondaries: ['dumbfire'] }); attackBase({ size: 'assault', by: 'bloom', n: 8 }); hour(12); keep(); d = null; t = 0; };
/** You, over it, out of every picture: what is near you is drawn whole. */
const aside = () => f.position.copy(at()).add(v(0, 130, 0));
/** All of theirs on the ground stand anything (all but `spare`) and hold their fire (their shots pass the lens as loose green dots); nothing of theirs flies. */
const hold = (spare = null) => {
  for (const e of sim.enemies) if (e.side === 'bloom' && e !== spare) { if (['bell', 'bulwark', 'digger'].includes(e.role)) e.dmg.hull = e.dmg.hullMax; else if (!e.ofLanding) e.alive = false; }
  for (const p of fight.packs) for (const o of p.bells) if (!o.digger) o.wait = 1;
  if (thing) thing.dmg.hull = Math.max(thing.dmg.hull, thing.dmg.hullMax * 0.04);
};
const still = (spare = null) => { hold(spare); aside(); sw.input.fire = false; sw.input.secondary = false; };
/** On till the first of them is out and `when` of it. */
const come = (when, most = 300) => { until(() => { hold(); d ??= diggers()[0] ?? null; return d && when(); }, most); yaw = d.yaw; mark = seen(); };
/** `a` to its side, `u` over it and `h` ahead of it, by the way it heads now, never under the ground. */
const off = (a, u, h) => { const p = seen(), s = Math.sin(yaw), c = Math.cos(yaw), x = p.x + a * c - h * s, z = p.z - a * s - h * c; return v(x, Math.max(p.y + u, high(x, z) + 3), z); };
/** The eye stands where it is put; what it looks at follows the digger, softly. */
const watch = () => mark.lerp(seen(), 0.06);

export const SCENES = {
  pod: {
    seconds: 4.5, cut: true, rigid: true, fov: 46, sound: true,
    set: () => { assault(); come(() => d.phase === 'climbs'); eyeAt = off(30, 13, 20); say('The digger climbs from its pod and rolls off among the soldiers'); },
    fly: () => { still(); watch(); }, eye: () => eyeAt, at: () => mark,
  },
  digs: {
    seconds: 6, cut: true, rigid: true, fov: 46, sound: true,
    set: () => { assault(); come(() => d.phase === 'rolls' && d.t > 3); eyeAt = off(21, 9, 14); say('It tips onto its blades and cuts itself under'); },
    fly: () => { still(); watch(); }, eye: () => eyeAt, at: () => mark,
  },
  seat: {
    seconds: 5, seat: true, sound: true,
    set: () => {
      assault(); come(() => d.phase === 'under' && d.broken > 1);
      f.position.copy(off(36, 26, 2)); f.velocity.set(0, 0, 0); f.throttle = 0; mark = seen(); point(mark);
      say('From your cockpit: the ground breaks open toward the wall, lit at its end');
    },
    fly: () => { hold(); mark.lerp(seen(), 0.05); point(mark); f.velocity.set(0, 0, 0); f.throttle = 0; },
  },
  rises: {
    seconds: 4, cut: true, rigid: true, fov: 46, sound: true,
    set: () => { assault(); come(() => d.phase === 'rises'); eyeAt = off(-30, 22, -6); say('Inside the wall, it comes up'); },
    fly: () => { still(); watch(); }, eye: () => eyeAt, at: () => mark,
  },
  drills: {
    seconds: 6.5, cut: true, rigid: true, fov: 46, sound: true,
    set: () => {
      assault(); come(() => d.phase === 'drills' && d.face >= 1);
      thing = d.on; eyeAt = off(22, 8, 4); mark = seen(); say('It drills into a building, its heart running hot');
    },
    fly: () => {
      still(); watch(); t += 1 / 60;
      if (t > 4.5 && thing?.alive) { sim.projectiles.spawn({ pos: thing.flight.position.clone().add(v(0, 20, 0)), vel: v(0, -300, 0), damage: 2 * thing.dmg.hullMax, owner: 'enemy', life: 1, radius: 2 }); thing = null; }
    },
    eye: () => eyeAt, at: () => mark,
  },
  thrown: {
    seconds: 7.5, cut: true, rigid: true, fov: 48, sound: true,
    set: () => { assault(); come(() => d.phase === 'under' && d.broken > 1); eyeAt = off(24, 12, 20); sent = false; say('Your missile throws it out of the ground. Now it stays out'); },
    fly: () => {
      still(d.ship); watch(); t += 1 / 60;
      if (t > 0.5 && !sent) { sent = true; send(); }
    },
    eye: () => eyeAt, at: () => mark,
  },
  dies: {
    seconds: 5.5, cut: true, rigid: true, fov: 40, sound: true,
    set: () => {
      assault(); come(() => d.phase === 'under' && d.broken > 1); d.ship.thrown = true; come(() => d.phase === 'goes' && d.t > 1.5);
      d.ship.dmg.hull = d.ship.dmg.hullMax * 0.35; gun(); eyeAt = behindYou(); say('Your guns finish it: it falls apart into its blades');
    },
    fly: (u) => {
      hold(d.ship); watch();
      if (d.ship.alive) { gun(); sw.input.fire = u > 0.2; } else { sw.input.fire = false; f.position.y += 0.6; }
    },
    eye: () => eyeAt, at: () => mark,
  },
};
/** Your ship off to one side of its way, its nose on it. */
function gun() { f.position.copy(off(28, 11, 4)); point(at()); f.velocity.set(0, 0, 0); f.throttle = 0; }
/** An eye behind your ship and to one side, so neither hides the other. */
function behindYou() {
  const way = at().clone().sub(f.position).setY(0).normalize(), side = v(-way.z, 0, way.x);
  return f.position.clone().addScaledVector(way, -19).addScaledVector(side, 11).add(v(0, 8, 0));
}
/** A missile of yours on its way to where it digs, from high off to one side. */
function send() {
  const to = seen(), from = off(60, 55, -20);
  sim.ordnance.spawn({ kind: 'missile', pos: from, vel: to.clone().sub(from).normalize().multiplyScalar(90), speed: 110, accel: 40, turnRate: 3, life: 6, damage: 40, owner: 'player', source: sim.player.id, target: d.ship, targetId: d.ship.id });
}
