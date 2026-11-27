# Rank perks

A side's five standing ranks give more than Shop unlocks: each rank adds a standing benefit while you fly for that side.

Builds on `2026-11-26-sides-design.md` (standing, `STANDING_RANKS`), `2026-11-26-landing-design.md` (costs aboard) and
`2026-11-26-war-campaign-design.md` (the squadron, rookies, recovery).

## Why

The owner picked it: "Rank perk I like", and agreed the kind of perks proposed (better allies in front-line sectors, a
discount aboard your capital). Standing today only gates what the Shop sells; a rank should also change how flying for
that side feels.

## Decisions

- *(the owner's)* Higher rank brings better allies and cheaper services, not only unlocks.
- *(mine)* The ladder below, the same shape for every side. A perk applies only while you fly for that side, and is
  kept with your standing when you switch away and back.

| Rank | Perk |
|---|---|
| 1 | Front-line wingmen are more often elites (the elite odds for your allies rise a step). |
| 2 | Repair and rearm aboard your capital cost 10% less. |
| 3 | A third squadron slot (two before rank 3). |
| 4 | Your side's downed pilots recover one run sooner (never less than one), and rookies arrive as regulars. |
| 5 | Aboard costs 20% less in all (replacing rank 2's 10%), and a ship change aboard has no flat fee. |

- Perks that lean on a system not yet built (the squadron and pilots: ranks 3 and 4) switch on when that system
  lands; until then the rank shows the perk as "with the war".
- The Shop's Side section lists each rank's perk beside what it unlocks, earned ones marked.

## Non-goals

- Perks that raise your ship's own damage or toughness (the refits and abilities do that; a rank must not make a side
  strictly stronger in a fight). Perks for sides you are not flying for.

## Constraints

- The harness: rank 1's better allies are budgeted in the front line's sizing; the bands hold at every rank.

## Left to the builder

- The exact numbers, within the shapes above. One PR. Semver: minor.
