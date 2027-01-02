// Whole fleet battles flown by scripted pilots (not a test file itself; the fleet war design, §8), for what a person at
// the stick changes: `unaided` sits where the opening left it and does nothing, in a battle with no named pilots on either
// side; `idle` does nothing in the battle the others fly, two mates with it and the rival squadron come; `strong` flies a level 4 ship, fires nine
// tenths of the time it could and breaks what opens a section and the engines first; `average` a level 3 ship, half its
// time on fighters and the rest on the nearest part it can hurt; `weak` a level 2 ship, firing four tenths of the time
// at the nearest thing, shut or not. The rival's cruiser is among the parts of the last two; `strong` never goes for it. Each brings two regular mates, and meets the war's rival squadron (unaided: neither), really flies and really shoots, and
// has a hull that never falls. They are guesses at human hands: read the comparisons, not the numbers alone.
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { leadTarget } from '../src/sim/ai.js';
import { hullGap, shipGap, shipHit } from '../src/sim/boss.js';
import { inLane, lanePoint } from '../src/sim/broadside.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { SHELTER_REACH } from '../src/sim/capitalown.js';
import { BATTERY, COOLANT, EMITTER, ENGINE, NODE, open, silenced, works } from '../src/sim/capitalraid.js';
import { forwardOf } from '../src/sim/flight.js';
import { primaryShot } from '../src/sim/guns.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { RANKS } from '../src/sim/ranks.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { foesWith } from './oldship.js';
import { createSim } from '../src/sim/world.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { toHire } from './baykit.js';
import { capitalPerks } from '../src/sim/capitalstate.js';
import { soundAsIs } from '../src/sim/partsheal.js';
import { isDefence } from '../src/sim/battle.js';
import { geared, usesAll } from './gearkit.js';
import { matesAt } from './handskit.js';
import { newWar } from '../src/sim/campaign.js';
import { castFor } from '../src/sim/campaign.js';
import { capitalsOf } from './battlekit.js';
import { DT, controls } from './simkit.js';

export const BATTLE_PILOTS = Object.freeze({
  unaided: null,
  idle: Object.freeze({ level: 2, trigger: 0, wander: 0 }),
  strong: Object.freeze({ level: 4, trigger: 0.9, wander: 0.6 }),
  average: Object.freeze({ level: 3, trigger: 0.7, wander: 1.2 }),
  weak: Object.freeze({ level: 2, trigger: 0.4, wander: 1.8 }),
});
/** Both hull bars are written down this often (s; see flyBattle's `bars`). */
export const BARS_EVERY = 5;
/** The most a battle is flown (s): past it, it dragged. */
export const LONGEST = 12 * 60;
const TURN_ABOUT = 20; // the average pilot swaps between parts and fighters this often
const DUTY = 4;        // a pilot's trigger is held for its share of each stretch this long
const HOLD = 240;      // it shoots a part from about this far off
const NEAR = 25, BREAK = 1.5; // this near a hull it breaks off, for this long
const MISSILE_REACH = 700; // it holds a secondary's trigger inside this
const REACT = 0.35;    // one that dodges a broadside starts out of its lane this long after it lights round it
const DEG = Math.PI / 180;

/** The ship of a pilot at `level` flying for `side` at rank `rank`. */
function shipAt(level, side, rank = 0) {
  const start = startingProgress(1), points = rank > 0 ? RANKS[rank - 1].at : 0;
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  return shipStats({
    ...start, side, standing: points > 0 ? { ...start.standing, [side]: { points } } : start.standing,
    ...(level > 0 ? { fleet: { ...start.fleet, wayfarer: { ...start.fleet.wayfarer, tracks } } } : {}),
  });
}

