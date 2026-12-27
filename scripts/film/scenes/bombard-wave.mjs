// A navy's cruiser that leads the last wave of its own space (src/sim/cruiserwave.js): here the Hegemony's Bombard. It drops in, its
// breech opens and its lane swings after you and lies still, its shot goes by, a shot is spoiled, one goes for a squadmate, and it breaks up.
//
//   npm run film -- bombard-wave <out>
import { f, nose, point, sector, sim, steer, sw, v } from '../kit.js';

export let c; // the one that is here
/** A point of the ship's own frame ([right, up, back]), in the world. */
export const its = (x, y, z) => v(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
export const frames = (seconds, till = () => false) => { for (let i = 0; i < seconds * 60 && !till(); i++) sw.advance(1 / 60); };
/** You at `p` of the ship's frame, your nose on `to`. */
export function put(p, to, speed = 40) {
  f.position.copy(its(...p));
  point(to);
  f.velocity.copy(nose()).multiplyScalar(speed);
}
/** Alone with cruiser `design`, `seconds` after it is called; `wing` squadmates beside you. */
export function stage(design, seconds, { wing = 0, quiet = false } = {}) {
  sector(6, { sectorSeed: 77, mix: { kind: wing ? 'attack' : 'solo', wing } });
  sim.killAllEnemies();
  c = sim.callCruiser(design, v(0, 0, -1));
  if (quiet) for (const p of c.parts) if (p.role === 'pdturret') p.stun = 400; // where you are held still
  f.position.set(0, 0, 0);
  frames(seconds);
  clear();
}
/** Nothing of the sector's own waves about, but what is in `keep`. */
export const clear = (keep = []) => { for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk' && !keep.includes(e)) e.alive = false; };
/** Close behind `ship` (its position), the cruiser beyond it: `[eye, at]`, `off` = [back, up, right] of the line to the cruiser. */
export function over(ship, off = [22, 7, 8], ahead = 0.3) {
  const way = its(0, 0, 0).sub(ship), out = way.clone().normalize(), right = out.clone().cross(v(0, 1, 0)).normalize();
  return [ship.clone().addScaledVector(out, -off[0]).addScaledVector(right, off[2]).add(v(0, off[1], 0)), ship.clone().addScaledVector(way, ahead)];
}
export const breech = () => c.parts.find((p) => p.role === 'breech');
let start, way;
/** The squadmate, before its muzzle, `far` along a straight way across it. */
function across(far) {
  const { position, velocity, quaternion } = sim.wing[0].flight;
  position.copy(start).addScaledVector(way, far);
  velocity.copy(way).multiplyScalar(14);
  quaternion.setFromUnitVectors(v(0, 0, -1), way);
}
/** To the start of a shot, its breech just open. */
const opens = (into = 0.2) => { c.wait = Math.min(c.wait, 7); frames(12, () => c.volley && c.volley.t > into); };
/** The last seconds: what still holds it nearly gone, your shots the end of it. */
export const DOWN = (design, at) => ({
  seconds: 11, seat: true,
  set() { stage(design, 6, { quiet: true }); c.wait = Infinity; for (const l of c.lamps) l.wait = Infinity; for (const p of c.vital) p.dmg.hull = Math.min(p.dmg.hull, 30); c.dmg.hull = 60; put(at, its(0, 0, 0), 10); },
  fly(u) { clear(); f.throttle = 0; steer(its(0, 0, 0), 0.1); sw.input.fire = c.alive && u > 0.08; },
});

export function SCENES() {
  let seen = null; // where the picture of `lane` is taken from: over your shoulder till the lane lies still, then where that was
  return {
    comes: {
      seconds: 7, words: 'The Bombard leads their last wave',
      set() { stage('bombard', 0.4); }, fly() { clear(); },
      eye: (u) => its(-300 + 120 * u, 90 - 20 * u, -330 + 90 * u), at: () => its(0, 0, 0),
    },
    lane: {
      seconds: 8, rigid: true, words: 'Its lane follows you, then lies still, then the shot',
      set() { stage('bombard', 6, { quiet: true }); put([-160, 60, -430], its(300, 60, -430), 40); opens(1); seen = over(f.position, [36, 14, 20]); },
      fly() {
        clear();
        const lies = c.volley && !c.volley.swings;
        if (c.volley?.swings) seen = over(f.position, [36, 14, 20]);
        f.throttle = lies ? 1 : 0.3;
      },
      eye: () => seen[0], at: () => seen[1],
    },
    shot: {
      seconds: 7, words: 'Out of the lane is out of harm',
      set() { stage('bombard', 6, { quiet: true }); put([-60, 60, -520], its(0, 0, 0), 60); opens(3.2); },
      fly() { clear(); f.throttle = 1; steer(its(-900, 500, -300), 0.05); },
      eye: () => its(-150, 85, 60), at: () => its(0, 10, -420),
    },
    spoil: {
      seconds: 9, seat: true, words: 'Hurt the open breech and the shot is spoiled',
      set() {
        stage('bombard', 6, { quiet: true });
        opens();
        const b = breech();
        f.position.copy(b.flight.position).addScaledVector(b.mount.up, 190).add(its(0, 0, -110).sub(its(0, 0, 0)));
        point(b.flight.position);
        f.velocity.set(0, 0, 0);
      },
      fly(u) { clear(); f.throttle = 0; steer(breech().flight.position.clone(), 0.12); sw.input.fire = u > 0.12 && c.volley?.shells[0].state === 'laid'; },
    },
    mate: {
      seconds: 8, rigid: true, words: 'It shells your squadmates too',
      set() {
        stage('bombard', 6, { wing: 1 });
        f.position.copy(its(1500, 300, 900));
        start = its(-70, 20, -520);
        way = its(70, 20, -520).sub(start).normalize();
        across(0);
        opens(0.5);
        c.volley.foe = sim.wing[0]; // one time in four it chooses one itself
      },
      fly(u) { clear(); f.throttle = 0; across(u * 8 * 14); },
      eye: () => over(sim.wing[0].flight.position, [26, 8, 9])[0], at: () => over(sim.wing[0].flight.position)[1],
    },
    down: DOWN('bombard', [-330, 110, -120]),
  };
}
