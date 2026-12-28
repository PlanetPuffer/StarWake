// What the Starwake's own ability (sim/starfall.js) is worth, flown by scripted hands, seed by seed beside the same ship
// without it, and where the shots of its shells go.
//
//   node tests/tools/starfall.mjs [--guns pulse,scatter,...] [--hands good|average|weak] [--levels 1,3,5] [--sectors 4,8,12] [--boss dreadnought] [--seeds 6] [--from 1] [--set '{"harm":[1.1,1.3]}'] [--hand plain]
//
// For each gun, a line for each level:
// - what the enemies lose a second, beside without it, with one standard error (each seed left out in turn);
// - the same by its own harm: what its shells took, less what the gun does without it in the seconds the same hands would
//   have held one. Chance moves this far less, but it leaves out what a foe gone sooner spares you.
//   The difficulty model's FALL (tests/curvekit.js) is set by it;
// - how long it stood ready and unused in a fight, and how much of that with their target out of reach;
// - what a shell took, in seconds of what the gun does over a whole fight;
// - of the harm in a shell, the share a foe took, that was more than the foe it met had left, that found its foe dead and
//   nobody after it, that missed one alive, and that was let go at nobody. A shot that goes through several counts at the first.
// The last lines have the mean over the guns, and each level's step over the one before with one standard error of the step itself. `--boss`: each sector is that boss's fight. `--set`: the ability's own numbers, in memory only
// (`[a, b]`: at levels 1 and 5, even steps between).
//
// The hands use it as a player would: they press it with a foe in reach that is not alone or takes the gun more than a second,
// and let go, with one before them, when what hangs is enough for all of those there, or in its last second.
// `--hand plain`: they press it at any foe in reach and let go only in the last second, their nose on their target.
import { ITEMS, PRIMARY_IDS, statsFor } from '../../src/sim/arsenal.js';
import { forwardOf } from '../../src/sim/flight.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { targetable } from '../../src/sim/ai.js';
import { Vector3 } from 'three';
import { DUEL_HANDS } from '../duelkit.js';
import { shooter } from '../handskit.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const flag = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const guns = flag('guns', PRIMARY_IDS.join(',')).split(','), hands = flag('hands', 'average'), seeds = Number(flag('seeds', 6)), from = Number(flag('from', 1));
const levels = flag('levels', '1,3,5').split(',').map(Number), sectors = flag('sectors', '4,8,12').split(',').map(Number), boss = flag('boss', null), HAND = DUEL_HANDS[hands];
const plain = flag('hand', 'person') === 'plain';
{
  const { base, l1, l5 } = ITEMS.starfall, item = { ...ITEMS.starfall, base: { ...base }, l1: { ...l1 }, l5: { ...l5 } };
  for (const [k, v] of Object.entries(JSON.parse(flag('set', '{}')))) {
    if (Array.isArray(v)) [item.l1[k], item.l5[k]] = v;
    else if (k in item.l1) item.l1[k] = item.l5[k] = v;
    else item.base[k] = v;
  }
  ITEMS.starfall = item;
}

const layers = (e) => e.dmg.shield + e.dmg.flesh + e.dmg.hull;
const _to = new Vector3(), _nose = new Vector3();
const WAYS = ['took', 'over', 'dead', 'missed', 'nobody'];

