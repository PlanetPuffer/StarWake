// Squad voices (docs/superpowers/specs/2026-12-07-squad-voices-design.md, and the overhaul of 2026-12-21,
// 2026-12-21-radio-voices-design.md §2): your named squadron mates call out what happens on the wing, in short lines the
// HUD shows in its log. The lines are in voices/lines.js; here is the radio that picks who speaks and what they say, and
// keeps the air clear, on its own stream (the world's `'radio'` fork). Pure. The world tells it what happened (see the
// world's callout); nothing in the sim reads it, so it changes nothing of the fight. Anonymous wingmen say nothing: a
// voice means a name.
//
// Rivals speak through it too (voices/rivals.js and onair.js): the same gaps, limits and memory, so they never crowd the
// air or repeat themselves; an exchange is chosen whole, holds the air for its turns and leaves it quiet after.
//
// It never says a line twice in a run, and it remembers what you have heard over many (voices/heard.js), so what you
// have not heard goes first. If nothing fits, nobody speaks.
import { LINES } from './voices/lines.js';
import { heardRuns, keysIn, lineKey } from './voices/heard.js';
import { RIVAL_CALLS, RIVAL_LINES } from './voices/rivals.js';

/** No line within this many seconds of the last one (any pilot's)… */
export const RADIO_GAP = 3.5;
/** …nor within this many of the same pilot's last (unless it answers it: see CALLS)… */
export const PILOT_GAP = 10;
/** …but a line weightier (its priority, see CALLS) than the last, or than the pilot's last, waives that gap once this many have passed… */
export const CUT_GAP = 1;
/** …never more than so many lines in so many seconds, `[lines, seconds]`… */
export const CROWDED = Object.freeze([Object.freeze([3, 10]), Object.freeze([8, 60])]);
/** …and one of this priority (a mate down) is always heard. */
export const URGENT = 3;
/** A mate is hit hard (`hurt`) as a hit takes their hull under this share of it. */
export const HURT_SHARE = 0.5;
/** Your hull is nearly gone (`lastHull`) as a hit takes it under this share of it. */
export const LAST_HULL = 1 / 3;
/** Three kills within this many seconds are said as one feat (see `third`). */
export const STREAK_TIME = 15;
/** After an exchange's last turn, the air is quiet this long (a mate down aside). */
export const QUIET_AFTER = 8;
/** A line is this long at most, its names filled in (the screens spec's): a rival's that a long name would carry past it is not offered. */
export const LINE_MAX = 72;
/** Small talk stays unsaid rather than repeat what was heard in this many runs before this one. */
export const QUIET_RUNS = 3;

const call = (priority, odds, more = {}) => Object.freeze({ priority, odds, small: false, answers: null, again: false, ...more });
const SMALL = Object.freeze({ small: true });
/**
 * What a mate calls, by what happened: its `priority` (see the gaps), the `odds` it is said at all, whether it is
 * `small` talk (see QUIET_RUNS), what of the speaker's own it `answers` (heard whatever that pilot's gap), and whether it
 * is said `again` with nothing new left to say: the line heard longest ago.
 *
 * Said for the wing, by whoever has spoken least: `arrive`, the wing warping in or launching, once a sector; `wave`, a
 * later wave coming; `spree`, your third kill in STREAK_TIME; `rivalIn`, a rival one of the wing remembers arriving,
 * your nemesis or one sworn to you (story.js); `finished`, your nemesis's end;
 * `rival`, a named rival pilot down (by the mate whose kill
 * it was, else the wing); `down`, a mate shot down; `clear`, the sector's last enemy down; `lastHull`, your hull under
 * LAST_HULL; `boss` and `bossDown`, a boss arriving and breaking up. Said by one mate of themselves: `swear`, the rival they are sworn to here (story.js); `relaunch` out of
 * your capital's bay again; `kill` a plain kill; `streak` their third in STREAK_TIME; `count` one of KILL_COUNTS;
 * `save` a kill of the enemy that was shooting at you; `saved` your kill of the one shooting at them; `guard` a guardian
 * turning on the one shooting at you; `grudge` a grudge-holder taking a new one; `hurt` hit hard; `break` breaking off
 * on their nerve; `back` back from it; and of what aid.js brings, `help` a call for it, `answered` your answer to it and
 * `alone` getting clear without one, `rescue` coming for you as your hull goes and `warn` an enemy on your tail.
 */
