// The Swarm's last stage (docs/superpowers/specs/2026-12-24-swarm-design.md, "The fourth"): the third command drone falls and
// every light goes out; the fourth wakes and calls the launch ship back; the drones build a warship round it; a broadside is
// dodged, holes are shot in it, and the command drone in its heart is reached. The fight is the game's own; you are flown and
// your shots are aimed by the film.
//
//   npm run film -- swarm-fourth <out> --sound
import { boss, eye, f, inShip, key, nose, point, say, sim, steer, sw, v } from '../kit.js';

let s, t, tale;
const at = () => s.at, four = () => s.fourth, mid = () => s.bound;
const UP = () => v(0, 1, 0);

/** The Swarm with its last command drone of three left and hurt, `ahead` of you in open space. */
function meet(ahead = 230) {
  inShip('wayfarer', { primary: 'pulse', secondaries: ['seeker', 'flak'] });
  boss('droneswarm', { n: 12, ahead: 380, sectorSeed: 77 });
  sim.waveIndex = sim.waveTotal; // nobody else comes
  for (const rock of sim.asteroids) if (rock.pos.distanceTo(f.position) < 1200) rock.pos.y -= 4000;
  for (const e of [sim.boss, ...sim.boss.parts]) e.arrival = 0;
  s = sim.swarm;
  s.begin('guns');
  for (const k of [0, 1]) s.commands[k].ship.alive = false;
  key('Space', false);
  f.boost = 100;
  const place = f.position.clone(), look = f.quaternion.clone();
  for (let k = 0; k < 20 * 9; k++) { f.position.copy(place); f.velocity.set(0, 0, 0); f.quaternion.copy(look); sw.aim.reset(look); sw.advance(1 / 20); }
  const c = s.commands[2];
  c.ship.dmg.hull = Math.min(c.ship.dmg.hull, 0.3 * c.ship.dmg.hullMax);
  c.ship.phase = 2; c.defended = true;
  s.begin('defend', c);
  const to = c.pos.clone().sub(place).normalize();
  f.position.copy(c.pos).addScaledVector(to, -ahead);
  point(c.pos);
  sw.advance(0.2);
  t = 0; tale = {};
}
/** The fight run on to `what`, you holding still. */
function on(what, most = 30) {
  const place = f.position.clone();
  for (let k = 0; k < most * 20 && !what(); k++) { f.position.copy(place); f.velocity.set(0, 0, 0); point(s.fourth?.pos ?? s.bound); sw.advance(1 / 20); }
}
const kill = (c) => { c.ship.dmg.hull = 0.5; heavy(c.pos, 400); };
const heavy = (p, damage) => { const dir = p.clone().sub(f.position).normalize(); sim.projectiles.spawn({ pos: p.clone().addScaledVector(dir, -8), vel: dir.multiplyScalar(900), damage, owner: 'player', life: 0.4, radius: 3, source: sim.player.id }); };

export const SCENES = {
  // A look at each moment by itself.
  hull: {
    words: '', seconds: 6, rigid: true, set: () => { meet(); s.commands[2].ship.alive = false; on(() => s.act === 'hold' && s.shape === 'ship', 30); f.position.copy(at()).addScaledVector(s.right, 185); point(at()); t = 0; },
    fly() { t += 1 / 60; f.velocity.set(0, 0, 0); point(at()); },
    eye: () => at().clone().addScaledVector(s.right, 190).addScaledVector(s.way, 150).add(v(0, 60, 0)), at: () => at().clone(),
  },
  far: { words: '', seconds: 6, rigid: true, set: () => SCENES.hull.set(), fly: () => SCENES.hull.fly(), eye: () => at().clone().addScaledVector(s.right, 300).addScaledVector(s.way, -120).add(v(0, 40, 0)), at: () => at().clone() },
  seat: { words: '', seconds: 6, seat: true, set: () => SCENES.hull.set(), fly: () => SCENES.hull.fly() },
};
