// The war map (the war map design; the war design, §4) apart from the page: whose ground each of a warp's destinations is
// on, what the map and its destinations say to a screen reader, the pilots met, the route's keys, and the views the warp
// screen and the hangar's War tab hand the drawing (warmap.js).
import { lineFor } from '../sim/campaign.js';
import { SIDES } from '../sim/sides.js';
import { isSquadron } from '../sim/sectormix.js';
import { foldMet } from '../sim/pilots.js';
import { cardLines } from './routemodel.js';
import { LEFT } from './mapplaces.js';
import { symbolOf } from './mapsymbols.js';
import { frontFlavour, lineText, routeWarText, standsText, warReadout } from './warmodel.js';
import { signedText } from './figures.js';

const short = (side) => SIDES[side]?.short ?? side;

/**
 * The map's two sides for a pilot of `side` in `campaign`: `near` yours, `far` the rival's; flying for
 * neither, the campaign's first side near, and `aligned` false.
 */
export function mapSides(campaign, side) {
  const aligned = campaign.sides.includes(side);
  const near = aligned ? side : campaign.sides[0];
  return { near, far: campaign.sides.find((s) => s !== near), aligned };
}

/** Whether a card is a border of the two sides at war (an unaligned or a Bloom pilot's), not a side's with the Bloom. */
const contested = ({ territory: t }) => t.kind === 'border' && t.sides.every((s) => s !== 'bloom' && s !== 'rogue');

/**
 * Whose ground a card is on, from who holds its sector (territory.js) and its mix (sectormix.js), for a pilot of `side` on
 * a map of sides `near` and `far`. The zones are in the pilot's own terms; which hand one lies on is another matter (see
 * warmap.js):
 * - `yours`: behind your line (your space, a squadron's defence; unaligned or of the Bloom, the near side's space, a raid in it too);
 * - `attack`: just across it (a squadron's attack into the rival's space);
 * - `rival`: across it (the rival's space);
 * - `raid`: a capital raid in the rival's space, deep in its ground (the Hive-ark's is in the Bloom's own space);
 * - `line`: a fleet battle, where the two fleets meet (whatever space it is fought in), and a border of the two sides;
 * - `border` and `bloom`: a border with the Bloom, on its shore, and its own space, a Bloom pilot's own ground too;
 * - `open`: the strip along the top, no one's space.
 */
export function zoneOf(card, { near, far, side }) {
  if (card.yourBase) return 'open';
  const { kind, sides: [holder] } = card.territory;
  if (card.battle || contested(card)) return 'line';
  if (side === 'bloom' && kind === 'yours') return 'bloom';
  if (card.capital && holder !== 'bloom') return holder === near ? 'yours' : 'raid';
  if (kind === 'yours' || kind === 'border') return kind;
  if (kind === 'rival' && holder === 'bloom') return 'bloom';
  if (kind === 'rival' && holder === far) return isSquadron(card.mix) && card.mix.role === 'attack' ? 'attack' : 'rival';
  return holder === near ? 'yours' : 'open';
}

/** Where a destination in `zone` sits, in words, on a map of `view`. */
function whereWords(card, zone, { near, aligned }) {
  if (card.yourBase) return 'in open space, on no one\'s side';
  const holder = card.territory.sides[0];
  if (zone === 'raid' || (zone === 'yours' && card.capital)) return `deep in the ${short(holder)}'s ground`;
  switch (zone) {
    case 'yours': return aligned ? 'behind your line' : `behind the line, on the ${short(near)}'s side`;
    case 'attack': return 'just across the line';
    case 'rival': return 'across the line';
    case 'line': return card.battle ? 'on the line, where the fleets meet' : 'on the line';
    case 'border': return 'at the Bloom\'s flank, across the line';
    case 'bloom': return card.territory.kind === 'yours' ? 'in your own ground' : 'at the Bloom\'s flank';
    default: return 'at the open flank';
  }
}