/** A sector `n` flown with `gun`, with the ability at `level` or without (0), for at most ten minutes. */
function fly(gun, n, seed, level) {
  const progress = { ...startingProgress(seed), ship: 'starwake', voyage: { heard: 20, done: 5, ship: true } };
  const run = { ...createRun(seed, [], 'starwake', null, {}, 0, [], []), planet: false, twist: null, boss, sector: n, mix: SOLO }, item = (id) => ({ id, level: HAND.level });
  const loadout = mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], modules: [], abilities: { none: level ? { id: 'starfall', level } : null } });
  const sim = createSim({ ...sectorOptions(run), ship: shipStats(progress, 'starwake'), tuning: { ...TUNING_DEFAULTS }, loadout });
  sim.invincible = true;
  const pilot = shooter(HAND, seed, { hunts: true }), p = sim.player, st = statsFor('starfall', level || 1), wide = Math.cos((st.wide * Math.PI) / 180);
  const out = { idle: 0, far: 0, hurt: 0, fought: 0, time: null, shells: 0, held: 0, laid: 0, folded: 0, starHurt: 0, ownHurt: 0, winHurt: 0, winTime: 0, took: 0, over: 0, dead: 0, missed: 0, nobody: 0 };

  // Each shot of a shell on its way (by its slot), and what struck each enemy in this step.
  const falling = new Map(), struck = new Map(), last = new Map();
  let arced = null;
  const strikes = (b) => {
    const f = falling.get(b), seen = f?.seen ?? b.seen ?? 0;
    if (b.hits.length <= seen) return;
    for (const id of new Set(b.hits.slice(seen))) {
      const s = struck.get(id) ?? { star: 0, own: 0, win: 0, shots: [] };
      s[f ? 'star' : 'own'] += b.damage;
      if (f) s.shots.push([f, b.damage]); else if (b.inWindow) s.win += b.damage; // by when it was fired
      struck.set(id, s);
      last.set(id, f ? 'star' : 'own');
    }
    if (b.kind === 'arc' || b.kind === 'arcmote') arced = f ? 'star' : 'own';
    if (f) { f.seen = b.hits.length; f.hit = true; } else b.seen = b.hits.length;
  };
  const { kill, spawn } = sim.projectiles;
  sim.projectiles.kill = (b, at) => {
    if (b.active && b.owner === 'player') {
      strikes(b);
      const f = falling.get(b);
      if (f && !f.hit) out[!f.target ? 'nobody' : f.target.id === f.id && f.target.alive ? 'missed' : 'dead'] += f.damage;
      falling.delete(b);
    }
    kill(b, at);
  };
  sim.projectiles.spawn = (o) => {
    const went = spawn(o);
    if (o.star && went) sim.projectiles.forEachActive((b) => {
      if (b.star && !falling.has(b)) falling.set(b, { damage: o.damage, target: o.target, id: o.target?.id, seen: 0, hit: false });
    });
    else if (went) sim.projectiles.forEachActive((b) => { if (b.owner === 'player' && !falling.has(b) && b.told !== b.serial) [b.told, b.seen, b.inWindow] = [b.serial, 0, window > 0]; });
    return went;
  };

  const had = new Map();
  let down = false, wait = 0, window = 0, hung = 0;
  for (let i = 0; i < 600 / DT; i++) {
    const c = pilot(sim), shot = p.primary.shot, reach = shot.speed * shot.life;
    const near = p.target && p.target.flight.position.distanceTo(p.flight.position) < reach * 0.8;
    let ahead = 0, many = 0; // what the foes before them have left, and how many they are
    forwardOf(p.flight.quaternion, _nose);
    for (const e of sim.enemies) if (targetable(e) && !e.friendly) {
      const d = _to.copy(e.flight.position).sub(p.flight.position).length();
      if (d < reach && _to.dot(_nose) > wide * d) { ahead += layers(e); many++; }
    }
    const a = p.ability, rate = (shot.damage * shot.pellets) / shot.period;
    const ready = near && (plain || many > 1 || ahead > rate);
    if (level) {
      hung = 0;
      for (let k = 0; k < a.shell.count; k++) hung += a.shell.shots[k].damage;
      const ripe = a.active > 0 && (plain ? near && p.leadAngle < 0.15 && a.active < 1 : many > 0 && (a.active < 1 || hung > 1.5 * ahead));
      down = !down && ((ready && a.active <= 0 && a.cooldown <= 0) || ripe);
      if (a.active > 0) out.held += DT;
      else if (a.cooldown <= 0 && sim.enemies.some((e) => e.alive && !e.friendly)) {
        out.idle += DT;
        if (!near) out.far += DT;
      }
    } else { // the seconds they would have used it in, and what the gun does in them
      if (window > 0) {
        window -= DT;
        out.winTime += DT;
        if (window <= 0 || (many > 0 && (window < 1 || (!plain && (st.duration - window) * rate * st.harm > 1.5 * ahead)))) [window, wait] = [0, st.cooldown];
      }
      else if (wait > 0) wait -= DT;
      else if (ready) window = st.duration;
    }
    const { count: hang, laid } = level ? a.shell : { count: 0, laid: 0 };
    struck.clear();
    arced = null;
    sim.step(DT, { ...c, ability: down });
    sim.projectiles.forEachActive((b) => {
      if (b.owner === 'player') strikes(b);
      const f = b.target && falling.get(b);
      if (f) [f.target, f.id] = [b.target, b.targetId]; // sent on to another
    });
    const blown = new Set();
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'starfall') { out.shells++; out.laid += hung; out.folded += Math.max(0, laid - hang) / Math.max(1, laid) * hung; }
      else if (ev.type === 'ordnanceHit' && ev.targetId !== null) blown.add(ev.targetId);
    }
    let foes = 0;
    const lose = (id, lost, died) => {
      const s = struck.get(id);
      let star = 0, own = 0;
      if (s) [star, own] = [(lost * s.star) / (s.star + s.own), (lost * s.own) / (s.star + s.own)];
      else if (lost > 0 && !blown.has(id)) { // an arc's leap, or acid that burns on
        const by = arced ?? (gun === 'acidsprayer' ? last.get(id) : null);
        if (by === 'star') star = lost; else if (by === 'own') own = lost;
      }
      out.hurt += lost;
      out.starHurt += star;
      out.ownHurt += own;
      out.winHurt += s ? (s.own && (own * s.win) / s.own) : window > 0 ? own : 0;
      if (s) for (const [f, damage] of s.shots) {
        if (f.told) continue; // one that goes through several counts at the first
        f.told = true;
        const took = died ? Math.min(damage, (star * damage) / s.star) : damage;
        out.took += took;
        out.over += damage - took;
      }
    };
    const alive = new Set();
    for (const e of sim.enemies) if (e.alive) {
      foes++;
      alive.add(e.id);
      const now = layers(e);
      lose(e.id, Math.max(0, (had.get(e.id) ?? now) - now), false);
      had.set(e.id, now);
    }
    for (const [id, was] of had) if (!alive.has(id)) { lose(id, was, true); had.delete(id); }
    if (foes) out.fought += DT;
    if (sim.cleared) { out.time = sim.time; break; }
  }
  return out;
}

