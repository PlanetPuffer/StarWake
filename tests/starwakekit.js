// The last duel flown (sim/starwakefight.js), for tests/starwakefight.test.js and tests/tools/starwakefight.mjs: a scripted pilot
// in any ship with any gun against the Starwake, in its own dark sector. Not a test file itself.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { CHASE, BASE_FOV } from '../src/render/camera.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { SHIPS, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { STARWAKE_MIX } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { DUEL_HANDS } from './duelkit.js';
import { FADE, createStaying, hardness } from '../src/sim/staying.js';
import { inTrail } from '../src/sim/trail.js';
import { LAST } from '../src/sim/starwakegreat.js';
import { shooter } from './handskit.js';
import { DT, controls } from './simkit.js';

/** Its sector for `ship` with every track and item at `level`: `primary`, a `secondary` in each of its first racks, a `module`, an `ability` of its side's and what it carries. `answers`: the only ones it may give. */
export function starwakeSim({ seed = 7, side = 'compact', ship = 'wayfarer', primary = 'pulse', secondary = 'seeker', level = 3, module = 'flares', ability = null, consumables = [], answers = null } = {}) {
  const run = { ...createRun(seed, [], ship, side, {}, 0, [], []), sector: 9, planet: false, twist: null, boss: null, capital: null, battle: null, territory: fillTerritory('open', side), mix: STARWAKE_MIX };
  const start = startingProgress(seed), racks = SHIPS[ship].slots.secondary[0], own = { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, level])), secondarySlots: racks, moduleSlots: 1 };
  const options = sectorOptions(run);
  return createSim({
    ...options, sector: { ...options.sector, starwakeAnswers: answers, consumables: consumables.map((id) => ({ id, count: 2 })) }, ship: shipStats({ ...start, side, ship, fleet: { ...start.fleet, [ship]: own } }),
    loadout: mergeLoadout({ primary: { id: primary, level }, shield: { id: 'standard', level }, secondaries: Array.from({ length: racks }, () => ({ id: secondary, level })), modules: [{ id: module, level }], abilities: { [side]: ability && { id: ability, level } } }),
  });
}

/** What a pilot makes of its signs: the share they break from (and of its wake's burning that they turn out of), how long they take to (s), whether they throw flares at its missiles, and how long it sits on their tail before they break (s). */
export const STAR_HANDS = Object.freeze({
  weak: Object.freeze({ ...DUEL_HANDS.weak, breaks: 0.15, late: 0.5, flares: 0, tail: 3 }),
  average: Object.freeze({ ...DUEL_HANDS.average, breaks: 0.4, late: 0.35, flares: 0.5, tail: 1.8 }),
  good: Object.freeze({ ...DUEL_HANDS.good, breaks: 0.75, late: 0.2, flares: 1, tail: 0.9 }),
});
const SIGNS = new Set(['glint', 'starwakeWinds', 'flakMark', 'empWind', 'starwakeDash']);
const PLATE = 0.4; // a dash is broken from as its last plates lift, so long before it goes: it takes aim then (s)
const BREAK_FOR = 0.9, BREAK_BY = 1.25, FAR = 560, LEAVES = 0.35;

/** The way out of the band of `trail` that `at` is in, across the way `fwd` it flies: off its nearest place, and from its very middle out, away from the other band. */
export function outOfWake(trail, at, fwd, out) {
  let near = Infinity, i = 0;
  for (let k = 0; k < trail.at.length; k += 3) {
    const d = (trail.at[k] - at.x) ** 2 + (trail.at[k + 1] - at.y) ** 2 + (trail.at[k + 2] - at.z) ** 2;
    if (d < near) { near = d; i = k; }
  }
  const other = i % 6 ? i - 3 : i + 3;
  out.set(at.x - trail.at[i], at.y - trail.at[i + 1], at.z - trail.at[i + 2]).addScaledVector(fwd, -out.dot(fwd));
  if (out.length() < 1) { out.set(trail.at[i] - trail.at[other], trail.at[i + 1] - trail.at[other + 1], trail.at[i + 2] - trail.at[other + 2]); out.addScaledVector(fwd, -out.dot(fwd)); }
  return out.normalize();
}

