// The Starwake flown: from its pilot's seat and from near, its wake behind it, a mate mending in it, missiles that lose it
// there, a fight, its hull hurt with its plates open, and mending. For a change to how that ship flies or looks.
import { f, inShip, nose, point, run, say, sector, sim, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker', 'swarm', 'penetrator', 'mines'], shield: 'standard', modules: ['repair', 'drone', 'overdrive'] };
const key = (code, down = true) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
const calm = () => { for (const e of sim.enemies) if (!e.mount) e.alive = false; };
/** The way it faced as the scene began: the cameras stand by it, so the ship turns in the picture and not the sky. */
let set, course;
const upOf = (q) => v(0, 1, 0).applyQuaternion(q);
/** Put level, the star behind it and high over it (the sectors here have one that stands high), `by` turned aside from it. */
function sunlit(by = 0) {
  const s = v(...sim.plan.star.pos).sub(f.position).setY(0).normalize().applyAxisAngle(v(0, 1, 0), by);
  point(f.position.clone().sub(s));
  f.velocity.copy(nose()).multiplyScalar(80);
  course = f.quaternion.clone();
}
/** In it, for `side`, in sector `n`, `seconds` flown nearly straight at full throttle in the star's light. */
function fly({ side = 'compact', n = 9, seed = 77, seconds = 7, by = 0, ...changes } = {}) {
  inShip('starwake', { ...KIT, side });
  sector(n, { sectorSeed: seed, ...changes });
  calm();
  sim.asteroids.forEach((a) => { if (a.pos.distanceTo(f.position) < 900) a.pos.multiplyScalar(4); });
  sunlit(by);
  f.throttle = 1;
  for (let t = 0; t < seconds; t += 0.1) { bank(t, 0.12); calm(); run(0.1); }
  set = f.quaternion.clone();
}
/** Its nose brought to `yaw` and `pitch` radians off its course, level, so the star stays on its back. */
const veer = (yaw, pitch = 0) => { const q = course.clone(), Q = q.constructor; sw.aim.reset(q.premultiply(new Q().setFromAxisAngle(v(0, 1, 0), yaw)).multiply(new Q().setFromAxisAngle(v(1, 0, 0), pitch))); };
/** Weaving either side of its course, `wide` radians. */
const bank = (t, wide) => veer(wide * Math.sin(t * 0.9), 0.1 * Math.cos(t * 0.7));
/** A place by the ship: behind it, over it and to its right, by the way it faced as the scene began. */
const beside = (back, up, off) => v(off, up, back).applyQuaternion(set).add(f.position);
/** The same by the way it faces now: never under its belly however it banks. */
const above = (back, up, off) => v(off, up, back).applyQuaternion(f.quaternion).add(f.position);
const level = () => upOf(set), its = () => upOf(f.quaternion);

let mate, shots = [], lost, corner;
/** A mate called in, hurt, in your right band a second and a half behind you. */
const hurtMate = () => { [mate] = sim.callBeacon({ elite: false }); for (const w of sim.wing) if (w !== mate) w.alive = false; mate.dmg.hull = mate.dmg.hullMax * 0.15; };
/** The place your right-hand slot had `ago` seconds since. */
const slot = (ago) => { const { at, last } = sim.trail, i = (last - Math.round(ago * 20) + 122 * 2) % 122, k = i * 6 + 3; return v(at[k], at[k + 1], at[k + 2]); };
const inBand = () => { const a = slot(0.9), b = slot(0.8); mate.flight.position.copy(a); mate.flight.velocity.copy(b.clone().sub(a).multiplyScalar(10)); mate.flight.quaternion.copy(f.quaternion); };
/** Four missiles after you from behind and to the right, who meet your wake as you turn away. */
const missiles = () => {
  corner = beside(-25, 0, 0);
  lost = new Set();
  shots = [-1, 0, 1, 2].map((k) => sim.ordnance.spawn({ kind: 'missile', pos: beside(165 + 18 * k, 5 * k, 24 + 5 * k), vel: nose().multiplyScalar(170), damage: 1, life: 12, turnRate: 1.3, speed: 175, target: sim.player, targetId: sim.player.id, owner: 'enemy' }));
};
const hurt = (share) => { const d = sim.player.dmg; d.hull = d.hullMax * share; d.mendWait = 0; d.shield = d.shieldMax; };

export const SCENES = {
  seat: { words: 'The Starwake', seconds: 4.5, seat: true, set: () => fly(), fly: (u) => { calm(); bank(u * 5, 0.7); } },
  near: { words: 'It breathes as it boosts', seconds: 5, set: () => fly(), fly: (u) => { calm(); if (u > 0.2) key('Space', u < 0.8); bank(u * 5, 0.3); }, eye: (u) => beside(-16 + 34 * u, 12, 17 - 7 * u), at: () => f.position.clone(), up: level, rigid: true },
  wake: { words: 'Its wake stays in the sky for six seconds', seconds: 5.5, set: () => fly({ seed: 386, by: 1 }), fly: (u) => { calm(); bank(7 + u * 5.5, 0.9); }, eye: () => beside(-30, 22, -26), at: () => beside(40, 0, 4), up: level, rigid: true },
  mate: { seconds: 5, set: () => { fly(); hurtMate(); inBand(); }, fly: (u) => { calm(); bank(u * 5, 0.15); inBand(); say(`It mends friends who fly in it: this one's hull ${Math.round(100 * mate.dmg.hull / mate.dmg.hullMax)}%`); }, eye: (u) => mate.flight.position.clone().add(beside(20, 11, 17 - 8 * u).sub(f.position)), at: () => mate.flight.position.clone().lerp(f.position, 0.3), up: level, rigid: true },
  missiles: { seconds: 4.5, set: () => { fly(); missiles(); }, fly: (u) => { calm(); veer(Math.min(2, 4 * u)); for (const o of shots) if (!o.target) lost.add(o); say(`A missile that crosses it loses you: ${lost.size} of 4`); }, eye: (u) => corner.clone().add(v(38 - 25 * u, 42, 55 - 25 * u).applyQuaternion(set)), at: () => corner.clone().lerp(f.position, 0.6), up: level },
  fight: { words: 'In a fight', seconds: 7, seat: true, set: () => { fly({ n: 6, seed: 139 }); fightOn(); }, fly: () => { const e = sim.enemies.filter((x) => x.alive && !x.mount).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0]; if (e) steer(e.flight.position.clone().addScaledVector(e.flight.velocity, e.flight.position.distanceTo(f.position) / 420), 0.12); sw.input.fire = Boolean(e); } },
  hurt: { words: 'Hurt, its plates stand open', seconds: 4.5, set: () => { fly(); hurt(0.2); }, fly: (u) => { calm(); bank(u * 5, 0.2); }, eye: (u) => above(12 - 3 * u, 10, 12 - 20 * u), at: () => above(1, 0, 0), up: its, rigid: true },
  mend: { words: 'and shut one by one as it mends by itself (50 times faster here)', seconds: 6, set: () => { fly(); hurt(0.2); }, fly: (u) => { calm(); bank(u * 5, 0.12); const d = sim.player.dmg; d.hull = Math.min(d.hullMax, d.hull + 0.8 * 50 / 60); }, eye: () => above(9, 13, -7), at: () => above(0, 0, 0), up: its, rigid: true },
};
function fightOn() { for (let k = 0; k < 5; k++) sim.spawnEnemy(k % 2 ? 'dart' : 'strafer', beside(-260 - 30 * k, 20 - 10 * k, -60 + 30 * k)); }
