// How often the radio repeats itself (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2.4): careers of ten runs
// replayed through the real radio (src/sim/radio.js) with its real lines and memory, for tests/radiorepeat.test.js and
// tests/tools/radiorepeat.mjs. The moments are recorded (tests/tools/radiorepeat.json): what the world asked the radio for in
// 18 squadron attacks (sectors 4 to 9, two to four mates) flown in the sim by an invincible pilot weaving and firing, and
// when. A sector with a wing plays 150 to 210 s of one; its kind is drawn as the route draws it, the front in the middle.
//
// What an invincible pilot sees little of is added at assumed odds, the spec's: a mate hit hard 0.4, breaking off 0.15,
// down 0.12, saved by you 0.25 or 0.1 more once hit; two to four waves; your hull under a third 0.3; a boss half the time;
// and once a sector on average your third kill in a moment; a rival down three sectors in ten. The recorded pilots had neither
// a guardian nor a grudge-holder among them, so one of those is asked as often as 18 more such sectors flown with one had
// them asked: a guardian turning on the one shooting at you 2 to 10 times (6 a sector on average), a grudge taken 0 to 3 (1.5).
// A pilot's 25th, 50th and 100th kills are counted from their record. What is remembered (memory.js) is assumed too: a
// squadmate lost in the last three runs in three runs of ten, your side changed in one of twenty, and three sectors in ten
// a rival arriving whom half the time somebody remembers. So the kills, their times and who made them are measured, and
// the rarer moments' odds are assumed; what aid.js brings is asked as often as tests/tools/aid.mjs measured it (AID); so is what holds of a moment (`factsAt`), since a recording has no sim to ask.
import { readFileSync } from 'node:fs';
import { createRng, hashSeed } from '../src/core/rng.js';
import { newWar, toggleMate } from '../src/sim/campaign.js';
import { BANK, KILL_COUNTS, RIVAL_BANK, createRadio } from '../src/sim/radio.js';
import { rankPerks } from '../src/sim/ranks.js';
import { ORDINARY_REACH, drawMix, wingOf } from '../src/sim/sectormix.js';
import { squadronFor } from '../src/sim/squadron.js';
import { BACKGROUNDS } from '../src/sim/voices/background.js';
import { bankHeard } from '../src/sim/voices/heard.js';
import { EXCHANGES } from '../src/sim/voices/rivals.js';

const RECORDED = JSON.parse(readFileSync(new URL('./tools/radiorepeat.json', import.meta.url)));
/** The last sector an ordinary run reaches, and a deep one. */
export const REACH = Object.freeze({ ordinary: ORDINARY_REACH, deep: Object.freeze([10, 16]) });
export const RUNS = 10;

/** Every line there is, by its call and as a pattern its said text fits; an exchange's turns are all wry. */
const WRITTEN = [
  ...Object.entries({ ...BANK, ...RIVAL_BANK }).flatMap(([what, lines]) => lines.map(({ text, wry }) => ({ what, text, wry }))),
  ...EXCHANGES.flatMap((x) => x.turns.map((t) => ({ what: x.call, text: t.text, wry: true }))),
].map((l) => ({ ...l, is: new RegExp(`^${l.text.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.+')}$`, 'i') }));
const exact = new Map(WRITTEN.map((l) => [`${l.what} ${l.text}`, l]));
/** The line that was said as `{ what, text }`: its words before a name was filled in, and whether it is wry. */
export const lineOf = ({ what, text }) => exact.get(`${what} ${text}`) ?? WRITTEN.find((l) => l.what === what && l.is.test(text));

/** How often a pilot of a habit makes its own call in a sector, `[call, fewest, most]` (see above). */
const HABIT_ASKS = Object.freeze({ guardian: ['guard', 2, 10], grudge: ['grudge', 0, 3] });

/**
 * A call for help, a mate who comes for you and a warning, a sector: a call in a quarter of them, twice as often again for
 * the flights and duels among them, three in four answered; the hull under a third as below, half of the mates trusting you
 * enough; one warning, a second in two of three.
 */
const AID = Object.freeze({ help: 0.45, answered: 0.75, alone: 0.1, rescue: 0.5, warn: [1, 0.65] });

