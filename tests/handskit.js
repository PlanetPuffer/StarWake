// Scripted hands (the squadron duel design, §1 and §8; not a test file itself): pilots as a person might fly, for what
// the difficulty curve cannot see, its pilot landing every shot: how much of a squadron sector's killing the wing does,
// and how long it takes. Two shoot: an **average** pilot in level 3 gear and a **good** one in level 5, whose aim lags
// and wanders about the lead point, as a hand on a mouse does. Two do not fight: one **idle**, and one who fires at
// **nothing** (turned to the emptiest sky, the trigger let go while anything is near the nose). They are guesses at
// human hands: read the comparisons, not the seconds. Their hull is refilled, so every flight runs its length.
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROGUE_SPACE, seedFor } from '../src/gen/scene.js';
import { BROOD_KINDS, STAGE_FOOD, TEMPERAMENTS, starterBrood } from '../src/sim/brood.js';
import { newWar } from '../src/sim/campaign.js';
import { SHELL_RANGE, leadTarget, targetable } from '../src/sim/ai.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TIER_XP } from '../src/sim/pilots.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { rankPerks } from '../src/sim/ranks.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { squadronFor } from '../src/sim/squadron.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createGreatGuide, hidden } from '../src/sim/greatguide.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { DT, controls } from './simkit.js';

const DEG = Math.PI / 180;
/**
 * The hands that shoot: `level` their gear's, `wander` how far their aim strays off the lead point (degrees, a slow
 * wave), `lag` how long it trails it (seconds; set so that before this wing waited for anyone they did the §1 table's
 * share of the killing beside campaign 8's first four, about 28 and 41%), and the trigger, held with the nose within `cone` degrees of the lead
 * (they shoot while they are off it, as people do) and inside `reach`.
 */
export const HANDS = Object.freeze({
  average: Object.freeze({ level: 3, wander: 1.2, lag: 0.1, cone: 14, reach: 600 }),
  good: Object.freeze({ level: 5, wander: 0.5, lag: 0.06, cone: 12, reach: 600 }),
});
const PASS_NEAR = 70, PASS_TIME = 1.4; // they fly on past a foe this close, for this long
const KEEP = 0.4;                      // and keep the foe they are on unless another is this much nearer
// What a hand that runs a sector's last ones down (`hunts`) does besides:
const TURN = 4;                        // a degree off their nose counts as this many units further: they take what they can get it on
const CLOSING = 30;                    // they fly on past only a foe they are closing on faster than this, so one keeping station is shot
const CIRCLED = 4;                     // seconds of turning after a near foe without getting round on it before they break off
const ROUND_AT = 250;                  // how far before a shut shell's mouth they make for, so it sees them and opens
/** How fast flight `f` and ship `foe` are closing (units a second; less than 0 as they part). */
const closing = (f, foe) => _closing.copy(foe.flight.position).sub(f.position).normalize().dot(f.velocity) - _closing.dot(foe.flight.velocity);
const _closing = new Vector3();
const VAIN = 6, OFF = 3;               // seconds of shooting at one foe without a hit before they fly off for so long and come at it anew (`tires`)
const SLOW = 15, HOLD = 250;           // and brake for one this slow within so far, to keep their nose on it (`tires`)
const FILLS = 8, SHAKES = 1.5;         // they let the boost fill between shakes at what rides them: so long of every so many seconds held (`tires`)
const HEARD = 1;                       // and turn to a call this long after it

