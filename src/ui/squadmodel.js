// Your squadron's picker in words (the war design, §3): the War tab's Squadron section, a row a pilot of your side's
// roster to pick or unpick, and what a pilot of yours flies with you, for their dossier. Pure: the dock draws it.
import { broodPage } from './broodmodel.js';
import { ITEMS, MAX_LEVEL } from '../sim/arsenal.js';
import { SHIPS, shipStats } from '../sim/progress.js';
import { MEDIC_STEP, SEAT_STEP, TIERS, fullName, tierOf, upgradesOf } from '../sim/pilots.js';
import { ARMOUR_STEP, MATE_HABITS, MATE_LEVEL, MATE_TRACKS, flownTier, mateArmour, mateKit, mateLevel, mateQuote, mateShip, squadronFor } from '../sim/squadron.js';
import { CARRY_VETERANS } from '../sim/campaign.js';

const times = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The Squadron section of `progress`'s War tab: `{ note, slots, rows }`. Flying for a side at war, `slots` is your
 * rank's (ranks.js `squadSlots`) and a row each of your side's pilots: `{ id, label, note, picked, flies, disabled,
 * spoken, line, bought }`, `picked` in the pick, `flies` launching with your next run (picked, not recovering, within the
 * slots), `disabled` when they cannot be picked now (recovering, or every slot taken) and are not picked, `line` their
 * name, tier and what you have put into them (see rowLine), `bought` the last alone, for the spoken label. Flying for neither (the Bloom is never at war), no rows and
 * a note saying why.
 */
export function squadPicker(progress) {
  const { campaign } = progress.war, side = progress.side;
  if (side === 'bloom') return broodPage(progress);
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
      spoken: `${p.callsign}, ${fullName(p)}, ${tierOf(p.xp)}${why}`, line: rowLine(p, perks.mates), bought: boughtOf(p, perks.mates).join(', '),
    };
  });
  const veterans = perks.mates === 'veteran' ? ' Your mates arrive as veterans.' : '';
  return {
    note: `${times(flying.size, 'pilot')} of ${times(slots, 'slot')} flying with you in squadron sectors, escorts and fleet battles, in place of the wing's anonymous pilots.${veterans}`,
    slots, rows,
  };
}

/** The row line's short word for a track bought (see rowLine). */
const SHORT = Object.freeze({ kit: 'kit', armour: 'armour', seat: 'seat', medic: 'medic' });
/** The upgrades bought pilot `p` that they fly, in short: `['kit 4', 'armour 2']` (a kit their tier outflies is not shown). */
function boughtOf(p, floor) {
  const u = upgradesOf(p);
  return Object.keys(SHORT).map((track) => {
    const level = mateLevel(p, track, floor), own = track === 'kit' ? MATE_LEVEL[flownTier(tierOf(p.xp), floor)] : 1;
    return u[track] > own && u[track] === level ? `${SHORT[track]} ${level}` : null; // a kit their tier gives anyway is not shown
  }).filter(Boolean);
}
/** A pilot's row line: their name, tier and the upgrades bought them that they fly: `Anwen Soll · rookie · kit 4 · armour 2`. */
const rowLine = (p, floor) => [fullName(p), tierOf(p.xp), ...boughtOf(p, floor)].join(' · ');

/** What becomes of what you put into a pilot, said beside the buttons (the spec's stakes). */
export const MATE_STAKES = `Kept while they recover. Lost with them if they are killed. A new front keeps its ${CARRY_VETERANS} most experienced veterans, and what you put into them.`;

/** What a track does at `level`, in a few words for its spoken label (none for a level that does nothing yet). */
function effectAt(track, level) {
  if (track === 'training') return ` (${TIERS[level - 1]})`;
  if (level <= 1) return '';
  if (track === 'armour') return ` (+${Math.round((mateArmour(level) - 1) * 100)}% hull and shield)`;
  if (track === 'seat') return ` (+${Math.round(SEAT_STEP * (level - 1) * 100)}% odds to live)`;
  if (track === 'medic') return ` (${times(MEDIC_STEP * (level - 1), 'run')} less recovering)`;
  return '';
}

/**
 * Why a track has nothing to buy, or less than its blurb says, where it is not plain: a kit or training their tier has
 * filled, a field medic your rank's recovery has, training under a Grand Marshal (their record, not their flight).
 */