/** The asks of a sector of `D` seconds with the mates `flying` (their wingmen), `{ t, what, by (a mate's place, or null for the wing), ...about }`, in order. */
function asksOf(rng, past, flying, D) {
  const places = flying.length;
  const { asks } = rng.pick(RECORDED.filter((r) => r.places === places));
  const out = [{ t: 0, what: 'arrive', by: null }, ...asks.filter(([t]) => t < D).map(([t, what, by]) => ({ t, what, by }))];
  const waves = rng.int(2, 4);
  for (let w = 1; w < waves; w++) out.push({ t: (D * w) / waves, what: 'wave', by: null, index: w, last: w === waves - 1 });
  for (let by = 0; by < places; by++) {
    if (rng.chance(0.4)) {
      const t = rng.range(20, D - 20);
      out.push({ t, what: 'hurt', by });
      if (rng.chance(0.24)) out.push({ t: t + 7, what: 'saved', by });
    }
    if (rng.chance(0.15)) {
      const t = rng.range(30, D - 20);
      out.push({ t, what: 'break', by }, { t: t + 8, what: 'back', by });
    }
    if (rng.chance(0.12)) out.push({ t: rng.range(40, D - 5), what: 'down', by: null, lost: by });
    if (rng.chance(0.25)) out.push({ t: rng.range(20, D), what: 'saved', by });
    const own = HABIT_ASKS[flying[by].pilot.habit];
    if (own) for (let i = rng.int(own[1], own[2]); i > 0; i--) out.push({ t: rng.range(5, D), what: own[0], by });
  }
  for (let i = rng.int(0, 2); i > 0; i--) out.push({ t: rng.range(10, D), what: 'spree', by: null });
  if (rng.chance(0.3)) out.push({ t: rng.range(30, D), what: 'rival', by: rng.int(0, places - 1) });
  if (past.chance(0.3)) out.push({ t: past.range(20, D / 2), what: 'rivalIn', by: null }); // on a stream of its own, so the rest is as before
  if (rng.chance(0.3)) out.push({ t: rng.range(30, D), what: past.chance(AID.rescue) ? 'rescue' : 'lastHull', by: null });
  if (past.chance(AID.help)) {
    const t = past.range(15, D - 20), by = past.int(0, places - 1), how = past.next();
    out.push({ t, what: 'help', by });
    if (how < AID.answered) out.push({ t: t + 5, what: 'answered', by });
    else if (how < AID.answered + AID.alone) out.push({ t: t + 13, what: 'alone', by });
  }
  AID.warn.forEach((odds, i) => { if (past.chance(odds)) out.push({ t: past.range(10, 80) + 90 * i, what: 'warn', by: past.int(0, places - 1) }); });
  if (rng.chance(0.5)) out.push({ t: D - 40, what: 'boss', by: null }, { t: D, what: 'bossDown', by: null });
  out.push({ t: D, what: 'clear', by: null });
  return out.sort((a, b) => a.t - b.t);
}

/** The odds a fact holds at a moment, where nothing settles it: one in five for what a wave holds, else even. */
const ODDS = Object.freeze({
  eliteLeads: 0.2, leadsIn: 0.05, sniperIn: 0.05, minelayerIn: 0.05, gunboats: 0.2, mostlyDarts: 0.2, rogues: 0.2, flawless: 0.15, yourHullLow: 0.1,
  creature: 0.25, carrier: 0.15, fromTheWard: 0.05, promoted: 0.05, sawYouFall: 0.1, frontForward: 0.1, frontBack: 0.1, burned: 0.65,
  remembers: 0.5, putMeDown: 0.2, iPutThemDown: 0.2, killedFriend: 0.1, avenged: 0.1,
  // What the plain lines ask (PR 8), at the shares measured at their calls in 24 runs flown in the sim
  above: 0.11, below: 0.08, left: 0.07, right: 0.07, ahead: 0.38, close: 0.8, far: 0.04, fighter: 0.5, gunboatKill: 0.02,
  sniperKill: 0.04, mineKill: 0.02, rammerKill: 0.02, eliteKill: 0.04, noneLeft: 0.05, oneLeft: 0.08, fewLeft: 0.16,
  pilot: 0.3, gone: 0.4, onOther: 0.6, leechKind: 0.05, calledFor: 0.02, theirFoe: 0.1,
  manyLeft: 0.37, few: 0.02, youHurt: 0.25, hurtBad: 0.02, unhurt: 0.95, justUs: 0.02,
});
const TWISTS = ['ion', 'ambush', 'salvage', 'bounty', null, null, null, null, null], PLACES = ['corona', 'nebula', 'wrecks', 'ringed', 'belt'];

