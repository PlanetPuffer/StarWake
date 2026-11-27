// Meeting rivals (the war design, §2): which named pilots fly in a sector's waves. A pilot flies their own role. From
// ELITE_FROM, a lone elite (a group's `lead`, see run.js planWaves) of a pilot's role in a wave of their side is that
// pilot with PILOT_ODDS; and a pilot marked as your rival who has not been met yet this run comes into the first of
// their side's sectors from ELITE_FROM in which no roll brought them, in place of plain ships as tough. At most
// MAX_NAMED a sector. A wave is no tougher for a pilot (see toughOf): one tougher than what they take the place of pays
// the difference in plain ships of their side from the same wave (see pay), or is not seated there. Drawn on the
// sector's own `pilots` stream, so the elites' and kits' draws are untouched: a seat marks a group (`pilot`, and the
// pilot's own `kit` in place of the one drawn for it) and takes what it pays.
import { ELITE_FROM, WAVE_CAP } from './run.js';
import { PILOT_HULL } from './pilots.js';
import { ROLE_STATS } from './ai.js';

/** A lone elite of a named pilot's role and side is them this often (measured in tests/warpace.test.js: an ordinary run meets about one name, at most a few). */
export const PILOT_ODDS = 0.45;
/** The most named pilots in one sector. */
export const MAX_NAMED = 2;

/** What a plain ship of `role` takes to fight through: its hull and shield (a side builds the same total, see sides.js leanRole). */
const toughOf = (role) => ROLE_STATS[role].hull + ROLE_STATS[role].shield;
/** What pilot `p` takes to fight through: their role's toughness times their tier's (see PILOT_HULL). */
const seatTough = (p) => toughOf(p.role) * PILOT_HULL[p.tier];
/** A group of `side` that flies plain: no elite, ace, raid or pilot among it. */
const plainOf = (side) => (g) => g.side === side && !g.lead && !g.elite && !g.ace && !g.raid && !g.pilot;

/**
 * `waves` (planWaves's, with sides) for sector `s` with the named pilots of `cast` (campaign.js castFor's, those the
 * run may still meet) seated, from `rng`, and the rivals of `due` (ids: rivals of the cast not yet met this run)
 * brought in where no roll did (see seatGroup). A new plan: the one passed is unchanged.
 */
export function seatPilots(rng, waves, s, { cast, due }) {
  const out = waves.map((w) => w.map((g) => ({ ...g })));
  if (s < ELITE_FROM || cast.length === 0) return out;
  const seated = new Set();
  const take = (g, p) => {
    g.pilot = p;
    g.kit = p.kit;
    seated.add(p.id);
  };
  for (const w of out) {
    for (const g of [...w]) { // a copy: a seat may pay with a group of this wave
      if (!g.lead) continue;
      const roll = rng.next(), at = rng.next(); // both drawn for every lone elite, so a seat shifts no other
      const fits = cast.filter((p) => p.role === g.role && p.side === g.side && !seated.has(p.id));
      if (fits.length === 0 || roll >= PILOT_ODDS || seated.size >= MAX_NAMED) continue;
      const p = fits[Math.floor(at * fits.length)];
      if (pay(w, p.side, seatTough(p) - toughOf(g.role) * PILOT_HULL.regular, g)) take(g, p); // a lone elite is as tough as a regular
    }
  }
  for (const p of cast) {
    if (!due.includes(p.id) || seated.has(p.id) || seated.size >= MAX_NAMED) continue;
    const g = seatGroup(out, p);
    if (g) take(g, p);
  }
  return out;
}

/**
 * Room for rival `p` in `waves`, as a group of their own (a lone elite, `lead`), from the middle wave out: they fly
 * ahead of the first plain group of their side, in place of plain ships of their side as tough as they are (see pay:
 * one of their own role first), never past their role's WAVE_CAP in a wave. Null with no room.
 */
function seatGroup(waves, p) {
  const mid = Math.floor(waves.length / 2);
  const order = waves.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
  const plain = plainOf(p.side);
  for (const i of order) {
    const at = waves[i].findIndex(plain);
    if (at < 0) continue;
    const mine = { role: p.role, count: 1, lead: true, side: p.side };
    const trial = waves[i].map((g) => ({ ...g }));
    trial.splice(at, 0, mine);
    if (!pay(trial, p.side, seatTough(p), mine, p.role)) continue;
    if (trial.reduce((n, g) => n + (g.role === p.role ? g.count : 0), 0) > (WAVE_CAP[p.role] ?? Infinity)) continue;
    waves[i].splice(0, waves[i].length, ...trial);
    return mine;
  }
  return null;
}

/**
 * `wave` gives up plain ships of `side` (not `keep`) at least `extra` tough between them (see toughOf): ships of role
 * `prefer` first, then darts (the last of which may pay over by one), then the other roles', as many of a group as fit
 * what is left to pay, each in the wave's order; a group left empty goes. Whether it could pay
 * (nothing to pay always can); it changes nothing when it cannot.
 */
function pay(wave, side, extra, keep, prefer = null) {
  let need = extra;
  if (need <= 1e-9) return true;
  const plain = plainOf(side), takes = [];
  const rank = (g) => (g.role === prefer ? 0 : g.role === 'dart' ? 1 : 2);
  const payers = wave.filter((g) => g !== keep && plain(g)).sort((a, b) => rank(a) - rank(b)); // a stable sort: the wave's order within each
  for (const g of payers) {
    if (need <= 1e-9) break;
    const t = toughOf(g.role);
    const n = Math.min(g.count, g.role === 'dart' ? Math.ceil(need / t - 1e-9) : Math.floor(need / t + 1e-9));
    if (n === 0) continue;
    takes.push([g, n]);
    need -= n * t;
  }
  if (need > 1e-9) return false;
  for (const [g, n] of takes) g.count -= n;
  for (let i = wave.length - 1; i >= 0; i--) if (wave[i].count <= 0) wave.splice(i, 1);
  return true;
}
