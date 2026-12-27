// A sector's surface over a gas giant: you come in, strike the works, are lost in the cloud by all that hunts you, go too deep and
// climb, a bolt stands after its glow, and the gate opens. From your seat, but for the strike, the dive and the bolt.
//
//   npm run film -- gas-giant-fight <out> [--stills] [--only works,hide]
import { engage, eye, f, gasGiant, nose, point, sim, steer, sw, v } from '../kit.js';

const SEED = 7, begin = (changes) => gasGiant({ sectorSeed: SEED, ...changes });
const targets = () => sim.enemies.filter((e) => e.alive && e.objective);
const nearest = (list) => list.reduce((a, b) => (!a || b.flight.position.distanceTo(f.position) < a.flight.position.distanceTo(f.position) ? b : a), null);
/** You at `at`, looking at `to`, under way. */
const start = (at, to, speed = 60) => { f.position.copy(at); point(to); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 0.7; sw.advance(1 / 60); };
/** `far` from works `i` towards where you came in, `up` over the cloud. */
const off = (i, far, up) => { const p = sim.works[i].flight.position, l = Math.hypot(p.x, p.z); return v(p.x * (1 - far / l), up, p.z * (1 - far / l)); };
const level = (y) => { const n = nose().setY(0).normalize(); return f.position.clone().addScaledVector(n, 160).setY(y); };
/** A bolt to stand `far` ahead of you in `seconds`, its place glowing till then. */
const glow = (far, seconds) => { const at = f.position.clone().addScaledVector(flat, far); Object.assign(sim.hazards.bolt, { phase: 'tell', timer: seconds, x: at.x, z: at.z }); };
let foe = null, side = 1, seat = null, went = null, flat = null;

