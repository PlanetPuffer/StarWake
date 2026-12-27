// A sector's surface over a gas giant, from your seat: you come in, strike the works, hide in the cloud, go too deep and climb, a bolt
// stands after its glow, and the gate opens.
//
//   npm run film -- gas-giant-fight <out> [--stills] [--only works,hide]
import { engage, f, gasGiant, nose, point, sim, steer, sw, v } from '../kit.js';

const SEED = 7, begin = (changes) => gasGiant({ sectorSeed: SEED, ...changes });
const targets = () => sim.enemies.filter((e) => e.alive && e.objective);
const nearest = (list) => list.reduce((a, b) => (!a || b.flight.position.distanceTo(f.position) < a.flight.position.distanceTo(f.position) ? b : a), null);
/** You at `at`, looking at `to`, under way. */
const start = (at, to, speed = 60) => { f.position.copy(at); point(to); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 0.7; sw.advance(1 / 60); };
/** `far` from works `i` towards where you came in, `up` over the cloud. */
const off = (i, far, up) => { const p = sim.works[i].flight.position, l = Math.hypot(p.x, p.z); return v(p.x * (1 - far / l), up, p.z * (1 - far / l)); };
const level = (y) => { const n = nose().setY(0).normalize(); return f.position.clone().addScaledVector(n, 160).setY(y); };
let foe = null, side = 1;

export const SCENES = {
  arrive: { words: 'Down to a gas giant', seconds: 6, seat: true,
    set() { begin(); f.throttle = 0.8; point(sim.works[0].flight.position); },
    fly() { steer(sim.works[0].flight.position.clone().setY(230), 0.06); } },
  works: { words: 'The targets stand on its floating works', seconds: 13, seat: true,
    set() { begin(); start(off(0, 560, 300), sim.works[0].flight.position); side = 1; },
    fly(u) {
      const e = nearest(targets()), d = e?.flight.position.distanceTo(f.position) ?? 0;
      if (side > 0 && d < 170) side = -1; // past it, and round again
      else if (side < 0 && d > 420) side = 1;
      if (side > 0) { engage(e); f.throttle = 0.5; } else { sw.input.fire = false; f.throttle = 1; steer(level(f.position.y < 330 ? 400 : 300).add(v(60, 0, 0)), 0.2); }
    } },
  fight: { words: 'Fliers come between them', seconds: 9, seat: true,
    set() {
      begin(); start(off(1, 260, 260), sim.works[1].flight.position);
      sim.spawnGroup('dart', f.position.clone().add(nose().multiplyScalar(320)).setY(270), 3);
      foe = null;
    },
    fly() {
      if (!foe?.alive) foe = nearest(sim.enemies.filter((e) => e.alive && !e.grounded));
      if (foe) { engage(foe); if (f.position.y < 90) steer(level(300), 0.3); }
    } },
  hide: { words: 'In the cloud, guns and missiles lose you', seconds: 9, seat: true,
    set() {
      begin(); start(off(1, 420, 130), v(900, -200, 300)); // (past the works, not at one)
      sim.spawnGroup('dart', f.position.clone().addScaledVector(nose(), -170).setY(210), 3);
    },
    fly(u) { sw.input.fire = false; f.throttle = 1; steer(level(u < 0.3 ? -90 : u < 0.7 ? -40 : 190), 0.12); } },
  deep: { words: 'Too deep, and it crushes the hull', seconds: 9, seat: true,
    set() { begin(); start(off(2, 520, 60), v(-900, -300, 900)); sim.invincible = false; sim.player.dmg.hull = sim.player.dmg.hullMax; },
    fly(u) { f.throttle = 1; steer(level(u < 0.42 ? -120 : 260), 0.14); } },
  bolt: { words: 'A glow, then the bolt', seconds: 7, seat: true,
    set() {
      begin(); start(v(0, 210, 0), sim.works[0].flight.position.clone().setY(150));
      const b = sim.hazards.bolt, at = f.position.clone().addScaledVector(nose(), 330);
      for (const e of sim.enemies) e.stun = 60;
      Object.assign(b, { phase: 'tell', timer: 1.8 + 0.9, x: at.x, z: at.z });
      f.throttle = 0.35;
    },
    fly() { steer(level(200).add(v(40, 0, 0)), 0.04); } },
  leave: { words: 'The works silenced, the gate opens', seconds: 7, seat: true,
    set() {
      begin({ boss: null }); start(off(0, 420, 260), sim.works[0].flight.position);
      for (let k = 0; k < 600 && !sim.gate; k++) { sim.killAllEnemies(); f.position.y = 300; sw.advance(1 / 30); }
      const g = sim.gate, back = f.position.clone().sub(g.pos).setY(0).normalize();
      start(g.pos.clone().addScaledVector(back, 470).setY(g.pos.y + 20), g.pos, 70);
    },
    fly() { f.throttle = 0.9; steer(sim.gate.pos, 0.2); } },
};
