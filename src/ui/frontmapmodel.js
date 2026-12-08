// The front map (the war design, §4) apart from the page: a map of the campaign's front in map units (MAP_W across,
// MAP_H down), your side's ground on the left edge and the rival's on the right, the line between them where it
// stands, open space along the top flank and the Bloom's along the foot. A warp's destinations are points on it,
// placed from each card's own data and the line alone (where a point sits says what it is), and the named pilots are
// marks on it. The warp screen, the run summary and the hangar's War tab draw it (see frontmap.js).
import { LINE_END, lineFor } from '../sim/campaign.js';
import { SIDES, SIDE_IDS } from '../sim/sides.js';
import { isSquadron } from '../sim/sectormix.js';
import { foldMet } from '../sim/pilots.js';
import { bossSector } from '../sim/run.js';
import { cardLines } from './routemodel.js';
import { signedText } from './hud.js';
import { frontFlavour, lineText, routeWarText, standsText, warReadout } from './warmodel.js';

/** The map's size in its own units: one unit is the same length across and down. */
export const MAP_W = 100, MAP_H = 60;
/** Each side's home ground: a band this wide at its edge, past the reach of the line. */
export const HOME = 8;
/** The flanks: a band this tall along the top (open space, the rogues') and along the foot (the Bloom's). */
export const FLANK = 12;
/** The least distance between two destinations' centres, so no point covers another. */
export const GAP = 8;
const MID = MAP_H / 2;
/** A pilot's mark: the room its label takes to its right (closer to the edge it goes left), and the step between stacked marks. */
const MARK_ROOM = 20, MARK_STEP = 3.5;
const TOP = FLANK / 2, FOOT = MAP_H - FLANK / 2;

const clampLine = (n) => Math.max(-LINE_END, Math.min(LINE_END, n));
const short = (side) => SIDES[side]?.short ?? side;

/** Where the line at `line` (your side's view, −LINE_END to LINE_END) is drawn across the map: between the homes. */
export const lineX = (line) => HOME + ((clampLine(line) + LINE_END) / (2 * LINE_END)) * (MAP_W - 2 * HOME);

/**
 * The map's two sides for a pilot of `side` in `campaign`: `near` (the left edge) yours, `far` the rival's; flying for
 * neither, the campaign's first side near, and `aligned` false.
 */
export function mapSides(campaign, side) {
  const aligned = campaign.sides.includes(side);
  const near = aligned ? side : campaign.sides[0];
  return { near, far: campaign.sides.find((s) => s !== near), aligned };
}

/**
 * What a card is on the map, from who holds its sector (territory.js) and its mix (sectormix.js), for a map of sides
 * `near` and `far`:
 * - `behind`: behind your line (your space, a squadron's defence; unaligned, the near side's space);
 * - `attack`: just across it (a squadron's attack into the rival's space);
 * - `rival`: across it (the rival's space);
 * - `raid`: a capital raid, on its holder's home ground;
 * - `battle`: a fleet battle, on the line itself, where the two fleets meet (whatever space it is fought in);
 * - `border` and `bloom`: the Bloom's flank (a border with it, its own space);
 * - `open`: the top flank, no one's space, and the fallback for a kind of territory the map does not know.
 * A mix the map does not know (an objective sector's) is placed by who holds it, as a solo sector is.
 */
export function zoneOf(card, { near, far }) {
  const t = card.territory;
  if (card.battle) return 'battle';
  if (card.capital) return 'raid';
  switch (t?.kind) {
    case 'yours': return 'behind';
    case 'rival': {
      const holder = t.sides[0];
      if (holder === 'bloom') return 'bloom';
      if (holder === far) return isSquadron(card.mix) && card.mix.role === 'attack' ? 'attack' : 'rival';
      return holder === near ? 'behind' : 'open';
    }
    case 'border': return 'border';
    default: return 'open';
  }
}

/**
 * Where a card in `zone` would sit with nothing else on the map, on a map of `view` (its sides and `line`): its
 * `x`, `y`, the `range` of x it may be moved along to keep clear of others, the way it moves first (`dir`), and
 * whether it sits on a `flank` (moved along it) or in the middle band (moved up and down first).
 */
/** Whether a border card is between the two sides at war (an unaligned pilot's), not a side and the Bloom or the rogues. */
const contested = (card) => card.territory.sides.every((s) => s !== 'bloom' && s !== 'rogue');

