// The Starwake flown: from its pilot's seat and from near, its wake behind it, a mate mending in it, missiles that lose it
// there, a fight, its hull hurt with its plates open, and mending. For a change to how that ship flies or looks.
import { eye, f, follow, inShip, nose, point, run, sector, sim, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker', 'swarm', 'penetrator', 'mines'], shield: 'standard', modules: ['repair', 'drone', 'overdrive'] };
const key = (code, down = true) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
const calm = () => { for (const e of sim.enemies) if (!e.mount) e.alive = false; };
/** In it, for `side`, in sector `n`, a second or so flown straight at full throttle. */
function fly({ side = 'compact', n = 9, seconds = 7, ...changes } = {}) {
  inShip('starwake', { ...KIT, side });
  sector(n, changes);
  calm();
  sim.asteroids.forEach((a) => { if (a.pos.distanceTo(f.position) < 900) a.pos.multiplyScalar(4); });
  f.throttle = 1;
  for (let t = 0; t < seconds; t += 0.1) { bank(t, 0.12); calm(); run(0.1); }
}
/** Its nose brought round, `rate` radians a second. */
const turn = (rate, up = 0) => { const q = f.quaternion.clone(), Q = q.constructor; sw.aim.reset(q.multiply(new Q().setFromAxisAngle(v(0, 1, 0), rate / 6)).multiply(new Q().setFromAxisAngle(v(1, 0, 0), up / 6))); };
const bank = (t, rate) => turn(rate * Math.sin(t * 0.9), 0.05 * Math.cos(t * 0.7));
const beside = (back, up, off) => { const n = nose(), r = v(1, 0, 0).applyQuaternion(f.quaternion); return f.position.clone().addScaledVector(n, -back).addScaledVector(r, off).add(v(0, up, 0)); };

let mate, shots = [];
/** A mate called in, hurt, `back` seconds behind you in your right band. */
const hurtMate = () => { [mate] = sim.callBeacon({ elite: false }); for (const w of sim.wing) if (w !== mate) w.alive = false; mate.dmg.hull = mate.dmg.hullMax * 0.15; };
/** The place your right-hand slot had `ago` seconds since. */
const slot = (ago) => { const { at, last } = sim.trail, i = (last - Math.round(ago * 20) + 122 * 2) % 122, k = i * 6 + 3; return v(at[k], at[k + 1], at[k + 2]); };
const inBand = () => { const a = slot(1.6), b = slot(1.5); mate.flight.position.copy(a); mate.flight.velocity.copy(b.clone().sub(a).multiplyScalar(10)); mate.flight.quaternion.copy(f.quaternion); };
/** Four missiles after you from behind and to one side. */
const missiles = () => {
  shots = [-1, 0, 1, 2].map((k) => sim.ordnance.spawn({ kind: 'missile', pos: beside(210 + 14 * k, 26 * k, 130 + 20 * k), vel: nose().multiplyScalar(150), damage: 1, life: 12, turnRate: 1.3, speed: 175, target: sim.player, targetId: sim.player.id, owner: 'enemy' }));
};
const hurt = (share) => { const d = sim.player.dmg; d.hull = d.hullMax * share; d.mendWait = 0; d.shield = d.shieldMax; };

export const SCENES = {
  seat: { words: 'The Starwake', seconds: 4.5, seat: true, set: () => fly(), fly: (u) => { calm(); bank(u * 5, 0.5); } },
  near: { words: 'It breathes as it boosts', seconds: 5, set: () => fly(), fly: (u) => { calm(); if (u > 0.2) key('Space', u < 0.8); bank(u * 5, 0.45); }, eye: (u) => beside(-16 + 34 * u, 7, 19 - 8 * u), at: () => f.position.clone(), rigid: true },
  wake: { words: 'Its wake stays in the sky for six seconds', seconds: 5.5, set: () => { fly({ sectorSeed: 4285 }); }, fly: () => { calm(); turn(0.8, 0.15); }, eye: () => beside(90, 95, -110), at: () => beside(90, 0, 0), rigid: true },
  mate: { words: 'It mends friends who fly in it', seconds: 5, set: () => { fly(); hurtMate(); inBand(); }, fly: (u) => { calm(); bank(u * 5, 0.2); inBand(); }, eye: (u) => mate.flight.position.clone().add(beside(26, 9, 15 - 6 * u).sub(f.position)), at: () => mate.flight.position.clone().lerp(f.position, 0.2), rigid: true },
  missiles: { words: 'A missile that crosses it loses you', seconds: 5.5, set: () => { fly(); missiles(); }, fly: () => { calm(); turn(0.55, 0.05); }, eye: () => beside(-26, 16, -34), at: () => beside(70, 0, 30), rigid: true },
  fight: { words: 'In a fight', seconds: 7, seat: true, set: () => { fly({ n: 6, sectorSeed: 4248 }); fightOn(); }, fly: () => { const e = sim.enemies.filter((x) => x.alive && !x.mount).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0]; if (e) steer(e.flight.position.clone().addScaledVector(e.flight.velocity, e.flight.position.distanceTo(f.position) / 420), 0.12); sw.input.fire = Boolean(e); } },
  hurt: { words: 'Hurt, its plates stand open', seconds: 4.5, set: () => { fly(); hurt(0.2); }, fly: (u) => { calm(); bank(u * 5, 0.2); }, eye: (u) => beside(9 - 6 * u, 9, 12 - 22 * u), at: () => beside(-1, 0, 0), rigid: true },
  mend: { words: 'and shut one by one as it mends by itself (50 times faster here)', seconds: 5, set: () => { fly(); hurt(0.2); }, fly: (u) => { calm(); bank(u * 5, 0.12); const d = sim.player.dmg; d.hull = Math.min(d.hullMax, d.hull + 0.8 * 50 / 60); }, eye: () => beside(10, 10, -4), at: () => beside(-1, 0, 0), rigid: true },
};
function fightOn() { for (let k = 0; k < 5; k++) sim.spawnEnemy(k % 2 ? 'dart' : 'strafer', beside(-260 - 30 * k, 20 - 10 * k, -60 + 30 * k)); }
