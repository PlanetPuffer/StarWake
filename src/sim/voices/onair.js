// The other side on the radio (docs/superpowers/specs/2026-12-21-radio-voices-design.md §3): when a rival hails you and
// which of their lines fits what is between you (first of all a score to settle or that they are your nemesis, which
// story.js decided and the world acted on: here it is only said), the mate who swears back, the exchanges with your squad, what they say in the fight, the call from
// the ward, the ace, the Reaver, the echo of a mate the Bloom took and the word the run-over screen quotes. The lines are
// in rivals.js; the radio (radio.js) picks them and keeps the air. The world tells it what happens (`saw`, each event;
// `struck`, each hit) and steps it after the fight (`step`); it only reads the sim and emits `callout` events, on its own
// stream, so it changes nothing of the fight.
import { backgroundOf } from './background.js';
import { aboutRival, asking, mayNotice, noticed, rankKnown } from './facts.js';
import { EXCHANGES, RANK_HAILS, RANK_LINES, RIVAL_CALLS } from './rivals.js';
import { STARWAKE } from './starwake.js';
import { nameOf } from '../radio.js';
import { ago, deedWith } from '../memory.js';
import { ACE_FLYING } from '../pilots.js';
import { NEMESIS } from '../story.js';

/** A hit that takes this share of a rival's hull within HARD_TIME seconds is hard. */
const HARD_SHARE = 0.25, HARD_TIME = 3;
/** A taunt comes this many seconds after its speaker arrives… */
const TAUNT_AFTER = [8, 20];
/** …a silence's remark this long after their hail, the ward's call this long into the sector. */
const SILENCE_AFTER = 5, WARD_AFTER = 6;
/** One sworn to somebody, or your nemesis, who does not lead speaks this long after they arrive, and a mate swears back this long after. */
const STORY_AFTER = 5, SWEAR_AFTER = 3;
/** The echo comes this long after the Bloom takes them, and a mate answers it this long after. */
const ECHO_AFTER = 2, ECHOED_AFTER = 3;
/** The echo knows the Starwake, of those it might, this often. */
const FOUND = 0.15;
/** A capital ship speaks of the Starwake this long into its sector, or after it comes. */
const CAPITAL_AFTER = [8, 16];
/** An enemy's capital whose crew know you says so this long after it has come in. */
const KNOWS_AFTER = 1;
/** What waits for the air is asked for again this many seconds on, not every frame. */
const RETRY = 0.25;
/** A source's blow counts as what killed a ship only this fresh. */
const FRESH = 0.1;

const SEEN = new Set(['oath', 'capitalArrived', 'pilotArrive', 'pilotDown', 'aceArrive', 'reaverArrive', 'explode', 'wingDown', 'playerDestroyed', 'riderFuse',
  'quarterAsked', 'quarterGiven', 'quarterRefused', 'calledOut', 'challengeTaken', 'challengePassed', 'challengeOff', 'trailMend', 'droneMend']);