export const CALLS = Object.freeze({
  arrive: call(1, 0.7, SMALL),
  mending: call(2, 1), // a mate whose hull closes up in the Starwake's wake
  droneMend: call(2, 1), // a mate the living hull's drones have come to (sim/wound.js)
  capitalSees: call(2, 1), // your capital ship, as the Starwake comes (onair.js)
  relaunch: call(1, 1, SMALL),
  wave: call(1, 0.5, SMALL),
  kill: call(1, 1 / 8, SMALL),
  streak: call(1, 0.2, SMALL),
  spree: call(1, 0.25, SMALL),
  count: call(2, 1, SMALL),
  save: call(2, 0.8),
  saved: call(2, 0.8),
  rivalIn: call(2, 1, SMALL),
  swear: call(2, 1),
  rival: call(2, 1),
  finished: call(2, 1),
  guard: call(1, 0.3, SMALL),
  grudge: call(1, 0.6, SMALL),
  hurt: call(1, 0.7, SMALL),
  break: call(2, 0.9),
  back: call(1, 0.6, { small: true, answers: 'break' }),
  down: call(URGENT, 1, { again: true }),
  help: call(2, 1, { again: true }),
  answered: call(2, 1, { answers: 'help' }),
  alone: call(2, 1, { answers: 'help' }),
  rescue: call(2, 1, { again: true }),
  warn: call(2, 1),
  clear: call(2, 0.7),
  rout: call(2, 1),
  lastHull: call(2, 1),
  boss: call(2, 0.8),
  bossDown: call(1, 0.4), // else the all-clear, which comes with it
  echoed: call(2, 1), // a mate answering the echo of one the Bloom took (onair.js)
});

/** The kills on a pilot's record worth a word, each in words. */
export const KILL_COUNTS = Object.freeze({ 25: 'twenty-five', 50: 'fifty', 100: 'a hundred' });

/** A line about a fact is this many times as likely as anyone's, and one of the pilot's own (their habit's, temper's or background's) this many. */
const FACT_WEIGHT = 3, OWN_WEIGHT = 2;
/** A plain line is this many times as likely as a wry one like it (voices/lines.js): two lines in three heard are plain. */
const PLAIN_WEIGHT = 2;

/** Lines by call as `{ text, key, voice (null for a fact's), needs, weight, count }` (see voices/lines.js). */
const bankOf = (lines) => Object.freeze(Object.fromEntries(Object.entries(lines).map(([what, { facts = {}, ...voices }]) => {
  const entry = (line, voice, fact, weight) => {
    const { text, needs = [], count = null, wry = false } = typeof line === 'string' ? { text: line } : line;
    return Object.freeze({ text, key: lineKey(text), voice, needs: Object.freeze(fact ? [fact, ...needs] : needs), weight: weight * (wry ? 1 : PLAIN_WEIGHT), count, wry });
  };
  return [what, Object.freeze([
    ...Object.entries(voices).flatMap(([voice, lines]) => lines.map((l) => entry(l, voice, null, voice === 'any' ? 1 : OWN_WEIGHT))),
    ...Object.entries(facts).flatMap(([fact, lines]) => lines.map((l) => entry(l, null, fact, FACT_WEIGHT))),
  ])];
})));
/** Your squad's lines… */
export const BANK = bankOf(LINES);
/** …and the other side's (see voices/rivals.js). */
export const RIVAL_BANK = bankOf(RIVAL_LINES);

/** A pilot of this aggression or more speaks bold… */
const BOLD = 0.65;
/** …and one of this nerve or less shaky (the nerve showing first). */
const SHAKY = 0.35;
/** A mate's temper by their traits (their traits now): `shaky`, `bold` or null. */
export const temperOf = (t) => (t.nerve <= SHAKY ? 'shaky' : t.aggression >= BOLD ? 'bold' : null);