/** What holds of ask `a` in `sector` (`{ twist, place, ours, home, lost, run, roll }`), asked as voices/facts.js is. */
function factsAt(sector, a) {
  const { twist, place, ours, home, lost, run, roll, fallen, changed } = sector;
  const settled = {
    ion: twist === 'ion', ambush: twist === 'ambush', salvage: twist === 'salvage', bounty: twist === 'bounty', quiet: twist !== 'ambush',
    corona: place === 'corona', nebula: place === 'nebula', wrecks: place === 'wrecks', ringed: place === 'ringed',
    ourSpace: ours, theirSpace: !ours, ourCapital: home, slotEmpty: fallen, changedSides: changed, firstRun: run === 0, tenthRun: run === 9,
    longRun: sector.at >= 8, allHere: lost === 0, everyoneHome: lost === 0, oneDown: lost === 1, twoDown: lost >= 2, second: a.index === 1, last: a.last === true,
  };
  const odds = (f) => (Object.hasOwn(ODDS, f) ? ODDS[f] : 0.5);
  // A fact of the sector or the run holds all through it; one of the moment, for that moment.
  const holds = (f) => (f === 'brokeUp' ? !holds('burned') : settled[f] ?? hashSeed(roll, f, ['frontForward', 'frontBack'].includes(f) ? 0 : a.t) / 2 ** 32 < odds(f));
  return (fact) => (fact[0] === '!' ? !holds(fact.slice(1)) : holds(fact));
}

/**
 * A career of RUNS runs from `seed`, each to a sector of `reach`: the lines said, run by run, each `{ what, id, text,
 * sector, t }`, with the seconds flown with a wing and how many sectors had one.
 */
export function career(seed, reach = REACH.ordinary) {
  const rng = createRng(seed).fork('career');
  let c = newWar(seed).campaign;
  c = { ...c, squadron: { ...c.squadron, compact: [] } };
  for (const p of c.rosters.compact.slice(0, 4)) c = toggleMate(c, 'compact', p.id, 4);
  const mates = squadronFor(c, 'compact', rankPerks(9)).map((pilot) => ({ pilot }));
  const kills = Object.fromEntries(mates.map(({ pilot }) => [pilot.id, pilot.kills]));
  const runs = [];
  let heard = '', seconds = 0, sectors = 0;
  for (let run = 0; run < RUNS; run++) {
    const lines = [], end = rng.int(...reach);
    let carried = { said: '', turns: {} };
    const past = createRng(hashSeed(seed, run, 'past')), fallen = past.chance(0.3), changed = past.chance(0.05);
    for (let s = 3; s <= end; s++) {
      const places = Math.min(4, wingOf(drawMix(rng, 'compact', s, 0)));
      if (places < 2) continue;
      const D = rng.range(150, 210), radio = createRadio(createRng(hashSeed(seed, run, s)).fork('radio'), { heard, ...carried });
      const sector = { at: s, fallen, changed, twist: rng.pick(TWISTS), place: rng.pick(PLACES), ours: rng.chance(0.5), home: rng.chance(0.4), lost: 0, run, roll: hashSeed(seed, run, s, 'facts') };
      const flying = new Set(mates.slice(0, places));
      for (const a of asksOf(rng, past, mates.slice(0, places), D)) {
        if (a.what === 'down') {
          if (!flying.delete(mates[a.lost])) continue;
          sector.lost++;
        }
        const from = a.by === null ? [...flying] : [mates[a.by]].filter((w) => flying.has(w));
        let { what } = a, n = null;
        if (['kill', 'save'].includes(what) && from.length > 0) {
          const { id } = from[0].pilot, third = radio.third(id, a.t);
          kills[id]++;
          if (what === 'kill') {
            n = KILL_COUNTS[kills[id]] ?? null;
            what = n ? 'count' : third ? 'streak' : 'kill';
          }
        }
        // Whoever is down is named the same, so a line about one mate counts as the same line about another.
        const line = radio.say({ what, from, who: 'MATE', foe: 'RIVAL', n, is: factsAt(sector, a) }, a.t);
        if (line) lines.push({ ...line, wry: lineOf(line).wry, sector: s, t: a.t });
      }
      carried = radio.carried;
      seconds += D;
      sectors++;
    }
    heard = bankHeard(heard, carried.said);
    runs.push(lines);
  }
  return { runs, seconds, sectors };
}

/**
 * How much of `runs` (`[[{ what, id, text, wry }]]`, a career's) is said again: `said`, `inRun` said before in its run,
 * `overall` said before at all, and `arrivals` how many arrivals were the last one's pilot and line again; and `plain`,
 * how many of the lines said were plain talk (not wry, see voices/lines.js).
 */
export function repeats(runs) {
  const ever = new Set(), out = { said: 0, inRun: 0, overall: 0, arrivals: 0, plain: 0 };
  let arrival = null;
  for (const lines of runs) {
    const here = new Set();
    for (const { what, id, text, wry } of lines) {
      out.said++;
      if (!wry) out.plain++;
      if (here.has(text)) out.inRun++;
      if (ever.has(text)) out.overall++;
      here.add(text);
      ever.add(text);
      if (what !== 'arrive') continue;
      if (arrival === id + text) out.arrivals++;
      arrival = id + text;
    }
  }
  return out;
}
