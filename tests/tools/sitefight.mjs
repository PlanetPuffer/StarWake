// What a planet's ground guns land on a pilot who flies at them, and how long its sites take to clear, with the stand-ins
// (gen/sites.js STAND_INS) as a run deals them and with the guards they stand in for, surface by surface:
//
//   node tests/tools/sitefight.mjs [--guards dealt,plain,all:popup,none:flak] [--sectors 5,7,9,12] [--hands average,good]
//     [--biomes rocky,ice,desert] [--seeds n] [--from n] [--heed] [--wing] [--flit] [--leave repairrig]
//
// `--guards`: `dealt`, as a run has them; `plain`, each stand-in turned back into its kin, or `plain:<role>+<role>` those
// alone (what a build that adds them has before and after); `all:<role>`, every guard of
// that role's kin turned into it, `none:<role>` every one of them gone: the one gun's own worth, with less noise.
// The pilot (scripted hands, handskit.js HANDS) dives at the nearest ground target it can hit from PAST away, breaks off
// ABOUT away, climbs out and comes round again; `--heed`: it turns as a pop-up gun's barrel stops, for a flak
// battery's gap, up out of a rocket carrier's lanes and away from where a smoke gun's bomb will burst; `--wing`: a beacon's wing flies with it;
// `--flit`: it goes for another at every pass, finished or not; `--leave <role>`: it never goes for that one. The fliers are cleared away and its hull never runs out, so
// what lands is counted whole. Prints, a line for each: seconds to clear the targets (CAP where it never did, and how many
// did), what the guns land on it in all and a minute, the repairs a flight begun by its rigs, and by gun the
// damage each lands a minute with you in 700 of it, and how long it lasts from your first hit. Every row but the first is
// then set against the first, flight by flight, with the standard error, and what each gun lands in a flight likewise.
import { Vector3 } from 'three';
import { createRng } from '../../src/core/rng.js';
import { STAND_INS } from '../../src/gen/sites.js';
import { leadTarget } from '../../src/sim/ai.js';
import { REPAIR } from '../../src/sim/groundcrew.js';
import { forwardOf } from '../../src/sim/flight.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { HANDS } from '../handskit.js';
import { DT } from '../simkit.js';

const CRASH = 1000; // a loss this great in a step is the ground's
const PAST = 420, ABOUT = 130, CAP = 420, DEG = Math.PI / 180, UP = new Vector3(0, 1, 0), NEAR = 700;
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const list = (name, fallback) => opt(name, fallback).split(',');
const heed = args.includes('--heed'), wing = args.includes('--wing'), flit = args.includes('--flit'), leave = opt('leave', '');
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The sim's guards changed as `how` says, each where it stood. */
function deal(sim, how) {
  const [what, role] = how.split(':');
  for (const e of [...sim.enemies]) {
    if (!e.alive || !e.grounded || e.objective || !e.up) continue;
    const as = what === 'plain' ? (!role || role.split('+').includes(e.role)) && STAND_INS[e.role]?.for : what === 'dealt' ? null : (STAND_INS[e.role]?.for ?? e.role) === (STAND_INS[role]?.for ?? role) ? role : null;
    if (!as || (as === e.role && what !== 'none')) continue;
    e.alive = false;
    if (what !== 'none') sim.spawnGround(as, e.flight.position.x, e.flight.position.z, e.id * 7919, { objective: false, guard: true });
  }
}

