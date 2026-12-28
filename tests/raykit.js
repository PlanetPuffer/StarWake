// Shared helpers for the Devilfish's tests (not a test file itself): one of its attacks taken at you from any side, you doing nothing
// about it or taking its way out, and what of it landed.
import { Vector3 } from 'three';
import { LIKES, PACES, THEN, begin } from '../src/sim/devilfishmind.js';
import { RAY, SEEKERS, SPIT } from '../src/sim/devilfishattacks.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const FULL = 85; // your speed at full throttle
const UP = new Vector3(0, 1, 0);
/** The hull you have here: enough that nothing it does ends the test. */
export const DEEP = 1e6;
/** A Devilfish in open space, at `at` from you, its `stage` as asked, and you without a shield and never dying. */
export function ray({ seed = 5, at = new Vector3(0, 0, -500), stage = 1, options = {} } = {}) {
  const sim = arena({}, {}, seed, options);
  openSpace(sim);
  sim.invincible = false;
  const boss = landed(sim.spawnBoss(at.clone().add(sim.player.flight.position), 'devilfish'));
  boss.phase = stage;
  boss.ai.wrapped = true;
  boss.ai.seeks = boss.ai.spits = Infinity; // its missiles and its small guns are other tests'
  Object.assign(sim.player.dmg, { hull: DEEP, hullMax: DEEP, shield: 0, shieldMax: 0, shieldRegen: 0 });
  return { sim, boss };
}
/** The part of it on `joint`. */
export const partOf = (boss, joint) => boss.parts.find((p) => p.mount.joint === joint);
/** Those parts shot off it, as the world does it. */
export function without(boss, joints) {
  for (const j of joints) partOf(boss, j).alive = false;
}

/** The way up or down square to the way from it to you, or level across it. */
const square = (sim, boss, up) => {
  const to = sim.player.flight.position.clone().sub(boss.flight.position).normalize();
  return up ? new Vector3(0, up, 0).addScaledVector(to, -up * to.y).normalize() : to.cross(UP).normalize();
};

/** The way up or down out of an attack that takes its aim afresh for each volley: the other way after each, for it is laid on where you were going. */
const turnabout = (what) => (sim, boss, act) => square(sim, boss, act?.mode === 'do' && RAY[what].again.filter((at) => act.t > at).length % 2 ? -1 : 1);

/** The way out of each: `(sim, boss, act)` the way to fly, as long as its throttle, or null to fly on; asked from 0.3 s into its warning, or once its place is fixed. */
export const WAYS_OUT = {
  ripple: turnabout('ripple'),
  drill: (sim, boss, act) => { // to the middle of the turn as it comes to you, and on with it
    if (!act?.ghost) return null;
    const { aside, drift, speed } = RAY.drill, side = (act.across?.clone() ?? square(sim, boss, 0)).multiplyScalar(act.side), p = sim.player.flight.position;
    const came = (act.mode === 'do' ? act.t : 0) - boss.flight.position.distanceTo(p) / speed;
    const short = aside + drift * Math.max(0, came) - p.clone().sub(act.ghost.position).dot(side);
    return (short > 0 ? side.multiplyScalar(0.8) : side.multiplyScalar(0.05)).addScaledVector(act.ghost.velocity, 1 / FULL); // and on as they were: the middle goes on with them
  },
  horns: (sim, boss, act) => square(sim, boss, act?.missed % 2 ? 1 : -1), // the other way as it comes on again
  lance: (sim, boss, act) => (act?.mode === 'do' || act?.t > RAY.lance.fix ? square(sim, boss, 1) : null),
  whip: (sim, boss) => square(sim, boss, 1),
  cross: (sim, boss, act) => square(sim, boss, [1, 0, -1][act?.mode === 'do' ? RAY.cross.again.filter((at) => act.t > at).length : 0]), // over the first, aside of the one that stands, under the last
  breach: (sim, boss, act) => (act?.mode === 'do' ? act.lean.clone().multiplyScalar(act.lean.dot(sim.player.flight.velocity) < 0 ? -1 : 1) : null),
  noose: () => new Vector3(0, 1, 0),
  shears: (sim, boss) => square(sim, boss, 1),
  wrap: (sim, boss, act) => {
    if (act?.mode !== 'do') return null;
    const up = new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion);
    act.exit ??= up.dot(sim.player.flight.position.clone().sub(boss.flight.position)) < -60 ? -1 : 1; // over its back, or on out by its belly
    return up.multiplyScalar(act.exit);
  },
};

