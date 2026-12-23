// The War tab's Brood page for a Bloom pilot (the brood design, §6), laid out as the Squadron page is (see
// squadmodel.js): a row a creature, and the chosen one's record beside them.
import { REGROW_SECTORS, STAGE_FOOD, broodFlies, broodOf, stageOf } from '../sim/brood.js';
import { shipStats } from '../sim/progress.js';

const HOW = Object.freeze({
  ravenous: 'Goes after your target first', territorial: 'Stays by you and turns on whoever hits you',
  skittish: 'Weaves away when chased', relentless: 'Will not break off', clinging: 'Keeps tight to your side',
  spiteful: 'Goes for whoever hurt it last',
});
const capital = (w) => `${w[0].toUpperCase()}${w.slice(1)}`;
const sectors = (n) => `${n} sector${n === 1 ? '' : 's'}`;

export function broodPage(progress) {
  const brood = broodOf(progress), slots = shipStats(progress).perks.squadSlots;
  const flying = new Set(broodFlies(brood, slots).map((m) => m.id));
  const full = brood.filter((m) => m.picked).length >= slots;
  const rows = brood.map((m) => {
    const flies = flying.has(m.id);
    const note = m.regrow > 0 ? `REGROWING · ${sectors(m.regrow).toUpperCase()}` : flies ? 'FLIES' : null;
    const line = `${capital(m.kind)} · ${stageOf(m)} · ${m.temperament}`;
    return {
      id: m.id, label: m.name, line, note, picked: m.picked, flies, disabled: !m.picked && full, bought: '',
      spoken: `${m.name}, ${line}${m.regrow > 0 ? `, regrowing, ${sectors(m.regrow)}` : flies ? ', flies with you' : ''}`,
    };
  });
  return {
    title: 'Brood', brood: true, slots, rows,
    note: `${flying.size} of ${slots} flying with you, in every sector you fly for the Bloom.`,
  };
}

/** Creature `id`'s record, as a dossier's lines, or null. */
export function broodFile(progress, id) {
  const m = broodOf(progress).find((x) => x.id === id);
  if (!m) return null;
  const stage = stageOf(m), next = stage === 'hatchling' ? ['grown', STAGE_FOOD.grown] : stage === 'grown' ? ['elder', STAGE_FOOD.elder] : null;
  return {
    name: m.name,
    lines: [
      ['Kind', capital(m.kind)],
      ['Stage', next ? `${capital(stage)} · ${next[1] - m.xp} more to ${next[0]}` : capital(stage)],
      ['Temperament', `${capital(m.temperament)}. ${HOW[m.temperament]}.`],
      ['Feeds', 'A sector flown with you, and more if it eats there'],
      ['Falls', `Regrows a hatchling after ${REGROW_SECTORS} sectors`],
      ['Record', [`${m.kills} kill${m.kills === 1 ? '' : 's'}`, `${sectors(m.sectors)} flown`, m.fallen === 0 ? 'never fallen' : m.fallen === 1 ? 'fallen once' : `fallen ${m.fallen} times`]],
    ],
  };
}
