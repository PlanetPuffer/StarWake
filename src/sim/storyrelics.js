// The Starwake's relics (the story design, "The relics"): one from each chapter, never bought, one fitted at a time for
// whatever ship you fly. Each changes how a run is played and none touches a number of a fight. What is fitted is saved
// (`progress.relic`, absent with none); a run takes it at launch on its story (voyage.js voyageFor), where it also keeps
// what it has used of it.
import { isObjective } from './objectives.js';

/** Each relic: its name, the chapter it is found in, and its rule as Loadout says it. */
export const RELICS = Object.freeze({
  gatekey: Object.freeze({ name: 'Gate key', chapter: 1, rule: 'Once a run, redraw your route cards' }),
  graft: Object.freeze({ name: 'Graft', chapter: 2, rule: "Once a run, move a sector's twist to another" }),
});

/** The relics you have, by the story in `voyage`. */
export const relicsOf = (voyage) => Object.keys(RELICS).filter((id) => (voyage?.done ?? 0) >= RELICS[id].chapter);

/** The relic fitted in `progress`, or null: only one you have. */
export const relicFitted = ({ voyage, relic }) => (relicsOf(voyage).includes(relic) ? relic : null);

/** `progress` with relic `id` fitted in place of any other, or taken out if it is in; as it was where you have none such. */
export function fitRelic(progress, id) {
  if (!relicsOf(progress.voyage).includes(id)) return progress;
  const { relic, ...rest } = progress;
  return relic === id ? rest : { ...rest, relic: id };
}

/** Whether `run` may still redraw its route cards: it flies with the gate key, and has not. */
export const canRedraw = (run) => run.voyage?.relic === 'gatekey' && run.voyage.redrawn === undefined;
/** `run` with the cards of its next sector redrawn (run.js routeCards): kept on it, so that they are dealt so again however often they are asked for. */
export const redraw = (run) => (canRedraw(run) ? { ...run, voyage: { ...run.voyage, redrawn: run.sector + 1 } } : run);

/** Whether card `c` is a plain sector, which a twist may be moved between: no planet, raid, battle, duel or objective. */
const plain = (c) => !c.planet && !c.capital && !c.battle && !c.mix.duel && !isObjective(c.mix);
/** The moves the graft offers `run` among `cards`: a twist from one plain sector to another that has none, `{ from, to, twist }`, the first two places in `cards`; none without it, or once it is spent. */
export function graftMoves(run, cards) {
  if (run.voyage?.relic !== 'graft' || run.voyage.grafted !== undefined) return [];
  return cards.flatMap((a, from) => (!a.twist || !plain(a) ? [] : cards.flatMap((b, to) => (b.twist || !plain(b) ? [] : [{ from, to, twist: a.twist }]))));
}
/** `run` with `move` of graftMoves made on the cards of its next sector: kept on it, so that they are dealt so again however often they are asked for. */
export const graft = (run, { from, to }) => ({ ...run, voyage: { ...run.voyage, grafted: { sector: run.sector + 1, from, to } } });
/** Sector `k`'s `cards` as `run`'s graft left them: the twist, its danger and its pay, on the other card. */
export function grafted(run, k, cards) {
  const g = run.voyage?.grafted;
  if (g?.sector !== k) return cards;
  return cards.map((c, i) => (i === g.to ? { ...c, twist: cards[g.from].twist } : i === g.from ? { ...c, twist: null } : c));
}
