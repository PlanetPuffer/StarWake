// The prison barge's scrap chutes (`src/sim/bargeflak.js`) as a pilot meets them, all from your seat: down into her yard between the cell
// blocks till her cells go dark, the chutes heat and throw; again, and out on the boost before they do; and the same over her roof.
// The chutes are the game's own; her other guns are held, and your ship is flown for you.
//
//   npm run film -- barge-yard <out> --sound --mb 12 [--seed 3]
import { f, inShip, key, point, sector, sim, steer, sw, taken, v } from '../kit.js';
import { UNIT } from '../../../src/gen/warships/bargelayout.js';

const SEED = 3;
let b, ai, t = 0, out = false, gone = false;
/** `x, y, z` of her drawing (right, up, astern) where it is in the world now. */
const by = ([x, y, z]) => v(x, y, z).multiplyScalar(UNIT).applyQuaternion(b.flight.quaternion).add(b.flight.position);
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b && !e.friendly) e.alive = false; };
const step = () => { alone(); sw.advance(1 / 60); };
/** Your ship at `place` of her, going as she does, its nose on `to`. */
const put = (place, to) => { f.position.copy(by(place)); f.velocity.copy(b.flight.velocity); point(by(to)); };
const till = (place, to, done) => { for (let k = 0; k < 1500 && !done(); k++) { put(place, to); step(); } if (!done()) throw new Error('it never came to that'); };
const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
const mix = (a, c, u) => a.map((n, i) => n + (c[i] - n) * u);
/** How high over her your ship is, as her drawing measures it. */
const high = () => f.position.clone().sub(b.flight.position).applyQuaternion(b.flight.quaternion.clone().invert()).y / UNIT;
/** The rogues' space, she in it and under way; a ship your shots cannot hurt, but her scrap can. */
function meet() {
  inShip('wayfarer', { primary: 'pulse', side: 'compact' });
  sector(9);
  sw.rogueSpace(SEED, { leg: 'orbit' });
  taken();
  for (let k = 0; k < 1500 && !sim.boss; k++) step();
  if (!sim.boss) throw new Error('she never came');
  b = sim.boss; ai = b.ai;
  sim.waveIndex = sim.waveTotal;
  for (const k of [ai.turnIn, ai.scrap, ai.grip, ai.rockets, ai.broadside, ai.fuel, ai.waves]) k.wait = 1e9;
  ai.rockets.winds = 1e9;
  for (let k = 0; k < 240; k++) step();
  sim.invincible = false;
  key('Space', false);
  f.boost = 100;
  t = 0; out = gone = false;
}
/** Whole again, as the scene begins. */
const whole = () => { sim.player.dmg.hull = sim.player.dmg.hullMax; sim.player.dmg.shield = sim.player.dmg.shieldMax; };

const ENTRY = [0, 48, 30], YARD = [0, 5, 29], AHEAD = [0, 5, 0], ROOF = [30, 30, 40], DOWN = [30, 12, 20];

export const SCENES = {
  strike: {
    words: 'Into her yard. Stay, and the cells go dark', seconds: 11, seat: true, hud: true,
    set: () => { meet(); put(ENTRY, AHEAD); whole(); },
    fly() { t += 1 / 60; alone(); put(mix(ENTRY, YARD, smooth(t / 3.5)), mix([0, 0, 10], AHEAD, smooth(t / 3.5))); },
  },
  away: {
    words: 'Or boost out the moment they do', seconds: 7.5, seat: true,
    set: () => { meet(); till(YARD, AHEAD, () => ai.flak.serial === 1 && ai.flak.wait < 0.8); put(YARD, AHEAD); whole(); },
    fly() { // her cells go dark, you see it, and you are up between her gantries on the boost; then round to look back at her
      t += 1 / 60; alone();
      out ||= ai.flak.mode === 'glows' && ai.flak.t > 0.3;
      if (!out) { put(YARD, AHEAD); return; }
      const up = high() < 34 && !gone;
      gone ||= !up;
      steer(by(up ? [0, 90, 30] : AHEAD), up ? 0.2 : 0.06); f.throttle = up ? 1 : 0; key('Space', up);
    },
  },
  roof: {
    words: 'Her roof is no safer', seconds: 7.5, seat: true,
    set: () => { meet(); till(ROOF, DOWN, () => (ai.flak.stayed.get(sim.player.id) ?? 0) > 5.2); put(ROOF, DOWN); whole(); },
    fly() { t += 1 / 60; alone(); put(ROOF, DOWN); },
  },
};
