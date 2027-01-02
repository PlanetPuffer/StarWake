// How strong the rogues' cruiser is (sim/roguecruiser.js), flown by scripted pilots with their own hulls (tests/handskit.js), in two ways.
// In the sectors it comes to: the same sectors with it and without it, from the wave it comes in on to the end: won, died, how often it is destroyed or gets
// away, how long it stood, and by the stage it was in what it did to you. And --held: the ship alone in empty space, held in each of its stages, whole, for so
// long: harm a minute, attacks a minute, the share that land, the most one did, by attack. For a change to its hull, its rests, its attacks or their choice.
//   node tests/tools/roguecruiserfight.mjs [--sectors 7,9,12] [--hands weak,average,good] [--ways raid,edge] (how it comes) [--seeds 48] [--from 1] [--whole] (every wave, not from the one it comes in on)
//     [--dodge] (they pull up or down out of what is laid on them, as a person does; without, they never dodge) [--wing 0] [--aim all|hull|engines|guns] (what of it they shoot; `engines`: those till two are off and it cannot leave, then all) [--without 0] (only those with it) [--rival hegemony] (that navy's cruiser instead, in its own space, not the Compact's: they fly for it; without: broken up as it comes) [--rows] (a line a fight)
//     [--back 0,1:explosive,3:explosive] (its meetings: how often it has got away and what it is plated against, `:none` for nothing; the same sectors for each) [--guns pulse,rail,beamcarbine] [--second seeker|penetrator|none]
// --by: each stage's attacks by kind, and in real flights what it did with its time by how much it had left to fight with.
//   node tests/tools/roguecruiserfight.mjs --held [--stages 1,2,3] [--pilots straight,circles,weaves,weak,average,good] [--sectors 9] (whose harm and weapons it has) [--seeds 8] [--seconds 150] [--dodge] [--by] [--back 0] [--guns pulse]
//     [--gear half|full] (either way: a whole outfit of tests/gearkit.js for every hand instead of their own level's, all of it used; `--guns` then only for another gun than its own; says too when it lost its engines and its guns)
import { Vector3 } from 'three';
import { forwardOf, rightOf, upOf } from '../../src/sim/flight.js';
import { shipHit } from '../../src/sim/boss.js';
import { ITEMS } from '../../src/sim/arsenal.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { SHEATH_FROM, createRun, difficulty, sectorOptions } from '../../src/sim/run.js';
import { FRESH, mergeSheath } from '../../src/sim/roguecruiserback.js';
import { STAGES, stageOf } from '../../src/sim/roguecruiserguns.js';
import { PEAKS } from '../../src/gen/roguecruiserplan.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { DT, controls, openSpace } from '../simkit.js';
import { boltOf, geared, usesAll } from '../gearkit.js';
import { HANDS, matesAt, shooter, squadronSim } from '../handskit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(','), flag = (name) => args.includes(`--${name}`);
const SEEDS = +opt('seeds', flag('held') ? 8 : 48), FROM = +opt('from', 1), WING = +opt('wing', 0), AIM = opt('aim', 'all'), DODGE = flag('dodge'), RIVAL = opt('rival', null), SECOND = opt('second', 'seeker'), GEAR = opt('gear', null);
// It comes to no sector below SHEATH_FROM, and the search for a seed it comes to would never end.
const early = flag('held') || RIVAL ? [] : list('sectors', '7,9,12').filter((n) => +n < SHEATH_FROM);
if (early.length) { console.error(`--sectors ${early.join(',')}: it comes only from sector ${SHEATH_FROM} on`); process.exit(2); }
await holdSlot();
const CAP = 600, LANDS = 3; // sim seconds a fight is given; and so long after an attack is over what it threw may still land
/** The hands of tests/tools/crescentfight.mjs, and how they dodge (--dodge): so long after a thing is laid on them (seconds), this share of the time. */
const PILOTS = {
  weak: { ...HANDS.average, level: 1, wander: 2, lag: 0.16, reach: 500, late: 0.6, sees: 0.35 }, average: { ...HANDS.average, late: 0.4, sees: 0.65 }, good: { ...HANDS.good, late: 0.25, sees: 0.9 },
};
/** Those who only fly, in the ship of the average hand. */
const FLIERS = {
  straight: () => ({ throttle: 1 }),
  circles: (sim) => ({ throttle: 1, aimDir: round(sim, 0.5, 0) }),
  weaves: (sim) => ({ throttle: 1, aimDir: round(sim, 0.4 * Math.sin(sim.time * 0.7), 0.35 * Math.sin(sim.time * 0.43)) }),
};
const _nose = new Vector3(), _right = new Vector3(), _up = new Vector3(), _ahead = new Vector3(), _off = new Vector3();
function round(sim, side, over) {
  const q = sim.player.flight.quaternion;
  return forwardOf(q, new Vector3()).addScaledVector(rightOf(q, _right), side).addScaledVector(upOf(q, _up), over).normalize();
}
/** A meeting of --back, `<times away>[:<kind>]`. */
function memoryOf(said) {
  const [times, kind] = said.split(':'), back = mergeSheath({ escapes: times, plated: kind });
  if (String(back.escapes) !== times || (kind && kind !== 'none' && back.plated !== kind)) throw new Error(`--back ${said}: 0 to 3, and :energy, :kinetic, :explosive, :acid or :none`);
  return back;
}

