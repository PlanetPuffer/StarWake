// What the run-over screen says (docs/superpowers/specs/2026-12-21-run-over-and-messages-design.md, Part 1), apart from
// the page: the wake, the hero line, what the run brought, the squadron and the pilots' news, and the Details. Pure;
// src/ui/runover.js draws it.
import { RANKS, SHIPS } from '../sim/progress.js';
import { RANK_TITLES, SIDES, SIDE_IDS, STANDING_RANKS } from '../sim/sides.js';
import { markKey } from './sidemarks.js';
import { lineText } from './warmodel.js';
import { capitalLine } from './capitalmodel.js';
import { BASE_NAME, QUIET } from '../sim/base.js';
import { scoreText, signedText } from './figures.js';

/** The wake has a mark for each sector passed: smaller past WAKE_MANY sectors, at most WAKE_MAX (the last ringed). */
export const WAKE_MANY = 18;
export const WAKE_MAX = 40;
/** Lines of other pilots' news on the face; the rest are counted, and all are in the Details. */
export const NEWS_FACE = 2;

/** Each mover of the front line in words, one of it and more. */
const MOVERS = {
  rivalCleared: ['rival sector cleared', 'rival sectors cleared'],
  borderCleared: ['border cleared', 'borders cleared'],
  frontLost: ['front line lost', 'front lines lost'],
  groundWon: ['ground battle won', 'ground battles won'],
  groundPushed: ['ground battle won in open space', 'ground battles won in open space'],
  capitalRaid: ['capital raided', 'capitals raided'],
  fleetWon: ['fleet battle won', 'fleet battles won'],
  fleetLost: ['fleet battle lost', 'fleet battles lost'],
  warpHole: ['sector left by a warp hole', 'sectors left by a warp hole'],
  duelWon: ['squadron duel won', 'squadron duels won'],
  duelLost: ['squadron duel lost', 'squadron duels lost'],
  duelLeft: ['squadron duel broken off', 'squadron duels broken off'],
  rivalDowned: ['rival shot down', 'rivals shot down'],
  rivalLet: ['rival let go', 'rivals let go'],
  ourPilots: ['pilot of yours', 'pilots of yours'],
  theirPilots: ['rival pilot', 'rival pilots'],
  oneShip: ['ship can only push so far', 'ships can only push so far'], // the Starwake's ceiling (campaign.js GIVEN_PUSH)
};

/** A count with its noun: `1 run`, `8 runs`. */
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What a pilot's news says of them (see pilots.js settlePilots); `yours` when they fly for your side. */
const NEWS = {
  killed: () => 'was killed',
  downed: (n) => `was shot down, out ${count(n.out, 'run')}`,
  spared: (n) => `was let go, out ${count(n.out, 'run')}`,
  promoted: (n) => `is now a ${n.tier}`,
  joined: (n, yours) => `joined${yours ? ' your side' : ''}, a ${n.tier}`,
  named: (n) => `is your nemesis now: ${n.title}`,
  beaten: (n) => `was beaten for the last time: the end of ${n.title}`,
};

/** The news of your nemesis (story.js), said before the rest. */
const STORY = new Set(['named', 'beaten']);

/** What became of a squadron mate (campaign.js squadronLines's `fate`). */
const FATES = {
  flew: () => 'Came home',
  downed: (m) => `Shot down, back in ${count(m.out, 'run')}`,
  killed: () => 'Killed',
};

/** A mover's push in words, signed, as the table has it (a border's half included): `+14`, `−9`, `+3.5`. */
const pushText = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

/** A resolved war's path in words, from the middle; a path that kept only its last runs (PATH_MAX) starts with `…`. */
const pathText = ({ runs, path }) => [path.length < runs ? '…' : '0', ...path.map((n) => (n === 0 ? '0' : signedText(n)))].join(' → ');

/**
 * The big line in the middle and the words round it, the first that is true: the run ended the war; a new best; a
 * score; no score, the sector. Each line under it is its runs of text, a run `{ b }` said strongly.
 */