/** Fleet battle sector `number` of `seed` for a pilot of `side`, `hands` one of BATTLE_PILOTS, `levels` what your capital is improved to and `own` the upgrades only it has (capitalstate.js), `foe` what was bought for the rival's, once yours (oldship.js foesWith), `mates` how many you bring and `rivals` whether their squadron comes (none of either unaided). */
export function battleFor({ side = 'compact', hands = 'unaided', seed = 1, number = 8, rank = 0, secondary = null, hires = [], levels = {}, own = [], foe = null, mates = 2, rivals = true, destroyers, gear = null } = {}) {
  const rival = side === 'compact' ? 'hegemony' : 'compact', kit = BATTLE_PILOTS[hands], item = (id) => ({ id, level: kit.level });
  const sim = createSim({
    seed, environment: 'belt', ship: shipAt(kit?.level ?? 0, side, rank),
    loadout: mergeLoadout(kit ? { primary: item('pulse'), secondaries: secondary ? [item(secondary)] : [], shield: item('standard'), modules: [] } : {}),
    ...(gear && geared(gear, { seed, side })),
    sector: {
      number, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival, destroyers },
      territory: { kind: 'rival', sides: [rival], wing: 0 }, squadron: kit && mates > 0 ? matesAt(side, 'regular', mates, seed) : [], hires, yours: capitalPerks({ broken: [], levels, own }), foes: foesWith(rival, foe),
      pilots: kit && rivals ? { cast: castFor(newWar(seed).campaign, side), due: [], forced: false } : null, // the war's rivals: unaided, none
    },
  });
  sim.invincible = !kit;
  return sim;
}

const _aim = new Vector3(), _rel = new Vector3(), _to = new Vector3(), _up = new Vector3(), _side = new Vector3(), _axis = new Vector3(), _spot = new Vector3(), _off = new Vector3();

