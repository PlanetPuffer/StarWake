// A pilot who answers the rogues' cruiser: flies on straight, or holds one steady turn, and does one thing 0.45 s after the
// first warning that lies still, the time a hand of average speed takes, till the attack is over. Ends in `.js`, so not a test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { sample } from './sample.js';
import { arena, controls, DT, openSpace } from './simkit.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { FRESH } from '../src/sim/roguecruiserback.js';
import { difficulty } from '../src/sim/run.js';
import { squadronSim } from './handskit.js';

/** Seconds from a warning to what an average hand does about it; seconds after an attack that what it threw still counts; the share of a whole ship that is no hit but a graze. */
const LATE = 0.45, LANDS = 2.5, GRAZE = 0.02;
const way = (q, aside, up) => forwardOf(q, new Vector3()).addScaledVector(rightOf(q, new Vector3()), aside).addScaledVector(upOf(q, new Vector3()), up).normalize();
/** What they do till then: `q` is how they lie. */
export const FLIES = {
  straight: () => ({ throttle: 1 }),
  turning: (q) => ({ throttle: 1, aimDir: way(q, 0.5, 0) }),
};
/** What they change to: `on` is how they lay as they began, `side` (1 right, -1 left) the other way than they turned, or if they flew straight the side the cruiser is not on. A break is made once and flown on along. */
const breaks = (x, y) => (q, on, side) => ({ throttle: 1, boost: true, aimDir: new Vector3(x * side, y, 0).applyQuaternion(on) });
export const ANSWERS = {
  'breaks aside, boosting': breaks(1, 0),
  'breaks up, boosting': breaks(0, 1),
  'turns back on round, boosting': (q, on, side) => ({ throttle: 1, boost: true, aimDir: way(q, side, 0) }),
};
/** Whether attack `a` has shown where it will strike: its lines lie still, or it has none that follow. */
const lies = (a) => a.begun && !a.lines?.some((l) => l.phase === 'follow') && (a.name !== 'lightning' || a.lines.length > 0);

/** What the sticks do, step by step: whoever `flies` so till 0.45 s after the first warning of an attack that lies still, then does as `does` says till a second after it is over (null: flies on). */
export function pilot(flies = 'straight', does = null) {
  let of = null, still, t, over, count, since, on, side;
  return (sim) => {
    const c = sim.waveCruiser, arms = c?.arms, going = arms?.now ?? [], { quaternion: q, position } = sim.player.flight;
    if (sim !== of) { of = sim; still = new Map(); t = 0; over = 0; count = 0; since = null; on = null; }
    t += DT;
    if (going.length && arms.count !== count) { count = arms.count; since = null; }
    for (const a of going) if (!still.has(a) && lies(a)) still.set(a, t);
    over = going.length ? 0 : over + DT;
    if (over > 1) since = null;
    if (since === null && going.some((a) => t - still.get(a) >= LATE - 1e-9)) {
      since = t; on = q.clone();
      side = flies === 'straight' && rightOf(q, new Vector3()).dot(c.flight.position.clone().sub(position)) < 0 ? 1 : -1;
    }
    return since === null || !does ? FLIES[flies](q) : ANSWERS[does](q, on, side);
  };
}

