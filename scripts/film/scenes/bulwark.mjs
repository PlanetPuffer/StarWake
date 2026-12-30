// The Bloom's shield walker, the bulwark (src/sim/bulwark.js, src/render/bulwarks.js): out of its pod, ahead of its pack, seen from every side, its gate against your fire, leaning on a
// gun, its flares, its racks filling, and lost. Staged as bloom-pods.mjs is: the camera is placed, what is filmed is made stouter or the guns held. For a change to it.
import { attackBase, f, fight, hour, inShip, keep, say, sim, sw, until, v } from '../kit.js';

let b, mark, pod;
const at = () => b.ship.flight.position, high = (x, z) => sim.terrain.surfaceAt(x, z);
const assault = () => { inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] }); attackBase({ size: 'assault', by: 'bloom', n: 8 }); hour(12); };
/** You, over it, out of every picture: what is near you is drawn whole. */
const aside = () => f.position.copy(b ? at() : pod.at).add(v(0, 130, 0));
/** All of theirs on the ground stand anything, and nothing of theirs flies. */
const hold = () => { for (const e of sim.enemies) if (e.side === 'bloom') { if (e.role === 'bell' || e.role === 'bulwark') e.dmg.hull = e.dmg.hullMax; else if (!e.ofLanding) e.alive = false; } };
/** `far` off it and `up` over it, `turn` (radians) round from dead ahead of it. */
const round = (far, up, turn = 0) => { const p = at(), a = b.yaw + turn, x = p.x - Math.sin(a) * far, z = p.z - Math.cos(a) * far; return v(x, Math.max(p.y + up, high(x, z) + 2), z); };
const lead = (when = () => b.climbs === 0 && b.pack.all) => {
  assault(); keep();
  until(() => { hold(); b = fight.packs.flatMap((p) => p.bells).find((o) => o.bulwark) ?? null; return b && when(); }, 260);
  mark = at().clone();
};
const still = () => { hold(); aside(); sw.input.fire = false; mark.lerp(at(), 0.08); };
const view = (label, far, up, turn, fov, more = {}) => ({ seconds: 3, cut: true, rigid: true, fov, set: () => { lead(() => b.climbs === 0 && b.pack.all && b.pack.far > 175); say(label); }, fly: still, eye: () => round(far, up, turn), at: () => at().clone().add(v(0, more.look ?? 0, 0)), ...more.scene });

export const SCENES = {
  pod: {
    seconds: 6, cut: true, rigid: true, fov: 44,
    set: () => { assault(); keep(); until(() => { hold(); pod = fight.landings.find((k) => k.pack?.bears && k.pack.bells.length === 0); return pod; }, 200); mark = pod.at.clone(); say('It stands up out of its pod'); },
    fly: () => { hold(); aside(); b = pod.pack?.bells[0] ?? null; mark = b ? at().clone() : pod.at.clone(); },
    eye: () => { const a = Math.atan2(pod.spot.x, pod.spot.z) + 0.9; return v(pod.at.x + Math.sin(a) * 52, pod.at.y + 16, pod.at.z + Math.cos(a) * 52); },
    at: () => pod.at.clone().add(v(0, 3, 0)).lerp(mark, 0.4),
  },
  near: view('Near', 26, 5, 0.65, 38),
  ahead: view('From ahead', 26, 1, 0, 38),
  side: view('From the side', 26, 2, 1.57, 38),
  behind: view('From behind', 27, 5, Math.PI - 0.3, 38),
  above: view('From above', 6, 30, Math.PI, 38),
  pack: view('Ahead of its pack', 62, 20, 1.25, 36),
  far: view('From your ship, 300 off', 280, 90, 0.6, 40),
  leans: {
    seconds: 6, cut: true, rigid: true, fov: 40,
    set: () => { lead(() => b.gun && b.lean === 1); for (const g of fight.guns.guns) g.ship.dmg.hull = g.ship.dmg.hullMax * 0.6; say('It leans on a gun'); },
    fly: () => { still(); if (b.gun) b.gun.dmg.hull = Math.max(b.gun.dmg.hull, b.gun.dmg.hullMax * 0.25); },
    eye: (u) => { const p = at(), q = b.leans?.flight.position ?? p, a = b.yaw + 1.35 + 0.2 * u; return v((p.x + q.x) / 2 - Math.sin(a) * 34, p.y + 7, (p.z + q.z) / 2 - Math.cos(a) * 34); },
    at: () => at().clone().lerp(b.leans?.flight.position ?? at(), 0.5),
  },
  flares: {
    seconds: 2.6, cut: true, rigid: true, fov: 50, sound: true,
    set: () => { lead(() => b.climbs === 0 && b.pack.all && b.pack.far > 175); send(); say('A missile comes: its flares go up'); },
    fly: still, eye: () => round(34, 20, 2.0), at: () => at().clone().add(v(0, 7, 0)),
  },
  empty: { ...view('Its racks fill, over 20 seconds', 20, 13, 2.5, 36), set: () => { lead(() => b.climbs === 0 && b.pack.all && b.pack.far > 175); b.full = 0.35; say('Its racks fill, over 20 seconds'); } },
  lost: {
    seconds: 5, cut: true, rigid: true, fov: 42,
    set: () => { lead(() => b.climbs === 0 && b.pack.all && b.pack.far > 175); mark = at().clone(); say('Lost'); },
    fly: (u) => { if (u < 0.1) return still(); if (b.ship.alive) b.ship.dmg.hull = 1; aside(); if (b.ship.alive) sim.projectiles.spawn({ pos: at().clone().add(v(0, 20, 0)), vel: v(0, -300, 0), damage: 200, owner: 'player', source: sim.player.id, life: 1, radius: 1 }); },
    eye: () => v(mark.x + 24, mark.y + 11, mark.z + 24), at: () => mark.clone().add(v(0, -1, 0)),
  },
};
/** A missile of yours on its way to it, from behind and over it. */
function send() {
  const from = round(170, 70, 2.4);
  sim.ordnance.spawn({ kind: 'missile', pos: from, vel: at().clone().sub(from).normalize().multiplyScalar(110), speed: 130, accel: 60, turnRate: 3, life: 6, damage: 40, owner: 'player', source: sim.player.id, target: b.ship, targetId: b.ship.id });
}