function basis(card, zone, { near, line }) {
  const L = lineX(line);
  const behind = [2, L - 3], across = [L + 3, MAP_W - 2], whole = [2, MAP_W - 2];
  const room = MAP_W - HOME - L; // from the line to the rival's home ground
  switch (zone) {
    case 'behind': return { x: L - Math.max(9, (L - HOME) / 2), y: MID, range: behind, dir: -1, flank: false };
    case 'attack': return { x: L + 7, y: MID, range: across, dir: 1, flank: false };
    case 'rival': return { x: L + Math.max(16, room / 2 + 4), y: MID, range: across, dir: 1, flank: false };
    case 'raid': return card.territory?.sides?.[0] === near
      ? { x: HOME / 2, y: MID, range: behind, dir: 1, flank: false }
      : { x: MAP_W - HOME / 2, y: MID, range: across, dir: -1, flank: false };
    case 'battle': return { x: L, y: MID, range: whole, dir: 1, flank: false }; // on the line itself, moved up and down off it first
    case 'border': return contested(card) // unaligned, the two sides at war: on the line itself
      ? { x: L, y: MID, range: whole, dir: 1, flank: false }
      : { x: L + Math.max(10, room / 2), y: FOOT, range: whole, dir: 1, flank: true };
    case 'bloom': return { x: L + Math.max(22, room * 0.8), y: FOOT, range: whole, dir: 1, flank: true };
    default: return { x: L, y: TOP, range: whole, dir: 1, flank: true };
  }
}

const clampTo = ([lo, hi], x) => Math.max(lo, Math.min(hi, x));
/** The middle band's moves, up and down first and then away from the line; a flank's, along it either way. */
const MIDDLE_STEPS = [0, 1, 2].flatMap((k) => [0, GAP, -GAP, 2 * GAP, -2 * GAP].map((dy) => [k * 10, dy]));
const FLANK_STEPS = [0, 12, -12, 24, -24, 36, -36, 48, -48].map((dx) => [dx, 0]);

/** Where a sector of this card's data sits on a map of `view`, alone (a named pilot's last known place): `{ zone, x, y }`. */
export function spotOf(card, view) {
  const zone = zoneOf(card, view);
  const b = basis(card, zone, view);
  return { zone, x: clampTo(b.range, b.x), y: b.y };
}

/**
 * Where each of `cards` sits on a map of `view` (its sides and `line`), in card order: `{ index, zone, x, y }`. Each
 * goes where its zone puts it (see basis), moved by the first of its zone's steps that keeps it GAP from those
 * before it and on its own side of the line. Deterministic: the cards' data and the line, nothing drawn.
 */
export function placeCards(cards, view) {
  const placed = [];
  for (const card of cards) {
    const zone = zoneOf(card, view);
    const b = basis(card, zone, view);
    const at = ([dx, dy]) => ({ x: clampTo(b.range, b.x + dx * b.dir), y: b.y + dy });
    const steps = b.flank ? FLANK_STEPS : MIDDLE_STEPS;
    const free = steps.map(at).find((p) => placed.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= GAP)) ?? at(steps[0]);
    placed.push({ index: card.index, zone, ...free });
  }
  return placed;
}

/** Where the line would stand if the run banked now, `line` moved by `pending`; null when it would not move. */
export const pendingLine = (line, pending) => (pending ? clampLine(line + pending) : null);

/** Where a destination in `zone` sits, in words, on a map of `view`. */
function whereWords(card, zone, { near, aligned }) {
  switch (zone) {
    case 'behind': return aligned ? 'behind your line' : `behind the line, on the ${short(near)}'s side`;
    case 'attack': return 'just across the line';
    case 'rival': return 'across the line';
    case 'raid': return `deep in the ${short(card.territory?.sides?.[0])}'s ground`;
    case 'battle': return 'on the line, where the fleets meet';
    case 'border': return contested(card) ? 'on the line' : 'at the Bloom\'s flank, across the line';
    case 'bloom': return 'at the Bloom\'s flank';
    default: return 'at the open flank';
  }
}

/**
 * Destination `i`'s accessible name for sector `sector`: its key and its tag (what its button shows, so a voice
 * control user can say it), everything its card says (routemodel.js cardLines), and where it sits on the map.
 */