/** One of STAR_HANDS at the stick: `fly(sim)` its controls, `saw(events)` what the step showed it. */
function hand(h, seed) {
  const fly = shooter(h, seed, { hunts: true }), rng = createRng(seed).fork('duel hands'), up = new Vector3(), fwd = new Vector3(), to = new Vector3();
  let breakAt = -Infinity, sign = 1, behind = 0, flares = false, now = 0, burns = 0, leaves = 0, sees = false;
  const turn = (late) => { breakAt = now + late; sign = rng.chance(0.5) ? 1 : -1; };
  return {
    fly(sim) {
      const f = sim.player.flight, e = sim.starwake.foe, c = fly(sim);
      now = sim.time;
      to.copy(f.position).sub(e.flight.position);
      const d = to.length(), on = d < 320 && to.dot(forwardOf(e.flight.quaternion, fwd)) > 0.95 * d && to.dot(forwardOf(f.quaternion, up)) > 0;
      behind = on ? behind + DT : 0;
      if (behind > h.tail && now > breakAt + BREAK_FOR) { turn(0); behind = 0; }
      const inWake = inTrail(sim.starwake.trail, f.position, sim.player.hitRadius ?? sim.player.radius, now);
      if (inWake && burns === 0) sees = rng.chance(h.breaks);
      burns = inWake ? burns + DT : 0;
      if (sees && burns > h.late) leaves = LEAVES;
      if ((leaves -= DT) > 0) Object.assign(c, { aimDir: outOfWake(sim.starwake.trail, f.position, forwardOf(f.quaternion, fwd), to).multiplyScalar(0.8).add(fwd).normalize().clone(), throttle: 1, fire: false });
      if (now >= breakAt && now < breakAt + BREAK_FOR) Object.assign(c, { aimDir: forwardOf(f.quaternion, new Vector3()).applyAxisAngle(upOf(f.quaternion, up), sign * BREAK_BY), throttle: 1, boost: true, fire: false });
      const s = sim.player.secondaries[sim.player.selected];
      if (s?.wasHeld && s.phase === 'idle') c.secondary = false; // a lock its pulse broke is begun again
      if (flares) { c.modules = [true]; flares = false; }
      return c;
    },
    breaks: () => now >= breakAt && now < breakAt + BREAK_FOR,
    saw(events) {
      for (const ev of events) {
        if (SIGNS.has(ev.type) && now > breakAt + BREAK_FOR && rng.chance(h.breaks)) turn(h.late + (ev.type === 'starwakeDash' ? Math.max(0, ev.lasts - PLATE) : 0));
        if (ev.type === 'missile' && ev.owner === 'enemy' && rng.chance(h.flares)) flares = true;
      }
    },
  };
}
/** Two who do not fight it: one who flies straight on, firing at what crosses its nose; one who hangs far off, and fires from there. */
const OTHERS = {
  straight: () => ({ fly: (sim) => controls(sim, { throttle: 1, fire: true }), saw() {} }),
  far: (seed) => {
    const fly = shooter(DUEL_HANDS.good, seed, { hunts: true }), away = new Vector3();
    return { saw() {}, fly: (sim) => {
      const p = sim.player.flight.position, e = sim.starwake.foe.flight.position, d = p.distanceTo(e);
      if (d > FAR) return Object.assign(fly(sim), { throttle: -1, boost: false });
      away.copy(p).sub(e).normalize();
      if (p.length() > 1500) away.addScaledVector(p, -1.2 / p.length()).normalize();
      return controls(sim, { aimDir: away.clone(), throttle: 1, boost: true });
    } };
  },
};
export const FLYERS = [...Object.keys(STAR_HANDS), ...Object.keys(OTHERS)];