const median = (r) => { const t = r.map((x) => x.time ?? Infinity).sort((a, b) => a - b), m = t[Math.floor((t.length - 1) / 2)]; return Number.isFinite(m) ? `${m.toFixed(0)} s` : 'unfinished'; };
const sum = (r, k) => r.reduce((n, x) => n + x[k], 0), rate = (r) => sum(r, 'hurt') / sum(r, 'fought');
/** `of(with, without)` and one standard error of it, by leaving each seed out in turn. */
function chance(w, o, of) {
  const all = of(w, o), parts = Array.from({ length: seeds }, (_, s) => of(w.filter((x) => x.seed !== s), o.filter((x) => x.seed !== s))), mean = parts.reduce((n, x) => n + x, 0) / seeds;
  return [all, Math.sqrt(((seeds - 1) / seeds) * parts.reduce((n, x) => n + (x - mean) ** 2, 0))];
}
const flown = (gun, level) => sectors.flatMap((n) => Array.from({ length: seeds }, (_, s) => ({ ...fly(gun, n, from + s, level), seed: s })));
const pct = (x) => `${(100 * x).toFixed(0)}%`;
const means = new Map(levels.map((l) => [l, []]));
console.log(`${hands} hands, ${boss ? `the ${boss}, ` : ''}sectors ${sectors.join(' ')}, ${seeds} seeds from ${from}`);
for (const gun of guns) {
  const o = flown(gun, 0);
  let below = null; // the level before it, as flown
  console.log(`${gun}: without it they lose ${rate(o).toFixed(1)} a second, clear ${median(o)}`);
  for (const level of levels) {
    const w = flown(gun, level), [gain, se] = chance(w, o, (a, b) => rate(a) / rate(b)), laid = WAYS.reduce((n, k) => n + sum(w, k), 0) || 1, shells = sum(w, 'shells') || 1;
    const worth = sum(w, 'starHurt') / shells / (sum(o, 'ownHurt') / sum(o, 'fought')), held = sum(w, 'held') / shells;
    const does = (r) => sum(r, 'winHurt') / sum(r, 'winTime'), [own, ownSe] = chance(w, o, (a, b) => 1 / (1 - (sum(a, 'starHurt') - sum(a, 'held') * does(b)) / sum(a, 'hurt')));
    const harm = (r, b) => 1 / (1 - (sum(r, 'starHurt') - sum(r, 'held') * does(b)) / sum(r, 'hurt')), step = {};
    if (below) {
      const both = [...o.map((x) => ({ ...x, without: true })), ...below], over = (of) => (a, b) => { const plain = b.filter((x) => x.without); return of(a, plain) - of(b.filter((x) => !x.without), plain); };
      [step.up, step.upSe] = chance(w, both, over((a, b) => rate(a) / rate(b)));
      [step.ownUp, step.ownUpSe] = chance(w, both, over(harm));
    }
    below = w;
    means.get(level).push({ gain, se, worth, held, own, ownSe, ...step });
    console.log(`  L${level} x${gain.toFixed(3)} +-${se.toFixed(3)}, by its own harm x${own.toFixed(3)} +-${ownSe.toFixed(3)}; clear ${median(w)}; ${(shells / w.length).toFixed(1)} shells of ${held.toFixed(1)} s, ${(sum(w, 'laid') / shells).toFixed(0)} in each (${pct(sum(w, 'folded') / sum(w, 'laid'))} past the cap), ready and not used ${(sum(w, 'idle') / w.length).toFixed(0)} s of a fight's ${(sum(w, 'fought') / w.length).toFixed(0)} (${pct(sum(w, 'far') / (sum(w, 'idle') || 1))} their target out of reach), took ${(sum(w, 'starHurt') / shells).toFixed(0)}: worth ${worth.toFixed(1)} s of the gun; ${WAYS.map((k) => `${k} ${pct(sum(w, k) / laid)}`).join(', ')}`);
  }
}
for (const [level, r] of means) {
  const mean = (k) => r.reduce((n, x) => n + x[k], 0) / r.length, off = (k) => (Math.sqrt(r.reduce((n, x) => n + x[k] ** 2, 0)) / r.length).toFixed(3);
  console.log(`all ${r.length} guns, ${hands}, L${level}: x${mean('gain').toFixed(3)} +-${off('se')}, by its own harm x${mean('own').toFixed(3)} +-${off('ownSe')} (the least x${Math.min(...r.map((x) => x.own)).toFixed(3)}), a shell worth ${mean('worth').toFixed(2)} s of the gun, held ${mean('held').toFixed(2)} s`);
  if ('up' in r[0]) console.log(`  over the level before: x${mean('up').toFixed(3)} +-${off('upSe')}, by its own harm x${mean('ownUp').toFixed(3)} +-${off('ownUpSe')}`);
}
