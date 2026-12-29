// The small things of space as they are met: a mine asleep, awake and after you, blowing; what a dead ship drops, taken; a convoy with
// both freighters, one of each losing its load; and a warp gate from far off to through it (last: past it is the route map). For a change to how any of them is drawn
// (src/render/mine.js, pickups.js, gate.js, src/gen/shipkit/freighters.js).
//
//   npm run film -- small-space <out> --sound --mb 12
import { eye, f, inShip, nose, park, point, run, sector, sim, sw, v } from '../kit.js';

const DARK = 4248, RED = 4242;
let mines = [], at = null, home = null;
/** Space with nobody in it, from sector 5, and you at rest where it opens. */
function empty(seed) {
  inShip('wayfarer', { side: 'compact' });
  sector(5, { sectorSeed: seed, boss: null, mix: { kind: 'solo', wing: 0 } });
  run(1);
  sim.phaseTimer = Infinity;
  for (const e of sim.enemies) e.alive = false;
  for (const a of sim.asteroids) if (a.pos.distanceTo(f.position) < 900) a.pos.y -= 9000;
  home = f.position.clone();
}
/** A place `ahead` of where you came in, `right` and `up`. */
const spot = (ahead, right, up) => home.clone().add(v(right, up, -ahead).applyQuaternion(f.quaternion));
const lay = (pos) => sim.ordnance.spawn({ kind: 'mine', pos, vel: v(0, 0, 0), damage: 10, blast: 18, fuse: 12, arm: 0, life: 60, reach: 120, speed: 62, accel: 60, chase: 7, owner: 'enemy', source: -1 });
const cruise = (speed, to) => { point(to); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 0.4; sw.input.fire = false; };
const glide = (to, k) => eye.lerp(to, k);
const lead = () => sim.freighters[0];
/** A place by freighter `s`: `x` to its right, `y` up, `z` behind. */
const by = (s, x, y, z) => v(x, y, z).applyQuaternion(s.flight.quaternion).add(s.flight.position);
/** An escort under sky `seed`, its convoy under way, you beside it. */
function convoy(seed) {
  inShip('wayfarer', { side: 'compact' });
  sector(5, { sectorSeed: seed, boss: null, mix: { kind: 'escort', wing: 0 } });
  run(5);
  for (const a of sim.asteroids) if (a.pos.distanceTo(lead().flight.position) < 700) a.pos.y -= 9000;
}
const beside = (x, y, z) => { const s = lead(); f.position.copy(by(s, x, y, z)); f.velocity.copy(s.flight.velocity); f.throttle = 0; f.quaternion.copy(s.flight.quaternion); sw.aim.reset(f.quaternion); };
/** Freighter `s`'s hull at `share`. */
const hull = (s, share) => { if (!s?.alive) return; s.dmg.shield = 0; s.dmg.hull = Math.min(s.dmg.hull, s.dmg.hullMax * share); };

export const SCENES = {
  asleep: {
    words: 'Mines asleep: pale blades, a red heart', seconds: 6, rigid: true, fov: 46,
    set() { empty(DARK); mines = [lay(spot(260, 0, 0)), lay(spot(300, 34, 9)), lay(spot(320, -38, -8))]; at = spot(260, 0, 0); },
    fly(u) { park(spot(40 + 60 * u, 16, 3)); point(at); },
    eye: (u) => spot(260 + 13 - 2 * u, -9 + 9 * u, 4.5), at: () => at,
  },
  wakes: {
    words: 'One wakes and comes for you, then blows', seconds: 6, rigid: true, fov: 58,
    set() { empty(DARK); mines = [lay(spot(95, 112, 6))]; at = spot(1400, 0, 0); f.position.copy(spot(0, 0, 0)); cruise(48, at); eye.copy(spot(4, -17, 6)); },
    fly() { cruise(48, at); },
    // Off your left side, your ship before it and the mine beyond, coming.
    eye: () => glide(f.position.clone().add(spot(3, -17, 6)).sub(home), 0.35),
    at: () => (mines[0].active ? mines[0].pos.clone().lerp(f.position, 0.6) : f.position.clone()),
  },
  drops: {
    words: 'Repair, credits, a consumable: each by its shape', seconds: 6, rigid: true, fov: 40,
    set() {
      empty(RED);
      ['hull', 'credits', 'consumable'].forEach((kind, i) => sim.addPickup(kind, spot(150, (i - 1) * 6, 0), v(0, 0, 0), false, kind === 'consumable' ? 'scanner' : null));
      at = spot(900, 0, 0);
    },
    fly(u) { if (u === 0) f.position.copy(spot(-36, 0, -1)); cruise(26, at); },
    eye: (u) => spot(172 - 2 * u, -7 + 7 * u, 5), at: () => spot(146, 0, 0),
  },
  convoy: {
    words: 'A convoy: the tanker, and the tug with its train', seconds: 9, rigid: true, fov: 50,
    set() { convoy(RED); beside(-70, 14, 30); },
    fly(u) { beside(-64, 16 - 6 * u, 60 - 40 * u); },
    eye: (u) => by(lead(), -30 + 12 * u, 12 - 3 * u, -34 + 62 * u), at: (u) => by(lead(), 14 * u, 0, 6 + 26 * u),
  },
  second: {
    words: 'Three globes in a cradle, and lamps along its side', seconds: 5, rigid: true, fov: 46,
    set() { convoy(RED); beside(-160, 60, 100); },
    fly() { beside(-160, 60, 100); },
    eye: (u) => by(sim.freighters[1], 27 - 6 * u, 8 + 4 * u, -26 + 30 * u), at: () => by(sim.freighters[1], 0, 0, 0),
  },
  hurt: {
    words: 'Shot up, each loses what it carries', seconds: 9, rigid: true, fov: 50,
    set() { convoy(RED); beside(-160, 60, 100); },
    fly(u) {
      beside(-160, 60, 100);
      const [a, b] = [sim.freighters.find((s) => s.plan.design === 'train'), sim.freighters.find((s) => s.plan.design === 'tanker')];
      if (u < 0.5) hull(a, 0.95 - 1.5 * u); else hull(b, 0.95 - 1.5 * (u - 0.5));
    },
    eye: (u) => by(sim.freighters.find((s) => s.plan.design === (u < 0.5 ? 'train' : 'tanker')), -22, 17, 14 - 10 * (u % 0.5)),
    at: (u) => by(sim.freighters.find((s) => s.plan.design === (u < 0.5 ? 'train' : 'tanker')), 0, 0, 1),
  },
  gate: {
    words: 'The warp gate: by its light from afar, its armour as you come', seconds: 10.4, seat: true, top: 110,
    set() {
      empty(DARK);
      sim.phaseTimer = 0;
      for (let i = 0; i < 150 && !sim.gate; i++) { sim.killAllEnemies(); sw.advance(1); }
      if (!sim.gate) throw new Error('no gate');
      const g = sim.gate, side = Math.sign(g.normal.clone().dot(g.pos)) || 1; // from the middle of the sector's side
      f.position.copy(g.pos).addScaledVector(g.normal, -560 * side).add(v(0, 20, 0));
      for (const a of sim.asteroids) if (a.pos.distanceTo(g.pos) < 900) a.pos.y -= 9000;
      cruise(60, g.pos);
      run(1);
    },
    fly() { if (sim.gate) cruise(60, sim.gate.pos); },
  },
};
