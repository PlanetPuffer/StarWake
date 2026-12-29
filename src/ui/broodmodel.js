// The War tab's Brood page for a Bloom pilot (the brood design, §6), laid out as the Squadron page is (see
// squadmodel.js): a row a creature, and the chosen one's record beside them.
import { BOUGHT, STAGE_FOOD, broodFlies, broodOf, regrowOf, stageOf } from '../sim/brood.js';
import { BROOD_TRACKS, broodQuote, broodRoom } from '../sim/broodshop.js';
import { ARMOUR_STEP } from '../sim/squadron.js';
import { shipStats } from '../sim/progress.js';
import { capitalPerks, shipIn } from '../sim/capitalstate.js';

const HOW = Object.freeze({
  ravenous: 'Goes after your target first', territorial: 'Stays by you and turns on whoever hits you',
  skittish: 'Weaves away when chased', relentless: 'Will not break off', clinging: 'Keeps tight to your side',
  spiteful: 'Goes for whoever hurt it last',
});
const capital = (w) => `${w[0].toUpperCase()}${w.slice(1)}`;
/** What each kind does, in a few words. */
export const KIND_TEXT = Object.freeze({
  skimmer: 'Quick acid darts', veilwing: 'Slow, heavy spits', needlefin: 'Fast, light spits',
  mimic: 'Lies shut as a rock, then springs', jelly: 'Slow; its sting eats shields',
});
const sectors = (n) => `${n} sector${n === 1 ? '' : 's'}`;

export function broodPage(progress) {
  const brood = broodOf(progress), { slots, capacity } = broodRoom(progress);
  const flying = new Set(broodFlies(brood, slots).map((m) => m.id));
  const full = brood.filter((m) => m.picked).length >= slots;
  const rows = brood.map((m) => {
    const flies = flying.has(m.id);
    const note = m.regrow > 0 ? `REGROWING · ${sectors(m.regrow).toUpperCase()}` : flies ? 'FLIES' : null;
    const line = `${capital(m.kind)} · ${stageOf(m)} · ${m.temperament}`;
    return {
      id: m.id, label: m.name, line, note, picked: m.picked, flies, disabled: !m.picked && full,
      bought: Object.keys(BOUGHT).filter((k) => m[k]).map((k) => `${BROOD_TRACKS[k].name.toLowerCase()} ${m[k]}`).join(' · '),
      spoken: `${m.name}, ${line}${m.regrow > 0 ? `, regrowing, ${sectors(m.regrow)}` : flies ? ', flies with you' : ''}`,
    };
  });
  return {
    title: 'Brood', brood: true, slots, rows,
    note: `${flying.size} of ${slots} flying with you, in every sector you fly for the Bloom. Brood ${brood.length} of ${capacity}; the Shop sells seeds.`,
  };
}

/** Creature `id`'s record, as a dossier's lines, or null. */
export function broodFile(progress, id) {
  const m = broodOf(progress).find((x) => x.id === id);
  if (!m) return null;
  const out = regrowOf(m, capitalPerks(shipIn(progress.capitals, 'bloom')).sooner);
  const stage = stageOf(m), next = stage === 'hatchling' ? ['grown', STAGE_FOOD.grown] : stage === 'grown' ? ['elder', STAGE_FOOD.elder] : null;
  return {
    name: m.name,
    lines: [
      ['Kind', `${capital(m.kind)}. ${KIND_TEXT[m.kind]}.`],
      ['Stage', next ? `${capital(stage)} · ${next[1] - m.xp} more to ${next[0]}` : capital(stage)],
      ['Temperament', `${capital(m.temperament)}. ${HOW[m.temperament]}.`],
      ['Feeds', 'A sector flown with you, and more if it eats there'],
      ['Falls', out > 0 ? `Regrows a hatchling after ${sectors(out)}` : 'Regrows a hatchling for the next sector'],
      ['Record', [`${m.kills} kill${m.kills === 1 ? '' : 's'}`, `${sectors(m.sectors)} flown`, m.fallen === 0 ? 'never fallen' : m.fallen === 1 ? 'fallen once' : `fallen ${m.fallen} times`]],
    ],
  };
}

/** What becomes of what you buy. */
export const BROOD_STAKES = 'A fallen creature loses its stage and food, and keeps its hide and regrowth.';

/** The upgrades of creature `id`, as squadmodel.js mateUpgrades lists a mate's. */
export function broodUpgrades(progress, id, midRun = false) {
  const m = broodOf(progress).find((x) => x.id === id);
  if (!m) return [];
  return Object.entries(BROOD_TRACKS).map(([track, t]) => {
    const q = broodQuote(progress, id, track);
    const level = q.level, verb = track === 'feeding' ? 'Feed' : 'Upgrade';
    const why = q.reason === 'regrowing' ? 'Regrowing: feed it once it is back.' : null;
    const label = q.reason === 'max' ? 'Max' : why ? 'Regrowing' : midRun ? 'Between runs' : `${verb} ${q.price}`;
    const now = `${t.name} for ${m.name}: level ${level} of ${t.max}${track === 'hide' && level > 1 ? `, ${Math.round((level - 1) * ARMOUR_STEP * 100)}% more hull` : ''}`;
    return {
      track, name: t.name, blurb: t.blurb, level, max: t.max, label, why,
      action: q.reason || midRun ? null : 'brood-buy', affordable: !q.reason && progress.credits >= q.price,
      spoken: q.reason ? `${now}${why ? `. ${why}` : ', the most'}` : `${now}; level ${level + 1} costs ${q.price} credits${midRun ? ', between runs' : ''}`,
    };
  });
}