/** A hand's aim, a step at a time: `(sim, want) => aim`, which trails where he wants to point (`want`, moved by his wander) and is kept between steps. */
export function handAim({ wander, lag }, seed) {
  const rng = createRng(seed).fork('hands'), phase = Array.from({ length: 4 }, () => rng.range(0, Math.PI * 2));
  const aim = new Vector3(), right = new Vector3(), up = new Vector3();
  let started = false;
  return (sim, want) => {
    const { quaternion } = sim.player.flight, t = sim.time;
    const wave = (a, b, i) => (Math.sin(a * t + phase[i]) + Math.sin(b * t + phase[i + 1])) / 2;
    want.addScaledVector(rightOf(quaternion, right), Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(upOf(quaternion, up), Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    if (!started) forwardOf(quaternion, aim);
    started = true;
    return aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
  };
}

/**
 * The controls of a shooting hand, a step at a time: `(sim) => controls`. `seed` its wander; `helps`: they turn to
 * whoever is on a mate who calls (aid.js), HEARD seconds after the call; `hunts`: they run a sector's last ones down
 * (tools/clears.mjs), where the bare hand flies on past all that comes close and so never shoots what circles with them;
 * `tires`: they see that they miss and come round again, where the others may trail one that turns with them for good, and brake before one that all but stands, and let their boost fill to shake off what rides them (tools/roguepay.mjs);
 * `takes(foe)`: whether they will go for that one just now (surfacekit.js); `spot(foe, from)`: where on it they aim, its middle if not told (a ring's is a hole: gateways.js). `foe()` of what it returns: who that is.
 */
export function shooter({ wander, lag, cone, reach }, seed, { helps = false, hunts = false, tires = false, takes = () => true, spot = (e) => e.flight.position, bolt = TUNING_DEFAULTS.boltSpeed } = {}) {
  const aims = handAim({ wander, lag }, seed), mouth = new Vector3(), want = new Vector3(), rel = new Vector3(), nose = new Vector3();
  let foe = null, pass = 0, circled = 0, vain = 0, left = 0, shotAt = null;
  const fly = (sim) => {
    const p = sim.player, f = p.flight, dist = (e) => spot(e, f.position).distanceTo(f.position), t = sim.time;
    if (foe && (!targetable(foe) || foe.friendly || !takes(foe))) foe = null;
    const hard = (e) => (hunts ? dist(e) + TURN * forwardOf(f.quaternion, nose).angleTo(rel.copy(e.flight.position).sub(f.position)) / DEG : dist(e));
    let near = null, nearD = Infinity;
    if (foe?.latch?.host === p) foe = null; // they cannot shoot what rides their own hull: they boost to shake it off
    const ridden = (!tires || t % FILLS < SHAKES) && sim.enemies.some((e) => e.alive && e.latch?.host === p);
    for (const e of sim.enemies) if (targetable(e) && !e.friendly && takes(e) && e.latch?.host !== p && hard(e) < nearD) [near, nearD] = [e, hard(e)];
    const call = helps && sim.aid.call;
    if (call && targetable(call.foe) && t - call.at >= HEARD) foe = call.foe;
    else if (near && (!foe || nearD < KEEP * hard(foe))) foe = near;
    if (!foe) return controls(sim, { throttle: 0.5, boost: ridden });
    const d = dist(foe), at = spot(foe, f.position);
    if (p.hasLead && p.target === foe && at === foe.flight.position) want.copy(p.lead);
    else if (!leadTarget(f.position, at, rel.copy(foe.flight.velocity).sub(f.velocity), bolt, want)) want.copy(at);
    want.sub(f.position).normalize();
    // A shut shell takes little: a hunter flies round to its mouth.
    const round = hunts && d < SHELL_RANGE && foe.role === 'barbshell' && foe.ai.mode === 'shut' && forwardOf(foe.flight.quaternion, mouth).dot(rel.copy(f.position).sub(foe.flight.position)) < 0.5 * d;
    if (round) want.copy(foe.flight.position).addScaledVector(mouth, ROUND_AT).sub(f.position).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(want), aim = aims(sim, want);
    if (pass > 0) pass -= DT;
    else if (d < PASS_NEAR && (!hunts || closing(f, foe) > CLOSING)) pass = PASS_TIME;
    if (hunts) {
      circled = pass <= 0 && d < 2 * PASS_NEAR && off > 45 * DEG ? circled + DT : 0;
      if (circled > CIRCLED) [pass, circled] = [PASS_TIME, 0];
    }
    const fire = !round && pass <= 0 && d < reach && off < cone * DEG;
    if (tires) {
      const has = foe.dmg.hull + foe.dmg.shield;
      if (foe !== shotAt || has < left) vain = 0;
      else if (fire) vain += DT;
      [shotAt, left] = [foe, has];
      if (vain > VAIN) [pass, vain] = [OFF, 0];
    }
    const held = tires && pass <= 0 && d < HOLD && foe.flight.velocity.length() < SLOW;
    const behind = hunts && d < PASS_NEAR && off > 90 * DEG; // one close behind them they slow to turn onto
    const s = p.secondaries[p.selected];
    return controls(sim, {
      aimDir: pass > 0 ? forwardOf(f.quaternion, new Vector3()) : aim.clone(), ...(held && { brake: true }), throttle: behind ? 0 : d > 300 || round ? 1 : 0.6, boost: ridden || d > 700,
      fire, secondary: d < reach && s?.phase !== 'locked', // a lock let go as it is made
    });
  };
  fly.foe = () => foe; // who they are after
  return fly;
}

const NOTHING_CONE = 15; // the one who fires at nothing lets go with a foe this near the nose (degrees)

/** One who fires at nothing: turned away from the enemies' middle, the trigger held while no foe is near the nose. */
function wasteful() {
  const away = new Vector3(), to = new Vector3(), nose = new Vector3();
  return (sim) => {
    const f = sim.player.flight;
    away.set(0, 0, 0);
    forwardOf(f.quaternion, nose);
    let clear = true;
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      to.copy(e.flight.position).sub(f.position);
      const d = Math.max(1, to.length());
      if (nose.angleTo(to) < NOTHING_CONE * DEG + Math.asin(Math.min(1, e.radius / d))) clear = false;
      away.addScaledVector(to, -1 / (d * d));
    }
    return controls(sim, { aimDir: away.lengthSq() > 1e-12 ? away.clone().normalize() : nose.clone(), fire: clear });
  };
}

const guides = new WeakMap(); // by sim: `{ guide, way }`, the way it last had your ship on (null: none)
/** `dir`, where scripted hands would fly, turned off a great piece of a dead ship (the rogues' space, their shore) that is within `far` on it, the clear way that turns least; whether it was. */
export function roundPieces(sim, dir, far = 150) {
  if (!sim.greatPieces.length) return false;
  if (!guides.has(sim)) guides.set(sim, { guide: createGreatGuide(sim.obstacleGrid, sim.terrain && ((x, z) => sim.terrain.surfaceAt(x, z))), way: null });
  const g = guides.get(sim), { radius, flight: { position: p } } = sim.player;
  if (!hidden(sim.obstacleGrid, p, p.clone().addScaledVector(dir, far), radius + 4)) { g.way = null; return false; }
  const way = new Vector3();
  if (!g.guide.wayRound(p, dir.clone(), radius + 6, g.way, way)) return false;
  g.way = way;
  dir.copy(way);
  return true;
}
/** The hands `fly`, who hold their fire while they turn off such a piece. */
export const amongPieces = (fly) => (sim) => {
  const c = fly(sim), aimDir = c.aimDir.clone();
  return roundPieces(sim, aimDir) ? { ...c, aimDir, fire: false } : c;
};
/** The pilots by name, each `(seed) => (sim) => controls`. */
export const PILOTS = Object.freeze({
  idle: () => (sim) => controls(sim),
  nothing: wasteful,
  trigger: () => (sim) => controls(sim, { fire: true }), // still, the trigger held down whatever is there
  average: (seed) => shooter(HANDS.average, seed),
  good: (seed) => shooter(HANDS.good, seed),
});
const levelOf = (hands) => HANDS[hands]?.level ?? 3;

/** `n` mates of `side` flying at `tier`: the first of a fresh roster's (campaign `seed`), at the tier's experience. */
// `gunRank`: your rank as their kits draw new guns by it (kits.js gunsAtRank); a fixture pinned on seeded fights holds it.
export function matesAt(side, tier, n, seed = 8, gunRank = 9) {
  const { campaign } = newWar(seed), roster = campaign.rosters[side].slice(0, n).map((p) => ({ ...p, xp: TIER_XP[tier] ?? 0, out: 0 }));
  const perks = { ...rankPerks(9), rank: gunRank, mates: tier, squadSlots: 4 };
  return squadronFor({ ...campaign, rosters: { ...campaign.rosters, [side]: roster }, squadron: { ...campaign.squadron, [side]: roster.map((p) => p.id) } }, side, perks);
}

/** `n` creatures of the brood at the stage a squadron `tier` stands for (or a list of tiers, cycled), as a run carries them, cycling `kinds` from `seed`'s. */
export function broodAt(tier, n, seed = 8, kinds = BROOD_KINDS) {
  const [base] = starterBrood(seed), tiers = [tier].flat(), xpOf = { rookie: 0, regular: STAGE_FOOD.grown, veteran: STAGE_FOOD.elder }, moods = Object.keys(TEMPERAMENTS);
  const members = Array.from({ length: n }, (_, i) => ({
    ...base, id: `brood${i + 1}`, kind: kinds[(seed + i) % kinds.length], temperament: moods[(seed + 2 * i) % moods.length], look: base.look + i, xp: xpOf[tiers[i % tiers.length]], picked: true,
  }));
  return { members, slots: n };
}

/**
 * The sim of flySquadron's sector, flown for `side` in sector `number` with `hull` (a ship id) and loadout at `level`, nothing run.
 * `capital`: the design of your side's capital in it, when it has one. `attacker`: a Bloom pilot's home sector instead, attacked by that navy, the
 * Hive-ark there. `boss`: the role of the boss that ends it (none). `arena`: how far its edge is, for a sector larger than others. `levels`: what your capital is improved to, `own` the upgrades only it has. `sky`: its environment (scene.js ENVIRONMENTS); by default the seed's opening sector's, the same at every `number`.
 */
export function squadronSim({ side = 'compact', number = 8, wing = 4, mates = wing, tier = 'regular', level = 3, seed = 1, roster = seed, capital = null, attacker = null, hull = 'wayfarer', brood = 0, gunRank, kinds, perks = [], primary = 'pulse', secondary = 'seeker', sky = null, levels = null, own = null, boss = null, arena = null, modules = [] } = {}) {
  const rival = SIDE_IDS.find((s) => s !== side), item = (id) => ({ id, level });
  const tracks = Object.fromEntries(trackIds(hull).map((t) => [t, level]));
  const start = startingProgress(seed);
  const mastery = perks.length ? { [hull]: { points: 100, perks } } : {};
  const ship = shipStats({ ...start, side, mastery, fleet: { ...start.fleet, [hull]: { secondarySlots: 1, moduleSlots: 1, tracks } } }, hull);
  const mix = attacker ? Object.freeze({ kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' }) : wing > 0 ? Object.freeze({ kind: 'squadron', role: 'attack', wing, ...(capital && { capital }) }) : Object.freeze({ kind: 'solo' });
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], wing > 0 ? matesAt(side, tier, mates, roster, gunRank) : [], '', null, brood > 0 ? broodAt(tier, brood, roster, kinds) : null),
    sector: number, boss, planet: false, twist: null, territory: attacker ? fillTerritory('yours', side, attacker) : fillTerritory('rival1', side, rival), mix,
    ...(arena && { arena }),
    ...(sky && sky !== ROGUE_SPACE && { sectorSeed: seedFor(sky, seed) }),
    ...((levels || own) && { home: { broken: [], levels: levels ?? {}, own: own ?? [] } }),
  };
  const sim = createSim({ ...sectorOptions(run), ...(sky === ROGUE_SPACE && { environment: sky }), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(primary), secondaries: [item(secondary)], shield: item('standard'), modules: modules.map(item), ...(modules.length && { moduleSlots: modules.length }) }) });
  return sim;
}

