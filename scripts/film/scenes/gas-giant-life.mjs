// What floats over the gas giant besides its works, and the Forks and Anvils that hold the works: down over it, past each thing, the guards
// off their racks, a fight before a works, and a balloon and a barge shot down into the cloud.
//
//   npm run film -- gas-giant-life <out> [--stills] [--only barges,racks]
import { engage, f, gasGiant, nose, point, sim, steer, sw, v } from '../kit.js';

const begin = (changes) => gasGiant({ sectorSeed: 7, ...changes });
/** Nothing up but what floats, unless a scene brings it. */
const calm = () => { begin(); for (const e of sim.enemies) e.stun = 60; sim.hazards.bolt.timer = Infinity; sim.spawnTimer = Infinity; };
const float = (kind, i = 0) => sim.afloat.filter((o) => o.f.kind === kind)[i];
const start = (at, to, speed = 60) => { f.position.copy(at); point(to); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 0.7; sw.advance(1 / 60); };
const guards = (role) => sim.enemies.filter((e) => e.alive && e.role === role);
const sun = () => sim.terrain.plan.sunAzimuth;
/** `far` from `p` in the compass way `a`, `up` over it. */
const round = (p, far, up, a) => v(p.x + Math.sin(a) * far, p.y + up, p.z + Math.cos(a) * far);
let it = null, seat = null, w = null, turn = 0;

/** You past `kind`, from `far` off on the sunny side, `up` over its middle `mid`. */
const by = (words, seconds, kind, far, up, mid, side = 60) => ({
  words, seconds, seat: true,
  set() { calm(); it = float(kind).flight; turn = sun() + 0.6; start(round(it.position, far, up + mid, turn), it.position.clone().add(v(0, mid, 0)), 60); },
  fly(u) { f.throttle = 0.55; steer(it.position.clone().add(v(Math.cos(turn) * side, mid + up * 0.5, -Math.sin(turn) * side)).lerp(it.position.clone().add(v(0, mid, 0)), Math.max(0, 0.7 - u)), 0.05); },
});
const works = () => { w = sim.works[0]; };
const out = (x, y, z) => v(x, y, z).applyQuaternion(w.flight.quaternion).add(w.flight.position);

export const SCENES = {
  arrive: { words: 'More afloat over the gas giant', seconds: 5, seat: true,
    set() { calm(); const s = float('station').flight.position; start(round(s, 900, 330, sun() + 0.5), s, 90); },
    fly() { f.throttle = 1; steer(float('station').flight.position.clone().setY(120), 0.03); } },
  station: by('A loading station, where the gas barges call', 5, 'station', 340, 60, 15, 60),
  barges: { words: 'Gas barges go round by the works, in a line', seconds: 6,
    set() { calm(); it = float('gasbarge', 1).flight; start(round(it.position, 120, 60, sun()), it.position); f.position.copy(round(it.position, 900, 200, 1)); },
    fly() { f.velocity.set(0, 0, 0); },
    eye: () => { const n = v(0, 0, -1).applyQuaternion(it.quaternion); return it.position.clone().addScaledVector(n, 130).add(v(n.z * 80, 55, -n.x * 80)); }, at: () => it.position.clone().add(v(0, 4, 0)), hud: false },
  tower: by('Flare towers burn off what the works let go', 4, 'flaretower', 330, 20, 95, 45),
  spent: by('A works that is spent: cover, and nobody home', 5, 'spentworks', 340, 70, 10, 60),
  racks: { words: 'Hit a works, and its guards ride down off their rack', seconds: 6,
    set() {
      calm(); works();
      start(out(-60, 160, -420), w.flight.position, 30);
      seat = out(-34, -34, 142);
      w.hurt.by = sim.player.id;
    },
    fly(u) { f.throttle = 0.1; steer(w.flight.position, 0.1); if (u > 0.3 && w.hurt.at < 0) { w.hurt.at = sim.time; } },
    eye: () => seat, at: () => { const up = guards('anvil').concat(guards('fork')); return out(0, -38, 80).lerp(up.length ? up[0].flight.position : out(0, -38, 80), 0.18); }, rigid: true, hud: false },
  anvil: { words: 'An Anvil stands between its works and you', seconds: 8,
    set() {
      calm(); works(); w.hurt.by = sim.player.id; w.hurt.at = sim.time;
      const at = out(-520, -20, -330);
      start(at, w.flight.position, 20);
      for (let k = 0; k < 800; k++) { f.position.copy(at); sw.advance(1 / 30); for (const e of guards('fork')) e.flight.position.y = Math.max(e.flight.position.y, 60); }
      it = guards('anvil')[0];
      it.dmg.hull = it.dmg.hullMax *= 1.6;
      seat = at.clone().sub(w.flight.position).setY(0).normalize();
      start(it.flight.position.clone().addScaledVector(seat, 130), it.flight.position, 30);
    },
    fly(u) { // held out before it, going slowly to one side, so that its works stays behind it
      const p = it.flight.position, to = p.clone().addScaledVector(seat, 82 - 20 * u).add(v(-seat.z * 30 * (u - 0.5), 8, seat.x * 30 * (u - 0.5)));
      if (it.alive) { f.position.lerp(to, 0.08); f.velocity.set(0, 0, 0); point(p); }
      f.throttle = 0; sw.input.fire = it.alive && u > 0.15;
    },
    eye: () => f.position.clone().addScaledVector(seat, 20).add(v(-seat.z * 14, 9, seat.x * 14)), at: () => it.flight.position.clone().lerp(w.flight.position, 0.3), rigid: true, fov: 46 },
  forks: { words: 'Forks fly rounds between the works, and dive past you', seconds: 7, seat: true,
    set() {
      calm(); works(); w.hurt.by = sim.player.id; w.hurt.at = sim.time;
      start(out(-380, 110, 300), w.flight.position, 40);
      for (let k = 0; k < 130; k++) { f.position.copy(out(-380, 110, 300)); sw.advance(1 / 30); }
      it = guards('fork')[0];
      point(it.flight.position);
    },
    fly() { const e = it?.alive ? it : guards('fork')[0]; if (e) engage(e); else { sw.input.fire = false; steer(w.flight.position, 0.05); } } },
  balloon: { words: 'A sounding balloon, holed, sinks into the cloud', seconds: 6,
    set() {
      calm(); const o = float('balloon'); it = o; turn = sun() + 0.4;
      start(round(o.flight.position, 230, 60, turn), o.flight.position.clone().add(v(0, 55, 0)), 40);
      seat = round(o.flight.position, 190, 20, turn + 0.8);
    },
    fly(u) { sw.input.fire = u < 0.3; f.throttle = 0.2; steer(it.flight.position.clone().add(v(0, 55, 0)), 0.4); },
    eye: () => seat, at: () => it.flight.position.clone().add(v(0, it.fell === null ? 35 : 5, 0)), rigid: true },
  barge: { words: 'A gas barge goes up, and falls', seconds: 7,
    set() {
      calm(); it = float('gasbarge', 1); turn = sun() + 0.5;
      const p = it.flight.position;
      start(round(p, 170, 55, turn), p, 30);
      it.structure.hp = 40;
      seat = round(p, 150, 45, turn + 0.7);
    },
    fly(u) { sw.input.fire = it.fell === null && u > 0.12; f.throttle = 0.2; steer(it.flight.position.clone().addScaledVector(it.flight.velocity, 0.3).add(v(0, 14, 0)), 0.5); },
    eye: () => seat, at: () => it.flight.position.clone().setY(Math.max(it.flight.position.y, 20)), rigid: true },
};
