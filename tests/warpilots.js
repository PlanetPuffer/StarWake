// A battle on the ground (src/sim/groundwar.js) flown to its end by scripted hands, for the limits of the ground war design's §10:
// tests/tools/warfight.mjs measures them, tests/frontbands.test.js holds them. How they aim and break off is as over your base (basepilots.js). Not a test file itself.
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { leadTarget, targetable } from '../src/sim/ai.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { forwardOf } from '../src/sim/flight.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { AIR, CLOSING, EASE, GROUND, HANDS, HOLDS, JINK, STRUCK } from './basepilots.js';
import { fitted, warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const DEG = Math.PI / 180, UP = new Vector3(0, 1, 0);
/** What they go for first: a foe counts as this many times as far off. The post that is to fall next, a dropship with its load aboard, the vehicles; whoever flies only while near; past the post that is next, half as readily. */
const WANT = Object.freeze({ stand: 0.6, dropship: 0.4, vehicle: 0.8, near: 1.2, flier: 5, past: 2, crawler: 3 });
const NEAR = 250, KEEP = 0.6;      // units; they change to another only when it is this much nearer
const LOW = 35, LOWEST = 15;       // units over the ground
const LEVEL_TURN = 80 * DEG, LEVEL_UNDER = 250;
/** One who never comes lower than `floor`: they fly over `at` high, dive steeply at what is this near from above (`dives`, along the ground), since a bolt reaches some 460 units and what their own speed adds, pull out as `ahead` seconds more would have them at the floor or they are this near it (`off`), and come round for the next from so far on (`from`, along the ground). */
const HIGH = Object.freeze({ floor: 300, at: 500, dives: 300, ahead: 0.9, off: 200, from: 330, reach: 560, most: 9 });
const ROUND = Object.freeze({ out: 200, up: 130, far: 0.35 });
/** What each goes for: all there is; nothing (`idle`, going round over the front; `away`: out of all reach); only stands, vehicles or fliers; all of it from over 300 up; the walker too, once it is out. */
export const PLANS = Object.freeze(['all', 'idle', 'away', 'stands', 'vehicles', 'fliers', 'high', 'walker']);

/** The controls of a shooting hand (duelkit.js HANDS) over a battle, a step at a time, by `plan` (PLANS). */
export function warrior({ wander, lag, cone, reach }, seed, plan = 'all') {
  const rng = createRng(seed).fork('war hands'), phase = [0, 1, 2, 3].map(() => rng.range(0, 2 * Math.PI)), high = plan === 'high';
  const want = new Vector3(), aim = new Vector3(), rel = new Vector3(), side = new Vector3(), nose = new Vector3(), out = new Vector3(), clean = new Vector3(), square = new Vector3();
  let foe = null, away = 0, started = false, jink = 0;
  return (sim) => {
    const p = sim.player, f = p.flight, t = sim.time, g = sim.groundFight, { at, places } = { at: g.field.at, places: g.places }, dist = (e) => e.flight.position.distanceTo(f.position);
    const next = places.find((q) => q.side === g.theirs && (q.gun?.alive || q.bunker?.alive)), beyond = next ? next.u + 150 : Infinity;
    const kindOf = (e) => (e.mount ? null : e.role === 'dropship' ? 'dropship' : !e.grounded ? 'flier' : e.role === 'flak' || places.some((q) => q.bunker === e) ? 'stand' : g.crawlers.some((c) => c.ship === e) ? 'crawler' : 'vehicle');
    /** How far off `e` counts as, or Infinity for what they leave be. */
    function worth(e) {
      const walks = e.role.startsWith('walker'), kind = kindOf(e);
      if (walks) return plan === 'walker' && sim.walker.army.out ? 0.5 * dist(e) : Infinity;
      if (!kind || plan === 'none' || (plan === 'stands' && kind !== 'stand') || (plan === 'vehicles' && kind !== 'vehicle') || (plan === 'fliers' && kind !== 'flier' && kind !== 'dropship')) return Infinity;
      const d = dist(e);
      if (kind === 'flier') return d * (d < NEAR || plan === 'fliers' ? WANT.near : WANT.flier);
      const u = at.u(e.flight.position.x, e.flight.position.z), near = high && kind !== 'dropship' ? Math.max(50, d - HIGH.floor) : d; // (from so high all that stands on the ground is far off: by the low hand's count they would leave it for whoever flies)
      return near * WANT[kind] * (u > beyond && kind !== 'dropship' ? WANT.past : 1);
    }
    if (foe && (!foe.alive || !targetable(foe) || worth(foe) === Infinity)) [foe, away] = [null, 0];
    if (!away || !foe) for (const e of sim.enemies) if (e.alive && !e.friendly && targetable(e) && worth(e) < (foe ? KEEP * worth(foe) : Infinity)) foe = e;
    let d = Infinity;
    if (foe) {
      const pass = foe.grounded || foe.flight.position.y - sim.terrain.surfaceAt(foe.flight.position.x, foe.flight.position.z) < 40 ? GROUND : AIR;
      d = dist(foe);
      const flat = Math.hypot(foe.flight.position.x - f.position.x, foe.flight.position.z - f.position.z), up = f.position.y - sim.terrain.surfaceAt(f.position.x, f.position.z);
      const dives = high && foe.grounded;
      if (dives) {
        if (!away && (d < HIGH.off || up + HIGH.ahead * f.velocity.y < HIGH.floor)) { out.copy(f.velocity).setY(0).normalize().setY(0.7).normalize(); away = HIGH.most; }
        away = flat > HIGH.from && up > HIGH.at - 40 ? 0 : Math.max(0, away - DT);
      } else if (d < pass.off * (reach < 450 ? 0.6 : 1) && (pass !== AIR || rel.copy(foe.flight.position).sub(f.position).normalize().dot(f.velocity) - rel.dot(foe.flight.velocity) > CLOSING)) {
        if (!away) out.copy(f.velocity).setY(0).normalize().applyAxisAngle(UP, rng.range(-0.8, 0.8)).setY(foe.grounded ? 0.45 : 0.1).normalize();
        away ||= pass.most ?? 6;
      }
      if (!dives) away = d > pass.from ? 0 : Math.max(0, away - DT);
      if (p.hasLead && p.target === foe) want.copy(p.lead);
      else if (!leadTarget(f.position, foe.flight.position, rel.copy(foe.flight.velocity).sub(f.velocity), TUNING_DEFAULTS.boltSpeed, want)) want.copy(foe.flight.position);
      want.sub(f.position).normalize();
      if (dives && !away && flat > HIGH.dives) want.setY(0).normalize().setY((HIGH.at - up) / 150).normalize(); // (over to it first)
    } else { // nobody to fight: round over the front
      const a = t * ROUND.far, u = (g.armies[0].fore + places.at(-1).u - g.armies[1].fore) / 2 - 100 + ROUND.out * Math.cos(a), v = ROUND.out * Math.sin(a), x = at.x(u, v), z = at.z(u, v);
      want.set(x, sim.terrain.surfaceAt(x, z) + (high ? HIGH.at : ROUND.up), z).sub(f.position).normalize();
    }
    if (away) want.copy(high && foe?.grounded && f.position.y - sim.terrain.surfaceAt(f.position.x, f.position.z) > HIGH.at ? out.setY(0).normalize() : out);
    if (jink <= -HOLDS && p.dmg.shield <= 0 && t - sim.hurtYou.at < STRUCK) {
      const by = sim.enemies.find((e) => e.id === sim.hurtYou.by);
      if (by) {
        rel.copy(by.flight.position).sub(f.position).normalize();
        square.copy(f.velocity).addScaledVector(rel, -f.velocity.dot(rel)).setY(0.2 * f.velocity.length()).normalize();
        jink = JINK;
      }
    }
    jink -= DT;
    if (jink > 0) want.copy(square);
    const flat = Math.hypot(f.velocity.x, f.velocity.z), turn = Math.atan2(f.velocity.x * want.z - f.velocity.z * want.x, f.velocity.x * want.x + f.velocity.z * want.z);
    if (flat > 1 && Math.abs(turn) > LEVEL_TURN && f.position.y - sim.terrain.surfaceAt(f.position.x, f.position.z) < LEVEL_UNDER) { // to what is behind them they come round level: the short way is nose down, into the ground
      rel.set(f.velocity.x / flat, 0, f.velocity.z / flat);
      want.copy(rel).multiplyScalar(Math.cos(LEVEL_TURN)).addScaledVector(side.set(-rel.z, 0, rel.x), Math.sign(turn) * Math.sin(LEVEL_TURN));
    }
    clean.copy(want);
    side.crossVectors(want, UP).normalize();
    const wave = (a, b, k) => (Math.sin(a * t + phase[k]) + Math.sin(b * t + phase[k + 1])) / 2;
    if (!away && jink <= 0) want.addScaledVector(side, Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(UP, Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    let least = Infinity;
    for (const s of high ? [0, HIGH.ahead / 2, HIGH.ahead] : [0, 0.4, 0.8, 1.3, 1.9, 2.5]) least = Math.min(least, f.position.y + f.velocity.y * s - (sim.terrain.air ?? sim.terrain).surfaceAt(f.position.x + f.velocity.x * s, f.position.z + f.velocity.z * s));
    const floor = high ? HIGH.floor : LOW;
    if (least < floor) want.setY(Math.max(want.y, least < floor - LOW + LOWEST ? 1.5 : 0.5)).normalize();
    if (!started) forwardOf(f.quaternion, aim);
    started = true;
    aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
    const range = high && foe?.grounded ? HIGH.reach : reach, off = forwardOf(f.quaternion, nose).angleTo(clean), s = p.secondaries[p.selected], on = foe && !away && jink <= 0 && d < range;
    return controls(sim, { aimDir: aim.clone(), aimUp: UP, throttle: 1, brake: Boolean(on && d < EASE.within && off < cone * DEG && f.velocity.length() > EASE.to), boost: jink > 0 || (foe !== null && d > 700), fire: Boolean(on && off < cone * DEG), secondary: Boolean(on && s?.phase !== 'locked') });
  };
}

/** What is about in a battle now, for how full it looks: the vehicles alive of yours and of theirs, the places those take, and the shots in the air, shells and missiles among them. */
function aboutNow(sim) {
  let shots = 0;
  for (const pool of [sim.projectiles, sim.ordnance]) pool.forEachActive(() => { shots++; });
  const up = sim.groundFight.armies.map((a) => a.driven.list.filter((v) => v.ship.alive));
  return { n: up.map((l) => l.length), places: up.map((l) => l.reduce((n, v) => n + v.counts, 0)), shots };
}
/** Which navy flies, by seed: both. */
const SIDES = ['compact', 'hegemony'];
/**
 * One battle to its end: `hands` (weak, average or good) by `plan`, in ship `hull` with first gun `gun`, all of it at `level` (the hands' own by default), alone or with a beacon's `wing`; `walker`: a great walker leads theirs, as from sector 5 it does.
 * `hired`: a pilot of no side flies it for the navy the seed would have them of. What came of it: `won`, `died`, `killer`, `seconds`, those of them its `ground` took and those its `last` fliers did after it, once it was won (null of a ground not won; src/sim/lastfliers.js), `dry`, `low` (the least shield and hull left, of the whole), `taken` (hull and shield lost a minute), the shares of their force broken by `you`, `wing` and `army`, `lost` (your army's vehicles), `held` (places yours at the end), `fell` (places that fell, `{ t, yours }`), `seen` (`aboutNow`, each second).
 */
export function flyFront({ role = 'attack', sector = 5, seed = 1, hands = 'average', plan = 'all', hull = 'wayfarer', gun = 'pulse', secondary = 'seeker', level = HANDS[hands].level, wing = false, walker = true, above = null, biome = 'desert', seconds = 900, watch = null, hired = false }) {
  const side = SIDES[seed % 2], fit = fitted(level, { primary: gun, secondary }), start = startingProgress(seed);
  const ship = shipStats({ ...start, side: hired ? null : side, fleet: { ...start.fleet, [hull]: { secondarySlots: 1, moduleSlots: 1, tracks: Object.fromEntries(trackIds(hull).map((k) => [k, level])) } } }, hull);
  const sim = warSim({ role, sector, seed, side, walker, above, biome, forces: null, ...fit, ship, hired: hired ? side : null }), { groundFight: g, player: p } = sim, h = HANDS[hands], sits = plan === 'idle' || plan === 'away';
  const fly = sits ? null : warrior({ ...h, reach: Math.min(h.reach, ITEMS[gun].base.longRange ?? ITEMS[gun].base.range ?? Infinity) }, seed, plan), idle = plan === 'idle' ? warrior(h, seed, 'none') : null;
  const out = { seed, low: 1, taken: 0, seconds: 0, ground: 0, fell: [], lost: 0 }, mine = new Set(), seen = [], whole = p.dmg.hullMax + p.dmg.shieldMax;
  sim.invincible = plan === 'away';
  if (wing) { sim.callWing(); sim.beacon.left = seconds; }
  for (; out.seconds < seconds && p.alive && !g.over; out.seconds += DT) {
    if (plan === 'away') { p.flight.position.set(0, 1100, 0); p.flight.velocity.set(0, 0, 0); }
    const had = p.dmg.hull + p.dmg.shield, decided = g.ended;
    sim.step(DT, fly ? fly(sim) : idle ? { ...idle(sim), fire: false, secondary: false } : controls(sim));
    out.taken += Math.max(0, had - p.dmg.hull - p.dmg.shield);
    out.low = Math.min(out.low, Math.max(0, p.dmg.hull + p.dmg.shield) / whole);
    if (!decided) out.ground += DT;
    for (const e of sim.drainEvents()) if (e.type === 'placeTaken' && !decided) out.fell.push({ t: Math.round(sim.time), n: e.n, yours: e.by === g.yours });
    for (const v of g.armies[0].driven.list) mine.add(v.ship);
    if (sim.time >= seen.length) seen.push(aboutNow(sim));
    watch?.(sim, out);
  }
  for (const e of mine) if (!e.alive) out.lost++;
  if (g.over && p.alive) sim.step(DT, controls(sim)); // (the sector's clear is paid a step after)
  const { broken, force } = g.reckoning;
  return { ...out, seen, paid: Math.round(sim.score / 10), won: g.over === 'won', last: g.ended === 'won' ? out.seconds - out.ground : null, stuck: p.alive && !g.over, died: !p.alive, killer: p.alive ? null : sim.enemies.find((e) => e.id === sim.hurtYou.by)?.role ?? 'crash', dry: g.reckoning.dry, taken: (60 * out.taken) / out.seconds, you: broken.you / force, wing: broken.wing / force, army: broken.army / force, held: g.places.filter((q) => q.side === g.yours).length };
}
