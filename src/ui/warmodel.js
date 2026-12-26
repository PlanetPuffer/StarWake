// The war's readouts in words (the war design, §1), apart from the page: the warp screen's caption over the front map
// (see frontmapmodel.js).
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { LINE_END, lineFor } from '../sim/campaign.js';
import { warReport } from '../sim/run.js';
import { signedText } from './figures.js';

/** A position on the line, from a side's view: `+12 of 100`, `−8 of 100`, or at the middle. */
export const lineText = (n) => (n === 0 ? 'at the middle' : `${signedText(n)} of ${LINE_END}`);
/** Where the line stands, after "stands": `at +12 of 100`, `at the middle`. */
export const standsText = (n) => (n === 0 ? lineText(0) : `at ${lineText(n)}`);

/** A front's flavour, its environments in words: `Nebula and wreck field`. */
export function frontFlavour({ environments }) {
  return environments.map((e, i) => (i === 0 ? ENVIRONMENT_NAMES[e] : ENVIRONMENT_NAMES[e].toLowerCase())).join(' and ');
}

/**
 * The warp screen's war readout for `run` (in `sim`'s sector) with `progress`'s war: the front's `name`, the `line`
 * as the run launched with it, from its side's view, the `run`'s number in the campaign and the shift it has earned
 * so far (`pending`, what banking now would move it, see run.js warReport). Null when the
 * run is not flown for a side at war.
 */
export function warReadout(progress, run, sim) {
  const c = progress.war.campaign;
  if (run.war.line === null || lineFor(c, run.side) === null) return null;
  const report = warReport(run, sim, progress);
  return { name: c.front.name, line: run.war.line, run: c.runs + 1, pending: report.to - report.from };
}

/** The warp screen's war line (see warReadout), or null for none. */
export function routeWarText(r) {
  if (!r) return null;
  return `WAR · ${r.name.toUpperCase()} · LINE ${lineText(r.line).toUpperCase()} · RUN ${r.run} · ${signedText(r.pending)} PENDING`;
}