export const destinationLabel = (card, sector, zone, i, view) =>
  `${i + 1} ${destinationTag(card, zone, view)}: ${[...cardLines(card, sector).map((l) => l.text), whereWords(card, zone, view)].join(' · ')}`;

/**
 * A destination's tag on the map, what it is in a word: and a kind of sector the map does not know, its own name; a
 * boss sector's (see run.js bossSector) marked BOSS, so the choice reads without opening its card.
 */
export function destinationTag(card, zone, view) {
  if (zone === 'battle') return 'FLEET BATTLE';
  const holder = card.territory?.sides?.[0];
  const word = {
    behind: view.aligned ? (isSquadron(card.mix) ? 'DEFENCE' : 'YOUR SPACE') : short(holder).toUpperCase(),
    attack: 'ATTACK', rival: short(holder).toUpperCase(), raid: 'RAID', border: 'BORDER', bloom: 'BLOOM', open: 'OPEN',
  }[zone];
  const kind = card.mix?.kind;
  const tag = kind && kind !== 'solo' && kind !== 'squadron' ? `${word} · ${kind.toUpperCase()}` : word;
  return bossSector(card) ? `${tag} · BOSS` : tag;
}

/** The route screen's keys: 1 to 4, on the digit row or the numpad, for the card at that place; −1 for any other. */
export function routeKey(code) {
  const m = /^(?:Digit|Numpad)([1-4])$/.exec(code);
  return m ? Number(m[1]) - 1 : -1;
}

/**
 * Where the rival pilots a run has met were last seen, after a warp out of a sector at `spot` (`{ x, y }`): `prev`
 * (`{ [id]: spot }`, the warps before), with each pilot logged in this sector (`here`, its pilot log) and each the run
 * met since the last warp (in `before`, the run's met, but not yet in `prev`: met in a leg of this sector) put here.
 */
export function sightingsAfter(prev, before, here, spot) {
  const out = { ...prev };
  for (const id of [...Object.keys(before), ...Object.keys(here)]) if (!out[id] || Object.hasOwn(here, id)) out[id] = spot;
  return out;
}

/**
 * The named pilots on the map: your side's pilots recovering (`recovering`, with the runs they are `out`), stacked on
 * your home ground; and each rival in `sightings` (`rival`) by where they were last seen, a downed one (in `met`)
 * said so, a rival of yours (`cast`'s `rival`) starred. Every mark stays on the map: one near the rival's edge has its
 * label to its left (`flip`), and several met in one place stack upward, or downward from near the top. Unaligned,
 * none of yours.
 */