/** Part `name` of it shot off, open as it is, from right by it: and from nearer if what was shot off before drifts into the way. Then from the start again: as it opens, a gun still comes out of its hull. A derelict it glides through is out of the way meanwhile. */
export function knock(sim, c, name) {
  const p = c.parts.find((q) => q.of === name);
  const first = p.plate.kind === 'fin' ? 60 : 16;
  const wrecks = sim.hulks.filter((h) => h.alive);
  let far = first;
  const fire = () => {
    const at = p.flight.position, nose = new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion), out = at.clone().sub(c.flight.position).projectOnPlane(nose).normalize();
    sim.projectiles.spawn({ pos: at.clone().addScaledVector(out, far), vel: out.multiplyScalar(-400).add(c.flight.velocity), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  };
  const flies = () => { let on = false; sim.projectiles.forEachActive((s) => { on ||= s.owner === 'player' && s.damage === 1e6; }); return on; };
  for (const h of wrecks) h.alive = false;
  for (let i = 0; i < 240 && p.alive; i++) {
    if (!flies()) { fire(); far = far > 1 ? far / 2 : first; }
    sim.step(DT, controls(sim));
  }
  for (const h of wrecks) h.alive = true;
  assert.ok(!p.alive && c.alive, name);
}

/**
 * One fight of 170 s: every attack on a pilot who `flies` so and answers with `does` (null: with nothing), with `left` of
 * its hull and its parts `lost` shot off as it first opens, each as [its parts' names, what share of a whole ship it took]. `opens`: as it is met
 * first, in its first stage.
 */
export function answered({ flies, does = null, left, opens = false, seed, sector = 11, level = null, lost = [] }) {
  const all = [], ship = level && squadronSim({ level, wing: 0 }).ship, sim = openSpace(arena({}, {}, seed, { ...(ship && { ship }) })), c = sim.callRogueCruiser(sector, opens ? { back: FRESH } : {}), { dmg } = sim.player, whole = dmg.hullMax + dmg.shieldMax, sticks = pilot(flies, does);
  const off = [...lost];
  let now = null, over = 0;
  sim.invincible = false;
  sim.difficulty = difficulty(sector); // (empty space is no sector, and would hurt them by none's)
  for (let t = 0; t < 170; t += DT) {
    c.dmg.hull = left * c.dmg.hullMax;
    c.arms.fought = 0; // (held in the stage of its hull)
    for (const p of c.parts) p.dmg.hull = p.dmg.hullMax;
    if (c.fly.state === 'glide') for (const name of off.splice(0)) { c.dmg.hull = c.dmg.hullMax; knock(sim, c, name); }
    dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
    sim.step(DT, controls(sim, sticks(sim)));
    sim.drainEvents();
    over = c.arms?.now.length ? 0 : over + DT;
    if (c.arms?.now.length && c.arms.count !== now?.count) all.push(now = { count: c.arms.count, key: c.arms.last, yours: c.arms.yours, took: 0 });
    if (now && over < LANDS) now.took += Math.max(0, whole - dmg.hull - dmg.shield) / whole;
  }
  return all.filter((k) => k.yours).map((k) => [k.key, +k.took.toFixed(4)]);
}
/** What share of `tries` it came through clean. */
export const clean = (tries) => tries.filter(([, took]) => took <= GRAZE).length / tries.length;

export const ASIDE = 'breaks aside, boosting', UP = 'breaks up, boosting', ROUND = 'turns back on round, boosting', BOTH = [ASIDE, UP];
/** Battles each way of flying is flown for an answer: with a dozen, an attack that is got clear of five times in six still fell under nine in twelve one time in fourteen. */
const ASKED = 48;
/**
 * Asks it of a file's attacks: `answers` has two answers or more for each, done after the first warning that lies still by
 * who flew straight on or held a turn, and each clears it nine times in twelve; and whoever does nothing, over `few`
 * battles, is hit. `how` is what `answered` takes, `all` every answer named. `apart` names an attack and an answer whose two
 * ways of flying are counted by themselves as well, each to its own share: `{ [key]: { [does]: { [flies]: share } } }`.
 * Returns what it did to whoever did nothing.
 */
export function asks(name, answers, how, few, all, apart = {}) {
  const flown = (what, does, n) => {
    const keys = Object.keys(FLIES).flatMap((flies) => Array.from({ length: n }, (_, i) => ({ flies, seed: i + 1 })));
    const runs = sample(`${name}, ${what}`, keys, (key) => answered({ ...key, ...how, does }));
    return (by) => runs().filter((_, i) => !by || keys[i].flies === by).flat();
  };
  const none = flown('nothing', null, few), by = Object.fromEntries(all.map((does) => [does, flown(does, does, ASKED)]));
  for (const [key, named] of Object.entries(answers)) test(`${key}, ${name}: whoever changes how they fly as the warning shows is clear of it nine times in twelve, each of ${named.length} ways`, () => {
    assert.ok(named.length >= 2 && named.every((a) => a in ANSWERS));
    const got = named.map((does) => by[does]().filter(([k]) => k === key)), says = named.map((does, i) => `${does}: ${Math.round(clean(got[i]) * got[i].length)} of ${got[i].length}`).join('; ');
    assert.ok(got.every((tries) => tries.length >= ASKED && clean(tries) >= 9 / 12), says);
  });
  for (const [key, ways] of Object.entries(apart)) for (const [does, shares] of Object.entries(ways)) for (const [flies, share] of Object.entries(shares)) {
    test(`${key}, ${name}, ${does}: clear of it ${share * 100} times in 100 from flying ${flies}`, () => {
      const tries = by[does](flies).filter(([k]) => k === key);
      assert.ok(tries.length >= ASKED / 2 && clean(tries) >= share, `${Math.round(clean(tries) * tries.length)} of ${tries.length}`);
    });
  }
  test(`${name}, they hit whoever holds one turn as they do whoever flies straight on: two times in three at least`, () => {
    const tries = none();
    assert.ok(tries.length >= 60 && clean(tries) <= 1 / 3, `${clean(tries)} of ${tries.length} clean`);
  });
  return none;
}
