// Scripted hands on a Switchblade's wings (not a test file itself): ways to fly them, laid over a shooting hand
// (handskit.js shooter). See tests/tools/switchblade.mjs, which measures them.
import { Vector3 } from 'three';
import { targetable } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { SOLO } from '../src/sim/sectormix.js';
import { RULE, wingsMul } from '../src/sim/swing.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { DUEL_HANDS } from './duelkit.js';
import { shooter } from './handskit.js';
import { DT } from './simkit.js';

const NEAR = 350, CONE = (35 * Math.PI) / 180; // a ship this near and this near the nose is under its guns
const RUN = 2.5, AGAIN = 10;                   // `dive` runs this long, and not again for this long after

/** `pilot` flying its wings as `way` says: 'plain' never thinks of them, 'ease' taps the brake to about half its top speed with a ship under its guns, 'brake' holds it, 'dive' does and runs folded once its shield is gone, 'camp' sits slow and open, 'blade' never lets them open. */
export function winged(pilot, way) {
  if (!['ease', 'brake', 'dive', 'camp', 'blade'].includes(way)) return pilot;
  const to = new Vector3(), nose = new Vector3();
  let run = 0, spent = 0;
  return (sim) => {
    const c = pilot(sim), p = sim.player, f = p.flight, speed = f.velocity.length(), top = TUNING_DEFAULTS.maxSpeed * sim.ship.speed;
    if (way === 'camp') return { ...c, boost: false, throttle: f.throttle > 0.5 ? -1 : f.throttle < 0.45 ? 1 : 0 };
    if (way === 'blade') return { ...c, throttle: 1, boost: c.boost || (p.wings.open && speed < RULE.upTo * p.wings.stats.open.speed * top) };
    const foe = p.target && targetable(p.target) && !p.target.friendly ? p.target : null;
    const d = foe ? to.copy(foe.flight.position).sub(f.position).length() : Infinity;
    spent = Math.max(0, spent - DT);
    if (way === 'dive') {
      if (run <= 0 && spent <= 0 && p.dmg.shield <= 0 && f.boost > 45) [run, spent] = [RUN, AGAIN];
      if (run > 0) {
        run -= DT;
        const away = foe && d < 200 ? to.negate().normalize().addScaledVector(forwardOf(f.quaternion, nose), 1.2).normalize().clone() : c.aimDir;
        return { ...c, throttle: 1, boost: true, brake: false, fire: false, aimDir: away };
      }
    }
    if (!foe || d >= NEAR || forwardOf(f.quaternion, nose).angleTo(to) >= CONE) return c;
    return { ...c, boost: false, brake: way !== 'ease' || speed > 0.5 * top };
  };
}

const ORDINARY = 3 / 4.05; // the share of its radius a shot would meet of an ordinary ship as big as its hull: between its stances
const STILL = { speed: 1, damage: 1, taken: 1, size: ORDINARY, brake: 1 };

/**
 * Sector `n` of `seed` flown by `hands` (duelkit.js DUEL_HANDS) as `which` for up to `seconds`: 'wayfarer'; 'none', the
 * Switchblade with its wings held between its stances and changing nothing; or a way of `winged`. The hull is refilled each
 * step. Returns the seconds with an enemy out (`time`), and in them all that was dealt, taken, killed and swung; `raw` and
 * `land`, what it dealt and took before the wings' own multipliers, `rawOpen` and `landOpen` their open shares; its `pool`.
 */
export function flySector(which, hands, n, seed, { level = DUEL_HANDS[hands].level, seconds = 240, gun = 'pulse', side = null, perks = [] } = {}) {
  const id = which === 'wayfarer' ? 'wayfarer' : 'switchblade', item = (x) => ({ id: x, level });
  const tracks = Object.fromEntries(trackIds(id).map((t) => [t, level])), mastery = perks.length && id === 'switchblade' ? { switchblade: { points: 100, perks } } : {};
  const ship = shipStats({ ...startingProgress(seed), side, ship: id, mastery, fleet: { [id]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, id);
  if (which === 'none') Object.assign(ship.wings, { folded: STILL, open: STILL });
  const run = { ...createRun(seed, [], id, side, {}, 0), planet: false, twist: null, boss: null, sector: n, mix: SOLO };
  const sim = createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], shield: item('standard'), modules: [null] }) });
  const p = sim.player, w = p.wings, pilot = winged(shooter(DUEL_HANDS[hands], seed), which);
  const hp = (e) => Math.max(0, e.dmg.hull) + Math.max(0, e.dmg.shield) + (e.dmg.flesh ?? 0), known = new Map();
  const out = { time: 0, dealt: 0, taken: 0, open: 0, swings: 0, kills: 0, raw: 0, rawOpen: 0, land: 0, landOpen: 0, pool: p.dmg.hullMax + p.dmg.shieldMax };
  for (let i = 0; i < Math.round(seconds / DT) && !sim.cleared; i++) {
    const busy = sim.enemies.some((e) => targetable(e) && !e.friendly), before = p.dmg.hull + p.dmg.shield, t = w ? w.t : 0;
    for (const e of sim.enemies) if (e.alive && !e.friendly && !known.has(e)) known.set(e, hp(e));
    const gave = wingsMul(w, 'damage'), took = wingsMul(w, 'taken');
    sim.step(DT, pilot(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'kill') out.kills++;
      if (ev.type === 'wings' && ev.move !== 'lock') out.swings++;
    }
    let dealt = 0;
    for (const [e, had] of known) {
      const now = e.alive ? hp(e) : 0;
      dealt += Math.max(0, had - now);
      if (e.alive) known.set(e, now); else known.delete(e);
    }
    const lost = Math.max(0, before - p.dmg.hull - p.dmg.shield);
    out.dealt += dealt;
    out.raw += dealt / gave;
    out.rawOpen += (dealt / gave) * t;
    out.taken += lost;
    out.land += lost / took;
    out.landOpen += (lost / took) * t;
    p.dmg.hull = p.dmg.hullMax;
    if (!busy) continue;
    out.time += DT;
    out.open += DT * t;
  }
  return out;
}
