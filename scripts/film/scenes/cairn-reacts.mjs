// Cairn takes what happens to it: an attack begins, seen from the seat, and the town takes cover, the dark going out from the tower to the wall; the fight, only the sirens' lamps
// left; the next wave, their beams again; won, the lights back and the first rockets; the feast by night, and by day a town with much of it broken and those who mend it.
import { attackBase, fight, follow, hour, later, overCairn, park, run, sim, steer, until, v } from '../kit.js';

const AWAY = () => park(v(900, 320, 900)), HIGH = () => park(v(-120, 620, -640)), TOWN = () => v(0, 215, 30);
/** Over the town as `state` has it at peace, at `h`. */
const seen = (words, seconds, { state, h, eye, to = eye, look = [0, 215, 30], end = look, fov = 58 }) => ({
  words, seconds, rigid: true, fov, fly: AWAY,
  set: () => { overCairn(state); hour(h); AWAY(); later(9); run(1); },
  eye: (u) => v(...eye).lerp(v(...to), u), at: (u) => v(...look).lerp(v(...end), u),
});
/** The attack, `t` s into it. */
const attack = (h, t = 0) => { attackBase({ how: 'fullport' }); hour(h); until(() => sim.time >= t, t + 5); if (t > 20) { later(25); run(2); } }; // (the view's own clock falls behind as the sim is hurried on)
const wins = () => { until(() => { for (const e of sim.enemies) if (!e.friendly) e.alive = false; return fight.over === 'won'; }, 400); };

/** A dropship of theirs that is up, or still down with its tanks out. */
const down = () => fight.landings.find((k) => k.ship.alive);
let from = null;

export const SCENES = {
  begins: { words: 'An attack begins', seconds: 6, hud: 'comms', fov: 66, set: () => attack(18.4), fly: () => steer(TOWN(), 0.05), eye: () => follow(17, 5), at: TOWN },
  cover: {
    words: 'The town takes cover: carts in at the doors, craft down under their plates, the windows dark from the tower out', seconds: 8, rigid: true, fov: 60, fly: HIGH,
    set: () => attack(18.4, 0.3), eye: (u) => v(205, 330, 330).lerp(v(120, 300, 285), u), at: () => v(-10, 212, 60),
  },
  fight: {
    words: 'In the fight only the sirens\' lamps are left', seconds: 7, hud: 'comms', rigid: true, fov: 62, fly: HIGH,
    set: () => { attack(18.9, 34); until(() => fight.fliers.length >= 3 && down(), 200); from = down().ship.flight.position.clone(); },
    eye: () => v(from.x * 1.3 - from.z * 0.32, 345, from.z * 1.3 + from.x * 0.32), at: () => v(from.x * 0.45, 245, from.z * 0.45), // past it and to one side, the town behind
  },
  wave: {
    words: 'Their beams again: the next wave', seconds: 5, hud: 'comms', rigid: true, fov: 60, fly: HIGH,
    set: () => { attack(19.3, 40); until(() => fight.wave > 0 && !fight.breath, 200); }, eye: (u) => v(-250 + 40 * u, 360, 430), at: () => v(0, 225, 0),
  },
  won: {
    words: 'Won: the lights come back, then the traffic', seconds: 7, hud: 'comms', rigid: true, fov: 62, fly: HIGH,
    set: () => { attack(20, 30); wins(); }, eye: (u) => v(290 - 90 * u, 330 + 20 * u, 520), at: () => v(0, 262, 0),
  },
  feast: seen('Your next visit: it feasts, a little less after each sector', 8, { state: 'feastport', h: 22.5, eye: [250, 262, 330], to: [90, 300, 390], look: [0, 262, 0] }),
  hurt: seen('With much of it broken: fewer lights, smoke, and repair craft and carts at the worst', 7, { state: 'mending', h: 18.7, eye: [80, 268, 268], to: [10, 256, 282], look: [0, 218, 150], end: [-40, 222, 150], fov: 58 }),
};
