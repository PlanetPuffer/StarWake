// The Bloom's shield walker, the bulwark (src/sim/bulwark.js, src/render/bulwarks.js): out of its pod, walking seen from its side, your fire on its gate from your seat, among its pack, stopping
// to send its missiles at a gun and at the wall, its flares against a missile of yours, and lost. Staged as bloom-pods.mjs is: the camera is placed, what is filmed is made stouter or the guns
// held. For a change to it.
import { attackBase, f, fight, hour, inShip, keep, label, overlay, point, say, sim, sw, until, v } from '../kit.js';

let b, mark, pod, t, yaw, mid, way, wide, line, side;
const at = () => b.ship.flight.position, high = (x, z) => sim.terrain.surfaceAt(x, z);
const shields = () => fight.packs.flatMap((p) => p.bells).filter((o) => o.bulwark && o.ship.alive), at0 = (o) => o.ship.flight.position;
const assault = (how) => { inShip('wayfarer', { side: 'compact', primary: 'pulse', secondaries: ['dumbfire'] }); attackBase({ how, size: 'assault', by: 'bloom', n: 8 }); hour(12); t = 0; };
/** You, over it, out of every picture: what is near you is drawn whole. */
const aside = () => f.position.copy(b ? at() : pod.at).add(v(0, 130, 0));
/** All of theirs on the ground stand anything (all but `spare`), and nothing of theirs flies. */
const hold = (spare = null) => { for (const e of sim.enemies) if (e.side === 'bloom' && e !== spare) { if (e.role === 'bell' || e.role === 'bulwark') e.dmg.hull = e.dmg.hullMax; else if (!e.ofLanding) e.alive = false; } };
/** `far` off it and `up` over it, `turn` (radians) round from dead ahead of it. */
const round = (far, up, turn = 0) => { const p = at(), a = b.yaw + turn, x = p.x - Math.sin(a) * far, z = p.z - Math.cos(a) * far; return v(x, Math.max(p.y + up, high(x, z) + 2), z); };
/** As `still`, its soldiers holding their fire: their shots at the camera's ship pass the lens as loose green dots. */
const quiet = () => { still(); for (const p of fight.packs) for (const o of p.bells) o.wait = 1; };
/** 0 to 1 as `x` goes from 0 to 1, easing in and out. */
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** As `lead`, till it is walking `near` of what it goes at (with no `guns` left that is the wall) and its lids are going up to send. The eye's place: behind it and off to one side of its line, low, the sky over what it hits. */
const stops = (near, guns) => {
  assault(guns ? 'full' : undefined); keep();
  if (!guns) for (const { ship } of fight.guns.guns) ship.alive = false;
  until(() => { stout(); b = shields().find((o) => o.climbs === 0 && o.aim && (!guns || o.gun) && at0(o).distanceTo(o.aim.flight.position) < near) ?? null; return b; }, 400);
  until(() => { stout(); return b.lids > 0.5; }, 30);
  mark = b.aim.flight.position.clone(); mid = at().clone(); wide = mid.distanceTo(mark);
  line = mark.clone().sub(mid).setY(0).normalize(); side = v(-line.z, 0, line.x); way = side.clone().multiplyScalar(0.85).addScaledVector(line, -0.55);
};
/** Theirs and your guns stand anything. */
const stout = () => { hold(); for (const { ship } of fight.guns.guns) if (ship.alive) ship.dmg.hull = ship.dmg.hullMax; };
/** An eye on the ground's side of `p`, `over` it. */
const stand = (p, over) => v(p.x, high(p.x, p.z) + over, p.z);
/** Its volley, till a second after the last of it lands, seen from well off to one side. `close`: as they go up the eye comes down from there to near where they land, out from that and off to the same side. */
const volley = (near, guns, words, close = false) => {
  let s = 0, land = null;
  const gone = () => (close && land ? smooth((s - 0.6) / 1.8) : 0);
  /** An eye near where they land (not the middle of what they are for: a wall is long), out toward where they come from. */
  const nearby = () => {
    const out = mid.clone().sub(land).setY(0).normalize();
    return stand(land.clone().addScaledVector(out, 27).addScaledVector(side, 17), 9);
  };
  return {
    seconds: 5.8, cut: true, rigid: true, fov: 46, sound: true,
    set: () => { stops(near, guns); say(words); s = 0; land = null; },
    fly: () => { stout(); aside(); s += 1 / 60; land ??= b.missiles[0]?.to.clone() ?? null; sw.input.fire = false; sw.input.secondary = false; },
    eye: () => { const far = stand(mark.clone().addScaledVector(way, wide * 1.3), 24); return land ? far.lerp(nearby(), gone()) : far; },
    at: () => { const t = mid.clone().lerp(mark, 0.5).add(v(0, 10, 0)); return land ? t.lerp(land.clone().add(v(0, 4, 0)), gone()) : t; },
  };
};
const lead = (far = 175) => {
  assault(); keep();
  until(() => { hold(); b = fight.packs.flatMap((p) => p.bells).find((o) => o.bulwark) ?? null; return b && b.climbs === 0 && b.pack.all && b.pack.far > far; }, 260);
  mark = at().clone();
};
const still = (spare = null) => { hold(spare); aside(); sw.input.fire = false; sw.input.secondary = false; mark.lerp(at(), 0.08); };
const hull = () => overlay(() => label(`its hull ${Math.ceil(100 * b.ship.dmg.hull / b.ship.dmg.hullMax)}%`, [at().x, at().y + 10, at().z]));
/** Your ship at `p`, its nose on it, its guns (and its rockets) going; the camera behind it and to one side, so neither hides the other. */
const shoots = (p, fire, rockets = false) => {
  hold(b.ship);
  f.position.copy(p); point(at()); f.velocity.set(0, 0, 0); f.throttle = 0;
  sw.input.fire = fire; sw.input.secondary = rockets;
};
const behindYou = () => {
  const way = at().clone().sub(f.position).setY(0).normalize(), side = v(-way.z, 0, way.x);
  return f.position.clone().addScaledVector(way, -17).addScaledVector(side, 9).add(v(0, 7, 0));
};

