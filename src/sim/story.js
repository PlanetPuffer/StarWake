// What the war's memory makes happen (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4): the score to settle
// (oaths), the nemesis, quarter and the one on one (flown by parley.js). This decides, from what the pilots remember (memory.js) and their record with you; the bank
// (pilots.js, campaign.js), the flights (seating.js, squad.js) and the world act on it, and the radio (voices/onair.js)
// only says so: nothing in the fight reads the radio.
//
// The nemesis is one rival of the side you fight, kept on the pilot (`p.nemesis`, `{ title, falls }`: your victories over
// them since they were named); the finished ones are the war's (`war.beaten`, `{ name, callsign, side, title, front, at
// }`, newest first), and as many bars on your hull. Both are absent from a save with none. Pure.
import { deedWith } from './memory.js';

/** A nemesis: named from this many dealings with you, and the last of this many victories over them is the end of them. */
export const NEMESIS = Object.freeze({ from: 2, lives: 3 });
/** The finished nemeses the war keeps, and the bars your hull has room for. */
export const BEATEN_MAX = 6;
/** This many runs between two dealings make them patient, and this many dealings a regular. */
const PATIENT = 6, REGULAR = 5;

/** The titles, by what earns them (see titlesFor); `other` when none of the rest is free. */
export const TITLES = Object.freeze({
  buried: 'the Twice-Buried', unfinished: 'the Unfinished', patient: 'the Patient', wings: 'Wingtaker', friend: 'the Old Friend', closer: 'the Closer', level: 'One-Each',
  memory: 'the Long Memory', regular: 'the Regular', other: 'the Other One',
});
const KNOWN = Object.values(TITLES);

/** Whom `pilot`'s latest fall was to, `'you'` or a pilot's id: whom they come for. Undefined for none they remember, for you while they owe you, and for a fall a one on one has settled (`square`, parley.js). */
export function owes(pilot) {
  const fell = pilot.deeds?.find((d) => d.what === 'fell');
  return fell?.square || (fell?.who === 'you' && pilot.debt) ? undefined : fell?.who;
}

/**
 * The oaths sworn as `flight` (campaign.js castOf's, the leader first) meets you and the squadmates flying here,
 * `mates` (`{ id, deeds }`): `{ theirs, yours }`, each `{ by, to }` (pilots' ids, `to` 'you' for you) or null, one a side
 * a sector. A rival swears at whoever they last fell to, if that is you or one of the mates; a mate at the rival who shot
 * them down or killed a friend of theirs. Nobody swears at you while they owe you for quarter.
 */
export function oaths(flight, mates) {
  const rival = flight.find((p) => p.owes === 'you' || mates.some((m) => m.id === p.owes));
  const wronged = (m) => flight.find((p) => deedWith(m, 'fell', p.id) || deedWith(m, 'lost', p.id));
  const mate = mates.find(wronged);
  return { theirs: rival ? { by: rival.id, to: rival.owes } : null, yours: mate ? { by: mate.id, to: wronged(mate).id } : null };
}

/** How many dealings pilot `p` has had with you: a downing, either way, or quarter given. */
export const dealings = (p) => p.record.you.kills + p.record.you.downed + (p.record.you.let ?? 0);
/** The war's clock at each dealing with you `p` still remembers. */
const datesOf = (p) => (p?.deeds ?? []).filter((d) => d.who === 'you').map((d) => d.at);

/** The titles that are true of rival `p`, met on `front`; `was`, them as the run launched, or null. */
export function titlesFor(p, { was, front }) {
  const { kills, downed, wing, let: spared = 0 } = p.record.you, deeds = p.deeds ?? [];
  const dates = [...datesOf(p), ...datesOf(was)].sort((a, b) => a - b);
  const fits = {
    buried: downed >= 2,
    unfinished: spared > 0,
    patient: dates.some((at, i) => i > 0 && at - dates[i - 1] >= PATIENT),
    wings: deeds.filter((d) => d.what === 'got' && d.who !== 'you').length >= 2,
    friend: wing > 0,
    closer: kills >= 2,
    level: kills === downed,
    memory: deeds.some((d) => d.who === 'you' && d.front && d.front !== front),
    regular: dealings(p) >= REGULAR,
  };
  return Object.keys(fits).filter((k) => fits[k]).map((k) => TITLES[k]);
}

/**
 * The nemesis the rivals `roster` (as it was settled) earns at a bank, `{ id, title }`, or null with one already or
 * nobody of NEMESIS.from dealings: whoever has had the most with you, of equals the one last met. `was` is the roster as
 * the run launched, `front` the front it was flown on; the title is one that is true, drawn from `rng`, none that a
 * nemesis in `beaten` or `others` (the titles in use) has had.
 */