/** A pilot's controls, a step at a time: `(sim) => controls`. `answers`: it goes for the rival's extra wave (extrawave.js), its heavy ships first, while any flies. */
function pilotOf(hands, seed, answers = false) {
  const { trigger, wander } = BATTLE_PILOTS[hands];
  const rng = createRng(seed).fork('battle hands'), phase = Array.from({ length: 4 }, () => rng.range(0, 2 * Math.PI));
  const out = new Vector3();
  let on = null, plan = 0, away = 0, held = 0;
  const opens = (p) => p.role === EMITTER || p.role === BATTERY || p.role === COOLANT;

  /** What it goes for now: a part of the rival's capital, or a ship. */
  function pick(sim, theirs, t) {
    const at = sim.player.flight.position, near = (list) => {
      let best = null, d = Infinity;
      for (const e of list) {
        const k = e.flight.position.distanceToSquared(at) * (e === on ? 0.6 : 1);
        if (k < d) [best, d] = [e, k];
      }
      return best;
    };
    const parts = theirs?.core ? [] : (theirs?.parts ?? []).filter((p) => p.alive && !p.hidden), can = parts.filter(open);
    if (hands !== 'strong' && !theirs?.core && theirs?.cruiser?.alive) for (const p of theirs.cruiser.vital) if (p.alive) { parts.push(p); can.push(p); }
    const ships = sim.enemies.filter((e) => e.alive && !e.mount && !e.friendly && !(e.arrival > 0));
    const wave = answers ? ships.filter((e) => e.extra) : [];
    if (wave.length > 0) return near(wave.filter((e) => e.bomber)) ?? near(wave);
    if (hands === 'strong') return near(can.filter((p) => opens(p) || p.role === ENGINE)) ?? near(can.filter((p) => p.role === NODE)) ?? near(can) ?? near(ships);
    if (hands === 'average') return (Math.floor(t / TURN_ABOUT) % 2 ? near(ships) ?? near(can) : near(can) ?? near(ships));
    return near([...parts, ...ships]);
  }

  /** The way off `part` it shoots from, the nearest to its normal that sees it, into `out`. */
  function lineOn(cap, part) {
    const n = _up.copy(part.mount.up);
    _side.crossVectors(n, Math.abs(n.y) < 0.9 ? _axis.set(0, 1, 0) : _axis.set(0, 0, 1)).normalize();
    for (const lean of [0.2, 0.6, 1, 1.3]) for (let k = 0; k < 6; k++) {
      out.copy(n).applyAxisAngle(_axis.copy(_side).applyAxisAngle(n, (k * Math.PI) / 3), lean);
      _spot.copy(part.flight.position).addScaledVector(out, part.radius + HOLD);
      if (clear(cap, _spot, part)) return;
    }
    out.copy(n);
  }

  /** Whether the line from `from` to `part` misses the hull it stands on. */
  function clear(cap, from, part) {
    _to.copy(part.flight.position).sub(from);
    const d = _to.length(), short = part.radius + 2;
    return d <= short || shipHit(cap, from, _off.copy(from).addScaledVector(_to, (d - short) / d), 0.7, 1) === null;
  }

  return (sim) => {
    const me = sim.player, f = me.flight, t = sim.time, theirs = sim.capitals.find((c) => c.side !== sim.ship.side);
    if (me.landing || sim.opening) return controls(sim);
    const target = pick(sim, theirs, t);
    if (target !== on) { on = target; plan = 0; }
    if (!target) return controls(sim);
    const shot = primaryShot(me.primary, TUNING_DEFAULTS, null, sim.ship), reach = shot.speed * shot.life, cap = target.mount?.host;
    const dist = target.flight.position.distanceTo(f.position), seen = !cap?.capital || clear(cap, f.position, target);
    _rel.copy(target.flight.velocity).sub(f.velocity);
    const lead = _aim.copy(leadTarget(f.position, target.flight.position, _rel, shot.speed, _to) ?? target.flight.position).sub(f.position).normalize().clone();
    const nose = forwardOf(f.quaternion, new Vector3());
    const hulls = [...sim.capitals, ...sim.cruisers.filter((c) => !c.apart)];
    for (const c of hulls) if (away <= 0 && shipGap(c, f.position, 1) < NEAR) away = BREAK;
    away -= DT;
    if (away > 0) {
      const from = hulls.reduce((a, b) => (shipGap(a, f.position, 1) < shipGap(b, f.position, 1) ? a : b));
      return controls(sim, { aimDir: _to.copy(f.position).sub(from.flight.position).normalize().clone(), throttle: 1 });
    }
    if (!seen || dist > Math.min(reach, HOLD * 1.5 + target.radius)) { // fly to where it can shoot
      if (cap?.capital) {
        if ((plan -= DT) <= 0) { plan = 0.5; lineOn(cap, target); }
        _spot.copy(target.flight.position).addScaledVector(out, target.radius + HOLD);
        if (shipHit(cap, f.position, _spot, 6, 1) !== null) { // round the hull, out from its length
          forwardOf(cap.flight.quaternion, _axis);
          _off.copy(_spot).sub(cap.flight.position);
          const along = _off.dot(_axis), want = _off.addScaledVector(_axis, -along).normalize().clone();
          _to.copy(f.position).sub(cap.flight.position);
          const mine = _to.dot(_axis);
          _to.addScaledVector(_axis, -mine).normalize().lerp(want, 0.45).normalize();
          _spot.copy(cap.flight.position).addScaledVector(_axis, mine + (along - mine) * 0.4).addScaledVector(_to, 300);
        }
      } else _spot.copy(target.flight.position);
      _to.copy(_spot).sub(f.position);
      return controls(sim, { aimDir: _to.clone().normalize(), throttle: 1, boost: _to.length() > 450 });
    }
    // on it: a hand that wanders about the lead, the trigger held its share of the time
    const wave = (a, b, i) => (Math.sin(a * t + phase[i]) + Math.sin(b * t + phase[i + 1])) / 2 * Math.tan(wander * DEG) * 1.6;
    _side.crossVectors(lead, Math.abs(lead.y) < 0.9 ? _axis.set(0, 1, 0) : _axis.set(1, 0, 0)).normalize();
    _up.crossVectors(_side, lead);
    const aimDir = lead.clone().addScaledVector(_side, wave(1.7, 0.6, 0)).addScaledVector(_up, wave(1.3, 0.8, 2)).normalize();
    const onIt = nose.angleTo(lead) < Math.max(0.08, Math.atan(target.radius / Math.max(1, dist)));
    const m = sim.player.secondaries[0]; // a missile, when one is fitted: held on it until it locks (or its paint is full), then let go
    held = m && dist < MISSILE_REACH && m.charges > 0 && m.phase !== 'locked' && !(m.use === 'paint' && (m.painted.length >= m.stats.targets || held > 1.8)) ? held + DT : 0;
    return controls(sim, { aimDir, throttle: dist > HOLD + target.radius ? 1 : cap ? -1 : 0.4, fire: onIt && (t % DUTY) / DUTY < trigger, secondary: held > 0 });
  };
}