/**
 * A squadron attack of `wing` places in sector `number`, boss-less, `mates` of tier `tier` flying it for `side` (none
 * at 0 `mates`; solo at 0 `wing`), the first pilots of campaign `roster`'s, flown by `hands` (PILOTS) for at most
 * `seconds`: `{ clear (seconds, or null), wave (the last begun, from 0), you, wing (kills), onTarget (the share of the
 * time the pilot had a foe lined up while one was out), lost (mates shot down), taken (hull and shield you lost, over the
 * flight) }`.
 */
export function flySquadron({ side = 'compact', number = 8, wing = 4, mates = wing, tier = 'regular', hands = 'average', seed = 1, roster = seed, seconds = 300, brood = 0, kinds } = {}) {
  const sim = squadronSim({ side, number, wing, mates, tier, level: levelOf(hands), seed, roster, brood, kinds });
  const fly = PILOTS[hands](seed), p = sim.player;
  const out = { clear: null, wave: 0, you: 0, wing: 0, onTarget: 0, lost: 0, taken: 0 };
  let on = 0, busy = 0;
  for (let i = 0; i < Math.round(seconds / DT) && !sim.cleared; i++) {
    const hull = p.dmg.hull, shield = p.dmg.shield;
    sim.step(DT, fly(sim));
    out.taken += Math.max(0, hull - p.dmg.hull) + Math.max(0, shield - p.dmg.shield);
    p.dmg.hull = p.dmg.hullMax;
    if (sim.enemies.some((e) => targetable(e))) busy++;
    if (p.onTarget) on++;
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'kill') out[ev.by === 'wing' ? 'wing' : 'you']++;
      else if (ev.type === 'wingDown') out.lost++;
    }
  }
  out.lost += sim.brood?.fell.length ?? 0; // a creature's fall sends no wingDown
  out.wave = sim.waveIndex;
  out.onTarget = busy ? on / busy : 0;
  out.clear = sim.cleared ? sim.time : null;
  return out;
}
