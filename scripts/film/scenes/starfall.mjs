// The ship nobody knows in the Shop as the story's chapters are done, the black coming off it once it is won, then its own
// ability from the seat and from near, with the pulse blasters and the scatter gun (see sim/starfall.js, ui/mystery.js).
import { f, inShip, key, nose, point, run, say, sector, sim, sw, v } from '../kit.js';

const $ = (q) => document.querySelector(q);
let frames = null, clock = 0;
/** The dock draws its ship by the page's clock, which a film does not keep: from here on by the film's. */
function hold() {
  if (frames) return;
  frames = [];
  clock = performance.now();
  window.requestAnimationFrame = (fn) => frames.push(fn);
  performance.now = () => clock;
}
const tick = () => { clock += 1000 / 60; for (const fn of frames.splice(0)) fn(clock); };

/** The dock between runs with the story as far as `voyage`, on the Shop's ships, the unknown one viewed. */
function shop(voyage) {
  hold();
  sw.run.over = false;
  sw.run.given = false;
  sector();
  sw.run.over = true;
  sw.progress.voyage = voyage;
  sw.progress.ship = 'wayfarer';
  sw.showRunOver({ sector: 9 }, { still: true });
  $('#btn-continue').click();
  if (voyage.ship) return;
  $('.dock-tab[data-tab="shop"]').click();
  $('.shop-cat[data-cat="ships"]').click();
  $('.shop-pick[data-pick="ship:unknown"]').click();
  for (let k = 0; k < 40; k++) tick();
}
const chapters = (done, words) => ({ words, seconds: 2.6, seat: true, set: () => shop({ heard: 4 * done, done }), fly: tick });

let mark, turn;
/** In it with `gun`, one ship ahead. */
function armed(gun) {
  $('#dock').hidden = true;
  sw.run.over = false;
  inShip('starwake', { primary: gun, side: 'compact' });
  sw.run.loadouts.starwake.abilities = { compact: { id: 'starfall', level: 1 } };
  sector(9, { sectorSeed: 77 });
  for (const e of sim.enemies) e.alive = false;
  sim.asteroids.forEach((a) => { if (a.pos.distanceTo(f.position) < 900) a.pos.multiplyScalar(4); });
  point(f.position.clone().add(v(0, 0, -500)));
  f.throttle = 0.6;
  run(1);
  mark = sim.spawnEnemy('gunboat', nose().multiplyScalar(210).add(f.position));
  turn = 0;
}
/** Its three seconds from second 1 on; the ship ahead crossing slowly. */
function fall(seconds) {
  return (u) => {
    const t = u * seconds;
    for (const e of sim.enemies) if (e !== mark) e.alive = false;
    turn += 1 / 60;
    if (mark.alive) {
      mark.stun = 9;
      mark.flight.position.copy(v(24 * Math.sin(turn * 0.5), 8, -210).applyQuaternion(f.quaternion)).add(f.position);
      mark.flight.velocity.copy(f.velocity);
    }
    if (t > 1 && t < 1.05) key('KeyX'); else key('KeyX', false);
    const left = sim.player.ability.active;
    say(left > 0 ? `${sim.player.ability.shell.count} hang` : t > 1.1 ? 'and all of them fall at once' : 'Starfall');
  };
}
const beside = (back, up, off) => v(off, up, back).applyQuaternion(f.quaternion).add(f.position);

export const SCENES = {
  dark: chapters(0, 'No chapter done'),
  two: chapters(2, 'Two chapters done'),
  four: chapters(4, 'Four chapters done'),
  won: { words: 'Won', seconds: 6, seat: true, set: () => shop({ heard: 20, done: 5, ship: true }), fly: tick },
  pulse: { seconds: 6.5, seat: true, set: () => armed('pulse'), fly: fall(6.5) },
  near: { seconds: 6, set: () => armed('pulse'), fly: fall(6), eye: () => beside(26, 14, 30), at: () => beside(-14, 1, 0), up: () => v(0, 1, 0).applyQuaternion(f.quaternion) },
  scatter: { seconds: 6.5, seat: true, set: () => armed('scatter'), fly: fall(6.5) },
};