function fly(biome, sector, seed, hands, how) {
  const { wander, lag, cone, reach, level } = HANDS[hands];
  const sim = createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0 }, loadout: mergeLoadout({ primary: { id: 'pulse', level }, secondaries: [], shield: { id: 'standard', level }, modules: [] }) });
  deal(sim, how);
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e6; // nothing downs it, the ground included
  const p = sim.player, f = p.flight, rng = createRng(seed).fork('sitefight'), phase = [0, 1, 2, 3].map(() => rng.range(0, 6.28));
  const want = new Vector3(), aim = forwardOf(f.quaternion, new Vector3()), rel = new Vector3(), side = new Vector3(), nose = new Vector3(), out = new Vector3();
  const by = {}, tally = (role) => (by[role] ??= { landed: 0, near: 0, falls: 0, lasts: 0 }), hitAt = new Map();
  const rigs = sim.enemies.filter((e) => e.role === 'repairrig');
  let foe = null, last = null, away = false, taken = 0, mends = 0, turnTill = 0, clear = null;
  const covered = (e) => sim.domes.some((d) => d.up && flat(d.center, e.flight.position) < d.radius && !d.sources?.some((s) => s.id === e.id && flat(d.center, e.flight.position) > d.radius));
  for (let i = 0; i < CAP / DT; i++) {
    for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false;
    if (wing && !sim.wing.some((w) => w.alive)) sim.callWing();
    if (!sim.enemies.some((e) => e.alive && e.objective)) { clear = sim.time; break; }
    const dist = (e) => e.flight.position.distanceTo(f.position);
    if (!foe?.alive || (away && i % 60 === 0)) {
      foe = null;
      for (const e of sim.enemies) if (e.alive && e.grounded && !e.friendly && e !== last && e.role !== leave && !covered(e) && (!foe || dist(e) < dist(foe))) foe = e;
      foe ??= last?.alive ? last : null; // the only one left
    }
    if (!foe) break;
    const d = dist(foe);
    if (d < ABOUT) {
      if (!away && flit) last = foe;
      if (!away) out.copy(f.velocity).setY(0).normalize().applyAxisAngle(UP, rng.range(-0.8, 0.8)).setY(0.45).normalize();
      away = true;
    } else if (d > PAST) away = false;
    if (away) want.copy(out);
    else {
      if (!leadTarget(f.position, foe.flight.position, rel.copy(f.velocity).negate(), TUNING_DEFAULTS.boltSpeed, want)) want.copy(foe.flight.position);
      want.sub(f.position).normalize();
    }
    side.crossVectors(want, UP).normalize();
    const wave = (a, b, k) => (Math.sin(a * sim.time + phase[k]) + Math.sin(b * sim.time + phase[k + 1])) / 2;
    if (!away) want.addScaledVector(side, Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(UP, Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    if (heed) {
      for (const e of sim.enemies) {
        if (!e.alive || (e.ai.marks && Object.values(e.ai.marks).some((m) => m.on))) continue;
        if (e.role === 'popup' && e.ai.locked && turnTill < sim.time) { turnTill = sim.time + 0.9; out.copy(forwardOf(f.quaternion, nose)).applyAxisAngle(UP, 0.7); }
        if (e.role === 'rocketcarrier' && e.ai.mode === 'fire' && e.ai.sent < 2 && turnTill < sim.time) { turnTill = sim.time + 1.2; out.copy(forwardOf(f.quaternion, nose)).applyAxisAngle(UP, 0.4).setY(Math.abs(nose.y) + 0.5).normalize(); }
        if (e.role === 'smokegun' && e.ai.place?.by === 'you' && e.ai.mode === 'marked' && turnTill < sim.time) { // off the way it has marked, to the far side
          turnTill = sim.time + 1;
          out.copy(forwardOf(f.quaternion, nose));
          out.applyAxisAngle(UP, side.dot(rel.copy(e.ai.place.at).sub(f.position)) > 0 ? 0.6 : -0.6);
        }
        if (e.role === 'flakbattery' && e.ai.mode === 'light' && turnTill < sim.time) { // for the gap: the emptiest way to a side of the wall's middle
          turnTill = sim.time + 1.3;
          const across = side.clone(), room = (s) => Math.min(...e.ai.laid.marks.map((m) => m.distanceTo(rel.copy(e.ai.laid.at).addScaledVector(across, 34 * s))));
          out.copy(e.ai.laid.at).addScaledVector(across, 34 * (room(1) > room(-1) ? 1 : -1)).sub(f.position).normalize();
        }
      }
      if (turnTill > sim.time) want.copy(out);
    }
    let low = Infinity; // how high it will be over the ground on its way
    for (const t of [0, 0.4, 0.8, 1.3, 1.9]) low = Math.min(low, f.position.y + f.velocity.y * t - sim.terrain.surfaceAt(f.position.x + f.velocity.x * t, f.position.z + f.velocity.z * t));
    if (low < 30) want.setY(Math.max(want.y, low < 12 ? 1.5 : 0.5)).normalize();
    aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(want), hull = p.dmg.hull, shield = p.dmg.shield, hulls = new Map(sim.enemies.map((e) => [e, e.dmg.hull]));
    for (const e of sim.enemies) if (e.alive && e.grounded && dist(e) < NEAR) tally(e.role).near += DT;
    sim.step(DT, { aimDir: aim.clone(), aimUp: UP, throttle: 1, boost: false, fire: !away && turnTill <= sim.time && d < reach && off < cone * DEG, secondary: false, select: null });
    sim.drainEvents();
    const lost = Math.max(0, hull - p.dmg.hull) + Math.max(0, shield - p.dmg.shield);
    if (lost > 0 && lost < CRASH) {
      const who = sim.enemies.find((e) => e.id === sim.hurtYou.by && sim.hurtYou.at > sim.time - 2 * DT);
      if (who) taken += lost, tally(who.role).landed += lost; // (else the ground's, or the weather's)
    }
    mends = rigs.reduce((n, e) => n + REPAIR.charges - e.ai.left, 0);
    p.dmg.hull = p.dmg.hullMax;
    p.dmg.shield = p.dmg.shieldMax;
    for (const [e, was] of hulls) {
      if (e.dmg.hull < was && !hitAt.has(e)) hitAt.set(e, sim.time);
      if (was > 0 && !e.alive && hitAt.has(e)) { tally(e.role).falls++; tally(e.role).lasts += sim.time - hitAt.get(e); }
    }
  }
  return { clear: clear ?? CAP, done: clear !== null, taken, time: sim.time, by, mends };
}

/** How far `rows` stand from `were`, the same flights, in what `of` reads: the mean, and its standard error. */
function apart(rows, were, of) {
  const d = rows.map((r, i) => of(r) - of(were[i])), m = mean(d);
  return `${m < 0 ? '' : '+'}${m.toFixed(0)} (give or take ${Math.sqrt(mean(d.map((x) => (x - m) ** 2)) / d.length).toFixed(0)})`;
}

const seeds = Number(opt('seeds', 6)), from = Number(opt('from', 1)), mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
for (const hands of list('hands', 'average,good')) for (const sector of list('sectors', '5,7,9,12').map(Number)) {
  let first = null;
  for (const how of list('guards', 'plain,dealt')) {
    const rows = [];
    for (const biome of list('biomes', 'rocky,ice,desert')) for (let seed = from; seed < from + seeds; seed++) rows.push(fly(biome, sector, seed, hands, how));
    const all = {};
    for (const r of rows) for (const [role, b] of Object.entries(r.by)) for (const k in b) (all[role] ??= { landed: 0, near: 0, falls: 0, lasts: 0 })[k] += b[k];
    const guns = Object.entries(all).filter(([, b]) => b.landed > 0 || b.falls).map(([role, b]) => `${role} ${(b.landed / (b.near / 60 || 1)).toFixed(1)}/min ${b.falls ? `${(b.lasts / b.falls).toFixed(1)} s` : ''}`).join(', ');
    console.log(`${hands.padEnd(7)} sector ${String(sector).padEnd(2)} ${how.padEnd(15)} clear ${mean(rows.map((r) => r.clear)).toFixed(0).padStart(3)} s (${rows.filter((r) => r.done).length}/${rows.length})  taken ${mean(rows.map((r) => r.taken)).toFixed(0).padStart(4)}, ${(mean(rows.map((r) => r.taken / r.time)) * 60).toFixed(1)}/min${rows.some((r) => r.mends) ? `, ${mean(rows.map((r) => r.mends)).toFixed(1)} mends` : ''}  ${guns}`);
    if (first) console.log(`${' '.repeat(11)}against ${first.how}, flight by flight: clear ${apart(rows, first.rows, (r) => r.clear)} s, taken ${apart(rows, first.rows, (r) => r.taken)}: ${[...new Set([...first.rows, ...rows].flatMap((r) => Object.keys(r.by)))].map((role) => [role, apart(rows, first.rows, (r) => r.by[role]?.landed ?? 0)]).filter(([, d]) => !d.startsWith('+0 ')).map(([role, d]) => `${role} ${d}`).join(', ')}`);
    first ??= { how, rows };
  }
}
