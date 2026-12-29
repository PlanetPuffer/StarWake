// Their cruiser over Cairn, seen from the ground (src/sim/cruiserabove.js): it comes up over the horizon, lights up, lets its marker down over a gun; one marker is shot down and the next shot lands; then the Vigil by night. For a change to how it looks, or
// what it does. The stills `bombard*` and `vigil*` are the design's own pictures again (docs/mockups/cairn-both), from the game.
import { attackBase, f, fight, hour, nose, park, point, steer, sw, v } from '../kit.js';

let was = null, foe = null;
/** The attack by `by` at `at` o'clock on a base with everything built, till its first shot is `due` s from landing: the mark of this seed is the rocket carrier outside the wall, the tower and the cruiser beyond it. Nothing but your own fire takes its marker. */
function begin({ by = 'hegemony', at = 12, due = 14 } = {}) {
  attackBase({ n: 8, how: 'full', by, kind: 'both', seed: 4265 });
  hour(at);
  for (let i = 0; fight.above.due > due; i++) {
    if (i > 24000) throw new Error('never came');
    away();
    sw.advance(1 / 30);
  }
  was = fight.guns.guns.find((g) => g.at === 'o2').ship.flight.position.clone();
}
/** Its marker as no gun of the base's can bring it down, or (`yours`) as it is. */
const guard = (yours = false) => { const m = fight.above.marker; if (m?.alive) m.dmg.hull = yours ? Math.min(m.dmg.hull, m.dmg.hullMax) : 1e7; };
const away = () => { park(v(0, 900, 1900)); fight.stands.tower.dmg.hull = fight.stands.tower.dmg.hullMax; const g = fight.guns.guns.find((o) => o.at === 'o2'); if (g && fight.above.due > 0.2) g.ship.dmg.hull = g.ship.dmg.hullMax; guard(); };
/** From the mark, the way the cruiser is behind you: `far` off, `aside`, `high`. */
const behind = (far, aside, high) => { const { x: a, z: b } = fight.above.place, d = Math.hypot(a - was.x, b - was.z), x = (a - was.x) / d, z = (b - was.z) / d; return v(was.x - x * far - z * aside, was.y + high, was.z - z * far + x * aside); };
/** `k` of the way from the mark to the cruiser, `high` up. */
const between = (k, high) => { const c = fight.above.place; return v(was.x + (c.x - was.x) * k, high, was.z + (c.z - was.z) * k); };
const strip = (by, at, words) => ({ words, seconds: 11, fov: 62, rigid: true, set: () => begin({ by, at, due: 9.5 }), fly: away, eye: () => behind(110, -60, 24), at: () => between(0.2, 350) });

export const SCENES = {
  bombardday: strip('hegemony', 11, 'The Bombard over Cairn'),
  bombardnight: strip('hegemony', 23, 'The Bombard by night'),
  vigilday: strip('compact', 11, 'The Vigil over Cairn'),
  vigilnight: strip('compact', 23, 'The Vigil by night'),

  // The film, in this order.
  comes: {
    words: 'Their cruiser comes up over the horizon', seconds: 9, hud: 'comms', fov: 58, rigid: true, set: () => begin({ at: 11, due: 31.8 }), fly: away,
    eye: () => (fight.above.here ? behind(110, -60, 24) : v(500, 250, -190)), at: (u) => (fight.above.here ? between(0.2, 300 + 60 * u) : v(-300, 300, 160)),
  },
  marks: {
    words: 'Its marker comes down over what it will hit', seconds: 7, hud: 'comms', fov: 74, rigid: true, set: () => begin({ at: 11, due: 14.2 }), fly: away, eye: (u) => behind(84 - 10 * u, -40 + 10 * u, 12 + 6 * u), at: (u) => v(was.x, was.y + 66 - 18 * u, was.z),
  },
  shoot: {
    words: 'Shoot the marker down, and that shot is lost', seconds: 7, seat: true,
    set: () => { begin({ at: 11, due: 9.5 }); foe = fight.above.marker; f.position.copy(behind(230, -50, 80)); point(foe.flight.position); f.velocity.copy(nose()).multiplyScalar(40); },
    fly: (u) => { f.throttle = 0.2; sw.input.fire = u > 0.15 && foe.alive; if (foe.alive) steer(foe.flight.position, 0.3); guard(u > 0.15); },
  },
  gathers: { words: 'Leave it, and its light gathers', seconds: 5, fov: 36, rigid: true, set: () => begin({ at: 11, due: 8 }), fly: away, eye: () => behind(110, -60, 40), at: () => fight.above.place },
  lands: { words: 'The shot breaks what is marked, and the tower takes an eighth', seconds: 6.5, hud: 'comms', fov: 66, rigid: true, set: () => begin({ at: 11, due: 3 }), fly: away, eye: () => behind(150, -46, 34), at: () => v(was.x, was.y + 50, was.z) },
  night: { words: 'The Vigil by night', seconds: 7, fov: 62, rigid: true, set: () => begin({ by: 'compact', at: 23, due: 12 }), fly: away, eye: () => behind(110, -60, 24), at: () => between(0.2, 350) },
  light: { words: 'Its light stands on its mark', seconds: 6.5, hud: 'comms', fov: 66, rigid: true, set: () => begin({ by: 'compact', at: 23, due: 3 }), fly: away, eye: () => behind(150, -46, 34), at: () => v(was.x, was.y + 60, was.z) },
};