function hero(s) {
  const war = s.war, ended = war?.resolved;
  if (s.base?.fell) {
    return { kind: 'fell', tone: 'danger', crown: null, big: `${BASE_NAME} has fallen`, count: null, under: [
      [`The ${SIDES[s.base.by].short} ${s.base.by === 'bloom' ? 'overran' : 'ransacked'} it and brought the tower down. Everything is broken, and still yours. What it brought down is rebuilt at half the usual price.`],
      [`They will not be back for ${QUIET} sectors.`],
    ] };
  }
  if (ended) {
    const under = [[{ b: war.name }, `${ended.won ? ' is yours' : ' has fallen'} after ${count(ended.runs, 'run')}. Next front: `, { b: ended.next }, '.']];
    if (s.score > 0) under.push(['Score ', { b: scoreText(s.score) }, ...(s.newBest ? [', a new best'] : [])]);
    return { kind: ended.won ? 'won' : 'lost', tone: ended.won ? 'gold' : 'danger', crown: null, big: ended.won ? 'War won' : 'War lost', count: null, under };
  }
  const inIt = s.given ? ' in the Starwake' : ''; // a run it flew in has a best of its own
  if (s.score === 0) {
    return { kind: 'sector', tone: 'plain', crown: null, big: `Sector ${s.sector}`, count: null, under: s.best > 0 ? [[`Your best score${inIt} is `, { b: scoreText(s.best) }]] : [] };
  }
  const score = { big: scoreText(s.score), count: s.score };
  if (s.newBest) {
    const under = s.was > 0 ? [[{ b: scoreText(s.score - s.was) }, ` more than your last best${inIt}`]] : []; // a first best, or a summary saved before `was`, has no line
    return { kind: 'best', tone: 'gold', crown: 'New best', ...score, under };
  }
  return { kind: 'score', tone: 'plain', crown: null, ...score, under: [[`Your best${inIt} is `, { b: scoreText(s.best) }]] };
}

/**
 * A bar from `lo` to `hi` points, filled to `points`, with a tick where this run found it (`was`; null when the run
 * started at or below the bar's start).
 */
function barOf(lo, hi, points, gained) {
  const at = (p) => Math.round((100 * (p - lo)) / (hi - lo));
  const was = points - gained;
  return { now: at(points), was: was > lo ? at(was) : null };
}

/** Your rank, if the run gained standing: a promotion said as one; at the top rank no bar and no next. */
function rankPart(standing) {
  if (!standing) return null;
  const { rank, points, gained, reached } = standing;
  const title = reached ? `Promoted to ${RANK_TITLES[rank]}` : RANK_TITLES[rank];
  const next = STANDING_RANKS[rank];
  const part = { kind: 'rank', up: reached, title, bar: null, note: null, more: null };
  if (next !== undefined) {
    part.bar = barOf(rank === 0 ? 0 : STANDING_RANKS[rank - 1], next, points, gained);
    part.note = `${next - points} standing to ${RANK_TITLES[rank + 1]}`;
  }
  return part;
}

/**
 * One ship's mastery: the one that reached a rank, else the most gained, the other ships counted; at the top rank no
 * bar and no next.
 */
function masteryPart(mastery) {
  if (mastery.length === 0) return null;
  const best = (list) => list.reduce((a, b) => (b.gained > a.gained ? b : a));
  const reached = mastery.filter((m) => m.reached);
  const m = best(reached.length > 0 ? reached : mastery);
  const next = RANKS[m.rank];
  const others = mastery.length - 1;
  const part = {
    kind: 'mastery', up: m.reached, title: `${SHIPS[m.ship].name} mastery${m.rank > 0 ? ` ${m.rank}` : ''}`,
    bar: null, note: null, more: others > 0 ? `and ${count(others, 'more ship')}` : null,
  };
  if (next !== undefined) {
    part.bar = barOf(m.rank === 0 ? 0 : RANKS[m.rank - 1], next, m.points, m.gained);
    part.note = `${count(next - m.points, 'point')} to mastery ${m.rank + 1}`;
  }
  return part;
}

/** A position on the line, from your side's view, as a percentage along the bar (your ground on the left). */
const along = (n) => (n + 100) / 2;

/** The front in words over its bar; none once this run ended the war (the front is gone). */
function frontPart(war) {
  if (!war || war.resolved) return null;
  const moved = war.to - war.from;
  const rival = SIDE_IDS.find((id) => id !== war.side);
  return {
    kind: 'front', up: false, dir: moved > 0 ? 'fwd' : moved < 0 ? 'back' : 'held',
    title: moved > 0 ? `The front moved forward ${moved}` : moved < 0 ? `The front fell back ${-moved}` : 'The front held',
    name: war.name, rival, rivalName: SIDES[rival].short,
    lo: Math.min(along(war.from), along(war.to)), hi: Math.max(along(war.from), along(war.to)), now: along(war.to),
  };
}

/** Your squadron, a card each. */
const crewCards = (squadron) => squadron.map((m) => ({
  callsign: m.callsign, small: m.kills > 0 ? `${m.name} · ${count(m.kills, 'kill')}` : m.name, fate: m.fate, word: FATES[m.fate](m),
}));

/**
 * The news of pilots, your nemesis's first, then your side's: a mate's downing is said once, on their card. Each their callsign, name and
 * what it says.
 */
