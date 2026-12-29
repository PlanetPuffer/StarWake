// The Hive-ark's own parts (src/sim/capitalparts.js ARK_PARTS): its page in the hangar, a part healed, two grown and seen to grow on the
// ship, close along everything it grew, and the ark in a fight with all of it.
import { seedFor } from '../../../src/gen/scene.js';
import { RANKS } from '../../../src/sim/ranks.js';
import { ARK_RANK } from '../../../src/sim/capitalstate.js';
import { engage, f, inShip, point, run, sector, sim, steer, sw, v } from '../kit.js';

const ALL = { sacs: 2, bladders: 1, gut: 2 };
const click = (s) => document.querySelector(s).click();
const once = {}; // what a scene has done
const at = (u, when, name, act) => { if (u >= when && once[name] !== sim) { once[name] = sim; act(); } };
/** A Captain of the Bloom, the ark improved to `levels`; the run goes on. */
function pilot(levels) {
  document.getElementById('dock').hidden = true;
  sw.run.over = false;
  inShip('wayfarer', { side: 'bloom' });
  sw.run.home = { broken: [], hit: [], lost: false, levels, own: ['veil'] };
}
/** The hangar's tab, the ark with `broken` parts and `levels`. */
function tab(broken, levels = {}, pick = null) {
  pilot({});
  sector();
  for (const k of Object.keys(once)) delete once[k];
  Object.assign(sw.progress, { credits: 26800, standing: { ...sw.progress.standing, bloom: { points: RANKS[ARK_RANK - 1].at } }, capitals: { bloom: { broken, levels, own: ['veil'] } } });
  sw.run.over = true;
  sw.showRunOver({ sector: 9, capital: { design: 'hiveark', broken: ['sacs'] } }, { still: true });
  click('.ro-capital button');
  if (pick) click(`.cap-part.${pick}`);
}
const cap = () => sim.home.cap;
/** `x, y, z` in the ark's own frame, the flank the star lights as starboard. */
const lit = () => (v(...sim.plan.star.pos).sub(cap().flight.position).dot(v(1, 0, 0).applyQuaternion(cap().flight.quaternion)) > 0 ? 1 : -1);
const by = (x, y, z) => v(x * lit(), y, z).applyQuaternion(cap().flight.quaternion).add(cap().flight.position);
/** A home sector beside the ark grown to `levels`, its attackers held off while `calm`, `on` seconds in. */
function home(levels, calm, on) {
  pilot(levels);
  sector(9, { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' }, sectorSeed: seedFor('belt', 4248), twist: null });
  if (calm) sim.phaseTimer = 1e9;
  document.body.dataset.mode = 'playing';
  for (const a of sim.asteroids) if (a.pos.distanceTo(cap().flight.position) < 1100) a.pos.y -= 9000; // none between the eye and the ship
  run(on);
}
const aside = () => { f.position.copy(by(-900, 300, 300)); f.velocity.set(0, 0, 0); };
/** The eye from `a` to `b`, looking from `p` to `q`, in the ark's frame. */
const along = (a, b, p, q) => {
  const on = (x, y) => (u) => by(...x.map((k, i) => k + (y[i] - k) * u * u * (3 - 2 * u)));
  return { eye: on(a, b), at: on(p, q) };
};
/** The enemies left, the nearest first. */
const foes = () => sim.enemies.filter((e) => e.alive && !e.friendly).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position));
/** You off the ark's lit bow, the enemies brought in between you and it, along its flank. */
function closeIn() {
  f.position.copy(by(700, 130, -620));
  point(by(60, 0, -40));
  foes().forEach((e, i) => { e.flight.position.copy(by(300 + 50 * (i % 2), 60 - 40 * (i % 3), -300 + 130 * i)); e.flight.velocity.set(0, 0, 0); });
}
/** You fly along the ark's flank and fire on whatever is before it. */
function hunt() {
  const on = by(210, 40, 60).sub(f.position).normalize(), foe = foes().find((e) => e.flight.position.clone().sub(f.position).normalize().dot(on) > 0.8);
  if (foe) return engage(foe);
  sw.input.fire = false;
  f.throttle = 0.3;
  steer(by(210, 40, 60), 0.05);
}
const page = { eye: () => f.position.clone().add(v(0, 5, 20)), at: () => f.position };

export const SCENES = {
  heal: { words: '', seconds: 8, set: () => tab(['sacs', 'gut']), fly: (u) => at(u, 0.3, 'heal', () => click('.cap-told .cap-buy')), ...page },
  grow: {
    words: '', seconds: 10, set: () => tab([]),
    fly: (u) => { at(u, 0.15, 'sacs', () => click('.cap-told .cap-buy')); at(u, 0.4, 'more', () => click('.cap-told .cap-buy')); at(u, 0.62, 'gut', () => click('.cap-part.gut')); at(u, 0.75, 'lights', () => click('.cap-told .cap-buy')); }, ...page,
  },
  plain: { words: 'The Hive-ark as it is', seconds: 3, set: () => { home({}, true, 6); aside(); }, fly: aside, ...along([560, 190, -620], [600, 190, -560], [0, -10, -40], [0, -10, -30]) },
  grown: { words: 'All of it grown', seconds: 4, set: () => { home(ALL, true, 6); aside(); }, fly: aside, ...along([600, 190, -560], [640, 180, -480], [0, -10, -30], [0, -10, -10]) },
  sacs: { words: 'Sacs: creatures ready sooner, and Regrow free', seconds: 5, set: () => { home(ALL, true, 6); aside(); }, fly: aside, ...along([330, -10, -190], [320, 50, 150], [120, -50, -110], [100, 0, 130]) },
  bladders: { words: 'Bladders: it joins every home defence in space', seconds: 4, set: () => { home(ALL, true, 6); aside(); }, fly: aside, ...along([330, 60, 260], [300, 130, 540], [110, -20, 310], [70, 20, 340]) },
  gut: { words: 'Gut: a fallen creature back sooner, repair and rearm for half', seconds: 5, set: () => { home(ALL, true, 6); aside(); }, fly: aside, ...along([170, 280, -40], [170, 30, -590], [0, 130, -190], [0, -30, -330]) },
  fight: {
    words: '', seconds: 10, seat: true, top: 150,
    set: () => { home(ALL, false, 0.2); for (let t = 0; t < 60 && foes().length < 5; t += 0.5) run(0.5); closeIn(); }, fly: hunt,
  },
};