/**
 * Destination `i`'s accessible name for sector `sector` on a map of `view`: its key and its symbol's two lines (what its
 * button shows, so a voice control user can say it; mapsymbols.js), everything its card says (routemodel.js cardLines), and where it sits.
 */
export function destinationLabel(card, sector, i, view) {
  const { kind, what } = symbolOf(card, view.side);
  return `${i + 1} ${kind}, ${what}: ${[...cardLines(card, sector, view.aligned).map((l) => l.text), whereWords(card, zoneOf(card, view), view)].join(' · ')}`;
}

/** The route screen's keys: 1 to 5, on the digit row or the numpad, for the card at that place, your base after the last; −1 for any other. */
export function routeKey(code) {
  const m = /^(?:Digit|Numpad)([1-5])$/.exec(code);
  return m ? Number(m[1]) - 1 : -1;
}

/**
 * In which sector of the way (its number, 1 the first) each rival pilot a run has met was last seen, after a warp out of
 * sector `sector`: `prev` (`{ [id]: number }`, the warps before), with each pilot logged in this sector (`here`, its pilot
 * log) and each the run met since the last warp (in `before`, the run's met, but not yet in `prev`: met in a leg of this
 * sector) put here.
 */
export function sightingsAfter(prev, before, here, sector) {
  const out = { ...prev };
  for (const id of [...Object.keys(before), ...Object.keys(here)]) if (!out[id] || Object.hasOwn(here, id)) out[id] = sector;
  return out;
}

/**
 * The named pilots a map tells of: your side's pilots recovering (`recovering`; unaligned, none of yours), whom the
 * sentence for a screen reader names, and each rival in `sightings` (`rival`) with the `sector` they were last seen in, a
 * downed one (in `met`) said so.
 */
export function pilotMarks({ campaign, near, aligned, cast = [], sightings = {}, met = {} }) {
  const recovering = aligned ? campaign.rosters[near].filter((p) => p.out > 0).map(({ id, callsign }) => ({ kind: 'recovering', id, callsign })) : [];
  const rivals = Object.entries(sightings).flatMap(([id, sector]) => {
    const p = cast.find((x) => x.id === id) ?? Object.values(campaign.rosters).flat().find((x) => x.id === id);
    return p ? [{ kind: 'rival', id, callsign: p.callsign, downed: Boolean(met[id]?.downed), sector }] : [];
  });
  return [...recovering, ...rivals];
}

/** The pilots on the map in words, for the summary. */
function marksText(marks) {
  const rivals = marks.filter((m) => m.kind === 'rival').map((m) => `${m.callsign}${m.downed ? ' (downed)' : ''}`);
  const out = marks.filter((m) => m.kind === 'recovering').map((m) => m.callsign);
  return [rivals.length && `Rival pilots met: ${rivals.join(', ')}.`, out.length && `Recovering: ${out.join(', ')}.`].filter(Boolean);
}

/**
 * The map's text summary, what a screen reader reads in its place: the front, the campaign and the run (none on the
 * War tab), which ground is whose and on which hand (the Compact's always on the left),
 * where the line stands from your side and the shift pending, then the pilots on it.
 */
export function mapSummary(v) {
  const head = `Front map of ${v.name}${v.campaign ? `, campaign ${v.campaign}` : ''}${v.run ? `, run ${v.run}` : ''}.`;
  const parts = [head];
  const stands = `The line stands ${standsText(v.line)}`;
  const [mine, theirs] = v.near === LEFT ? ['left', 'right'] : ['right', 'left'], grounds = `ground is on the ${mine}, the ${short(v.far)}'s on the ${theirs}.`;
  if (!v.aligned) parts.push(`You fly for neither side at war, so the campaign is paused. The ${short(v.near)}'s ${grounds} ${stands} for the ${short(v.near)}.`);
  else {
    parts.push(`Your ${short(v.near)} ${grounds}`);
    if (v.pending === null || v.pending === undefined) parts.push(`${stands}.`);
    else if (v.pending === 0) parts.push(`${stands}; this run has not moved it yet.`);
    else parts.push(`${stands}; this run has earned ${signedText(v.pending)}, which moves it when the run is banked.`);
  }
  return [...parts, ...marksText(v.marks ?? [])].join(' ');
}