export const SCENES = {
  pod: {
    seconds: 5, cut: true, rigid: true, fov: 40, sound: true,
    set: () => { assault(); keep(); until(() => { hold(); pod = fight.landings.find((k) => k.pack?.bears && k.pack.bells.length === 0); return pod; }, 200); b = null; mark = pod.at.clone(); say('The bulwark stands up out of its pod'); },
    fly: () => { hold(); aside(); b = pod.pack?.bells[0] ?? null; mark = b ? at().clone() : pod.at.clone(); },
    eye: () => { const a = Math.atan2(pod.spot.x, pod.spot.z) + 0.9; return v(pod.at.x + Math.sin(a) * 46, pod.at.y + 15, pod.at.z + Math.cos(a) * 46); },
    at: () => pod.at.clone().add(v(0, 3, 0)).lerp(mark, 0.4),
  },
  walk: {
    seconds: 9, cut: true, rigid: true, fov: 38, sound: true,
    set: () => { lead(215); yaw = b.yaw; say('It walks on its four great slabs, two at a time'); },
    fly: () => quiet(),
    eye: () => { const p = at(), x = p.x - Math.sin(yaw) * 6 + Math.cos(yaw) * 29, z = p.z - Math.cos(yaw) * 6 - Math.sin(yaw) * 29; return v(x, high(x, z) + 7, z); }, at: () => at().clone().add(v(0, -0.6, 0)),
  },
  ahead: {
    seconds: 4, cut: true, rigid: true, fov: 40, sound: true,
    set: () => { lead(); shoots(round(36, 5, 0), false); hull(); say('From your seat: ahead, its slabs take most of your fire'); },
    fly: (u) => shoots(round(36, 5, 0), u > 0.1), eye: behindYou, at: () => at().clone(),
  },
  pack: {
    seconds: 4, cut: true, rigid: true, fov: 40, sound: true,
    set: () => { lead(215); say('It leads its pack to the wall'); },
    fly: () => quiet(), eye: () => round(64, 30, Math.PI - 0.55), at: () => round(8, -2, Math.PI),
  },
  gun: volley(62, true, 'It stops short, settles, and sends four small missiles at a gun'),
  wall: volley(58, false, 'With no gun to reach, they go to the wall', true),
  flares: {
    seconds: 4.8, cut: true, rigid: true, fov: 50, sound: true,
    set: () => { lead(); hull(); say('A missile comes: six flares go up and draw it off'); },
    fly: () => {
      still(b.ship); t += 1 / 60;
      if (t > 0.6 && t - 1 / 60 <= 0.6) send();
      if (t > 2.6 && t - 1 / 60 <= 2.6) { send(); say('A second, while they refill, gets through'); }
    },
    eye: () => round(33, 18, 2.0), at: () => at().clone().add(v(0, 7, 0)),
  },
  lost: {
    seconds: 4, cut: true, rigid: true, fov: 42, sound: true,
    set: () => { lead(); say('It breaks, and its slabs fall from it'); },
    fly: (u) => { if (u < 0.15) return still(); if (b.ship.alive) b.ship.dmg.hull = 1; aside(); if (b.ship.alive) sim.projectiles.spawn({ pos: at().clone().add(v(0, 20, 0)), vel: v(0, -300, 0), damage: 200, owner: 'player', source: sim.player.id, life: 1, radius: 1 }); },
    eye: () => v(mark.x + 24, mark.y + 11, mark.z + 24), at: () => mark.clone().add(v(0, -1, 0)),
  },
};
/** A missile of yours on its way to it, from off its side. */
function send() {
  const from = round(170, 60, 0.7);
  sim.ordnance.spawn({ kind: 'missile', pos: from, vel: at().clone().sub(from).normalize().multiplyScalar(110), speed: 130, accel: 60, turnRate: 3, life: 6, damage: 40, owner: 'player', source: sim.player.id, target: b.ship, targetId: b.ship.id });
}
