// The Crescent, the Bloom's cruiser (src/sim/crescent.js), as an incursion's last wave meets it: a line thrown to what you have
// just shot down, the wreck through the ship from end to end, the raider met at the gate, a winch shot off and its wreck
// let go, and the ship breaking in three.
//
//   npm run film -- crescent <out> [--seed 77]
import { engage, f, nose, point, sector, sim, steer, sw, v } from '../kit.js';

export let c; // the one that is here
let foe, seed = 77, been = 0, last = null; // (`last`: what the ship let out, or the wreck a broken winch does)
/** A point of the ship's own frame ([right, up, back]), in the world. */
export const its = (x, y, z) => v(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
/** You at `p` of the ship's frame, your nose on `to`, under way with it. */
export function put(p, to, speed = 40) {
  f.position.copy(its(...p));
  point(to);
  f.velocity.copy(nose()).multiplyScalar(speed);
}
const wreckOn = () => c.lines.find((l) => l.wreck && l.state !== 'out')?.wreck.pos;
export const frames = (seconds, till = () => false) => { for (let i = 0; i < seconds * 60 && !till(); i++) sw.advance(1 / 60); };

/** Alone with the ship, `seconds` after it has come. */
export function stage(seconds, { keep = false } = {}) {
  sector(6, { sectorSeed: seed, mix: { kind: 'solo', wing: 0 } });
  sim.killAllEnemies();
  c = sim.callCrescent(v(0, 0, -1));
  if (!keep) for (const p of c.parts) if (p.role === 'pdturret') p.stun = 400; // its spitters quiet, where you are held still
  f.position.copy(its(-900, 300, 0));
  frames(seconds, () => false);
  clear();
  foe = null; been = 0;
}
/** Nothing of the wave's own about: only what it wakes. */
export const clear = () => { for (const e of sim.enemies) if (e.alive && !e.mount && !e.woken && e.role !== 'husk' && e !== foe) e.alive = false; };
/** One of the Hegemony's `role` at `p` of its frame, flying across. */
const prey = (role, p) => { foe = sim.spawnGroup(role, its(...p), 1, undefined, undefined, { side: 'hegemony' })[0]; return foe; };

export function SCENES({ seed: given } = {}) {
  if (given) seed = Number(given);
  return {
    ship: {
      seconds: 6.5, words: 'The Crescent. It wakes what dies near it',
      set() { stage(9); f.position.copy(its(-900, 600, 0)); }, fly: clear,
      eye: (u) => its(-330 + 90 * u, 95 - 30 * u, -330 + 150 * u), at: () => its(0, 0, 20),
    },
    line: {
      seconds: 10, seat: true,
      set() { stage(4); prey('gunboat', [-260, 40, -60]); foe.dmg.shield = 0; foe.stun = 60; foe.flight.velocity.set(0, 0, 0); foe.dmg.hull = foe.dmg.hullMax * 0.6; put([-470, 70, -130], foe.flight.position); },
      fly() { clear(); if (foe.alive) { engage(foe); been = 0; } else { sw.input.fire = false; been += 1 / 60; f.throttle = 0.1; steer((been < 1 ? foe.flight.position.clone() : wreckOn()?.clone() ?? c.flight.position.clone()), 0.06); } },
    },
    through: {
      seconds: 8, words: 'In at the bow, out at the stern, against you',
      set() { stage(4); frames(30, () => c.load && c.load.t > 0.2); last = null; }, fly() { clear(); last ??= c.load?.raider ?? null; },
      eye: (u) => its(-150 - 60 * u, 62, -90 + 330 * u), at: () => (c.load ? c.load.wreck.pos : last.flight.position), rigid: true,
    },
    gate: {
      seconds: 9, seat: true,
      set() { stage(4); frames(40, () => c.load && c.load.t > 2.2); put([-60, 45, 520], its(0, 0, 200), 50); },
      fly() {
        clear();
        const e = c.load?.raider ?? c.raiders.find((r) => r.alive);
        f.throttle = 0.3;
        if (e?.alive) engage(e); else { sw.input.fire = false; steer(its(0, 0, 160), 0.05); }
      },
    },
    winch: {
      seconds: 9, seat: true,
      set() {
        stage(4);
        frames(20, () => c.lines.some((l) => l.wreck && l.state !== 'out'));
        const line = c.lines.find((l) => l.wreck && l.state !== 'out');
        foe = line.winch; last = line.wreck;
        const at = foe.flight.position.clone().sub(c.flight.position).applyQuaternion(c.flight.quaternion.clone().invert());
        put([at.x + Math.sign(at.x || 1) * 190, at.y + 60, at.z - 150], foe.flight.position, 0);
      },
      fly(u) { clear(); f.throttle = 0; steer((foe.alive ? foe.flight.position : last.pos).clone(), 0.12); sw.input.fire = foe.alive && u > 0.1; },
    },
    down: {
      seconds: 10, seat: true,
      set() { stage(4); for (const p of c.vital.slice(0, 3)) p.dmg.hull = 1; foe = c.vital[3]; c.dmg.hull = 60; put([-340, 80, -150], its(0, 0, 0), 10); },
      fly(u) { clear(); f.throttle = 0; steer(its(0, 0, 0), 0.1); sw.input.fire = c.alive && u > 0.08; },
    },
  };
}
