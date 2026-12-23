// The named pilots in words (the war design, §2): the Encounters tab's Pilots pages (a tile for each pilot of the side
// you fight, and their dossier) and the War tab's rosters of both sides, one set of tiles and one dossier for both.
// Pure: the dock draws them.
import { ITEMS } from '../sim/arsenal.js';
import { SIDES } from '../sim/sides.js';
import { SHIPS } from '../sim/progress.js';
import { mateShip } from '../sim/squadron.js';
import { castOf } from '../sim/campaign.js';
import { remembered } from '../sim/memory.js';
import { NEMESIS, TRUST, owes, trustOf } from '../sim/story.js';
import { backgroundOf } from '../sim/voices/background.js';
import { HABITS, TRAIT_IDS, fullName, hasHistory, kitOf, tierOf, traitsOf } from '../sim/pilots.js';
import { mateLines } from './squadmodel.js';

/** A trait's words at each of four steps, from the weakest (below 0.35, 0.6, 0.85, then up to 1). */
const TRAIT_WORDS = Object.freeze({
  accuracy: ['Wild aim', 'Fair aim', 'Sharp aim', 'Deadly aim'],
  aggression: ['Cautious', 'Steady', 'Pushy', 'Relentless'],
  nerve: ['Skittish', 'Wary', 'Cool', 'Iron nerve'],
  reflexes: ['Slow to react', 'Alert', 'Quick', 'Lightning reflexes'],
});
const STEPS = [0.35, 0.6, 0.85];

/** Where a pilot comes from (voices/background.js), in words for their dossier. */
const FROM_WORDS = Object.freeze({
  choir: 'Raised in a choir', charts: 'Raised among charts', cards: 'Raised at cards', garden: 'Raised in an orbital garden', stage: 'Raised on the stage',
  yard: 'From the yard', galley: 'From a galley', mine: 'From a mine', ledger: 'From the ledger', letters: 'Writes letters home',
});

/** Trait `id` at `value` (0 to 1) in words. */
export const traitWords = (id, value) => TRAIT_WORDS[id][STEPS.filter((at) => value >= at).length];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const times = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/** The name of the player ship a pilot flies (the rival flights design, §4). */
const shipName = (p) => SHIPS[mateShip(p)].name;
/** A pilot's tier and player ship: `Veteran · Gunship`. */
const flies = (p) => `${cap(tierOf(p.xp))} · ${shipName(p)}`;
/** The pilot of `progress`'s rosters a tile (`pilot:<id>`) stands for, or undefined. */
const pilotOf = (progress, tile) => Object.values(progress.war.campaign.rosters).flat().find((p) => `pilot:${p.id}` === tile);

/** The side your side is at war with in `progress`'s campaign, or null when you fly for neither. */
function rivalOf(progress) {
  const { sides } = progress.war.campaign;
  return sides.includes(progress.side) ? sides.find((s) => s !== progress.side) : null;
}

/**
 * The Encounters tab's Pilots page of `side`: the pilots you fight, so its tiles (the same as its War tab roster,
 * rosterTiles) when it is the side yours is at war with, and for a Bloom pilot either navy's (the Bloom fights both);
 * else none, with a note why.
 */
export function pilotTiles(progress, side) {
  const rival = rivalOf(progress), bloom = progress.side === 'bloom';
  const note = bloom ? null : !rival ? 'Fly for a side at war to meet its rival\'s pilots.'
    : side !== rival ? "Your own side's pilots are on the War tab." : null;
  return { note, tiles: note ? [] : rosterTiles(progress).find((r) => r.side === side).tiles };
}

/** A pilot's history with you in words: the runs they flew on your wing (before you switched sides, for a rival), then the fights. */
function withYou({ kills, downed, wing, let: spared = 0 }) {
  const said = [
    wing > 0 && `flew ${times(wing, 'run')} with you`, kills > 0 && `downed you ${times(kills, 'time')}`, downed > 0 && `you shot them down ${times(downed, 'time')}`, spared > 0 && `you let them go ${times(spared, 'time')}`,
  ].filter(Boolean);
  return said.length === 0 ? 'No history with you yet' : cap(said.join(' · '));
}

/**
 * What rival `p` of the side you fight is to you (story.js), or nulls: their `nemesis`, and the callsign they come for
 * (`sworn`, 'you' for you), if that is you or one of the pilots you picked for your squadron.
 */
function standing(progress, p) {
  const { rosters, squadron } = progress.war.campaign, who = owes(p);
  const mate = squadron[progress.side]?.includes(who) ? rosters[progress.side].find((m) => m.id === who) : null;
  return { nemesis: p.nemesis ?? null, sworn: who === 'you' ? 'you' : mate?.callsign ?? null };
}

/** How far a pilot trusts you (story.js), in words. */
const trustWords = (n) => (n === 0 ? 'None yet · come when they call for help' : `${n} of ${TRUST.most}${n >= TRUST.comes ? ' · comes for you when your hull is nearly gone' : ''}`);

