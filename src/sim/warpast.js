// What a run takes of the war's memory for its radio (docs/superpowers/specs/2026-12-21-radio-voices-design.md §3): your
// squadron's (voices/facts.js) and the other side's (voices/onair.js). Apart from memory.js, which pilots.js builds on. Pure.
import { FALLEN_RUNS, flies, flownOf } from './memory.js';
import { hasHistory, tierOf, traitsOf } from './pilots.js';

/**
 * What a run for `side` takes of the war's memory of the other side for its radio (voices/onair.js): `foes`, by id, each
 * pilot with something between you (`downed` and `kills` with you, runs on your `wing`, `falls` in all, their `deeds`);
 * `mine`, your side's pilots' ids; `ward`, the rivals you know who are recovering from being shot down, who may call but never fly; `fronts`, the names the war still knows and `at`, its clock.
 * Null with nothing between you and them.
 */
export function rivalPast(war, side) {
  const c = war.campaign;
  if (!c.sides.includes(side)) return null;
  const theirs = c.rosters[c.sides.find((s) => s !== side)], mine = c.rosters[side];
  const known = theirs.filter((p) => hasHistory(p) || p.deeds);
  if (known.length === 0) return null;
  return {
    foes: Object.fromEntries(known.map((p) => [p.id, { ...p.record.you, falls: p.record.downed, deeds: p.deeds ?? [] }])),
    mine: mine.map((p) => p.id),
    ward: known.filter((p) => p.out > 0 && hasHistory(p) && p.deeds?.[0]?.what !== 'let') // one let go is not lying hurt
      .map((p) => ({ id: p.id, seed: p.seed, side: p.side, callsign: p.callsign, habit: p.habit, tier: tierOf(p.xp), traits: traitsOf(p), out: p.out })),
    fronts: [c.front.name, ...war.history.map((h) => h.name)],
    at: flownOf(war),
  };
}

/**
 * What a run for `side`, with `slots` places in its squadron, takes of the war's memory for the radio (voices/facts.js):
 * `fallen`, the callsign of the last squadmate killed flying with you in the last FALLEN_RUNS runs of this campaign (null:
 * none, every place picked again, or another pilot flies under it now), `knew`, the ids of those who flew with them
 * then, `changedSides`, whether you last flew for the other side, and `rivals`, see rivalPast (left out when null).
 */
export function pastFor(war, side, slots) {
  const c = war.campaign, at = flownOf(war), roster = c.rosters[side] ?? [];
  const room = (c.squadron[side]?.length ?? 0) < slots;
  const fallen = room ? c.dead.findLast((d) => d.side === side && at - d.lost < FALLEN_RUNS && !flies(roster, d.callsign)) : undefined;
  const rivals = rivalPast(war, side);
  return { fallen: fallen?.callsign ?? null, knew: fallen?.with ?? [], changedSides: war.lastSide !== undefined && war.lastSide !== side, ...(rivals ? { rivals } : {}) };
}