export function nameNemesis(roster, { was, front, beaten = [], others = [], rng }) {
  if (roster.some((p) => p.nemesis)) return null;
  const last = (p) => Math.max(-1, ...datesOf(p));
  const [p] = roster.filter((q) => dealings(q) >= NEMESIS.from).sort((a, b) => dealings(b) - dealings(a) || last(b) - last(a));
  if (!p) return null;
  const used = [...beaten.map((b) => b.title), ...others];
  const free = titlesFor(p, { was: was.find((q) => q.id === p.id) ?? null, front }).filter((t) => !used.includes(t));
  return { id: p.id, title: free.length > 0 ? rng.pick(free) : TITLES.other };
}

/** Whether one more victory of yours is the end of nemesis `n`. */
export const lastStand = (n) => n.falls >= NEMESIS.lives - 1;

/** A saved pilot's `nemesis`, repaired: a known title and the victories short of the last; undefined for anything else. */
export function mergeNemesis(saved) {
  if (saved === null || typeof saved !== 'object' || !KNOWN.includes(saved.title) || !Number.isInteger(saved.falls) || saved.falls < 0) return undefined;
  return { title: saved.title, falls: Math.min(NEMESIS.lives - 1, saved.falls) };
}
/** Whether a saved finished nemesis's title is one there is. */
export const isTitle = (title) => KNOWN.includes(title);

// A call for help, trust and the warning (§4.4, §4.5): their numbers and rules. aid.js flies them.

/**
 * A squadmate calls for help with their shield gone and their hull hit, by one who had hit them within `fresh` seconds
 * before and flies within `near`. (Not under half their hull, as the design had it: they are so in one squadron sector in
 * forty, their hull hit in two of five.) You have `time` seconds to hit it; shot down sooner than `grace` after they
 * called, nobody could have come, and it costs you nothing.
 */
export const HELP = Object.freeze({ fresh: 3, near: 600, time: 12, grace: 4 });
/**
 * Trust is from 0 to `most`; from `comes` a mate comes for you, once a sector, and guards you for `guard` seconds (the
 * design's 8 lifted the wing's fire past the error, x1.020 +-0.009; at 5 it is x1.006 +-0.010: tests/tools/aid.mjs fire).
 */
export const TRUST = Object.freeze({ most: 3, comes: 2, guard: 5 });
/**
 * A mate within `mate` of you warns you of an enemy after you as it comes within `near`, more than `off` radians off your
 * nose: after up to `react` seconds by their reflexes, looked for every `look`, its mark up for `shown`. One in `every`
 * seconds: about two a sector, so it is worth a look (one in 25, as the design had it, is six or seven).
 */
export const WARN = Object.freeze({ near: 400, off: (110 * Math.PI) / 180, mate: 600, react: 1.5, every: 90, look: 0.25, shown: 3 });

/** How far pilot `p` trusts you: 0 for one you have never answered. */
export const trustOf = (p) => p.trust ?? 0;
/** Trust `n` a call later: `step` 1 answered, -1 nobody came. */
export const trustAfter = (n, step) => Math.max(0, Math.min(TRUST.most, n + step));
/** Pilot `p`'s `trust` written as `n`, on the pilot; none is kept as nothing. */
export function setTrust(p, n) {
  if (n > 0) p.trust = n;
  else delete p.trust;
}
/** A saved pilot's trust, repaired: a whole number from 1 to the most; undefined for anything else. */
export const mergeTrust = (saved) => (Number.isInteger(saved) && saved > 0 ? Math.min(TRUST.most, saved) : undefined);

/** Who of the mates `able` (`{ trust, off }`, `off` how far from you) comes for you: whoever trusts you most, from TRUST.comes, the nearest of equals; undefined for none. */
export const rescuer = (able) => able.filter((m) => m.trust >= TRUST.comes).sort((a, b) => b.trust - a.trust || a.off - b.off)[0];

// Quarter and the one on one (§4.3): their numbers and who may. parley.js flies them.

/**
 * A rival who pulls out of the fight, on their nerve or their flight's order, with less than `hurt` of their hull asks to
 * be let go with odds `odds`. One let go is out `out` runs, and holds fire on you for `holds` seconds the next time.
 */
export const QUARTER = Object.freeze({ odds: 1, hurt: 0.5, out: 3, holds: 30 });
/**
 * A lone rival with a history and a nerve of `nerve` or more, sworn to you or to nobody, calls you out with odds `odds`, `after` seconds after they
 * arrive. You have `take` seconds to hit them; after, it is off if you stay `away` from them for `awayFor` seconds. To
 * win it pays `pay` credits a sector.
 */
export const CHALLENGE = Object.freeze({ odds: 1 / 2, nerve: 0.5, after: 5, take: 20, away: 1400, awayFor: 8, pay: 50 });

/** Whether rival `pilot` (flying, `sworn` their oath here) may ask for quarter: never one sworn or your nemesis. */
export const mayAsk = (pilot) => !pilot.sworn && !pilot.nemesis && !pilot.reserve;
/** Whether rival `pilot` may call you out: a history with you, a steady nerve, and no score sworn here against a squadmate (one sworn to you may). */
export const mayCall = (pilot) => pilot.rival && pilot.traits.nerve >= CHALLENGE.nerve && (!pilot.sworn || pilot.sworn.to === 'you') && !pilot.reserve;