/**
 * The dossier of pilot `id` (`pilot:<id>`, a tile of a Pilots page or the War tab) in `progress`'s rosters: their
 * callsign and name, and lines of what they fly and carry, their traits in words, their habit, their record and their
 * history with you, of a rival whether they are your nemesis and whom they come for (standing), what they remember (a line a deed, a list, only once they do: memory.js remembered), and for a pilot
 * of your side how far they trust you, where they are from and what they fly with you as a squadron mate (squadmodel.js mateLines).
 * Null for a pilot no roster holds.
 */
export function dossier(progress, id) {
  const p = pilotOf(progress, id);
  if (!p) return null;
  const kit = kitOf(p), t = traitsOf(p), r = p.record;
  const items = [kit.primary, ...kit.secondaries, kit.module, kit.shield].filter(Boolean).map((i) => ITEMS[i].name);
  const own = mateLines(progress, p), deeds = remembered(p, progress.war);
  const { nemesis, sworn } = progress.war.campaign.rosters[rivalOf(progress)]?.includes(p) ? standing(progress, p) : { nemesis: null, sworn: null };
  return {
    name: `${p.callsign} · ${fullName(p)}`,
    lines: [
      ['Flies', `${flies(p)}${p.out > 0 ? ` · recovering, ${times(p.out, 'run')}` : ''}`],
      ['Kit', items.join(', ')],
      ['Traits', TRAIT_IDS.map((k) => traitWords(k, t[k])).join(' · ')],
      ['Habit', HABITS[p.habit].words],
      ['Record', `${times(r.runs, 'run')} · ${times(r.kills, 'kill')} · shot down ${times(r.downed, 'time')}`],
      ['With you', withYou(r.you)],
      ...(nemesis ? [['Nemesis', [cap(nemesis.title), `beaten ${nemesis.falls} of ${NEMESIS.lives} times since named`, sworn && `comes for ${sworn}`].filter(Boolean).join(' · ')]]
        : sworn ? [['Sworn', `Comes for ${sworn}`]] : []),
      ...(deeds.length > 0 ? [['Remembers', deeds]] : []),
      ...(own.length > 0 ? [['Trust', trustWords(trustOf(p))], ['From', FROM_WORDS[backgroundOf(p.seed, p.side)]]] : []),
      ...own,
    ],
  };
}

/** The tile a Pilots page shows in the preview: `pick` while it is among `tiles`, else the first; null for none. */
export const shownPilot = (tiles, pick) => (tiles.find((t) => t.id === pick) ?? tiles[0])?.id ?? null;

/**
 * What the Encounters tab's preview stages for tile `id`: the `pilot` as they fly against you (campaign.js castOf, for
 * show.js stageShow), and the `label` under it, their callsign and ship.
 */
export function pilotShown(progress, id) {
  const p = pilotOf(progress, id);
  return { pilot: castOf(p), label: `${p.callsign} · ${shipName(p)}` };
}

/**
 * The War tab's rosters in `progress`'s campaign: a section a side, yours first (`Your pilots`, `Rival pilots`; flying
 * for neither, by name alone), each a tile a pilot (`pilot:<id>`, their callsign) with a `note` (OUT and the runs left
 * for one recovering, ★ for a rival of yours), the `ship` they fly, a `line` under it (a nemesis's title and your victories over them, or
 * whom one comes for: see standing; else null) and what a screen reader says of them. Your nemesis is the first of the
 * rivals. Each opens their dossier.
 */
export function rosterTiles(progress) {
  const { sides, rosters } = progress.war.campaign;
  const aligned = sides.includes(progress.side);
  const order = aligned ? [progress.side, sides.find((s) => s !== progress.side)] : sides;
  return order.map((side) => {
    const yours = aligned && side === progress.side;
    return {
      side,
      title: aligned ? `${yours ? 'Your pilots' : 'Rival pilots'} · ${SIDES[side].name}` : SIDES[side].name,
      tiles: (aligned && !yours ? [...rosters[side]].sort((p, q) => Boolean(q.nemesis) - Boolean(p.nemesis)) : rosters[side]).map((p) => {
        const rival = aligned && !yours && hasHistory(p);
        const { nemesis, sworn } = aligned && !yours ? standing(progress, p) : { nemesis: null, sworn: null };
        const out = p.out > 0 ? `, recovering, ${times(p.out, 'run')}` : '';
        return {
          id: `pilot:${p.id}`, label: p.callsign, ship: shipName(p), rival, note: p.out > 0 ? `OUT ${p.out}` : rival ? '★' : null,
          line: nemesis ? `${cap(nemesis.title)} · ${nemesis.falls}/${NEMESIS.lives}` : sworn ? `Sworn · ${sworn}` : null,
          spoken: `${p.callsign}, ${fullName(p)}, ${flies(p)}${nemesis ? `, your nemesis, ${nemesis.title}, beaten ${nemesis.falls} of ${NEMESIS.lives}` : rival ? ', a rival of yours' : ''}${sworn ? `, sworn to ${sworn}` : ''}${out}`,
        };
      }),
    };
  });
}