const TAN = Math.tan((BASE_FOV * Math.PI) / 360), WIDE = 16 / 9, _seat = new Vector3();
/** What the pilot of `you` sees of `foe` from the seat (camera.js), in a 16:9 window: its length as a share of the picture's height, 0 off the screen or cloaked. */
function sizeOf(you, foe) {
  _seat.set(...CHASE).applyQuaternion(you.flight.quaternion).add(you.flight.position).sub(foe.flight.position).negate().applyQuaternion(_turned.copy(you.flight.quaternion).invert());
  const deep = -_seat.z;
  return foe.hidden || deep < 1 || Math.abs(_seat.y) > deep * TAN || Math.abs(_seat.x) > deep * TAN * WIDE ? 0 : foe.radius / (deep * TAN);
}
const _turned = new Quaternion();
/** The middle one of `list`, or that at `share` of it. */
export const middle = (list, share = 0.5) => (list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] : 0);

/** What of the Starwake's struck you, a step at a time: `before()`, then `after(events)` its name in LIKELY's order, by which of its shots near you are gone. */
const LIKELY = ['its dash', 'the last pass', 'arc burst', 'EMP', 'missile', 'lance', 'mortar', 'flak', 'mine', 'spores', 'main', 'its light', 'wake'];
const NAMES = Object.freeze({ shell: 'mortar', cloud: 'spores', glob: 'spores' });
function blowsOn(sim) {
  const p = sim.player, star = sim.starwake, near = [], at = new Vector3();
  const note = (what) => (s) => { if (s.owner === 'enemy' && s.pos.distanceTo(at) < 60 + s.vel.length() * DT * 2) near.push([s, s.serial, what ?? NAMES[s.kind] ?? s.kind]); };
  const main = note('main'), other = note();
  return {
    before() { near.length = 0; at.copy(p.flight.position); sim.projectiles.forEachActive(main); sim.ordnance.forEachActive(other); },
    after(events) {
      const seen = new Set(near.filter(([s, serial]) => !s.active || s.serial !== serial).map(([, , what]) => what));
      for (const ev of events) {
        if (ev.type === 'starwakeRam') seen.add(star.great.pass === null ? 'its dash' : 'the last pass');
        if (ev.type === 'arcBurst') seen.add('arc burst');
        if (ev.type === 'emp' && ev.owner === 'enemy') seen.add('EMP');
        if (ev.type === 'beam' && ev.owner !== 'player') seen.add('lance');
      }
      if (inTrail(star.trail, p.flight.position, p.hitRadius ?? p.radius, sim.time)) seen.add('wake');
      const what = LIKELY.find((w) => seen.has(w)) ?? (events.some((ev) => ev.type === 'playerHit') ? 'main' : star.gun.main === 'acidsprayer' ? 'acid burning' : 'spores'); // (an arc or a beam is there in the step it is fired)
      return what === 'main' ? `main ${star.gun.main ?? ''}` : what;
    },
  };
}

/** What your hits of the last step were worth on a hull that hardens as `s` (staying.js), and what of that it refused: its `heat` and `spare` before it. */
function refusal(s, heat, spare) {
  const k = FADE * s.knee * s.full, cooled = heat * Math.exp(-DT / FADE), past = s.heat - cooled;
  if (past < 1e-6) return { landed: Math.max(0, Math.min(s.free * s.full, spare + s.free * s.full * DT) - s.spare), refused: 0 };
  return { landed: past + spare, refused: past - k * Math.log((k + s.heat) / (k + cooled)) };
}

/**
 * The duel by `hands` of FLYERS: `{ won, died, seconds, left (its hull's share), took (your harm by the gun of its pair it is likest), wake, met (main guns, seconds),
 * by (your harm by what of its struck you), last (what struck you last), firing, inReach (it in your gun's reach meanwhile), hurting (s), hard (how hardened its hull is then, summed), boosts (by reason), boosted (s), spent (s), answers (by name), close (share within 150), changes (s),
 * seen (share of the time it is on your screen, its cloak's few seconds not counted), sizes (its length on it, of the picture's height, every tenth of a second it is there), offs (how far it is then),
 * gone (each time it was off your screen, s), found (after each boost, how long till it is on it, s) }`.
 * landed, refused (what your hits were worth, and what of that its hull did not take).
 * `invincible`: you cannot die, so every flight runs its `seconds`. `hull`: another hull for it, `[points, knee, free]`.
 */
