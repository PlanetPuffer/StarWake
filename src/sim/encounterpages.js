// The Encounters tab's pages (docs/superpowers/specs/2026-11-26-encounters-sides-design.md): one per side in the sim
// (SIM_SIDES), each holding every type that side builds, staged in its look, under the catalogue's kinds
// (encounters.js ENCOUNTER_SECTIONS); then a page for each kind that no side builds (satellites, ground targets,
// bosses, capital ships). Who builds what is one rule: a type a side builds in its own look (sidekits.js buildersOf: a
// shared role every raider side, a side-unique role its own side alone), and the Bloom its creatures. So a new
// side-unique raider lands on its side's page by being listed in sides.js OWN_SIDE, a new creature (as the skimmer
// did) on the Bloom's by being listed under Creatures, and a new type on a kind's page by being listed in that kind.
//
// Every page is a `kind` of page: a `roster` of encounters, drawn as tiles, or a side at war's `pilots`, right after
// its roster page: its named pilots, who are the campaign's (pilotsmodel.js), not the catalogue's, so the page holds
// no sections. The pilot chosen there is staged in their own ship (show.js stageShow).
import { ENCOUNTER_SECTIONS } from './encounters.js';
import { SIDE_IDS, SIM_SIDES, sideCopy } from './sides.js';
import { buildersOf } from '../gen/sidekits.js';

/** The kinds of the catalogue whose every type is the Bloom's. */
const BLOOM_KINDS = new Set(['Creatures']);

/** Whether `side` builds type `id`, listed under kind `kind`. */
const builds = (side, id, kind) => buildersOf(id).includes(side) || (side === 'bloom' && BLOOM_KINDS.has(kind));

/** The catalogue's kinds, each holding only the types `keep(id, kind)` keeps; kinds left empty dropped. */
const kinds = (keep) => ENCOUNTER_SECTIONS
  .map(({ title, ids }) => ({ title, ids: Object.freeze(ids.filter((id) => keep(id, title))) }))
  .filter((s) => s.ids.length > 0)
  .map((s) => Object.freeze(s));

const sidePages = SIM_SIDES.flatMap((side) => [
  { id: side, title: sideCopy(side).short, side, kind: 'roster', sections: kinds((id, kind) => builds(side, id, kind)) },
  ...(SIDE_IDS.includes(side) ? [{ id: `${side}-pilots`, title: `${sideCopy(side).short} pilots`, side, kind: 'pilots', sections: [] }] : []),
]);
const kindPages = kinds((id, kind) => !SIM_SIDES.some((side) => builds(side, id, kind)))
  .map((s) => ({ id: s.title.toLowerCase().replaceAll(' ', '-'), title: s.title, side: null, kind: 'roster', sections: Object.freeze([s]) }));

/** The pages in order, each `{ id, title, side (null for a kind's page), kind, sections: [{ title, ids }] }`. */
export const ENCOUNTER_PAGES = Object.freeze([...sidePages, ...kindPages].map((p) => Object.freeze({ ...p, sections: Object.freeze(p.sections) })));

const BY_ID = new Map(ENCOUNTER_PAGES.map((p) => [p.id, p]));

/** Page `id`. */
export function pageOf(id) {
  if (!BY_ID.has(id)) throw new Error(`no encounters page '${id}'`);
  return BY_ID.get(id);
}

/** The side whose look type `id` is staged in on page `pageId`: the page's side where it builds it in its own look, else none (the type's own). */
export function entrySide(pageId, id) {
  const page = pageOf(pageId);
  if (!page.sections.some((s) => s.ids.includes(id))) throw new Error(`${id} is not on the ${pageId} page`);
  return page.side && buildersOf(id).includes(page.side) ? page.side : null;
}
