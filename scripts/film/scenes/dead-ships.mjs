// The dead warships of a wreck field and the six kinds of dead satellite, flown by: for a change to how they are drawn
// (src/gen/shipkit/deadwarships.js, deadsatellites.js) or come apart (src/render/satellites.js).
import { f, inShip, nose, point, ride, run, sector, sim, sw, tail, v } from '../kit.js';

const FIELD = 335;
function field(changes = {}) {
  inShip('wayfarer', { primary: 'pulse', side: 'compact' });
  sector(6, { sectorSeed: FIELD, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, ...changes });
  run(1);
  clear();
}
const clear = () => { for (const e of sim.enemies) if (!e.mount) e.alive = false; };
const V = (p) => v(...p);
/** The first dead warship of `navy`, in two or not, `{ mid, way, side, up, radius, sun }` (`sun`: 1 if its `side` is the lit one, else -1): the middle of its first piece, which way that lies, and across it. */
function hulk(navy, broken = false) {
  const i = sim.derelictHulks.findIndex((d, n) => d.side === navy && (sim.plan.wrecks[n].pieces.length > 1) === broken), { pieces } = sim.plan.wrecks[i], [p, q] = pieces, way = V(p.axis), mid = V(p.centers[0]).lerp(V(p.centers.at(-1)), 0.5);
  const side = v(0, 1, 0).cross(way).normalize();
  return { i, mid, sun: Math.sign(side.dot(V(sim.plan.star.pos).sub(mid))), way, side, up: way.clone().cross(side), radius: p.radius, gap: q && V(p.centers.at(-1)).lerp(V(q.centers[0]), 0.5) };
}
const by = (h, along, off, up, from = h.mid) => from.clone().addScaledVector(h.way, along * h.radius).addScaledVector(h.side, off * h.radius).addScaledVector(h.up, up * h.radius);
let h, rock;
/** From `rock` toward the star, and a little up. */
const sunny = () => V(sim.plan.star.pos).sub(rock.pos).normalize().add(v(0, 0.35, 0)).normalize();
/** Along dead warship `h`, from `a` to `b` ([along, off, up] in its radii), in `seconds`. */
const past = (a, b, seconds) => (t) => by(h, ...a.map((x, i) => x + (b[i] - x) * (t / seconds)));
const kinds = { comsat: 'A relay, one wing snapped', dish: 'A great dish', telescope: 'A telescope', sentry: "A navy's gun satellite, dark for good", station: 'A little station', depot: 'A fuel depot' };
/** Dead satellite `kind`, turned round from `off` of its radii. */
const satellite = (kind, words) => ({
  words, seconds: 2.6, rigid: true, fov: 46, set: () => { field(); rock = sim.asteroids.filter((a) => a.satellite === kind).sort((a, b) => b.radius - a.radius)[0]; f.position.set(0, 0, 0); }, fly: clear,
  eye: (u) => { const lit = v(...sim.plan.star.pos).sub(rock.pos).normalize(), a = lit.clone().cross(v(0, 1, 0)).normalize(); return rock.pos.clone().addScaledVector(lit.multiplyScalar(0.75).addScaledVector(a, 0.75 - 0.5 * u).add(v(0, 0.3, 0)).normalize(), rock.radius * 2.9); },
  at: () => rock.pos.clone(),
});
export const SCENES = {
  field: { words: 'The dead of an old fight: a ship of either navy, torn open', seconds: 7, set: () => { field(); h = hulk('hegemony'); }, fly: (u) => { clear(); ride(past([-13, 2.6 * h.sun, 1.6], [3, 1.8 * h.sun, 0.6], 7), u * 7); }, eye: () => tail(26, 7), at: () => f.position.clone().addScaledVector(h.way, 60).lerp(h.mid, 0.25) },
  wound: { words: 'Its decks and ribs show', seconds: 6, rigid: true, fov: 50, set: () => { field(); h = hulk('hegemony'); f.position.set(0, 0, 0); }, fly: clear, eye: (u) => by(h, -2.5 + 4 * u, 2.6 * h.sun, 1.3), at: (u) => by(h, -1 + 2.4 * u, 0, 0.1) },
  gap: { words: 'Some are broken in two, and you can fly between', seconds: 7, set: () => { field(); h = hulk('compact', true); }, fly: (u) => { clear(); ride((t) => by(h, 0, 9 - t * 1.4, 2.2 - t * 0.35, h.gap), u * 7); }, eye: () => tail(24, 6), at: () => f.position.clone().addScaledVector(nose(), 60) },
  stripped: { words: 'What a Reaver leaves of one', seconds: 5, rigid: true, fov: 52, set: () => { field(); h = hulk('hegemony'); sim.derelictHulks[h.i].stripped = true; run(25); clear(); f.position.set(0, 0, 0); }, fly: clear, eye: (u) => by(h, -4.5 + 4 * u, 3.4 * h.sun, 1.9), at: () => by(h, 0, 0, 0) },
  ...Object.fromEntries(Object.entries(kinds).map(([kind, words]) => [kind, satellite(kind, words)])),
  open: {
    words: 'Shot open, each comes apart as what it was', seconds: 7, set: () => { field(); [rock] = sim.asteroids.filter((a) => a.satellite === 'station').sort((a, b) => b.radius - a.radius); f.position.copy(rock.pos).addScaledVector(sunny(), 85); point(rock.pos); },
    fly: (u) => { clear(); f.throttle = 0; point(rock.pos); sw.input.fire = u > 0.12 && rock.alive; }, eye: () => tail(20, 6), at: () => rock.pos.clone(),
  },
  amber: {
    words: 'One with an amber light still holds a recording', seconds: 5, set: () => { field({ voyage: { heard: 4, done: 1, rank: 4, opened: 0, openedIn: 0, waiting: [] } }); rock = sim.voyage?.amber; if (!rock) throw new Error('no recording here'); f.position.copy(rock.pos).addScaledVector(sunny(), 150); point(rock.pos); },
    fly: () => { clear(); f.throttle = 0.35; point(rock.pos); }, eye: () => tail(20, 6), at: () => rock.pos.clone(),
  },
};