export function starwakeFight({ hands = 'average', seconds = 480, seed = 1, invincible = false, watch = null, hull = null, ...of } = {}) {
  const sim = starwakeSim({ ...of, seed }), p = sim.player, d = p.dmg, star = sim.starwake, foe = star.foe;
  const who = STAR_HANDS[hands] ? hand(STAR_HANDS[hands], seed) : OTHERS[hands](seed);
  sim.invincible = invincible;
  if (hull) Object.assign(foe.dmg, { hull: hull[0], hullMax: hull[0], staying: createStaying(hull[0], hull[1], [LAST.at], hull[2]) });
  const blows = blowsOn(sim), out = { by: {}, last: null, firing: 0, inReach: 0, hurting: 0, hard: 0, landed: 0, refused: 0, boosts: {}, boosted: 0, spent: 0, answers: star.answers.used, met: { main: [], second: [] }, changes: [], took: {}, wake: 0, close: 0, seen: 0, hid: 0, sizes: [], offs: [], gone: [], found: [] };
  let i = 0, searing = false, away = 0, since = null;
  for (; i * DT < seconds && !sim.mission.done && p.alive; i++) {
    const was = d.hull + d.shield, c = who.fly(sim), its = foe.dmg.hull, { heat, spare } = foe.dmg.staying;
    blows.before();
    sim.step(DT, c);
    const events = sim.drainEvents(), lost = was - d.hull - d.shield;
    who.saw(events);
    for (const ev of events) {
      if (ev.type === 'starwakeBoost' && ev.on) out.boosts[ev.why] = (out.boosts[ev.why] ?? 0) + 1;
      if (ev.type === 'starwakeArm') { out.met.main.push(ev.main); out.met.second.push(ev.second); out.changes.push(i * DT); }
      if (ev.type === 'starwakeSears') searing = true;
    }
    if (lost > 0) { const by = searing ? 'wake' : star.gun.main; out.took[by] = (out.took[by] ?? 0) + lost; }
    if (lost > 0) { out.last = blows.after(events); out.by[out.last] = (out.by[out.last] ?? 0) + lost; }
    if (c.fire) { out.firing += DT; if (foe.flight.position.distanceTo(p.flight.position) < p.primary.shot.life * p.primary.shot.speed) out.inReach += DT; }
    const refuses = refusal(foe.dmg.staying, heat, spare);
    out.landed += refuses.landed;
    out.refused += refuses.refused;
    if (foe.dmg.hull < its) { out.hurting += DT; out.hard += DT * hardness(foe.dmg.staying); }
    searing = false;
    if (foe.cloaked) out.hid += DT;
    if (foe.flight.boosting) out.boosted += DT;
    if (star.drive.spent) out.spent += DT;
    if (foe.flight.position.distanceTo(p.flight.position) < 150) out.close += DT;
    const size = sizeOf(p, foe);
    watch?.(sim, size, who.breaks?.(), events);
    if (size > 0) {
      out.seen += DT;
      if (i % 6 === 0) { out.sizes.push(size); out.offs.push(foe.flight.position.distanceTo(p.flight.position)); }
      if (away > 0) out.gone.push(away);
      if (since !== null) out.found.push(since);
      away = 0;
      since = null;
    } else away += DT;
    if (since !== null) since += DT;
    if (events.some((ev) => ev.type === 'starwakeBoost' && !ev.on)) since = 0;
  }
  const time = i * DT;
  return { ...out, won: sim.mission.done, died: !p.alive, seconds: time, close: out.close / time, seen: out.seen / Math.max(time - out.hid, DT), left: sim.mission.done ? 0 : foe.dmg.hull / foe.dmg.hullMax, done: foe.dmg.hullMax * (1 - foe.dmg.hull / foe.dmg.hullMax), yours: d.hullMax + d.shieldMax };
}
