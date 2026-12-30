// Who comes with the dropships in the attack on your base on the ground (src/sim/baseroster.js): a dropship coming down with its escort, the escort turning on you,
// other kinds at their work over the town, and your ships among them. For a change to who comes.
import { attackBase, engage, eye, f, fight, follow, from, hour, nose, park, past, point, round, sim, steer, tough, until, v } from '../kit.js';

let ship, lead, foe, mate;
const escorts = () => fight.fliers.filter((e) => e.alive && e.escorting);
const flier = (role, fits = () => true) => fight.fliers.find((e) => e.alive && e.role === role && !e.escorting && fits(e)) ?? null;
const town = () => v(0, 235, 0);
const flat = (p) => Math.hypot(p.x, p.z);
/** The attack of the first seed with an escort led by one of `leads` as `wave`'s, a dropship still high. */
function escorted(leads, how = {}) {
  let error = null;
  for (let seed = how.first ?? 4242; seed < (how.first ?? 4242) + 40; seed++) {
    attackBase({ size: 'siege', by: 'hegemony', ...how, seed });
    hour(12);
    try {
      until(() => escorts().some((e) => e.escorting.flight.position.y < 410 && leads.includes(escorts().find((o) => o.escorting === e.escorting).role)), how.most ?? 120);
    } catch (e) { error = e; continue; }
    ship = escorts()[0].escorting;
    lead = escorts()[0];
    return;
  }
  throw error;
}
/** The attack on until a flier of `role` fits. */
function wait(role, fits, how = {}) {
  let error = null;
  for (let seed = 4242; seed < 4262; seed++) {
    attackBase({ size: 'siege', by: 'hegemony', ...how, seed });
    hour(12);
    try { until(() => flier(role, fits), 240); } catch (e) { error = e; continue; }
    foe = flier(role, fits);
    tough(foe, 8);
    return;
  }
  throw error;
}
/** From the outer side of `e`, the town behind it. */
const watch = (e, far, up, turn) => round(e.flight.position, far, up, turn);

export const SCENES = {
  come: {
    words: 'Their dropships come down with an escort', seconds: 9, cut: true,
    set: () => { escorted(['gunboat', 'frigate']); },
    eye: (u) => round(ship.flight.position, 118 - 26 * u, 30 - 8 * u, 0.75 - 0.3 * u),
    at: () => ship.flight.position.clone().lerp(town(), 0.04),
  },
  turns: {
    words: 'Go for the dropship, and the escort turns on you', seconds: 10,
    set: () => { escorted(['strafer', 'gunboat', 'frigate']); tough(ship, 6); for (const e of escorts()) tough(e, 5); from(ship.flight.position, 540, 45, 60); eye.copy(f.position).add(v(0, 14, 40)); },
    fly: () => { engage(ship); if (f.position.distanceTo(ship.flight.position) < 190) f.throttle = 0.1; },
    eye: () => follow(22, 9), at: () => f.position.clone().addScaledVector(nose(), 90),
  },
  gunboat: {
    words: 'A Gunboat goes for your guns', seconds: 7, cut: true,
    set: () => { wait('gunboat', (e) => e.raid && flat(e.flight.position) < 320 && e.flight.position.y < 360); },
    fly: () => park(),
    eye: (u) => watch(foe, 62 - 8 * u, 26, 0.55 - 0.3 * u), at: () => foe.flight.position.clone().lerp(town(), 0.06),
  },
  frigate: {
    words: 'A Missile frigate shells the base from off', seconds: 7, cut: true,
    set: () => { wait('frigate', (e) => e.raid && flat(e.flight.position) < 380); },
    fly: () => park(),
    eye: (u) => past(foe.flight.position, town(), 56 - 8 * u, 22, 26), at: () => foe.flight.position.clone().lerp(town(), 0.14),
  },
  other: {
    words: 'Another wave, another escort: an Aegis', seconds: 8, cut: true,
    set: () => { escorted(['aegis']); },
    eye: (u) => round(ship.flight.position, 112 - 24 * u, 26, -0.7 + 0.3 * u),
    at: () => ship.flight.position.clone().lerp(town(), 0.04),
  },
  sniper: {
    words: 'Snipers and Buzzsaws come for you', seconds: 8,
    set: () => { wait('buzzsaw', (e) => flat(e.flight.position) < 700); from(foe.flight.position, 190, 40, 30); eye.copy(f.position).add(v(0, 12, 36)); },
    fly: () => engage(foe),
    eye: () => follow(17, 6), at: () => f.position.clone().lerp(foe.flight.position, 0.7),
  },
  ours: {
    words: 'Your ships fight them over Cairn', seconds: 8, cut: true,
    set: () => {
      const near = () => sim.wing.find((w) => w.ofBase && w.alive && !w.dock && !w.taxi && w.mind.foe?.alive && w.mind.foe.flight.position.distanceTo(w.flight.position) < 90 && flat(w.flight.position) < 500);
      attackBase({ size: 'siege', by: 'hegemony' }); hour(12); until(near, 240);
      mate = near(); foe = mate.mind.foe;
      tough(foe, 8); tough(mate, 8);
    },
    fly: () => park(),
    eye: (u) => past(mate.flight.position, foe.flight.position, 36 - 6 * u, 14, 14), at: () => mate.flight.position.clone().lerp(foe.flight.position, 0.45),
  },
};
