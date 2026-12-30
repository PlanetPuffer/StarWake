// The Starwake's relics (the story design, "The relics"): one from each chapter, never bought, one fitted at a time for
// whatever ship you fly. Each changes how a run is played; the wreck drones and the two guns alone make you stronger. What is fitted is saved
// (`progress.relic`, absent with none); a run takes it at launch on its story (voyage.js voyageFor), where it also keeps
// what it has used of it.

/** Each relic: its name, the chapter it is found in, and its rule as Loadout says it. */
export const RELICS = Object.freeze({
  gatekey: Object.freeze({ name: 'Gate key', chapter: 1, rule: 'Once a run, redraw your route cards' }),
  wreckdrones: Object.freeze({ name: 'Wreck drones', chapter: 2, rule: 'Drones at wrecks come and mend your hull' }),
  twoguns: Object.freeze({ name: 'Two guns', chapter: 3, rule: 'They fly at your side and fire where you aim' }),
  lamp: Object.freeze({ name: "The old guard's lamp", chapter: 4, rule: 'Badly hurt, the old guard may come. Once a run' }),
  berth: Object.freeze({ name: 'Berth', chapter: 5, rule: 'A run begins at sector 4. Its first three sectors pay half' }),
});

/** The relics you have, by the story in `voyage`. */
export const relicsOf = (voyage) => Object.keys(RELICS).filter((id) => (voyage?.done ?? 0) >= RELICS[id].chapter);

/** What a relic no longer in the game is now: the graft moved a twist, in builds before the wreck drones took its place. */
const NOW = Object.freeze({ graft: 'wreckdrones' });
/** The relic fitted in `progress`, or null: only one you have. */
export function relicFitted({ voyage, relic }) {
  const id = NOW[relic] ?? relic;
  return relicsOf(voyage).includes(id) ? id : null;
}

/** `progress` with relic `id` fitted in place of any other, or taken out if it is in; as it was where you have none such. */
export function fitRelic(progress, id) {
  if (!relicsOf(progress.voyage).includes(id)) return progress;
  const { relic, ...rest } = progress;
  return relic === id ? rest : { ...rest, relic: id };
}

/** Whether `run` may still redraw its route cards: it flies with the gate key, and has not. */
export const canRedraw = (run) => run.voyage?.relic === 'gatekey' && run.voyage.redrawn === undefined;
/** `run` with `cards`, its next sector's, redrawn (run.js routeCards): kept on it, so that they are dealt so again however often they are asked for. Rogue space among them has been offered, and is not again. */
export const redraw = (run, cards) => (canRedraw(run) ? { ...run, ...(cards[0].rogueOffered && { rogueOffered: true }), voyage: { ...run.voyage, redrawn: run.sector + 1 } } : run);

/** Whether a run's `voyage` flies with the wreck drones, which come to mend your ship (wreckcrews.js). */
export const crewsMend = (voyage) => voyage?.relic === 'wreckdrones';
/** …and with the two guns at its side (twoguns.js). */
export const gunsFly = (voyage) => voyage?.relic === 'twoguns';
/** …and with the old guard's lamp: badly hurt, he may come (guardhelp.js). */
export const guardComes = (voyage) => voyage?.relic === 'lamp';
/** The sector a run with `voyage` begins at: the berth's, or the first. */
export const beginsAt = (voyage) => (voyage?.relic === 'berth' ? 4 : 1);