/** `pilot` with its eyes open: it does not fly into it, it shoots its hull as well as its parts (`AIM`), and with DODGE pulls out of what is laid on it. */
function awake(pilot, who, seed) {
  let away = 0, hull = null, turn = seed * 7919, wait = 0, pull = 0, last = -1;
  const chance = () => ((turn = (turn * 1103515245 + 12345) % 2147483648) / 2147483648), dir = new Vector3();
  return (sim) => {
    const c = sim.waveCruiser, f = sim.player.flight;
    if (!c?.alive || !c.arms) return pilot(sim);
    hull ??= { alive: true, role: 'gunboat', flight: c.flight, radius: 20, dmg: c.dmg };
    const aim = AIM === 'engines' && c.parts.filter((e) => e.role === 'sheathengine' && e.alive).length < 2 ? 'all' : AIM;
    const parts = aim === 'all' ? () => true : (e) => e.mount?.host !== c || e.role === (aim === 'engines' ? 'sheathengine' : aim === 'guns' ? 'sheathgun' : '');
    const does = pilot(Object.create(sim, { enemies: { value: [...sim.enemies.filter(parts), ...(aim === 'all' || aim === 'hull' ? [hull] : [])] } }));
    away -= DT; pull -= DT;
    _ahead.copy(f.position).addScaledVector(f.velocity, 1.6);
    if (away <= 0 && shipHit(c, f.position, _ahead, 45, 1) !== null) {
      away = 2;
      _off.copy(f.position).sub(c.flight.position).normalize().addScaledVector(rightOf(f.quaternion, _ahead), 0.8).normalize();
    }
    if (DODGE && c.arms.yours && c.arms.now.length) {
      const laid = c.arms.row.laid || c.fly.charging || c.arms.lines.some((l) => l.phase === 'hold' || l.phase === 'laid');
      if (laid && last !== c.arms.count) {
        last = c.arms.count;
        wait = chance() < who.sees ? who.late : -1;
      } else if (wait > 0 && (wait -= DT) <= 0) {
        pull = 1.4;
        upOf(c.flight.quaternion, dir); // out of the plane its rows and fans lie in; from a charge, to the side you are on
        if (c.fly.charging) dir.crossVectors(forwardOf(c.flight.quaternion, _nose), dir);
        if (dir.dot(forwardOf(f.quaternion, _nose)) < 0) dir.negate();
      }
    }
    if (pull > 0) return { ...does, aimDir: dir.clone(), fire: false, throttle: 1, boost: true };
    return away > 0 ? { ...does, aimDir: _off.clone(), fire: false, throttle: 1 } : does;
  };
}

