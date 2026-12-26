// The story's first chapter: the tender on its way, its rogues, the beacon dead, its lights climbing, the column, the
// beacons that answer and the gate. For a change to any of them (src/sim/beacon.js, src/render/gatebeacon.js).
import { engage, f, inShip, point, run, sector, sim, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], shield: 'standard' };
let place, dir, across;
/** The sector, flown for no side, `along` (0 to 1) of the tender's way done and none of its attackers out. */
function cross(along) {
  inShip('wayfarer', KIT);
  sector(5, { sectorSeed: 4421, mix: { kind: 'beacon', wing: 0 }, territory: { kind: 'open', sides: ['rogue'] }, boss: null, twist: null, planet: false });
  ({ place } = sim.mission);
  ({ dir, across } = sim.mission.route);
  run(2);
  const t = sim.freighters[0];
  t.flight.position.addScaledVector(dir, along * sim.mission.route.length - t.flight.position.clone().sub(sim.mission.route.start).dot(dir));
  whole();
}
const whole = () => { const t = sim.freighters[0]; Object.assign(t.dmg, { hull: t.dmg.hullMax, shield: t.dmg.shieldMax }); };
const clear = () => { for (const e of sim.enemies) if (!e.mount) e.alive = false; };
/** The ship `back` short of the beacon, `off` to its right and `up`, facing what `at` says. */
const seat = (back, off, up, at = place.foot) => { f.position.copy(place.foot).addScaledVector(dir, -back).addScaledVector(across, off); f.position.y += up; f.velocity.set(0, 0, 0); f.throttle = 0; point(at); };
const by = (back, off, up) => place.foot.clone().addScaledVector(dir, -back).addScaledVector(across, off).add(v(0, up, 0));
/** Docked, the reactor `share` of the way. */
function lighting(share) {
  cross(0.999);
  for (let i = 0; i < 60 && sim.mission.docked < 4.2; i++) { run(0.1); whole(); clear(); }
  sim.mission.lit = share * 30;
  clear();
}
/** Lit, `since` seconds ago. */
function lit(since) {
  lighting(0.999);
  for (let i = 0; i < 100 && (sim.mission.fired ?? -1) < since; i++) { run(0.1); clear(); }
}

const steady = () => { whole(); clear(); };
const berth = () => by(26, 0, -14);
export const SCENES = {
  crossing: { words: 'An old tender, on its way to a dead beacon', seconds: 7, set: () => { cross(0.3); seat(1900, 0, 0); }, fly: steady, eye: (u) => sim.freighters[0].flight.position.clone().addScaledVector(dir, 34 - 30 * u).addScaledVector(across, 30).add(v(0, 11, 0)), at: () => sim.freighters[0].flight.position.clone(), rigid: true },
  attack: { words: 'Rogues want it for scrap', seconds: 9, seat: true, set: () => { cross(0.02); run(16); whole(); seat(1500, 0, 30, sim.freighters[0].flight.position); f.position.copy(sim.freighters[0].flight.position).addScaledVector(dir, -70).addScaledVector(across, 30).add(v(0, 18, 0)); }, fly: () => { whole(); const e = sim.enemies.filter((x) => x.alive && !x.mount).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0]; if (e) engage(e); } },
  dead: { words: 'The beacon has been dark for a very long time', seconds: 6, set: () => { cross(0.9); seat(600, -160, 20); }, fly: steady, eye: (u) => by(190 - 30 * u, 70, -4), at: () => by(0, 32, 4) },
  docks: { words: 'It docks', seconds: 6, set: () => { cross(0.985); seat(600, -160, 20); }, fly: steady, eye: (u) => berth().addScaledVector(across, 52 - 6 * u).addScaledVector(dir, -28).add(v(0, 14, 0)), at: berth },
  climbing: { words: 'The reactor starts, and lights climb the tower', seconds: 8, set: () => { lighting(0.2); seat(600, -160, 20); }, fly: () => { steady(); sim.mission.lit = Math.min(29, sim.mission.lit + 0.03); }, eye: () => by(118, 46, -16), at: () => by(0, 4, 4) },
  column: { words: 'It fires', seconds: 7, set: () => { lighting(0.985); seat(900, -160, 0); }, fly: clear, eye: () => by(330, 60, -10), at: () => by(0, 40, 50) },
  answer: { words: 'Far down the road, others answer', seconds: 7, set: () => { lit(1.5); seat(900, -200, 0); }, fly: clear, eye: () => by(440, -70, 0), at: () => by(-600, 70, 90) },
};
