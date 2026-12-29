// The Log tab of the dock (docs/superpowers/specs/2026-12-23-starwake-story-design.md): the Starwake's story as you have
// found it. Chapters down the side; the one chosen with its recordings, then the line the log closes it with once all four
// are there, and once its sector is done the page and the relic found in it. A chapter you have not reached shows its rank
// and nothing else, and one not yet in the game (voyage.js CHAPTERS_OUT) nothing at all. The model is pure.
import { CHAPTERS_OUT, EACH, chapterOpen, newVoyage, rankFor } from '../sim/voyage.js';
import { CHAPTERS, ENDINGS, headOf } from '../sim/voyagewords.js';
import { RELICS, relicsOf } from '../sim/storyrelics.js';
import { MARKS } from './mystery.js';

/** How a recording is come by, said while a chapter is open with one still to find. */
export const FIND = 'An amber light on a dead satellite is a recording. Shoot it open.';

/** Chapter `n`'s name, `done` chapters' sectors won: the last one's is the ship's, shown nowhere before it is yours. */
const titleOf = (n, done) => (n === CHAPTERS.length && done < n ? MARKS : CHAPTERS[n - 1].name);

/**
 * The tab for `voyage` (what is saved, or the run's own) at `rank` (voyage.js voyageRank), with chapter `pick` chosen (the
 * last reached without one): `chapters`, each `{ n, title, count, open }` (a closed one titled by its rank), and `shown`
 * the chosen one's `{ title, recordings: [{ head, text }], find, line, page, relic, ends }`, each null where it has none yet; `ends` the endings you have had, pages as `page` is.
 */
export function logTab(voyage, rank, pick = null, out = CHAPTERS_OUT) {
  const { heard, done } = voyage ?? newVoyage();
  const chapters = CHAPTERS.slice(0, out).map(({ name }, i) => {
    const n = i + 1, found = Math.min(EACH, Math.max(0, heard - EACH * i));
    const open = found > 0 || chapterOpen(n, { rank, done }, out); // what you have heard stays yours, whatever your rank
    return { n, title: open ? titleOf(n, done) : `Rank ${rankFor(n)}`, count: open ? `${found}/${EACH}` : null, open, found };
  });
  const at = chapters.find((c) => c.open && c.n === pick) ?? chapters.findLast((c) => c.open) ?? null;
  if (!at) return { chapters, shown: null };
  const c = CHAPTERS[at.n - 1], all = at.found === EACH, finished = done >= at.n;
  return {
    chapters,
    shown: {
      n: at.n, title: titleOf(at.n, done), recordings: c.recordings.slice(0, at.found).map((r) => ({ head: headOf(r), text: r.text })),
      find: all ? null : FIND, line: all ? c.line : null, page: finished ? c.page : null, relic: finished && relicsOf(voyage).some((id) => RELICS[id].chapter === at.n) ? c.relic : null,
      ends: finished && at.n === CHAPTERS.length ? (voyage.ends ?? []).map((side) => ENDINGS[side]) : [],
    },
  };
}

/** Draw `model` (logTab's) into `parent` with the dock's own `el` and `button`. */
export function drawLogTab(parent, { chapters, shown }, { el, button }) {
  const wrap = el('div', 'war story', parent), rail = el('nav', 'war-rail', wrap);
  rail.setAttribute('aria-label', 'Chapters');
  for (const c of chapters) {
    if (!c.open) {
      el('span', 'war-page shut', rail, c.title);
      continue;
    }
    const b = button(rail, 'war-page', '', { act: 'chapter', chapter: String(c.n) }, { pressed: c.n === shown.n });
    el('span', 'shop-cat-name', b, c.title);
    el('span', 'shop-cat-count', b, c.count);
  }
  const main = el('div', 'war-shown story-shown', wrap);
  if (!shown) return;
  el('h3', null, main, shown.title);
  for (const r of shown.recordings) {
    const box = el('div', 'story-recording', main);
    el('h4', null, box, r.head);
    el('p', null, box, r.text);
  }
  if (shown.find) el('p', 'dock-note', main, shown.find);
  if (shown.line) el('p', 'story-line', main, shown.line);
  for (const { title, paragraphs } of [shown.page, ...shown.ends].filter(Boolean)) {
    const page = el('section', 'story-page', main);
    el('h4', null, page, title);
    for (const text of paragraphs) el('p', null, page, text);
  }
  if (shown.relic) el('p', 'dock-note', main, `Relic: ${shown.relic}`);
}