/** `fly`, but out of a broadside's lane, across it and at full boost, REACT after one lights round it. */
function dodging(fly) {
  let warned = 0;
  const near = new Vector3();
  return (sim) => {
    const f = sim.player.flight, flown = fly(sim);
    warned = !sim.player.landing && !sim.opening && inLane([...sim.capitals, ...sim.cruisers], f.position, sim.player.radius + 4) ? warned + DT : 0;
    if (warned < REACT) return flown;
    let best = Infinity;
    for (const { volley } of [...sim.capitals, ...sim.cruisers]) for (const s of volley?.shells ?? []) for (let i = 0; i <= 40; i++) {
      const d = lanePoint(s, i / 40, _off).distanceToSquared(f.position);
      if (d < best) { best = d; near.copy(_off); lanePoint(s, Math.min(1, i / 40 + 0.02), _axis).sub(lanePoint(s, Math.max(0, i / 40 - 0.02), _side)).normalize(); }
    }
    const out = f.position.clone().sub(near);
    out.addScaledVector(_axis, -out.dot(_axis));
    const nose = forwardOf(f.quaternion, new Vector3()).addScaledVector(_axis, -forwardOf(f.quaternion, _side).dot(_axis));
    const aimDir = nose.addScaledVector(out.normalize(), 0.5).normalize(); // on across the lane the way it was going, leaning out
    return controls(sim, { aimDir, throttle: 1, boost: true });
  };
}

const TIERS = ['rookie', 'regular', 'veteran'];

/** A pilot pulled back into the bay launches after so long there (s): time to read the panel. */
const ABOARD_FOR = 8;
/** When in a battle a buying pilot's orders go out (s from the capitals' arrival). */
export const BUY_AT = 90;

/** Do `act` as if you were aboard your capital at a standing bay (none: null): the flight home and back is not flown. */
function aboard(sim, act) {
  const cap = sim.home.cap, was = sim.player.landing, part = cap.parts.find((p) => p.role === 'bay' && works(p));
  if (!part) return null;
  sim.player.landing = { cap, bay: cap.plan.bays[part.mount.bay], phase: 'aboard' };
  const did = act();
  sim.player.landing = was;
  return did;
}

/** The repairs `--buy` knows, each a job of battlerepairs.js by its kinds; `best` whatever is put forward. */
const OPENS = ['shield', 'batteries', 'coolant'];
export const FIXES = Object.freeze({ best: null, open: OPENS, control: ['control'], bay: ['bay'], engine: ['engine'], hull: ['hull'] });
/** `buy`'s repairs, `fix-` and one of FIXES each, in turn, and the rest of it. */
const isFix = (id) => id.startsWith('fix-');

/** Have your capital's crews on repair `fix` (see FIXES), if there is one to be had: whether they are. */
export function sendCrews(sim, fix) {
  const status = sim.repairStatus();
  if (!status || status.reason) return false;
  const kinds = FIXES[fix.slice(4)], jobs = kinds ? status.jobs.filter((j) => kinds.includes(j.kind)) : status.jobs.filter((j) => j.id === status.best);
  return jobs.length > 0 && aboard(sim, () => sim.mend(jobs[0].id, 1)) === true;
}

/**
 * The orders `buy` (bayorders.js ids, in turn, or a tier for a named pilot of it) placed from a standing bay of your capital, flying `way`, as if you were
 * aboard it (see aboard). One refused (the wing full) is passed over. How many went.
 */
export function sendOrders(sim, buy, way) {
  const pilot = (tier) => sim.orderStatus().hires.find((m) => m.tier === tier) ?? null; // one who went and could not be kept back is hired no more
  return aboard(sim, () => buy.filter((id) => (TIERS.includes(id) ? sim.send('pilot', way, 1, pilot(id)?.id ?? null) : sim.send(id, way, 1))).length) ?? 0; // at 1 credit, so a refund shows (see flyBattle)
}

/**
 * Capital `cap` comes to its battle as `state` (the capital tab's design): `{ hull, only }`, its parts at the share
 * `hull` of their hull (at least 1): all of them, or those of the kinds in `only` ('bay', 'engine', 'defence').
 */
function comesAs(cap, { hull = 1, only = ['bay', 'engine', 'defence'] }) {
  const kind = (p) => (isDefence(p) ? 'defence' : p.role);
  for (const p of cap.parts) if (only.includes(kind(p))) p.dmg.hull = Math.max(1, p.dmg.hullMax * hull);
  soundAsIs(cap); // as one that came so
}

/** The share of `cap`'s bays, engines and defences down (by count, a dark gun counting as down). */
function downBy(cap) {
  const of = (test) => { const all = cap.parts.filter(test); return all.filter((p) => !p.alive || silenced(p)).length / all.length; };
  return { bay: of((p) => p.role === 'bay'), engine: of((p) => p.role === ENGINE), defence: of(isDefence) };
}

