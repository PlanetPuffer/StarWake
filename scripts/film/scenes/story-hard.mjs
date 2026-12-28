// The hardest moments of the story's first three missions, as they are in the game (src/sim/storystrikes.js): the first beacon's
// ambush and its reactor stopped by fire, the living hull's Reaver, its wound cut open again and the last push, and the standoff's
// pack that comes for you with both ships struck at once. For a change to what comes in any of them.
import { engage, eye, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], shield: 'standard' };
const rogues = () => sim.enemies.filter((e) => e.alive && e.attacker && !e.mount && !(e.arrival > 0));
const near = (list, p) => list.sort((a, b) => a.flight.position.distanceTo(p) - b.flight.position.distanceTo(p))[0];
const guarded = () => sim.station ?? sim.freighters[0];
const whole = () => { const { dmg } = guarded(); Object.assign(dmg, { hull: dmg.hullMax, shield: dmg.shieldMax }); };
function begin(kind, n) {
  inShip('wayfarer', KIT);
  sector(n, { sectorSeed: 4421, mix: { kind, wing: 0 }, territory: { kind: 'open', sides: ['rogue'] }, boss: null, twist: null, planet: false });
  run(2.6);
}
/** Beside the tender with strike `n` just in, `along` (0 to 1) of its way done, and flown for `seconds`. */
function road(n, along, seconds) {
  begin('beacon', 5);
  const m = sim.mission, t = sim.freighters[0], { dir, across } = m.route;
  t.flight.position.addScaledVector(dir, along * m.route.length - t.flight.position.clone().sub(m.route.start).dot(dir));
  Object.assign(m, { underway: 20 });
  sim.waveIndex = n;
  f.position.copy(t.flight.position).addScaledVector(dir, -60).addScaledVector(across, 40).add(v(0, 22, 0));
  f.velocity.set(0, 0, 0);
  point(t.flight.position.clone().addScaledVector(dir, 400));
  for (let s = 0; s < seconds; s += 0.1) { run(0.1); whole(); }
}
/** At the hull, `elapsed` seconds in with strike `n` next, and flown for `seconds`. */
function hull(n, elapsed, seconds) {
  begin('wound', 6);
  Object.assign(sim.mission, { elapsed, left: 150 - elapsed });
  sim.waveIndex = n;
  for (let s = 0; s < seconds; s += 0.1) { run(0.1); whole(); }
}
/** In the gap, strike `n` next, and flown for `seconds`. */
function gap(n, seconds) {
  begin('standoff', 7);
  Object.assign(sim.mission, { next: n, elapsed: sim.mission.strikes[n].at - 0.05 });
  run(seconds);
}
let foe = null;
const hunt = () => {
  if (!foe?.alive) foe = near(rogues(), f.position);
  if (foe) engage(foe); else sw.input.fire = false;
};
const facing = (list) => { foe = near(list.length ? list : rogues(), f.position) ?? null; if (foe) point(foe.flight.position); };
/** Three of those that hunt you, at you from ahead: as they come in play, but all in the picture. */
function pack(looks) {
  point(looks);
  const way = looks.clone().sub(f.position).normalize(), side = way.clone().cross(v(0, 1, 0)).normalize();
  rogues().filter((e) => e.raids === sim.player || !e.raids).slice(0, 3).forEach((e, i) => {
    e.flight.position.copy(f.position).addScaledVector(way, 170 + 30 * i).addScaledVector(side, [-34, 30, 2][i]).add(v(0, [10, 22, 40][i], 0));
    e.flight.quaternion.setFromUnitVectors(v(0, 0, -1), f.position.clone().sub(e.flight.position).normalize());
    e.flight.velocity.copy(way).multiplyScalar(-30);
  });
  foe = near(rogues(), f.position) ?? null;
}
const by = (off, along, up) => { const q = sim.station.flight.quaternion; return sim.station.flight.position.clone().add(v(along, 0, -off).applyQuaternion(q)).add(v(0, up, 0)); };
const tender = () => sim.freighters[0].flight.position;
const mids = () => sim.capitals[0].flight.position.clone().add(sim.capitals[1].flight.position).multiplyScalar(0.5);

export const SCENES = {
  ambush: {
    words: 'A pack comes for you while a frigate shells the tender', seconds: 9, seat: true, top: 150,
    set: () => { road(2, 0.67, 7); f.position.copy(tender()).addScaledVector(sim.mission.route.dir, -110).add(v(0, 36, 0)); pack(tender().clone().addScaledVector(sim.mission.route.dir, 300)); }, fly: () => { whole(); hunt(); },
  },
  stalled: {
    words: 'Its reactor stops while the tender is under fire', seconds: 7, seat: true, top: 150,
    set: () => {
      road(3, 0.999, 9);
      sim.mission.lit = 12;
      f.position.copy(tender()).add(v(0, 30, 0)).addScaledVector(sim.mission.route.dir, -210).addScaledVector(sim.mission.route.across, -60);
      facing(rogues().filter((e) => e.raids && e.raids !== sim.player));
    },
    fly: () => { whole(); hunt(); f.velocity.multiplyScalar(0.9); },
  },
  reaver: {
    words: 'The living hull: the Reaver comes half way, with more behind it', seconds: 8, seat: true, top: 150,
    set: () => { hull(2, 67.9, 9); f.position.copy(by(230, 0, 40)); f.velocity.set(0, 0, 0); facing(rogues().filter((e) => e.role === 'reaver')); }, fly: () => { whole(); hunt(); },
  },
  torn: {
    words: 'Let them at it, and they cut the wound open again', seconds: 6, hud: 'comms',
    set: () => { hull(3, 101.9, 9); sim.mission.left = 60; f.position.copy(by(420, 260, 180)); f.velocity.set(0, 0, 0); eye.copy(by(210, -60, 50)); },
    fly: (u) => { const { dmg } = sim.station; if (u > 0.35 && sim.mission.torn === 0) { dmg.shield = 0; dmg.hull = 0.6 * dmg.hullMax; } else if (sim.mission.torn === 0) whole(); },
    eye: (u) => by(210 - 40 * u, -60 + 80 * u, 50), at: () => by(0, 0, 0), rigid: true,
  },
  pack: {
    words: 'The standoff: with both ships struck at, their best come for you', seconds: 8, seat: true, top: 150,
    set: () => { gap(2, 18); f.position.copy(mids()).add(v(0, 60, 0)); f.velocity.set(0, 0, 0); pack(sim.capitals[1].flight.position); }, fly: hunt,
  },
  white: {
    words: 'And the last strike is a frigate for each ship', seconds: 8, seat: true, top: 150,
    set: () => { gap(4, 6); sim.capitals.forEach((c, i) => Object.assign(c, { anger: [0.62, 0.86][i], unhit: 0, warned: 2 })); f.position.copy(mids()).add(v(0, 70, 0)); f.velocity.set(0, 0, 0); facing(rogues().filter((e) => e.role === 'frigate')); },
    fly: () => { for (const c of sim.capitals) c.anger = Math.min(0.93, c.anger); hunt(); },
  },
};