/** What is left of it to fight with. */
const leftOf = (c) => { const n = c.parts.filter((p) => p.role === 'sheathgun' && p.alive).length; return n > 2 ? '3 to 6 guns' : n > 0 ? '1 or 2 guns' : !c.gone.has('prow') || PEAKS.some((p) => !c.gone.has(p.name)) ? 'no gun' : 'nothing'; };
/** What it does to you, by its stage: `each(sim, before)` after every step, `before` your hull and shield as it began. */
function watch() {
  const by = STAGES.map(() => ({ time: 0, harm: 0, n: 0, yours: 0, hit: 0, most: 0, kinds: {}, gap: 0, gaps: 0 }));
  let count = 0, now = null, over = 0, ended = null, was = false, idle = false, rest = 0;
  return { by, each(sim, before) {
    const c = sim.waveCruiser, d = sim.player.dmg, hurt = before - d.hull - d.shield;
    if (!c?.alive || !c.arms || !c.rogue || c.fly.leaving) return; // (going, it fires nothing)
    const s = by[stageOf(c)];
    s.time += DT;
    const left = leftOf(c), has = ((s.left ??= {})[left] ??= { time: 0, harm: 0, n: 0 });
    idle = !c.arms.now.length && (idle || (!was && c.arms.rest > rest)); // (its rest is over, and it has looked in vain for one to begin)
    rest = c.arms.rest;
    const does = left === 'nothing' ? 'has nothing left' : c.arms.now.length ? 'attacks' : c.fly.state !== 'glide' ? 'shut or opening' : idle ? 'finds none' : 'rests';
    for (const at of [s, has]) (at.spent ??= {})[does] = (at.spent[does] ?? 0) + DT;
    has.time += DT;
    if (c.arms.count !== count) {
      count = c.arms.count;
      if (now?.yours && now.harm > 0) now.in.hit++;
      now = { in: s, key: c.arms.last, yours: c.arms.yours, harm: 0 };
      s.n++; has.n++;
      if (ended !== null) { s.gap += sim.time - ended; s.gaps++; }
      if (now.yours) { s.yours++; (s.kinds[now.key] ??= { n: 0, hit: 0, harm: 0 }).n++; }
    }
    if (was && !c.arms.now.length) ended = sim.time;
    was = c.arms.now.length > 0;
    over = was ? 0 : over + DT;
    if (hurt <= 1e-6 || (sim.hurtYou.by !== c.id && !c.parts.some((p) => p.id === sim.hurtYou.by))) return;
    s.harm += hurt; has.harm += hurt;
    if (!now?.yours || over > LANDS) return void ((s.kinds['(other)'] ??= { n: 0, hit: 0, harm: 0 }).harm += hurt);
    const k = now.in.kinds[now.key];
    if (now.harm === 0) k.hit++;
    now.harm += hurt; k.harm += hurt;
    k.most = Math.max(k.most ?? 0, now.harm / (d.hullMax + d.shieldMax));
    now.in.most = Math.max(now.in.most, k.most);
  }, done() { if (now?.yours && now.harm > 0) now.in.hit++; now = null; } };
}
const add = (into, from) => { for (const [k, v] of Object.entries(from)) if (k === 'most') into.most = Math.max(into.most ?? 0, v); else if (typeof v === 'number') into[k] = (into[k] ?? 0) + v; else add(into[k] ??= {}, v); return into; };
const pc = (a, b) => (b ? Math.round((100 * a) / b) : 0), mid = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN);
const said = (s) => (s.time ? `${(s.harm * 60 / s.time).toFixed(0)} a min, ${(s.n * 60 / s.time).toFixed(1)} att/min, ${(s.gaps ? s.gap / s.gaps : 0).toFixed(1)} s between, ${pc(s.hit, s.yours)}% land of ${s.yours}, most ${pc(s.most, 1)}%` : '-');
const spends = (s) => Object.entries(s.spent ?? {}).map(([k, v]) => `${k} ${pc(v, s.time)}%`).join(', ');
const lefts = (s) => Object.entries(s.left ?? {}).map(([k, v]) => `${k}, ${pc(v.time, s.time)}% of it: ${(v.harm * 60 / v.time).toFixed(0)} a min, ${(v.n * 60 / v.time).toFixed(1)} att/min (${spends(v)})`).join('; ');
const kinds = (s) => Object.entries(s.kinds ?? {}).sort((a, b) => b[1].harm - a[1].harm).map(([k, v]) => `${k} ${v.n ? `${v.n}x ${pc(v.hit, v.n)}% ${(v.harm / v.n).toFixed(0)} most ${pc(v.most ?? 0, 1)}%` : `Σ${v.harm.toFixed(0)}`}`).join('; ');

