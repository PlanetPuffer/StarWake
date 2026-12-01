// Your squadron's picker in words (the war design, §3): the War tab's Squadron section, a row a pilot of your side's
// roster to pick or unpick, and what a pilot of yours flies with you, for their dossier. Pure: the dock draws it.
import { ITEMS } from '../sim/arsenal.js';
import { SHIPS, shipStats } from '../sim/progress.js';
import { fullName, tierOf } from '../sim/pilots.js';
import { MATE_HABITS, flownTier, mateKit, mateShip, squadronFor } from '../sim/squadron.js';

const times = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The Squadron section of `progress`'s War tab: `{ note, slots, rows }`. Flying for a side at war, `slots` is your
 * rank's (ranks.js `squadSlots`) and a row each of your side's pilots: `{ id, label, note, picked, flies, disabled,
 * spoken }`, `picked` in the pick, `flies` launching with your next run (picked, not recovering, within the slots),
 * `disabled` when they cannot be picked now (recovering, or every slot taken) and are not picked. Flying for neither,
 * no rows and a note saying why.
 */
export function squadPicker(progress) {
  const { campaign } = progress.war, side = progress.side;
  if (!campaign.sides.includes(side)) return { note: 'Fly for a side at war to pick your squadron.', slots: 0, rows: [] };
  const perks = shipStats(progress).perks, slots = perks.squadSlots;
  const pick = campaign.squadron[side] ?? [];
  const flying = new Set(squadronFor(campaign, side, perks).map((m) => m.id));
  const full = pick.length >= slots;
  const rows = campaign.rosters[side].map((p) => {
    const picked = pick.includes(p.id), flies = flying.has(p.id), out = p.out > 0;
    const note = out ? `OUT ${p.out}` : picked && !flies ? 'NO SLOT' : flies ? 'FLIES' : null;
    const why = out ? `, recovering, ${times(p.out, 'run')}` : picked && !flies ? ', picked but past your slots' : flies ? ', flies with you' : '';
    return {
      id: p.id, label: p.callsign, note, picked, flies, disabled: !picked && (out || full),
      spoken: `${p.callsign}, ${fullName(p)}, ${tierOf(p.xp)}${why}`,
    };
  });
  const veterans = perks.mates === 'veteran' ? ' Your mates arrive as veterans.' : '';
  return {
    note: `${times(flying.size, 'pilot')} of ${times(slots, 'slot')} flying with you in squadron sectors, escorts and fleet battles, in place of the wing's anonymous pilots.${veterans}`,
    slots, rows,
  };
}

/**
 * What pilot `p` of your side flies with you as a squadron mate (see squadron.js), as dossier lines: their ship, their
 * kit at the tier they fly at (your rank's floor in it) and their habit on your wing. None for a pilot of the other side
 * or with your side at war with no one.
 */
export function mateLines(progress, p) {
  const { campaign } = progress.war;
  if (!campaign.sides.includes(progress.side) || !campaign.rosters[progress.side].some((x) => x.id === p.id)) return [];
  const tier = flownTier(tierOf(p.xp), shipStats(progress).perks.mates), kit = mateKit(p.seed, tier);
  const items = [kit.primary, ...kit.secondaries, kit.module, kit.shield].filter(Boolean).map((id) => ITEMS[id].name);
  return [
    ['With your wing', `${cap(tier)} in a ${SHIPS[mateShip(p)].name}`],
    ['Wing kit', `${items.join(', ')} · level ${kit.level}`],
    ['On your wing', MATE_HABITS[p.habit]],
  ];
}