/** Whether pilot `by` (`{ habit, traits, background }`, and a rival's `side` and `tier`) may say `line` (a bank's): anyone's, a fact's, or their own habit's, temper's, background's, side's or a rookie's. */
export const speaks = (by, { voice }) => voice === null || voice === 'any' || voice === by.habit || voice === by.background || voice === temperOf(by.traits)
  || voice === by.side || voice === by.tier;

/**
 * `text` with its `{names}` filled from `named`, a name that opens a sentence capitalised.
 */
const fill = (text, named) => text.replace(/\{(\w+)\}/g, (_, k, at) => {
  const v = String(named[k]);
  return at === 0 || /[.?!] $/.test(text.slice(0, at)) ? v.charAt(0).toUpperCase() + v.slice(1) : v;
});

/** The calls whose words may be quoted on the run-over screen: what a mate who came home said of a thing done. */
const QUOTED = new Set(['clear', 'bossDown', 'rival', 'count', 'streak', 'spree']);
/** What the radio keeps over a run beside what was said and who has spoken (see createRadio's `notes`). */
const NOTES = Object.freeze(['warded', 'hailedIn', 'exchangedIn', 'tauntedIn', 'rankedIn', 'noticedIn', 'lastSaid', 'quotes', 'word']);

/** A callsign as a name said on the radio: KITE as Kite. */
export const nameOf = (callsign) => callsign.charAt(0) + callsign.slice(1).toLowerCase();

/**
 * A radio drawing from `rng` (its own stream), with what the run heard before this sector (run.js airOf): `heard`, the
 * runs before (voices/heard.js), `said`, this run's, and `turns`, how many lines each pilot has spoken in it.
 */
