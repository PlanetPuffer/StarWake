// The attack on your base on the ground (src/sim/basefight.js): the way in, two dropships at once, your guns on what you
// hit, a raid, a squad at the wall, a tank at the tower, the win, and the tower's fall. For a change to how that fight looks.
import { attackBase, chase, engage, eye, f, fight, follow, from, keep, nose, park, past, point, round, run, sim, steer, sw, tough, until, v } from '../kit.js';

let one, two, tank, foe;
const gliding = () => fight.landings.filter((k) => k.ship.alive && k.phase === 'glide');
const pair = () => { const all = gliding(); return all.length >= 2 && all[0].ship.flight.position.y < 420 ? all.slice(-2) : null; };
const raider = () => fight.fliers.find((e) => e.alive && e.raids?.alive && e.raids.stand?.kind !== 'tower' && e.flight.position.distanceTo(e.raids.flight.position) < 230) ?? null;
const squadOf = (w) => fight.landings.find((k) => k.squad?.includes(w))?.squad ?? [w];
const section = (w) => sim.standing.find((s) => s.stand.at === 'wall' + w.lane.way.section);
const wallBy = (w) => { const p = w.lane.points[w.lane.breach]; return v(p.x, 215, p.z); };
const atWall = () => fight.vehicles.find((w) => w.lane.way.from !== 'east' && w.kind === 'tank' && section(w) && Math.hypot(w.ship.flight.position.x - wallBy(w).x, w.ship.flight.position.z - wallBy(w).z) < 34);
/** Every wall section taken down, and the first of theirs to reach the tower. */
const tankIn = () => {
  for (let i = 1; i <= 8; i++) { const wall = sim.standing.find((e) => e.stand.at === `wall${i}`); if (wall) { wall.alive = false; wall.dmg.hull = 0; } }
  return fight.vehicles.find((w) => w.ship.atTower !== undefined);
};
/** A place `far` out from the wall past vehicle `w`, `up` over it and `off` to its side. */
const beside = (w, far, up, off) => { const p = w.ship.flight.position; return past(wallBy(w), wallBy(w).multiplyScalar(2).sub(p), far, p.y - 215 + up, off); };
/** All of theirs gone but one tank, the last there is. */
function last() {
  attackBase();
  let done = null;
  until(() => {
    let left = fight.dropsLeft();
    done = left === 1 ? fight.landings.find((k) => k.ship.alive && k.squad) : null;
    if (!done) for (const e of [...fight.landings.map((k) => k.ship), ...fight.vehicles.map((w) => w.ship)]) if (e.alive && (e.role !== 'dropship' || left > 1)) { e.alive = false; if (e.role === 'dropship') left--; }
    return done;
  }, 900);
  done.ship.alive = false;
  tank = done.squad[0];
  for (const w of done.squad.slice(1)) w.ship.alive = false;
}

export const SCENES = {
  arrive: {
    words: 'Cairn, your base, is under attack', seconds: 6.5,
    set: () => { attackBase(); run(14); f.position.set(-40, 420, 760); point(v(20, 270, 0)); f.velocity.copy(nose()).multiplyScalar(60); eye.copy(f.position).add(v(12, 14, 46)); },
    fly: () => steer(v(40, 285, 0), 0.35),
    eye: () => follow(12, 6), at: (u) => f.position.clone().lerp(v(20, 262, 0), 0.3 + 0.1 * u),
  },
  drops: {
    words: 'Dropships come down on two sides', seconds: 7, cut: true,
    set: () => { attackBase(); until(pair, 330); [one, two] = pair(); },
    eye: (u) => past(...(u < 0.5 ? [one, two] : [two, one]).map((k) => k.ship.flight.position), 62 - 10 * u, 22 + 8 * u, 22),
    at: (u) => (u < 0.5 ? one : two).ship.flight.position.clone().lerp(v(0, 235, 0), 0.22),
  },
  lay: {
    words: 'Your guns turn to what you hit (vehicles are placeholders)', seconds: 8,
    set: () => {
      const far = (w) => w.lane.left[w.next] > 330;
      attackBase(); until(() => fight.vehicles.length >= 3 && fight.vehicles.some(far), 120);
      tank = fight.vehicles.find(far); tough(tank.ship, 6); from(tank.ship.flight.position, 270, 80, 50); eye.copy(f.position).add(v(0, 20, 60));
    },
    fly: () => engage(tank.ship),
    eye: () => follow(20, 8), at: () => f.position.clone().lerp(tank.ship.flight.position, 0.42),
  },
  raid: {
    words: 'Raiders go for your guns: shoot them down', seconds: 6,
    set: () => { attackBase(); until(raider, 260); foe = raider(); tough(foe, 3); chase(foe, 70); eye.copy(f.position).add(v(0, 10, 0)).addScaledVector(nose(), -26); },
    fly: (u) => {
      if (u > 0.36 && foe.alive) { foe.dmg.hull = 1; foe.dmg.shield = 0; }
      if (foe.alive) engage(foe); else { sw.input.fire = false; f.throttle = 0.5; steer(v(-60, 400, -40), 0.12); }
      f.position.y = Math.max(f.position.y, 285);
    },
    eye: () => follow(15, 6), at: () => (foe.alive ? f.position.clone().lerp(foe.flight.position, 0.7) : f.position.clone().addScaledVector(nose(), 60)),
  },
  wall: {
    words: 'What lands goes for the wall', seconds: 8,
    set: () => { attackBase(); keep(); until(atWall, 400); tank = atWall(); for (const w of squadOf(tank)) tough(w.ship, 8); },
    eye: (u) => beside(tank, 84 - 14 * u, 72 - 8 * u, 50 - 20 * u), at: () => tank.ship.flight.position.clone().lerp(wallBy(tank), 0.45),
  },
  tank: {
    words: 'A tank left at the tower brings it down', seconds: 8, hud: 'comms',
    set: () => { attackBase(); keep(); until(tankIn, 600); tank = tankIn(); tough(tank.ship, 20); until(() => sim.time - tank.ship.atTower > 7.5, 60); },
    eye: (u) => round(tank.ship.flight.position, 88 - 14 * u, 30 + 8 * u, 0.45 - 0.25 * u), at: () => tank.ship.flight.position.clone().multiplyScalar(0.9).setY(216),
  },
  win: {
    words: 'Drive them all off, and Cairn stands', seconds: 6,
    set: () => { last(); from(tank.ship.flight.position, 260, 80, 40); eye.copy(f.position).add(v(0, 20, 60)); },
    fly: () => (tank.ship.alive ? engage(tank.ship) : steer(v(-300, 420, -500), 0.6)),
    eye: () => follow(20, 8), at: () => (tank.ship.alive ? f.position.clone().lerp(tank.ship.flight.position, 0.5) : v(0, 290, 0)),
  },
  fall: {
    words: 'If the tower falls, the run is over', seconds: 6.8,
    set: () => { attackBase(); until(() => fight.landings.length > 1 && fight.vehicles.length > 2, 200); },
    fly: (u) => {
      park();
      if (u > 0.18 && !fight.over) { const t = fight.stands.tower; t.dmg.hull = 0; t.dmg.dead = true; t.alive = false; }
    },
    eye: (u) => v(330 - 30 * u, 330, 300 - 20 * u), at: (u) => v(0, 285 - 30 * u, 0),
  },
};
