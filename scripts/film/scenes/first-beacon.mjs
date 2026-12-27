// The story's first chapter: its card on the map, the tender on its way, its rogues, the lights climbing, the column and
// the beacons that answer; then the old road on the war map (the light round every gate is in story-gifts.mjs). For a
// change to any of them (src/sim/beacon.js, src/render/firstbeacon.js, src/ui/warmap.js).
import { engage, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], shield: 'standard' };
let place, dir, across;
/** The sector, flown for no side, `along` (0 to 1) of the tender's way done and none of its attackers out. */
function cross(along) {
  away();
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
const tender = () => sim.freighters[0].flight.position.clone();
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

const heard = (done) => ({ heard: 4, done, rank: 2, opened: 0, openedIn: 0, waiting: [] });
let page = null;
/** The warp out of sector `n` with the first chapter `done` or not: the route screen a little smaller, under the words. */
function warp(n, done) {
  away();
  inShip('wayfarer', { ...KIT, side: 'compact' });
  sector(n, { sectorSeed: 4421, boss: null });
  sw.run.voyage = heard(done);
  sw.warpToRoute();
  for (let i = 0; i < 100; i++) sw.advance(1 / 60);
  page = document.getElementById('route');
  page.style.setProperty('--route-fade', '0s');
  page.style.setProperty('--route-delay', '0s');
  look(0);
}
/** The screen drawn in on its map by `u`, 0 to 1, always clear of the words over it. */
function look(u) { Object.assign(page.style, { transformOrigin: '42% 0', transform: `translateY(${72 - 8 * u}px) scale(${0.88 + 0.4 * u})` }); }
/** Off that screen again, by its first card, if the page is on it. */
function away() {
  if (sw.mode !== 'route') return;
  document.getElementById('route').style.transform = '';
  document.querySelector('.route-dest').click();
  sw.settleJump();
}
const ease = (u) => u * u * (3 - 2 * u), inside = (u, a, b) => ease(Math.min(1, Math.max(0, (u - a) / (b - a))));

const steady = () => { whole(); clear(); };
const berth = () => by(26, 0, -14);
export const SCENES = {
  card: { words: 'A new place on the map: the first beacon', seconds: 5, seat: true, set: () => { warp(2, 0); [...document.querySelectorAll('.route-dest')].find((b) => /beacon/i.test(b.textContent)).focus(); }, fly: (u) => look(inside(u, 0.2, 0.7)) },
  crossing: { words: 'An old tender, on its way to a dead beacon', seconds: 4, set: () => { cross(0.3); seat(1900, 0, 0); }, fly: steady, eye: (u) => tender().addScaledVector(dir, 34 - 30 * u).addScaledVector(across, 30).add(v(0, 11, 0)), at: tender, rigid: true },
  attack: {
    words: 'Rogues want it for scrap', seconds: 8, set: () => { cross(0.02); run(17); whole(); f.position.copy(tender()).addScaledVector(dir, -70).addScaledVector(across, 30).add(v(0, 18, 0)); },
    fly: () => { whole(); const e = sim.enemies.filter((x) => x.alive && !x.mount).sort((a, b) => a.flight.position.distanceTo(tender()) - b.flight.position.distanceTo(tender()))[0]; if (e) engage(e); },
    eye: (u) => tender().addScaledVector(dir, 62 - 40 * u).addScaledVector(across, 52).add(v(0, 24, 0)), at: () => tender().add(v(0, -4, 0)), rigid: true,
  },
  docks: { words: 'It docks', seconds: 4, set: () => { cross(0.985); seat(600, -160, 20); }, fly: steady, eye: (u) => berth().addScaledVector(across, 52 - 6 * u).addScaledVector(dir, -28).add(v(0, 14, 0)), at: berth },
  climbing: { words: 'The reactor starts, and lights climb the tower', seconds: 6, set: () => { lighting(0.2); seat(600, -160, 20); }, fly: () => { steady(); sim.mission.lit = Math.min(29, sim.mission.lit + 0.03); }, eye: () => by(118, 46, -16), at: () => by(0, 4, 4) },
  column: { words: 'It fires', seconds: 6, set: () => { lighting(0.985); seat(900, -160, 0); }, fly: clear, eye: () => by(330, 60, -10), at: () => by(0, 40, 50) },
  answer: { words: 'Far down the road, others answer', seconds: 6, set: () => { lit(1.5); seat(900, -200, 0); }, fly: clear, eye: () => by(440, -70, 0), at: () => by(-600, 70, 90) },
  road: { words: 'And the old road shows on the war map', seconds: 7, seat: true, set: () => warp(4, 1), fly: (u) => look(inside(u, 0.15, 0.5)) },
};