const shipAt = (number, level, seed) => squadronSim({ side: 'compact', number, wing: 0, level, seed }).ship;
/** A scripted hand with `gun`: it leads by what that fires. */
const handOf = (who, gun, seed) => (GEAR ? usesAll(awake(shooter(who, seed, { hunts: true, bolt: boltOf(GEAR, gun) ?? TUNING_DEFAULTS.boltSpeed }), who, seed)) : awake(shooter(who, seed, { hunts: true, bolt: ITEMS[gun].speed ?? TUNING_DEFAULTS.boltSpeed }), who, seed));
/** What they fly in sector `number`, as createSim takes it. */
const fits = (number, level, seed, gun) => (GEAR ? geared(GEAR, { seed, gun }) : { ship: shipAt(number, level, seed), loadout: loaded(level, gun) });
const loaded = (level, gun) => { const item = (id) => ({ id, level }); return mergeLoadout({ primary: item(gun), secondaries: SECOND === 'none' ? [] : [item(SECOND)], shield: item('standard'), modules: [] }); };

/** It alone, held in stage `k` with nothing of it broken, round `who` for `seconds`. */
function held(k, who, number, seed, seconds, back, gun) {
  const p = PILOTS[who] ?? PILOTS.average;
  const sim = openSpace(createSim({ seed, environment: 'belt', tuning: { ...TUNING_DEFAULTS }, ...fits(number, p.level, seed, gun), raiders: 'rogue' }));
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  sim.difficulty = difficulty(number); // (empty space is no sector, and would hurt you by none's)
  const c = sim.callRogueCruiser(number, { back }), fly = FLIERS[who] ? (s) => controls(s, FLIERS[who](s)) : handOf(p, gun, seed), w = watch(), d = sim.player.dmg;
  const share = [0.9, 0.55, 0.28][k];
  for (let t = 0; t < seconds + 30; t += DT) {
    c.dmg.hull = share * c.dmg.hullMax;
    c.arms.fought = 0;
    for (const e of c.parts) e.dmg.hull = e.dmg.hullMax;
    d.hull = d.hullMax; d.shield = d.shieldMax;
    const before = d.hull + d.shield;
    sim.step(DT, fly(sim));
    sim.drainEvents();
    if (t > 30) w.each(sim, before);
  }
  w.done();
  return w.by[k];
}