/**
 * The line the warp screen's map is drawn at for `run` with `progress`'s war: the line the run launched with, from its
 * side; flying for neither side (no line), the campaign's own from its first side.
 */
const routeLine = (progress, run) => run.war.line ?? lineFor(progress.war.campaign, mapSides(progress.war.campaign, run.side).near);

/**
 * The warp screen's map for `run` in `sim`'s sector with `progress`'s war: the front, its sides, the campaign's seed and
 * the run's (`runSeed`), who you fly for, the line as the run launched with it (unaligned, the campaign's own from its first side), the
 * shift pending (see warmodel.js warReadout), the sectors flown so far (`way`, where each was, see mapplaces.js markOf, the last the one you
 * are leaving; empty as the run's first is left, of which the map then places `leaving`), the pilots met, by the sector they were last seen in (`sightings`) and the caption under the title.
 */
export function routeMapView(progress, run, sim, sightings, way) {
  const c = progress.war.campaign;
  const sides = mapSides(c, run.side);
  const r = sides.aligned ? warReadout(progress, run, sim) : null;
  const met = foldMet(run.war.met ?? {}, sim.pilotLog ?? {}); // as the bank folds it: a downing once logged stands
  return {
    name: c.front.name, seed: c.seed, runSeed: run.seed, campaign: c.number, run: c.runs + 1, side: run.side, ...sides,
    line: routeLine(progress, run), from: null, pending: r ? r.pending : null, way, leaving: run,
    marks: pilotMarks({ campaign: c, ...sides, cast: run.war.pilots ?? [], sightings, met }),
    caption: routeWarText(r) ?? `FRONT · ${c.front.name.toUpperCase()} · NOT AT WAR · PAUSED`,
  };
}

/** A count of runs: `1 run`, `8 runs`. */
const runsText = (n) => `${n} run${n === 1 ? '' : 's'}`;

/**
 * The hangar's War tab for `progress`: the map's view (who you fly for, the campaign's seed, the line now from your side, and `from`, where it stood
 * before the last run, null before any; your recovering pilots marked), and the campaign in words: the front's
 * flavour and who is at war (`blurb`), its number, runs and line (`standing`; unaligned, the first side's and paused,
 * said so), the last campaigns (`history`) and the nemeses you finished (`beaten`, story.js), newest first.
 */
export function warTabView(progress) {
  const { campaign: c, history } = progress.war;
  const sides = mapSides(c, progress.side);
  const [a, b] = c.sides;
  const view = (n) => (sides.near === a ? n : -n || 0);
  const from = c.runs === 0 || c.path.length === 0 ? null : c.path.length >= 2 ? view(c.path.at(-2)) : 0;
  const line = lineFor(c, sides.near);
  return {
    name: c.front.name, seed: c.seed, campaign: c.number, run: null, side: progress.side, ...sides, line, from, pending: null,
    marks: pilotMarks({ campaign: c, ...sides }),
    blurb: `${frontFlavour(c.front)} · the ${SIDES[a].short} against the ${SIDES[b].short}`,
    standing: `Campaign ${c.number} · ${runsText(c.runs)} · line ${lineText(line)}${sides.aligned ? '' : ` for the ${SIDES[a].short} · paused`}`,
    history: history.map((h) => `${h.name}, ${h.won ? 'won' : 'lost'} for the ${SIDES[h.side].short} in ${runsText(h.runs)}`),
    beaten: (progress.war.beaten ?? []).map((b) => `${b.callsign}, ${b.title}, at ${b.front}`),
  };
}
