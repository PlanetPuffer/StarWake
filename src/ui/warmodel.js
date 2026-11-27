// The war's plain readouts (the war design, §1), until the front map (PR 4): the warp screen's line, the run
// summary's rows and the hangar's War card, all as words apart from the page.
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { SIDES } from '../sim/sides.js';
import { LINE_END, lineFor } from '../sim/campaign.js';
import { warReport } from '../sim/run.js';
import { signedText } from './hud.js';
import { rosterList } from './pilotsmodel.js';

/** A position on the line, from a side's view: `+12 of 100`, `−8 of 100`, or at the middle. */
export const lineText = (n) => (n === 0 ? 'at the middle' : `${signedText(n)} of ${LINE_END}`);

/** A front's flavour, its environments in words: `Nebula and wreck field`. */
export function frontFlavour({ environments }) {
  return environments.map((e, i) => (i === 0 ? ENVIRONMENT_NAMES[e] : ENVIRONMENT_NAMES[e].toLowerCase())).join(' and ');
}

/**
 * The warp screen's war readout for `run` (in `sim`'s sector) with `progress`'s war: the front's `name`, the `line`
 * as the run launched with it, from its side's view, the `run`'s number in the campaign and the shift it has earned
 * so far (`pending`, what banking now would move it, see run.js warReport; null for an assisted run). Null when the
 * run is not flown for a side at war.
 */
export function warReadout(progress, run, sim) {
  const c = progress.war.campaign;
  if (run.war.line === null || lineFor(c, run.side) === null) return null;
  const report = warReport(run, sim, progress);
  return { name: c.front.name, line: run.war.line, run: c.runs + 1, pending: report ? report.to - report.from : null };
}

/** The warp screen's war line (see warReadout), or null for none. */
export function routeWarText(r) {
  if (!r) return null;
  const pending = r.pending === null ? 'ASSISTED: THE LINE HOLDS' : `${signedText(r.pending)} PENDING`;
  return `WAR · ${r.name.toUpperCase()} · LINE ${lineText(r.line).toUpperCase()} · RUN ${r.run} · ${pending}`;
}

/** Each mover in words, one of it and more. */
const MOVERS = {
  rivalCleared: ['rival sector cleared', 'rival sectors cleared'],
  borderCleared: ['border cleared', 'borders cleared'],
  frontLost: ['front line lost', 'front lines lost'],
  capitalRaid: ['capital raided', 'capitals raided'],
  fleetWon: ['fleet battle won', 'fleet battles won'],
  fleetLost: ['fleet battle lost', 'fleet battles lost'],
  warpHole: ['sector left by a warp hole', 'sectors left by a warp hole'],
  ourPilots: ['pilot of yours', 'pilots of yours'],
  theirPilots: ['rival pilot', 'rival pilots'],
};

/** What a pilot's news says of them (see pilots.js settlePilots). */
const NEWS = {
  killed: () => 'killed',
  downed: (n) => `shot down, out ${runsText(n.out)}`,
  promoted: (n) => `made ${n.tier}`,
  joined: (n) => `joined, a ${n.tier}`,
};

/** A count of runs: `1 run`, `8 runs`. */
const runsText = (n) => `${n} run${n === 1 ? '' : 's'}`;

/** A mover's push in words, signed, as the table has it (a border's half included): `+14`, `−9`, `+3.5`. */
const pushText = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

/** A resolved war's path in words, from the middle; a path that kept only its last runs (PATH_MAX) starts with `…`. */
const pathText = ({ runs, path }) => [path.length < runs ? '…' : '0', ...path.map((n) => (n === 0 ? '0' : signedText(n)))].join(' → ');

/**
 * The run summary's war rows (see campaign.js bankWar's line; none for no line): how far the line moved and where it
 * stands, why (each mover, the pilots' push among them, and a short run's weight), what became of the named pilots, and
 * for a campaign it ended, won or lost, its runs and the line's path, and the next front.
 */
export function warRows(war) {
  if (!war) return [];
  const moved = war.to - war.from;
  const rows = [[`Front line · ${war.name}`, `${moved === 0 ? 'held' : signedText(moved)} · now ${lineText(war.to)} · run ${war.runs}`]];
  const why = war.reasons.map(({ key, count, move }) => `${count} ${MOVERS[key][count === 1 ? 0 : 1]} ${pushText(move)}`);
  if (why.length > 0 && war.weight < 1) why.push(`a short run ×${war.weight}`);
  if (why.length > 0) rows.push(['Why', why.join(' · ')]);
  const news = (war.pilots ?? []).map((n) => `${n.callsign} (${n.name}) ${NEWS[n.what](n)}`);
  if (news.length > 0) rows.push(['Pilots', news.join(' · ')]);
  const r = war.resolved;
  if (r) {
    rows.push([r.won ? 'War won' : 'War lost', `${war.name} in ${runsText(r.runs)} · the line ${pathText(r)}`]);
    rows.push(['Next front', r.next]);
  }
  return rows;
}

/**
 * The hangar's War card: the front, its flavour and who is at war, the campaign's number, runs flown and the line
 * (from your side's view; unaligned, the first side's, said so), the last campaigns, and your own side's roster as a
 * list (see pilotsmodel.js rosterList; null unaligned). Nothing to buy.
 */
export function warCard(progress) {
  const { campaign: c, history } = progress.war;
  const [a, b] = c.sides;
  const view = lineFor(c, progress.side);
  const line = view === null ? `line ${lineText(c.line)} for the ${SIDES[a].short}` : `line ${lineText(view)}`;
  const last = history.map((h) => `${h.name}, ${h.won ? 'won' : 'lost'} for the ${SIDES[h.side].short} in ${runsText(h.runs)}`);
  return {
    key: 'war', name: c.front.name, blurb: `${frontFlavour(c.front)} · the ${SIDES[a].short} against the ${SIDES[b].short}`,
    standing: `Campaign ${c.number} · ${runsText(c.runs)} · ${line}`,
    effect: last.length > 0 ? `Last: ${last.join(' · ')}` : 'No campaign finished yet',
    level: null, maxLevel: null, owned: view !== null, chosen: false, purchase: null, price: null, affordable: false,
    action: null, label: view === null ? 'No side' : 'At war',
    roster: rosterList(progress),
  };
}