export const SCENES = {
  arrive: { words: 'Down to a gas giant', seconds: 5, seat: true,
    set() { begin(); f.throttle = 0.8; point(sim.works[0].flight.position); },
    fly() { steer(sim.works[0].flight.position.clone().setY(230), 0.06); } },
  works: { words: 'The targets stand on its floating works', seconds: 9, seat: true,
    set() { begin(); start(off(0, 560, 300), sim.works[0].flight.position); side = 1; },
    fly(u) {
      const e = nearest(targets()), d = e?.flight.position.distanceTo(f.position) ?? 0;
      if (side > 0 && d < 170) side = -1; // past it, and round again
      else if (side < 0 && d > 420) side = 1;
      if (side > 0) { engage(e); f.throttle = 0.5; } else { sw.input.fire = false; f.throttle = 1; steer(level(f.position.y < 330 ? 400 : 300).add(v(60, 0, 0)), 0.2); }
    } },
  strike: { words: 'Come round to a side with a clear line', seconds: 6,
    set() {
      begin();
      foe = nearest(targets());
      const on = sim.works.find((w) => w.flight.position.distanceTo(foe.flight.position) < 90).flight, at = foe.flight.position;
      const z = at.clone().sub(on.position).applyQuaternion(on.quaternion.clone().invert()).z, out = v(0, 0, Math.sign(z)).applyQuaternion(on.quaternion).setY(0).normalize(); // from between the tanks
      start(at.clone().addScaledVector(out, 250).add(v(0, 105, 0)), at, 60);
      foe.dmg.hull = foe.dmg.hullMax; foe.dmg.shield = 0;
      eye.copy(at).addScaledVector(out, -62).add(v(out.z * 40, 40, -out.x * 40));
      seat = eye.clone();
      sim.spawnGroup('dart', at.clone().addScaledVector(out, -260).setY(at.y + 120), 3);
    },
    fly() {
      if (foe.alive) { engage(foe); f.throttle = 0.6; } else { sw.input.fire = false; f.throttle = 1; steer(f.position.clone().addScaledVector(nose().setY(0.35).normalize(), 200), 0.06); }
    },
    eye: () => seat, at: () => foe.flight.position.clone().lerp(f.position, 0.3), rigid: true },
  lost: { words: 'Dive, and all that hunts you loses you', seconds: 7,
    set() {
      begin(); start(off(1, 420, 95), v(900, -200, 300), 80); // (past the works, not at one)
      const n = nose(), back = f.position.clone().addScaledVector(n, -95).setY(135);
      sim.spawnGroup('dart', back, 3);
      for (const x of [-14, 0, 14]) sim.ordnance.spawn({
        kind: 'missile', pos: back.clone().add(v(x, -10, x)).addScaledVector(n, -40), vel: n.clone().multiplyScalar(130), speed: 130, turnRate: 2, life: 9, damage: 5, owner: 'enemy', target: sim.player, targetId: sim.player.id, source: -1,
      });
      went = f.position.clone();
      seat = null;
    },
    fly(u) {
      sw.input.fire = false; f.throttle = 1; steer(level(u < 0.5 ? -110 : -40), 0.1);
      const flat = nose().setY(0).normalize(), at = f.position.clone().addScaledVector(flat, 26).add(v(-flat.z * 11, 7, flat.x * 11));
      if (at.y > 22) { seat = at; went = f.position.clone(); } // ahead of you, looking back, till you are under
    },
    eye: () => seat ?? f.position, at: () => went.clone().add(v(0, 8, 0)), rigid: true },
  hide: { words: 'Down in it, and out again', seconds: 6, seat: true,
    set() {
      begin(); start(off(1, 420, 130), v(900, -200, 300)); // (past the works, not at one)
      sim.spawnGroup('dart', f.position.clone().addScaledVector(nose(), -170).setY(210), 3);
    },
    fly(u) { sw.input.fire = false; f.throttle = 1; steer(level(u < 0.3 ? -90 : u < 0.7 ? -40 : 190), 0.12); } },
  deep: { words: 'Too deep, and it crushes the hull', seconds: 8, seat: true,
    set() { begin(); start(off(2, 520, 60), v(-900, -300, 900)); sim.invincible = false; sim.player.dmg.hull = sim.player.dmg.hullMax; },
    fly(u) { f.throttle = 1; steer(level(u < 0.42 ? -120 : 260), 0.14); } },
  bolt: { words: 'Fly out of the glow before the bolt', seconds: 7,
    set() {
      begin(); start(v(0, 95, 0), sim.works[0].flight.position.clone().setY(95), 70);
      for (const e of sim.enemies) e.stun = 60;
      flat = nose().setY(0).normalize();
      glow(170, 2.4);
      seat = f.position.clone().addScaledVector(flat, -30).add(v(-flat.z * 42, 14, flat.x * 42));
    },
    fly(u) {
      f.throttle = 0.7;
      const b = sim.hazards.bolt;
      if (b.phase === 'idle') { if (u < 0.6) glow(150, 2); else b.timer = 60; }
      steer(f.position.clone().addScaledVector(flat, 100).add(v(-flat.z * 60, 0, flat.x * 60)).setY(95), 0.05); // off to the near side of it
    },
    eye: () => seat.lerp(f.position.clone().addScaledVector(flat, -34).add(v(-flat.z * 30, 14, flat.x * 30)), 0.04), at: () => v(sim.hazards.bolt.x, 70, sim.hazards.bolt.z).lerp(f.position, 0.4) },
  leave: { words: 'The works silenced, the gate opens', seconds: 6, seat: true,
    set() {
      begin({ boss: null }); start(off(0, 420, 260), sim.works[0].flight.position);
      for (let k = 0; k < 600 && !sim.gate; k++) { sim.killAllEnemies(); f.position.y = 300; sw.advance(1 / 30); }
      const g = sim.gate, back = f.position.clone().sub(g.pos).setY(0).normalize();
      start(g.pos.clone().addScaledVector(back, 470).setY(g.pos.y + 20), g.pos, 70);
    },
    fly() { f.throttle = 0.9; steer(sim.gate.pos, 0.2); } },
};