function whyNone(p, track, level, floor, q) {
  if (track === 'training') {
    if (level >= TIERS.length) return 'A veteran: nothing left to train.';
    return floor === 'veteran' ? 'Your mates arrive as veterans; training counts on their record (the veterans a new front keeps).' : null;
  }
  if (track === 'medic') return q.reason === 'max' && level < MATE_TRACKS.medic.max ? 'Every recovery is a run already.' : null;
  if (track !== 'kit' || level < MAX_LEVEL || upgradesOf(p).kit >= MAX_LEVEL) return null;
  return flownTier(tierOf(p.xp), floor) === tierOf(p.xp) ? 'A veteran flies a level 5 kit.' : 'Your mates arrive as veterans, their kit at level 5.';
}

/**
 * The Squadron page's upgrades for pilot `id` of your side (see squadron.js MATE_TRACKS), `midRun` with the dock over
 * a run: a row each track, `{ track, name, blurb, level, max, label, action, affordable, spoken, why }`, `level` the
 * one they fly at (a kit's their tier's when higher; training's their tier, 1 to 3), `action` `'mate-buy'` when it can
 * be bought now (between runs, below its most), `label` its button (`Upgrade 375`, `Train 1300`, `Max`, `Between
 * runs`) and `why` a word on a track with nothing to buy (a kit their tier already flies at 5, a veteran's training).
 * None for a pilot who is not of your side at war.
 */
export function mateUpgrades(progress, id, midRun = false) {
  const { campaign } = progress.war;
  if (!campaign.sides.includes(progress.side)) return [];
  const p = campaign.rosters[progress.side].find((x) => x.id === id);
  if (!p) return [];
  const floor = shipStats(progress).perks.mates;
  return Object.entries(MATE_TRACKS).map(([track, t]) => {
    const level = mateLevel(p, track, floor), q = mateQuote(progress, id, track);
    const verb = track === 'training' ? 'Train' : 'Upgrade';
    const label = q.reason ? 'Max' : midRun ? 'Between runs' : `${verb} ${q.price}`;
    const now = `${t.name} for ${p.callsign}: level ${level} of ${t.max}${effectAt(track, level)}`;
    const next = track === 'training' ? `training to ${TIERS[level]}` : `level ${level + 1}`;
    return {
      track, name: t.name, blurb: t.blurb, level, max: t.max, label, why: whyNone(p, track, level, floor, q),
      action: q.reason || midRun ? null : 'mate-buy', affordable: !q.reason && progress.credits >= q.price,
      spoken: q.reason ? `${now}, the most` : `${now}; ${next} costs ${q.price} credits${midRun ? ', between runs' : ''}`,
    };
  });
}

/** The War tab's pages (its rail): the front, and your squadron with how many of its slots fly. */
export function warPages(progress) {
  const v = squadPicker(progress);
  return [
    { id: 'front', title: 'Front', count: null },
    { id: 'squadron', title: v.title ?? 'Squadron', count: v.slots > 0 ? `${v.rows.filter((r) => r.flies).length}/${v.slots}` : null },
  ];
}

/**
 * What pilot `p` of your side flies with you as a squadron mate (see squadron.js), as dossier lines: their ship, their
 * kit at the tier they fly at (your rank's floor in it, the level bought them when higher), their armour, ejection
 * seat and field medic where bought, and their habit on your wing. None for a pilot of the other side
 * or with your side at war with no one.
 */
export function mateLines(progress, p) {
  const { campaign } = progress.war;
  if (!campaign.sides.includes(progress.side) || !campaign.rosters[progress.side].some((x) => x.id === p.id)) return [];
  const { perks } = shipStats(progress), tier = flownTier(tierOf(p.xp), perks.mates), u = upgradesOf(p), kit = mateKit(p.seed, tier, u.kit, perks.rank);
  const items = [kit.primary, ...kit.secondaries, kit.module, kit.shield].filter(Boolean).map((id) => ITEMS[id].name);
  return [
    ['With your wing', `${cap(tier)} in a ${SHIPS[mateShip(p)].name}`],
    ['Wing kit', `${items.join(', ')} · ${kit.level > kit.arms ? `shield level ${kit.level}, guns and module level ${kit.arms}` : `level ${kit.level}`}`],
    ...(u.armour > 1 ? [['Armour', `Level ${u.armour} · +${Math.round(ARMOUR_STEP * (u.armour - 1) * 100)}% hull and shield`]] : []),
    ...(u.seat > 1 ? [['Ejection seat', `Level ${u.seat} · +${Math.round(SEAT_STEP * (u.seat - 1) * 100)}% odds to live through being shot down`]] : []),
    ...(u.medic > 1 ? [['Field medic', `Level ${u.medic} · ${times(MEDIC_STEP * (u.medic - 1), 'run')} less recovering`]] : []),
    ['On your wing', MATE_HABITS[p.habit]],
  ];
}
