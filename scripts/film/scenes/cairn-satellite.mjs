// Your satellite over Cairn (src/sim/satellite.js): bought on the base's screen, then its part in an attack in space, level IV: your ships there as you
// come out, its guns, ships mending in its jaws, the great gun on their cruiser, its shield hit, and it broken. For a change to any of these.
import { SAT_STANDS } from '../../../src/sim/basespace.js';
import { eye, f, fight, nose, sim, sw, v } from '../kit.js';
import { leaveDock, tab, work } from './base-store.mjs';
import { CAIRN, OUT, before, begin, at as shoot } from './cairn-space.mjs';

const { place: SAT, faces } = SAT_STANDS, up = OUT, right = () => OUT().cross(faces).normalize();
/** A place in its own frame: across, up, and toward them. */
const off = (x, y, z) => SAT.clone().addScaledVector(right(), x).addScaledVector(OUT(), y).addScaledVector(faces, z);
const satellite = () => fight.sat, $ = (key) => `.bm-at[data-at="${key}"]`, BUY = 6;
let held = null, foe = null;
/** The attack on till `done()`, you held where you came out (or at `where`) and unhurt, each step after `each()`. */
function on(done, { where = f.position.clone(), each = () => {} } = {}) {
  held = where;
  for (let t = 0; !done(); t += 1 / 30) {
    if (t > 240) throw new Error(`never came: ${done}`);
    sw.input.fire = false; f.position.copy(held); f.velocity.setLength(1);
    each();
    sw.advance(1 / 30);
  }
}
const start = (level) => { leaveDock(); sw.satellite(level); begin(); };
const stay = () => { sw.input.fire = false; f.position.copy(held); f.velocity.setLength(1); };
const vital = () => fight.cruiser.vital.find((p) => p.alive);
const whole = () => { for (const e of fight.cruiser?.alive ? [fight.cruiser, ...fight.cruiser.parts] : []) if (e.dmg) e.dmg.hull = e.dmg.hullMax; };

export const SCENES = {
  buy: {
    words: 'A satellite over your base, from 5,000', seconds: BUY, set: () => { sw.satellite(0); tab([[1.4, 'click', $('sat')], [3.8, 'click', '.bm-panel .bm-do']]); },
    fly: (u) => work(BUY, u), eye: () => eye, at: () => f.position,
  },
  early: {
    words: 'It sees them first: your ships are with you as you arrive', seconds: 6, seat: true,
    set: () => { start(4); on(() => sim.time > 0.4); }, fly: () => stay(),
  },
  guns: {
    words: 'Its guns and missiles hold off what comes near', seconds: 7, up, fov: 52,
    set: () => { start(4); on(() => sim.time > 24 && satellite().guns.filter((g) => g.foe).length > 3); }, fly: () => stay(),
    eye: (u) => off(-190 + 60 * u, 120 - 20 * u, -230), at: () => off(20, 10, 60),
  },
  mends: {
    words: 'Hurt ships mend in its jaws, and go back', seconds: 9, up, fov: 40,
    set: () => {
      start(3);
      on(() => sim.time > 14);
      for (const o of fight.ships.own.filter((x) => x.at === 'up' && !x.w.withYou).slice(0, 4)) o.w.dmg.hull = 0.3 * o.w.dmg.hullMax;
      on(() => satellite().berths.some((b) => b.held || b.jaw > 0.2));
      foe = satellite().berths.find((b) => b.held || b.jaw > 0.2);
    },
    fly: () => stay(), eye: (u) => foe.pos.clone().addScaledVector(foe.out, 80 - 15 * u).addScaledVector(OUT(), 34).add(right().multiplyScalar(30 - 20 * u)), at: () => foe.pos,
  },
  great: {
    words: 'Level IV: hit their cruiser, and its great gun fires too', seconds: 9, up, fov: 60,
    set: () => { start(4); on(() => sim.time > 98.4 && fight.cruiser?.alive, { each: whole }); whole(); },
    fly: (u) => { stay(); if (u > 0.3 && vital() && !satellite().great.fired) fight.mark(vital()); },
    // (from behind it, their cruiser past it)
    eye: (u) => { const to = fight.cruiser.flight.position.clone().sub(SAT).normalize(); return SAT.clone().addScaledVector(to, -250).add(to.clone().cross(OUT()).normalize().multiplyScalar(-430 + 30 * u)).addScaledVector(OUT(), -10); }, at: () => SAT.clone().lerp(fight.cruiser.flight.position, 0.36),
  },
  seat: {
    words: 'It cripples a cruiser. The kill is yours', seconds: 7, up,
    set: () => { start(4); on(() => sim.time > 101 && fight.cruiser?.alive && fight.cruiser.volley); foe = vital(); before(foe, 430, 40); eye.copy(f.position).addScaledVector(nose(), -26).addScaledVector(OUT(), 9); },
    fly: () => { const p = vital(); if (p) shoot(p); else sw.input.fire = false; },
    eye: () => eye.lerp(f.position.clone().addScaledVector(nose(), -24).addScaledVector(OUT(), 8), 0.09), at: () => f.position.clone().addScaledVector(nose(), 60),
  },
  hit: {
    words: 'Their cruiser fires on it before Cairn', seconds: 7, up, fov: 50,
    set: () => { start(4); on(() => satellite().dmg.shield > 0 && fight.cruiser?.volley && fight.cruiser.wait < 2.4, { each: whole }); },
    fly: () => stay(), eye: (u) => off(-300 + 40 * u, 110, -420), at: () => off(0, -20, 0),
  },
  broken: {
    words: 'Broken, it is out of the fight, and yours to fix after', seconds: 8, up, fov: 50,
    set: () => { start(4); on(() => satellite().left === 1 && fight.cruiser?.volley && fight.cruiser.wait < 1.6, { each: whole }); },
    fly: () => stay(), eye: (u) => off(280 - 60 * u, 90, -400), at: (u) => off(0, -20 - 20 * u, 0).lerp(CAIRN(), 0.05 * u),
  },
};