export function pilotMarks({ campaign, near, aligned, cast = [], sightings = {}, met = {} }) {
  const out = aligned ? campaign.rosters[near].filter((p) => p.out > 0) : [];
  const band = MAP_H - 2 * FLANK;
  const recovering = out.map((p, k) => ({ kind: 'recovering', id: p.id, callsign: p.callsign, out: p.out, x: HOME / 2, y: FLANK + ((k + 1) * band) / (out.length + 1), flip: false }));
  const stacked = {};
  const rivals = Object.entries(sightings).flatMap(([id, at]) => {
    const p = cast.find((x) => x.id === id) ?? Object.values(campaign.rosters).flat().find((x) => x.id === id);
    if (!p) return [];
    const k = (stacked[`${at.x},${at.y}`] = (stacked[`${at.x},${at.y}`] ?? -1) + 1);
    const flip = at.x > MAP_W - MARK_ROOM;
    const x = clampTo([2, MAP_W - 2], at.x + (flip ? -3 : 3));
    const up = at.y - 5 - MARK_STEP * k, down = at.y + 5 + MARK_STEP * k;
    return [{ kind: 'rival', id, callsign: p.callsign, rival: Boolean(p.rival), downed: Boolean(met[id]?.downed), x, y: clampTo([2, MAP_H - 2], at.y - 5 < 2 ? down : up), flip }];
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
 * War tab), which ground is whose, where the line stands from your side and the shift pending (or that an assisted
 * run holds it), then the pilots on it.
 */
export function mapSummary(v) {
  const head = `Front map of ${v.name}${v.campaign ? `, campaign ${v.campaign}` : ''}${v.run ? `, run ${v.run}` : ''}.`;
  const parts = [head];
  const stands = `The line stands ${standsText(v.line)}`;
  if (!v.aligned) parts.push(`You fly for neither side at war, so the campaign is paused. ${stands} for the ${short(v.near)}.`);
  else {
    parts.push(`Your ${short(v.near)} ground is on the left, the ${short(v.far)}'s on the right.`);
    if (v.assisted) parts.push(`${stands}. An assisted run: the line holds.`);
    else if (v.pending === null || v.pending === undefined) parts.push(`${stands}.`);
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

/** Where on the warp screen's map the sector `run` is in sits (see spotOf): where the pilots met in it were last seen. */
export function sectorSpot(progress, run) {
  return spotOf(run, { ...mapSides(progress.war.campaign, run.side), line: routeLine(progress, run) });
}

/**
 * The warp screen's map for `run` in `sim`'s sector with `progress`'s war, the rivals met marked at `sightings`: the
 * front, its sides, the line as the run launched with it (unaligned, the campaign's own from its first side), the
 * shift pending (see warmodel.js warReadout), the pilots' marks and the caption under the title.
 */
export function routeMapView(progress, run, sim, sightings) {
  const c = progress.war.campaign;
  const sides = mapSides(c, run.side);
  const r = sides.aligned ? warReadout(progress, run, sim) : null;
  const met = foldMet(run.war.met ?? {}, sim.pilotLog ?? {}); // as the bank folds it: a downing once logged stands
  return {
    name: c.front.name, campaign: c.number, run: c.runs + 1, ...sides,
    line: routeLine(progress, run), pending: r ? r.pending : null, assisted: Boolean(r) && r.pending === null,
    marks: pilotMarks({ campaign: c, ...sides, cast: run.war.pilots ?? [], sightings, met }),
    caption: routeWarText(r) ?? `FRONT · ${c.front.name.toUpperCase()} · NOT AT WAR · PAUSED`,
  };
}

/** A count of runs: `1 run`, `8 runs`. */
const runsText = (n) => `${n} run${n === 1 ? '' : 's'}`;

/**
 * The hangar's War tab for `progress`: the map's view (the line now from your side, and `from`, where it stood
 * before the last run, null before any; your recovering pilots marked), and the campaign in words: the front's
 * flavour and who is at war (`blurb`), its number, runs and line (`standing`; unaligned, the first side's and paused,
 * said so), and the last campaigns (`history`).
 */
export function warTabView(progress) {
  const { campaign: c, history } = progress.war;
  const sides = mapSides(c, progress.side);
  const [a, b] = c.sides;
  const view = (n) => (sides.near === a ? n : -n || 0);
  const from = c.runs === 0 || c.path.length === 0 ? null : c.path.length >= 2 ? view(c.path.at(-2)) : 0;
  const line = lineFor(c, sides.near);
  return {
    name: c.front.name, campaign: c.number, run: null, ...sides, line, from, pending: null,
    marks: pilotMarks({ campaign: c, ...sides }),
    blurb: `${frontFlavour(c.front)} · the ${SIDES[a].short} against the ${SIDES[b].short}`,
    standing: `Campaign ${c.number} · ${runsText(c.runs)} · line ${lineText(line)}${sides.aligned ? '' : ` for the ${SIDES[a].short} · paused`}`,
    history: history.map((h) => `${h.name}, ${h.won ? 'won' : 'lost'} for the ${SIDES[h.side].short} in ${runsText(h.runs)}`),
  };
}

/**
 * The run summary's maps for its war line (see campaign.js bankWar; none for no line): the front with the line
 * moving `from` where it stood to where it stands, from the run's side; for a war it ended, its end (`ending`) and
 * the next front, its line at the middle.
 */
export function summaryMaps(war) {
  if (!war) return [];
  const near = war.side, far = SIDE_IDS.find((s) => s !== near);
  const map = (name, from, line, ending) => ({ name, campaign: null, run: null, near, far, aligned: true, from, line, pending: null, marks: [], ending });
  const r = war.resolved;
  if (!r) return [map(war.name, war.from, war.to, null)];
  return [map(war.name, war.from, war.to, r.won ? 'WAR WON' : 'WAR LOST'), map(r.next, null, 0, 'NEXT FRONT')];
}