/** `c` shot to pieces where it is, at once: a navy's cruiser cannot be left out of the wave it leads (--rival). */
function breakUp(sim, c) {
  const ahead = forwardOf(c.flight.quaternion, new Vector3()), pos = c.flight.position;
  sim.projectiles.spawn({ pos: pos.clone().addScaledVector(ahead, 200), vel: ahead.clone().multiplyScalar(-400).add(c.flight.velocity), damage: 1e7, owner: 'player', life: 2, radius: 0.6 });
}
/** The sector of `seed`, with it as `back` has it or (`spared`) as it would be without; null where a fresh one does not come by `way`. */
function sectorOf(number, hands, seed, way, spared, back, gun) {
  const { level } = PILOTS[hands], run = {
    ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], WING ? matesAt('compact', 'regular', WING, seed) : []), sector: number, boss: null, planet: false, twist: null, capital: null, battle: null,
    territory: RIVAL ? { kind: 'rival', sides: [RIVAL] } : { kind: 'border', sides: ['hegemony', 'bloom'] }, mix: WING ? { kind: 'squadron', role: 'attack', wing: WING } : { kind: 'solo' }, ...((spared || RIVAL) && { sheathFrom: Infinity }),
  }, made = (sheath) => createSim({ ...sectorOptions({ ...run, sheath }), tuning: { ...TUNING_DEFAULTS }, ...fits(number, level, seed, gun) });
  if (spared || RIVAL) return made(FRESH);
  const sim = made(FRESH);
  return sim.rogueCruiserDue !== way ? null : back.escapes ? made(back) : sim;
}
function flown(sim, hands, seed, gun, spared = false) {
  const who = PILOTS[hands], fly = handOf(who, gun, seed), p = sim.player, w = watch(), r = { came: null, down: null, gone: null, left: null, its: 0, others: 0, kinds: {}, hull: null, off: [], bare: null, met: null }; // `off`: when each engine went, after it came, and its hull then
  let from = flag('whole') ? 0 : null;
  for (let i = 0; i < CAP / DT && !sim.cleared && p.alive; i++) {
    if (from === null) { if (sim.phase === 'wave' && sim.waveIndex >= Math.floor(sim.waveTotal / 2)) from = sim.time; else sim.skipWave(); }
    const before = p.dmg.hull + p.dmg.shield;
    sim.hurtYou.by = -1;
    sim.step(DT, fly(sim));
    w.each(sim, before);
    const c = sim.waveCruiser;
    if (c?.rogue && r.came !== null && r.down === null && r.gone === null) {
      [r.hull, r.kinds] = [c.dmg.hull / c.dmg.hullMax, c.hurtBy.player];
      while (r.off.length < 3 - c.fly.engines) r.off.push([+(sim.time - r.came).toFixed(0), +r.hull.toFixed(2)]);
      if (!c.parts.some((e) => e.alive && e.role === 'sheathgun')) r.bare ??= sim.time - r.came; // its last gun off
      if (Object.keys(c.hurtBy.player).length) r.met ??= sim.time - r.came; // your first hit
      r[sim.hurtYou.by === c.id || c.parts.some((e) => e.id === sim.hurtYou.by) ? 'its' : 'others'] += Math.max(0, before - p.dmg.hull - p.dmg.shield);
    }
    if (RIVAL && sim.waveCruiser?.alive) { r.came ??= sim.time; if (spared) breakUp(sim, sim.waveCruiser); }
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'sheath' && ev.what === 'comes') r.came = sim.time;
      if (ev.type === 'sheath' && ev.what === 'leaves' && r.left === null) [r.left, r.fire, r.worn] = [sim.time, sim.waveCruiser.fly.fought, sim.waveCruiser.fly.worn];
      if (ev.type === 'sheath' && ev.what === 'gone') r.gone = sim.time;
      if (ev.type === 'cruiserDown') r.down = sim.time;
    }
  }
  w.done();
  r.end = r.down !== null ? 'destroyed' : r.gone !== null ? 'escaped' : !p.alive ? 'lost' : 'neither';
  return { ...r, by: w.by, for: (r.down ?? r.gone ?? sim.time) - r.came, won: sim.cleared && p.alive, died: !p.alive, time: sim.time - (from ?? 0), hurt: 1 - (p.alive ? p.dmg.hull / p.dmg.hullMax : 0) };
}