/** The fleet ships of `sim`'s battle flying for capital `cap`. */
const shipsOf = (sim, cap) => sim.enemies.filter((e) => e.alive && !e.mount && e.carrier === cap.id);

/**
 * A battle flown to the first bar down (or LONGEST): `{ length (seconds from the capitals' arrival), margin (your bar less the
 * rival's, a share of a full one), over (whether a bar fell), score (yours and your fleet's), hurt (the shares of your capital's bays, engines, defences and bar gone), broken (what the battle leaves broken of it: capitalstate.js), out, wrecks, sent, bare }`, the last four by side
 * (`ours`, `theirs`): the ships out in each half minute, the fleet ships lost in each minute, the groups sent (`{ t, job,
 * count, last, navy, hunts }`) and the seconds with none out that breaks parts; `each` is handed the sim every step.
 * `buy` is sent out from your capital at BUY_AT, flying `way` (see sendOrders); its repairs (see FIXES) are bought from
 * then on, each as soon as it can be had and the crews are free; `mended` and `lost`, how many were done and stopped.
 * `called` is when each capital called its extra wave (s, null: it did not) and `pierced` what that took off the other's bar
 * (extrawave.js); `bars` is both hull bars, yours first, a share of a full one, every BARS_EVERY.
 * `mortal`: your hull is your own, `mortal` the share of each hit that lands on you (a pilot who never turns away takes many): `downed`
 * is whether you were shot down, which ends the battle there, `pulled` how often your capital pulled you back (capitalown.js), after
 * which you launch again ABOARD_FOR later, nothing bought. `near` is the share of the battle you spent near it with a shield to bring back.
 * `shells` is how many of the capitals' broadsides struck you and `taken` all you took, shield and hull; `dodge`: you fly
 * out of their lanes (see dodging); `answers`: you turn on their extra wave (see pilotOf). `ours` and `theirs`: what each capital comes to the battle as (see comesAs).
 */