/**
 * `what` taken at you, till it is over and all it fired is gone. You hold your course at `throttle`, or with `out` take its way out;
 * `hands(boss)`: more of your controls; `watch` is shown each step. What came of it: `lost` hull, `hits` told, `warned` the seconds from its first warning to the first harm, `events` of it.
 */
export function attacked({ sim, boss }, what, { throttle = 0, out = false, extra = {}, watch = null, hands = null, seconds = 30, stage = boss.phase } = {}) {
  const { player } = sim, { ai } = boss, events = [];
  for (let k = 0; k < 90; k++) { // up to speed, and its draws come with its first step
    ai.rest = Infinity;
    ai.last = ['lance'];
    boss.phase = stage;
    sim.step(DT, controls(sim, { throttle }));
  }
  let was = player.dmg.hull;
  ai.last = ['lance', 'cross', 'whip', 'ripple', 'shears']; // nor does it do a short one on its way to this
  ai.rest = Infinity;
  let act = null;
  if (what === 'lance') { // it takes this one itself, of whoever is behind it
    const away = boss.flight.position.clone().sub(player.flight.position).normalize();
    for (let k = 0; k < 240 && !ai.act; k++) { // flying on away from you, its tail to you; and you flying steadily by then
      if (k < 100) {
        ai.last = ['lance'];
        boss.flight.position.copy(player.flight.position).addScaledVector(away, 330);
      } else ai.last = [];
      boss.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), away);
      boss.flight.velocity.copy(away).multiplyScalar(120);
      sim.step(DT, controls(sim, { throttle }));
    }
    if (!ai.act) return { lost: 0, hits: 0, warned: null, began: null, events, act };
    act = ai.act;
  } else act = begin(boss, what, player, stage);
  Object.assign(act, extra);
  let warnedAt = null, harmed = null, after = 0, last = player.dmg.hull, way = null;
  for (let t = 0; t < seconds && after < 4; t += DT) {
    const on = ai.act === act, telling = warnedAt !== null && t - warnedAt > 0.3 && !(on && act.missed && act.mode === 'tell' && act.t < 0.3);
    if (out && telling && (on || !way)) way = WAYS_OUT[what](sim, boss, on ? act : null) ?? way;
    if (ai.act !== act) Object.assign(ai, { quit: 0, rest: Infinity }); // (what comes next is another test's)
    sim.step(DT, controls(sim, { throttle: way ? Math.min(1, way.length()) : throttle, ...(way && { aimDir: way.clone().normalize() }), ...hands?.(boss) }));
    const told = sim.drainEvents();
    for (const ev of told) if (ev.type === 'ray') events.push({ ...ev, t });
    if (warnedAt === null && act.mode !== 'set') [warnedAt, was] = [t, last];
    if (warnedAt !== null && player.dmg.hull < last && harmed === null) harmed = t;
    last = player.dmg.hull;
    watch?.({ sim, boss, act, t });
    if (ai.act !== act && !ai.noose && !ai.caught) after += DT;
    if (ai.act !== act) ai.rest = Infinity;
  }
  const hits = events.filter((e) => e.what === 'hit').length, lost = was - player.dmg.hull;
  return { lost, hits, landed: BOLTS.has(what) ? lost > 0 : hits > 0, warned: harmed === null ? null : harmed - warnedAt, began: warnedAt, events, act };
}
/** For the tools: each `--with <what>.<figure>=<value>` of `args` put into its figures: an attack's of `RAY`, or of `seekers`, `spit`, `likes`, `then` or `paces`. */
export function withFigures(args) {
  const all = { ...RAY, seekers: SEEKERS, spit: SPIT, likes: LIKES, then: THEN, paces: PACES };
  args.forEach((a, i) => {
    if (args[i - 1] !== '--with') return;
    const [, what, figure, value] = a.match(/^(\w+)\.(\w+)=(.+)$/);
    if (all[what]?.[figure] === undefined) throw new Error(`no figure ${what}.${figure}`);
    all[what][figure] = JSON.parse(value);
  });
}
/** Those that are bolts: the rest tell of each hit themselves. */
const BOLTS = new Set(['ripple', 'drill', 'whip', 'cross']);
/** Where it comes from: ahead, behind, from either side, over and under. */
export const SIDES = [[0, 0, -500], [0, 0, 500], [480, 60, 0], [-480, -60, 0], [120, 260, -350], [-120, -260, 350]].map((p) => new Vector3(...p));
export { RAY };