export function createRadio(rng, { heard = '', said = '', turns = {}, ...air } = {}) {
  const runs = heardRuns(heard);
  const recent = new Set(runs.slice(-QUIET_RUNS).flat()); // too fresh for small talk
  const before = new Map(runs.flat().map((key, i) => [key, i])); // each line heard in the runs before, by how long ago
  let now = keysIn(said); // this run's, oldest first
  const spoken = { ...turns };
  const last = { at: -Infinity, priority: 0 };
  const own = new Map(); // a pilot's id: `{ what, at, priority }` of their last line in this sector
  const times = [];      // when each line of the last minute was said
  let quietUntil = -Infinity; // an exchange's turns, and the quiet after it
  let smallHeld = false; // no small talk (see holdSmall)
  // Kept over the run (see NOTES): the ward's call made, the sector (its number) of the hail and of the exchange,
  // the sectors whose hail spoke of your rank, each mate's last line, what may be quoted as the run ends, and a rival's word on your death.
  const notes = Object.fromEntries(NOTES.filter((k) => air[k] !== undefined).map((k) => [k, structuredClone(air[k])]));
  const streaks = new Map();
  const clear = (since, priority, gap, time) => time - since.at >= gap || (priority > since.priority && time - since.at >= CUT_GAP);
  /** Whether `lines` lines over the next `span` seconds would be too many. */
  const crowded = (time, lines = 1, span = 0) => CROWDED.some(([most, seconds]) => times.filter((t) => time + span - t < seconds).length + lines > most);

  const keysOf = (l) => l.keys ?? [l.key];
  /** The one of `lines` heard longest ago, in this run or before it. */
  const oldest = (lines) => {
    const at = (key) => (now.includes(key) ? before.size + now.indexOf(key) : before.get(key) ?? -1);
    const age = (l) => Math.max(...keysOf(l).map(at));
    return lines.reduce((a, b) => (age(b) < age(a) ? b : a));
  };
  const draw = (lines) => {
    let x = rng.next() * lines.reduce((n, l) => n + l.weight, 0);
    return lines.find((l) => (x -= l.weight) < 0) ?? lines.at(-1);
  };
  const linesOf = (what) => BANK[what] ?? RIVAL_BANK[what];
  const callOf = (what) => CALLS[what] ?? RIVAL_CALLS[what];
  /**
   * What `w` says on `what`, or null for nothing left to say: a line (or one of the exchanges `talks`, each `{ keys,
   * weight, turns }`) not heard before, else the one heard longest ago.
   */
  function choose(what, w, is, talks, said) {
    const { small } = callOf(what);
    const fits = [
      ...linesOf(what).filter((l) => !now.includes(l.key) && !(small && recent.has(l.key)) && speaks(w.pilot, l) && l.needs.every((f) => is(f, w)) && said(l, w).length <= LINE_MAX),
      ...talks.filter((t) => t.turns.every((turn, i) => !now.includes(t.keys[i]) && said(turn, turn.by).length <= LINE_MAX)),
    ];
    if (fits.length === 0) return null;
    const fresh = fits.filter((l) => keysOf(l).every((k) => !before.has(k)));
    if (fresh.length === 0) return oldest(fits);
    const exchanges = fresh.filter((l) => l.turns); // an exchange not yet heard goes before any one line
    return draw(exchanges.length > 0 ? exchanges : fresh);
  }

  /** A line said: heard, counted and timed, and what the event says of it. */
  function spoke(what, w, key, text, time) {
    const { priority } = callOf(what), { id, callsign } = w.pilot;
    now = [...now.filter((k) => k !== key), key];
    spoken[id] = (spoken[id] ?? 0) + 1;
    times.push(time);
    Object.assign(last, { at: time, priority });
    own.set(id, { what, at: time, priority });
    return { what, id, name: nameOf(callsign), text };
  }

  return {
    /**
     * One of the pilots `from` (`{ pilot: { id, callsign, habit, traits, background } }`, a wingman, or a rival's) calls
     * `what` (CALLS, or voices/rivals.js RIVAL_CALLS) at sim time `time`: whoever of them has spoken least in the run and
     * has something to say. `who` is the callsign of a mate down (or what the speaker makes it), `foe` a rival's and `n`
     * a count in words, for the line to name, `names` any other `{name}` it may hold and `counts` the words for a line's
     * own `count`; `is(fact, w)` whether a fact holds of the speaker (voices/facts.js asking). `talks` are the exchanges
     * that may stand in for the line (onair.js), each `{ turns: [{ by, text, after, names }] }`, `by` as `from`'s.
     * `{ what, id, name, text }`, `name` the speaker's (see nameOf); an exchange's first turn, with `turns` those to
     * come, each for `turn`. Null when the air is not clear for it (see the gaps and CROWDED: heard when RADIO_GAP has
     * passed since the last line, and PILOT_GAP since the speaker's own, not counted for a line that answers theirs; each
     * gap waived separately, after CUT_GAP, for a line weightier than the one it follows; URGENT always), while an
     * exchange has the air, when it goes unsaid (its odds), or when nobody has a line for it that is true and unheard.
     * Only a call said `again` falls back on a line said in this run.
     */
    say({ what, from, who = null, foe = null, n = null, names = {}, counts = {}, talks = [], is = () => false }, time) {
      const { priority, odds, small, answers, again } = callOf(what), urgent = priority >= URGENT;
      if (small && smallHeld) return null;
      while (times.length > 0 && time - times[0] >= 60) times.shift();
      if (!urgent && (time < quietUntil || !clear(last, priority, RADIO_GAP, time) || crowded(time))) return null;
      const able = from.filter((w) => {
        const mine = own.get(w.pilot.id);
        return urgent || !mine || mine.what === answers || clear(mine, priority, PILOT_GAP, time);
      });
      if (able.length === 0 || (odds < 1 && !rng.chance(odds))) return null;
      const turn = able.map((w) => ({ w, spoke: spoken[w.pilot.id] ?? 0, tie: able.length > 1 ? rng.next() : 0 }));
      const order = turn.sort((a, b) => a.spoke - b.spoke || a.tie - b.tie).map((t) => t.w);
      const whole = talks.map(({ turns }) => ({ turns, keys: turns.map((t) => lineKey(t.text)), weight: FACT_WEIGHT, span: turns.slice(1).reduce((s, t) => s + t.after, 0) }))
        .filter((t) => !crowded(time, t.turns.length, t.span));
      const said = (turn, w) => {
        const whom = typeof who === 'function' ? who(w) : who; // what the speaker remembers names them
        const named = { who: whom && nameOf(whom), foe: foe && nameOf(foe), me: nameOf(w.pilot.callsign), ...names, ...turn.names };
        return fill(turn.text, { n: counts[turn.count] ?? n, ...named });
      };
      let by = null, line = null;
      for (const w of order) if ((line = choose(what, w, is, whole, said))) { by = w; break; }
      if (!line && again) {
        by = order[0];
        const fits = linesOf(what).filter((l) => speaks(by.pilot, l) && l.needs.every((f) => is(f, by)));
        line = fits.length > 0 ? oldest(fits) : null;
      }
      if (!line) return null;
      if (line.turns) {
        const [first, ...rest] = line.turns;
        quietUntil = time + line.span + QUIET_AFTER;
        return {
          ...spoke(what, first.by, line.keys[0], said(first, first.by), time),
          turns: rest.map((t, i) => ({ what, by: t.by, key: line.keys[i + 1], text: said(t, t.by), after: t.after })),
        };
      }
      const text = said(line, by), out = spoke(what, by, line.key, text, time);
      if (by.mate) {
        (notes.lastSaid ??= {})[out.id] = text;
        if (QUOTED.has(what) && line.voice !== null && line.needs.length === 0) {
          notes.quotes = [...(notes.quotes ?? []).filter((q) => q.id !== out.id), { id: out.id, callsign: by.pilot.callsign, text }];
        }
      }
      return out;
    },
    /** A later turn of an exchange `say` chose, said at `time`: its room was kept for it. */
    turn({ what, by, key, text }, time) {
      quietUntil = Math.max(quietUntil, time + QUIET_AFTER); // a turn may come later than written (a hail's answer, onair.js)
      const out = spoke(what, by, key, text, time);
      if (by.mate) (notes.lastSaid ??= {})[out.id] = text;
      return out;
    },
    /** Whether `what` still has a line for `w` that is true (`is`) and unsaid in this run. */
    left(what, w, is) {
      return linesOf(what).some((l) => !now.includes(l.key) && speaks(w.pilot, l) && l.needs.every((f) => is(f, w)));
    },
    /**
     * The last line of mate `id` of the run, for the Bloom to send back broken (onair.js): heard as any line is, once the
     * air is clear for it. `{ id, text }`, or null.
     */
    echo(id, time) {
      const text = notes.lastSaid?.[id];
      if (!text || time < quietUntil || !clear(last, CALLS.echoed.priority, RADIO_GAP, time) || crowded(time)) return null;
      times.push(time);
      Object.assign(last, { at: time, priority: CALLS.echoed.priority });
      return { id, text };
    },
    /** Nothing but an urgent call for QUIET_AFTER from sim time `time` (a nemesis's last words, onair.js). */
    hush(time) {
      quietUntil = Math.max(quietUntil, time + QUIET_AFTER);
    },
    /** Small talk asked for while `on` goes unsaid: a recording has the air, or is waiting for it (voyage.js). */
    holdSmall(on) {
      smallHeld = on;
    },
    /** What the run keeps beside its lines (see NOTES), for onair.js to read and write. */
    notes,
    /** Counts a kill by `id` (a pilot's, or 'you') at `time`: whether it is their third within STREAK_TIME, which starts the count again. */
    third(id, time) {
      const kills = [...(streaks.get(id) ?? []).filter((t) => time - t <= STREAK_TIME), time];
      streaks.set(id, kills.length === 3 ? [] : kills);
      return kills.length === 3;
    },
    /** What the run carries on from this sector (see createRadio): the clocks stay behind, as the sim's time starts again. */
    get carried() {
      return { said: now.join(''), turns: { ...spoken }, ...notes };
    },
  };
}