export function flyBattle({ hands = 'unaided', seed = 1, each = null, buy: all = [], way = 'with', dodge = false, answers = false, ours = null, theirs = null, mortal = null, ...options } = {}) {
  const buy = all.filter((id) => !isFix(id)), fixes = all.filter(isFix);
  let mended = 0, lost = 0, pulled = 0, near = 0;
  const sim = battleFor({ hands, seed, ...options, hires: toHire(options.side ?? 'compact', buy.filter((id) => TIERS.includes(id)), seed) });
  if (mortal !== null) for (const way of ['cruising', 'boosting']) sim.ship.brace[way] *= mortal;
  const hand = BATTLE_PILOTS[hands]?.trigger ? pilotOf(hands, seed, answers) : (s) => controls(s), able = options.gear ? usesAll(hand) : hand, fly = dodge ? dodging(able) : able;
  const out = { ours: [], theirs: [] }, wrecks = { ours: [], theirs: [] }, launched = { ours: new Set(), theirs: new Set() }, sent = { ours: [], theirs: [] }, bare = { ours: 0, theirs: 0 };
  let caps = null, from = 0, bought = buy.length === 0;
  const away = new Set(); // the orders that got a ship out
  let shells = 0, taken = 0;
  const called = { ours: null, theirs: null }; // when each capital called its extra wave (s), and what that took off the other's bar
  const pierced = { ours: 0, theirs: 0 }, barWas = { ours: 0, theirs: 0 };
  const bars = []; // both bars' shares, yours first, every BARS_EVERY
  const healed = { ours: {}, theirs: {} }, stood = new Map(); // the hull points healed of each capital's parts, by role (a repair's are not); each part's hull a step ago
  const down = { ours: 0, theirs: 0 }; // named pilots shot down: your mates, the rival's squadron
  for (let i = 0; i < LONGEST / DT; i++) {
    const whole = sim.player.dmg.hull + sim.player.dmg.shield;
    sim.step(DT, fly(sim));
    taken += Math.max(0, whole - sim.player.dmg.hull - sim.player.dmg.shield);
    if (!sim.invincible && mortal === null) sim.player.dmg.hull = sim.player.dmg.hullMax;
    if (!sim.opening && sim.player.landing?.aboardT >= ABOARD_FOR) sim.launch();
    if (!caps && sim.capitals.length === 2 && sim.time >= CAPITAL_ARRIVAL + 0.5) {
      [caps, from] = [capitalsOf(sim), sim.time];
      if (ours) comesAs(caps.ours, ours);
      if (theirs) comesAs(caps.theirs, theirs);
    }
    if (caps) for (const who of ['ours', 'theirs']) for (const p of caps[who].parts) {
      const was = stood.get(p), hull = works(p) ? p.dmg.hull : Infinity;
      if (hull > was && hull < Infinity) healed[who][p.role] = (healed[who][p.role] ?? 0) + hull - was;
      stood.set(p, hull);
    }
    const events = sim.drainEvents();
    const t = caps ? sim.time - from : 0, home = caps ?? (sim.capitals.length === 2 ? capitalsOf(sim) : null);
    for (const { type, capital, ...g } of events) if (type === 'groupAway') sent[capital === home.ours.id ? 'ours' : 'theirs'].push({ t, ...g });
    if (!caps) continue;
    if (!bought && t >= BUY_AT && !sim.opening && !sim.player.landing) {
      sendOrders(sim, buy, way);
      bought = true;
    }
    if (fixes.length > 0 && t >= BUY_AT && i % 30 === 0 && sendCrews(sim, fixes[0])) fixes.shift();
    for (const { type } of events) if (type === 'repairDone') mended++; else if (type === 'repairLost') lost++;
    // The bay they were bought from was destroyed before they were out: bought again from one still standing.
    if (events.some((e) => e.type === 'orderRefunded')) bought = false;
    for (const e of events) if (e.type === 'orderAway') away.add(e.order);
    each?.(sim, t, events);
    pulled += events.filter((e) => e.type === 'pulledBack').length;
    if (sim.player.dmg.shield < sim.player.dmg.shieldMax && hullGap(caps.ours, sim.player.flight.position) <= SHELTER_REACH) near += DT;
    if (mortal !== null && !sim.player.alive) break;
    shells += events.filter((e) => e.type === 'shellStrike').length;
    for (const { type } of events) if (type === 'wingDown' || type === 'pilotDown') down[type === 'wingDown' ? 'ours' : 'theirs']++;
    for (const e of events) if (e.type === 'extraWave') called[e.capital === caps.ours.id ? 'ours' : 'theirs'] = t;
    for (const who of ['ours', 'theirs']) { // what a bar lost to no broadside, its foe's extra wave took
      const { hullBar: bar, id } = caps[who], fell = barWas[who] - bar.hp - events.reduce((n, e) => n + (e.type === 'broadsideHit' && e.id === id ? e.damage : 0), 0);
      if (fell > 1e-6 && bar.hp > 0) pierced[who === 'ours' ? 'theirs' : 'ours'] += fell;
      barWas[who] = bar.hp;
    }
    if (t >= bars.length * BARS_EVERY) bars.push([caps.ours, caps.theirs].map((c) => Math.max(0, c.hullBar.hp / c.hullBar.max)));
    if (i % 30 === 0) for (const who of ['ours', 'theirs']) {
      const flying = shipsOf(sim, caps[who]);
      for (const e of flying) launched[who].add(e.id);
      if (!flying.some((e) => e.bomber)) bare[who] += 30 * DT;
      (out[who][Math.floor(t / 30)] ??= []).push(flying.length);
    }
    for (const ev of events) if (ev.type === 'explode') for (const who of ['ours', 'theirs']) if (launched[who].delete(ev.id)) wrecks[who][Math.floor(t / 60)] = (wrecks[who][Math.floor(t / 60)] ?? 0) + 1;
    if (caps.ours.hullBar.hp <= 0 || caps.theirs.hullBar.hp <= 0) break;
  }
  const mine = caps.ours.hullBar, rival = caps.theirs.hullBar;
  return { sim, length: sim.time - from, margin: (mine.hp - rival.hp) / mine.max, over: Math.min(mine.hp, rival.hp) <= 0, score: sim.score, hurt: { ...downBy(caps.ours), bar: 1 - mine.hp / mine.max }, broken: sim.battleLeft ?? [], away: away.size, healed, called, pierced, bars, out, wrecks, sent, bare, down, shells, taken, mended, lost, downed: mortal !== null && !sim.player.alive, pulled, near: near / (sim.time - from) };
}