function pilotNews(war) {
  if (!war) return [];
  const said = new Set((war.squadron ?? []).filter((m) => m.fate !== 'flew').map((m) => m.id));
  const list = (war.pilots ?? []).filter((n) => !(said.has(n.id) && (n.what === 'downed' || n.what === 'killed')));
  const yours = (n) => n.side === war.side;
  const first = (n) => (STORY.has(n.what) ? 0 : yours(n) ? 1 : 2);
  return [...list].sort((a, b) => first(a) - first(b)).map((n) => ({
    callsign: n.callsign, name: n.name,
    text: `${yours(n) ? '' : `of the ${SIDES[n.side].short} `}${NEWS[n.what](n, yours(n))}`,
  }));
}

/** A pilot's line to you, with their side's mark as you see it (your own side's is the ally's). */
function wordOf(s) {
  if (!s.word) return null;
  const yours = s.war?.side ?? s.standing?.side ?? null;
  return { callsign: s.word.callsign, text: s.word.text, mark: markKey(s.word.side, yours) };
}

/** What left the face of the screen: sections of label and value, a section with nothing in it a note instead. */
function detailsOf(s, news) {
  const sources = [
    ['Score', s.fromScore], ['Sectors cleared', s.fromSectors], ['Trade port', s.fromPort], ['Chips', s.fromChips], ['Twists and bounties', s.fromTwists],
    ['Rescues', s.fromRescues], ['The war', s.fromWar], ['Berth, first three at half', -(s.unpaid ?? 0)], ['Warp shop', -s.spent], [BASE_NAME, -s.baseSpent],
  ].filter(([, n]) => n !== 0).map(([label, n]) => [label, signedText(n)]);
  const sections = [
    { title: 'The run', rows: [['Sectors cleared', String(s.sectorsCleared)], ...(s.fronts ? [['Ground battles', `${s.fronts.won} won, ${s.fronts.lost} lost`]] : []), [s.given ? 'Best in the Starwake' : 'Best score', scoreText(s.best)]], note: null },
    sources.length > 0
      ? { title: `Credits ${signedText(s.credits)}`, rows: sources, note: null }
      : { title: 'Credits', rows: [], note: 'Nothing earned this time.' },
  ];
  const war = s.war;
  if (war) {
    const why = war.reasons.map(({ key, count: n, move }) => [`${n} ${MOVERS[key][n === 1 ? 0 : 1]}`, pushText(move)]);
    if (why.length > 0 && war.weight < 1) why.push(['A short run', `×${war.weight}`]);
    why.push(['The line now', lineText(war.to)], ['Runs in this war', String(war.runs)]);
    const r = war.resolved;
    if (r) why.push([r.won ? 'War won' : 'War lost', `in ${count(r.runs, 'run')}`], ['The line\'s path', pathText(r)], ['Next front', r.next]);
    sections.push({ title: `The front · ${war.name}`, rows: why, note: null });
  }
  const earned = [];
  const st = s.standing;
  if (st) earned.push([`Standing · ${SIDES[st.side].short}`, `+${st.gained} · ${st.points} in all`]);
  for (const m of s.mastery) earned.push([`Mastery · ${SHIPS[m.ship].name}`, `+${m.gained} · ${m.reached ? `rank ${m.rank} reached` : `${m.points} in all`}`]);
  if (earned.length > 0) sections.push({ title: 'Rank and mastery', rows: earned, note: null });
  if (s.pods?.length) sections.push({ title: 'Seed pods', rows: [], note: s.pods.join('. ') });
  if (news.length > 0) sections.push({ title: 'Pilots', rows: news.map((n) => [`${n.callsign} (${n.name})`, n.text]), note: null });
  return sections;
}

/** The run-over screen for summary `s` (see run.js endRun and mergeSummary). */
export function summaryModel(s) {
  const news = pilotNews(s.war), flown = s.sector - (s.skipped ?? 0);
  return {
    wake: { passed: Math.min(flown, WAKE_MAX) - 1, many: flown > WAKE_MANY },
    reached: !s.war?.resolved && s.score === 0 ? null : s.sector, // with no score the hero line says the sector
    hero: hero(s),
    kills: s.kills,
    credits: s.credits,
    capital: capitalLine(s.capital), // what is broken of your capital ship, or null
    base: s.base ? { fell: s.base.fell, line: s.base.fell ? null : `${BASE_NAME} held off the ${SIDES[s.base.by].short}. ${s.base.broken > 0 ? `${s.base.broken} broken.` : 'Nothing broken.'}${s.base.wrecks ? ` ${s.base.wrecks} ${s.base.wrecks === 1 ? 'vehicle' : 'vehicles'} lost.` : ''}` } : null, // your base, if the run ended in an attack on it
    word: wordOf(s),
    brought: [rankPart(s.standing), masteryPart(s.mastery), frontPart(s.war)].filter(Boolean),
    crew: crewCards(s.war?.squadron ?? []),
    news: { lines: news.slice(0, NEWS_FACE), more: Math.max(0, news.length - NEWS_FACE) },
    details: detailsOf(s, news),
  };
}
