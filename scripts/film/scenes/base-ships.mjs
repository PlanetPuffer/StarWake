// The base's own ships in an attack on it (src/sim/baseships.js): standing on the pads, rolling off the strip as the attack begins, in the fight,
// one hurt that comes home to be mended, and what is left of them over the town when it is won. For a change to how they stand, fly or come home.
import { LEVEL, STRIP } from '../../../src/gen/baseplan.js';
import { attackBase, f, fight, park, point, sim, until, v } from '../kit.js';

let one, foe;
const at = (w) => w.flight.position;
const up = () => fight.ships.ships.filter((w) => w.alive && !w.led && !w.dock);
/** Everything built, attacked by `by`, `t` seconds in; you out of the way and your guns still. */
const begins = (t = 0, by = 'hegemony') => { attackBase({ by, how: 'full' }); park(); const from = sim.time; until(() => sim.time - from >= t); };
const away = () => park(v(-200, 760, 700));
/** Behind and over ship `w`, `far` off, and a little to the side of its way. */
const behind = (w, far, high, off = 0) => { const n = v(0, 0, -1).applyQuaternion(w.flight.quaternion).setY(0).normalize(); return at(w).clone().addScaledVector(n, -far).add(v(-n.z * off, high, n.x * off)); };
/** The one of them in the thick of it: nearest its foe. */
const inFight = (kind = () => true) => up().filter((w) => w.mind.foe && kind(w.mind.foe)).sort((a, b) => at(a).distanceTo(at(a.mind.foe)) - at(b).distanceTo(at(b.mind.foe)))[0];

/** One of them is badly hurt; it is on its last leg home. */
const comesHome = () => { begins(24); one = up()[0]; one.dmg.hull = 0.2 * one.dmg.hullMax; until(() => one.dock?.leg > 2 || one.dock === null && one.led, 90); };

export const SCENES = {
  stand: {
    words: 'The ships you bought stand by the strip', seconds: 6, fov: 42, set: () => begins(), fly: away,
    eye: (u) => v(21 - 8 * u, LEVEL + 2, 349 - 4 * u), at: () => v(-6, LEVEL - 19, 318),
  },
  roll: {
    words: 'An attack: they roll, one after another', seconds: 10, hud: 'comms', fov: 42, set: () => { begins(0.4); one = fight.ships.ships[0]; }, fly: away, rigid: true,
    eye: () => v(at(one).x + 17, at(one).y + 9, at(one).z + 24), at: () => at(one).clone(),
  },
  rises: {
    words: 'Eight are up at a time. The rest wait their turn', seconds: 8, fov: 50, set: () => { begins(8); one = fight.ships.ships.at(-1); }, fly: away, rigid: true,
    eye: () => behind(one, 17, 6, 5), at: () => at(one).clone(),
  },
  fight: {
    words: 'They go for what flies', seconds: 9, fov: 50, set: () => { begins(24); until(() => (one = inFight((e) => !e.ofLanding)) && at(one).distanceTo(at(one.mind.foe)) < 220, 80); }, fly: away, rigid: true,
    eye: () => behind(one, 18, 5, 4), at: () => (one.mind.foe ? at(one).clone().lerp(at(one.mind.foe), 0.2) : at(one).clone()),
  },
  drop: {
    words: 'And for the dropships', seconds: 8, fov: 50, set: () => { begins(24); until(() => (one = inFight((e) => e.ofLanding)) && at(one).distanceTo(at(one.mind.foe)) < 260, 120); foe = one.mind.foe; }, fly: away, rigid: true,
    eye: () => behind(one, 19, 7, -6), at: () => at(one).clone().lerp(at(foe), 0.2),
  },
  home: {
    words: 'One badly hurt lands on the strip', seconds: 11, fov: 42, rigid: true, fly: away, set: comesHome,
    eye: () => v(at(one).x + 20, at(one).y + 8, at(one).z + 22), at: () => at(one).clone(),
  },
  mends: {
    words: 'And is mended where it stands', seconds: 5, fov: 42, set: () => { comesHome(); until(() => !one.alive, 60); }, fly: away,
    eye: (u) => v(at(one).x + 22 - 8 * u, at(one).y + 8, at(one).z + 20), at: () => at(one).clone(),
  },
};