const MEETINGS = list('back', '0'), ARMS = GEAR && opt('guns', null) === null ? [undefined] : list('guns', 'pulse'), label = (said, gun) => `${MEETINGS.length > 1 || said !== '0' ? `back ${said} ` : ''}${ARMS.length > 1 || (gun ?? 'pulse') !== 'pulse' || SECOND !== 'seeker' ? `${gun}+${SECOND} ` : ''}`;
if (flag('held')) {
  for (const number of list('sectors', '9').map(Number)) for (const who of list('pilots', 'straight,circles,weaves,weak,average,good')) for (const k of list('stages', '1,2,3')) for (const met of MEETINGS) for (const gun of ARMS) {
    const all = {};
    for (let i = 0; i < SEEDS; i++) add(all, held(k - 1, who, number, FROM + i, +opt('seconds', 150), memoryOf(met), gun));
    console.log(`s${number} ${who.padEnd(8)} ${label(met, gun)}stage ${k}: ${said(all)}${flag('by') ? `\n     ${kinds(all)}` : ''}`);
  }
} else {
  for (const number of list('sectors', '7,9,12').map(Number)) for (const way of RIVAL ? [RIVAL] : list('ways', 'raid,edge')) for (const hands of list('hands', 'weak,average,good')) for (const meeting of MEETINGS) for (const gun of ARMS) {
    const runs = [], bare = [];
    for (let seed = FROM; runs.length < SEEDS; seed++) {
      const sim = sectorOf(number, hands, seed, way, false, memoryOf(meeting), gun);
      if (!sim) continue;
      const r = flown(sim, hands, seed, gun);
      runs.push(r);
      if (opt('without', '1') !== '0') bare.push(flown(sectorOf(number, hands, seed, way, true, FRESH, gun), hands, seed, gun, true));
      if (flag('rows')) console.log(`  ${seed}: ${JSON.stringify({ ...r, by: undefined })}${bare.length ? ` | ${JSON.stringify({ ...bare.at(-1), by: undefined })}` : ''}`);
    }
    const tell = (rs) => `won ${pc(rs.filter((r) => r.won).length, rs.length)}% died ${pc(rs.filter((r) => r.died).length, rs.length)}% time ${mid(rs.filter((r) => r.won).map((r) => r.time)).toFixed(0)} s`;
    const met = runs.filter((r) => r.came !== null), down = met.filter((r) => r.down !== null), all = {};
    for (const r of runs) add(all, r.by);
    console.log(`s${number} ${way} ${hands.padEnd(8)}${label(meeting, gun)}${tell(runs)}${bare.length ? ` | without: ${tell(bare)}` : ''} | it: met ${met.length}/${runs.length}, destroyed ${pc(down.length, met.length)}% after ${mid(down.map((r) => r.down - r.came)).toFixed(0)} s, ran ${pc(met.filter((r) => r.left !== null).length, met.length)}%, away ${pc(met.filter((r) => r.gone !== null).length, met.length)}%`);
    if (!RIVAL && met.length) {
      const share = (rs) => `${rs.length} ${pc(rs.length, met.length)}%`, sum = (f) => met.reduce((n, r) => n + f(r), 0), dealt = {};
      for (const r of met) add(dealt, r.kinds);
      console.log(`     first of these, of ${met.length}: ${['destroyed', 'escaped', 'lost', 'neither'].map((end) => { const rs = met.filter((r) => r.end === end); return `${end} ${share(rs)}${rs.length ? ` at ${mid(rs.map((r) => r.for)).toFixed(0)} s${end === 'destroyed' ? '' : `, its hull at ${pc(mid(rs.map((r) => r.hull)), 1)}%`}` : ''}`; }).join(' | ')}`
        + ` | harm to you while it stood: ${pc(sum((r) => r.its), sum((r) => r.its + r.others))}% its own | yours to it: ${Object.entries(dealt).sort((a, b) => b[1] - a[1]).map(([kind, n]) => `${kind} ${pc(n, Object.values(dealt).reduce((a, b) => a + b))}%`).join(', ')}`);
    }
    if (GEAR && met.length) {
      const at = (f) => { const xs = met.map(f).filter((x) => x !== null && x !== undefined); return `${mid(xs).toFixed(0)} s in ${xs.length}`; };
      console.log(`     ${GEAR}, of ${met.length}, middle: your first hit ${at((r) => r.met)}, one engine off ${at((r) => r.off[0]?.[0])}, two (it cannot leave) ${at((r) => r.off[1]?.[0])}, its last gun ${at((r) => r.bare)}, destroyed ${at((r) => r.down && r.down - r.came)}; it did you ${mid(met.map((r) => r.its)).toFixed(0)}, others meanwhile ${mid(met.map((r) => r.others)).toFixed(0)}, your hull left at the sector's end ${(100 * (1 - mid(met.map((r) => r.hurt)))).toFixed(0)}%`);
    }
    for (const k of [0, 1, 2]) console.log(`     stage ${k + 1}: ${((all[k].time ?? 0) / runs.length).toFixed(0)} s a fight, ${said(all[k])}${flag('by') ? `\n        ${lefts(all[k])}\n        ${kinds(all[k])}` : ''}`);
  }
}
