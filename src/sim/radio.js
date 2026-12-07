// Squad voices (docs/superpowers/specs/2026-12-07-squad-voices-design.md): your named squadron mates call out what
// happens on the wing, in short radio lines the HUD shows in its comms feed. Pure: the lines, in small pools by what
// happened and by the speaker's habit or temper, and the radio that picks one and keeps the air clear, on its own
// stream (the world's `'radio'` fork), drawn only as a line is about to be spoken. The world tells it what happened
// (see the world's callout); nothing in the sim reads it, so it changes nothing of the fight. Anonymous wingmen say
// nothing: the named pilots stand out.

/** No line within this many seconds of the last one (any pilot's)… */
export const RADIO_GAP = 3.5;
/** …nor within this many of the same pilot's last (unless it answers it: see CALLS)… */
export const PILOT_GAP = 10;
/** …but a line weightier (its priority, see CALLS) than the last, or than the pilot's last, waives that gap once this many have passed… */
export const CUT_GAP = 1;
/** …and one of this priority (a mate down) is always heard. */
export const URGENT = 3;
/** A mate is hit hard (`hurt`) as a hit takes their hull under this share of it. */
export const HURT_SHARE = 0.5;

/**
 * What a mate calls, by what happened: its priority (see the gaps), the odds it is called at all (a plain kill is
 * often left unsaid), and what of the speaker's own it `answers` (heard whatever that pilot's gap: back from breaking off). `arrive` a mate warping in or launching, `relaunch` out of your capital's bay again, `kill` a plain
 * kill, `save` a kill of the enemy that was shooting at you, `rival` a kill of a named rival pilot, `guard` a guardian
 * turning on the one shooting at you, `grudge` a grudge-holder taking a new grudge, `hurt` hit hard, `break` breaking
 * off on their nerve, `back` back from it, `down` a mate shot down (said by another), `clear` the sector's last enemy
 * down.
 */
export const CALLS = Object.freeze({
  arrive: Object.freeze({ priority: 1, odds: 1 }),
  relaunch: Object.freeze({ priority: 1, odds: 1 }),
  kill: Object.freeze({ priority: 1, odds: 0.4 }),
  save: Object.freeze({ priority: 2, odds: 1 }),
  rival: Object.freeze({ priority: 2, odds: 1 }),
  guard: Object.freeze({ priority: 1, odds: 1 }),
  grudge: Object.freeze({ priority: 1, odds: 1 }),
  hurt: Object.freeze({ priority: 1, odds: 1 }),
  break: Object.freeze({ priority: 2, odds: 1 }),
  back: Object.freeze({ priority: 1, odds: 1, answers: 'break' }),
  down: Object.freeze({ priority: URGENT, odds: 1 }),
  clear: Object.freeze({ priority: 2, odds: 1 }),
});

/**
 * The lines, by what happened (CALLS) and pool: a habit's own (pilots.js HABITS), a temper's (`bold`, an aggressive
 * pilot's; `shaky`, one of little nerve: see temperOf) and `base`, anyone's. `{who}` is the mate down, `{foe}` the rival
 * who fell.
 */
