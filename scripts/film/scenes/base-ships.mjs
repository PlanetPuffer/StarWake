// The base's own ships in an attack on it (src/sim/baseships.js): standing on the pads, rolling off the strip as the attack begins, in the fight,
// one hurt that comes home to be mended, and what is left of them over the town when it is won. For a change to how they stand, fly or come home.
import { LEVEL, STRIP } from '../../../src/gen/baseplan.js';
import { attackBase, fight, park, sim, tough, until, v } from '../kit.js';

let one, foe;
const at = (w) => w.flight.position;
const up = () => fight.ships.ships.filter((w) => w.alive && !w.taxi && !w.dock);
/** Everything built, attacked by `by`, `t` seconds in; you out of the way and your guns still. */
const begins = (t = 0, by = 'hegemony') => { attackBase({ by, how: 'full' }); park(); const from = sim.time; until(() => sim.time - from >= t); };
const away = () => park(v(-200, 760, 700));
/** Behind and over ship `w`, `far` off, and a little to the side of its way. */
const behind = (w, far, high, off = 0) => { const n = v(0, 0, -1).applyQuaternion(w.flight.quaternion).setY(0).normalize(); return at(w).clone().addScaledVector(n, -far).add(v(-n.z * off, high, n.x * off)); };
/** Ship `w` in the picture, off its middle toward `to`. */
const toward = (w, to) => at(w).clone().add(to ? to.clone().sub(at(w)).setLength(5) : v(0, 0, 0));
/** The one of them in the thick of it: nearest its foe. */
const inFight = (kind = () => true) => up().filter((w) => w.mind.foe && kind(w.mind.foe)).sort((a, b) => at(a).distanceTo(at(a.mind.foe)) - at(b).distanceTo(at(b.mind.foe)))[0];

/** One of them is badly hurt; it is on its last leg home. */
const comesHome = () => { begins(24); one = up()[0]; one.dmg.hull = 0.2 * one.dmg.hullMax; until(() => one.dock?.leg > 2 || one.dock === null && one.taxi, 90); };

export const SCENES = {
  stand: {
    words: 'The ships you bought stand by the strip', seconds: 6, fov: 42, set: () => begins(), fly: away,
    eye: (u) => v(21 - 8 * u, LEVEL + 2, 349 - 4 * u), at: () => v(-6, LEVEL - 19, 318),
  },
  roll: {
    words: 'An attack: they roll, one after another', seconds: 8, hud: 'comms', fov: 42, set: () => { begins(0.4); one = fight.ships.ships[0]; }, fly: away, rigid: true,
    eye: () => v(at(one).x + 14, at(one).y + 13, at(one).z + 21), at: () => at(one).clone(),
  },
  rises: {
    words: 'Eight are up at a time. The rest wait their turn', seconds: 8, fov: 50, set: () => { begins(8); one = fight.ships.ships.at(-1); }, fly: away, rigid: true,
    eye: () => behind(one, 17, 6, 5), at: () => at(one).clone(),
  },
  fight: {
    words: 'They go for what flies', seconds: 9, fov: 50, set: () => { begins(24); until(() => (one = inFight((e) => !e.ofLanding)) && at(one).distanceTo(at(one.mind.foe)) < 160, 80); tough(one, 40); }, fly: away, rigid: true,
    eye: () => behind(one, 15, 4, 5), at: () => toward(one, one.mind.foe && at(one.mind.foe)),
  },
  drop: {
    words: 'And for the dropships', seconds: 7, fov: 50, set: () => { begins(24); until(() => (one = inFight((e) => e.ofLanding)) && at(one).distanceTo(at(one.mind.foe)) < 260, 120); foe = one.mind.foe; tough(one, 40); }, fly: away, rigid: true,
    eye: () => behind(one, 19, 7, -6), at: () => toward(one, at(foe)),
  },
  home: {
    words: 'One badly hurt lands on the strip', seconds: 11, fov: 42, rigid: true, fly: away, set: comesHome,
    eye: () => v(at(one).x + 20, at(one).y + 8, at(one).z + 22), at: () => at(one).clone(),
  },
  mends: {
    words: 'And is mended where it stands', seconds: 5, fov: 42, set: () => { comesHome(); until(() => !one.alive, 60); }, fly: away,
    eye: (u) => v(at(one).x + 13 - 5 * u, at(one).y + 5, at(one).z + 11), at: () => at(one).clone(),
  },
  won: {
    words: 'Held. They circle the town', seconds: 6, fov: 60, hud: 'comms', fly: away, rigid: true,
    set: () => {
      begins(40);
      until(() => { for (const e of sim.enemies) if (!e.friendly) e.alive = false; return fight.over === 'won'; }, 400);
      until(() => up().length >= 5, 60);
      [one] = up().sort((a, b) => a.beat - b.beat);
    },
    eye: () => behind(one, 17, 5, 7), at: () => toward(one, v(0, LEVEL + 90, 0)),
  },
};