const UNITS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** A count in words; past ninety-nine, "a hundred and more". */
export const inWords = (n) => (n < 20 ? UNITS[n] : n < 100 ? `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${UNITS[n % 10]}` : ''}` : 'a hundred and more');

/** `names` with its callsign said as a name. */
const spelled = ({ who, ...names }) => (who ? { ...names, who: nameOf(who) } : names);

/** A mate's line as the Bloom sends it back: the start of its first sentence, broken. */
export function broken(text) {
  const words = text.split(/(?<=[.!?])\s/)[0].replace(/[.!?,:;"]/g, '').toLowerCase().split(/\s+/).slice(0, 3);
  const last = words.pop(), first = words.join(' ') || last;
  return words.length > 0 ? `${first}... ${last}. ${first}. ${last}.` : `${last}... ${last}. ${last}.`;
}

/**
 * The other side's radio for `sim` (the world's), with `air` (run.js airOf: `rivals` is warpast.js rivalPast's), drawing
 * from `rng`; `emit` takes its events and `voices()` is your mates who may speak.
 */
export function createOnAir({ sim, air, rng, emit, voices }) {
  const past = air.rivals ?? {};
  const speakers = new Map(); // a ship's id: the rival, ace or Reaver flying as it
  const lastBy = new Map();   // your ship's or a mate's id: `{ source, at }` of the last blow on it
  const inbox = [];
  let pending = [];           // `{ at, until, ask }`: asked from `at` until it says yes, or `until`
  let started = false;
  const sighted = new Set();  // the capital ships that have seen the Starwake (see seesYou)

  const notes = () => sim.radio.notes ?? {};
  const sector = () => sim.sector ?? 0;
  const later = (after, wait, ask) => pending.push({ at: sim.time + after, until: sim.time + after + wait, ask });
  /** `what` comes `after` seconds, at its chance, asked again while the air is taken. */
  const due = (what, ask, after = 0) => {
    const { chance, wait } = RIVAL_CALLS[what] ?? { chance: 1, wait: 10 };
    if (chance >= 1 || rng.chance(chance)) later(after, wait, ask);
  };

  /** The oath rival `s` still flies under: over once whoever it is to is out, however long their hail has waited. */
  const oathOf = (s) => s.ship?.pilot?.sworn ?? null;
  /** What a `callout` of speaker `s` carries beside the line. */
  const marks = (s) => ({ side: s.pilot.side, foe: true, rival: s.rival });
  /** Speaker `s` calls `what`, the facts `facts` holding; `more` for the radio, `event` for the HUD. The line, or null. */
  function say(s, what, facts = new Set(), more = {}, event = {}) {
    const line = sim.radio.say({ what, from: [s], is: (f) => facts.has(f), ...more }, sim.time);
    if (!line) return null;
    const { turns, ...said } = line;
    emit({ type: 'callout', ...said, ...marks(s), ...event });
    return line;
  }
  /** The Bloom does not speak: whoever it has turned or taken for good is silent while it has them. */
  const theirOwn = (s) => !s.ship || (s.ship.side !== 'bloom' && !s.ship.fusion);
  /** `s` is still there to speak. */
  const here = (s) => !s.ship || (s.ship.alive && theirOwn(s));

  const speaker = (ship, pilot, kind, rival = false) => {
    const s = { ship, pilot, kind, rival, hull: ship.dmg.hull, drops: [], yours: false, said: new Set() };
    speakers.set(ship.id, s);
    return s;
  };
  const flying = (id) => voices().find((w) => w.mate.id === id);

  /**
   * What is between rival `s` and you: `{ facts, names, counts }`, `relations` those with a squadmate (each the facts,
   * names and the mate concerned), and `category`, the strongest thing: 'owed', 'score', 'mate', 'turned' or 'own'.
   */
  function between(s) {
    const { foes = {}, mine = [], fronts = [], at = 0 } = past;
    const f = foes[s.pilot.id] ?? {}, deeds = f.deeds ?? [];
    const placeOf = (d) => (d?.front && fronts.includes(d.front) ? `the ${d.front}` : d?.sector ? `sector ${inWords(d.sector)}` : null);
    const agoOf = (d) => (d ? ago(Math.max(0, at - d.at)) : null);
    const youShot = f.downed ?? 0, theyShot = f.kills ?? 0, wing = f.wing ?? 0;
    const relations = [];
    const relate = (w, facts, who, place = null) => relations.push({ facts: new Set(facts.filter(Boolean)), names: { who, place }, mate: w });
    for (const d of deeds) { // newest first
      if (d.who === 'you' || d.what === 'lost') continue;
      const w = flying(d.who), place = placeOf(d);
      if (d.what === 'fell') {
        if (w) relate(w, ['mateGotThem', place && 'mateGotThemAt'], w.pilot.callsign, place);
        else if (mine.includes(d.who) && !(air.squadron ?? []).includes(d.who)) relate(null, ['mateGotThemAway'], d.name);
      } else if (w) relate(w, ['gotMate'], w.pilot.callsign);
    }
    for (const w of voices()) {
      const lost = deedWith(w.mate, 'lost', s.pilot.id);
      // Their place "looks empty" only while it is (warpast.js `fallen`: the last killed with you, the place unpicked).
      if (lost) relate(w, ['killedFriend', air.fallen === lost.name && 'killedMate'], lost.name);
    }
    const category = s.owed ? 'owed' : youShot > 0 || theyShot > 0 ? 'score' : relations.length > 0 ? 'mate' : wing > 0 ? 'turned' : 'own';
    const facts = new Set([category]), names = {}, counts = {};
    if (category === 'owed') {
      names.place = placeOf(deeds.find((d) => d.what === 'let'));
      if (names.place) facts.add('owedAt');
    }
    if (category === 'score') {
      const fell = deeds.find((d) => d.what === 'fell' && d.who === 'you'), got = deeds.find((d) => d.what === 'got' && d.who === 'you');
      if (youShot > 0) {
        facts.add('youShot').add(youShot === 1 ? 'youShotOnce' : 'youShotMany');
        counts.downed = inWords(youShot);
        const kind = { kinetic: 'bySlugs', energy: 'byBeam', explosive: 'byBlast' }[fell?.kind];
        if (kind) facts.add(kind);
      }
      if (theyShot > 0) facts.add('theyShot');
      if (youShot === 1 && theyShot === 1) facts.add('oneEach');
      // Your downing of them names its own place and time ({place}, {ago}), theirs of you its own ({there}, {since}).
      Object.assign(names, { place: placeOf(fell), ago: agoOf(fell), there: placeOf(got), since: agoOf(got) });
      if (youShot > 0 && names.place) facts.add('youShotAt');
      if (youShot > 0 && names.ago) facts.add('youShotAgo');
      if (theyShot > 0 && names.there) facts.add('theyShotAt');
      if (theyShot > 0 && names.since) facts.add('theyShotAgo');
    }
    if (category === 'mate') {
      for (const x of relations[0].facts) facts.add(x);
      Object.assign(names, relations[0].names);
    }
    if (category === 'turned') {
      facts.add('turned');
      if (wing > 1) facts.add('turnedMany');
      counts.wing = inWords(wing);
    }
    if (category === 'own') ownVoice(s, facts);
    return { category, facts, names, counts, relations };
  }

  /**
   * What story.js made of `s` here, as `between` has it: their oath, to you or a mate still flying, and that they are
   * your nemesis; null for neither. Nothing else is in its facts, so its own lines are what is said.
   */
  function storyOf(s, relations) {
    const facts = new Set(), names = {}, oath = oathOf(s), toYou = oath?.to === 'you', w = oath && !toYou ? flying(oath.to) : null;
    if (toYou) facts.add('swornYou');
    if (w) {
      facts.add('swornMate');
      names.who = w.pilot.callsign;
    }
    if (s.nemesis) {
      facts.add('nemesis');
      if (s.nemesis.falls > 0) facts.add(s.nemesis.falls === 1 ? 'nemesisOnce' : 'nemesisTwice');
      if ((past.foes?.[s.pilot.id]?.wing ?? 0) > 0) facts.add('oldFriend');
      names.title = s.nemesis.title;
    }
    if (facts.size === 0) return null;
    if (s.lead && flightOf(s) > 1) facts.add('leads');
    // A mate they are sworn to answers for themselves, with where it was (relations has it).
    const theirs = w && relations.find((r) => r.mate === w);
    const sets = [{ facts: theirs ? new Set([...facts, ...theirs.facts]) : facts, names: { ...theirs?.names, ...names }, ...(w ? { mate: w } : {}) }];
    return { category: 'story', facts, names, counts: {}, sets };
  }

  /** How many of rival `s`'s side's pilots fly here now, them included. */
  const flightOf = (s) => sim.enemies.filter((e) => e.alive && e.role === 'rival' && e.side === s.pilot.side && !e.friendly).length;

  /** The facts of `s`'s own voice: a rookie's, and that this is neither navy's space. */
  function ownVoice(s, facts) {
    facts.add('own');
    if (s.pilot.tier === 'rookie') facts.add('isRookie');
    if (sim.territory?.kind === 'border' || sim.territory?.kind === 'open') facts.add('abroad');
    return facts;
  }

  /** The exchanges of `call` that fit: each set of facts with its names and the mate who would answer. */
  function talksFor(call, s, sets, counts) {
    if (notes().exchangedIn === sector()) return [];
    return EXCHANGES.filter((x) => x.call === call).flatMap((x) => sets.flatMap(({ facts, names, mate }) => {
      const mates = voices(), w = mate ?? (mates.length > 0 ? mates[rng.int(0, mates.length - 1)] : null);
      if (!w || !x.needs.every((f) => facts.has(f))) return [];
      return [{ turns: x.turns.map((t) => ({ by: t.by === 'them' ? s : w, text: t.text, after: t.after, names: spelled(names), count: x.count })) }];
    }));
  }

  /** The turns of exchange `talk` still to come, each said in its time while its speaker is there; `first` waits longer. */
  function follow(turns, talk) {
    const [turn, ...rest] = turns;
    if (!turn) return;
    later(turn.after, 1, () => {
      const by = turn.by, theirs = speakers.has(by.ship?.id);
      if (!(theirs ? here(by) : by.alive && by.pilot)) return true;
      const said = sim.radio.turn?.(turn, sim.time);
      if (said) emit({ type: 'callout', ...said, ...(theirs ? marks(by) : {}), talk: { id: talk, last: rest.length === 0 } });
      follow(rest, talk);
      return true;
    });
  }

  /** A hail may speak of your rank: one they speak of, not yet in this sector, nor RANK_HAILS times in the run. */
  const mayRank = () => {
    const said = notes().rankedIn ?? [];
    return rankKnown(sim) && said.length < RANK_HAILS && !said.includes(sector());
  };

  /** `what`, or an exchange in its place: whether something was said. `history` hails, the first in a sector. */
  function open(s, what, facts, sets, counts, names, history) {
    const talks = talksFor(what, s, sets, counts);
    const hail = history && notes().hailedIn !== sector();
    const id = `${sector()}:${s.pilot.id}`;
    const line = sim.radio.say({ what, from: [s], is: (f) => facts.has(f), names: spelled(names), who: names.who ?? null, counts, talks }, sim.time);
    if (!line) return false;
    const { turns, ...said } = line;
    const theirs = line.id === s.pilot.id, hailing = hail && theirs;
    noticed(sim, line);
    if (RANK_LINES.has(line.text)) (notes().rankedIn ??= []).push(sector());
    emit({
      type: 'callout', ...said, ...(theirs ? marks(s) : {}), ...(turns ? { talk: { id, last: false } } : {}), ...(hailing ? { hail: true } : {}),
    });
    if (hailing) notes().hailedIn = sector();
    if (turns) {
      notes().exchangedIn = sector();
      follow(turns, id);
    }
    return { exchange: Boolean(turns) };
  }

  function hail(s) {
    const told = Boolean(s.sworn || s.nemesis || s.owed); // what story.js made of them is asked for longer, so that it is heard
    let talk = null;
    later(s.lead ? 0 : STORY_AFTER, told ? 20 : RIVAL_CALLS.hail.wait, () => {
      if (!here(s)) return true;
      const left = (facts) => !sim.radio.left || sim.radio.left('hail', s, (f) => facts.has(f));
      const all = between(s), story = storyOf(s, all.relations), foe = s.pilot.callsign;
      // Their oath or their title first; with nothing of it left unsaid, what is between you; then their own voice.
      const b = story && left(story.facts) ? story : all;
      if (b.category !== 'own' && !left(b.facts)) ownVoice(s, b.facts);
      if (b !== story && s.lead && flightOf(s) > 1 && !sim.wing.some((w) => w.alive)) {
        b.facts.add('leadsAlone');
        b.counts.flight = inWords(flightOf(s));
      }
      const sets = b.sets ?? (b.category === 'mate' ? b.relations : [{ facts: b.facts, names: b.names }]);
      // One you let go has their head start to tell; anyone else may speak of your rank in place of their line.
      if (b.category !== 'owed' && mayRank()) b.facts.add('ranked');
      if (sim.lit) b.facts.add('roadLit');
      if (sim.tame) b.facts.add('dronesTame');
      if (sim.kept) b.facts.add('peaceKept');
      if (mayNotice(sim) && b.category !== 'owed') b.facts.add('starwake').add(b.category === 'score' || b.category === 'turned' ? 'knows' : 'starwake');
      talk = open(s, 'hail', b.facts, sets.map((x) => ({ ...x, names: { ...x.names, foe: nameOf(foe) } })), b.counts, b.names, s.lead && b.category !== 'own');
      if (talk && !talk.exchange) due('silence', () => !here(s) || Boolean(say(s, 'silence', b.facts, { counts: b.counts })), SILENCE_AFTER);
      return Boolean(talk);
    });
    if (notes().tauntedIn !== sector() && rng.chance(RIVAL_CALLS.taunt.chance)) {
      notes().tauntedIn = sector();
      later(rng.range(...TAUNT_AFTER), RIVAL_CALLS.taunt.wait, () => !here(s) || s.ship.pilot.breakT > 0 || Boolean(say(s, 'taunt')));
    }
  }

  function arrived(ev) {
    const ship = sim.enemies.find((e) => e.id === ev.id);
    if (!ship || !sim.player.alive) return; // nobody left to speak to
    if (ev.type === 'pilotArrive') {
      const p = ship.pilot;
      if (p.reserve) return; // a duel's unnamed pilot (duel.js) says nothing
      const s = speaker(ship, { id: p.id, callsign: p.callsign, habit: p.habit, traits: p.traits, side: p.side, tier: p.tier, background: backgroundOf(p.seed, p.side) }, 'rival', p.rival);
      Object.assign(s, { lead: ev.lead, sworn: p.sworn, nemesis: p.nemesis ?? null, owed: ship.holdUntil > sim.time });
      if (ev.lead || p.sworn || p.nemesis || s.owed) hail(s); // a flight's one hail is its leader's, but for whoever has a score to settle
    } else if (ev.type === 'aceArrive') {
      const s = speaker(ship, { id: `ace ${ev.name}`, callsign: ev.name, habit: ACE_FLYING.habit, traits: ACE_FLYING.traits, side: 'rogue' }, 'ace');
      due('aceArrive', () => {
        const facts = new Set(sim.wing.some((w) => w.alive) ? [] : ['alone']); // who flies beside you as it is said
        return !here(s) || Boolean(open(s, 'aceArrive', facts, [{ facts: new Set(), names: {} }], {}, {}, false));
      });
    } else {
      const s = speaker(ship, { id: 'reaver', callsign: 'REAVER', traits: { nerve: 0.5, aggression: 0.5 }, side: 'rogue' }, 'reaver');
      const what = sim.mission?.kind === 'wound' && !voices().some((w) => !w.mate.reserve) ? 'reaverHull' : 'reaverArrive';
      due(what, () => !here(s) || Boolean(say(s, what)));
    }
  }

  /** The facts of a parley's lines: that `s` came here sworn to you, or none. */
  const sworeAtYou = (s) => new Set(s.sworn?.to === 'you' ? ['swornYou'] : []);

  function rivalDown(s, ev) {
    if (s.kind !== 'rival') return;
    if (ev.falls >= NEMESIS.lives) { // the end of your nemesis: their own last words (none the Bloom has), a while of nothing, and one of yours
      if (theirOwn(s)) later(0, RIVAL_CALLS.nemesisEnd.wait, () => Boolean(say(s, 'nemesisEnd')));
      sim.radio.hush?.(sim.time);
      later(1, 20, () => squadSays('finished', voices(), s.ship.pilot));
      return;
    }
    if (!theirOwn(s)) return;
    const falls = (past.foes?.[s.pilot.id]?.falls ?? 0) + 1;
    const facts = new Set([s.yours && 'shot', ev.how === 'burned' && 'burned', falls >= 3 && 'thirdFall'].filter(Boolean));
    if (ev.single) due('bested', () => Boolean(say(s, 'bested', sworeAtYou(s))));
    else due('lastWords', () => Boolean(say(s, 'lastWords', facts, { counts: { falls: inWords(falls) } })));
    if (!s.yours) return; // a mate of theirs answers for it to you only when it was you or your wing
    for (const other of speakers.values()) {
      if (other === s || other.kind !== 'rival' || !here(other) || !sim.pilotLog[other.pilot.id]?.flight?.includes(s.pilot.id)) continue;
      // 'staying': not pulling out as it is said (a flight that has lost its nerve jumps).
      due('mateLost', () => !here(other) || Boolean(say(other, 'mateLost', new Set(other.ship.pilot.breakT > 0 ? [] : ['staying']), { who: s.pilot.callsign })));
    }
  }

  /** You are down, by `by` (a named pilot's callsign) or whoever struck last: their word, said and kept. */
  function youDown(by) {
    pending = [];
    const blow = lastBy.get(sim.player.id);
    const s = [...speakers.values()].find((x) => (by ? x.kind === 'rival' && x.pilot.callsign === by : blow && sim.time - blow.at <= FRESH && x.ship.id === blow.source));
    if (!s || s.kind === 'reaver' || !here(s)) return; // a bolt may land after whoever fired it is gone
    if (s.kind === 'ace') {
      say(s, 'acePaid');
      return;
    }
    const f = past.foes?.[s.pilot.id] ?? {}, deeds = f.deeds ?? [];
    const fell = deeds.find((d) => d.what === 'fell' && d.who === 'you');
    const friend = deeds.find((d) => d.what === 'lost' && (d.by === 'you' || (air.squadron ?? []).includes(d.by)));
    const place = fell?.front && past.fronts?.includes(fell.front) ? `the ${fell.front}` : fell?.sector ? `sector ${inWords(fell.sector)}` : null;
    const facts = new Set([place && 'youShotAt', friend && 'friendOwed', s.nemesis && 'nemesis', s.sworn?.to === 'you' && 'swornYou'].filter(Boolean));
    const line = say(s, 'downsYou', facts, { names: { place }, who: friend?.name ?? null });
    if (line) notes().word = { callsign: s.pilot.callsign, side: s.pilot.side, text: line.text };
  }

  function mateDown(ev) {
    const blow = lastBy.get(ev.id);
    const s = blow && sim.time - blow.at <= FRESH ? [...speakers.values()].find((x) => x.ship.id === blow.source && x.kind === 'rival') : null;
    const settled = s?.sworn && sim.wing.find((w) => w.id === ev.id)?.mate?.id === s.sworn.to;
    if (s && ev.name) due('gloat', () => !here(s) || Boolean(say(s, 'gloat', new Set(settled ? ['settled'] : []), { who: ev.callsign })));
  }

  /** One of the mates `from` calls `what` about rival `pilot`; whether it was said, or there is nobody to say it. */
  function squadSays(what, from, pilot) {
    if (from.length === 0) return true;
    const about = aboutRival(pilot);
    const line = sim.radio.say({ what, from, ...about, is: asking({ sim, air, ...about }) }, sim.time);
    if (line) emit({ type: 'callout', ...line });
    return Boolean(line);
  }

  /** A mate has sworn at a rival here (a rival's own oath is their hail): they say so. */
  function swore(ev) {
    if (ev.foe) return;
    const w = voices().find((x) => x.id === ev.id), foe = [...speakers.values()].find((s) => s.pilot.id === w?.pilot.sworn?.to);
    if (foe) later(SWEAR_AFTER, 20, () => !foe.ship.alive || squadSays('swear', voices().filter((x) => x === w), foe.ship.pilot));
  }

  /** Mate `id` has begun to mend in the Starwake's wake: they say so, if they have a name. */
  function mended(id) {
    if (mayNotice(sim)) due('mending', () => {
      const from = voices().filter((w) => w.id === id && !w.mate.reserve);
      if (from.length === 0 || !mayNotice(sim)) return true;
      const line = noticed(sim, sim.radio.say({ what: 'mending', from, is: asking({ sim, air }) }, sim.time));
      if (line) emit({ type: 'callout', ...line });
      return Boolean(line);
    });
  }

  /** The living hull's drones have come to mate `id`: they say so, if they have a name. */
  function weldedOn(id) {
    if (!voices().some((w) => w.id === id && !w.mate.reserve)) return;
    due('droneMend', () => {
      const from = voices().filter((w) => w.id === id), line = from.length > 0 && sim.radio.say({ what: 'droneMend', from, is: asking({ sim, air }) }, sim.time);
      if (line) emit({ type: 'callout', ...line });
      return from.length === 0 || Boolean(line);
    });
  }

  /** Capital ship `cap` as it speaks on the radio: under its own name. */
  const bridgeOf = ({ plan: { design } }) => ({ pilot: { id: `capital ${design}`, callsign: design.toUpperCase(), habit: null, traits: { nerve: 0.5, aggression: 0.5 } } });

  /** The enemy's capital `cap` has come in, and its crew know you (capitalstate.js meetShip): one line, once you are out to hear it. */
  function knowsYou(cap) {
    later(KNOWS_AFTER, RIVAL_CALLS.capitalKnows.wait, () => {
      if (!cap.alive) return true;
      if (sim.opening) return false;
      const line = sim.radio.say({ what: 'capitalKnows', from: [bridgeOf(cap)] }, sim.time);
      if (line) emit({ type: 'callout', ...line, side: cap.side, foe: true });
      return Boolean(line);
    });
  }

  /** Capital ship `cap` has something to say of the Starwake, under its own name: yours or theirs (none of the Bloom's speaks). */
  function seesYou(cap) {
    sighted.add(cap);
    if (cap.side === 'bloom' || !mayNotice(sim)) return;
    const yours = cap.side === sim.player.side;
    due(yours ? 'capitalSees' : 'capitalWarns', () => {
      if (!cap.alive || !mayNotice(sim)) return true;
      const line = noticed(sim, sim.radio.say({ what: yours ? 'capitalSees' : 'capitalWarns', from: [bridgeOf(cap)] }, sim.time));
      if (line) emit({ type: 'callout', ...line, ...(yours ? {} : { side: cap.side, foe: true }) });
      return Boolean(line);
    }, rng.range(...CAPITAL_AFTER));
  }

  /** The Bloom has taken mate `w` for good: their last line comes back, and somebody hears it for what it is. */
  function echo(w) {
    const { id, callsign } = w.mate;
    later(ECHO_AFTER, 20, () => {
      if (!w.alive || !notes().lastSaid?.[id]) return true;
      const last = sim.radio.echo(id, sim.time);
      if (!last) return false;
      const found = mayNotice(sim) && rng.chance(FOUND) ? noticed(sim, { text: STARWAKE.echo }).text : null; // now and then the ship itself answers
      emit({ type: 'callout', what: 'echo', id, name: nameOf(callsign), text: found ?? broken(last.text), echo: true });
      later(ECHOED_AFTER, 10, () => {
        const from = voices();
        if (from.length === 0) return true;
        const line = sim.radio.say({ what: 'echoed', from, who: callsign, is: asking({ sim, air }) }, sim.time);
        if (line) emit({ type: 'callout', ...line });
        return Boolean(line);
      });
      return true;
    });
  }

  /** The call each step of a parley (parley.js) brings from the rival. */
  const PARLEY = {
    quarterAsked: 'asksQuarter', quarterGiven: 'spared', quarterRefused: 'refused', calledOut: 'callsOut',
    challengeTaken: 'accepted', challengePassed: 'passed', challengeOff: 'broken',
  };

  /** Rival `s` says their part of a parley: an ask or a challenge only while it stands, and a mate may answer it. */
  function parleys(s, ev) {
    const what = PARLEY[ev.type], facts = sworeAtYou(s);
    if (ev.why) facts.add(ev.why);
    const standing = { asksQuarter: () => s.ship.terms === 'quarter', callsOut: () => sim.parley.call?.e === s.ship }[what];
    if (what === 'asksQuarter') s.said.add('break'); // it says they are breaking off
    due(what, () => {
      // Only one let go speaks after they have left.
      if (!(what === 'spared' ? theirOwn(s) : here(s)) || (standing && !standing())) return true;
      if (standing) return Boolean(open(s, what, facts, [{ facts, names: {} }], {}, {}, false));
      return Boolean(say(s, what, facts));
    });
  }

  function handle(ev) {
    switch (ev.type) {
      case 'quarterAsked': case 'quarterGiven': case 'quarterRefused': case 'calledOut': case 'challengeTaken': case 'challengePassed': case 'challengeOff': {
        const s = speakers.get(ev.id);
        return s && parleys(s, ev);
      }
      case 'pilotArrive': case 'aceArrive': case 'reaverArrive': return arrived(ev);
      case 'capitalArrived': {
        const cap = sim.capitals.find((c) => c.id === ev.id);
        return cap?.knows && knowsYou(cap);
      }
      case 'pilotDown': {
        const s = speakers.get(ev.id);
        return s && rivalDown(s, ev);
      }
      case 'explode': {
        const s = speakers.get(ev.id);
        return s?.kind === 'ace' && due('aceFalls', () => Boolean(say(s, 'aceFalls')));
      }
      case 'oath': return swore(ev);
      case 'wingDown': return mateDown(ev);
      case 'trailMend': return mended(ev.id);
      case 'droneMend': return weldedOn(ev.id);
      case 'playerDestroyed': return youDown(ev.by);
      default: { // riderFuse
        const w = sim.wing.find((x) => x.id === ev.host);
        return w?.mate && echo(w);
      }
    }
  }

  /** What is seen of the other side's ships as they fly: a hard hit, and a rival breaking off. */
  function watch() {
    for (const s of speakers.values()) {
      if (!here(s) || s.kind === 'reaver') continue;
      const hull = s.ship.dmg.hull;
      if (hull < s.hull && s.yours && !s.said.has('hit')) {
        s.drops.push({ at: sim.time, by: s.hull - hull });
        while (sim.time - s.drops[0].at > HARD_TIME) s.drops.shift();
        if (s.drops.reduce((n, d) => n + d.by, 0) >= HARD_SHARE * s.ship.dmg.hullMax) {
          s.said.add('hit');
          const what = s.kind === 'ace' ? 'aceHit' : 'hitHard';
          due(what, () => !here(s) || Boolean(say(s, what)));
        }
      }
      s.hull = hull;
      if (s.kind === 'rival' && s.ship.pilot?.breakT > 0 && !s.ship.rally && !s.said.has('break')) { // one only falling back says nothing
        s.said.add('break');
        // 'hurt': under half their hull, as one breaking off alone is; a broken flight takes the unhurt with it.
        due('breakOff', () => !here(s) || Boolean(say(s, 'breakOff', new Set(s.ship.dmg.hull < s.ship.dmg.hullMax / 2 ? ['hurt'] : []))));
      }
    }
  }

  /** A rival you know who is recovering calls anyway, entering a sector of theirs, once a run. */
  function ward() {
    if (notes().warded || sim.territory?.kind !== 'rival') return;
    const known = (past.ward ?? []).filter((p) => sim.territory.sides.includes(p.side));
    if (known.length === 0) return;
    const p = known[rng.int(0, known.length - 1)];
    const s = { ship: null, rival: true, kind: 'ward', pilot: { ...p, background: backgroundOf(p.seed, p.side) } };
    const counts = { out: inWords(p.out) };
    later(WARD_AFTER, RIVAL_CALLS.ward.wait, () => {
      if (!say(s, 'ward', new Set(p.out > 1 ? ['outMany'] : []), { counts })) return false;
      notes().warded = true;
      return true;
    });
  }

  return {
    /** An event of the sim's, kept for the next step. */
    saw(ev) {
      if (SEEN.has(ev.type)) inbox.push(ev);
    },
    /** A hit on `ship` by side `by` (see the world's destroy) from ship `source` (its id; -1: none). */
    struck(ship, by, source) {
      if (ship === sim.player || ship.mate) lastBy.set(ship.id, { source, at: sim.time });
      const s = speakers.get(ship.id);
      if (s) s.yours = by === 'player' || by === 'wing'; // whether "good shot" is yours to hear
      if (by !== 'player') return;
      const reaver = speakers.get((ship.mount?.host ?? ship).id);
      if (reaver?.kind === 'reaver' && !reaver.said.has('turned')) {
        reaver.said.add('turned');
        due('reaverTurn', () => !here(reaver) || Boolean(say(reaver, 'reaverTurn')));
      }
    },
    /** After the sim's step: what was seen is answered, and what waits for the air is asked for. */
    step() {
      if (!started) {
        started = true;
        ward();
      }
      if (sim.trail) for (const cap of sim.capitals) if (!sighted.has(cap)) seesYou(cap);
      for (const ev of inbox) handle(ev);
      inbox.length = 0;
      watch();
      for (let i = 0; i < pending.length; i++) {
        const p = pending[i];
        if (sim.time < p.at) continue;
        if (p.ask() || sim.time >= p.until) pending.splice(pending.indexOf(p), 1), i--;
        else p.at = sim.time + RETRY;
      }
    },
  };
}