export const LINES = Object.freeze({
  arrive: Object.freeze({
    base: ['on your wing', 'with you, lead', 'formed up', 'in position'],
    guardian: ["I've got your back, lead", "watching your six", 'nobody touches you today'],
    hunter: ["show me what you're shooting", 'point me at them', "your target's my target"],
    grudge: ["let's settle some scores", 'I remember every one of them'],
    wingmate: ['tucking in close', 'sticking to you like paint'],
    jinker: ['slippery today, lead', 'try and keep up'],
    stubborn: ["not leaving till it's done", 'in it to the end'],
    bold: ["let's light them up", 'finally, a fight'],
    shaky: ['here we go... here we go', 'with you. I think'],
  }),
  relaunch: Object.freeze({
    base: ['patched up, back out', 'back in the fight', 'launching again'],
    bold: ['fixed up and angry', 'back out. where were we?'],
    shaky: ['back out... stay close', 'launching. steady now'],
  }),
  kill: Object.freeze({
    base: ['splash one', 'got one', 'one down', 'scratch that one'],
    hunter: ['another one hunted down', 'nothing outruns me'],
    bold: ['too easy', "who's next?", 'another for the board'],
    shaky: ['got it! I got it!', 'one down... phew'],
  }),
  save: Object.freeze({
    base: ['got the one on your six', 'your six is clear', 'scratch the one on you'],
    guardian: ['nobody shoots my lead', "you're clear, lead", 'got him off you'],
    bold: ['off your tail and gone', 'your shadow is scrap'],
    shaky: ["he's off you! he's off you!", 'clear! you clear, lead?'],
  }),
  rival: Object.freeze({
    base: ['{foe} is down!', 'splashed {foe}', "that's {foe} done"],
    grudge: ['that was for us, {foe}', 'paid back, {foe}'],
    bold: ["{foe} won't be back", 'so much for {foe}'],
  }),
  guard: Object.freeze({
    base: ['on the one shooting at you', 'I see him, lead. moving', 'breaking to cover you', 'coming for the one on you'],
  }),
  grudge: Object.freeze({
    base: ["you'll regret that", "now it's personal", "marked. you're mine", "I won't forget that"],
  }),
  hurt: Object.freeze({
    base: ['taking hits', "I'm hit", "hull's hurting"],
    stubborn: ["hull's half gone, still here", 'hit hard, staying in'],
    jinker: ["can't shake them!", "they're all over me"],
    bold: ['just a scratch', "is that all they've got?"],
    shaky: ["I'm hit! I'm hit!", 'too close, too close!'],
  }),
  break: Object.freeze({
    base: ["breaking off, hull's gone", 'pulling out, too hot', 'breaking off, cover me'],
    bold: ["breaking off, I'll be back", 'pulling out. for now'],
    shaky: ["I can't, I'm pulling out", 'too much, breaking off'],
  }),
  back: Object.freeze({
    base: ['back with you', 'coming back in', 'rejoining'],
    bold: ['back, and annoyed', 'round two'],
    shaky: ["okay... I'm back", 'back in. steadier now'],
  }),
  down: Object.freeze({
    base: ['{who} is down!', 'lost {who}!', "{who}'s gone down"],
    guardian: ["{who}'s down! stay close, lead", "lost {who}. I've got you, lead"],
    wingmate: ['I lost {who}! I lost them!', "{who}'s down. still on your wing"],
    bold: ["{who}'s down, make them pay", 'for {who}!'],
    shaky: ['{who}! no, no!', 'they got {who}!'],
  }),
  clear: Object.freeze({
    base: ["that's the last of them", "sky's clear", 'all clear, lead'],
    hunter: ['nothing left to hunt', 'hunt is over'],
    wingmate: ['clear. good flying, lead', 'all quiet. on your wing'],
    bold: ['that all they had?', "clear. who's next?"],
    shaky: ['is that... all of them?', 'clear. finally'],
  }),
});

/** A pilot of this aggression or more speaks bold… */
const BOLD = 0.65;
/** …and one of this nerve or less shaky (the nerve showing first). */
const SHAKY = 0.35;
/** A mate's temper by their traits (their traits now): `shaky`, `bold` or null. */
const temperOf = (t) => (t.nerve <= SHAKY ? 'shaky' : t.aggression >= BOLD ? 'bold' : null);

/** The pool a mate `by` (`{ habit, traits }`) speaks from on `what`: their habit's where it has one, else their temper's, else the base. */
export function poolFor(what, by) {
  const lines = LINES[what], temper = temperOf(by.traits);
  return lines[by.habit] ?? (temper && lines[temper]) ?? lines.base;
}

/** A callsign as a name said on the radio: KITE as Kite. */
export const nameOf = (callsign) => callsign.charAt(0) + callsign.slice(1).toLowerCase();

/**
 * A radio drawing from `rng` (its own stream). `say({ what, by, who, foe }, time)`: mate `by` (`{ id, callsign, habit,
 * traits }`, a flying mate's `pilot`) calls `what` (CALLS) at sim time `time`, `who` the callsign of a mate down and
 * `foe` a fallen rival's: `{ what, id, name, text }`, `name` the speaker's (see nameOf), or null when the air is not
 * clear for it (see the gaps: heard when RADIO_GAP has passed since the last line, and PILOT_GAP since the speaker's
 * own (not counted for a line that answers theirs); each gap waived separately, after CUT_GAP, for a line weightier
 * than the one it follows; URGENT always) or it goes unsaid (its odds). A pilot never says the
 * same line twice running. `pick(mates)`: the mate who speaks for the wing, drawn from `mates`, or null with none.
 */
export function createRadio(rng) {
  const last = { at: -Infinity, priority: 0 };
  const heard = new Map(); // a pilot's id: `{ what, at, priority, template }` of their last line
  const clear = (since, priority, gap, time) => time - since.at >= gap || (priority > since.priority && time - since.at >= CUT_GAP);
  return {
    say({ what, by, who = null, foe = null }, time) {
      const { priority, odds, answers } = CALLS[what], mine = heard.get(by.id);
      const own = mine && mine.what !== answers && !clear(mine, priority, PILOT_GAP, time);
      if (priority < URGENT && (!clear(last, priority, RADIO_GAP, time) || own)) return null;
      if (odds < 1 && !rng.chance(odds)) return null;
      const pool = poolFor(what, by), fresh = pool.length > 1 && mine ? pool.filter((l) => l !== mine.template) : pool;
      const template = rng.pick(fresh);
      const text = template.replace('{who}', who ? nameOf(who) : '').replace('{foe}', foe ? nameOf(foe) : '');
      last.at = time;
      last.priority = priority;
      heard.set(by.id, { what, at: time, priority, template });
      return { what, id: by.id, name: nameOf(by.callsign), text };
    },
    pick: (mates) => (mates.length > 0 ? rng.pick(mates) : null),
  };
}
