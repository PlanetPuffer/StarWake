// Cairn's own ships on their wheels (src/gen/baseberths.js): an attack begins, and those on the pads roll out one after another, down to the strip
// and off its end, as the ones in the Hangar's halls do; then two that are hurt come home, brake, turn off the strip and roll back to their places.
// For a change to where they stand, their ways or the paving.
import { ON_PADS } from '../../../src/gen/baseberths.js';
import { HALLS, LEVEL } from '../../../src/gen/baseplan.js';
import { attackBase, fight, park, sim, until, v } from '../kit.js';

let one;
const at = (w) => w.flight.position, away = () => park(v(-200, 760, 700));
/** Everything built, attacked, `t` seconds in; you out of the way. */
const begins = (t = 0) => { attackBase({ by: 'hegemony', how: 'full' }); park(); const from = sim.time; until(() => sim.time - from >= t); };
/** The `n`th of them on its way out, by its place. */
const goes = (n) => until(() => (one = fight.ships.ships.find((w) => w.beat === n && w.taxi)), 200);
/** The first to set out from the halls: those on the pads are out of the fight. */
const fromHalls = () => { begins(); until(() => fight.ships.ships.filter((w) => w.alive).length >= ON_PADS, 60); for (const w of [...fight.ships.ships]) if (!w.taxi) { w.dmg.hull = 0; w.alive = false; } goes(ON_PADS); };
/** Ship `n` is badly hurt and on its way in, `far` along the strip. */
const comesHome = (from, far) => {
  begins(16);
  if (from >= ON_PADS) { for (const w of [...fight.ships.ships]) { w.dmg.hull = 0; w.alive = false; } }
  until(() => (one = fight.ships.ships.find((w) => w.alive && !w.taxi && w.beat >= from)), 120);
  for (const w of fight.ships.ships) w.dmg.hull = w === one ? 0.2 * w.dmg.hullMax : w.dmg.hullMax;
  until(() => { for (const w of fight.ships.ships) if (w !== one && w.alive) w.dmg.hull = w.dmg.hullMax; return one.taxi && at(one).x > far; }, 200);
};
const mix = (a, b, u) => a.map((p, i) => p + (b[i] - p) * u);

export const SCENES = {
  tower: {
    words: 'An attack, from the tower: they roll out, one after another', seconds: 9.5, hud: 'comms', fov: 21, set: () => begins(), fly: away,
    eye: (u) => v(...mix([-70, LEVEL + 118, 118], [40, LEVEL + 106, 130], u)), at: (u) => v(-96 + 70 * u, LEVEL - 9, 290),
  },
  wheels: {
    words: 'On the ground the whole way', seconds: 7.5, fov: 40, rigid: true, set: () => { begins(0.1); one = fight.ships.ships[0]; }, fly: away,
    eye: () => v(at(one).x + 11, at(one).y + 5, at(one).z + 13), at: () => at(one).clone().add(v(2, 0, -1)),
  },
  end: {
    words: 'Down the strip and off its end', seconds: 5.5, fov: 46, rigid: true, set: () => { begins(5.6); one = fight.ships.ships[0]; }, fly: away,
    eye: () => v(at(one).x - 19, at(one).y + 5, at(one).z + 8), at: () => at(one).clone().add(v(6, 0, 0)),
  },
  halls: {
    words: 'Those of the Hangar stand in its halls, under the wall', seconds: 7.5, fov: 46, rigid: true, set: fromHalls, fly: away,
    eye: () => v(at(one).x + 17, LEVEL - 3, Math.max(at(one).z + 14, 272)), at: () => at(one).clone().add(v(1, 0.5, 0)),
  },
  home: {
    words: 'One badly hurt comes home, and rolls back to its place', seconds: 9.5, fov: 42, rigid: true, set: () => comesHome(0, -190), fly: away,
    eye: () => v(at(one).x - 17, Math.max(at(one).y, LEVEL - 6) + 7, at(one).z + 13), at: () => at(one).clone(),
  },
  gate: {
    words: 'One of the halls goes in at their gate', seconds: 6, fov: 48, rigid: true, set: () => comesHome(ON_PADS, -200), fly: away,
    eye: () => v(HALLS.lane + 26, LEVEL - 2, 290), at: () => (at(one).z < HALLS.mouth - 2 ? v(HALLS.lane + 6, LEVEL - 7, HALLS.mouth) : at(one).clone()),
  },
};
